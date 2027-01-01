'use strict'
modules.halo=(()=>{
const {Mesh,seq,curve,spline,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh

// The black hoop-wing car. It is traced from front, rear, side and plan elevations
// that share one scale: X from the centreline, Y above the road, S from nose
// to tail. Half of the car is modelled and then mirrored.
// Finish 6 is painted graphite, 4 is a light source. See motor.js / paint.js.
const ink=0,black=1,glass=2,sheen=3,pitch=4,coal=5,dark=6,mid=7,slate=8,light=9,edge=10,bright=11,
 neon=12,lamp=13,teal=14,dim=15,fade=16,tread=17,wall=18,cap=19,alloy=20,ghost=21,roofing=22
const paints=[
 [2,3,4,4],[9,9,10,6],[10,11,13,2],[17,18,21,2],[5,6,7,6],[16,16,17,6],[24,24,25,6],[33,33,34,6],[45,45,46,6],
 [60,60,61,6],[86,86,87,6],[122,122,123,6],[23,247,250,4],[226,252,253,4],[4,122,132,4],[2,46,51,4],[7,8,9,4],
 [17,17,18,5],[38,39,41,6],[66,122,124,4],[112,111,112,6],[126,158,160,4],[20,20,21,6]
]
const unit=.0063
const place=([x,y,s])=>[x*unit,y*unit,(364-s)*unit]
const minus=(a,b)=>a.map((x,i)=>x-b[i])
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]

// Plan outline of the body from the nose, around one side, to the tail.
const plan=(()=>{
 const p=spline([[0,23],[35,25],[65,31],[90,40],[110,49.5],[130,61],[145,73],[156,84],[164,96],[169,108],[172.5,122],[174,140],
  [174,178],[172,205],[166,226],[157,244],[151,260],[149,276],[149,300],[152,345],[156,400],[161,440],[167,480],[172,520],
  [174.5,560],[175,615],[174.6,650],[173.2,670],[169.5,684],[161,692.5],[146,698],[118,702],[80,704.5],[40,705.7],[0,706]],14)
 const len=[0]
 for(let i=1;i<p.length;i++)len.push(len[i-1]+Math.hypot(...minus(p[i],p[i-1])))
 const step=2,n=Math.round(len.at(-1)/step),out=[]
 let j=0
 for(let i=0;i<=n;i++){
  const l=min(len.at(-1),i*len.at(-1)/n)
  while(j<len.length-2&&len[j+1]<l)j++
  out.push(blend(p[j],p[j+1],(l-len[j])/(len[j+1]-len[j]||1)))
 }
 const facing=out.map((_,i)=>{
  const [x,s]=minus(out[min(n,i+1)],out[max(0,i-1)]),k=Math.hypot(x,s)
  return i===0?[0,-1]:i===n?[0,1]:[s/k,-x/k]
 })
 return {n,point:out,facing}
})()
const span=plan.n
const sample=(a,l)=>{const i=max(0,min(span-1,Math.floor(l)));return blend(a[i],a[i+1],max(0,min(1,l-i)))}
// Fore and aft profile of the two bumpers.
const nose=y=>curve(y,12,-8,15,4,19,6,23,7,30,1,36,-6,42,-7,50,-4,56,-5,62,-5,72,-2,84,0,94,-1,101,-4,110,-8,120,-12.5,130,-16)
const tail=y=>curve(y,24,-24,30,-18,38,-10,50,-5,70,-1,86,1,100,2,109,-3,119,-9,130,-13,140,-11,147,-9,155,-14)
const cheek=y=>curve(y,96,0,114,5.5,156,5.5)
// Every body panel lives in outline distance, height and relief.
function skin([l,y,o]){
 const [x,s]=sample(plan.point,l),[nx,ns]=sample(plan.facing,l)
 const k=o+(ns<0?nose(y):tail(y))*abs(ns)-(ns>0?cheek(y)*2*max(0,nx)*ns:0)-(y<44?2.4*((44-y)/26)**2:0)*nx
 return [x+nx*k,y,s+ns*k]
}
function find(lo,hi,test){
 for(let i=0;i<26;i++){const m=(lo+hi)/2;if(test(m))hi=m;else lo=m}
 return (lo+hi)/2
}
const widest=plan.point.findIndex(p=>p[1]>150),haunch=plan.point.findIndex(p=>p[1]>612)
// Points measured on the front, side and rear drawings. The front drawing
// looks down on the hood a little, so its upper half is eased onto the side.
const eased=y=>curve(y,0,0,45,45,57,55.5,74,69.5,97,88,106,95,113,101,121,108,127,114.5,134,122,138,128,173,162)
const F=(x,y,o=0)=>{y=eased(y);return [x<=0?0:find(0,widest,l=>skin([l,y,o])[0]>=x),y,o]}
const R=(x,y,o=0)=>[x<=0?span:find(haunch,span,l=>skin([l,y,o])[0]<=x),y,o]
const S=(s,y,o=0)=>[find(0,span,l=>skin([l,y,o])[2]>=s),y,o]
// Side points with an absolute half width, for parts that stand proud.
const X=(s,y,x)=>{const [l]=S(s,y);return [l,y,x-skin([l,y,0])[0]]}
const lift=(p,k)=>p.map(([l,y,o])=>[l,y,o+k])

// Outline of an arch in the side elevation.
const axles=[[178.5,70.5,78],[615,70.5,80]],axleY=67
const arch=(i,a,o=0)=>{const [s,rx,ry]=axles[i];return S(s+rx*cos(a*PI/180),axleY+ry*sin(a*PI/180),o)}
const sweep=(i,a,b,n,o=0)=>seq(n+1,k=>arch(i,lerp(a,b,k/n),o))

const middle=l=>l<.02||l>span-.02
function area(p){return p.reduce((t,[x,y],i)=>{const q=p[(i+1)%p.length];return t+x*q[1]-q[0]*y},0)/2}
// Move a panel boundary inward. Points on the centreline stay there.
function inset(ring,d){
 const turn=Math.sign(area(ring)),n=ring.length
 return ring.map((p,i)=>{
  const a=ring[(i+n-1)%n],b=ring[(i+1)%n]
  const side=(u,v)=>{const x=(v[0]-u[0])*2,y=v[1]-u[1],k=Math.hypot(x,y)||1;return [-y/k*turn,x/k*turn]}
  const f=side(a,p),g=side(p,b)
  if(middle(p[0])){
   const w=middle(a[0])?g:f
   return [p[0],p[1]+d/(abs(w[1])<.3?1:w[1]),p[2]]
  }
  const mx=f[0]+g[0],my=f[1]+g[1],q=max(.36,(mx*mx+my*my)/2)
  return [p[0]+d*mx/q/2,p[1]+d*my/q,p[2]]
 })
}
function ears(ring){
 const turn=Math.sign(area(ring)),left=ring.map((_,i)=>i),out=[]
 const side=(a,b,c)=>turn*((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))
 while(left.length>3){
  let best=-1,score=-Infinity
  for(let i=0;i<left.length;i++){
   const [ia,ib,ic]=[left[(i+left.length-1)%left.length],left[i],left[(i+1)%left.length]]
   const a=ring[ia],b=ring[ib],c=ring[ic],size=side(a,b,c)
   if(size<=1e-9)continue
   if(left.some(j=>j!==ia&&j!==ib&&j!==ic&&side(a,b,ring[j])>-1e-9&&side(b,c,ring[j])>-1e-9&&side(c,a,ring[j])>-1e-9))continue
   const k=size/((c[0]-a[0])**2*4+(c[1]-a[1])**2+1)
   if(k>score){score=k;best=i}
  }
  if(best<0)best=0
  const m=left.length
  out.push([left[(best+m-1)%m],left[best],left[(best+1)%m]]);left.splice(best,1)
 }
 out.push(left);return out
}

class Form extends Mesh{
 constructor(core){super(place);this.core=core}
 // Outward normals let the ink outline grow away from every panel.
 orient(from){
  const p=this.points
  let sum=0
  for(let i=from;i<p.length;i+=7){
   const c=this.core||[0,.52,max(-1.7,min(1.7,p[i+2]))]
   sum+=p[i+3]*(p[i]-c[0])+p[i+4]*(p[i+1]-c[1])+p[i+5]*(p[i+2]-c[2])
  }
  if(sum<0)for(let i=from;i<p.length;i+=7)for(let j=3;j<6;j++)p[i+j]*=-1
 }
 patch(rows,m,loop){const from=this.points.length;super.patch(rows,m,loop);this.orient(from)}
 cap(ring,m){const from=this.points.length;super.cap(ring,m);this.orient(from)}
 // Drape a traced polygon over the body. Edges split on their own length
 // alone, so neighbours always agree and the panel follows the curvature.
 panel(ring,m){
  const points=[],index=[],known=new Map()
  const id=p=>{
   const key=p.map(v=>v.toFixed(2)).join()
   if(!known.has(key)){known.set(key,points.length);points.push(p)}
   return known.get(key)
  }
  const split=(a,b,c)=>{
   let far=1,w
   for(const q of [[a,b,c],[b,c,a],[c,a,b]]){
    const tight=abs(sample(plan.facing,(q[0][0]+q[1][0])/2)[1])>.12
    const d=max(abs(q[0][0]-q[1][0])/(tight?6:13),abs(q[0][1]-q[1][1])/(tight?10:60))
    if(d>far){far=d;w=q}
   }
   if(!w){index.push(id(a),id(b),id(c));return}
   const m=blend(w[0],w[1],.5)
   split(w[0],m,w[2]);split(m,w[1],w[2])
  }
  for(const t of ears(ring))split(...t.map(i=>ring[i]))
  const at=points.map(skin),n=points.map(()=>[0,0,0])
  for(let i=0;i<index.length;i+=3){
   const t=[index[i],index[i+1],index[i+2]],[a,b,c]=t.map(j=>at[j])
   let v=cross(minus(b,a),minus(c,a))
   const [nx,ns]=sample(plan.facing,points[t[0]][0])
   if(v[0]*nx+v[2]*ns<0)v=v.map(x=>-x)
   for(const j of t)n[j]=n[j].map((x,k)=>x+v[k])
  }
  const base=this.points.length/7
  at.forEach((p,i)=>{
   const k=Math.hypot(...n[i])||1
   this.points.push(...place(p),n[i][0]/k,n[i][1]/k,-n[i][2]/k,m)
  })
  for(const i of index)this.indices.push(base+i)
 }
 // Each row has its own colour, so light can fall off across a panel.
 wash(rows,colors,loop=true){
  const base=this.points.length/7,w=rows[0].length
  rows.forEach((row,j)=>{for(const p of row)this.points.push(...place(p),0,1,0,colors[j])})
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<w-(loop?0:1);i++){
   const a=base+j*w+i,b=base+j*w+(i+1)%w,c=b+w,d=a+w
   this.indices.push(a,b,c,a,c,d)
  }
 }
 // A recess with a floor and beveled walls.
 pit(ring,depth,bevel,floor,wall=ink){
  const low=lift(inset(ring,bevel),-depth),n=ring.length
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   if(abs(ring[i][0]-ring[j][0])<.02&&middle(ring[i][0]))continue
   this.patch([ring,low].map(r=>seq(9,k=>skin(blend(r[i],r[j],k/8)))),wall)
  }
  this.panel(low,floor)
 }
 dense(p,loop){
  const out=[],n=p.length
  for(let i=0;i<(loop?n:n-1);i++){
   const a=p[i],b=p[(i+1)%n],side=abs(sample(plan.facing,(a[0]+b[0])/2)[1])<.12
   const k=loop?4:max(1,Math.ceil(abs(b[0]-a[0])/(side?12:5)),Math.ceil(abs(b[1]-a[1])/(side?40:10)))
   for(let j=0;j<k;j++)out.push(blend(a,b,j/k))
  }
  if(!loop)out.push(p.at(-1))
  return out
 }
 // Neon in a dark recess: a bright core and its glow on the panel behind.
 light(ring,spread=6,core=lamp,o=.9){
  const base=this.dense(ring,true),wide=k=>{const r=inset(ring,-k);return this.dense(r,true)}
  if(spread)this.wash([lift(base,o*.55),lift(wide(spread*.32),o*.45),lift(wide(spread),o*.3)].map(r=>r.map(skin)),[teal,dim,fade])
  this.panel(lift(ring,o),core)
 }
 // Seams, creases and highlights drawn along the bodywork.
 line(points,r,m,n=4){this.pipe(points,r,m,n)}
 seam(points,r=.95,m=ink,o=.15){this.line(this.dense(lift(points,o)).map(skin),r,m)}
 // Surface through several rails that share control stations.
 loft(rails,m,n=3){
  const lines=rails.map(r=>spline(r,n)),rows=lines[0].map((_,j)=>lines.map(r=>r[j]))
  this.patch(rows,typeof m==='function'?(j,i)=>m(Math.floor(j/n),i):m)
  return lines
 }
 finish(){
  const p=this.points,n=p.length
  for(let i=0;i<n;i+=7){
   if(abs(p[i])<1e-6&&abs(p[i+3])<.75){
    const k=Math.hypot(p[i+4],p[i+5])||1
    p[i+3]=0;p[i+4]/=k;p[i+5]/=k
   }
  }
  const count=this.indices.length,base=n/7
  if(!this.core){
   for(let i=0;i<n;i+=7)p.push(-p[i],p[i+1],p[i+2],-p[i+3],p[i+4],p[i+5],p[i+6])
   for(let i=0;i<count;i++)this.indices.push(this.indices[i]+base)
  }
  return super.finish()
 }
}

