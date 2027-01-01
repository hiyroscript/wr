'use strict'
modules.turtle=(()=>{
const {seq,spline,diff,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {Flora,run,weave,pin,along,clamp,both,right,once}=modules.bloom

// The turtle car. It is traced from side, front, rear and three-quarter drawings
// that share one scale: X from the centreline, Y above the road, S from nose
// to tail. Plates, bands and feet carry the drawings' own flat tones.
// Finish 7 is cartoon paint, 4 is flat.
const ink=0,skin=1,fresh=2,pale=3,dark=4,deep=5,plate=6,dusk=7,shade=8,crest=9,edge=10,rim=11,groove=12,tan=13,honey=14,bronze=15,seam=16,
 belly=17,olive=18,rib=19,glass=20,sheen=21,glint=22,white=23,claw=24,horn=25,leg=26,spot=27,rubber=28,tread=29,ring=30,dish=31,red=32,glow=33,shell=34,soot=35,lush=36,moss=37
const paints=[
 [9,10,6,4],[92,156,8,4],[156,205,26,4],[190,222,78,4],[46,100,4,4],[28,68,4,4],[86,150,6,4],[58,115,4,4],[40,88,4,4],[108,168,11,4],[172,212,48,4],
 [66,132,8,4],[70,42,14,4],[250,196,72,4],[255,222,132,4],[186,122,24,4],[104,66,14,4],[230,216,90,4],[188,174,50,4],[86,74,16,4],[17,21,21,4],
 [48,57,59,4],[31,38,40,4],[255,255,250,4],[255,238,186,4],[222,184,104,4],[106,176,12,4],[58,122,10,4],[49,47,43,4],[31,31,30,4],[134,200,12,4],
 [17,38,6,4],[230,14,20,4],[255,146,134,4],[74,60,50,4],[24,24,23,4],[126,192,18,4],[70,130,8,4]
]
const size=.00725,axles=[173,511],radius=[45,49],wide=138
const place=([x,y,s])=>[x*size,y*size,(298-s)*size]
const flat=()=>1

// The shell is a dome over the closed loop of its tan rim. The loop is indexed
// by bearing: 0 faces the windscreen and pi faces the tail.
const summit=[0,274,372]
const hoop=spline([[0,231,219],[30,230,223],[58,225,238],[84,215,265],[102,205,293],[114,191,313],[122,173,326],[128,150,335],[136,131,358],[141,123,392],[142,127,422],[138,138,441],
 [131,148,465],[122,154,490],[114,155.5,514],[105,153,533],[93,146,547],[79,135,557],[62,121.5,563],[43,112,565],[21,106,564],[0,105,563]],8)
const bearings=hoop.map(([x,,s])=>Math.atan2(x,summit[2]-s))
function base(a){
 let i=1
 while(i<hoop.length-1&&bearings[i]<a)i++
 return blend(hoop[i-1],hoop[i],clamp((a-bearings[i-1])/(bearings[i]-bearings[i-1]),0,1))
}
// Superellipse from the summit down to the rim. [a,b] is a disc: a points
// right, b points to the tail, and the rim is one unit from the middle.
function dome([a,b]){
 const r=Math.hypot(a,b),w=Math.atan2(abs(a),-b),t=min(1,r)*PI/2,q=w/PI
 const p=2/(q<.42?lerp(1.5,2,q/.42):q<.58?2:lerp(2,1.77,(q-.58)/.42))
 const [x,y,s]=base(w),k=sin(t)**p,h=max(0,cos(t))**p
 return [(a<0?-x:x)*k,y+(summit[1]-y)*h,summit[2]+(s-summit[2])*k]
}
const polar=(w,r)=>[r*sin(w),-r*cos(w)]
function facing(c){
 const e=.012,a=diff(dome([c[0]+e,c[1]]),dome([c[0]-e,c[1]])),b=diff(dome([c[0],c[1]+e]),dome([c[0],c[1]-e]))
 return unit(cross(b,a))
}
// Points of the groove network, read from the side, rear and plan drawings.
const side=(s,y)=>{const [u,v]=pin((u,v)=>{const p=dome(polar(u*PI,v));return [p[2],p[1]]},s,y);return polar(u*PI,v)}
const rear=(x,y)=>{const [u,v]=pin((u,v)=>dome(polar((.5+u/2)*PI,v)),x,y);return polar((.5+u/2)*PI,v)}
const above=(x,s)=>{const [u,v]=pin((u,v)=>{const p=dome(polar(u*PI,v*.9));return [p[0],p[2]]},x,s);return polar(u*PI,v*.9)}
const lower=p=>{const w=Math.atan2(p[0],-p[1]);return polar(w,.94)}
const flip=([a,b])=>[-a,b]

// Move a closed outline inward, in a plane that is locally true to size.
function inset(p,d){
 const n=p.length
 return p.map((q,i)=>{
  const a=unit(diff(q,p[(i+n-1)%n])),b=unit(diff(p[(i+1)%n],q)),m=[-a[1]-b[1],a[0]+b[0]],k=1+a[0]*b[0]+a[1]*b[1]
  return along2(q,m,d/max(.5,k))
 })
}
const along2=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k]
const area=p=>p.reduce((t,[x,y],i)=>{const q=p[(i+1)%p.length];return t+x*q[1]-q[0]*y},0)/2

class Shell extends Flora{
 constructor(){super(place)}
 strip(rows,mats,loop){
  const v=rows.map((r,j)=>r.map(([p,n],i)=>this.add(p,n,typeof mats==='function'?mats(j,i):mats[j])))
  this.stitch(v,loop);return v
 }
 // One raised plate: an inked foot, a lit bevel and a face with its own tone.
 plate(nodes,tone,{dim=0,mirror=true}={}){
  const heart=blend(nodes.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]]),[0,0],1-1/nodes.length)
  // An affine map takes the disc to units on the shell and back.
  const e=.02,u=diff(dome([heart[0]+e,heart[1]]),dome([heart[0]-e,heart[1]])).map(x=>x/e/2),v=diff(dome([heart[0],heart[1]+e]),dome([heart[0],heart[1]-e])).map(x=>x/e/2)
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],A=sqrt(dot(u,u)),B=dot(u,v)/A,C=sqrt(dot(v,v)-B*B)
  const to=([a,b])=>[(a-heart[0])*A+(b-heart[1])*B,(b-heart[1])*C],from=([x,y])=>[heart[0]+(x-y*B/C)/A,heart[1]+y/C]
  // Edges on the rim follow its curve.
  let line=[]
  nodes.forEach((p,i)=>{
   const q=nodes[(i+1)%nodes.length],r=Math.hypot(...p),t=Math.hypot(...q)
   line.push(to(p))
   if(r>.93&&t>.93){
    const a=Math.atan2(p[0],-p[1]);let b=Math.atan2(q[0],-q[1])
    if(b-a>PI)b-=tau;if(a-b>PI)b+=tau
    const n=Math.ceil(abs(b-a)/.16)
    for(let j=1;j<n;j++)line.push(to(polar(lerp(a,b,j/n),r)))
   }
  })
  if(area(line)<0)line.reverse()
  line=inset(line,2.7)
  // Round the corners, then share out points along the edges.
  const n=line.length,foot=[]
  line.forEach((p,i)=>{
   const a=line[(i+n-1)%n],b=line[(i+1)%n],x=diff(a,p),y=diff(b,p),l=Math.hypot(...x),m=Math.hypot(...y)
   const turn=PI-Math.acos(clamp((x[0]*y[0]+x[1]*y[1])/l/m,-1,1)),r=turn>.3?min(9,l*.4,m*.4):0
   const s=along2(p,x,r/l),t=along2(p,y,r/m)
   if(r)for(let j=0;j<=4;j++){const k=j/4;foot.push(blend(blend(s,p,k),blend(p,t,k),k))}
   else foot.push(p)
   const far=diff(b,t),d=Math.hypot(...far),c=Math.ceil(d/15)
   for(let j=1;j<c;j++)foot.push(along2(t,far,j/c))
  })
  const ring=foot.filter((p,i)=>Math.hypot(...diff(p,foot[(i+1)%foot.length]))>.4),count=ring.length
  const rows=[ring,inset(ring,2.9),inset(ring,8.8)],mid=[rows[2].reduce((t,p)=>t+p[0],0)/count,rows[2].reduce((t,p)=>t+p[1],0)/count]
  const lift=(q,h)=>{const c=from(q),r=Math.hypot(...c);if(r>.985){c[0]*=.985/r;c[1]*=.985/r}const n=facing(c);return [along(dome(c),n,h),n]}
  const at=rows.map((r,j)=>r.map(q=>lift(q,[.4,3.6,6.2][j])))
  // Light falls from the front and above, as in the drawings.
  const middle=lift(mid,0),lit=ring.map((_,i)=>{const d=unit(diff(at[0][i][0],middle[0]));return d[1]*.95-d[2]*.34})
  const tint=lit.map(k=>k>.30?edge:k>-.12?crest:k>-.5?rim:shade)
  const steps=[1,.68,.34,0].map(k=>rows[2].map(q=>lift(blend(mid,q,k),6.2)))
  const sides=mirror?[1,-1]:[1],put=(row,mat)=>row.map(([p,n],i)=>sides.map(s=>this.add(p,n,typeof mat==='function'?mat(i,p):mat,s)))
  const join=(a,b)=>sides.forEach((_,s)=>this.stitch([a.map(v=>v[s]),b.map(v=>v[s])],true))
  join(put(at[0],ink),put(at[1],ink));join(put(at[1],i=>tint[i]),put(at[2],i=>tint[i]))
  const body=steps.map(r=>put(r,tone))
  for(let j=1;j<body.length;j++)join(body[j-1],body[j])
  // A curved shadow gathers along the low edge of the larger plates.
  if(dim){
   const d=at[2].map(([p])=>unit(diff(p,middle[0]))),low=d.map(q=>-q[1]*.9+q[2]*.42),start=low.indexOf(min(...low)),run=[]
   for(let i=0;i<=count;i++)if(low[(start+i)%count]>.18)run.push((start+i)%count)
   // Its inner edge is one smooth bow between the two ends.
   const outside=run.map(i=>rows[2][i]),n=run.length-1,bow=blend(outside[n>>1],mid,dim),inner=run.map((_,j)=>{
    const k=j/n;return blend(blend(outside[0],bow,k),blend(bow,outside[n],k),k)
   })
   const bands=[0,.33,.66,1].map(k=>put(outside.map((q,j)=>lift(blend(q,inner[j],k),7.1)),tone===crest?plate:tone===plate?dusk:shade))
   sides.forEach((_,s)=>this.stitch(bands.map(r=>r.map(v=>v[s]))))
  }
 }
 // Banded tube through [x,y,s,radius]: pale crown, tan face, bronze below.
 rope(path,{k=3,sides=both,cap=[1,1],mats=[honey,tan,bronze],joints=[],flat=1,tint,out}={}){
  // Lift the centre line off the bodywork, so that its outline stays in view.
  if(out)path=path.map(p=>[...along(p,out(p),2.4),p[3]])
  const pts=spline(path,k),last=pts.length-1
  const frames=pts.map((p,j)=>{
   const t=unit(diff(pts[min(last,j+1)].slice(0,3),pts[max(0,j-1)].slice(0,3))),b=unit(cross(t,abs(t[1])>.93?[0,0,-1]:[0,1,0])),u=unit(cross(b,t))
   return {c:p,t,b,u,r:p[3]}
  })
  // Rounded ends.
  const ends=[]
  for(const [j,d] of [[0,-1],[last,1]]){
   const g=frames[j],on=cap[d<0?0:1]
   ends.push(on?seq(4,i=>{const a=(i+1)/4*PI/2;return {...g,c:along(g.c,g.t,d*g.r*sin(a)*.9),r:max(.05,g.r*cos(a)),k:d*sin(a)}}):[])
  }
  const all=[...ends[0].reverse(),...frames,...ends[1]]
  const at=(g,a,lift=0)=>{
   const x=cos(a),y=sin(a),n=unit(along(along(g.u.map(v=>v*x),g.b,y*flat),g.t,g.k||0)),p=along(along(g.c,g.u,x*g.r),g.b,y*g.r*flat)
   return [along(p,n,lift),n]
  }
  const cuts=[[-.42,.42,mats[0],3],[.42,1.92,mats[1],4],[1.92,TWIST,mats[2],6],[TWIST,tau-.42,mats[1],4]]
  for(const s of sides)for(const [a,b,m,n] of cuts)
   this.stitch(all.map((g,j)=>seq(n+1,i=>{const [p,q]=at(g,lerp(a,b,i/n));return this.add(p,q,tint?tint(clamp((j-ends[0].length)/last,0,1),m):m,s)})))
  // Joints bow around the tube.
  for(const [u,bow=5,w=1.5] of joints)for(const s of sides){
   const line=seq(17,i=>{
    const a=i/16*tau,x=clamp(u,0,1)*last,j=min(last-1,Math.floor(x)),f=x-j,A=frames[j],B=frames[j+1]
    const g={c:blend(A.c,B.c,f),t:unit(blend(A.t,B.t,f)),u:unit(blend(A.u,B.u,f)),b:unit(blend(A.b,B.b,f)),r:lerp(A.r,B.r,f)}
    const [p,q]=at(g,a,.5),shift=bow*(1-cos(a)**2)-bow/2
    return [along(p,g.t,shift),q,g.t]
   })
   this.stitch(line.map(([p,q,t])=>[-1,1].map(k=>this.add(along(p,t,k*w),q,seam,s))))
  }
 }
 // A spot traced in an elevation. AXIS is the drawing's horizontal: 0 for the
 // front and rear, 2 for the side.
 mark(on,[u,v],axis,rx,ry,mat,{n=14,lift=.8,turn=0,sides=on.sides,wobble=0,seed=0}={}){
  const e=.01,f=on.f,[a,b,c,d]=[u+e>1?1-e:u,v+e>1?1-e:v,u-e<0?e:u,v-e<0?e:v]
  const U=diff(f(a+e,v),f(c-e,v)).map(x=>x/(a-c+2*e)),V=diff(f(u,b+e),f(u,d-e)).map(x=>x/(b-d+2*e))
  const det=U[axis]*V[1]-V[axis]*U[1],lu=Math.hypot(...U),lv=Math.hypot(...V),tight=max(abs(det),lu*lv*.75)*(det<0?-1:1)
  const loop=k=>seq(n,i=>{
   const w=tau*i/n,r=k*(1+wobble*sin(i*2.4+seed)),p=r*rx*cos(w),q=r*ry*sin(w),x=p*cos(turn)-q*sin(turn),y=p*sin(turn)+q*cos(turn)
   return on.at(clamp(u+(x*V[1]-y*V[axis])/tight,0,1),clamp(v+(y*U[axis]-x*U[1])/tight,0,1),lift)
  })
  for(const s of sides)this.stitch([1,.7,.4,0].map(k=>loop(k).map(([p,q])=>this.add(p,q,mat,s))),true)
 }
 // Ellipsoid claw or mirror with a second tone below a slanted line.
 egg(c,[a,b,d],mats,{sides=both,cut=-.4,n=12,k=9,axes}={}){
  const [X,Y,Z]=axes||[[1,0,0],[0,1,0],[0,0,1]]
  const at=(h,t)=>{
   const r=sqrt(max(0,1-h*h)),q=[r*cos(t),h,r*sin(t)]
   const o=along(along(along([0,0,0],X,q[0]*a),Y,q[1]*b),Z,q[2]*d),m=unit(along(along(along([0,0,0],X,q[0]/a),Y,q[1]/b),Z,q[2]/d))
   return [along(c,o,1),m]
  }
  const zones=mats.length>2?[[1,.55,mats[0]],[.55,cut,mats[1]],[cut,-1,mats[2]]]:[[1,cut,mats[0]],[cut,-1,mats[1]]]
  for(const s of sides)for(const [hi,lo,m] of zones){
   const p=Math.asin(hi),q=Math.asin(lo),z=max(2,Math.ceil(k*(p-q)/PI))
   this.stitch(seq(z+1,j=>seq(n,i=>{const [o,m2]=at(sin(lerp(p,q,j/z)),tau*i/n);return this.add(o,m2,m,s)})),true)
  }
 }
}
const TWIST=tau-1.92

