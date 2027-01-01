'use strict'

modules.raider=(()=>{
const {seq,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {along,clamp,both,once}=modules.bloom
const {Cruiser,rail,path}=modules.cloud

// The armoured muscle car: a purple fastback with riveted plates over its rear
// wheels, a bull bar, guns behind the grille and a rack of lights on the roof.
// It is traced from side, front, rear and plan drawings: X from the centreline,
// Y above the road, S from nose to tail, all in pixels of the side drawing.
// Every tone is the drawings' own and flat. Light catches the edges alone.
const ink=0,hi=1,light=2,fender=3,mid=4,side=5,dark=6,deep=7,plum=8,plateUp=9,plate=10,plateLow=11,plateHi=12,glass=13,sheen=14,streak=15,
 gleam=16,steel=17,iron=18,forge=19,pitch=20,coal=21,white=22,violet=23,orchid=24,night=25,lilac=26,crimson=27,magenta=28,gold=29,goldHi=30,goldLow=31,
 rubber=32,scuff=33,lug=34,rim=35,rust=36,spoke=37
const paints=[
 [6,5,8],[220,124,204],[143,71,136],[186,98,172],[125,62,121],[84,42,84],[60,29,61],[42,21,45],[62,30,68],[110,68,108],[82,48,82],[92,55,92],[178,114,166],[21,20,24],[56,50,61],[126,114,126],
 [184,157,171],[136,113,126],[86,70,83],[52,43,52],[15,13,17],[33,28,35],[252,248,254],[92,30,150],[164,86,198],[44,18,56],[200,158,214],[168,8,90],[232,36,128],[222,152,70],[255,210,130],[140,84,36],
 [79,62,66],[94,74,78],[54,42,46],[208,184,193],[82,54,53],[46,39,49]
].map(c=>[...c,8])
const size=.0067,axles=[236,614],hub=57
const place=([x,y,s])=>[x*size,y*size,(393-s)*size]
// From the drawings to the car.
const sideways=([s,y,c])=>[s,657-y,c],ahead=([x,y,c])=>[(225.5-x)/1.055,(973-y)/1.055,c],behind=([x,y,c])=>[(x-606)/1.055,(972-y)/1.055,c]
const L=l=>l.map(sideways),A=l=>l.map(ahead),R=l=>l.map(behind)
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mean=r=>scale(r.reduce((a,b)=>a.map((x,i)=>x+b[i])),1/r.length)
const area=p=>p.reduce((t,[x,y],i)=>{const q=p[(i+1)%p.length];return t+x*q[1]-q[0]*y},0)/2
// Move a closed outline inward, or outward if D is negative.
function inset(ring,d){
 const n=ring.length,k=area(ring)<0?-d:d
 const way=(p,q)=>{const x=q[0]-p[0],y=q[1]-p[1],l=Math.hypot(x,y)||1;return [-y/l,x/l]}
 return ring.map((p,i)=>{
  const a=way(ring[(i+n-1)%n],p),b=way(p,ring[(i+1)%n]),f=k/max(.45,1+a[0]*b[0]+a[1]*b[1])
  return [p[0]+(a[0]+b[0])*f,p[1]+(a[1]+b[1])*f]
 })
}

// The same for a flat ring in space, held short of its own middle.
function collar(ring){
 const c=mean(ring),turns=ring.map((p,i)=>cross(diff(p,c),diff(ring[(i+1)%ring.length],c))),up=turns.reduce((a,b)=>a.map((x,i)=>x+b[i])),way=unit(up)
 const round=ring.reduce((l,p,i)=>l+Math.hypot(...diff(ring[(i+1)%ring.length],p)),0),d=min(1.2,.45*Math.hypot(...up)/max(round,.01)),n=ring.length
 return ring.map((p,i)=>{
  const a=cross(way,unit(diff(p,ring[(i+n-1)%n]))),b=cross(way,unit(diff(ring[(i+1)%n],p))),f=d/max(.45,1+dot(a,b))
  return p.map((x,q)=>x+(a[q]+b[q])*f)
 })
}

class Raider extends Cruiser{
 constructor(at=place){super(at)}
 // Skin through rows of points. PAINT gives each cell its tone. The whole skin
 // shares one set of normals, so its outline stays closed at every corner.
 loft(rows,paint,{sides=both,out=[0,1,0],loop=false}={}){
  const h=rows.length,w=rows[0].length,at=(j,i)=>rows[clamp(j,0,h-1)][loop?(i+w)%w:clamp(i,0,w-1)],mid=rows.map(mean)
  const way=(a,b)=>{const d=diff(b,a),l=Math.hypot(...d);return l>1e-6?scale(d,1/l):[0,0,0]},turned=(a,b,c)=>along(way(a,b),way(b,c),1)
  const raw=rows.map((r,j)=>r.map((p,i)=>{const q=cross(turned(at(j,i-1),p,at(j,i+1)),turned(at(j-1,i),p,at(j+1,i))),l=Math.hypot(...q);return l>1e-6?scale(q,1/l):[0,0,0]}))
  const turn=rows.reduce((t,r,j)=>t+r.reduce((u,p,i)=>u+dot(raw[j][i],loop?diff(p,mid[j]):typeof out==='function'?out(p):out),0),0)<0?-1:1
  const normal=(j,i)=>scale(loop&&Math.hypot(...diff(at(j,0),at(j,1)))<1e-6?unit(mean(raw[j?j-1:1])):raw[j][i],turn)
  for(const s of sides){
   const seen=new Map(),put=(j,i,m)=>{
    if(loop)i%=w
    const key=(j*w+i)*80+m*2
    if(!seen.has(key))seen.set(key,this.add(rows[j][i],normal(j,i),m,s))
    return seen.get(key)
   }
   for(let j=1;j<h;j++)for(let i=0;i<w-(loop?0:1);i++){
    let m=typeof paint==='function'?paint(j-1,i):paint
    if(m===undefined)continue
    if(m===ink)m=.5
    const a=put(j-1,i,m),b=put(j-1,i+1,m),c=put(j,i+1,m),d=put(j,i,m);this.indices.push(a,b,c,a,c,d)
   }
  }
 }
 // Closed rings joined end to end, with a lid on both ends.
 prism(rings,paint,{sides=both,ends=[paint,paint]}={}){
  // A narrow collar keeps each lid flat right up to its edge.
  const lid=r=>r.map(()=>mean(r)),last=rings.length+1
  this.loft([lid(rings[0]),collar(rings[0]),...rings,collar(rings.at(-1)),lid(rings.at(-1))],(j,i)=>j<2?ends[0]:j>=last?ends[1]:typeof paint==='function'?paint(j-2,i):paint,{sides,loop:true})
 }
 // Box with bevelled edges, each face in its own tone. WARP bends it.
 brick([x0,x1],[y0,y1],[s0,s1],{top=mid,wall=side,front=wall,back=wall,under=ink,edge=top},{b=1.6,sides=both,warp=p=>p}={}){
  const ring=(s,k)=>[[x0+b+k,y1-k],[x1-b-k,y1-k],[x1-k,y1-b-k],[x1-k,y0+b+k],[x1-b-k,y0+k],[x0+b+k,y0+k],[x0+k,y0+b+k],[x0+k,y1-b-k]].map(([x,y])=>warp([x,y,s]))
  const round=[top,edge,wall,under,under,under,wall,edge]
  this.prism([ring(s0,b),ring(s0+b,0),ring(s1-b,0),ring(s1,b)],(j,i)=>round[i],{sides,ends:[front,back]})
 }
 // Raised piece on a panel: an ink rim, a wall, a bevel and a face. EDGE gives
 // the bevel's tone from the way it looks along the panel.
 slab(on,ring,face,{h=3,bevel=0,edge=()=>face,wall=ink,rim=2.6,cell=14,sides=on.sides}={}){
  const inner=bevel?inset(ring,bevel):ring,turn=area(ring)<0?-1:1
  if(rim)this.art(on,inset(ring,-rim),ink,.45,{cell,sides})
  const rows=[[ring,.2],[ring,bevel?h-min(h*.6,bevel*.7):h],...(bevel?[[inner,h]]:[])].map(([r,k])=>r.map(([a,b])=>on.at(a,b,k)[0]))
  const tone=ring.map((p,i)=>{const q=ring[(i+1)%ring.length],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return edge(turn*(q[1]-p[1])/l,-turn*(q[0]-p[0])/l)})
  this.loft(rows,(j,i)=>j?tone[i]:wall,{sides,loop:true})
  this.art(on,inner,face,h,{cell,sides})
 }
 // Thin line in space, for creases and the light along them.
 wire(points,r,mat=ink,{k=0,sides=both}={}){this.tube(points.map(p=>[...p,r]),mat+.5,{n:4,k,sides})}
 // Bolt head in a ring of ink.
 stud(on,[a,b],r=3,{sides=on.sides,q=1}={}){
  const disc=(k,x=0,y=0)=>seq(10,i=>[a+(x+k*cos(tau*i/10))*q,b+y+k*sin(tau*i/10)])
  this.art(on,disc(r+2.1),ink,.6,{cell:30,sides});this.slab(on,disc(r),plateHi,{h:1.8,rim:0,cell:30,sides,wall:deep+.5});this.art(on,disc(r*.5,-r*.2,r*.25),rim,2.1,{cell:30,sides})
 }
}
// Light falls on the bevels that face up.
const lit=(top=hi,rest=mid,low=dark)=>(x,y)=>y>.35?top:y<-.35?low:rest

// The upper body: the crease along the flanks, and the seam and sill above it.
const crease=rail([129,108,119.5],[138,118.5,115],[150,126,117.5],[165,130,122.5],[185,133,129],[210,134,135],[240,134.5,139.5],[270,132.5,138],[297,129,131.5],[340,127,132.5],[430,126,134],[525,126,136.5],[600,126,138],[706,119,130])
const sill=rail([104,70,120.5],[125,86,127],[140,98,132.5],[150,102,136],[170,106,143],[200,108.5,148],[240,110.5,151.5],[300,110,152.5],[332,106,152],[430,106,152],[500,106,153],[540,105,157.5],[580,104.5,161.5],[620,105,162],[650,107,159],[680,109,153],[706,110,145])
const flank=(s,y)=>{const [x,t]=crease(s);return [x-7*clamp((t-y)/80,0,1.3)**1.4,y,s]}
// The front edge of the nose, seen from above, and the brink of its opening.
const prow=rail([0,107],[37,107],[45,105],[52,103],[62,103],[70,104],[88,115],[108,129],[118,138],[126,149]),brow=rail([0,120.5],[70,120.5],[88,120],[108,119.5],[118,115])
const brink=rail([22,133],[31,140],[45,147],[60,149],[80,149],[100,145],[110,140],[116,135],[120,129])
const shoulder=(t,v)=>{
 const s=t<165?lerp(129,165,clamp((t-104)/61,0,1)):t,a=[...sill(t),t],b=[...crease(s),s],p=blend(a,b,v)
 return [p[0]+1.5*sin(PI*v),p[1]+3*sin(PI*v),p[2]]
}
// Roof edge, ridge and rear window.
const eave=rail([332,105.5,152.5],[350,97,166],[368,86,179.5],[386,78,189],[410,74.5,195],[440,73.5,198],[500,73.5,197.5],[540,75.5,192.5],[580,79,184],[620,84,174],[645,87,167.5])
const ridge=rail([366,197],[380,200.5],[400,203.5],[440,205.5],[500,205.5],[530,203],[557,198])
const pane=(s,v)=>{const [a,b]=sill(s),[c,d]=eave(s);return [lerp(a,c,v)+3.2*sin(PI*v)*clamp((d-b)/30,0,1),lerp(b,d,v),s]}
const glazed=(s,y)=>{const b=sill(s)[1],d=eave(s)[1];return pane(s,clamp((y-b)/max(1,d-b),-.1,1.1))}

function body(m){
 // Flanks, cut away round the wheels.
 const wall=m.panel(flank,[400,100],[1,0,0]),arch=(c,s)=>hub+sqrt(max(0,68**2-(s-c)**2))
 const strip=(from,to,n,foot,front)=>m.loft(seq(8,j=>seq(n+1,i=>{
  let s=lerp(from,to,i/n),y=0
  for(let k=0;k<5;k++){y=lerp(crease(s)[1],foot(s),j/7);if(front)s=lerp(brink(y),to,i/n)}
  return flank(s,y)
 })),front?side:dark,{out:[1,0,0]})
 strip(130,168,6,()=>25,true);strip(168,304,24,s=>arch(axles[0],s));strip(304,546,12,()=>58);strip(546,682,20,s=>arch(axles[1],s));strip(682,694,2,()=>66)
 // The door lies in three tones, with its shut lines and vents.
 m.art(wall,L([[304,569],[339,565],[380,558],[430,553],[480,551],[515,550],[515,599],[304,599]]),side,.25,{cell:20})
 m.art(wall,L([[316,599],[350,590],[372,581],[392,572],[415,566],[450,563],[518,560],[518,599]]),deep,.4,{cell:20})
 m.line(wall,L([[318,597],[350,590],[372,581],[392,572],[415,566],[450,563],[505,561]]),1.4,ink,{lift:.7,taper:t=>min(1,3*t)})
 m.line(wall,L([[337,522],[339.5,532],[340,560],[339.5,597]]),2.6);m.line(wall,L([[504,519],[507.5,530],[505,545],[499,565],[491,584],[486,597]]),2.6)
 m.slab(wall,L([[313,543.5],[329,543],[329,550],[313,550.5]]),light,{h:1.6,rim:2.6,bevel:1.2,edge:lit(hi,fender,mid)});m.slab(wall,L([[313,560],[330.5,559.5],[330.5,570.5],[313,571]]),lilac,{h:1.6,rim:2.6,bevel:1,edge:lit(lilac,lilac,fender)})
 // The seam of the front bumper, and light along the brink of the nose.
 m.line(wall,L([[159.5,536],[163,552],[164.5,570],[165,600],[162,628]]),2.8);m.line(wall,seq(9,i=>{const y=lerp(114,28,i/8);return [brink(y)+1.6,y]}),1.8,hi,{lift:.8})

 // Shoulders: from the seam of the bonnet and the window sill to the crease.
 const top=m.panel(shoulder,[300,.5],[0,1,0],both,.02)
 const stops=[...seq(9,i=>104+i*7.6),...seq(26,i=>172+i*21.36)]
 m.loft(stops.map(t=>seq(6,i=>shoulder(t,i/5))),light)
 const swoop=l=>path(l,3)
 m.art(top,[...swoop([[112,.62],[135,.45],[160,.42],[190,.42],[225,.5],[262,.66],[292,.93]]),[292,1],...seq(12,i=>[284-i*15.6,1])],fender,.35,{cell:8,step:.2})
 m.art(top,[[116,.78],[130,.55],[137,.5],[143,.66],[149,1],[121,1]],hi,1,{cell:4,step:.2})
 m.line(top,[[137,.02],[143,.34],[146,.7],[147,1]],2.6)
 m.wire(seq(30,i=>{const s=130+i*13.6;return along([...crease(s),s],[.6,.5,0],1)}),1.15,hi)
 m.line(top,[[332,.02],[336,.4],[337.5,1]],2.6,ink,{lift:.9});m.line(top,[[497,.02],[501,.4],[504,1]],2.6,ink,{lift:.9})
 m.art(top,[[372,.12],[392,.1],[391,.7],[380,.94],[366,.8]],mid,.4,{cell:12,step:.3})
 m.wire(seq(18,i=>{const t=104+i*11.6;return [...sill(t),t]}),1.3);m.wire(seq(10,i=>{const t=332+i*19;return [...sill(t),t]}),1.5)
 bonnet(m)
 // The deck behind the rear window falls away between the fenders.
 const fall=rail([640,168.5],[655,162.5],[675,153],[695,142],[706,137])
 const slope=(s,k)=>{const [x,y]=sill(max(s,640));return [x*k,lerp(fall(s),y,abs(k)**3),s]}
 m.loft(seq(9,j=>seq(7,i=>{const k=i/6;return slope(lerp(644-6*k*k,706,j/8),k)})),(j,i)=>j<2?deep:i<3?side:mid)
 const lid=m.panel(slope,[680,0],[0,1,0],once,.02)
 m.art(lid,[[684,-.32],[684,.32],[705,.32],[705,-.32]],mid,.3,{cell:30,step:.2});for(const k of both)m.line(lid,[[684,.32*k],[705,.32*k]],1.8);m.line(lid,[[684,-.32],[684,0],[684,.32]],1.8,ink,{n:1})
}

// The bonnet, one rail of [station, x, y] for each fold from the centre out.
function bonnet(m){
 const fold=[
  [[107,0,120.5],[140,0,130.5],[170,0,136.5],[200,0,140],[240,0,142],[276,0,143],[279,0,151],[292,0,156]],
  [[107,33,120.5],[140,34.5,130.5],[170,36.5,136.5],[200,38,140],[240,40,142],[276,42,143],[279,42,151],[293,42,156]],
  [[107,34,121.5],[120,35,128],[140,36.5,138],[170,38.5,147],[200,40,152.5],[240,42,156],[276,44,157.5],[294,45,157.5]],
  [[107,38,121.5],[120,44,127.5],[140,49,136.5],[160,54,143.5],[210,61,152.5],[276,69,156],[299,72,156.5]],
  [[106,40,120.5],[122,48.5,126],[140,57,133],[166,67,140],[200,74,146],[240,79,150],[276,83,152],[303,85,154]],
  [[105.5,42,120.8],[122,50,128],[140,59,135],[166,70,142.6],[200,78,148.6],[240,83,152.4],[276,86.5,154.3],[305,88.5,154.6]],
  [[103,54,121],[122,67,128],[140,78,135],[165,86,142.6],[200,92,149],[240,96,152.8],[276,98,154.2],[315,98,153.8]],
  [[104,70,120.5],[125,86,127],[150,102,136],[170,106,143],[200,108.5,148],[240,110.5,151.5],[300,110,152.5],[332,106,152]]
 ].map(r=>({at:rail(...r),from:r[0][0],to:r.at(-1)[0]}))
 // A narrow strip along the ridge keeps its bright line clear of its outline.
 const [ridge,slope]=fold.slice(2);fold.splice(3,0,{...ridge,at:s=>{const a=ridge.at(s),b=slope.at(s);return blend(a,b,min(.5,2.2/(b[0]-a[0])))}})
 const point=(i,k)=>{const {at,from,to}=fold[i],s=k<19?lerp(from,276,k/18):k<20?279:to;return [...at(s),s]}
 const tones=[mid,deep,light,light,dark,dark,mid,mid]
 m.loft(seq(21,k=>fold.map((_,i)=>point(i,k))),(k,i)=>i===0&&k>17?k===18?dark:mid:tones[i])
 const along=(i,a,b,up=.4)=>seq(b-a+1,j=>{const [x,y,s]=point(i,a+j);return [x,y+up,s]})
 m.wire(along(1,0,18),1.3);m.wire(along(3,0,19),1.05,hi);m.wire(along(4,0,18,.2),.8,fender);m.wire(along(6,1,20),1.3)
 const edge=seq(9,i=>shoulder(104,i/8));m.loft([edge,edge.map(([x])=>[x,min(117.5,brow(x)-.8),prow(x)+1])],mid,{out:[0,0,-1]})
 m.wire([...seq(12,i=>{const x=i/12*70;return [x,brow(x)+.2,prow(x)-.6]}),...edge.map(([x,y,s])=>[x,y,s-.6])],1.2,hi)
 const [a,b]=[4,18].map(k=>[point(0,k),point(1,k)]);m.wire([a[0],a[1]].map(([x,y,s])=>[x,y+.1,s]),.8,side);m.wire(b.map(([x,y,s])=>[x,y+.4,s]),1)
 const skin=m.panel((x,s)=>{
  const k=clamp((s-104)/(276-104),0,1)*18,r=fold.map((_,i)=>{const j=min(17,Math.floor(k));return blend(point(i,j),point(i,j+1),k-j)})
  let i=1;while(i<8&&r[i][0]<x)i++
  const f=(x-r[i-1][0])/(r[i][0]-r[i-1][0]);return [x,lerp(r[i-1][1],r[i][1],f),s]
 },[85,200],[0,1,0],both,.6)
 m.stud(skin,[80,164],3.4)
}

// Greenhouse: glass, pillars and roof.
function cabin(m){
 const wall=m.panel(glazed,[440,175],[1,0,0]),stations=[332,341,350,360,370,380,390,402,416,432,450,470,490,510,526,540,554,568,582,598,614,630,645]
 m.loft(stations.map(s=>seq(6,i=>pane(s,i/5))),light,{out:[1,.2,0]})
 // Side windows, in a dark frame with a bright line round it.
 const door=[...path([[343,502.5],[352,494],[366,482.5],[382,474],[400,467.5],[425,464.5],[455,464],[482,464.5]],3),[496,501.5]],vent=path([[490,466],[510,468],[530,471.5],[546,476.5],[554.5,482],[554.5,487],[546,491.5],[528,496.5],[503,501,1]],3)
 const whole=[...path([[336,506],[346,497],[362,482.5],[380,471],[400,464],[425,461],[455,460],[490,461.5],[515,464.5],[538,469.5],[554,476],[560,483],[558,489.5],[547,495.5],[528,500.5],[500,505,1]],3)]
 m.art(wall,L(inset(whole,-2.4)),hi,.25,{cell:14});m.art(wall,L(whole),ink,.5,{cell:14})
 m.art(wall,L(inset(whole,1.6)),side,.7,{cell:14});m.art(wall,L(inset(door,-1.6)),ink,.85,{cell:14});m.art(wall,L(inset(vent,-1.6)),ink,.85,{cell:14})
 m.art(wall,L(inset(door,1)),glass,1,{cell:14});m.art(wall,L(inset(vent,1)),glass,1,{cell:14})
 m.art(wall,L(path([[408,500],[425,488],[445,478.5],[466,472],[483,469,1],[486.5,477,1],[468,481],[450,488],[434,500,1]],3)),sheen,1.15,{cell:14});m.art(wall,L([[496,473],[520,472],[536,476],[520,478.5],[499,480]]),sheen,1.15,{cell:14})
 m.line(wall,L([[485,464],[500,503]]),1.6,plateHi,{lift:1.3})
 // Windscreen between the bonnet and the roof.
 const low=rail([0,156,291],[42,156.6,293],[70,156.2,299],[86,154.6,306],[98,153,320]),high=rail([0,196.5,365.5],[40,195.5,367.5],[60,193,373],[70,189.5,381.5])
 const screen=(q,v)=>{const k=abs(q),a=low(k*98),b=high(k*70);return [q*lerp(98,70,v),lerp(a[0],b[0],v)+2.4*sin(PI*v),lerp(a[1],b[1],v)-1.6*sin(PI*v)]}
 const front=m.panel((q,v)=>screen(q/100,v/100),[0,50],[0,1,-1],once,1)
 // Glass and pillars are one skin, so that one outline runs over them all.
 const post=seq(7,j=>{const v=j/6,s=lerp(334,386,v),e=[...eave(s),s],p=screen(1,v);return [e,blend(p,e,.35),...seq(17,i=>screen(1-i/8,v)),...[blend(p,e,.35),e].map(([x,y,s])=>[-x,y,s])]})
 m.loft(post,(j,i)=>i===0||i===19?light:i===1||i===18?mid:glass,{sides:once,out:[0,1,-1]})
 // The streaks lean as they do in the front drawing.
 const shine=(on,wide,[a,b,c,d],mat)=>{const edge=(p,q)=>seq(7,i=>{const v=lerp(.03,.97,i/6);return [100*lerp(p,q,i/6)/wide(v),100*v]});m.art(on,[...edge(a,c),...edge(b,d).reverse()],mat,.8,{cell:12.5,step:100/6})}
 const broad=v=>lerp(98,70,v);shine(front,broad,[41,9,17,-12.5],streak);shine(front,broad,[-6,-15.5,-24,-34.5],sheen)
 m.wire(seq(9,j=>{const [x,y,s]=screen(1,j/8);return [x,y+.3,s]}),1.5);m.wire(seq(9,j=>{const s=lerp(336,392,j/8),[x,y]=eave(s);return [x+.3,y+.5,s]}),1.2,hi)
 // Roof.
 const over=(k,s)=>{const [x,y]=eave(s),q=abs(k);return [k*x,y+(ridge(clamp(s,366,557))-y)*(1-q**2.4)**.7,s]}
 const start=k=>366+18*abs(k)**2.6,end=k=>558+5*abs(k)**2
 const edge=[0,.2,.4,.6,.75,.88,1]
 m.loft(seq(13,j=>edge.map(k=>over(k,lerp(start(k),end(k),j/12)))),(j,i)=>i>4?light:mid)
 m.wire(seq(9,i=>{const k=i/8*.97,[x,y,s]=over(k,start(k));return [x,y+.4,s-.6]}),1.3,hi);m.wire(seq(9,i=>{const k=i/8*.96,[x,y,s]=over(k,start(k));return [x,y-1.8,s-2.2]}),1.6)
 m.wire(seq(14,i=>{const s=390+i*13,[x,y,t]=over(.9,s);return [x,y+.5,t]}),1,hi)
 // Rear window, with the roof running down both sides of it.
 const rear=(q,v)=>{const k=abs(q),x=lerp(62,80,v);return [q*x,lerp(197.5-2.4*k**3,168.5+k*.5,v)+2.4*sin(PI*v),lerp(559+3*k*k,644-8*k*k,v)]}
 const back=m.panel((q,v)=>rear(q/100,v/100),[0,50],[0,1,1],once,1)
 m.loft(seq(9,j=>{const v=j/8,p=rear(1,v),e=[...eave(p[2]),p[2]],q=seq(3,i=>blend(e,p,i/3));return [...q,...seq(13,i=>rear(1-i/6,v)),...q.reverse().map(([x,y,s])=>[-x,y,s])]}),(j,i)=>i<2||i>15?light:i===2||i===15?mid:glass,{sides:once,out:[0,1,1]})
 shine(back,v=>lerp(62,80,v),[45,57,6,24],sheen)
 const frame=(k,r,mat)=>{
  const g=(q,v)=>{const [x,y,s]=rear(q,v);return [x,y+.3,s]}
  m.wire([...seq(7,i=>g(i/6*k,.5-.5*k)),...seq(8,i=>g(k,lerp(.5-.5*k,.5+.5*k,(i+1)/8))),...seq(6,i=>g(k*(1-(i+1)/6),.5+.5*k))],r,mat)
 }
 frame(1,1.7,ink);frame(.955,.8,dark);m.wire(seq(10,i=>{const s=563+i*8.4,e=eave(s),p=rear(1,clamp((s-562)/74,0,1));return blend(p,[...e,s],.32).map((x,q)=>q===1?x+1:x)}),1,hi)
 m.wire(seq(12,i=>{const s=396+i*22.6,[x,y]=eave(s);return [x+.6,y-.6,s]}),.9,fender)
}

// Wheel arches: a lit cone that stands out from the body round a black well.
function arches(m){
 const flare=(c,from,to,x,root,rear=false)=>{
  const rows=seq(29,i=>{
   const a=lerp(from,to,i/28)*PI/180,y=hub+70*sin(a),o=x(y,c-70*cos(a)),[r,d]=root(a,o)
   return [[62,o-34],[66,o-3],[67.4,o-.6],[70.6,o],[r,o-d]].map(([r,x])=>[x,max(26,hub+r*sin(a)),c-r*cos(a)])
  })
  m.loft(rows,(j,i)=>{const h=sin(lerp(from,to,(j+.5)/28)*PI/180);return i<2?ink:(i<3?side:h>.62?light:rear||h>.3?mid:side)+(rear?.5:0)},{out:[1,.1,0]})
  m.wire(rows.slice(1,-1).map(r=>[r[3][0]+.4,r[3][1],r[3][2]]),1,hi)
 }
 const lean=y=>139+8*clamp((y-31)/92,0,1)
 flare(axles[0],-25,184,lean,a=>[lerp(74.5,79.5,clamp(sin(a)*2,0,1)),16]);flare(axles[1],13,140,(y,s)=>guard(s,y)[0]+1,(a,o)=>[77.5,o-1.4-guard(axles[1]-77.5*cos(a),hub+77.5*sin(a))[0]],true)
 // Side markers, on the leading edge of the front arches.
 m.brick([138.6,143.6],[44,73],[161,167],{top:lilac,wall:lilac,under:lilac},{b:1,warp:([x,y,s])=>[x,y,s+(y-58)*.1]})
}

// Riveted armour over the rear wheels.
const fold=rail([510,132],[540,134.5],[570,138.5],[610,141],[650,140],[704,132]),brim=rail([524,145],[540,149],[560,154],[600,157.5],[650,157],[688,152],[704,142]),swell=rail([505,140],[540,147],[570,150.5],[640,152],[668,150.5],[676,149],[704,133]),tuck=rail([505,9],[530,15],[560,19],[650,19],[704,8]),lid=rail([524,123.5],[540,121],[570,116],[640,113],[680,114],[704,118])
// They lean out from the fold to their widest at 117, then fall in a little.
const guard=(s,y)=>{const f=fold(s),x=swell(s),k=tuck(s);return [y>f?lerp(x-k,lid(s),clamp((y-f)/max(4,brim(s)-f),0,1.1)):y>117?x-k*((y-117)/(f-117))**1.4:x-6*(117-y)/42,y,s]}
function armour(m){
 const on=m.panel(guard,[600,120],[1,.1,0]),bend=seq(12,i=>{const s=lerp(538,702,i/11);return [s,fold(s)]}),crown=seq(11,i=>{const s=lerp(702,524,i/10);return [s,brim(s)]})
 const bow=seq(16,i=>{const a=lerp(20,136,i/15)*PI/180;return [axles[1]-74*cos(a),hub+74*sin(a)]})
 const upper=[...bend,...crown],lower=[...[...bend].reverse(),...L([[533,540],[520,561],[509,578],[512,583.5],[541,587.5]]),...bow,...L([[676,533],[699,523]])]
 const ring=[...crown,...lower.slice(bend.length-1)]
 m.loft([ring.map(([s,y])=>guard(s,y)),ring.map(([s,y])=>[min(121,guard(s,y)[0]-4),y,s])],deep,{loop:true})
 // Skin below the paint, which carries the outline.
 m.loft(seq(16,i=>{const s=lerp(541,692,i/15),lo=max(hub+sqrt(max(0,71**2-(s-axles[1])**2)),s>655?lerp(108,133,(s-655)/42):0);return seq(8,j=>{const p=guard(s,lerp(brim(s)-.5,lo+.5,j/7));return [p[0]-.7,p[1],s]})}),plate,{out:[1,.2,0]})
 m.art(on,upper,plateUp,0,{cell:9});m.art(on,lower,plate,0,{cell:9});m.art(on,L([[538,524],[556,519],[566,532],[553,553],[546,587],[541,587.5],[512,583.5],[509,578],[520,561],[533,540]]),plateLow,.25,{cell:9})
 m.art(on,inset(ring,-3.3),ink,-.9,{cell:9});m.art(on,[...bend.slice(8).reverse(),...L([[664,540],[676,533],[699,523]])],plateLow,.25,{cell:9})
 const edge=(l,w,mat)=>m.wire(l.map(([s,y])=>along(guard(s,y),[1,.4,0],.7)),w,mat)
 edge(bend,1.05,plateHi);edge([[704,142],[703,132],...L([[699,523]])],1,plateHi);edge([[524,145],...L([[538,523],[533,540],[520,561],[509,578]])],1.05,plateHi)
 for(const [s,y,r] of [[543,514.5,2.8],[519.5,574.5,2.3],[671,505,3.2],[678,518.5,3]])m.stud(on,[s,657-y],r)
 // Battle damage.
 m.art(on,L([[541,543],[547,533],[555,534],[554,538],[549,546],[549,549],[545,548]]),plateUp,.5);m.line(on,L([[541,543],[547,533,1],[555,534,1],[554,538],[549,546],[549,549],[545,548],[541,543]]),1.5)
 m.line(on,L([[530,562],[532,566],[537,569],[541,572.5],[545,569],[549,558],[554,551]]),1.5,ink,{taper:t=>1-.6*t});m.line(on,L([[590,504],[602,503],[612,505]]),1,plate)
 // The corner of the bumper behind the wheel.
 const turn=m.panel((s,y)=>[lerp(149.5,125.5,clamp((s-670)/47,0,1))-6*clamp((117-y)/42,0,1)-3*clamp((y-117)/14,0,1),y,s],[690,100],[1,0,0]),lump=L([[670,549],[678,533],[707,526.5],[717,533],[712.5,551],[705,551.5],[699,560],[694,574],[684,580.5],[680,566]])
 m.prism([lump.map(([s,y])=>turn.f(s,y)),lump.map(([s,y])=>[118,y,s-(s>700?14:0)])],(j,i)=>[mid,light,light,side,deep,side,side,side,deep,deep][i],{ends:[plate,deep]})
 m.art(turn,lump,plate,.4,{cell:8});m.art(turn,L([[678,533],[707,526.5],[717,533],[681,536.5]]),light,.7,{cell:8});m.art(turn,L([[670,549],[678,533],[681,536.5],[674,549]]),mid,.7,{cell:8})
 for(const [l,w,mat] of [[[[674,549],[681,536.5],[717,533.5]],1,hi],[[[715,534],[711,549.5],[703.5,550],[697.5,559],[692.5,573]],1.1,plateHi]])m.wire(L(l).map(([s,y])=>along(turn.f(s,y),[1,.3,0],.8)),w,mat);m.art(turn,L([[687,547.5],[689.5,547.5],[690,550],[687,550]]),rim,.6);m.art(turn,L([[687,541],[688.4,541],[689,545],[687.8,545]]),plateHi,.6)
}

// Side skirts with their glowing vents.
function skirts(m){
 const top=rail([302,52],[318,57],[400,62],[470,65],[502,66],[541,62.5],[546,58]),on=m.panel((s,y)=>[136,y,s],[400,40],[1,0,0])
 const rows=[302,312,322,360,400,440,470,502,530,541,546].map(s=>{const t=top(s);return [[118,t+1],[125,t],[133.5,t-4.6],[135.6,t-6.6],[136,t-9],[136,27],[133,24],[118,24]].map(([x,y])=>[x,y,s-(y<40?max(0,s-530)*.8:0)])})
 m.prism(rows,(j,i)=>i<2?plate:i===2?plateLow:i<5?ink:pitch,{ends:[side,ink]})
 m.wire(rows.slice(2).map(r=>[r[2][0]+.4,r[2][1]+.2,r[2][2]]),1,plateHi)
 m.art(on,L([[302.5,606.5],[319,606.5],[303.5,632]]),side,.4);m.art(on,L([[536,603],[541,600],[531,629],[523,630]]),plate,.35)
 const frame=L([[329,607],[532,601.5],[536.5,605],[528.5,625],[523,629.5],[315,630.5],[313,628]])
 m.slab(on,frame,light,{h:1.6,rim:0,cell:24})
 const hole=(l,mat=ink)=>m.art(on,L(l),mat,mat===ink?1.9:2.1,{cell:24})
 hole([[362,611],[457,607.5],[460,610.5],[450.5,624.5],[353,626.5],[351,624]]);hole([[363,613],[446,611],[437,622.5],[354,624.5]],night);hole([[337.5,612],[350.5,611.5],[341,626.5],[325,627]])
 hole([[471,608],[526,606.5],[528.5,609],[521,623.5],[462,625],[460,622.5]])
 const lamp=(l,mat)=>m.art(on,L(l),mat,2.2,{cell:24})
 lamp([[337.5,614],[346.5,613.5],[338.5,624.5],[328.5,625]],orchid);lamp([[484,609.5],[489.5,609.3],[478,624.5],[472,624.7]],orchid);lamp([[504.5,609.5],[511,609.3],[502,622.5],[495.5,622.7]],orchid);lamp([[517,609.5],[525,609],[518,621.5],[510,622]],night)
 // Light runs round the frame.
 for(const l of [[[315,629],[330,608.2],[532,602.6]],[[353,627.4],[450,625.6],[460.5,611]],[[341.5,627.4],[351.5,611.4]],[[461,626],[521.5,624.6],[529,609]]])m.wire(L(l).map(([s,y])=>[137.6,y,s]),.85,hi)
 m.brick([124,135],[15.5,22.5],[299,531],{top:plateLow,wall:side,edge:plateLow},{b:1.4});m.brick([90,123],[17,40],[296,540],{top:ink,wall:ink})
}

// Mirrors.
function mirrors(m){
 const warp=([x,y,s])=>[x,y+(x-104)*.06,s+(x-104)*.1],shape=(x,k,d=0)=>[[357,158.5+d],[360,165.5-d],[366,168.5-d],[390,167.5-d],[393.5,164.5-d],[393,155+d],[389,152+d],[362,152+d]].map(([s,y])=>warp([x,lerp(159.5,y,k),lerp(375,s,k)]))
 m.prism([shape(112,.85),shape(114,1),shape(128,1),shape(135,.82)],(j,i)=>i>=1&&i<4?fender:i===0?mid:i<6?dark:side,{ends:[mid,mid]})
 m.wire([[116,164.2,359.6],[130,164.8,361]],1,hi);m.wire([...seq(3,i=>warp([134.4,163.4,364+i*13]))],.9,hi)
 m.prism([[[112,155,361],[112,155,381],[123,155,381],[123,155,361]],[[111,141,349],[111,141,366],[122.5,141,368],[122.5,141,349]]],(j,i)=>i===2?dark:deep,{ends:[deep,deep]});m.wire([[122.8,151,358.6],[122.6,141,349],[122.6,141,368],[122.8,151,378.4]],1.2)
}

// The nose: a dark opening with lamps, guns and a grille, behind a bull bar.
function face(m){
 const xs=seq(15,i=>i*9)
 m.loft([[118,0],[112,2],[111,24],[20,24]].map(([y,d])=>xs.map(x=>[x,min(y,brow(x)-.3),prow(x)+d])),(j,i)=>j?ink:plum,{out:[0,0,-1]})
 m.loft(seq(9,j=>{const y=lerp(119,24,j/8),s=brink(y);return [[flank(s,y)[0]-.4,y,s],[flank(s,y)[0]-5,y,s+1],[118,y,s+14]]}),(j,i)=>i?ink:plum,{out:[-1,0,-1]})
 // Lamps: a white core that glows violet, in a dark housing.
 const lamp=m.panel((x,y)=>[x,y,prow(x)+3+(118-y)*.12],[80,108],[0,0,-1])
 m.slab(lamp,A([[107,866],[113,850.5],[175,855],[182,860],[165,874],[110,874]]),plum,{h:1.6,rim:0,cell:9});m.art(lamp,A([[108.5,869],[166,869],[164.5,872.5],[110.5,872.5]]),mid,1.9,{cell:9})
 m.art(lamp,A([[108.5,865.5],[114.5,852.5],[174,856.5],[164.5,868],[111,868]]),violet,2.2,{cell:9});m.art(lamp,A([[110.3,865],[115.6,854],[172.4,857.7],[163.6,866.8],[112,866.8]]),orchid,2.5,{cell:9});m.art(lamp,A([[111.8,864],[116.8,855.6],[170.5,859],[162.6,865.4],[113.5,865.4]]),white,2.8,{cell:9})
 // Slats of the grille and the clutter beside it.
 const pit=m.panel((x,y)=>[x,y,prow(x)+22],[0,60],[0,0,-1],once),box=(l,mat,k=1)=>{for(const s of both)m.art(pit,A(l).map(([x,y])=>[x*s,y]),mat,k,{cell:40})}
 m.brick([-30,30],[27,113],[96,130],{top:ink,wall:ink},{sides:once});m.brick([29,33],[27,113],[91,130],{top:ink,wall:ink});m.brick([30,33],[28,90],[77,95],{top:ink,wall:ink},{b:.8,warp:([x,y,s])=>[x,y,s<85?s-(y-28)*.07:s]});m.brick([30,34],[88,118],[94,112],{top:ink,wall:ink},{b:.8})
 // The inner faces of the uprights leave only a small gap, seen from the side.
 for(const l of [[[74,98],[88,124.5],[92,124.5],[88,111.5],[81.5,99]],[[87,124.5],[105,124.5],[105,111.5],[86.5,111.5]]])m.prism([30,34].map(x=>l.map(([s,y])=>[x,y,s])),()=>ink+.5,{ends:[ink+.5,ink+.5]});m.brick([-60,60],[108,119],[111,132],{top:ink,wall:ink},{sides:once})
 for(const [y,h,mat] of [[856,5,coal],[865,4,coal],[890,6,coal],[899,5,forge],[908,6,coal],[917,6,coal],[926,6,forge],[941,6,coal]])m.brick([-29,29],[(973-y-h)/1.055,(973-y)/1.055],[93.5,97],{top:mat,wall:mat,edge:mat},{b:.8,sides:once})
 for(const y of [891,899,906,917])box([[104,y],[113,y],[113,y+5],[104,y+5]],coal);for(const y of [892,903,914])box([[168,y],[174,y],[174,y+8],[168,y+8]],coal);box([[128,888],[134,877],[143,877],[137,888]],coal);box([[114,884],[127,884],[127,887],[114,887]],pitch)
 // The guns: a chamfered block with two bands, and two bright barrels.
 const block=(x0,x1,s0,y0,y1,k)=>[[x0,y0,132],[x0,y0,s0+4],[x0+3,y0,s0],[x1-15,y0,s0],[x1,y0,s0+13],[x1,y0,132]].map(([x,y,s])=>[lerp(80,x,k),y,lerp(118,s,k)]),lift=(r,y)=>r.map(([x,,s])=>[x,y,s])
 const base=block(56,105,104,35,80,1),low=block(56,105,104,35,80,.93)
 m.prism([low,lift(base,38),lift(base,73),lift(block(56,105,104,35,80,.86),80.5)],(j,i)=>j===2?(i===2||i===1?steel:iron):i===2||i===3||i===1?iron:forge,{ends:[ink,iron]})
 for(const [a,b] of [[69,72],[87.5,90.5]])m.brick([a,b],[38,79],[102.6,107],{top:ink,wall:ink},{b:.6})
 const plane=m.panel((x,y)=>[x,y,104+max(0,x-90)*.867],[64,60],[0,0,-1])
 for(const x of [62.5,95.5])m.line(plane,[[x-2.2,65.5],[x+2.4,65.5,1],[x+2.4,56.5,1],[x-2.2,56.5]],1.7,ink,{lift:.8,n:1});m.wire([[90,73,103.6],[90,38,103.6]],.7,steel)
 m.wire([[59,73,103.6],[90,73,103.6],[104,73.5,116.5]],.9,gleam)
 for(const [x,s] of [[60,94],[82,100]]){
  m.tube([[x,51,s+9.6,6.2],[x,48,s+2.6,6.2]],ink+.5,{n:10,k:0});m.tube([[x,50,s+9,4.2],[x,47,s+1,4.2]],gleam+.5,{n:10,k:0})
  m.tube([[x,46,s,2.1],[x-1,20,s-12,2]],(t,a)=>a>.5&&a<.7?steel:rim,{n:8,k:0});m.ball([x-1,18.8,s-12.4],2.6,gleam+.5,{n:8,k:5});m.ball([x-.4,19.2,s-13.8],1.4,rim+.5,{n:6,k:4})
 }
 // Bull bar: two bent uprights, the bar across and the stays behind it.
 const rise=[[116,114,24],[108,121,25],[103,130.5,26],[84,126,28.5],[66.5,95,36],[80,30,35.5],[88,24,36],[104,30,40]]
 const bar=rise.map(([s,y,x],i)=>{
  const a=rise[max(0,i-1)],b=rise[min(7,i+1)],f=unit([a[0]-s,a[1]-y,0]),g=unit([b[0]-s,b[1]-y,0]),t=i===0?g:i===7?scale(f,-1):unit(diff(g,f)),n=[-t[1],t[0]],k=i===0||i===7?1:1/max(.6,abs(dot(cross(t,g),[0,0,1]))<1?sqrt(1-Math.min(.6,dot(cross(t,g),cross(t,g)))):1)
  return [[-6.8,5],[6.8,5],[9,2.6],[9,-4.4],[7,-6],[-7,-6],[-9,-4.4],[-9,2.6]].map(([u,d])=>[x+u,y-n[1]*d*k,s-n[0]*d*k])
 })
 m.prism(bar,(j,i)=>i===0?[iron,steel,gleam,steel,iron,forge,forge][j]:i===1||i===7?(j<4?gleam:steel):i===2||i===6?(j<4?forge:iron):ink)
 for(const u of [1,7])m.wire(bar.slice(2,6).map(r=>r[u===1?1:0]),.8,gleam)
 m.wire([bar[4][0],bar[4][1]],.9,rim);m.wire([bar[3][0],bar[3][1]],.8,rim)
 m.brick([-30,30],[82.5,94],[72,80],{top:gleam,wall:iron,edge:gleam,under:forge},{b:2,sides:once})
 const stay=(a,b,w,h,tones)=>m.prism([a,b].map(([x,y,s])=>[[x,y+h,s-w],[x,y+h,s+w],[x,y-h,s+w],[x,y-h,s-w]]),(j,i)=>tones[i],{ends:[forge,forge]})
 stay([40,94,76],[60,93,110],3.2,4.4,[steel,forge,ink,iron]);stay([58,91,108],[106,89,132],2.4,3,[iron,coal,ink,forge]);stay([41,30,92],[62,41,108],3,8,[iron,forge,ink,forge])
 for(const [r,mat] of [[7,ink],[5.4,forge],[2.6,iron]])m.tube([[60,40,103-(7-r)*.3,r],[60,40,107,r]],mat+.5,{n:10,k:0,axis:[0,1,0]})
 // Gold shackle.
 const posts=[[21.5,41,75],[21.5,32,73],[21.5,21,68.5],[21.5,11.5,66.5]]
 m.tube(posts.map((p,i)=>[...p,[4,3.2,3.2,4][i]]),(t,a)=>t<.12||t>.88?goldHi:a>.4&&a<.75?goldLow:gold,{n:8,k:0})
 for(const [y,s] of [[36.5,74],[15.8,67.4]]){m.tube([[-28,y,s,2.9],[28,y,s,2.9]],(t,a)=>a<.2||a>.86?goldHi:a>.36&&a<.66?goldLow:gold,{n:9,k:0,sides:once,axis:[0,1,0]});m.tube([[24.5,y,s,3.4],[28.5,y,s,3.4]],gold+.5,{n:8,k:0,axis:[0,1,0]})}
 // Splitter: a lip round the opening and a blade below it.
 const lipAt=rail([0,104],[45,105],[80,111],[104,121],[120,136],[132,154],[138,172]),lipY=rail([0,25.5],[60,25.5],[100,26],[118,28],[132,32],[138,34]),blade=rail([0,80],[50,81.5],[80,88],[104,99],[122,115],[133,134],[138,152],[139,172])
 const sweep=(xs,row,tones)=>m.prism([...xs.slice(1).reverse().map(x=>row(x).map(([x,...p])=>[-x,...p])),...xs.map(row)],(j,i)=>tones[i],{sides:once,ends:[side,side]})
 sweep([0,20,40,60,80,95,108,119,128,134,138],x=>{const y=lipY(x),s=lipAt(x);return [[x*.9,y+1,min(172,s+14)],[x,y+2.6,min(172,s+2)],[x,y-1,s],[x*.995,y-6.5,min(172,s+1.5)],[x*.97,y-9,min(172,s+8)]]},[side,light,side,ink,ink])
 sweep([0,20,40,56,70,84,96,107,117,126,133,137.4,139],x=>{const e=clamp((x-122)/12,0,1),s=blade(x);return [[x*.9,24,lipAt(x)+12],[x*.95,18+7*e,s+9],[x*.985,17.5+7*e,s+3],[x,14.5+7.5*e,s],[x,7.5+e,s+.6],[x*.97,5.5,s+6],[x*.8,6,s+22]].map(([x,y,s])=>[x,y,min(172,s)])},[ink,plate,light,side,ink,ink,ink])
 m.wire([0,20,40,56,70,84,96,107,117,122,126,133,137.4,139].map(x=>{const e=clamp((x-122)/12,0,1);return [x,14.7+7.5*e,blade(x)-.5]}),.95,hi)
 m.wire([0,20,40,60,80,95,108,119,128,134,138].map(x=>[x,lipY(x)-.8,lipAt(x)-.4]),.8,hi)
}

// The tail, wrapped round the back of the car: how far it lies ahead of the rear.
const wrap=rail([0,0],[60,.6],[95,3],[108,7],[118,14],[126,26],[133,44])
function tail(m){
 const round=(x,y,s)=>[x,y,s-wrap(x)],out=[0,0,1]
 // The ledge over the lamps, and the lamps' dark panel.
 const xs=[0,20,40,60,80,95,105,110.5,113.5,116.5,119.5],drop=x=>max(0,x-110)*1.7,rows=[[140,703],[137,707],[133.5,713],[128,718.5],[125,718.5],[123.5,709],[104,709.5],[94,713]]
 m.loft(rows.map(([y,s],j)=>[...xs,120].map((x,i)=>round(x,j<5?y-drop(x):min(y,123.5-drop(x)*.9),i<xs.length?s:s-14))),(j,i)=>i===xs.length-1?side:[mid+.5,mid,fender,hi,ink,pitch,coal][j],{out:[0,.4,1]})
 m.loft([138,126,112,96,84].map(y=>[108,114,120,126,129].map(x=>round(x,min(y,136-max(0,x-112)*.5),702))),side,{out})
 const face=m.panel((x,y)=>round(x,y,709.2+(123.5-y)*.03),[60,110],out),glow=(l,mat,k)=>m.art(face,R(l),mat,k,{cell:12})
 glow([[488,851.5],[495.5,841.5],[569,841.5],[561.5,856],[537.5,857],[532.5,859.5],[497.5,859.5]],crimson,.5);glow([[492,851],[498,843.6],[566.5,844.8],[559.5,854.6],[537.5,855.2],[532.5,857.6],[498.5,857.6]],magenta,.8)
 glow([[494.5,851],[497,847.5],[499,845.8],[502,846.5],[503.5,848.8],[563,848.8],[557.5,853.8],[529.5,853.8],[527,856],[498,856]],white,1.1)
 glow([[488,861.5],[534,861.5],[538,858.6],[606,858.6],[606,860.4],[539,860.4],[535,863.4],[488,863.4]],iron,.8);glow([[570,846],[606,846],[606,856],[573,856]],ink,.9);glow([[576,849],[606,849],[606,853],[576,853]],coal,1.1)
 // Bumper: a lit bevel over a dark face. The middle is raised round the hitch.
 const T=[[0,102],[25,102],[43,102],[51,96.7],[75,96.7],[98,96.7],[116,96.7],[125,93],[130,80],[134,64],[134.4,56]],H=[[0,96.5],[25,96.5],[41,96.5],[54,86],[75,86],[98,86],[120,86],[124,82],[127,72],[130.5,60],[130.5,51]],B=[[0,92],[24,92],[38,92],[52,76.8],[75,76.8],[98,76.8],[112,76.8],[118.5,71],[121.5,61],[124,51],[125,47]]
 // Below the bumper everything slants forward.
 const under=y=>727-max(0,86-y)*.45,line=(l,s,d=0)=>l.map(([x,y])=>round(x,y,min(s,under(y)-d)))
 m.loft([line(T.map(([x,y])=>[x,y+1]),706,12),line(T,714,6),line(H,726,-1.5),line(B,727),line(B.map(([x,y])=>[x*.985,y-(x>100?5:1)]),718,9)],(j,i)=>[deep,i===2?dark:i>7?side:i>6?light:mid,side,i>5?forge:ink][j],{out:[0,.4,1]})
 m.wire(line(H,726.6,-2),1.05,hi);m.wire(line(T,714.4,5.6),1.4);m.wire(line(B,727),1.3);m.wire([line(T,714)[2],line(H,726)[2]],1);m.wire([line(T,714)[3],line(H,726)[3]],1)
 // Below it a grey surround, twin pipes in frames, the hitch and its rings.
 const across=[0,30,60,90,109,114,117,118.5],foot=rail([0,78],[109,77.5],[114,73],[117,64],[118.5,54])
 m.prism([...across.slice(1).reverse().map(x=>-x),...across].map(x=>[[78,under(78)-4.6],[56,under(56)-4.6],[36,under(36)-4.6],[30,694],[16,688],[14,650],[78,650]].map(([y,s])=>{const p=round(x*(y<20?.72:1),min(y,foot(abs(x))),s);return [p[0],p[1],max(p[2],s===650?650:660)]})),(j,i)=>i===3?pitch:ink,{sides:once,ends:[ink,ink]})
 const low=m.panel((x,y)=>round(x,y,under(y)-5),[60,50],out),put=(l,mat,k,o)=>m.art(low,R(l),mat,k,{cell:16,...o})
 const trim=[[481,932],[484,912],[489,899.5],[496,895.5],[551,895.5],[560,903.5],[566,903.5],[566,930],[553,930],[553,911],[547,904.5],[500,904.5],[493.5,911],[492,932]]
 m.slab(low,R(trim),forge,{h:3,rim:0,cell:16});m.wire(R([[482.5,926],[485.5,911],[490,900.6],[496.5,897],[551,897],[560,904.8],[566,904.8]]).map(([x,y])=>round(x,y,under(y)-1.4)),.95,steel)
 const pipe=[[503.5,913],[507.5,910.5],[542,910.5],[546.5,915],[541.5,938],[537,941.5],[502.5,941.5],[498.5,937]]
 m.slab(low,R(pipe),iron,{h:5,bevel:2,edge:lit(steel,steel,forge),rim:2,cell:16});for(const l of [[[508,915.5],[523,915.5],[518.5,938],[502.5,938]],[[527.5,915.5],[541.5,915.5],[537,938],[523,938]]])put(l,ink,5.4)
 const mid0=[...R([[606,877],[572,877],[566,884],[574,894],[606,894]])];for(const s of both)m.art(low,mid0.map(([x,y])=>[abs(x),y]),coal,4.5,{sides:[s],cell:16})
 m.brick([-38,38],[64,72.5],[709,722],{top:steel,wall:iron,edge:gleam,back:iron,under:forge},{b:2.2,sides:once});m.brick([-21,21],[57.5,61.8],[704,716],{top:rust,wall:rust,back:rust,edge:rust},{b:.8,sides:once})
 m.brick([-21,21],[45.5,50.5],[700,712],{top:gleam,wall:iron,back:steel,edge:gleam},{b:1,sides:once});m.brick([-27,27],[17,35],[684,701],{top:forge,wall:pitch,back:pitch,edge:coal},{b:1.5,sides:once})
 // Gold rings that hang from the hitch.
 const ring=[[26.4,55.5],[26.4,41.4],[28.4,39.4],[33.4,39.4],[37.2,42.6],[38,49],[36.6,54.6],[34.4,58]].map(([x,y])=>[x,y,713+(y-38)*.45])
 m.tube(ring.map(p=>[...p,2.1]),(t,a)=>a<.22||a>.8?goldHi:a>.45&&a<.55?goldLow:gold,{n:7,k:2});m.brick([24.6,34],[56.6,61.2],[714,725.5],{top:goldHi,wall:gold,back:gold,edge:goldHi},{b:.9})
}

// Rear wing: a plank between two fins on short posts.
function wing(m){
 const lean=y=>107-(y-150)*.2,shape=L([[645,491.5],[650,487],[683,479],[700,466],[716,466],[724.5,474],[708,506],[700,501],[686,496.5],[652,494.5]])
 const outer=m.panel((s,y)=>[lean(y)+3.4,y,s],[690,170],[1,0,0]),inner=m.panel((s,y)=>[lean(y)-3.4,y,s],[690,170],[-1,0,0])
 m.prism([shape.map(([s,y])=>inner.f(s,y)),shape.map(([s,y])=>outer.f(s,y))],(j,i)=>i<4?light:i<6?mid:dark,{ends:[plate,plate]})
 for(const on of [outer,inner]){m.art(on,L([[652,494.5],[700,493.5],[714,492],[708,506],[700,501],[686,496.5]]),side,.3,{cell:30})
  m.wire(shape.slice(0,6).map(([s,y])=>on.f(s,y-.4)),1,hi);m.stud(on,[710,182],3);m.stud(on,[658.5,166.6],1.2)}
 m.line(outer,L([[699,491],[702,493.5],[702.5,497]]),1.2)
 const cut=[[679,164],[682,168.5],[694,172.5],[713,172.6],[716,170],[715,163],[710,160],[686,160]],xs=[-101,-60,0,60,101]
 m.prism(xs.map(x=>cut.map(([s,y])=>[x,y,s+2*(1-(x/98)**2)])),(j,i)=>[plate,plate,mid,fender,side,deep,deep,deep][i],{sides:once,ends:[undefined,undefined]})
 m.wire(xs.map(x=>[x,172.9,714+2*(1-(x/98)**2)]),1,hi);m.wire(xs.map(x=>[x,169.4,682.4+2*(1-(x/98)**2)]),.8,fender);m.wire([[0,173.2,696],[0,173.2,715]],.9,fender)
 m.brick([49,59],[137,162],[694,704],{top:iron,wall:forge,back:iron,front:forge,edge:iron},{b:1.6});m.brick([-80,80],[152,156],[685,692],{top:iron,wall:forge,back:forge},{b:1,sides:once})
 m.brick([101,111],[138,155],[684,705],{top:side+.5,wall:side+.5,back:dark+.5,under:dark+.5},{b:1.5})
}

// Lights, tubes and an aerial on the roof.
function rack(m){
 const top=(x,s)=>{const [a,b]=eave(s),k=clamp(abs(x)/a,0,1);return b+(ridge(clamp(s,366,557))-b)*(1-k**2.4)**.7}
 const tray=[398,420,450,480,505,527].map(s=>[-62,-30,0,30,62].map(x=>[x,top(x,s)+3,s])),bed=m.panel((x,s)=>[x,top(x,s)+3.2,s],[0,460],[0,1,0],once)
 m.loft(tray,plate,{sides:once});m.art(bed,[[-58,402],[58,402],[58,450],[-58,450]],forge,.3,{cell:20});m.line(bed,[[-63,397],[63,397,1],[63,528,1],[-63,528,1],[-63,397]],4.4)
 const slate={top:steel,wall:iron,edge:plateHi,front:iron,back:iron,under:ink},wine={top:fender,wall:plate,edge:light,front:plate,back:plate,under:ink},one={sides:once}
 // Rails along both edges of the roof.
 const rails=seq(8,i=>lerp(386,520,i/7)).map((s,i)=>{const x=eave(s)[0]-9,y=top(x,s),h=[1.5,6,7.4,8,8,7.4,6.4,2][i];return [[x-4,y-3,s],[x-3.4,y+h,s],[x+2.6,y+h-1,s],[x+4.4,y-4,s]]})
 m.prism(rails,(j,i)=>i===1?(j<2?plateHi:iron):forge,{ends:[plateHi,forge]})
 m.brick([56,65],[205,214],[449,525],{top:steel,wall:forge,edge:gleam,back:forge},{b:1.8,warp:([x,y,s])=>[x,y-max(0,s-500)*.12,s]})
 for(const k of both)m.wire([[k*61,214.4,486],[k*61,214.4,488]],1.6,ink,one)
 // Marker lamps at the front corners.
 m.brick([58,69],[196,206.5],[358,378],wine,{b:2.6})
 // The searchlight, on the right.
 m.brick([39,63],[202,219],[366,390],{top:light,wall:plate,edge:fender,front:pitch,back:deep,under:deep},{b:4,sides:once});m.brick([41,61],[204,217],[390.5,406],{top:mid,wall:side,edge:light,back:deep,under:deep},{b:3.4,sides:once})
 const nose=(r,a,d)=>[51+r*1.25*cos(a),210.5+r*sin(a),365.6-d]
 m.turn(nose,[[0,8],[1.4,7.4],[1.5,5.8],[.6,5.2]],[fender,light,ink],{n:16,sides:once,bare:()=>true});const eye=m.panel((x,y)=>[x,y,364.8],[51,210],[0,0,-1],once),ring=(r,x,y)=>seq(14,i=>[51+x+r*1.25*cos(tau*i/14),210.5+y+r*sin(tau*i/14)])
 m.art(eye,ring(5.4,0,0),night,0,{cell:40});m.art(eye,ring(3.6,-1,.2),lilac,.4,{cell:40});m.art(eye,ring(2.2,-1.6,.2),white,.8,{cell:40})
 const flankEye=m.panel((s,y)=>[63,y,s],[373,210],[1,0,0],once);m.art(flankEye,seq(12,i=>[373+3.2*cos(tau*i/12),210+5*sin(tau*i/12)]),pitch,.3,{cell:40});m.art(flankEye,seq(12,i=>[373+1.5*cos(tau*i/12),210+3*sin(tau*i/12)]),lilac,.6,{cell:40})
 // A box with a smaller lamp opposite, behind the light bar.
 m.brick([-64,-43],[203,221],[455,520],{...slate,top:plateHi,wall:plate,back:plateLow},{b:3.4,sides:once});const spot=m.panel((x,y)=>[x,y,454.6],[-53,213],[0,0,-1],once)
 for(const [r,mat,k] of [[4.6,ink,.2],[3.4,lilac,.5],[1.6,white,.8]])m.art(spot,seq(12,i=>[-53+r*cos(tau*i/12),213+r*.85*sin(tau*i/12)]),mat,k,{cell:40})
 // The light bar: a lens and a bank of cells, seen from every side.
 const lean=([x,y,s])=>[x,y,s-(y-211)*.2]
 m.brick([-42,48],[211,238],[412,450],{top:fender,wall:side,edge:light,front:side,back:side,under:deep},{b:3.6,sides:once,warp:lean})
 const bank=(on,x0,x1,y0,y1,n)=>{
  const quad=(a,b,c,d,k=0)=>[[a+k,c+k],[b-k,c+k],[b-k,d-k],[a+k,d-k]]
  m.art(on,quad(x0-3,x1+3,y0-3,y1+3),ink,.4,{cell:60});m.art(on,quad(x0-1.6,x1+1.6,y0-1.6,y1+1.6),violet,.7,{cell:60});m.art(on,quad(x0-.6,x1+.6,y0-.6,y1+.6),night,.9,{cell:60})
  const w=(x1-x0)/n,h=(y1-y0)/3
  for(let j=0;j<3;j++)for(let i=0;i<n-(j%2);i++){
   const x=x0+(i+.5+(j%2)*.5)*w,y=y0+(j+.5)*h,t=(i*7+j*5)%6
   m.art(on,seq(6,q=>{const a=tau*q/6+t*.3,r=.5+.045*((q*5+t*3)%4-1.5);return [x+w*.92*r*cos(a),y+h*.9*r*sin(a)]}),white,1.2,{cell:60})
  }
 }
 const ahead=m.panel((x,y)=>[x,y,412-(y-211)*.2],[0,225],[0,0,-1],once),astern=m.panel((x,y)=>[x,y,450-(y-211)*.2],[0,225],[0,0,1],once)
 bank(ahead,-34,20,218,232.5,12);bank(astern,-34,40,217.5,232.5,15)
 m.line(ahead,[[25.4,239],[25.4,224],[27.4,211]],2,ink,{lift:.5})
 m.art(ahead,[[29.5,216.5],[44,216.5],[44,234],[29.5,234]],ink,.4,{cell:60});m.art(ahead,[[31,218],[42.4,218],[42.4,232.4],[31,232.4]],night,.7,{cell:60});m.art(ahead,[[40.6,230.4],[40.6,221],[34,221]],orchid,1,{cell:60});m.art(ahead,[[38.6,231],[33,231],[33,223.4]],violet,1,{cell:60})
 for(const k of both){const end=m.panel((s,y)=>[k>0?48:-42,y,s],[430,225],[k,0,0],once);bank(end,415,441,217.5,231.5,6)}
 // Tubes and the aerial's mount behind it.
 m.brick([-17,14],[204,220.5],[484,504],{top:plateHi,wall:plateLow,back:plateLow,edge:plateHi,under:ink},{b:2.4,sides:once});m.brick([34,54],[203,217],[494,518],{top:steel,wall:iron,back:forge,edge:plateHi,under:ink},{b:3,sides:once});m.wire([[-65,212,486],[-61.4,221.4,486],[-46,221.4,486],[-42,212,486]],1.2,ink,one)
 m.tube([[-36,212,470,5.4],[36,212,470,5.4]],(t,a)=>a<.2||a>.85?steel:forge,{n:8,k:0,sides:once,axis:[0,1,0]});for(const x of [-26,24])m.tube([[x,212,470,6.6],[x+6,212,470,6.6]],(t,a)=>a<.2||a>.85?gleam:iron,{n:8,k:0,sides:once,axis:[0,1,0]})
 m.tube([[0,219.5,496,5],[0,224,496.4,4.4],[0,228,497,2.4]],plateHi,{n:8,k:0,sides:once});m.tube([[0,225,496.6,1.5],[0,262,502.5,1.4]],(t,a)=>a>.2&&a<.6?mid:fender,{n:6,k:0,sides:once})
 m.tube([[0,259,502,1.5],[0,261.5,502.4,3],[0,265.5,503.1,3.2],[0,268.5,503.6,1.5]],plateHi,{n:9,k:2,sides:once});m.ball([.8,265.5,505],1.6,rim,{n:6,k:4,sides:once})
}

// Black floor and wheel wells.
function floor(m){
 const box=(x,lo,hi,a,b)=>m.brick([-x,x],[lo,hi],[a,b],{top:ink,wall:ink},{b:.5,sides:once})
 box(96,20,112,130,304);box(112,22,120,300,548);box(96,24,130,546,690);box(98,18,60,136,170)
 for(const c of axles)for(const k of both){const n=[0,0,0],v=seq(24,i=>m.add([100,max(20,hub+66*sin(tau*i/24)),c+66*cos(tau*i/24)],n,ink,k));for(let i=2;i<24;i++)m.indices.push(v[0],v[i-1],v[i])}
}

function wheel(sideOf,s,back,detail){
 const m=new Raider(),n=detail?44:22,sides=[sideOf],P=(r,a,x)=>[x,hub+r*sin(a),s-r*cos(a)],inner=back?100:106,metal=back?rust:spoke
 const shine=a=>{const c=cos(a-4.1);return c>.92?white:c>.6?rim:c>-.35?gleam:steel},lip=a=>cos(a-4.1)>.6?white:rim
 m.turn(P,[[inner,.1],[inner,46],[inner+3,53],[inner+9,57],[148,57],[154,55.2],[157,51],[157.6,47],[157.6,42.8],[157,42.4],[156,40.2],[156.5,39.8],[156.5,38.9],[153.4,35],[152.8,34.2],[142,33]],
  [ink,ink,lug,lug,lug,scuff,scuff,rubber,ink,ink,lip,lip,shine,ink,coal],{n,sides,bare:()=>true})
 // Blocks of tread, cut by crooked grooves that notch the sidewall.
 const face=m.panel((q,y)=>[157.8,hub+y,s-q],[0,0],[1,0,0],sides,.3)
 for(let i=0;i<(detail?14:7);i++){
  const a=tau*(i*(detail?1:2)+.35*(i%2))/14,at=(r,b)=>[r*cos(a+b),r*sin(a+b)]
  m.art(face,[at(50.4,.005),at(57,-.032),at(57,.026),at(50,.03)],ink,.3,{sides,cell:30})
  if(detail)m.wire([[0,155.4,54,0],[0,152.6,55.9,0],[0,148,57.5,.02],[0,133,57.6,.13],[0,126,57.6,.02],[0,inner+7,57,.16]].map(([,x,r,b])=>P(r,a+b,x)),1.1,ink,{sides})
 }
 // Six short spokes, a cog and the cap, deep in the rim.
 const dish=m.panel((q,y)=>[142,hub+y,s-q],[0,0],[1,0,0],sides,.3),disc=(r,k=n)=>seq(k,i=>[r*cos(tau*i/k),r*sin(tau*i/k)]),o={sides,cell:80}
 m.art(dish,disc(33.4),back?lug:coal,0,o);m.art(dish,disc(28.6),ink,.4,o)
 for(let i=0;i<6;i++){const a=tau*i/6+.02,p=(r,b)=>[r*cos(a+b),r*sin(a+b)];m.art(dish,[p(17,-.36),p(26.4,-.18),p(26.4,.18),p(17,.36)],metal,1,o)}
 m.slab(dish,disc(19,detail?24:12),metal,{h:3,rim:0,cell:80,sides});for(const [r,mat,k] of [[13.4,ink,3.4],[11,back?lug:coal,3.8],[7.6,ink,4.2],[5.6,back?lug:iron,4.6]])m.art(dish,disc(r,detail?24:12),mat,k,o)
 return m.finish()
}

// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(sideOf,s,back){
 const m=new Raider(),inner=back?100:106
 m.turn((r,a,x)=>[x,hub+r*sin(a),s-r*cos(a)],[[inner,.1],[inner,46],[inner+3,53],[inner+9,57],[148,57],[154,55.2],[157,51],[157.6,46],[157.6,.1]],seq(8,()=>lug),{n:44,sides:[sideOf]})
 return m.finish()
}

function createRaider(){
 const shell=new Raider(),nose=new Raider(),rump=new Raider(),roof=new Raider(),under=new Raider(),wheels=[]
 body(shell);cabin(shell);arches(shell);armour(shell);skirts(shell);mirrors(shell);wing(shell);face(nose);tail(rump);rack(roof);floor(under)
 for(const s of axles)for(const k of both){
  const back=s===axles[1],[x,y,z]=place([k*130,hub,s])
  wheels.push({x,y,z,front:!back,mesh:wheel(k,s,back,true),low:wheel(k,s,back,false),line:drum(k,s,back)})
 }
 return {name:'armoured muscle car',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:roof.finish(),belly:under.finish(),wheels,paints,ink:[.024,.004],pipes:[[.475,.25,-2.12],[.625,.25,-2.12]],height:1.82,half:[1.06,2.24],ultimate:'autopilot',streaks:['#bb4be2','#f3d2ff']}
}

return {createRaider,Raider,inset}
})();