// Rails of the upper body. Rows of one group share a station.
const lipF=[[0,113],[50,114.5],[80,117],[100,121],[120,127],[142,134],[163,138]]
const lipR=[[0,147],[50,147.6],[100,148.4],[142,149],[164,139]]
const noseLip=x=>skin(F(x,curve(x,...lipF.flat())))
const tailLip=x=>skin(R(x,curve(x,...lipR.flat())))
const shoulder=[[162,232,128.5],[153,260,123.5],[149.5,300,129],[153,350,135],[157,400,140],[160,440,142.5],[157,475,157],[156,500,161],
 [161,530,156],[168,565,149],[171,585,150.5],[171.5,605,153],[171.5,630,151.5],[170.5,650,146.5],[168.5,663,143]]
const crest=[[106,236,156],[111,262,151.6],[115.5,300,150],[117,350,150.5],[115,400,153.5],[111.5,440,159],[107,477,169.3],[106.5,505,172],[111,532,173.5],
 [116,560,173],[118,582,172],[119,605,171],[118,630,168],[115,655,163],[115,680,154.8]]
const sill=[[124,231,156],[126,260,151],[126,300,149],[127,350,149.3],[125,400,152.3],[122,440,157.5],[118.5,475,167.6],[118,500,170],[122,530,172],
 [128,560,171.5],[131,582,170.6],[133,605,170],[132.5,630,167],[131,655,161],[132,675,154.5]]