function carapace(m){
 // The brown bed of the grooves.
 const bed=seq(15,j=>seq(29,i=>{const c=polar(PI*i/28,max(.004,j/14));return [dome(c),j?facing(c):[0,1,0]]}))
 for(const s of both)m.stitch(bed.map(r=>r.map(([p,n])=>m.add(p,n,groove,s))))
 const a=side(332,254),b=side(395,247),c=above(54,424),d=side(412,207),e=side(385,183),f=side(464,196),g=rear(51,212),h=rear(34,249),i=rear(34,178)
 const j=lower(rear(52,137)),z=lower(side(468,164)),w=lower(side(404,137)),q=side(337,184),y=lower(side(345,142)),o=side(294,226),k=above(50,310),r=lower(above(50,250)),v=[0,above(0,327)[1]],x=[0,above(0,396)[1]]
 const alone={mirror:false}
 m.plate([v,k,r,flip(r),flip(k)],crest,alone);m.plate([k,a,o,r],crest);m.plate([v,x,c,b,a,k],crest)
 m.plate([x,c,h,flip(h),flip(c)],crest,alone)
 m.plate([a,b,d,e,q,o],plate,{dim:.45});m.plate([b,c,h,g,f,d],plate,{dim:.45});m.plate([h,g,i,flip(i),flip(g),flip(h)],plate,{...alone,dim:.4})
 m.plate([q,e,w,y],dusk);m.plate([e,d,f,z,w],dusk,{dim:.3});m.plate([g,i,j,z,f],dusk,{dim:.3});m.plate([i,j,flip(j),flip(i)],dusk,{...alone,dim:.3})
}

