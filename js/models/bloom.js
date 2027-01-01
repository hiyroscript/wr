'use strict'
modules.bloom=(()=>{
const {Mesh,seq,spline,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh

// The flower monster truck. It is traced from side, front, rear and plan
// drawings that share one scale: X from the centreline, Y above the road,
// S from nose to tail. Every panel is a petal: two skins closed by an inked
// rim, with the creases drawn on top. Finish 7 is cartoon paint, 4 is flat.
const ink=0,pink=1,rose=2,blush=3,deep=4,wine=5,plum=6,maw=7,ember=8,gold=9,amber=10,cream=11,
 leaf=12,lime=13,moss=14,pitch=15,glass=16,sheen=17,lug=18,wall=19,tread=20,groove=21,ivory=22,tan=23,shine=24
const paints=[
 [9,5,8,4],[250,58,133,7],[252,88,155,7],[253,122,178,7],[222,24,98,7],[165,10,66,7],[104,7,42,7],[46,5,20,7],[250,78,34,7],
 [253,203,10,7],[236,150,6,7],[255,250,140,4],[98,148,20,7],[140,188,48,7],[54,86,10,7],[19,15,18,7],[15,15,17,7],[31,31,34,7],
 [98,78,85,7],[70,56,61,7],[44,35,38,7],[17,13,15,7],[252,228,180,7],[208,158,108,7],[255,250,215,4]
]
const size=.0078,axles=[268,564],hub=73
const place=([x,y,s])=>[x*size,y*size,(393-s)*size]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const along=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k,p[2]+v[2]*k]
const clamp=(v,a,b)=>max(a,min(b,v))
const both=[1,-1],left=[-1],right=[1],once=[1]

// Smooth curve through evenly spaced controls, and a surface woven from them.
function run(p,t){
 const n=p.length-1,x=clamp(t*n,0,n-1e-6),i=Math.floor(x),f=x-i,g=f*f,h=g*f,a=p[i],b=p[i+1]
 return a.map((q,k)=>{
  const l=i?(b[k]-p[i-1][k])/2:b[k]-q,r=i<n-1?(p[i+2][k]-q)/2:b[k]-q
  return q*(2*h-3*g+1)+b[k]*(3*g-2*h)+l*(h-2*g+f)+r*(h-g)
 })
}
const weave=rows=>(u,v)=>run(rows.map(r=>run(r,v)),u)
// A single petal grown along a spine. Its half width and cup vary with length.
function petal(spine,width,{cup=0,up=[0,1,0],shape=[0,.62,.93,1,.86,.52,0],twist=0}={}){
 const e=.01
 return (u,v)=>{
  const c=run(spine,u),t=unit(diff(run(spine,min(1,u+e)),run(spine,max(0,u-e))))
  let a=unit(cross(t,up));const n=cross(a,t)
  if(twist)a=unit(along(scale(a,cos(twist)),n,sin(twist)))
  const b=cross(a,t),w=width*run(shape.map(x=>[x]),u)[0],k=v*2-1
  return along(along(c,a,k*w),b,cup*k*k*w)
 }
}
// Surface parameters of a point seen in an elevation: [x,y] from the front.
function pin(f,x,y,axis=0){
 let best=Infinity,at=[.5,.5],r=.5
 for(let pass=0;pass<7;pass++){
  const [cu,cv]=at,n=pass?2:6
  for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
   const u=clamp(cu+r*i/n,0,1),v=clamp(cv+r*j/n,0,1),p=f(u,v),d=(p[axis]-x)**2+(p[1]-y)**2
   if(d<best){best=d;at=[u,v]}
  }
  r=pass?r*.5:r/n*1.2
 }
 return at
}

class Flora extends Mesh{
 constructor(at=place){super(at)}
 add(p,n,m,s=1){
  this.points.push(...this.place([p[0]*s,p[1],p[2]]),n[0]*s,n[1],-n[2],m)
  return this.points.length/7-1
 }
 // Join rows of vertex numbers. Pairs that coincide are skipped.
 stitch(rows,loop){
  for(let j=1;j<rows.length;j++)for(let i=0;i<rows[0].length-(loop?0:1);i++){
   const k=(i+1)%rows[0].length,[a,b,c,d]=[rows[j-1][i],rows[j-1][k],rows[j][k],rows[j][i]]
   this.indices.push(a,b,c,a,c,d)
  }
 }
 // Rims are v=0, v=1, u=0 and u=1. An open rim joins another panel.
 sheet(f,{nu=8,nv=5,thick=1.5,rim=2.1,rims=[1,1,1,1],paint=()=>pink,under=()=>wine,up=[0,1,0],sides=both,single=false}={}){
  const e=2e-3
  const slope=(u,v)=>{
   const a=clamp(u,.02,.98),b=clamp(v,.02,.98)
   return [diff(f(a+e,b),f(a-e,b)),diff(f(a,b+e),f(a,b-e))]
  }
  const turn=dot(cross(...slope(.5,.5)),up)<0?-1:1
  const facing=([a,b])=>unit(scale(cross(a,b),turn)),normal=(u,v)=>facing(slope(u,v))
  const gap=(a,b)=>Math.hypot(...diff(a,b))
  const long=seq(6,i=>gap(f(i/6,.5),f((i+1)/6,.5))).reduce((a,b)=>a+b)
  const wide=u=>seq(4,i=>gap(f(u,i/4),f(u,(i+1)/4))).reduce((a,b)=>a+b)
  const full=max(...seq(5,i=>wide((i+.5)/5)))
  const swell=(u,v)=>{
   const d=min(rims[0]?v*full:1e3,rims[1]?(1-v)*full:1e3,rims[2]?u*long:1e3,rims[3]?(1-u)*long:1e3)
   const q=min(1,d/9);return thick*sqrt(q*(2-q))
  }
  // Extra rows hug each rim, so the line keeps one width along the petal.
  const cuts=(a,b,d,n)=>[...(a?[[0,1],[d,1],[d,0]]:[[0,0]]),...seq(n-1,i=>[lerp(a?d:0,b?1-d:1,(i+1)/n),0]),...(b?[[1-d,0],[1-d,1],[1,1]]:[[1,0]])]
  const rows=cuts(rims[2],rims[3],min(.3,rim/long),nu).map(([u,line])=>{
   const w=wide(u),d=min(.5,rim/max(w,.01))
   return cuts(rims[0],rims[1],d,nv).map(([v,edge])=>{
    const p=f(u,v),q=slope(u,v),n=facing(q),[a,b]=q
    let o=[0,0,0]
    if(rims[0]&&v===0&&w>.3)o=along(o,unit(b),-1)
    if(rims[1]&&v===1&&w>.3)o=along(o,unit(b),1)
    if(rims[2]&&u===0)o=along(o,unit(a),-1)
    if(rims[3]&&u===1||w<=.3&&u>.5)o=along(o,unit(a),1)
    if(w<=.3&&u<.5)o=along(o,unit(a),-1)
    return {p,n,o:Math.hypot(...o)>.1?unit(o):null,h:swell(u,v),u,v,line:line||edge}
   })
  })
  for(const s of sides)for(const k of single?[1]:[1,-1])
   this.stitch(rows.map(r=>r.map(q=>this.add(along(q.p,q.n,k*q.h),q.o||scale(q.n,k),q.line?ink:(k>0?paint:under)(q.u,q.v),s))))
  return {f,sides,at:(u,v,lift=.5)=>{const n=normal(u,v);return [along(f(u,v),n,swell(u,v)+lift),n]}}
 }
 // Flat colour between two edges traced on a surface.
 decal(on,A,B,mat,{n=8,k=2,lift=.5,sides=on.sides}={}){
  const a=t=>run(A,t),b=t=>run(B,t)
  const rows=seq(n+1,j=>seq(k+1,i=>on.at(...blend(a(j/n),b(j/n),i/k),lift)))
  for(const s of sides)this.stitch(rows.map((r,j)=>r.map(([p,q],i)=>this.add(p,q,typeof mat==='function'?mat(j/n,i/k):mat,s))))
 }
 // Crease or highlight that swells from its root and tapers to a point.
 vein(on,path,w,mat=deep,{n=6,lift=.55,sides=on.sides,taper=t=>min(1,.35+4*t)*(1-t)**.7}={}){
  const pts=seq(n+1,j=>on.at(...run(path,j/n),lift))
  const rows=pts.map(([p,q],j)=>{
   const t=diff(pts[min(n,j+1)][0],pts[max(0,j-1)][0]),a=unit(cross(t,q)),k=w*taper(j/n)
   return [[along(p,a,-k),q],[along(p,a,k),q]]
  })
  for(const s of sides)this.stitch(rows.map(r=>r.map(([p,q])=>this.add(p,q,mat,s))))
 }
 // Closed tube through [x,y,s,radius]. FLAT squashes it along its own normal.
 tube(path,mat,{n=7,k=3,flat=1,sides=both,axis}={}){
  const pts=k?spline(path,k):path,last=pts.length-1
  let u=axis
  const rings=pts.map((p,j)=>{
   const t=unit(diff(pts[min(last,j+1)].slice(0,3),pts[max(0,j-1)].slice(0,3)))
   u=u||(abs(t[1])>.85?[1,0,0]:[0,1,0])
   const b=unit(cross(t,u));u=unit(cross(b,t))
   return {c:p,t,u,b,r:max(.02,p[3])}
  })
  const at=(j,a,lift=0)=>{
   const {c,u,b,r}=rings[j],x=cos(a),y=sin(a)
   const q=unit(along(scale(u,x*flat),b,y))
   return [along(along(along(c,u,x*r),b,y*r*flat),q,lift),q]
  }
  const paint=typeof mat==='function'?mat:()=>mat
  for(const s of sides){
   const rows=rings.map((g,j)=>seq(n,i=>{const [p,q]=at(j,tau*i/n);return this.add(p,q,paint(j/last,i/n),s)}))
   for(const [j,d] of [[0,-1],[last,1]]){
    const g=rings[j],tip=seq(n,()=>this.add(g.c,scale(g.t,d),paint(j/last,0),s))
    d<0?rows.unshift(tip):rows.push(tip)
   }
   this.stitch(rows,true)
  }
  // Let creases follow the tube: u runs along it, v around it.
  return {sides,at:(u,v,lift=.5)=>{
   const x=clamp(u,0,1)*last,j=min(last-1,Math.floor(x)),a=at(j,v*tau,lift),b=at(j+1,v*tau,lift)
   return [blend(a[0],b[0],x-j),unit(blend(a[1],b[1],x-j))]
  }}
 }
 ball(c,r,mat,{sides=both,n=9,k=6,squash=1}={}){
  for(const s of sides)this.stitch(seq(k+1,j=>seq(n,i=>{
   const a=PI*j/k,b=tau*i/n,q=[sin(a)*cos(b),cos(a),sin(a)*sin(b)]
   return this.add(along(c,[q[0],q[1]*squash,q[2]],r),q,mat,s)
  })),true)
 }
 // Yellow stalk with a glossy bead at its tip.
 stamen(path,r,sides=both){
  this.tube(path.map((p,i)=>[...p,i?2.9:3.4]),(t)=>t<.35?amber:gold,{n:6,k:2,sides})
  const [x,y,s]=path.at(-1)
  this.ball([x,y,s],r,gold,{sides})
  this.ball([x-r*.3*(sides===left?-1:1),y+r*.42,s-r*.36],r*.42,shine,{sides,n:6,k:4})
 }
}

// Petal colour: rich at the root, clear pink in the middle, pale at the edge.
const bloomed=(u,v)=>{const e=min(v,1-v);return u<.16?wine:u<.34?deep:e<.2||u>.86?blush:e<.33?rose:pink}
const creases=(m,p,w)=>{
 m.vein(p,[[.02,.5],[.3,.5],[.62,.49]],w*1.35,wine)
 m.vein(p,[[.06,.4],[.3,.3],[.58,.24]],w,deep);m.vein(p,[[.06,.6],[.3,.7],[.58,.76]],w,deep)
 m.vein(p,[[.40,.42],[.62,.36],[.88,.40]],w*1.1,blush);m.vein(p,[[.46,.62],[.66,.67],[.86,.61]],w*1.1,blush)
}

// The snarling head: brows, eyes, muzzle, jaws, fangs and tongue.
const mask=weave([
 [[0,177,202],[0,181,178],[0,174,148],[0,157,125],[0,137,116]],
 [[27,189,224],[30,198,188],[33,191,164],[35,174,146],[31,153,131]],
 [[53,198,242],[58,206,202],[64,197,181],[66,175,168],[63,146,155]],
 [[81,203,254],[87,207,224],[95,196,208],[97,174,202],[89,150,192]],
 [[102,204,252],[109,205,236],[113,197,226],[110,184,221],[102,166,214]],
 [[131,194,236],[131,194,236],[131,193.5,236],[131,193,236],[131,193,236]]
])
function head(m){
 const face=m.sheet(mask,{nu:15,nv:9,thick:2.4,rim:2.3,rims:[1,1,0,0],up:[0,1,-1],
  paint:(u,v)=>v<.10?blush:v<.34?rose:v>.9?blush:v>.78?rose:pink,under:()=>wine})
 const P=(x,y)=>pin(mask,x,y)
 // Eyes: a dark socket under the brow, an amber rim and a burning core.
 const eye=(upper,lower,mat,lift,o)=>m.decal(face,upper.map(p=>P(...p)),lower.map(p=>P(...p)),mat,{n:9,lift,...o})
 eye([[41,158],[56,168.5],[76,180.5],[98,192]],[[41,157],[64,155],[86,163],[98,189]],wine,.7)
 eye([[44,158],[58,166.5],[76,177],[93,186]],[[44,157],[64,157],[84,165],[93,184]],ink,1)
 eye([[49,160],[61,166],[75,174],[88,181.6]],[[49,159.4],[65,159.7],[80,167],[88,180]],gold,1.35)
 eye([[56,161.8],[65,166],[74,170.8],[82,176]],[[56,161.3],[67,162.2],[76,167],[82,174.6]],cream,1.7)
 // Folds across the brow and down the cheek.
 for(const [path,w,mat] of [
  [[[24,171],[40,182],[64,193],[88,202]],1.7,deep],[[[36,190],[56,199],[80,204]],1.6,blush],
  [[[60,190],[78,196],[98,203]],1.2,wine],[[[98,199],[107,197],[115,204]],1.4,deep],
  [[[96,176],[86,160],[66,152]],1.7,blush],[[[40,152],[58,152],[74,156]],1.3,deep],[[[101,186],[97,170],[88,158]],1.2,deep]
 ])m.vein(face,path.map(p=>P(...p)),w,mat,{n:8})
 const horn=m.sheet(petal([[62,199,206],[73,206,234],[80,210,260],[84,215,286]],13,{up:[.7,.8,-.1],shape:[.2,.8,1,.66,0],cup:-.2}),{nu:8,nv:5,thick:2,rims:[1,1,0,1],up:[.7,.8,0],paint:(u,v)=>u<.2?pink:v<.3||v>.72?blush:rose})
 m.vein(horn,[[.15,.5],[.5,.46],[.92,.5]],1.5,deep)
 // Muzzle, folded like the throat of a lily.
 const nose=weave([
  [[-15,179,184],[0,181,180],[15,179,184]],
  [[-29,176,153],[0,177,145],[29,176,153]],
  [[-34,164,138],[0,165,127],[34,164,138]],
  [[-24,150,126],[0,150,115],[24,150,126]],
  [[-9,136,116],[0,136,111],[9,136,116]],
  [[0,127,111],[0,127,111],[0,127,111]]
 ])
 const snout=m.sheet(nose,{nu:10,nv:8,thick:2.6,rim:1.7,up:[0,.4,-1],sides:once,rims:[1,1,0,1],
  paint:(u,v)=>{const e=min(v,1-v);return u<.12?deep:e<.16?rose:u>.72?rose:pink}})
 m.vein(snout,[[0,.5],[.3,.5],[.62,.5]],1.8,wine);m.vein(snout,[[.02,.34],[.22,.2],[.46,.17]],1.3,deep);m.vein(snout,[[.02,.66],[.22,.8],[.46,.83]],1.3,deep)
 m.vein(snout,[[.1,.42],[.36,.36],[.7,.42]],1.5,blush);m.vein(snout,[[.1,.58],[.36,.64],[.7,.58]],1.5,blush)
 // Lower jaw. The lip runs from the corner of the mouth to the chin.
 const jaw=weave([
  [[79,143,203],[86,134,205],[84,120,213]],[[73,122,195],[80,111,198],[78,97,206]],[[67,106,185],[74,93,187],[70,80,196]],
  [[54,92,170],[59,81,168],[56,70,177]],[[38,83,157],[41,72,153],[38,60,157]],[[20,80,151],[21,72,147],[20,67,153]],[[0,79,149],[0,71,145],[0,65,151]]
 ])
 const chin=m.sheet(jaw,{nu:14,nv:4,thick:2,rim:1.8,rims:[1,1,1,0],up:[.5,.2,-1],paint:(u,v)=>v<.45?rose:v>.75?deep:pink})
 m.vein(chin,[[.06,.3],[.35,.35],[.72,.4]],1.4,blush,{n:10})
 // Thorny petals under the jaw.
 for(const [spine,w,up] of [
  [[[66,100,186],[74,86,186],[84,66,182]],13,[1,.3,-1]],[[[24,78,151],[29,64,146],[34,46,143]],13,[.2,.2,-1]],[[[88,160,207],[96,146,204],[95,124,201]],14,[.5,.3,-1]]
 ]){const p=m.sheet(petal(spine,w,{up,shape:[1,.95,.7,.36,0],cup:.2}),{nu:5,nv:4,thick:1.2,rim:1.7,rims:[1,1,0,1],up,paint:(u,v)=>u<.3?deep:u>.7?rose:pink});m.vein(p,[[.05,.5],[.4,.5],[.8,.5]],1.1,deep)}
 // Cheek between the corner of the mouth and the fender.
 m.sheet(weave([[[84,151,199],[80,140,205],[82,112,211]],[[95,160,212],[90,142,222],[90,112,226]],[[101,184,236],[100,164,240],[95,142,240]],[[99,197,266],[102,184,268],[97,166,268]]]),
  {nu:6,nv:4,thick:1,rims:[0,0,1,0],up:[1,0,-.5],paint:(u,v)=>v<.5?pink:deep})
 // Throat: the mouth opening pulled back into the dark.
 const open=[...seq(8,i=>mask(.70*(1-i/8),1)),...seq(9,i=>mask(.70*i/8,1)).map(([x,y,s])=>[-x,y,s]),
  ...seq(9,i=>jaw(i/8,0)).map(([x,y,s])=>[-x,y,s]),...seq(8,i=>jaw(1-(i+1)/8,0))]
 const back=[0,112,204],gullet=(p,mat)=>m.add(p,unit(diff(back,p)),mat)
 const rings=[[0,plum],[.16,maw],[.5,maw],[.8,pitch],[1,pitch]].map(([k,mat])=>open.map(p=>{
  const q=[p[0]*(1-.55*k*k),lerp(p[1],back[1],k*k*.7),lerp(p[2],back[2],1-(1-k)**1.6)]
  return gullet(q,mat)
 }))
 m.stitch(rings,true);m.stitch([rings.at(-1),open.map(()=>m.add(back,[0,0,-1],pitch))],true)
 // Fangs bow outward. They are tan at the gum and down the inner side.
 const fang=(a,b,r)=>{
  const bow=(k,q)=>{const [x,y,s]=blend(a,b,k);return [x+q*r*.42,y,s-q*r*.3]}
  m.tube([[...a,r],[...bow(.34,.9),r*.88],[...bow(.68,.8),r*.55],[...b,.2]],(t,v)=>t<.14||v>.36&&v<.66?tan:ivory,{n:9,k:3,flat:.8,axis:[1,0,0]})
 }
 for(const [a,b,r] of [
  [[13,158,137],[12,131,130],4.6],[[28,162,143],[23,119,132],8.4],[[46,160,153],[41,114,142],8.8],[[61,157,171],[57,121,158],8],[[76,156,192],[70,131,180],6.6]
 ])fang(a,b,r)
 for(const [a,b,r] of [[[33,73,163],[34,105,153],7],[[50,80,175],[51,113,165],7],[[63,93,190],[60,124,180],6.4],[[72,114,201],[68,137,193],4.6]])fang(a,b,r)
 // The tongue rolls over the lip and flicks up at the tip.
 const lick=m.tube([[0,100,196,24],[0,112,174,26],[0,113,154,26],[-1,103,139,23.5],[-4,86,131,19],[-7,68,127,16],[-5,52,121,14.4],[4,41,113,12.4],[15,38,105,9.8],[25,45,98,6.2],[29,58,96,1.4]],
  (t,a)=>abs(a-.5)<.3?pink:deep,{n:16,k:3,flat:.40,sides:once,axis:[1,0,0]})
 m.vein(lick,[[.08,.75],[.3,.75],[.62,.75]],2.4,wine,{n:12,lift:.7});m.vein(lick,[[.08,.25],[.3,.25],[.62,.25]],2.4,wine,{n:12,lift:.7})
 for(const v of [.66,.84,.16,.34])m.vein(lick,[[.12,v],[.32,v],[.56,v]],3,blush,{n:12,lift:.6})
 for(const [u,v] of [[.17,.84],[.25,.67],[.31,.86],[.21,.33]])m.vein(lick,[[u,v],[u+.05,v]],2.6,blush,{n:6,lift:.8,taper:t=>sqrt(sin(PI*t))})
 // Filaments standing in the fold of the brow.
 m.stamen([[0,176,196],[0,196,206],[0,221,222]],7.6,once)
 m.stamen([[7,176,196],[15,193,197],[25,209,196]],7.2)
}

// Bonnet, wheel arches, flanks and the blades below the doors.
const arch=(top,lip,edge,first=[])=>weave(top.map(([s,y],i)=>{
 if(first[i])return first[i]
 const [a,b]=lip[i],e=edge[i]
 return [[90,y-1,s],[lerp(100,113,e),y+1,s],[lerp(104,131,e),lerp(y,b,.16),lerp(s,a,.16)],[lerp(106,142,e),lerp(y,b,.58),lerp(s,a,.58)],[lerp(106,144,e),b,a]]
}))
function body(m,lid){
 const bonnet=lid.sheet(weave([
  [[0,172,190],[30,187,212],[60,198,238],[104,196,262]],[[0,184,225],[33,190,236],[66,198,254],[106,197,276]],
  [[0,195,262],[36,198,266],[70,200,280],[104,196,292]],[[0,206,298],[36,206,298],[72,204,301],[98,196,310]]
 ]),{nu:6,nv:6,thick:1,rims:[0,0,0,1],up:[0,1,0],paint:(u,v)=>u<.35&&v<.6?deep:u<.7?pink:rose})
 lid.vein(bonnet,[[.1,.05],[.5,.12],[.9,.1]],1.6,wine);lid.vein(bonnet,[[.2,.35],[.55,.42],[.95,.38]],1.8,wine);lid.vein(bonnet,[[.3,.2],[.6,.26],[.95,.24]],1.5,blush)
 // Petal that runs from the brow to the foot of the windscreen.
 const ear=lid.sheet(petal([[100,192,252],[110,199,272],[109,202,298],[97,199,328]],15,{up:[.5,1,0],shape:[.1,.8,1,.7,0],cup:-.25}),{nu:7,nv:4,up:[.4,1,0],paint:(u,v)=>u<.2?deep:v>.6?rose:pink})
 lid.vein(ear,[[.1,.5],[.5,.45],[.92,.5]],1.4,deep)
 const front=m.sheet(arch(
  [[227,146],[238,176],[262,191],[290,193.5],[318,185],[338,163],[348,135],[347,116],[339,105]],
  [[222,138],[237,157],[258,171],[283,173.5],[307,166],[326,146],[335,123],[338,111],[339,105]],
  [1,1,1,1,1,.95,.8,.55,.35],
  [[[92,190,252],[109,185,247],[124,177,244],[137,165,244],[147,147,248]],[[90,192,257],[112,192,255],[131,184,253],[142,174,253],[146,161,254]]]),{nu:16,nv:7,thick:2.4,rim:2.4,up:[1,1,0],rims:[0,1,1,1],paint:(u,v)=>v>.86?deep:v>.62?rose:v>.36?blush:pink,under:()=>plum})
 const rear=m.sheet(arch(
  [[484,126],[482,160],[491,187],[511,205],[539,213.5],[567,214.5],[596,205],[616,187],[626,170],[622,153]],
  [[484,126],[487,134],[495,150],[511,166],[534,178],[563,182.5],[590,176],[608,165],[618,157],[622,153]],
  [.35,.7,.95,1,1,1,1,1,1,.95]),{nu:17,nv:7,thick:2.4,rim:2.4,up:[1,1,0],rims:[0,1,1,1],paint:(u,v)=>v>.86?deep:v>.62?rose:v>.36?blush:pink,under:()=>plum})
 for(const p of [front,rear]){
  m.vein(p,[[.12,.80],[.45,.84],[.9,.80]],1.5,wine,{n:14});m.vein(p,[[.2,.34],[.5,.28],[.85,.4]],1.7,deep,{n:12});m.vein(p,[[.3,.55],[.5,.52],[.72,.55]],1.6,blush,{n:8})
 }
 // Doors.
 const side=m.sheet(weave([
  [[90,199,300],[103,185,308],[107,161,322],[103,138,332],[94,110,338]],[[92,199,345],[104,185,347],[108,161,350],[105,133,352],[94,106,353]],
  [[92,199,400],[104,185,400],[108,161,400],[105,131,400],[93,107,400]],[[92,200,440],[104,187,438],[108,165,436],[106,140,434],[97,116,432]],
  [[92,205,485],[105,192,478],[110,170,470],[108,148,464],[101,124,460]],[[92,211,528],[107,198,512],[111,177,498],[108,155,490],[101,134,488]]
 ]),{nu:12,nv:8,thick:1.2,rims:[0,1,0,0],up:[1,0,0],paint:(u,v)=>v<.10?rose:v<.55?pink:v>.8?wine:deep})
 const D=(s,y)=>pin((u,v)=>{const p=side.f(u,v);return [p[2],p[1]]},s,y)
 const line=(pts,w,mat,o)=>m.vein(side,pts.map(p=>D(...p)),w,mat,o)
 const even={taper:()=>1}
 line([[318,196.5],[370,197],[430,198]],1.4,ink,{n:8,...even});line([[422,198],[433,192],[431,182],[425,172]],.8,ink,{n:7,...even})
 line([[409,188],[416,190],[426,189]],.9,ink,even);line([[410,185],[418,184.5],[426,187]],.7,wine,even)
 line([[312,193],[328,189],[344,182]],1.6,ink);line([[312,196],[330,193],[352,189]],2.4,blush)
 line([[345,176],[352,164],[354,150]],2,deep);line([[440,196],[470,200],[500,205]],2.6,blush);line([[498,200],[478,184],[446,166],[430,150]],2.2,wine,{n:9})
 line([[486,190],[470,180],[452,172]],2,blush);line([[402,150],[424,166],[440,186]],1.8,deep);line([[424,140],[446,142],[470,136]],2.4,ink);line([[432,130],[452,134],[474,128]],2,blush)
 const blade=m.sheet(weave([
  [[104,112,336],[104,109,337],[102,105,338]],[[108,124,362],[109,114,364],[103,105.5,366]],[[109,130,396],[110,117,400],[104,106,404]],
  [[109,136,424],[110,126,428],[105,114,432]],[[108,139,454],[108,139,454],[108,139,454]]
 ]),{nu:8,nv:4,thick:1.4,rim:2,up:[1,0,0],paint:(u,v)=>v<.4?pink:deep})
 m.vein(blade,[[.1,.5],[.5,.42],[.92,.5]],1.8,rose)
 // Loose petals flare from the front corner and behind the rear wheel.
 const flare=(spine,w,up,o={})=>{
  const p=m.sheet(petal(spine,w,{up,shape:[.95,1,.9,.66,.34,0],cup:-.18}),{nu:8,nv:5,thick:1.6,rims:[1,1,0,1],up,paint:(u,v)=>u<.2?deep:v<.28||v>.76?blush:u<.6?pink:rose,...o})
  m.vein(p,[[.05,.5],[.45,.46],[.9,.5]],1.7,deep);m.vein(p,[[.2,.72],[.5,.76],[.84,.62]],1.2,deep);return p
 }
 const shady={paint:(u,v)=>u<.3?wine:v<.4?pink:deep}
 flare([[90,168,238],[108,168,238],[122,156,240],[130,136,242]],13,[.35,.5,-.9],shady)
 flare([[84,174,622],[104,168,638],[118,149,649],[125,118,655]],18,[.55,.3,.8],shady)
}

// Glasshouse and the lily on its roof.
function cabin(m){
 const roof=weave([
  [[0,206,290],[40,206,291],[72,203,294],[81,200,298],[90,196,302]],[[0,222,316],[38,221,317],[65,217,320],[77,207,320],[90,196,322]],
  [[0,234,342],[36,233,343],[61,229,346],[75,215,346],[90,196,346]],[[0,239,376],[36,238,376],[61,233,376],[76,216,376],[90,196,376]],
  [[0,240,418],[36,239,418],[61,234,418],[76,216,418],[90,197,418]],[[0,236,452],[36,235,452],[60,231,450],[75,216,450],[90,199,450]],
  [[0,224,484],[36,223,484],[60,220,482],[76,211,482],[92,203,482]],[[0,210,518],[38,210,518],[64,209,516],[82,207,514],[94,205,514]]
 ])
 const shell=m.sheet(roof,{nu:18,nv:9,thick:0,rims:[0,0,0,0],up:[0,1,0],single:true,paint:()=>glass})
 m.decal(shell,[[.10,.12],[.30,.12]],[[.10,.24],[.30,.22]],sheen,{n:5,k:1,lift:.2,sides:left});m.decal(shell,[[.10,.26],[.30,.24]],[[.10,.29],[.30,.27]],sheen,{n:5,k:1,lift:.2,sides:left})
 m.decal(shell,[[.30,.94],[.38,.62]],[[.36,.94],[.44,.62]],sheen,{n:4,k:1,lift:.2});m.decal(shell,[[.38,.94],[.46,.62]],[[.40,.94],[.48,.62]],sheen,{n:4,k:1,lift:.2})
 m.decal(shell,[[.80,.05],[.94,.05]],[[.80,.2],[.94,.24]],sheen,{n:4,k:1,lift:.2,sides:right})
 const rail=(p,r,mat=pink)=>m.tube(p.map(q=>[...q,r]),mat,{n:7,k:3,flat:.6})
 rail([[90,197,302],[80,207,319],[64,226,341],[60,234,362],[60,237,390],[60,237,420],[61,233,448]],4.2)
 rail([[62,235,424],[77,217,426],[91,198,428]],4.2)
 const post=m.sheet(weave([[[56,238,436],[58,236,450],[58,232,462]],[[70,223,448],[72,222,466],[70,218,484]],[[86,208,462],[90,206,484],[86,204,508]],[[93,200,466],[97,199,488],[95,201,518]]]),
  {nu:5,nv:4,thick:1.6,rim:1.8,up:[1,.6,0],rims:[1,1,0,0],paint:(u,v)=>v<.4?rose:v>.7?deep:pink})
 m.vein(post,[[.1,.5],[.5,.45],[.95,.4]],1.6,blush)
 m.tube([[0,205,294,2.2],[40,205,295,2.2],[74,202,298,2.2],[88,198,304,2.2]],ink,{n:5,k:2})
 // Six petals: a pair ahead, one over each door and a pair behind. They part
 // along the centreline, so the stamens stand clear from ahead and behind.
 const lily=(rows,o={})=>{
  const p=m.sheet(weave(rows),{nu:14,nv:8,thick:1.7,rim:2.4,paint:bloomed,under:(u,v)=>u>.8?deep:wine,...o})
  creases(m,p,1.7)
 }
 lily([
  [[1,246,414],[7,248,415],[12,248,412]],[[5,247,440],[25,262,440],[47,261,428]],[[13,247,470],[44,272,468],[80,258,453]],
  [[33,248,499],[60,274,494],[89,257,480]],[[60,254,517],[73,268,513],[89,257,503]],[[96,257,529],[96,257,529],[96,257,529]]
 ])
 lily([
  [[1,246,400],[7,248,400],[12,248,402]],[[5,246,374],[25,260,374],[47,259,386]],[[13,245,346],[43,267,346],[78,254,362]],
  [[32,242,316],[58,263,319],[85,249,332]],[[58,239,300],[71,251,303],[86,243,311]],[[95,225,284],[95,225,284],[95,225,284]]
 ])
 lily([
  [[8,247,398],[10,248,407],[8,247,416]],[[36,252,372],[38,254,407],[36,252,440]],[[66,249,344],[68,256,404],[66,249,462]],
  [[84,240,346],[90,249,402],[86,241,458]],[[95,232,376],[99,237,404],[96,233,430]],[[108,219,408],[108,219,408],[108,219,408]]
 ])
 // Their shaded undersides, down to the roof.
 m.sheet(weave([[322,235,.82,236],[340,243,.96,229],[374,243,1,228],[438,243,1,228],[470,243,.97,229],[492,234,.84,235]].map(([s,y,k,low])=>[[0,y,s],[34*k,y+5*k,s],[60*k,y+3*k,s],[74*k,lerp(low,y,.55),s],[77*k,low,s]])),
  {nu:8,nv:6,thick:0,rim:1.6,rims:[0,1,1,1],single:true,paint:(u,v)=>v>.75?plum:wine})
 // The small petal at the front and back of the roof.
 for(const [s,d] of [[366,-1],[450,1]]){
  const p=m.sheet(petal([[0,247,407+d*8],[0,248,s],[0,245,s+d*24],[0,234,s+d*42]],31,{shape:[.3,.8,1,.72,0],cup:.1}),{nu:7,nv:6,sides:once,paint:(u,v)=>u<.3?wine:u<.5?deep:min(v,1-v)<.2||u>.86?blush:pink})
  m.vein(p,[[.1,.5],[.5,.5],[.9,.5]],1.6,wine)
 }
 m.ball([0,247,407],11,amber,{sides:once,squash:.5})
 m.stamen([[0,246,407],[0,264,407],[0,288,407]],9,once)
 for(const s of [390,424])m.stamen([[4,247,lerp(407,s,.4)],[16,262,s],[27,279,lerp(407,s,1.7)]],8)
}

// Tail: trumpet petals over the deck, burning lamps and the great flower.
function tail(m){
 const deck=m.sheet(weave([
  [[0,209,512],[40,209,512],[78,207,510],[104,204,506]],[[0,212,552],[42,214,552],[82,213,550],[110,207,548]],
  [[0,206,600],[42,208,600],[82,207,600],[106,200,600]],[[0,192,644],[40,196,642],[80,196,640],[104,190,634]]
 ]),{nu:7,nv:7,thick:1,rims:[0,0,1,0],paint:(u,v)=>v>.75?pink:deep})
 for(const [p,sides] of [
  [petal([[0,212,516],[0,218,556],[0,213,604],[0,196,648]],32,{shape:[0,.30,.66,1],cup:.10}),once],
  [petal([[4,213,518],[34,220,552],[66,217,594],[90,203,626],[104,196,644]],27,{shape:[0,.6,1,.82,0],cup:-.12}),both]
 ]){const q=m.sheet(p,{nu:9,nv:6,sides,paint:(u,v)=>v<.25||v>.75?blush:u<.3?deep:pink});m.vein(q,[[.05,.5],[.5,.5],[.95,.5]],2,deep,{n:9});m.vein(q,[[.25,.3],[.6,.28],[.95,.3]],1.6,wine);m.vein(q,[[.25,.7],[.6,.72],[.95,.7]],1.6,wine)}
 // Lower petals hang behind the wings.
 const hang=m.sheet(weave([[[28,172,640],[60,174,644],[94,172,642]],[[30,158,646],[64,160,650],[95,158,648]],[[40,147,648],[72,146,652],[93,146,650]],[[78,137,650],[82,136,652],[88,136,651]],[[84,126,650],[84,126,650],[84,126,650]]]),{nu:6,nv:7,thick:1.5,up:[0,0,1],paint:(u,v)=>u<.3?wine:u<.5?deep:pink})
 m.vein(hang,[[.95,.5],[.6,.6],[.3,.72]],1.7,deep);m.vein(hang,[[.72,.4],[.5,.3],[.3,.2]],1.7,blush)
 const wing=weave([
  [[18,200,622],[22,194,638],[24,184,647],[24,174,651],[20,166,647]],[[52,206,616],[54,202,634],[55,190,649],[54,175,656],[52,163,652]],
  [[86,208,610],[88,205,634],[89,192,652],[89,176,661],[84,162,657]],[[114,205,606],[117,199,634],[117,187,655],[115,176,664],[110,167,663]],
  [[135,189,626],[138,183,645],[138,176,657],[135,169,664],[130,165,666]],[[148,155,668],[148,155,668],[148,155,668],[148,155,668],[148,155,668]]
 ])
 const fan=m.sheet(wing,{nu:13,nv:9,thick:2.4,rim:2.4,up:[0,.5,1],rims:[1,1,0,1],paint:(u,v)=>v<.25?rose:v<.46?blush:v>.86?rose:pink})
 const W=(x,y)=>pin(wing,x,y),lamp=(a,b,mat,lift)=>m.decal(fan,a.map(p=>W(...p)),b.map(p=>W(...p)),mat,{n:10,lift})
 lamp([[28,180],[52,183],[76,189.5],[102,189.5]],[[28,179],[42,172],[70,170.5],[102,188]],wine,.6)
 lamp([[32,180],[54,183.5],[76,188.5],[98,188.6]],[[32,179],[44,173],[70,172],[98,187.8]],ink,.9)
 lamp([[36,179.5],[56,183],[76,187],[93,187.4]],[[36,178.8],[47,174.5],[70,173.8],[93,186.6]],amber,1.25)
 lamp([[41,179],[58,182],[74,185],[87,185.6]],[[41,178.2],[50,175.6],[69,175.2],[87,184.8]],gold,1.55)
 lamp([[46,178.6],[60,180.6],[73,183],[80,183.4]],[[46,178],[53,176.6],[68,176.6],[80,182.2]],cream,1.85)
 for(const [path,w,mat] of [[[[30,186],[60,195],[96,199]],1.6,deep],[[[136,164],[112,172],[92,172],[70,168]],1.7,deep],[[[104,193],[122,184],[138,166]],1.3,deep],[[[40,168],[66,166.5],[100,167]],1.5,blush]])
  m.vein(fan,path.map(p=>W(...p)),w,mat,{n:9})
 // The flower that hides the spare wheel.
 const bloom=(spine,w,shape,o={})=>{
  const p=m.sheet(petal(spine,w,{up:[0,.2,1],shape,cup:.16}),{nu:8,nv:6,thick:1.7,rim:2.1,up:[0,0,1],
   paint:(u,v)=>{const e=min(v,1-v);return u<.2?ember:u<.36?deep:e<.24||u>.84?blush:rose},...o})
  m.vein(p,[[.12,.5],[.4,.5],[.74,.5]],1.5,wine);m.vein(p,[[.2,.36],[.4,.28],[.66,.26]],1.1,deep);m.vein(p,[[.2,.64],[.4,.72],[.66,.74]],1.1,deep)
 }
 const oval=[.24,.62,.92,1,.9,.6,0],drop=[.16,.5,.86,1,.86,.46,0]
 m.stamen([[8,190,648],[19,208,640],[33,227,632]],7.4);m.stamen([[0,196,640],[0,218,634],[0,234,628]],7.6,once)
 bloom([[0,186,656],[0,200,655],[0,219,650],[0,241,641]],16,oval,{sides:once})
 bloom([[3,186,658],[18,193,660],[34,200,660],[49,207,656]],15.5,[.24,.60,.90,1,.98,.80,.2])
 bloom([[0,178,658],[0,158,664],[0,134,662],[0,105,650]],30,drop,{sides:once})
 bloom([[3,178,661],[16,171,665],[30,164,666],[45,153,662]],15.5,[.24,.60,.90,1,.98,.80,.2])
 for(const [a,b] of [[[0,186,665],[0,203,667]],[[6,184,665],[17,192,668]],[[5,178,665],[14,172,669]]])m.tube([[...a,3],[...blend(a,b,.6),3],[...b,3.6]],t=>t<.4?amber:gold,{n:6,k:1,sides:a[0]?both:once})
 m.ball([0,182,665],10,amber,{sides:once,n:12,k:8});m.ball([0,183.4,667.2],8.6,gold,{sides:once,n:12,k:8});m.ball([-3,188,673.4],2.6,shine,{sides:once,n:6,k:4})
}

// Vines, buds and leaves.
const green=(u,v)=>v<.14||v>.86?leaf:v<.5?lime:leaf
function sprout(m,spine,w,up,sides,o={}){
 const p=m.sheet(petal(spine,w,{up,shape:[.10,.74,1,.94,.68,.32,0],cup:.18,...o}),{nu:12,nv:6,thick:1.3,rim:1.8,up,sides,paint:green,under:(u,v)=>v<.5?leaf:lime})
 m.vein(p,[[.02,.5],[.4,.5],[.92,.5]],1,ink,{taper:t=>1-.7*t});m.vein(p,[[.25,.5],[.4,.7],[.52,.78]],.7,moss);m.vein(p,[[.45,.5],[.58,.68],[.7,.74]],.7,moss);m.vein(p,[[.25,.5],[.4,.3],[.52,.22]],.7,leaf)
}
const vine=(m,path,r,sides=both)=>m.tube(path.map(p=>p.length>3?p:[...p,r]),(u,a)=>a<.05||a>.8?lime:a>.3&&a<.6?moss:leaf,{n:8,k:3,sides})
function bud(m,base,tip,r,sides){
 const at=(k,q)=>[...blend(base,tip,k),r*q]
 const b=m.tube([at(0,.35),at(.14,.82),at(.32,1.02),at(.5,.94),at(.68,.66),at(.84,.32),at(1,0)],t=>t<.2?deep:t<.72?pink:rose,{n:12,k:3,sides})
 for(let i=0;i<4;i++){
  const v=i/4+.06
  if(i%2)m.vein(b,[[.06,v],[.4,v+.10],[.98,v+.04]],.9,ink,{n:9,taper:t=>1-.75*t});m.vein(b,[[.16,v+.14],[.4,v+.2],[.74,v+.12]],2.2,blush,{n:6});m.vein(b,[[.1,v-.05],[.3,v-.03],[.6,v+.02]],1.7,deep,{n:6})
 }
 // Sepals clasp the base.
 const t=unit(diff(tip,base)),a=unit(cross(t,[.3,.2,1])),c=cross(t,a)
 for(let i=0;i<5;i++){
  const q=tau*i/5,d=along(scale(a,cos(q)),c,sin(q)),g=(k,w)=>along(blend(base,tip,k),d,r*w)
  m.sheet(petal([g(-.06,.2),g(.07,.74),g(.2,1.04),g(.36,1.16)],r*.36,{up:d,shape:[.9,1,.6,0],cup:-.3}),{nu:4,nv:3,thick:.8,rim:1.3,up:d,sides,rims:[1,1,0,1],paint:(u,v)=>v<.5?leaf:lime,under:()=>moss})
 }
}
function vines(m){
 // Rear left: the tall bud. Front right: the small one.
 vine(m,[[96,208,492,3],[98,213,497,8],[99,214,512,7.4],[101,218,528,7],[104,229,541,6.4],[107,244,547,6],[111,256,556,5.4],[114,262,563,4.8]],7,left)
 bud(m,[114,261,562],[137,276,618],17.5,left)
 vine(m,[[92,204,322,3],[95,206,313,8.4],[103,210,302,8],[114,216,295,7.2],[121,224,297,6.4],[119,231,305,5.8],[113,237,311,5.2],[112,245,312,4.6]],6,right)
 bud(m,[112,246,312],[116,274,308],13,right)
 // Leaves and tendrils on the rear fenders.
 vine(m,[[106,208,545,3],[110,216,552,5.6],[116,219,565,4.8],[122,220,582,3.6]],5)
 sprout(m,[[117,219,572],[127,223,590],[138,222,608],[152,229,630]],15,[.9,.4,-.3],both)
 vine(m,[[110,214,551,4],[112,226,556,3.4],[114,233,563,2.6],[116,232,570,1.8],[116,226,571,.6]],3,left)
 // Along the doors, ending in a curl.
 const X=112
 vine(m,[[104,140,346,4],[X,136,354,7.4],[X+1,131,369,7],[X+1,131,384,6.8],[X+1,137,402,6.4],[X+1,149,416,6.2],[X+1,163,428,6],[X+1,176,441,5.8],[X+1,184,455,5.6],[X+1,183,469,5.4],
  [X+1,174,475,5.2],[X+1,166,470,5],[X+1,166,463,4.8],[X+1,171,461,3.6]],7)
 sprout(m,[[X,149,355],[X+3,158,365],[X+3,168,377],[X+2,184,397]],18,[1,0,0],both)
 vine(m,[[X-1,134,366,3.4],[X+1,142,360,3],[X+1,150,356,2.4]],3)
 // Twisted roots lash the axles together.
 const root=(p,r=6.4)=>vine(m,p,r)
 root([[70,68,336],[74,70,362],[72,86,386],[68,99,410],[66,96,432],[70,80,458],[74,70,494]]);root([[66,98,336],[66,100,362],[70,92,386],[74,84,412],[72,92,436],[68,103,462],[64,100,494]])
 root([[72,74,392],[76,88,410],[74,101,434],[68,96,460],[66,84,488]],5.4)
}

// Dark structure behind the petals, coil springs and the two axles.
function frame(m){
 const rows=[[214,56,92,166],[226,44,92,176],[312,44,92,196],[326,84,100,196],[400,88,100,200],[492,88,100,204],[504,44,92,204],[600,42,92,188],[612,36,98,180]].map(([s,x,lo,hi])=>[[0,hi,s],[x*.8,hi,s],[x,hi-14,s],[x,lo+10,s],[x*.8,lo,s],[0,lo,s]])
 for(const side of both)m.stitch(rows.map(r=>r.map((p,i)=>m.add(p,unit([i?i>4?0:1:0,i<2?1:i>3?-1:0,0]),pitch,side))))
 for(const s of [-1,1]){const e=s<0?rows[0]:rows.at(-1);for(const side of both){const c=m.add([0,(e[0][1]+e[5][1])/2,e[0][2]],[0,0,s],pitch,side),v=e.map(p=>m.add(p,[0,0,s],pitch,side));for(let i=1;i<6;i++)m.indices.push(c,v[i-1],v[i])}}
 for(const [s,d] of [[axles[0],-1],[axles[1],1]]){
  m.tube([[0,hub,s,9],[40,hub,s,8],[92,hub,s,8]],groove,{n:8,k:0});m.ball([0,hub+3,s+d*4],19,pitch,{sides:once})
  m.tube([[0,96,s+d*22,8],[30,92,s+d*20,8],[62,76,s+d*8,8]],pitch,{n:6,k:2})
  // Coils.
  const lean=t=>[lerp(63,57,t),lerp(82,176,t),s+d*lerp(6,2,t)]
  m.tube([[...lean(0),6],[...lean(1),6]],pitch,{n:6,k:0})
  m.tube(seq(11*9+1,i=>{const t=i/99,c=lean(t),a=tau*i/9;return [c[0]-1+10*cos(a),c[1],c[2]+10*sin(a),3.1]}),(t,a)=>a>.3&&a<.7?deep:pink,{n:6,k:0,flat:1.1})
  // A green knot over each hub, and two crossed roots between them.
  const h=d<0?-13:0,q=d<0?22:0
  vine(m,[[64,90+h,s+d*13,5],[67,78+h,s+d*17,8.8],[67,66+h,s+d*17,8.8],[62,56+h,s+d*13,5]],8)
  vine(m,[[69,66+h,s+d*(20+q),6.4],[52,70+h,s+d*(32+q),7.4],[34,83+h,s+d*(38+q),7.4],[17,97+h,s+d*(40+q),6.8],[6,104+h,s+d*36,5.6]],6)
  vine(m,[[60,58+h,s+d*14,5],[42,62+h,s+d*(30+q),5.8],[21,76+h,s+d*(38+q),6],[0,84+h,s+d*(42+q),6]],6)
  vine(m,[[8,98+h,s+d*42,5.6],[24,106+h,s+d*46,5.6],[36,118+h,s+d*48,5.4],[34,132+h,s+d*48,4.8],[22,136+h,s+d*46,3]],5)
 }
}

// One wheel. Chevron lugs run round the tyre and a flower fills the rim.
function wheel(side,s,detail){
 const m=new Flora(),n=detail?36:22
 const P=(x,r,a)=>[x,hub+r*cos(a),s-r*sin(a)],N=(x,r,a)=>[x,r*cos(a),-r*sin(a)]
 const lathe=(profile,mats)=>{
  for(let j=1;j<profile.length;j++){
   const [a,b]=[profile[j-1],profile[j]],q=unit([a[1]-b[1],b[0]-a[0],0])
   m.stitch([a,b].map(([x,r])=>seq(n,i=>m.add(P(x,r,tau*i/n),N(q[0],q[1],tau*i/n),mats[j-1],side))),true)
  }
 }
 lathe([[73,40],[72,58],[77,66],[88,68.4],[146,68.4],[156,66],[161,59],[162,51],[160,45.5],[157,43.5],[155,42],[147,41]],
  [groove,tread,groove,groove,groove,tread,wall,lug,wall,ink,ink])
 const disc=(x,r,mat,d)=>{const c=m.add([x,hub,s],[d,0,0],mat,side),v=seq(n,i=>m.add(P(x,r,tau*i/n),[d,0,0],mat,side));for(let i=0;i<n;i++)m.indices.push(c,v[i],v[(i+1)%n])}
 disc(147,42,maw,1);disc(73.5,41,groove,-1);disc(72.8,27,wine,-1);disc(72.4,13,ink,-1)
 // Each lug starts at the crown, sweeps back and folds over the shoulder.
 const count=15,step=tau/count
 for(const half of [1,-1])for(let i=0;i<count;i++){
  const a0=step*(i+(half>0?0:.5))
  const spine=[[-6,74.2,.33,.055],[4,74.6,.28,.115],[13,74.6,.20,.135],[25,74.2,.09,.145],[36,72,.0,.162],[43,66.4,-.02,.172],[45.6,59.5,-.02,.168]].filter((_,j)=>detail||j%2<1)
  const top=spine.map(([x,r,a,w])=>[-1,1].map(k=>[117+half*x,r,a0+a+k*w])),foot=top.map(row=>row.map(([x,r,a])=>[x-half*(abs(x-117)>40?5:0),r-6.4,a]))
  const face=(rows,mat,q)=>m.stitch(rows.map(r=>r.map(([x,r1,a],k)=>m.add(P(x,r1,a),unit(q(x,a,k)),typeof mat==='function'?mat(k):mat,side))))
  face(top,k=>k?lug:wall,(x,a)=>{const e=max(0,abs(x-117)-30)/14;return N(half*e*1.4,1,a)})
  if(!detail)continue
  for(const k of [0,1])face(top.map((r,j)=>[r[k],foot[j][k]]),ink,(x,a)=>{const d=k?1:-1;return [0,-sin(a)*d,-cos(a)*d]})
  for(const [j,d] of [[0,-half],[6,half]])face([top[j],foot[j]],j?tread:ink,()=>[d,0,0])
 }
 // Hub flower.
 for(let i=0;i<5;i++){
  const a=-tau*i/5
  const f=petal([P(149,4,a),P(152,15,a),P(153.5,27,a),P(151.5,43,a)],15.5,{up:[1,0,0],shape:[.26,.56,.82,.98,1,.90,.66,.0],cup:-.1})
  const p=m.sheet(f,{nu:detail?9:4,nv:detail?5:2,thick:.6,rim:1.7,up:[1,0,0],sides:[side],single:true,paint:(u,v)=>u<.24?ember:u<.42?deep:min(v,1-v)<.2||u>.86?rose:pink})
  if(detail){m.vein(p,[[.2,.5],[.4,.5],[.66,.5]],1,wine,{n:4});m.vein(p,[[.3,.36],[.5,.3],[.7,.3]],.8,deep,{n:4})}
 }
 for(const [i,r] of [[0,25],[1,23],[2,24]]){
  const a=-tau*(i/5)+[0,-.15,.1][i]
  m.tube([[...P(153,5,a),2.6],[...P(156,15,a),2.4],[...P(156.5,r-3,a),2.6]],t=>t<.4?amber:gold,{n:detail?6:4,k:1,sides:[side]})
  m.ball(P(156.5,r-1,a),4.6,gold,{sides:[side],n:detail?8:5,k:detail?5:3})
 }
 m.ball([153,hub,s],8.8,amber,{sides:[side],n:detail?12:7,k:detail?7:4});m.ball([154.4,hub+.7,s],7.5,gold,{sides:[side],n:detail?12:7,k:detail?7:4})
 return m.finish()
}

// A smooth case round the tyre. Only its ink is drawn, as one unbroken line
// that also fills the notches between the lugs.
function tyre(side,s){
 const m=new Flora(),n=48,edge=[[70,40],[70.4,58],[73.5,67],[80,72.8],[92,74.8],[142,74.8],[154,72.8],[160.5,67],[163.4,58],[163.4,50]]
 m.stitch(edge.map(([x,r],j)=>{
  const a=edge[max(0,j-1)],b=edge[min(edge.length-1,j+1)],q=unit([a[1]-b[1],b[0]-a[0],0])
  return seq(n,i=>{const w=tau*i/n;return m.add([x,hub+r*cos(w),s-r*sin(w)],[q[0],q[1]*cos(w),-q[1]*sin(w)],ink,side)})
 }),true)
 return m.finish()
}

function createBloom(){
 const shell=new Flora(),nose=new Flora(),rump=new Flora(),hood=new Flora(),belly=new Flora(),wheels=[]
 body(shell,hood);cabin(shell);vines(shell);head(nose);tail(rump);frame(belly)
 for(const s of axles)for(const side of both){
  const [x,y,z]=place([side*117,hub,s])
  wheels.push({x,y,z,front:s===axles[0],mesh:wheel(side,s,true),low:wheel(side,s,false),line:tyre(side,s)})
 }
 return {name:'flower monster truck',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:hood.finish(),belly:belly.finish(),wheels,paints,ink:[.0135,.012],height:2.32,half:[1.25,2.2],ultimate:'bloom',streaks:['#ff3f92','#ffe0ee'],glow:'#ff3f92'}
}

// Two flowers for the windscreen, taken from the wheel hubs and the spare.
// Paint each once, with the same ink, creases and gold stamens as the truck.
function flower(count){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const g=canvas.getContext('2d'),colour=paints.map(([r,g,b])=>'rgb('+[r,g,b]+')')
 g.translate(256,256);g.scale(2.5,2.5)
 function shape(path,paint,line=0){
  const p=new Path2D(path)
  g.fillStyle=colour[paint];g.fill(p)
  if(line){g.strokeStyle=colour[ink];g.lineWidth=line;g.stroke(p)}
 }
 function dot(x,y,r,paint){
  g.fillStyle=colour[paint];g.beginPath();g.arc(x,y,r,0,tau);g.fill()
 }
 const hub=count===5
 for(let i=0;i<count;i++){
  g.save()
  g.rotate(i*tau/count)
  g.scale(hub?1.08:.89,!hub&&i===3?1:.89+.05*cos(i*4))
  shape('M0 1C-22 -12 -44 -62 -23 -88Q-3 -108 18 -92C46 -72 26 -18 0 1Z',blush,4)
  shape('M0 0C-29 -32 -30 -76 -11 -87C18 -97 35 -64 9 -17Z',hub?pink:rose)
  shape('M0 0Q-22 -21 -23 -55L-8 -35L-2 -49L8 -32L22 -53Q18 -20 0 0',deep)
  shape('M-5 -11Q-9 -39 1 -71L0 -37L6 -16Z',wine)
  shape('M-9 -30Q-21 -49 -16 -69Q-15 -48 -9 -30M9 -30Q20 -51 16 -65Q15 -48 9 -30',deep)
  shape('M-22 -76Q-17 -91 -1 -91Q-13 -85 -22 -76',shine)
  g.restore()
 }
 for(const a of [-1.1,0,1.1]){
  g.save();g.rotate(a)
  shape('M-4 -10L-3 -37H3L4 -10Z',amber,2)
  dot(0,-37,9,ink);dot(0,-37,6.5,gold);dot(-2,-39,2,shine)
  g.restore()
 }
 dot(0,0,21,ink);dot(0,0,18,amber);dot(-1,-3,15,gold);dot(-6,-9,5,shine)
 return canvas
}

return {createBloom,flower,Flora,run,weave,pin,along,clamp,both,left,right,once}
})();