const flank=[[140,232,149],[139,260,143],[138,300,141],[141,350,143],[142,400,146.5],[141,440,150.5],[138,475,162.8],[138,500,164],[142,530,162.5],
 [147,560,161],[151,582,161.5],[153,605,163],[153.5,630,160],[153,655,154],[154,672,147.8]]
const row=(rail,s)=>{let i=1;while(i<rail.length-1&&rail[i][1]<s)i++;return blend(rail[i-1],rail[i],(s-rail[i-1][1])/(rail[i][1]-rail[i-1][1]))}
const smooth={}
for(const [k,v] of Object.entries({shoulder,crest,sill,flank}))smooth[k]=spline(v,6)
// Top edge of the side panels, welded to the shoulder.
const E=s=>{
 const [x,,y]=row(smooth.shoulder,s),l=find(0,span,l=>skin([l,y,0])[2]>=s)
 return [l,y,x-skin([l,y,0])[0]]
}
const top=(a,b,n)=>seq(n+1,i=>E(lerp(a,b,i/n)))
// A point on the upper flank at a given station and height.
function upper(s,y){
 const p=[smooth.crest,smooth.sill,smooth.flank,smooth.shoulder].map(r=>row(r,s))
 for(let i=1;i<4;i++)if(p[i][2]<=y)return blend(p[i-1],p[i],max(0,min(1,(p[i-1][2]-y)/(p[i-1][2]-p[i][2]||1))))
 return skin(S(s,y))
}
const swap=p=>p.map(([x,s,y])=>[x,y,s])