function bands(m){
 const out=([x,y,s])=>unit([x,(y-120)*.7,(s-372)*.75])
 const pick=(from,to,r)=>hoop.filter((_,i)=>i%4===0&&i/8>=from&&i/8<=to).map((p,i,l)=>[...p,typeof r==='function'?r(i/(l.length-1)):r])
 // Brow of the windscreen, in one piece from door to door.
 const half=pick(0,7,t=>lerp(12.6,10,t)),brow=[...half.slice(1).reverse().map(([x,y,s,r])=>[-x,y,s,r]),...half]
 m.rope(brow,{k:2,sides:once,out,joints:[.055,.17,.29,.41,.59,.71,.83,.945].map(u=>[u,u<.5?-6:6])})
 // Waist, from the doors round the tail.
 const waist=pick(7.4,20,t=>t<.3?11.6:lerp(11.6,13,(t-.3)/.7)),belt=[[134,128,334,11],...waist.slice(1)]
 m.rope([...belt,...belt.slice(0,-1).reverse().map(([x,y,s,r])=>[-x,y,s,r])],{k:2,sides:once,out,joints:[.085,.16,.235,.30,.37,.442].flatMap(u=>[[u,-6],[1-u,6]]).concat([[.012,0],[.988,0]])})
 m.rope([[136,124.5,336,6.4],[138,124.5,315,6.2],[138,124.5,288,5.2]],{out:()=>[1,0,0],joints:[[.06,3]]})
 // The lip under the eyes becomes the fender band, the sill and the rear stay.
 m.rope([[37,85,38,7],[43,83,37,8.6],[54,80,42,7.2],[67,79,51,6.3],[80,82,58,6.3],[92,85,68,6.4],[105,92,86,6.6],[115,103,107,7],[122,116,128,7.4],[130,126,145,7.9],[139,132,166,8.2],[145,131,188,8.4],[148,121,211,8.6],[149,103,230,8.8],[147,80,242,9.6],[143,59,252,11],[140,51,266,12],[139,51,300,12.3],
  [139,51,345,12.3],[139,53,376,12.3],[138,62,398,12],[136,79,413,11.4],[134,100,426,10.4],[133,117,439,9.4],[134,130,447,8.8],[134,139,453,8]],{k:2,cap:[0,0],out:([x,,s])=>s>130?[.94,.34,0]:unit([x*.6,10,s-130]),tint:(u,mat)=>u<.215?mat===honey?pale:mat===tan?fresh:skin:mat,
  joints:[[.262,-4,1.3],[.335,-4],[.60,5],[.705,5],[.80,5],[.893,5]]})
}