function sides(m){
 // Fender ahead of the front wheel.
 m.panel([F(168,110),F(155,93),F(158,37),S(94,32),S(114,32),...sweep(0,-153.5,-233,9),F(172,138)],dark)
 m.panel([F(163,138),F(172,138),F(168,110),F(155,93),F(147,97),F(149,108),F(157,125)],light)
 m.seam([F(163,138,.6),F(157,125,.6),F(149,108,.6),F(147,97,.6)],.8,edge)
 // Fender behind the wheel, up to the door seam.
 const back=sweep(0,53,-28,10)
 m.panel([E(222),E(240),E(257),S(268,105),S(276,90),S(279.5,74),S(270,58),S(256,38),S(246,30),...back.slice().reverse()],dark)
 // Door with its lit lower corner.
 m.panel([E(257),...top(275,452,8),S(413,99,-3),S(340,85,-6),S(312,79,-5),S(279.5,74),S(276,90),S(268,105)],coal)
 m.panel([S(279.5,74),S(312,79,-5),S(338,85,-6),S(318,71.5,-6),S(290,55,-4),S(257,31),S(256,38),S(270,58)],mid)
 // Lower frame and the blade that rises to the roof.
 m.panel([S(318,71.5,-6),S(340,85,-6),S(413,99,-3),S(420,93,-3),S(505,99,-1),S(488,84.5,-1),S(400,78,-4)],dark)
 m.panel([S(413,99,-3),E(450),E(462),E(476),E(486),S(420,93,-3)],slate)
 m.seam([S(320,72.5,-5.5),S(400,79,-3.5),S(488,85.5,-.5)],.95,edge)
 m.seam([S(418,97,-2.5),S(486,160,-13)],.9,edge)
 // Side intake and three neon slats.
 const mouth=[S(421,95,-3),E(488),E(500),E(530),E(566),S(506,99.5,-1),S(424,92.5,-3)]
 m.pit(mouth,6,1.5,pitch)
 const bay=(s,y)=>S(s,y,-9-3.4*max(0,(y-95)/60))
 for(const p of [[466,119,493,149.5],[488,120.5,514,149.5],[509,123,533,147.5]])
  m.light([bay(p[0],p[1]),bay(p[0]+6,p[1]),bay(p[2]+5,p[3]),bay(p[2]-1,p[3])],5.5,lamp,1.2)
 // Folded haunch in front of the rear wheel and the lip over it.
 const over=sweep(1,180-14,14,18)
 m.panel([S(492,85),E(567),E(582),E(600),E(615),E(632),E(648),S(664,143),...over.slice().reverse(),S(541,91)],slate)
 m.panel([S(492,85),S(541,91),over[0],...sweep(1,180,207,4),S(541,31)],dark)
 m.seam([S(506,99.5,.4),S(566,147.5,0)],1,edge)
 m.seam([S(506,99.5,.4),S(492,85,.4),S(541,31,.4)],.9,light)
 // Black channel over the skirt.
 m.pit([S(246,29.5),S(290,55,-4),S(318,71.5,-6),S(400,78,-4),S(488,84.5,-1),S(492,84,0),S(541,31),X(527,33,172),X(484,68,163),X(335,59,152),X(300,46,152)],7,2,black)
 m.panel([X(246,29.5,160),X(300,46,152),X(335,59,152),X(484,68,163),X(531,33,172),X(526,34,173),X(486,59,170),X(355,52,163),X(305,31,167)],mid)
 m.seam([X(300,31,167),X(355,53,163.2),X(486,60,170),X(528,34,173)],.8,edge)
 m.panel([X(305,31,166),X(355,52,162),X(486,59,169),X(526,34,172.5),X(500,34,172.5),X(330,29.5,168)],black)
 m.light([X(307,30,167.5),X(327,30.5,168),X(359,43,164.5),X(484,50,170.5),X(517,34,173),X(527,34,173),X(486,56.5,170),X(355.5,48.5,163.4)],4.5,neon,1)
 // Skirt blade.
 m.panel([X(243,29,161),X(305,31,166.5),X(500,34.5,172),X(551,30,174),X(551,24.5,176),X(470,26.5,175),X(243,24.5,168)],dark)
 m.panel([X(243,24.5,168),X(470,26.5,175),X(551,24.5,176),X(552,18,174),X(470,18,172),X(243,18,166)],coal)
 m.seam([X(244,24.5,168),X(470,26.4,175),X(545,25,176)],1.25,bright)
 m.panel([X(243,18,166),X(470,18,172),X(552,18,174),X(552,15,150),X(243,15,140)],black)
 // Rear quarter behind the wheel.
 const aft=sweep(1,14,-29,9)
 m.panel([S(664,143),R(164,139),R(161,132),R(160,110),R(158,98),R(169,84),R(150,84),R(148,78),R(155,35),R(157,28),R(163,25),...aft.slice().reverse()],dark)
 // Rolled lips and open wells.
 for(const [i,a,b] of [[0,-153.5,-388],[1,209,-29]]){
  const lip=sweep(i,a,b,34,.6),wide=lip.map(([l,y,o],k)=>{
   const t=lerp(a,b,k/34)*PI/180
   return [l+2.3*cos(t),y+4.6*sin(t),o+.5]
  })
  const line=lip.map(skin),out=wide.map(skin).map(([x,y,s])=>{
   const roof=row(smooth.shoulder,max(232,s))
   return i===0&&y>138||i===1&&y>roof[2]?[min(x,171),y,s]:[x,y,s]
  })
  m.patch([line,out],coal)
  const well=line.map(([x,y,s])=>[104,y,s])
  m.patch([line,line.map(([x,y,s])=>[x-9,y,s]),well],pitch)
  m.cap([...well,[104,15,well.at(-1)[2]],[104,15,well[0][2]]],pitch)
 }
 // Panel gaps.
 m.seam([S(257,122.6,.2),S(262,115,.2),S(268,105,.2),S(276,90,.2),S(279.5,74,.2),S(270,58,.2),S(256,38,.2)],.7)
 m.line([[282,149.6],[272,141],[262,131],[257,123.4]].map(([s,y])=>upper(s,y)).map(([x,s,y])=>s>200?[x+.3,y,s]:[x,s,y]),.65,ink)
 m.seam([E(452),S(413,99,-2.6),S(398,78,-3.6)],.7)
 m.seam([S(420,93,-2.4),S(505,99,-.6)],1)
 m.seam([S(421,95,-2.4),S(488,161,-13)],1)
 m.seam([S(312,72,-5.6),S(340,85,-5.6),S(413,99,-2.6)],.7)
 m.seam(top(262,448,12),.75)
 m.seam([S(246,29.5,.4),S(290,55,-3.5),S(318,71.5,-5.5),S(400,78,-3.5),S(488,84.5,-.5)],1.05)
}

function shoulders(m){
 // One surface from the hood to the tail, creased along the shoulder.
 const end=[118,142,155,164].map(x=>{const [a,b,c]=tailLip(x);return [a,c,b]})
 const rails=[crest,sill,flank,shoulder].map((r,i)=>[...r,end[i]])
 rails[3][15]=[164,677,139]
 m.loft(rails.map(swap),(j,i)=>i===0?(j<6?edge:slate):i===1?(j>8?light:slate):j<3||j>9?light:slate,4)
 m.line(spline(swap(crest),4).slice(0,34),1.5,ink)
 m.line(spline(swap(sill),4).slice(4,28).map(([x,y,s])=>[x-3,y+.6,s]),.8,bright)
 m.line(spline(swap(flank),4).slice(36),.55,edge)
}