function cabin(m){
 // Windscreen, side glass and the green pillars between them.
 const screen=m.sheet(weave([
  [[0,147,150],[34,146.5,154],[66,145,164],[97,142,181]],[[0,176,176],[32,174,180],[61,170,189],[88,166,203]],
  [[0,204,200],[30,202,203],[55,197,212],[79,190,224]],[[0,228,222],[27,226,226],[50,220,235],[71,209,246]]
 ]),{nu:8,nv:7,thick:0,rims:[0,0,0,0],up:[0,1,-1],single:true,paint:()=>glass})
 const S=(x,y)=>pin(screen.f,x,y),pane=(a,b,mat)=>m.decal(screen,a.map(p=>S(...p)),b.map(p=>S(...p)),mat,{n:8,k:2,lift:.6,sides:right})
 pane([[80,148],[70,176],[52,214]],[[58,148],[46,176],[24,220]],sheen);pane([[57,148],[45,176],[23,220]],[[20,148],[8,176],[2,196]],glint)
 const post=[[100,141,180],[93,160,196],[86,179,212],[79,195,228],[72,209,246]]
 const door=[[127,141,335],[123,166,326],[115,186,314],[103,201,296],[84,212,264]]
 const pane2=m.sheet(weave([post,...[.35,.7].map(k=>post.map((p,i)=>along(blend(p,door[i],k),[1,.2,0],6))),door]),{nu:7,nv:6,thick:0,rims:[0,0,0,0],up:[1,0,0],single:true,paint:()=>glass})
 const W=(s,y)=>pin((u,v)=>{const p=pane2.f(u,v);return [p[2],p[1]]},s,y)
 m.decal(pane2,[[202,152],[222,174],[246,196]].map(p=>W(...p)),[[214,150],[240,174],[268,196]].map(p=>W(...p)),sheen,{n:6,k:2,lift:.6})
 m.rope(post.map((p,i)=>[...p,5.6-i*.25]),{mats:[pale,fresh,skin],k:3,cap:[0,0]})
 // Mirrors.
 const tilt=[unit([1,.02,.24]),unit([-.02,1,0]),unit([-.24,0,1])]
 m.rope([[113,143,184,5],[119,152,178,4.6],[126,160,173,4.4]],{mats:[pale,fresh,skin],k:2})
 m.egg([138,165,170],[24.5,14,17],[pale,fresh,dark],{axes:tilt,cut:-.28,n:16,k:12})
}