function cabin(m){
 // Stations sweep around the cowl, over the roof and down the rear glass.
 const G=[
  [[0,186,146],[0,222,161.5],[0,250,172.5],[0,280,185.5],[0,310,197.5],[0,340,207.5],[0,370,214],[0,400,216.5],[0,440,214.5],[0,480,207.5],[0,520,195],[0,555,177]],
  [[38,188.5,146.3],[38,223,160.8],[38,250,171.5],[37,280,184.5],[36,310,196.3],[35,340,206.3],[34,370,212.8],[34,400,215.3],[34,440,213.2],[34,480,206.2],[34,520,194],[34,555,176.5]],
  [[68,199,148.3],[66,227,158.5],[64,251,168.5],[60,280,181.5],[56,310,193.8],[52,340,204],[49,370,211],[48,400,213.5],[48,440,211.4],[48.5,480,204.5],[49,520,192.8],[47,555,175.8]],
  [[92,217,153],[90,236,158.5],[86,254,165.5],[80,281,177.5],[73,310,190],[65.5,340,201],[60,370,208],[58,400,210.5],[58,440,208.5],[60,480,202],[62,520,191],[58,555,174.5]],
  [[101,226,155],[98,240,160],[93,256,167],[87,282,179.5],[79.5,310,192],[71.5,340,202.5],[66,370,207.5],[65,400,209.3],[65.5,440,207.3],[69,480,201],[76,520,191.5],[80,555,181]],
  [[104,232,156],[102,244,160],[98,259,165],[92,284,175.5],[85,312,187],[77.5,341,197],[73,370,202.2],[72.5,400,204],[74,440,202],[80,480,194.5],[90,520,184],[97,555,175]],
  [[106,236,156],[108,248,153.8],[111,262,151.6],[114.5,290,150.2],[116,315,150],[117,342,150.3],[117,370,151.3],[115,400,153.5],[111.5,440,159],[107,478,169.3],[109,520,172.8],[115,555,173]]]
 const rails=G.map(swap)
 m.loft(rails,(j,i)=>i===3?(j>8?light:edge):i===4?slate:i===5?(j<10?glass:coal):j<5?(i===2?sheen:glass):j<8?roofing:glass,4)
 const fine=rails.map(r=>spline(r,8)),rib=(i,a,b)=>fine[i].slice(a*8,b*8+1)
 const across=(j,k=0,from=0,to=3)=>spline(G.slice(from,to+1).map(r=>{const [x,s,y]=r[j];return [x,y+k,s]}),4)
 // Header, rear screen frame and roof seam.
 m.line(across(5,-.4),1.6,slate);m.line(across(5,-1.6).map(([x,y,s])=>[x,y+1,s-5]),.8,ink)
 m.line(across(8,-.6),1.5,mid);m.line(across(8,.2).map(([x,y,s])=>[x,y-.4,s+5]),.8,ink)
 m.line(across(11,.5),1.1,ink)
 m.line(across(0,.3),2,ink)
 m.line(rib(3,0,11),.85,ink);m.line(rib(5,2,10),1.15,ink)
 m.line(rib(4,0,11),.7,bright)
 m.patch([[[92,153,217],[106,155,222],[110,153.5,220],[117,155,222],[118,156,226],[124,156,231]],
  [[92,153,217],[101,155,226],[104,156,232],[106,156,236],[107,155.6,238],[125,154.4,240]]],slate)
 // Smoked side windows are split by a raked pillar and a rear seam.
 const pane=(s,y,k=.4)=>{
  const a=row(fine[5].map(([x,y,s])=>[x,s,y]),s),b=row(fine[6].map(([x,y,s])=>[x,s,y]),s)
  const f=(a[2]-y)/(a[2]-b[2]||1);return [lerp(a[0],b[0],f)+k,y,s]
 }
 const pillar=seq(9,i=>{const f=i/8;return [pane(lerp(272,341,f),lerp(152,196.5,f),.7),pane(lerp(287,374,f),lerp(152,201.5,f),.7)]})
 m.patch(pillar,coal)
 m.line(pillar.map(p=>p[0]),.6,ink);m.line(pillar.map(p=>p[1]),1,ink)
 m.line(seq(5,i=>pane(lerp(434,451,i/4),lerp(158.5,199.5,i/4),.4)),.8,ink)
}

function deck(m){
 const lip=x=>{const [a,b,c]=tailLip(x);return [a,c,b]}
 const D=[
  [[0,555,177],[0,580,169.5],[0,605,163.5],[0,630,160],[0,655,157.5],[0,680,154.5],lip(0)],
  [[34,555,176.5],[32,580,169.2],[30,605,163.2],[28,630,159.8],[28,655,157.3],[28,680,154.4],lip(28)],
  [[58,555,174.5],[53,580,168],[46,605,162.6],[39,630,158.8],[39,655,156.8],[41,680,154.2],lip(41)],
  [[80,555,181],[71,580,173],[58,605,165.8],[44,630,159.6],[43,655,157],[46,680,154.2],lip(46)],
  [[97,555,175],[85,580,166],[67,605,160],[51,630,157.2],[52,655,156.4],[56,680,153.9],lip(56)],
  [[107,555,174],[108,580,165],[106,605,161],[98,630,158.5],[90,655,157.4],[92,680,153.4],lip(92)],
  [[116,560,173],[118,582,172],[119,605,171],[118,630,168],[115,655,163],[115,680,154.8],lip(118)]]
 m.loft(D.map(swap),(j,i)=>i<2?(j>3?slate:dark):i===2?(j>3?slate:mid):i===3?(j>3?slate:light):i===4?(j>3?slate:pitch):j>3?slate:j>2?dark:black,3)
 m.line(spline(swap(D[3]),4).slice(0,13),.7,bright)
 m.line(spline(swap(D[4]),4).slice(0,14),1,ink)
 // The lip above the tail lights catches the sky.
 const rim=seq(18,i=>tailLip(i*8.35))
 m.line(rim.map(([x,y,s])=>[x,y+1.7,s-2.2]),1.9,edge,6)
}

function hood(m){
 const at=x=>{const [a,b,c]=noseLip(x);return [a,c,b]}
 const H=[
  [at(0),[0,40,107],[0,80,119],[0,120,130],[0,155,139],[0,186,146]],
  [at(20),[21,42,107],[25,80,118.8],[30,120,129.8],[35,155,138.6],[38,188.5,146.3]],
  [at(38),[45,46,107.2],[55,80,118],[65,120,129.5],[76,155,138.4],[92,217,153]],
  [at(43),[51,50,109],[64,80,120.6],[78,120,132.6],[90,155,141],[106,222,155]],
  [at(47),[56,52,108],[70,80,116],[84,120,127],[98,155,137],[110,220,153.5]],
  [at(52),[62,56,109],[82,80,117.5],[102,120,131],[114,155,144],[117,222,155]],
  [at(58),[68,60,111.5],[89,84,125],[110,120,142],[119,155,153],[118,226,156]],
  [at(100),[110,66,120],[122,90,132],[130,125,147],[134,165,157.5],[124,231,156]],
  [at(125),[133,78,125],[142,98,134],[150,130,147],[153,170,155.5],[140,232,149]],
  [at(163),[168,108,129],[172,131,130],[170.5,150,138.6],[168.5,178,145.2],[162,232,128.5]]]
 const rails=H.map(swap)
 m.loft(rails,(j,i)=>i<2?mid:i===2?light:i<5?coal:i===5?light:i===6?slate:i===7?slate:light,5)
 const fine=rails.map(r=>spline(r,6))
 m.line(fine[3].slice(2),.95,ink);m.line(fine[5].slice(3,28),.85,ink)
 m.line(fine[2].slice(3),.6,ink);m.line(fine[6].slice(4,29),.6,bright)
 m.line(fine[8].slice(3),.6,edge)
 const rim=seq(21,i=>noseLip(i*8.15))
 m.line(rim.map(([x,y,s])=>[x,y+1.4,s+1.8]),1.3,edge,5)
}