// Head, eyes, bonnet and scuttle in one surface, from the muzzle to the doors.
const brow=weave([
 [[0,120,48],[20,121,47],[38,114,44],[50,98,42],[58,82,43]],[[0,127,60],[24,129,56],[50,126,52],[67,108,54],[74,84,56]],
 [[0,133,76],[27,136,71],[60,139,65],[83,116,64],[90,89,65]],[[0,139,97],[31,143,92],[71,149,88],[96,126,83],[102,97,83]],
 [[0,144,122],[37,149,120],[79,153,117],[110,134,112],[117,110,112]],[[0,147,146],[40,150,147],[84,151,149],[118,140,151],[132,122,150]],
 [[0,147,153],[41,147,158],[82,146,174],[116,142,185],[140,128,184]]
])
function head(m,lid){
 const top=lid.sheet(brow,{nu:18,nv:14,thick:0,rims:[0,0,0,0],up:[0,1,-1],single:true,paint:(u,v)=>v>.8&&u>.3?dark:skin})
 const P=(x,y)=>pin((u,v)=>brow(u*.72,v),x,y).map((q,i)=>i?q:q*.72)
 // Eyes sit in an inked socket. Each layer is a disc about the same centre.
 const eye=(x,y,rx,ry,mat,lift,turn=0)=>lid.mark(top,P(x,y),0,rx,ry,mat,{n:28,lift,turn})
 eye(83,110,28,27,dark,.5)
 eye(78,107.5,25.4,23.6,ink,.9);eye(79,107.5,21.6,19.8,white,1.4);eye(69,103.5,16.6,16.6,ink,1.9);eye(64.5,110,4.8,4.8,white,2.4)
 // Folds between the brows, and their lit crowns.
 const crease=(path,w,mat,o)=>lid.vein(top,path,w,mat,{n:14,lift:.8,...o})
 crease([P(37,111),P(43,123),P(52,133),P(60,140),[.50,.43],[.60,.41]],2.6,ink);crease([P(43,113),P(50,125),P(59,134),P(66,140),[.51,.49],[.59,.47]],2.2,pale)
 crease([P(66,138),P(80,142),P(96,138),P(108,128)],2.6,pale,{taper:t=>sin(PI*t)})
 crease([[.985,.02],[.985,.3],[.985,.62]],2.2,pale,{taper:flat})
}
function muzzle(m){
 // The snout, as half widths and depths at each height from its crown down.
 const rows=[[9,127,44,47],[20,121.5,31,45],[31,112,21,44],[40,102,14.5,42],[47,91,12,40],[47,81,12,38],[41,73,15,36],[30,65.5,20,34],[13,60.5,25,33],[2,59.5,28,31]]
 const f=(u,v)=>{const a=PI*(u-.5),[w,y,front,back]=run(rows,v);return [w*sin(a),y-3*sin(a)**2*clamp(2-3*v,0,1),back-(back-front)*cos(a)]}
 const snout=m.sheet(f,{nu:20,nv:18,thick:0,rims:[0,0,0,0],up:[0,0,-1],sides:once,single:true,paint:(u,v)=>v>.86?skin:fresh})
 const P=(x,y)=>pin(f,x,y)
 for(const s of [-1,1])m.mark(snout,P(s*20,98),0,4,7,ink,{turn:s*.55})
 m.decal(snout,[[-33,109],[-18,119],[0,123],[18,119],[33,109]].map(p=>P(...p)),[[-33,107.5],[-18,115],[0,118.5],[18,115],[33,107.5]].map(p=>P(...p)),pale,{n:20,k:3,lift:1.1})
 // The smile: a line under the snout that flicks up at both corners.
 m.rope([[-41,74.5,27,1.3],[-31,66,24,1.9],[-16,60.5,25.5,2],[0,58.5,27,2],[16,60.5,25.5,2],[31,66,24,1.9],[41,74.5,27,1.3]],{sides:once,mats:[ink,ink,ink],k:3})
 m.rope([[57,71,44,.8],[49,74.5,34,1.7],[42,79.5,26.5,1.3],[37.5,83.5,21.5,.4]],{mats:[ink,ink,ink],k:2})
}
function plastron(m,rump){
 // Pale belly plates under the chin and across the tail.
 const chin=weave([
  [[0,84,40],[34,83,42],[64,82,50],[88,85,67],[106,89,92]],[[0,66,31],[33,65,34],[62,65,45],[86,68,65],[104,73,92]],
  [[0,50,32],[32,50,35],[59,52,47],[81,56,67],[99,62,94]],[[0,33,46],[29,34,49],[53,37,59],[73,43,76],[90,51,97]],[[0,20,72],[25,21,74],[45,24,80],[62,31,90],[79,42,102]]
 ])
 const jaw=m.sheet(chin,{nu:12,nv:12,thick:0,rim:2.8,rims:[0,1,0,1],up:[0,0,-1],single:true,paint:u=>u>.74?olive:belly})
 const taper=flat,P=(x,y)=>pin(chin,x,y)
 m.vein(jaw,[[0,37],[26,38],[52,41.5],[76,46.5],[97,53]].map(p=>P(...p)),1.7,rib,{taper,n:12});m.vein(jaw,[[70,80],[66,58],[58,38],[47,26]].map(p=>P(...p)),1.7,rib,{taper,n:10})
 m.vein(jaw,[[.1,0],[.5,0],[1,0]],1.7,rib,{taper,n:10})
 m.decal(jaw,[[0,.80],[.35,.76],[.70,.60],[.99,.0]],[[0,.965],[.35,.965],[.7,.965],[.97,.965]],olive,{n:16,k:3,lift:.35})
 const tail=weave([
  [[0,108,553],[36,107,552],[72,105,546],[108,103,520]],[[0,84,561],[35,84,559],[70,84,552],[107,84,524]],[[0,58,560],[34,58,558],[68,59,551],[105,61,522]],[[0,34,548],[32,34,546],[65,35,539],[102,38,511]]
 ])
 const pan=rump.sheet(tail,{nu:10,nv:10,thick:0,rim:2.8,rims:[0,1,0,1],up:[0,0,1],single:true,paint:u=>u<.22||u>.76?olive:belly}),Q=(x,y)=>pin(tail,x,y)
 rump.vein(pan,[[0,53],[32,53.5],[64,56],[97,61]].map(p=>Q(...p)),1.7,rib,{taper,n:10});rump.vein(pan,[[30,96],[31,76],[35,55],[42,36]].map(p=>Q(...p)),1.7,rib,{taper,n:10})
 rump.decal(pan,[[.12,.86],[.45,.82],[.72,.66],[.78,.4]],[[.12,.96],[.45,.96],[.72,.96],[.78,.96]],olive,{n:14,k:3,lift:.35})
}
function tail(m){
 // Housing under the rim and the burning lamps.
 const box=weave([
  [[36,112,561],[62,122,561],[84,137,556],[104,148,540],[118,150,512]],[[38,104,566],[64,110,567],[89,121,562],[111,133,544],[126,138,510]],[[42,95,561],[68,94,560],[96,98,551],[119,108,531],[134,124,500]],[[42,92,550],[68,91,548],[94,95,539],[116,105,520],[131,121,492]]
 ])
 const pod=m.sheet(box,{nu:7,nv:11,thick:0,rims:[0,1,0,1],up:[0,0,1],single:true,paint:(u,v)=>v<.64?shell:ink})
 const P=(x,y)=>pin(box,x,y),lamp=(a,b,mat,lift)=>m.decal(pod,a.map(p=>P(...p)),b.map(p=>P(...p)),mat,{n:12,k:3,lift})
 lamp([[54,103],[82,126],[106,138],[128,138]],[[54,102],[88,101],[115,113],[128,136]],ink,.5)
 lamp([[62,107],[84,122],[105,133],[125,134]],[[62,105.5],[89,105],[113,116],[125,133]],red,1)
 lamp([[72,110],[88,119],[104,126.5],[119,130]],[[72,109],[91,110.5],[109,118.5],[119,129]],glow,1.5)
 m.rope([[-54,27,551,10],[0,27,554,10],[54,27,551,10]],{sides:once,mats:[rubber,soot,ink],k:3})
}