function face(m){
 // Full-width light bar in a black mask.
 const mask=[...lipF.map(([x,y])=>F(x,y)),F(157,125),F(149,108),F(120,102),F(92,96),F(80,84),F(70,77),F(50,75.5),F(0,74)]
 m.pit(mask,3,1,black)
 const L=(x,y)=>F(x,y,-2.6)
 m.light([L(19,100),L(25,106),L(50,107),L(83,108.6),L(90,113),L(115,118.4),L(140,124),L(145,130.6),L(156,134.5),L(151,120.6),L(120,114.2),L(96,109.4),L(88,102)],7)
 m.light([L(91.5,103),L(97.5,108.2),L(120,112.8),L(149,118.6),L(145,111.6),L(120,107)],3.2,lamp,1.1)
 m.light([L(0,86),L(0,93),L(12,105.6),L(19,105.6)],4)
 m.light([L(0,98.6),L(0,105.2),L(6.4,105.2)],0,lamp,1.2)
 // Grille plate, throat and the black gap around the splitter.
 m.panel([F(0,74),F(50,75.5),F(70,77),F(66,64),F(63.5,57,.5),F(0,57,.5)],dark)
 m.panel([F(92,96),F(80,84),F(70,77),F(66,64),F(65,57),F(94,91)],coal)
 m.seam([F(0,59.4,.8),F(62,59.4,.8)],1.1,edge)
 m.seam([F(0,74,.2),F(50,75.5,.2),F(70,77,.2),F(80,84,.2),F(92,96,.2)],.9)
 m.pit([F(0,57),F(65,57),F(70,56.5),F(110,30.5),F(152,30.5),F(158,37),S(94,32),F(168,39),F(160,27),F(150,25),F(97,25),F(76,37.5),F(66,35),F(0,35)],9,1.5,pitch)
 // Folded frame around each bumper duct.
 m.panel([F(149,108),F(120,102),F(92,96),F(94.5,91),F(147,97)],light)
 m.panel([F(92,96),F(94.5,91),F(70,56.5),F(65,57)],light)
 const q=[F(144,93,-9),F(118,87,-9),F(99,60,-9),F(139,41,-9),F(152,40,-7),F(151,92,-7)]
 m.panel([F(147,97),F(94.5,91),q[1],q[0]],black)
 m.panel([F(94.5,91),F(70,56.5),q[2],q[1]],dark)
 m.panel([F(70,56.5),F(110,30.5),F(152,30.5),F(158,37),q[4],q[3],q[2]],light)
 m.panel([F(158,37),F(155,93),q[5],q[4]],mid)
 m.panel([F(155,93),F(147,97),q[0],q[5]],mid)
 m.panel(q,pitch)
 const K=(x,y)=>F(x,y,-8.3)
 m.light([K(147,89),K(143.6,89),K(140.8,83),K(145.6,45.4),K(150.4,43.6)],5,lamp,1.4)
 m.light([K(134.2,89),K(130.6,89),K(126.2,81.5),K(136.6,47.4),K(141.2,45.6),K(130.8,81.6)],5,lamp,1.4)
 m.seam([F(149,109,.2),F(120,102.8,.2),F(92,96.6,.2)],.75,ink)
 m.seam([F(147,97,.5),F(94.5,91,.5),F(70,57,.5)],.85,bright)
 m.seam([F(71,57.6,.4),F(110,32,.4),F(151,32,.4),F(157,37.5,.4)],1.05,bright)
 m.seam([F(158,37,.4),F(155,93,.4),F(147,97,.4)],.95,edge)
 m.seam([F(168,110,.3),F(155,93,.3)],.7,edge)
 m.seam([q[1],q[2],q[3]].map(p=>[p[0],p[1],p[2]+.6]),.7,ink)
 // Splitter with a flat neon tube.
 m.panel([F(0,35),F(66,35),F(76,37.5),F(97,25),F(150,25),F(160,27),F(168,39),F(170,34,3),F(159,22.5,5),F(90,19.8,5),F(67,31,4),F(0,31,4)],slate)
 m.panel([F(0,31,4),F(67,31,4),F(90,19.8,5),F(159,22.5,5),F(170,34,3),S(113,31,2),S(116,15,1),F(160,15,2),F(92,14.5,2),F(0,15,2)],coal)
 m.seam([F(0,32,4),F(67,32,4),F(90,20.6,5.2),F(159,23,5.2),F(169.5,34,3.2),S(112,31,2.2)],1,edge)
 m.seam([F(0,20.4,5),F(76,20.4,5)],1.2,slate)
 m.light([F(0,24,5),F(0,28.4,5),F(66,28.4,5),F(71.5,24,5)],3.2,neon,.8)
 m.panel([F(0,15,2),F(92,14.5,2),F(160,15,2),S(116,15,1),S(116,15.4,-40),F(120,15.4,-50),F(0,15.4,-50)],pitch)
}