// A foot wraps the wheel from its claws, over the top and down behind it.
function foot(m,spec){
 const {s,hub,open,line,outer,inner,spots,claws}=spec,n=line.length-1
 const rows=line.map(([a,y],i)=>{
  const w=Math.atan2(y-hub,a-s),low=i===0||i===n
  const p=[s+open*cos(w),hub+open*sin(w)]
  if(p[1]<y&&low)p[1]=y
  const X=outer[i],at=(x,k)=>[x,lerp(p[1],y,k),lerp(p[0],a,k)]
  const N=inner[i]
  return [at(N,.30),at(N+6,.72),at(N+17,.94),at(lerp(N,X,.50),1),at(X-17,.93),at(X-6,.70),at(X,.34),at(X-1,.05)]
 })
 const pad=m.sheet(weave(rows),{nu:26,nv:12,thick:0,rims:[0,1,1,1],rim:3.4,up:[0,1,0],single:true,paint:(u,v)=>v<.05?spot:v<.16?moss:v>.94?moss:abs(v-.46)<.17&&abs(u-.5)<.36?lush:leg})
 // Close the arch down to the wheel.
 const lip=seq(27,i=>{const [x,y,a]=pad.f(i/26,1),w=Math.atan2(y-hub,a-s);return [[x,y,a],[x-68,y-2*sin(w),a-2*cos(w)]]})
 for(const k of both)m.stitch(lip.map(r=>r.map(p=>m.add(p,[.4,-.6,0],ink,k))))
 for(const j of [0,1]){
  const e=seq(13,i=>pad.f(j,i/12)),c=e.reduce((a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]).map(x=>x/13)
  for(const k of both){const o=m.add(c,[0,-1,0],soot,k),v=e.map(p=>m.add(p,[0,-1,0],soot,k));for(let i=1;i<13;i++)m.indices.push(o,v[i-1],v[i])}
 }
 const seen={side:[(u,v)=>{const p=pad.f(u,.52+.48*v);return [p[2],p[1]]},v=>.52+.48*v],front:[(u,v)=>{const p=pad.f(u*.5,v);return [p[0],p[1]]},v=>v,.5],back:[(u,v)=>{const p=pad.f(.5+u*.5,v);return [p[0],p[1]]},v=>v,.5,.5]}
 spots.forEach(([view,a,b,rx,ry,turn=0],i)=>{
  const [f,V,k=1,o=0]=seen[view],[u,v]=pin(f,a,b)
  m.mark(pad,[o+u*k,V(v)],view==='side'?2:0,rx,ry,spot,{seed:i*1.7,turn,wobble:.07})
 })
 for(const [x,y,a,lean=0] of claws){
  const out=unit([lean,0,a<s?-1:1]),across=[-out[2],0,out[0]]
  m.egg(along([x,y+1,a],out,-1.2),[12.4,16.6,10],[ink,ink],{n:14,k:8,axes:[across,[0,1,0],out]})
  m.egg(along([x,y,a],out,2.5),[9.4,13.2,9],[claw,horn],{n:14,k:10,cut:-.45,axes:[across,[0,1,0],out]})
 }
}
function feet(m){
 foot(m,{s:axles[0],hub:45,open:52,inner:[106,107,110,114,119,124,127,127,126,124,120,116,114,114],
  line:[[89,16],[88,34],[91,56],[99,77],[112,95],[130,109],[150,116.5],[172,118],[194,113],[212,101],[224,82],[231,60],[232,38],[224,25]],
  outer:[176,181,183,182,179,175,172,170,168,166,164,163,162,162],
  spots:[['side',174,111,12,6],['side',147,103,11,7.5,.5],['side',198,103,9,6,-.5],['side',216,87,6,9],['side',123,82,10,11],['side',111,58,10,9.5],['side',104,77,5.5,8.5],['front',142,106,9,7],['front',158,93,8,8.5],['front',134,91,7.5,5],['front',146,78,10,9],['front',167,66,9,11],['front',131,62,10,8.5]],
  claws:[[124,28.5,91],[146,28.5,91,.1],[167,28,97,.7]]})
 foot(m,{s:axles[1],hub:49,open:55.5,inner:[104,104,106,110,116,122,127,129,128,122,112,103,98,97],
  line:[[412,22],[412,44],[419,64],[430,84],[445,105],[464,120],[486,129],[510,131],[533,125],[554,110],[570,89],[581,65],[584,42],[580,22]],
  outer:[172,176,178,178,176,174,172,171,171,173,176,179,180,177],
  spots:[['side',488,120,11,7],['side',520,122,13,7],['side',468,104,12,10],['side',446,85,10,10.5],['side',430,65,6.5,8],['side',452,65,8,9],['side',552,106,11,10.5],['side',571,76,8,12],['back',142,113,10,7],['back',124,92,10,9.5],['back',152,93,10.5,9.5],['back',112,70,8,9.5],['back',138,69,11.5,11.5],['back',163,69,8.5,11],['front',146,82,10,9],['front',130,62,10,9]],
  claws:[[122,31,414],[145,31,415,.15],[166,31,422,.7],[113,30,578],[136,30,579],[158,30,577,.25]]})
}