function back(m){
 const mask=[...lipR.map(([x,y])=>R(x,y)),R(150,123),R(95,119.5),R(82,118),R(72,105),R(0,105)]
 m.pit(mask,3.5,1.1,pitch)
 const L=(x,y)=>R(x,y,-3.1)
 m.light([L(0,118),L(0,124.4),L(16.5,136.2),L(24.5,136.2),L(85,137),L(137,137.4),L(140,138.4),L(152.5,137.6),L(143,130.6),L(90,129.8),L(20.5,129.8)],8.5)
 m.light([L(0,127.4),L(0,133.8),L(6.4,133.8)],0,lamp,1.2)
 m.seam([L(25,136),L(21,130)].map(p=>[p[0],p[1],p[2]+1.2]),.45,teal);m.seam([L(95,133.6),L(88.5,130)].map(p=>[p[0],p[1],p[2]+1.2]),.45,teal)
 // Plates between the lights and the diffuser.
 m.panel([R(0,105),R(72,105),R(66,96),R(0,96)],coal)
 m.panel([R(0,96),R(66,96),R(61,86),R(0,86)],black)
 m.panel([R(82,118),R(84,114),R(66,86),R(61,86),R(66,96),R(72,105)],coal)
 m.seam([R(82,118,.2),R(72,105,.2),R(62,87,.2)],.8);m.seam([R(0,105,.2),R(72,105,.2)],.7)
 // Folded shoulders and the vents below them.
 m.panel([R(164,139),R(150,123),R(95,119.5),R(82,118),R(100,113),R(158,98),R(160,110),R(161,132)],dark)
 m.panel([R(82,118),R(100,113),R(158,98),R(169,84),R(150,84),R(128,93.5),R(84,114)],light)
 m.seam([R(164,138,.3),R(150,121.6,.3),R(95,118,.3),R(83,117,.3)],1.15,edge)
 m.seam([R(164,139,.4),R(150,123,.4),R(95,119.5,.4),R(82,118.2,.4)],.7)
 const vent=[R(84,114),R(128,93.5),R(150,84),R(148,78),R(155,35),R(157,30.5),R(107,41.5),R(66,86)]
 m.pit(vent,7,2,pitch)
 m.panel([R(98,98,-6.6),R(72,85,-6.6),R(108,45,-6.6),R(116,46,-6.6)],black)
 m.seam(vent.slice(0,5).map(p=>[p[0],p[1],.2]),.8)
 const K=(x,y)=>R(x,y,-6.8)
 m.light([K(109.5,84.8),K(116.2,79.6),K(129.4,41),K(127.4,39.4),K(124.8,40)],6,lamp,1.2)
 m.light([K(123,76.6),K(129.4,71.6),K(136.6,39),K(135,37.6),K(132.2,38)],6,lamp,1.2)
 // Diffuser surround, its tray and two fins.
 m.panel([R(0,85.8),R(61,85.8),R(66,85),R(107,41.5),R(157,30.5),R(157,28,4),R(102,32,6),R(58,78.4,6),R(0,78.4,6)],slate)
 m.panel([R(0,78.4,6),R(58,78.4,6),R(102,32,6),R(157,28,4),R(163,25),R(150,23.6,2),R(98,24.6,3),R(55.5,71,3),R(0,71.6,3)],dark)
 m.seam([R(0,78.8,6.2),R(58,78.8,6.2),R(102,32.3,6.2),R(156,28,4.4)],1.05,bright)
 m.seam([R(61,85.4,.4),R(58,78.6,6.4)],.6,edge)
 m.pit([R(0,71.6,3),R(55.5,71,3),R(98,24.6,3),R(92,20.5,1),R(0,20.5,1)],13,1,pitch)
 m.panel([R(0,32,-6),R(80,32,-6),R(88,23,-3),R(0,23,-3)],coal)
 m.panel([R(44,67,-7),R(38.6,66,-1),R(37,22.5,4),R(43,22,4)],mid)
 m.panel([R(44,67,-7),R(43,22,4),R(51,22.5,2),R(54,31,-7),R(49.5,50,-8)],coal)
 m.panel([R(38.6,66,-1),R(37,22.5,4),R(36,24,-9),R(37,66,-9)],black)
 m.seam([R(38.6,66,-.6),R(37,23,4.2)],.6,edge)
 m.panel([R(0,20.5,1),R(92,20.5,1),R(98,24.6,3),R(150,23.6,2),R(163,25),R(150,22,-60),R(0,18,-60)],pitch)
}

function ring(m){
 // A hoop grows out of each haunch, folds around the tail and meets above it.
 // Two arms leave its leading edge and run forward into the roof rails.
 const inner=[[0,627,239],[30,625,237.3],[56,619,231.2],[79,610,220],[96,603,206],[104,596,193],[105,577,180],[104,546,169.5],[104,500,162]]
 const outer=[[0,687,234],[40,685.5,232.3],[78,681,225.5],[107,673,214],[126,661,199.5],[134,644,186.5],[131,617,175.5],[127,578,167],[121,505,160]]
 const branch=[[0,627,239],[30,625,237.3],[56,618,231.8],[77,602,224.5],[89,576,217],[94,545,211.5],[93,512,204.5],[82,482,199.5],[64,452,197.5]]
 const n=6,unit3=v=>{const k=Math.hypot(...v)||1;return v.map(x=>x/k)}
 const A=spline(swap(inner),n),O=spline(swap(outer),n),U=spline(swap(branch),n)
 const slope=(r,j)=>j===0?[1,0,0]:unit3(minus(r[min(r.length-1,j+1)],r[max(0,j-1)]))
 const at=(p,w,u,a,b)=>p.map((x,i)=>x+w[i]*a+u[i]*b)
 // Section points run from the leading edge, over the crest, to the lip.
 const build=(rail,across,shape)=>rail.map((p,j)=>{
  const t=slope(rail,j),w=across(j,t)
  let u=unit3(cross(t,w))
  if(u[1]<0&&abs(u[1])>.05||abs(u[1])<=.05&&u[0]<0)u=u.map(x=>-x)
  return shape(j/n).map(([a,b])=>at(p,w,u,a,b))
 })
 const hoop=build(A,j=>unit3(minus(O[j],A[j])),t=>{
  const j=Math.round(t*n),c=Math.hypot(...minus(O[j],A[j])),f=curve(t,0,1,3,.95,5,.72,8,.42)
  return [[0,0],[5.5*f,7.5*f],[17*f,14.2*f],[c*.68,14.6*f],[c*.9,9.5*f],[c,0],[c*.5,-4*f]]
 })
 const arms=build(U,(j,t)=>{
  const k=max(0,min(1,(j-9)/11)),w=unit3([-t[2],-.16,t[0]])
  return unit3(blend(unit3(minus(O[j],A[j])),w,k*k*(3-2*k)))
 },t=>{
  const f=curve(t,0,1,2,.967,4,.84,6,.66,8,.4)
  return [[0,0],[5.5*f,7.5*f],[17*f,14.2*f],[27*f,9*f],[28*f,0],[14*f,-4*f]]
 })
 const mean=r=>r.reduce((t,v)=>t.map((x,k)=>x+v[k]/r.length),[0,0,0])
 const wrap=(rows,paint,from=0)=>{
  const mid=rows.map(mean).map(place),k=rows[0].length
  for(let i=0;i<k;i++){
   // Each strip is separate, which leaves a crisp fold between them.
   const start=m.points.length,p=m.points
   m.patch(rows.slice(from).map(r=>[r[i],blend(r[i],r[(i+1)%k],.5),r[(i+1)%k]]),paint[i])
   let sum=0
   for(let k=start;k<p.length;k+=7){
    let near=Infinity,c
    for(const v of mid){const d=(v[0]-p[k])**2+(v[1]-p[k+1])**2+(v[2]-p[k+2])**2;if(d<near){near=d;c=v}}
    sum+=p[k+3]*(p[k]-c[0])+p[k+4]*(p[k+1]-c[1])+p[k+5]*(p[k+2]-c[2])
   }
   if(sum<0)for(let k=start;k<p.length;k+=7)for(let j=3;j<6;j++)p[k+j]*=-1
  }
 }
 wrap(hoop,[black,slate,light,dark,black,pitch,pitch]);wrap(arms,[black,slate,light,dark,pitch,pitch],11)
 // Neon tapers to a point along the leading and trailing faces.
 const tube=(rows,a,b,f,w,from,to)=>{
  const strip=rows.slice(from,to+1).map((r,j)=>{
   const k=w(j/(to-from)),c=mean(r),up=unit3(minus(blend(r[a],r[b],.5),c))
   return [-k-.22*min(1,k*9),-k,k,k+.22*min(1,k*9)].map(u=>blend(r[a],r[b],f+u).map((x,i)=>x+up[i]*1.1))
  })
  for(const [i,c] of [[0,[fade,teal]],[2,[teal,fade]]])m.wash([strip.map(r=>r[i]),strip.map(r=>r[i+1])],c,false)
  m.patch(strip.map(r=>[r[1],r[2]]),neon)
 }
 tube(arms,1,2,.36,t=>.27*sqrt(max(0,1-t**1.6)),0,39)
 tube(hoop,3,4,.5,t=>.31*sqrt(max(0,1-t**2.4)),0,25)
 tube(arms,2,3,.55,t=>.24*sqrt(max(0,min(1,t*4)*(1-t))),17,41)
 m.line(hoop.map(r=>r[2]).slice(13),.6,edge);m.line(hoop.map(r=>r[3]),.75,edge)
 m.line(arms.map(r=>r[2]).slice(15,46),.55,edge)
}

function wheel(side,s,detail){
 const n=detail?52:28,centre=[side*140,axleY,s]
 const m=new Form(place(centre))
 const hoop=(x,r,k=n)=>seq(k,i=>[side*x,axleY+r*cos(tau*i/k),s+r*sin(tau*i/k)])
 const lathe=(profile,colors)=>m.patch(profile.map(p=>hoop(...p)),j=>colors[j],true)
 const profile=[[108,50],[108,60],[112,65]]
 if(detail)for(const x of [122,137,152])profile.push([x-1,66],[x-.4,64.4],[x+.4,64.4],[x+1,66])
 profile.push([163,66],[167,64.6],[169.4,62])
 lathe(profile,profile.map((p,i)=>p[1]===64.4&&profile[i+1]?.[1]===64.4?ink:tread))
 lathe([[169.4,62],[170.6,59.4],[170.4,57.2]],[wall,wall])
 m.cap(hoop(108,50),pitch)
 // Rim well, glowing ring and its reflection on the tyre.
 lathe([[170.4,57.2],[169.6,56.8],[169.6,51.6],[168,50.6],[156,50]],[ink,ink,ink,pitch])
 const glow=(rows,c)=>m.wash(rows.map(p=>hoop(...p)),c)
 glow([[170.75,57],[170.95,58.4],[170.9,60.6]],[teal,dim,wall])
 const arc=(a,b,c,k)=>m.patch([[170.9,56.6],[171.3,54.2],[170.4,51.8]].map(([x,r])=>seq(k+1,i=>{
  const t=lerp(a,b,i/k)*PI/180
  return [side*x,axleY+r*sin(t),s+r*cos(t)]
 })),c)
 const q=detail?2:1
 arc(25,145,lamp,12*q);arc(145,200,ghost,6*q);arc(200,328,lamp,13*q);arc(328,385,ghost,6*q)
 glow([[169.2,51.6],[166.5,50.6],[161,50.3]],[teal,dim,black])
 lathe([[161,50.3],[156,50.2]],[black])
 m.cap(hoop(156,50.4),black)
 if(detail)glow([[156.4,50],[156.4,47.6],[156.4,44]],[dim,fade,black])
 // Five swept turbine blades.
 const blade=[[9.5,24,17,163],[17,22,5,162.6],[25,18,-5,162.6],[34,11,-13,163.4],[43,4,-22,164.8],[51.2,-3,-32,166.4]]
 for(let j=0;j<5;j++){
  const phi=(-46+72*j)*PI/180
  const at=(r,a,x)=>{const t=phi+a*PI/180;return [side*x,axleY+r*sin(t),s+r*cos(t)]}
  const rows=(detail?spline(blade,2):blade).map(([r,a,b,x])=>[at(r,a,x),at(r,(a+b)/2,x+1.1),at(r,b,x-2.5)])
  m.patch(rows,(k,i)=>i?slate:alloy)
  for(const i of detail?[0,2]:[]){
   const e=rows.map(r=>r[i])
   m.patch([e,e.map(([x,y,z])=>[side*157,y,z])],ink)
  }
  // Fine crease on the dark disc between two blades.
  if(detail)m.pipe(blade.map(([r,a])=>at(r,a+33,156.8)),.45,ink,3)
 }
 lathe([[157,11],[165.4,10.6],[166.6,9],[166.8,6.2],[166.2,5.6]],[black,dark,dark,ink])
 m.cap(hoop(166.5,5.7),cap)
 return m.finish()
}

function createHalo(){
 const shell=new Form(),nose=new Form(),tail=new Form(),bonnet=new Form(),belly=new Form(),wheels=[]
 sides(shell);shoulders(shell);cabin(shell);deck(shell);ring(shell)
 hood(bonnet);face(nose);back(tail)
 // Dark floor and structure behind the panel gaps.
 const slab=(a,b,x,y0,y1,x1=x)=>belly.solid([[0,y0,a],[x,y0,a],[x,y0,b],[0,y0,b]],[[0,y1,a],[x1,y1,a],[x1,y1,b],[0,y1,b]],pitch)
 slab(70,668,100,16,34);slab(252,543,136,16,30)
 const rib=(s,w,h,x)=>[[0,h,s],[w,h-3,s],[x,min(h-6,100),s],[x,24,s],[0,24,s]]
 belly.patch([rib(58,40,88,78),rib(100,54,112,98),rib(180,60,134,98),rib(236,84,148,100),rib(262,84,152,130),rib(340,54,190,134),rib(440,46,196,136),
  rib(530,46,176,140),rib(552,50,164,100),rib(615,40,152,100),rib(660,60,146,100),rib(684,60,138,84)],pitch)
 for(const [i,[s]] of axles.entries())for(const side of [-1,1]){
  const [x,y,z]=place([side*140,axleY,s])
  wheels.push({x,y,z,front:!i,mesh:wheel(side,s,true),low:wheel(side,s,false)})
 }
 return {name:'black hoop-wing car',shell:shell.finish(),nose:nose.finish(),tail:tail.finish(),hood:bonnet.finish(),belly:belly.finish(),wheels,paints,ink:[.0105,.04725],height:1.66,half:[1.09,2.19],ultimate:'teleport',streaks:['#0b0c10','#17f7fa'],glow:'#17f7fa'}
}

return {createHalo}
})();