function flanks(m){
 // Doors between the fender band, the glass and the sill.
 const panel=weave([
  [[114,143,184],[128,135,188],[138,123,206],[140,98,226],[137,58,244]],[[120,143,228],[132,133,231],[138,115,238],[138,90,248],[135,55,260]],
  [[125,143,285],[134,131,285],[138,112,285],[137,86,285],[134,55,285]],[[127,143,338],[135,130,338],[138,112,338],[137,86,338],[134,55,336]],
  [[128,136,385],[135,126,385],[137,110,383],[136,86,380],[134,55,374]],[[126,140,446],[131,130,442],[133,114,434],[133,88,418],[131,55,398]]
 ])
 const door=m.sheet(panel,{nu:16,nv:10,thick:0,rims:[0,0,0,0],up:[1,0,0],single:true,paint:(u,v)=>v>.76?deep:dark})
 const D=(s,y)=>pin((u,v)=>{const p=panel(u,v);return [p[2],p[1]]},s,y),trace=l=>l.map(p=>D(...p))
 m.decal(door,trace([[186,142.5],[230,142.5],[285,142.5],[330,142.5]]),trace([[192,132],[232,124],[280,117],[330,116]]),skin,{n:12,k:4,lift:.5})
 m.decal(door,trace([[190,142.5],[230,142.5],[285,142.5],[330,142.5]]),trace([[198,137.5],[232,137],[285,136.5],[330,136.5]]),pale,{n:12,k:1,lift:.9})
 m.vein(door,trace([[188,143],[230,143],[285,143],[334,143]]),2,ink,{n:12,lift:1.2,taper:flat})
 m.vein(door,trace([[332,116],[333,98],[330,80],[324,62]]),1.3,deep,{n:10,taper:flat,lift:1});m.vein(door,trace([[392,110],[391,96],[386,82],[379,68]]),.9,deep,{n:10,taper:flat,lift:1})
 m.vein(door,trace([[332.5,116],[333.5,98],[330.5,80],[324.5,62]]),.9,ink,{n:10,taper:flat,lift:1.3})
}
// Dark floor and wheel wells, and the green keel between the feet.
function floor(m){
 // Without normals they carry no outline of their own and stay in shadow.
 const none=[0,0,0],box=(x,lo,hi,a,b,mat)=>{
  const c=[[x,lo],[x,hi],[-x,hi],[-x,lo],[x,lo]]
  m.strip([a,b].map(s=>c.map(([p,y])=>[[p,y,s],none])),()=>mat)
  for(const s of [a,b])m.strip([lo,hi].map(y=>[-x,x].map(p=>[[p,y,s],none])),()=>mat)
 }
 box(98,30,118,100,512,ink);box(128,31,46,236,404,skin);box(96,27,44,118,500,skin)
 box(84,94,130,400,541,ink);box(100,100,140,400,522,ink);box(112,100,142,400,478,ink);box(106,100,136,170,440,ink)
 // A dark disc behind each wheel shuts the arch.
 for(const [s,y,q] of [[axles[0],45,53],[axles[1],49,56.5]])for(const k of both){
  const v=seq(24,i=>m.add([104,y+q*cos(tau*i/24),s+q*sin(tau*i/24)],none,ink,k));for(let i=2;i<24;i++)m.indices.push(v[0],v[i-1],v[i])
 }
}

function wheel(axle,side,detail){
 const m=new Shell(),s=axles[axle],R=radius[axle],n=detail?40:20,N=axle?106:108,X=axle?172:168
 const P=(x,r,a)=>[x,R+r*cos(a),s-r*sin(a)]
 const turn=(profile,mats)=>{
  for(let j=1;j<profile.length;j++){
   const [a,b]=[profile[j-1],profile[j]],q=unit([a[1]-b[1],b[0]-a[0],0])
   m.stitch([a,b].map(([x,r])=>seq(n,i=>{const w=tau*i/n;return m.add(P(x,r,w),[q[0],q[1]*cos(w),-q[1]*sin(w)],mats[j-1],side)})),true)
  }
 }
 const k=R/46
 turn([[N,24],[N,R-6],[N+5,R-1.4],[N+12,R],[X-14,R],[X-5,R-1.8],[X-1,R-6],[X,R-10],[X,33*k],[X-1,30.5*k],[X+1.4,29.5*k],[X+1.8,28.8*k],[X+1.8,23.6*k],[X,22.6*k],[X-15,21*k],[X-15,15*k],[X-11,14.4*k],[X-11,12.6*k]],
  [tread,tread,tread,tread,rubber,rubber,rubber,rubber,ink,ink,ink,ring,ink,dish,soot,ink,dish])
 const disc=(x,r,mat,d)=>{const c=m.add([x,R,s],[d,0,0],mat,side),v=seq(n,i=>m.add(P(x,r,tau*i/n),[d,0,0],mat,side));for(let i=0;i<n;i++)m.indices.push(c,v[i],v[(i+1)%n])}
 disc(N,26,ink,-1);disc(X-11,13*k,ink,1)
 turn([[X-11,10.4*k],[X-3,10*k],[X-2,8.6*k]],[skin,ring]);disc(X-2,8.7*k,rim,1)
 // Grooves across the tread, and one glint in the dish.
 for(let i=0;i<14;i++){
  const a=tau*i/14
  m.stitch([[N+5,-.10],[N+12,-.05],[X-26,.02],[X-14,.05],[X-5,.02]].map(([x,l],j)=>[-1,1].map(d=>m.add(P(x,R-(j===0?1.4:j===4?1.8:0)+.25,a+l+d*.022),[0,cos(a),-sin(a)],ink,side))))
 }
 if(detail)m.stitch(seq(9,i=>{const a=2.0+i*.2,w=sin(PI*i/8)*3.4;return [18*k-w,18*k+.1].map(r=>m.add(P(X-14.6,r,a),[1,0,0],deep,side))}))
 return m.finish()
}

// A smooth case round the tyre. Only its ink is drawn, as one unbroken line.
function tyre(axle,side){
 const m=new Shell(),R=radius[axle],N=axle?106:108,X=axle?172:168
 const edge=[[N,R-14],[N+.6,R-5],[N+4,R-1.4],[N+12,R],[X-14,R],[X-5,R-1.4],[X-.6,R-5],[X,R-11]]
 m.stitch(edge.map(([x,r],j)=>{
  const a=edge[max(0,j-1)],b=edge[min(edge.length-1,j+1)],q=unit([a[1]-b[1],b[0]-a[0],0])
  return seq(48,i=>{const w=tau*i/48;return m.add([x,R+r*cos(w),axles[axle]-r*sin(w)],[q[0],q[1]*cos(w),-q[1]*sin(w)],ink,side)})
 }),true)
 return m.finish()
}

function createTurtle(){
 const body=new Shell(),nose=new Shell(),rump=new Shell(),lid=new Shell(),under=new Shell(),wheels=[]
 carapace(body);bands(body);cabin(body);flanks(body);feet(body);head(body,lid);muzzle(nose);plastron(nose,rump);tail(rump);floor(under)
 for(const i of [0,1])for(const side of both){
  const [x,y,z]=place([side*wide,radius[i],axles[i]])
  wheels.push({x,y,z,front:!i,mesh:wheel(i,side,true),low:wheel(i,side,false),line:tyre(i,side)})
 }
 return {name:'turtle car',shell:body.finish(),nose:nose.finish(),tail:rump.finish(),hood:lid.finish(),belly:under.finish(),wheels,paints,ink:[.021,.004],height:2.04,half:[1.3,2.1],ultimate:'shield',streaks:['#6fd010','#eeffc4'],glow:'#6fe010'}
}

return {createTurtle}
})();
