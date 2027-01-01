'use strict'
modules.cloud=(()=>{
const {seq,spline,diff,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {Flora,run,along,clamp,both,once}=modules.bloom

// The cloud car, a finned hardtop from the fifties. It is traced from side,
// front, rear and plan drawings: X from the centreline, Y above the road, S
// from nose to tail, all in pixels of the side drawing. The paintwork is traced
// in the pixels of whichever drawing shows it. Every tone is the drawings' own,
// flat to its very edge.
const ink=0,white=1,mist=2,cream=3,haze=4,pale=5,low=6,sky=7,azure=8,navy=9,gleam=10,frost=11,slate=12,steel=13,warm=14,glass=15,sheen=16,
 rubber=17,groove=18,wall=19,cap=20,capLow=21,capRim=22,amber=23,gold=24,glow=25,red=26,crimson=27,plate=28,seam=29,lip=30,bar=31,rung=32
const paints=[
 [8,8,10],[252,249,252],[240,235,239],[254,251,247],[212,231,250],[141,206,248],[84,180,237],[89,191,249],[22,134,214],[14,48,92],[253,253,254],[193,217,240],
 [104,120,140],[150,163,180],[206,199,198],[17,22,26],[57,62,66],[31,31,32],[11,11,12],[253,240,217],[62,175,243],[36,150,221],[8,92,164],[240,182,92],
 [250,210,132],[255,245,204],[250,58,52],[194,10,16],[197,204,215],[70,80,98],[229,239,251],[196,201,208],[126,136,150]
].map(c=>[...c,8])
const size=.0067,axles=[170,551],hub=54,track=116
const place=([x,y,s])=>[x*size,y*size,(381-s)*size]

// Smooth curve through uneven rows [at, ...values] that never overshoots them.
function rail(...rows){
 const v=rows.slice(1).map((r,i)=>r.map((x,k)=>(x-rows[i][k])/(r[0]-rows[i][0]))),n=rows.length-1
 const m=rows.map((_,i)=>i===0?v[0]:i===n?v[n-1]:v[i].map((q,k)=>{
  const p=v[i-1][k],a=rows[i][0]-rows[i-1][0],b=rows[i+1][0]-rows[i][0]
  return p*q<=0?0:3*(a+b)/((2*b+a)/p+(b+2*a)/q)
 }))
 return t=>{
  let i=0;while(i<n-1&&t>rows[i+1][0])i++
  const a=rows[i],b=rows[i+1],d=b[0]-a[0],x=clamp((t-a[0])/d,0,1),g=x*x,h=g*x
  const p=2*h-3*g+1,q=1-p,u=d*(h-2*g+x),v=d*(h-g),out=[]
  for(let k=1;k<a.length;k++)out.push(a[k]*p+b[k]*q+m[i][k]*u+m[i+1][k]*v)
  return out.length>1?out:out[0]
 }
}
// Find where a rising function meets a value.
function solve(f,y,lo,hi){
 for(let i=0;i<18;i++){const m=(lo+hi)/2;if(f(m)<y)lo=m;else hi=m}
 return (lo+hi)/2
}
// Lines of a drawing. A third number marks a cusp, where a new curve begins.
function pieces(points,n=4){
 const out=[[]]
 for(const p of points){
  out.at(-1).push(p.slice(0,2))
  if(p[2])out.push([p.slice(0,2)])
 }
 return out.filter(l=>l.length>1).map(l=>l.length>2?spline(l,n):l)
}
const path=(points,n)=>pieces(points,n).flatMap((l,i)=>i?l.slice(1):l)
// Four-pointed star with hollow sides.
const star=(x,y,a,b=a)=>seq(16,i=>{const w=tau*i/16,k=[1,.42,.27,.42][i%4];return [x+a*k*cos(w),y+b*k*sin(w)]})
// From the drawings to the car.
const sideways=([s,y])=>[s,627-y],ahead=([x,y])=>[(210-x)/1.09,(960-y)/1.09],behind=([x,y])=>[(x-576.5)/1.09,(963-y)/1.09]

class Cruiser extends Flora{
 constructor(at=place){super(at)}
 // A panel is a function of two coordinates. UP points out of it at [A,B].
 panel(f,[a,b],up,sides=both,e=.4){
  const normal=(a,b)=>unit(cross(diff(f(a+e,b),f(a-e,b)),diff(f(a,b+e),f(a,b-e))))
  const n=normal(a,b),turn=n[0]*up[0]+n[1]*up[1]+n[2]*up[2]<0?-1:1
  return {f,sides,at:(a,b,lift=0)=>{const q=normal(a,b).map(x=>x*turn);return [along(f(a,b),q,lift),q]}}
 }
 skin(on,rows,paint,sink=-.6){
  const v=rows.map(r=>r.map(([a,b])=>on.at(a,b,sink)))
  for(const s of on.sides)this.stitch(v.map((r,j)=>r.map(([p,n],i)=>this.add(p,n,typeof paint==='function'?paint(p,j,i):paint,s))))
 }
 // Fill an outline. It is cut into a grid so that it follows the panel's curve.
 // Paint and drawn lines carry half a step, so only the panel below is outlined.
 art(on,ring,mat,lift=.5,{cell=12,step=cell,sides=on.sides}={}){
  const lo=min(...ring.map(p=>p[0])),hi=max(...ring.map(p=>p[0])),seen=new Map()
  const cuts=ring.map(p=>p[0]);for(let a=Math.ceil(lo/cell)*cell;a<hi;a+=cell)cuts.push(a)
  cuts.sort((a,b)=>a-b)
  const put=(a,b)=>{
   const key=a.toFixed(2)+' '+b.toFixed(2)
   if(!seen.has(key)){const [p,n]=on.at(a,b,lift);seen.set(key,sides.map(s=>this.add(p,n,mat+.5,s)))}
   return seen.get(key)
  }
  let a=cuts[0]
  for(const c of cuts){
   if(c-a<.05)continue
   const hits=[]
   ring.forEach((p,i)=>{
    const q=ring[(i+1)%ring.length],[l,r]=p[0]<q[0]?[p,q]:[q,p],m=(a+c)/2
    if(l[0]<m&&r[0]>m){const g=t=>lerp(l[1],r[1],clamp((t-l[0])/(r[0]-l[0]),0,1));hits.push([g(a),g(c)])}
   })
   hits.sort((p,q)=>p[0]+p[1]-q[0]-q[1])
   for(let i=1;i<hits.length;i+=2){
    const [b0,b1]=hits[i-1],[t0,t1]=hits[i]
    for(let k=Math.floor(min(b0,b1)/step);k*step<max(t0,t1);k++){
     let poly=[[a,b0],[c,b1],[c,t1],[a,t0]]
     for(const [edge,d] of [[k*step,1],[k*step+step,-1]])poly=poly.flatMap((p,j)=>{
      const q=poly[(j+1)%poly.length],x=(p[1]-edge)*d,y=(q[1]-edge)*d
      return [...(x>=0?[p]:[]),...(x*y<0?[blend(p,q,x/(x-y))]:[])]
     })
     const v=poly.map(p=>put(...p))
     for(let j=2;j<v.length;j++)sides.forEach((_,s)=>this.indices.push(v[0][s],v[j-1][s],v[j][s]))
    }
   }
   a=c
  }
 }
 // A drawn line. Each curve between two cusps is a stroke of its own.
 line(on,points,w,mat=ink,{n=4,lift=1,sides=on.sides,taper=()=>1}={}){
  for(const l of pieces(points,n)){
   const pts=l.map(p=>on.at(...p,lift)),last=pts.length-1
   const rows=pts.map(([p,q],j)=>{
    const a=unit(cross(diff(pts[min(last,j+1)][0],pts[max(0,j-1)][0]),q)),k=w/2*taper(j/last)
    return [[along(p,a,-k),q],[along(p,a,k),q]]
   })
   for(const s of sides)this.stitch(rows.map(r=>r.map(([p,q])=>this.add(p,q,mat+.5,s))))
  }
 }
 // Chrome along [x,y,s,half height,half depth]. BANDS gives each tone down to a
 // height on the section, from 1 at the top to -1.
 trim(points,{bands=chrome,k=3,n=14,sides=both,cap=[1,1],up=[0,1,0],loop=false,bare=false}={}){
  let pts=k?spline(loop?[...points,points[0]]:points,k):points
  const last=pts.length-1
  const frames=pts.map((p,j)=>{
   const [a,b]=loop?[pts[j?j-1:last-1],pts[j<last?j+1:1]]:[pts[max(0,j-1)],pts[min(last,j+1)]]
   const t=unit(diff(b.slice(0,3),a.slice(0,3))),v=typeof up==='function'?up(p):up,d=v[0]*t[0]+v[1]*t[1]+v[2]*t[2]
   const u=unit(along(v,t,-d));return {c:p,t,u,b:cross(t,u),h:p[3],w:p[4]??p[3],k:0}
  })
  const end=(g,d,r)=>r?seq(4,i=>{const a=(i+1)/4*PI/2,q=max(.01,cos(a));return {...g,c:along(g.c,g.t,d*g.h*r*sin(a)),h:g.h*q,w:g.w*q,k:d*sin(a)/q/2}}):[]
  const all=loop?frames:[...end(frames[0],-1,cap[0]).reverse(),...frames,...end(frames[last],1,cap[1])]
  let from=0
  const put=(a,b,m)=>{
   const c=max(1,Math.round(abs(b-a)/tau*n))
   for(const s of sides)this.stitch(all.map(g=>seq(c+1,i=>{
    const w=lerp(a,b,i/c),x=cos(w),y=sin(w)
    return this.add(along(along(g.c,g.u,x*g.h),g.b,y*g.w),unit(along(along(g.u.map(v=>v*x/g.h),g.b,y/g.w),g.t,g.k*2/g.h)),bare?m+.5:m,s)
   })))
  }
  bands.forEach(([floor,m],i)=>{
   const to=Math.acos(clamp(floor,-1,1))
   if(!i)put(-to,to,m)
   else if(i===bands.length-1)put(from,tau-from,m)
   else{put(from,to,m);put(-to,-from,m)}
   from=to
  })
 }
 // Turned part. F places [radius, angle, distance]; a tone may vary by angle.
 // Black rings are outline enough. BARE names any others that need none.
 turn(f,profile,mats,{n=28,sides=both,bare=()=>false}={}){
  // The longest wall faces away from the axis, which settles inside and out.
  const wall=profile.slice(1).map((p,i)=>abs(p[0]-profile[i][0])),j=wall.indexOf(max(...wall)),[d0,r0]=profile[j],[d1,r1]=profile[j+1]
  const v=cross(diff(f(r0,.05,d0),f(r0,-.05,d0)),diff(f(r1,0,d1),f(r0,0,d0))),w=diff(f(r0+1,0,d0),f(r0,0,d0)),out=v[0]*w[0]+v[1]*w[1]+v[2]*w[2]<0?-1:1
  const slope=profile.slice(1).map(([d1,r1],i)=>{const [d0,r0]=profile[i];return unit([r1-r0,d1-d0,0])})
  const rings=profile.map(([d,r],j)=>{
   const [x,y]=unit(along(slope[max(0,j-1)],slope[min(slope.length-1,j)],1)),q=max(1,r)
   return seq(n+1,i=>{
    const a=tau*i/n
    return [f(r,a,d),unit(cross(diff(f(q,a+.05,d),f(q,a-.05,d)),diff(f(q+x,a,d+y),f(q-x,a,d-y)))).map(v=>v*out)]
   })
  })
  for(let j=1;j<profile.length;j++){
   const mat=mats[j-1],tone=i=>typeof mat==='function'?mat(tau*(i+.5)/n):mat
   for(const s of sides)for(let i=0;i<n;){
    let e=i+1;while(e<n&&tone(e)===tone(i))e++
    this.stitch([rings[j-1],rings[j]].map(r=>r.slice(i,e+1).map(([p,q])=>this.add(p,q,tone(i)+(tone(i)===ink||bare(j)?.5:0),s))))
    i=e
   }
  }
 }
 // A raised badge: a face on the panel and the wall below it.
 badge(on,ring,mat,h,edge=ink,w=5,low=.8,sides=on.sides){
  this.art(on,ring,mat,h,{sides})
  this.line(on,[...ring,ring[0]],w,edge,{n:1,lift:low,sides})
  // The wall has no normals, so the drawn line is its only outline.
  const rows=[...ring,ring[0]].map(p=>[0,h].map(k=>[on.at(...p,k)[0],[0,0,0]]))
  for(const s of sides)this.stitch(rows.map(r=>r.map(([p,q])=>this.add(p,q,edge,s))))
 }
}
const chrome=[[.62,frost],[-.1,gleam],[-.78,slate],[-1,warm]],bright=[[-.15,gleam],[-1,slate]]

// Fender crowns, belt and fins: height, distance out, full width, depth of the
// shoulder and how far the fin leans out above the chrome strip.
const crown=rail([56,148,126,150,25,0],[70,154,126,151,26,0],[85,157.5,125,151,27,0],[100,160.5,124,150,28,0],[140,164,121,149,30,0],[180,166,119,148,31,0],[230,167.5,117,145,30,0],
 [262,166,117,141,27,0],[292,161.5,117,138,23,0],[330,159,117,137,21,0],[430,158.5,117,137,21,0],[450,160,117,139,23,0],[480,164,118,141,26,0],[520,167,120,142.5,27,0],[550,170,123,142,22,0],
 [590,177.5,127,140,12,1],[630,183,129,137,8,3],[670,186,129.5,135,6,5.5],[700,187,129.5,134,5,7.5],[720,185,129.5,134,5,7.5])
const foot=rail([57,66],[106,66],[112,74],[118,81],[126,91],[140,101],[155,107],[170,109],[185,107],[200,101],[215,90],[230,74],[245,53],[256,37],[261,33],
 [488,34],[491,38],[495,47],[500,57],[506,66],[516,77],[530,86],[546,89.5],[561,88.5],[576,84],[591,77],[605,67.5],[615,58],[621,54],[630,52.5],[642,54],[655,59],[720,75])
const snout=rail([40,84],[92,84],[101,82],[126,70],[150,58],[170,50]),stern=rail([50,648],[66,664],[80,680],[95,689],[105,691],[124,691],[135,692],[148,695.5],[160,700.5],[172,707],[183,714],[195,719])
const reach=(a,y)=>a<110?lerp(snout(y),110,(a-57)/53):a>640?lerp(640,stern(y),(a-640)/76):a
const lean=(s,y)=>{const [t,,,,f]=crown(s);return f*clamp((y-115)/(t-115),0,1)**2.4}
function flank(s,y){
 const [t,c,w,r]=crown(s),d=clamp((t-y)/r,0,1)
 return [c+(w-c)*sqrt(1-(1-d)**2)+lean(s,y)-5*(max(0,80-y)/47)**2,y,s]
}

// Deck lid and tail panel in one sweep: height and station on the centreline,
// then the drop, the curve forward and the width at the edge.
const lid=rail([0,168.5,550,2,26,104],[.12,167.5,580,3,9,100],[.26,165.5,610,4,4,98],[.4,161.5,638,5,9,98],[.53,154,664,6,12,98],[.66,140,681.5,7,13,98],[.77,123,689,6,13,99],[.88,100,693,4,12,101],[1,62,694,3,11,104])
const deck=(u,x)=>{const [y,s,drop,bow,w]=lid(u),v=min(1.05,abs(x)/w);return [x,y-drop*v**3,s-bow*v*v]}
const tailAt=(x,y)=>deck(solve(u=>-deck(u,x)[1],-y,.05,1),x)
const deckEdge=rail(...seq(31,i=>{const [y,s,drop,bow]=lid(i/30*.72);return [s-bow,y-drop]}))
// The bonnet, from the windscreen to the lip above the grille.
const bonnet=rail([0,170,251,4,42,104],[.14,169,218,3.5,30,101],[.32,166,176,4,18,99],[.47,162,140,5,12,99],[.6,155.5,109,6,11,101],[.71,146,87,5,12,104],[.8,134,74.5,4,13,106],[.9,119,66.5,4,15,108],[1,102,62,4,17,110])
const hood=(u,x)=>{const [y,s,drop,bow,w]=bonnet(u),v=min(1.05,abs(x)/w);return [x,y-drop*v**2.4,s+bow*v*v]}
const noseAt=(x,y)=>hood(solve(u=>-hood(u,x)[1],-y,0,1),x)

// The inside of a fender, from its crown to the valley beside the bonnet, the
// ledge under the windows or the foot of a fin on the deck.
const inside=rail([57,113.5,147.6,104.3,138.5,101,126,101,112],[75,113,152,104,144,100,132,100,118],[100,112,158,103,152.5,97,146,95,136],[130,111,161.5,103,158.5,97,155,92,151],[180,110,165,104,163.5,99,162,94,159.5],
 [250,110,167,105,166.5,100,166,96,164],[292,112,161,109,160.5,106,160,103,158],[430,112,158.5,109,158,106,157.5,103,156],[480,113,164,109,163.5,105,163,101,161],[520,113,167.5,108,167,103,167,98,165.5],
 [560,114,171,107,169,102,167.5,96,166],[600,117,175,109,170,103,165.5,96,162],[640,119,178,111,169,104,160,96,154],[670,121,178,113,164,105,150,96,141],[690,122,176,114,158,106,138,97,112],[720,122,174,114,156,107,136,99,104])
function inner(a,t){
 // Only the ends of the car lean, so only they need more than one pass.
 let s=a,p
 for(let i=a<110||a>640?5:1;i--;){
  const c=crown(s),q=inside(s),low=s>556&&s<676?min(q[7],deckEdge(s)-1):q[7]
  p=run([[c[1]+c[4],c[0]],[q[0]+c[4]*.6,q[1]],[q[2],q[3]],[q[4],q[5]],[q[6],low]],t);s=reach(a,p[1])
 }
 return [p[0],p[1],s]
}

function body(m){
 // Sides. Rows follow the shoulder down, then run to the sill or the arches.
 const side=m.panel(flank,[300,100],[1,0,0])
 const cols=[...seq(9,i=>57+i*6.6),...seq(24,i=>114+i*6.4),...seq(16,i=>268+i*13.8),...seq(4,i=>487+i*3),...seq(26,i=>500+i*5.6),...seq(12,i=>646+i*6.4)]
 const rows=seq(16,j=>cols.map(a=>{
  let s=a,y
  for(let i=0;i<6;i++){
   const [t,,,r]=crown(s),b=foot(s)
   y=j<6?t-r*(1-cos(j/5*PI/2)):lerp(t-r,b,(j-5)/10);s=reach(a,y)
  }
  return [s,y]
 }))
 m.skin(side,rows.slice(0,6),white);m.skin(side,rows.slice(5),mist)
 m.skin(m.panel(inner,[300,.5],[0,1,0]),cols.filter((_,i)=>i%2===0||i>60).map(a=>seq(9,j=>[a,j/8])),white)
 paintwork(m,side)
 // Chrome strip, sill and the ridge and trailing edge of the fins.
 const on=(s,y,d)=>[flank(s,y)[0]+d,y,s]
 const strip=[[97,122,2.6],[106,122.1,3.2],[140,122.3,3.5],[210,122.6,3.6],[286,123,3.6],[370,122,3.7],[440,119.3,3.8],[520,117,4.1],[600,114,4.8],[655,111.8,5.8],[690,111,6.6]]
 m.trim(strip.map(([s,y,h])=>[...on(s,y,-.7),h,4.8]),{bands:[[.05,gleam],[-.62,slate],[-1,seam]],bare:true})
 m.trim([[264,38,4.8],[330,38,5],[420,39,5],[486,40,5]].map(([s,y,h])=>[...on(s,y,2.6),h,3.2]),{bands:[[.12,gleam],[-.7,slate],[-1,seam]]})
 m.line(side,[...[...strip].reverse().map(([s,y,h])=>[s,y+h+.9]),[93.2,122],...strip.map(([s,y,h])=>[s,y-h-.9])],2.8,ink,{lift:.9})
 m.line(side,[[81.5,80],[95,80],[104,79.4],[110,77]],3.4)
 m.line(side,[[262,44.4],[330,44.8],[420,45.8],[488,46.8]],4,ink,{lift:1.5})
 const ridge=s=>{const c=crown(s);return [c[1]+c[4],c[0]-1.5,s]}
 m.trim([[534,1.4,2],[556,3,3.6],[590,4.4,5],[630,5,5.6],[670,5.3,6],[700,5.4,6.4],[712,5.2,6.4]].map(([s,h,w])=>[...ridge(s),h,w]),{bands:[[-.12,gleam],[-1,steel]]})
 // The trailing edge: white outside, a slate hollow and a pale inner rim.
 m.trim([184,176,166,155,143,131,120].map(y=>{
  const s=stern(y),a=flank(s,y)[0]+1,t=solve(t=>-inner(716,t)[1],-y,0,1),b=inner(716,t)[0]-1
  return [(a+b)/2,y,s+.5,(a-b)/2,5]
 }),{bands:[[.3,gleam],[.2,ink],[-.40,slate],[-1,gleam]],up:[1,0,0],cap:[.7,0]})
 // The wheel arches close into the dark.
 for(const [a,b] of [[108,262],[486,652]]){
  const e=seq(41,i=>{const s=lerp(a,b,i/40);return flank(s,foot(s))})
  for(const k of both)m.stitch(e.map(([x,y,s])=>[[x,y,s],[x-46,y+1,s]].map(p=>m.add(p,[0,0,0],ink,k))))
 }
}
function paintwork(m,on){
 const px=l=>l.map(sideways),P=(l,n)=>path(l,n).map(sideways),fill=(l,mat,lift,n,cell)=>m.art(on,P(l,n),mat,lift,{cell}),line=(l,w,mat,o)=>m.line(on,l.map(([s,y,c])=>[s,627-y,c]),w,mat,o)
 // Below the strip: sky at the back, then the bank of clouds along the door.
 fill([[437,510,1],[520,512],[600,517],[686,528,1],[683,546],[672,559],[656,567.5],[640,570],[628,570],[618,565],[604,553],[590,543],[574,535],[560,531],[546,529],[530,531],[516,537],[505,545],[497,556],[492,570],[489,585,1],[458,585,1]],sky,.1,2)
 const bank=[[252,572],[257,565.5],[265,562],[271,562],[277,565,1],[282,558],[288,554],[294,553],[304,556,1],[308,546],[316,537.5],[326,532],[338,530],[350,532.5],[360,539],[368,548,1],[374,543],[383,540],[393,543.5,1],[397,535],[405,525.5],[415,519],[427,517],[440,519],[450,525],[458,533.5,1],[466,528],[476,526],[486,529],[493,535],[499,543]]
 fill([...bank,[499,543,1],[493,556],[489,585,1],[262,586,1]],cream,.35)
 fill([[256,578],[265,576],[274,575.5],[285,579,1],[292,573.5],[301,572],[311,574],[321,578,1],[327,569],[336,563.5],[347,562],[356,564.5],[363,569.5,1],[372,564],[383,562],[395,564],[403,569.5,1],[411,562],[423,554.5],[438,552],[450,554],[457,558.5,1],[464,551],[476,546.5],[488,547.5],[497,551,1],[489,585,1],[262,586,1]],pale,.6)
 fill([[257,581],[285,580.5],[320,578],[360,576.5],[400,576.5],[418,573.5],[440,568],[470,565.5],[495,560,1],[489,585,1],[262,586,1]],low,.8)
 line(bank,4.6,azure,{lift:1.05})
 // Fin: sky, a drifting cloud and small stars.
 fill([[474,503.5],[488,498],[500,492.5],[520,486.5],[543,484],[567,485.5,1],[575,478],[590,467],[610,457.5],[632,452],[665,449.5],[712,447,1],[702,460],[694,476],[688,492],[685,508,1],[600,509],[540,506],[474,504.5,1]],sky,.1,4,6)
 line([[474,503.5],[488,498],[500,492.5],[520,486.5],[543,484],[567,485.5,1],[575,478],[590,467],[610,457.5],[632,452.5],[660,450.5]],3.6,azure,{lift:.55,taper:t=>.35+.65*min(1,4*t,3.2*(1-t))})
 const drift=[[569,501],[576,490.5],[586,485.5],[598,485,1],[602,477.5],[611,473.5],[620,473],[628,475.5,1],[635,465.5],[644,460.5],[653,459],[663,461.5],[670,468],[672,471.5,1],[679,474.5],[682.5,482],[680,490],[673,495.5],[660,497.5],[640,499],[612,498],[588,501,1],[569,501,1]]
 fill(drift,cream,.35,4,8)
 fill([[594,499.5],[606,495.5],[618,491],[640,491.5,1],[647,481],[657,476.5],[668,477.5],[677,482],[681,486.5,1],[679,491],[673,495],[660,497],[640,498.5],[612,497.5]],haze,.6,4,8)
 line(drift,3.4,azure,{lift:.85})
 for(const [x,y,a,b] of [[637,541,13.5,13.5],[606,532,9.5,6.5],[508,523.5,10,3.4],[682,461.5,4.4,4.4],[624,465,5.4,3.2],[596,474,3.4,3]])m.art(on,px(star(x,y,a,b)),cream,.5)
 // Wisps on the front fender.
 fill([[150,480.5],[160,478],[168,477.5],[176,479],[184,482.5],[192,478],[202,476],[211,477.5],[219,480.5],[226,478.5],[232,474.5],[241,471.5],[257,470,1],[242,474],[234,478.5],[229,484,1],[219,484.5],[211,481.5],[202,480.5],[193,483],[184,488,1],[174,483.5],[163,481.5],[150,480.5,1]],sky,.2,4,8)
 fill([[187,470],[194,468.5],[202,468],[211,470],[219,474],[231,474,1],[225,478.5],[212,475.5],[202,474],[194,476,1],[187,470,1]],sky,.2,4,8)
 line([[187,470],[194,468.5],[202,468],[211,470],[219,474.5],[230,474.5]],1.6,azure,{lift:.6});line([[176,481],[184,487],[193,482.5],[202,480.5],[211,481.5],[219,484],[228,483.5],[233,478.5],[241,474],[254,470.5]],1.6,azure,{lift:.6})
 fill([[194,500],[205,494.5],[224,492],[243,494.5],[260,500,1]],pale,.2)
 // Clouds on top of the front fenders, from the plan.
 const top=m.panel((x,s)=>{const t=solve(t=>-inner(s,t)[0],-x,0,1);return inner(s,t)},[108,180],[0,1,0]),over=([x,y])=>[96+(y-922)*.4,104+(x-848)*.8]
 const puffs=path([[848,935],[851,927.5],[856,923.5],[862,922.5,1],[865,928],[870,931],[877,931.5],[884,931,1],[887,937],[892,942],[900,945],[911,946,1],[916,942],[924,938.5],[934,937],[944,938.5],[953,943.5],[959,950,1],[972,951],[990,953],[1012,955,1],[985,958.5],[950,961],[910,961.5],[878,961],[867,957],[861.5,950],[861,946,1],[854,942],[848,935,1]])
 m.art(top,puffs.map(over),sky,.2,{cell:7});m.line(top,puffs.map(over),2.6,azure,{n:1,lift:.7})
 m.art(top,path([[912,955],[916,947.5],[924,942.5],[934,941],[944,942.5],[952,947],[957,954,1],[940,957.5],[924,957.5],[912,955,1]]).map(over),cream,.45,{cell:7});m.art(top,star(880,947.5,8,5.5).map(over),cream,.5)
 // Pale lips round the wheel arches, and the shut lines.
 const rim=(from,to,d)=>[...seq(33,i=>{const s=lerp(from,to,i/32);return [s,foot(s)-1]}),...seq(33,i=>{
  const s=lerp(to,from,i/32),g=(foot(s+1.5)-foot(s-1.5))/3,k=Math.hypot(1,g);return [s-g/k*d,foot(s)+d/k]
 })]
 m.art(on,rim(112,259,6.5),white,.9);m.art(on,rim(490,646,8.5),lip,1.1)
 line([[292,466],[288.5,474],[287,486],[286,500],[286,540],[287,585]],2.2,seam,{lift:1.4});line([[432,468],[438.5,476],[441.5,488],[442,505],[441.5,545],[440,566],[437.5,583]],2.2,seam,{lift:1.4})
}

// Roof, glass and their chrome.
const ridgeline=rail([284,211],[288,216.5],[295,223.5],[310,230],[340,236.5],[370,239.3],[400,240],[430,238.3],[460,234],[490,226],[510,216],[521,207],[526,201])
const eave=rail([284,68,207],[300,84,208.5],[318,84,209],[350,85.5,212.5],[400,86.5,213],[440,88,210],[470,91.5,202],[490,94,193.5],[506,95.5,185],[526,96,172])
const roofAt=(x,s)=>{const [w,b]=eave(s),k=min(1,abs(x)/w);return [x,b+(ridgeline(s)-b)*sqrt(1-k*k),s]}
const brow=x=>{const k=min(1,abs(x)/84);return 287+8*k*k+22*k**8},nape=x=>521-15*min(1,abs(x)/95.5)**2.5
function cabin(m){
 const dome=m.panel((x,s)=>roofAt(clamp(x,-eave(s)[0]*.998,eave(s)[0]*.998),s),[0,400],[0,1,0],once)
 // The painting stops at the chrome.
 const roof={...dome,at:(x,s,lift)=>dome.at(x,clamp(s,brow(x)+.5,nape(x)),lift)}
 m.skin(roof,seq(25,i=>seq(25,j=>{
  const u=i/24,w=sin((j/12-1)*PI/2);let s=400,x
  for(let n=0;n<5;n++){x=eave(s)[0]*w;s=lerp(brow(x),nape(x),u*u*(1.6-.6*u*u))}
  return [x,s]
 })),sky)
 heavens(m,roof)
 m.line(roof,seq(29,i=>{const x=83*sin((i/14-1)*PI/2);return [x,brow(x)+1.5]}),3.6,ink,{n:1,lift:1.3})
 m.line(roof,seq(29,i=>{const x=94*sin((i/14-1)*PI/2);return [x,nape(x)-1.5]}),3.6,ink,{n:1,lift:1.3})
 for(const k of both)m.line(roof,seq(25,i=>{const s=lerp(322,503,i/24);return [k*eave(s)[0]*.998,s]}),3.4,ink,{n:1,lift:1.3})
 // Chrome and glass hang from the edge of the roof.
 const edge=(f,y,s)=>x=>{const p=roofAt(x,f(x));return [x,p[1]+y,p[2]+s]}
 // Panes run from the middle of their lower edge to the pillar.
 const pane=(low,high,bulge)=>(v,u)=>{const p=blend(run(low,abs(v)),run(high,abs(v)),u);return [v<0?-p[0]:p[0],p[1]+bulge*.4*sin(PI*u),p[2]+bulge*sin(PI*u)]}
 const front=m.panel(pane([[0,170,250],[38,169,253],[72,166.5,266],[98,163,288],[107,164,315.5]],[...[0,30,55,74].map(edge(brow,-4,1)),[89.5,204,318.5]],-2),[0,.5],[0,1,-1],once,.01)
 const rear=m.panel(pane([[0,168.5,558],[38,168,556],[72,167,548],[96,166,535],[102,168,524]],[...[0,36,62,82].map(edge(nape,-4,-1)),[96,184,507.5]],2),[0,.5],[0,1,1],once,.01)
 for(const p of [front,rear])m.skin(p,seq(25,i=>seq(5,j=>[i/12-1,j/4])),glass)
 // Streaks of light lean the same way in each drawing.
 const streak=(p,a,b,c,d,mat=sheen)=>m.art(p,[[a,0],[b,0],[d,1],[c,1]],mat,.5,{cell:.34})
 streak(front,.56,.68,.50,.62);streak(front,-.56,-.44,-.50,-.36);streak(front,.84,.90,.80,.86);streak(rear,-.70,-.52,-.58,-.40);streak(rear,.46,.64,.36,.50)
 const window=m.panel((s,y)=>[107.5-(y-160)*.3-.0021*(y-160)**2,y,s],[400,180],[1,0,0])
 m.art(window,[[317,157],[317,209],[330,212],[350,213.5],[400,213.5],[440,210.5],[470,202.5],[490,194],[506,185],[524,168],[500,160],[440,154]],glass,0)
 m.line(window,[[320,159.5],[380,159.5],[436,158.5],[446,156]],3,ink,{lift:.6})
 for(const [s,y,z,w] of [[329.5,160,209,1.6],[347.5,160,211.5,1.6],[427,160,210,2]])m.trim([[y,s-1],[(y+z)/2,s],[z,s]].map(([y,s])=>[...window.f(s,y),w,1.6]),{bands:[[.1,gleam],[-1,bar]],up:[0,0,1],cap:[0,0],n:8,k:1,bare:true})
 // Chrome frames, the rail over the doors and the kick behind them.
 const about=(y,k)=>p=>[p[0]*k,p[1]-y,0],frame=[[-.35,gleam],[-1,steel]],flip=l=>[...l,...l.slice(1,-1).reverse().map(([x,...p])=>[-x,...p])]
 m.trim(flip([...[0,24,46,62,74,81].map(edge(brow,-1.2,-1)),[90,203.5,317.5],[99,186,320],[105.5,171.5,320],[104,165.5,310.5],[93,166.5,286],[72,169.5,264],[38,172,251],[0,173,248]].map(p=>[...p,3.4,3])),{bands:frame,loop:true,sides:once,up:about(190,.9)})
 m.trim(flip([...[0,24,46,64,78,88].map(edge(nape,-1.2,1)),[96,186,507.5],[100,177,515],[103,168.5,526],[96,167,536],[72,168,549],[38,169.2,557],[0,169.7,559]].map(p=>[...p,3,3])),{bands:frame,loop:true,sides:once,up:about(187,.9)})
 m.trim([...[319,330,350,375,400,425,450,470,490,505].map(s=>{const [w,y]=eave(s);return [w+1.4,y-1.6,s]}),[104,168,525]].map(p=>[...p,2.8,2.6]),{bands:[[-.3,gleam],[-1,steel]],cap:[0,0],up:[.3,1,.2]})
 m.trim([[113,154.5,445],[113,160,454],[112,164,468],[110,166.2,486],[107,167,506],[103,168,524]].map(p=>[...p,2.2,2.6]),{bands:bright,cap:[1,0]})
}
// The painted sky on the roof, traced from the plan.
function heavens(m,on){
 const to=([x,y])=>{const s=288+(x-1056)/(1318-1056)*233;return [(836-y)/104*eave(clamp(s,300,520))[0],s]}
 const fill=(l,mat,lift)=>m.art(on,path(l).map(to),mat,lift,{cell:7}),line=l=>m.line(on,l.map(([x,y,c])=>[...to([x,y]),c]),4,azure,{lift:.5})
 const trace=(edge,rest,shade)=>{fill([...edge,...rest],cream,0);fill(shade,haze,.25);line(edge)}
 trace([[1112,731],[1122,737],[1130,744],[1137,750,1],[1148,747.5],[1160,750],[1171,758],[1178,770,1],[1187,773],[1193,780],[1194,786.5,1],[1180,783.5],[1168,785.5],[1158,791],[1148,797.5],[1136,801],[1124,800],[1115,796,1],[1112,807],[1104,815.5],[1094,820],[1079,818,1],[1072,823],[1064,825.5],[1054,825]],[[1054,825,1],[1062,775],[1078,731,1]],
  [[1054,790],[1074,790,1],[1080,780],[1090,773],[1104,769.5],[1118,772],[1130,779,1],[1142,772.5],[1156,772],[1170,776],[1192,784,1],[1180,783.5],[1168,785.5],[1158,791],[1148,797.5],[1136,801],[1124,800],[1115,796,1],[1112,807],[1104,815.5],[1094,820],[1079,818,1],[1072,823],[1064,825.5],[1054,825,1]])
 trace([[1284,731,1],[1284,739.5],[1268,740],[1257,745],[1251,757.5,1],[1241,760],[1234,765],[1230.5,773.5,1],[1244,772.5],[1258,775],[1268,779.5],[1277,786],[1287,788],[1297,787,1],[1304,791],[1319,795]],[[1319,795,1],[1312,765],[1296,731,1]],
  [[1236,773,1],[1250,770],[1262,768],[1272,763],[1283,763],[1291,766],[1297,770.5,1],[1306,769],[1316,772,1],[1319,795,1],[1304,791],[1297,787,1],[1287,788],[1277,786],[1268,779.5],[1258,775],[1244,772.5]])
 trace([[1319,832],[1313,825],[1305,815.5],[1296,811],[1282,812.5,1],[1278,802],[1268,791],[1255,784],[1240,781.5],[1224,783.5],[1210,790.5],[1200,800.5],[1194,813,1],[1186,808.5],[1176,807.5],[1164,811.5],[1155,820],[1151,827.5,1],[1139,827],[1129,831.5],[1122,840],[1120,850],[1123,860],[1132,868],[1145,873],[1162,870.5,1],[1171,874.5],[1181,876],[1191,874],[1200,868,1],[1208,874],[1218,878],[1231,878.5],[1244,874.5],[1254,866],[1259,856.5,1],[1267,859.5],[1277,858.5],[1286,854],[1296,852.5],[1305,854.5],[1319,848]],[],
  [[1126,862],[1132,854],[1142,850],[1160,850,1],[1167,841],[1180,837],[1192,839],[1203,843.5,1],[1214,841,1],[1221,831],[1234,823],[1249,820.5],[1262,824.5],[1272,833.5,1],[1282,829.5],[1292,829.5],[1302,834,1],[1319,829,1],[1319,848,1],[1305,854.5],[1296,852.5],[1286,854],[1277,858.5],[1267,859.5],[1259,856.5,1],[1254,866],[1244,874.5],[1231,878.5],[1218,878],[1208,874],[1200,868,1],[1191,874],[1181,876],[1171,874.5],[1162,870.5,1],[1145,873],[1132,868]])
 trace([[1054,868.5],[1064,866.5],[1075,868],[1086,874],[1094,884,1],[1104,879.5],[1116,880],[1127,887],[1134,899,1],[1145,898.5],[1153,905],[1158,916,1],[1168,915],[1178,918.5],[1188,927],[1196,941]],[[1196,941,1],[1078,941,1],[1062,900]],
  [[1056,898],[1070,898],[1082,902],[1090,911.5,1],[1103,908],[1114,910],[1125,917.5,1],[1136,916],[1147,920],[1156,928,1],[1170,926],[1196,941,1],[1078,941,1],[1062,915]])
 trace([[1200,941],[1204,931],[1208,919],[1214,910],[1223,904.5],[1235.5,904.5,1],[1240,895],[1249,888],[1259,885],[1268.5,886.5,1],[1273,875],[1282,866.5],[1294,863.5],[1306,866.5],[1319,877]],[[1319,877,1],[1312,905],[1296,941,1]],
  [[1212,930],[1228,920.5],[1244,919,1],[1252,911],[1263,908],[1276,911.5,1],[1284,902],[1296,896.5],[1316,897,1],[1296,941,1],[1212,941,1]])
 for(const [x,y,a,b] of [[1089,843,15,13.5],[1209,753,16.5,9.5],[1186,896,14.5,11.5]])m.art(on,star(x,y,a,b).map(to),cream,.2)
}

// Bonnet, its creases and the cloud on a stalk.
function front(m,n){
 const on=m.panel(hood,[.2,0],[0,1,0],once,.004),deg=.4
 const top={...on,at:(u,x,lift)=>{const e=.004,a=diff(hood(u+e,x),hood(u-e,x)),b=diff(hood(u,x+deg),hood(u,x-deg)),q=unit(cross(a,b)),k=q[1]-q[2]<0?-1:1;return [along(hood(u,x),q.map(v=>v*k),lift||0),q.map(v=>v*k)]}}
 const rows=seq(27,i=>seq(17,j=>[i/26,(j/8-1)*bonnet(i/26)[4]]))
 m.skin(top,rows.slice(0,16),white);m.skin(top,rows.slice(15),mist)
 for(const k of [1,-1]){
  m.line(top,[[.03,101],[.2,97.5],[.4,95],[.56,92],[.68,88],[.78,85],[.86,84]].map(([u,x])=>[u,x*k]),3,seam,{lift:1,taper:t=>min(1,3.4*(1-t))})
  m.line(top,[[.24,38],[.36,37],[.48,35],[.6,33]].map(([u,x])=>[u,x*k]),1.8,steel,{taper:t=>sin(PI*t)**.6})
 }
 m.line(top,seq(25,i=>[.028,lerp(-97,97,i/24)]),2.6,ink,{n:1,lift:1})
 const nose=n.panel((x,y)=>[x,y,noseAt(0,129)[2]+(y-129)*.42-1+x*x*.0013],[0,130],[0,.3,-1],once)
 // Winged badge: two swept blades behind a cloud.
 emblem(n,nose,[0,128],.9,[1.05,.95])
 // The mascot: one puffy skin round seven overlapping balls.
 const lobes=[[0,189,147,12.8],...seq(6,i=>[15.6*cos(tau*i/6),184.5,147+15.6*sin(tau*i/6),9.8])],heart=[0,184.5,147]
 const puff=(a,b)=>{
  const d=[sin(a)*cos(b),cos(a),sin(a)*sin(b)]
  const r=lobes.reduce((t,[x,y,s,r])=>{const c=diff([x,y,s],heart),k=c[0]*d[0]+c[1]*d[1]+c[2]*d[2],q=r*r-(c[0]**2+c[1]**2+c[2]**2)+k*k;return t+(q>0?max(0,k+sqrt(q))**12:0)},0)**(1/12)
  return along(heart,d,r)
 }
 const ball=m.panel(puff,[PI/2,0],[1,0,0],once,.03)
 // Normals lean outwards, or the creases between the balls would draw ink.
 const cloud={...ball,at:(a,b,lift)=>{const [p,n]=ball.at(a,b,lift);return [p,unit(along(n,unit(diff(p,heart)),1.3))]}}
 // Its shade hangs in a scallop under each ball.
 const wave=(k,q)=>b=>k-q*abs(cos(3*b)),zones=[[()=>.02,cream],[wave(1.86,.22),haze],[wave(2.22,.2),pale],[()=>3.1]]
 for(let j=1;j<zones.length;j++)m.skin(cloud,seq(j>1?5:12,i=>seq(49,q=>{const b=tau*q/48;return [lerp(zones[j-1][0](b),zones[j][0](b),i/(j>1?4:11)),b]})),zones[j-1][1],0)
 m.trim([[0,180,150,6.6,5],[0,172.5,148,5.6,4.2],[0,164,142,8.2,5]],{bands:[[.8,gleam],[0,steel],[-1,slate]],up:[0,0,-1],cap:[0,0],sides:once})
 m.art(top,path([[.574,0],[.545,4.6],[.48,9.4],[.42,8.8],[.378,5],[.368,0],[.378,-5],[.42,-8.8],[.48,-9.4],[.545,-4.6],[.574,0]]).slice(1),ink,.5,{cell:.05,step:4})
 m.trim([[0,160.6,121,1.6,2],[0,163,129,2.6,4.6],[0,165.8,140,3.2,6.6],[0,168,151,3,5.8],[0,169,159,2,3]],{bands:[[.35,gleam],[-.2,steel],[-1,slate]],sides:once})
}
// The badge is traced from the front. K scales it, WIDE and TALL its wings alone.
function emblem(m,on,[x,y],k,[wide,tall]){
 const to=([a,b])=>[x+(210.5-a)/1.09*k,y+(820-b)/1.09*k]
 for(const s of [1,-1]){
  const go=l=>path(l).map(to).map(([a,b])=>[x+(a-x)*wide*s,y+(b-y)*tall])
  m.badge(on,go([[200,813.5,1],[165,813.5],[157.5,815.5,1],[161,820],[172,826.5],[186,831.5],[204,833,1]]),gleam,2.4,ink,4)
  m.art(on,go([[200,820.5,1],[180,820],[163,818.5,1],[172,826],[186,831],[204,832.5,1]]),slate,2.7);m.art(on,go([[200,824.5,1],[184,823.5],[176,822],[187,827],[204,829,1]]),frost,3)
 }
 const edge=[[199,812.5,1],[202,807.5],[210.5,804.5],[219,807.5],[222.5,812.5,1],[229,812.5],[234.5,817],[235.5,823],[231.5,828.5],[223.5,830.5,1],[217.5,833.5],[210.5,835],[203.5,833.5],[197.5,830.5,1],[190,828.5],[185.5,823],[186.5,817],[192,812.5],[199,812.5,1]]
 m.badge(on,path(edge,3).slice(0,-1).map(to),cream,5,navy,4.4,3.4)
 m.art(on,path([[186.5,825],[193,825.5],[199,827,1],[204,823.5],[211,821],[217,822],[223,825,1],[230,822],[235,821,1],[235,823.5],[231.5,828],[223.5,830,1],[217.5,833],[210.5,834.5],[203.5,833],[197.5,830,1],[190,828]],3).map(to),haze,5.3,{cell:8})
 m.art(on,path([[188,827.5],[199,829,1],[205,829.5],[211,830],[217,829],[223,827.5,1],[232,826.5,1],[231,828],[223.5,830,1],[217.5,833],[210.5,834.5],[203.5,833],[197.5,830,1],[190,828]],3).map(to),pale,5.6,{cell:8})
}

function face(m){
 // Headlamps. The rim is round from the front and leans back below.
 const lamp=(r,a,d)=>{const x=126-r*cos(a),y=125+r*sin(a);return [x,y,70-.5*(y-126)-d]}
 const up=a=>sin(a),shine=a=>up(a)>.5?frost:up(a)>-.25?gleam:up(a)>-.8?steel:slate
 m.turn(lamp,[[-9,24],[-5,25.6],[-1.6,26.6],[3,27],[5.6,25.7],[6.4,23.8],[5.8,21.9],[3.4,20.6],[1.8,19],[1.6,17]],[mist,ink,a=>up(a)>-.3?gleam:steel,shine,shine,shine,ink,ink,ink],{n:36})
 // A black ring, further forward where it stands against the bonnet.
 m.turn((r,a,d)=>lamp(r,a,d+3*cos(a)),[[3.2,30.6],[3.3,26]],[ink],{n:36})
 const lens=m.panel((x,y)=>[126-x,125+y,69.2-.5*(y-1)-7*(1-(x*x+y*y)/361)],[0,0],[0,0,-1])
 const disc=(r,x=0,y=0,n=24)=>seq(n,i=>[x+r*cos(tau*i/n),y+r*sin(tau*i/n)])
 const wedge=(r,q,a,b,n=9)=>[...seq(n,i=>[r*cos(lerp(a,b,i/(n-1))),r*sin(lerp(a,b,i/(n-1)))]),...seq(n,i=>[q*cos(lerp(b,a,i/(n-1))),q*sin(lerp(b,a,i/(n-1)))])]
 m.art(lens,disc(19),gold,0);m.art(lens,wedge(18.8,9.5,.25,PI-.25),amber,.2);m.art(lens,wedge(17.6,6,.9,1.35,4),gold,.35);m.art(lens,wedge(17.6,6,1.9,2.5,5),gold,.35)
 m.art(lens,wedge(17.4,4,PI+.12,tau-.12),glow,.3);m.art(lens,wedge(14.5,12.5,PI+.4,tau-.5),gold,.45);m.art(lens,disc(6.4,0,.4,16),gleam,.6)
 // White panel from the lamp down to the bumper.
 const cheek=m.panel((x,y)=>[x,y,63+20*clamp((x-84)/66,0,1)**1.7+max(0,y-96)*.12+8*clamp((y-84)/14,0,1)*clamp((146-x)/16,0,1)*clamp((x-92)/14,0,1)],[120,90],[0,0,-1])
 m.art(cheek,[[82,104],[100,99],[114,93],[125,84],[131,72],[131,56],[151,56],[152.6,82],[152.6,100],[147,110],[137,103],[126,100],[114,103],[106,110],[102,120],[96,120]],mist,0)
 m.line(cheek,[[120,79.4],[134,80],[153.5,80]],3.4)
 // Chrome arch round the grille, and the grille in its shadow.
 const bow=x=>54+26*(abs(x)/135)**2.6
 m.trim([[137,71,77,5],[131.5,82,70.5,5.4],[121,90,64.5,5.6],[104,95.5,60,5.7],[78,98.5,55,5.7],[40,100,52.5,5.8],[0,100.5,52,5.8]].map(([x,y,s,h])=>[x,y,s,h,5]).concat([[-40,100,52.5,5.8,5],[-78,98.5,55,5.7,5],[-104,95.5,60,5.7,5],[-121,90,64.5,5.6,5],[-131.5,82,70.5,5.4,5],[-137,71,77,5,5]]),{bands:[[.45,frost],[-.4,gleam],[-1,steel]],sides:once,up:p=>[p[0]*.35,p[1]-52,-12],cap:[0,0]})
 const pit=m.panel((x,y)=>[x,y,bow(x)+8],[0,70],[0,0,-1],once)
 m.skin(pit,seq(15,i=>seq(3,j=>[lerp(-130,130,i/14),lerp(99,36,j/2)])),ink)
 for(const y of [85.5,75,65.5,59])m.trim(seq(9,i=>{const x=lerp(-112,112,i/8);return [x,y-1.2*(x/112)**2,bow(x)+3,1.05,1.2]}),{bands:[[-.2,bar],[-1,rung]],sides:once,n:6,k:1,cap:[0,0]})
 for(const x of [11,36.5,74])m.trim([[x,93],[x,56]].map(([x,y])=>[x,y,bow(x)+5,1.3,1.2]),{bands:[[-1,rung],[-1,rung]],up:[1,0,0],n:6,k:0,cap:[0,0]})
 // Parking lamps.
 const spot=(r,a,d)=>[101-r*cos(a),78.5+r*sin(a),bow(101)-4-d]
 m.turn(spot,[[-6,11],[2,11],[3,10],[3,8.6],[1.4,8.4]],[ink,gleam,gleam,ink],{n:22})
 const bulb=m.panel((x,y)=>[101-x,78.5+y,bow(101)-6-2*(1-(x*x+y*y)/72)],[0,0],[0,0,-1])
 m.art(bulb,disc(8.5,0,0,18),amber,0);m.art(bulb,disc(6,0,.6,14),gold,.2);m.art(bulb,[[-5,1],[0,-3.6],[5,1],[2.4,4.6],[-2.4,4.6]],glow,.4)
 // Bumper: a deep pan, a wing at each end and two bullets.
 const ring=[[0,50],[60,51],[104,54],[130,61],[144,72],[149,87],[149.5,102],[147,113],[140,120]]
 const pan=m.panel((q,y)=>{const [x,s]=run(ring,abs(q)),k=(54-y)/27,d=max(0,k-.2)**2,t=clamp(abs(q)*2-.5,0,1);return [(q<0?-1:1)*(x-20*d*t),y,s-3*sin(PI*min(1,k*1.2))+6*d]},[.1,40],[0,0,-1],once,.01)
 const cuts=[[56,frost],[50.5,gleam],[38.5,steel],[35,slate],[29.5,warm],[26.5,warm]]
 for(let j=1;j<cuts.length;j++)m.skin(pan,seq(29,i=>[cuts[j-1][0],(cuts[j-1][0]+cuts[j][0])/2,cuts[j][0]].map(y=>[i/14-1,y])),cuts[j-1][1])
 m.skin(pan,seq(15,i=>[26.5,24.5].map(y=>[i/7-1,y])),ink)
 m.trim([[118,66.5,53],[127,67,53],[138,67.4,57],[146,67.6,66],[149.5,67.6,80],[150,67.4,104]].map(p=>[...p,10.6,8.6]),{cap:[.8,1]})
 for(const k of both){
  const g=(r,a,y)=>[k*74+r*.92*cos(a),y,45+r*.9*sin(a)]
  m.turn(g,[[77,.1],[75.5,5],[72,8.4],[67,10.2],[61,10.2],[56,8.8],[52,7.6],[47,8],[38,8],[30,6.8],[25,4.6],[22,.1]],[frost,frost,frost,a=>cos(a)>.4?steel:gleam,a=>cos(a)>.3?slate:cos(a)<-.8?steel:gleam,slate,...seq(5,()=>a=>cos(a)>.3?slate:cos(a)<-.7?steel:gleam)],{n:20,sides:once})
 }
}

function tail(m){
 // Deck, tail panel and the clouds along its foot.
 const flat={sides:once,f:deck,at:(u,x,lift=0)=>{const q=unit(cross(diff(deck(u,x+.4),deck(u,x-.4)),diff(deck(u+.004,x),deck(u-.004,x)))),k=q[1]+q[2]<0?-1:1;return [along(deck(u,x),q.map(v=>v*k),lift),q.map(v=>v*k)]}}
 const rows=seq(31,i=>seq(17,j=>[i/30,(j/8-1)*lid(i/30)[4]]))
 m.skin(flat,rows.slice(0,14),white);m.skin(flat,rows.slice(13),mist)
 const on=m.panel(tailAt,[0,110],[0,.2,1],once),P=(l,n)=>path(l,n).map(behind)
 const bank=[[462,843],[470,836.5],[479,832.5],[488,831.5],[498,834],[507,841],[513,851,1],[520,848.5],[530,850],[540,856.5],[548,868,1],[556,866],[564,867.5],[573.5,872,1],[581,867],[591,863.5],[600,862.5],[607.5,865,1],[612,857],[620,851.5],[630,849.5],[638.5,851,1],[644,842.5],[653,836],[664,833.5],[675,835],[684,840],[692,848]]
 m.art(on,P([...bank,[693,884,1],[461,884,1]]),cream,.5,{cell:10})
 m.art(on,P([[461,866],[466,860],[475,855.5],[486,855.5],[495,861],[501,867.5,1],[511,866.5],[523,868.5],[533,874],[540,884,1],[461,884,1]]),haze,.8);m.art(on,P([[612,884],[622,874],[636,868.5],[648,868,1],[655,861],[666,856],[678,857],[693,862,1],[693,884,1]]),haze,.8)
 m.art(on,P([[461,863],[470,867.5],[481,872.5],[492,872],[502,867.5],[514,867.5],[526,871.5],[535,878],[542,884,1],[461,884,1]]),low,1.1);m.art(on,P([[611,884],[620,877],[632,871.5],[646,868.5],[660,872.5],[671,869.5],[682,863.5],[693,861,1],[693,884,1]]),low,1.1)
 m.art(on,P([[534,880],[547,874.5],[560,880],[572,884,1],[530,884,1]]),pale,1);m.art(on,P([[580,884,1],[592,878],[604,874.5],[618,880],[622,884,1]]),pale,1)
 m.line(on,bank.map(p=>[...behind(p),p[2]]),4,azure,{lift:1.5})
 emblem(m,m.panel((x,y)=>[x,y,tailAt(0,130)[2]-(y-130)*.36+.8-x*x*.0013],[0,130],[0,.2,1],once),[0,130.5],.82,[.93,.74])
 // Shut line of the lid, and the blue edge where the fins meet it.
 for(const k of [1,-1]){
  m.line(flat,[[.07,79],[.12,84.5],[.3,87],[.48,88],[.6,89],[.7,90],[.79,91]].map(([u,x])=>[u,x*k]),2,seam,{taper:t=>min(1,4*t)})
  m.line(flat,[[.1,92.5],[.2,92.5],[.36,92.5],[.5,92.5],[.62,92.5],[.72,93],[.80,94.5],[.88,97]].map(([u,x])=>[u,x*k]),3.6,azure,{lift:1.4,taper:t=>.3+.7*min(1,2.6*t)})
 }
 m.line(flat,seq(25,i=>[.062,lerp(-93,93,i/24)]),2.4,ink,{n:1,lift:1})
 // Sky and stars inside the fins.
 const fin=m.panel(inner,[650,.5],[-1,.4,0],both,.02)
 const near={...fin,at:(a,t,lift=0)=>{const q=unit(cross(diff(inner(a+.6,t),inner(a-.6,t)),diff(inner(a,min(1,t+.02)),inner(a,max(0,t-.02))))),k=q[1]-q[0]<0?-1:1;return [along(inner(a,t),q.map(v=>v*k),lift),q.map(v=>v*k)]}}
 const swoop=[[714,.12],[690,.13],[664,.16],[642,.24],[626,.40],[617,.60,1],[604,.62],[588,.70],[570,.84],[556,1]]
 m.art(near,path([...swoop,[556,1,1],[715,1,1]]),sky,.5,{cell:6,step:.1});m.line(near,swoop,3,azure,{lift:1,taper:t=>.4+.6*min(1,4*t,4*(1-t))})
 for(const [a,t,r,q] of [[690,.46,8,.13],[668,.50,8,.13],[688,.70,3.4,.06]])m.art(near,star(a,t,r,q),cream,.9,{cell:6,step:.1})
 // Tail lamps in turned chrome, on short chrome pillars.
 const lamp=(r,a,d)=>[121.5+r*.95*cos(a),111+r*.74*sin(a),690+d]
 const up=a=>sin(a),bright=a=>up(a)>.72?frost:up(a)>-.1||cos(a)<-.4&&up(a)>-.6?gleam:up(a)>-.62?steel:slate
 m.turn(lamp,[[-34,14],[-14,18.5],[2,20.6],[6,20.4],[8,19],[8.4,16.4],[7,15.6],[6.6,14.6]],[bright,bright,bright,bright,bright,ink,ink],{n:32})
 const dome=m.panel((x,y)=>[121.5+x*.95,111+y*.74,697+6*sqrt(max(.02,1-(x*x+y*y)/230))],[0,0],[0,0,1])
 const disc=(r,x=0,y=0,k=1,n=26)=>seq(n,i=>[x+r*cos(tau*i/n),y+r*k*sin(tau*i/n)])
 m.art(dome,disc(15),red,0,{cell:5});m.art(dome,[...seq(13,i=>[14.9*cos(PI+PI*i/12),-.5+14.4*sin(PI+PI*i/12)]),[6,1.4],[0,-1.4],[-6,1.4]],crimson,.3,{cell:5});m.art(dome,disc(4.6,-3.6,6.6,.62,14),gleam,.5,{cell:5})
 for(const [x,w,mat] of [[121,14,slate],[121,9,steel],[121.5,5.5,gleam]])m.trim([[x,95,682],[x,78,684]].map(p=>[...p,w,9+(14-w)*.14]),{bands:[[0,mat],[-1,mat]],up:[1,0,0],cap:[0,0],k:0,n:12,bare:mat!==slate})
 // Bumper: two bars that wrap round the corners, guards, plate and pipes.
 const wrap=(y,rise,h,fat,w,out=0)=>{const half=[[0,703],[56,703],[92,701.5],[112,699],[130,693],[142,683],[147,670],[147.5,657]].map(([x,s],i)=>[x-out,y+(i>2?rise:0),s-out,i>3?fat:i>2?(h+fat)/2:h,w]);return [...half.slice(1).reverse().map(([x,...p])=>[-x,...p]),...half]}
 m.trim(wrap(51.6,0,7.4,7.4,7,2.5),{bands:[[.5,slate],[.12,steel],[-.5,gleam],[-1,steel]],sides:once})
 m.trim(wrap(72,2,9.6,11.4,8.4),{bands:[[.5,frost],[-.28,gleam],[-.86,slate],[-1,steel]],sides:once,k:4})
 for(const k of both)m.trim([[k*68,90,706],[k*68,84,711],[k*68,70,714],[k*68,54,712.5],[k*68,45,708]].map((p,i)=>[...p,[6.2,7.4,8,7.6,6.2][i],[5,6,6.4,6,5][i]]),{bands:[[.62,steel],[-.3,gleam],[-.7,steel],[-1,slate]],up:[k,0,0],sides:once})
 const sheet=m.panel((x,y)=>[x,y,713],[0,45],[0,0,1],once),box=(x,a,b,r=3)=>[[x,a+r],[x,b-r],[x-r,b],[r-x,b],[-x,b-r],[-x,a+r],[r-x,a],[x-r,a]]
 m.badge(sheet,box(28,35.5,66),gleam,3);m.art(sheet,box(25,38.5,63.5,2),plate,3.3);m.art(sheet,box(25,58.5,63.5,2),steel,3.6)
 const pipe=(r,a,d)=>[91+r*cos(a),32+r*sin(a),d]
 m.turn(pipe,[[672,8],[705,8],[706.5,7],[706,5.4],[692,5],[692,.1]],[steel,gleam,gleam,ink,ink],{n:18})
}

// Door handles and mirrors.
function fittings(m){
 const out=(s,y,d)=>[flank(s,y)[0]+d,y,s]
 m.line(m.panel(flank,[300,100],[1,0,0]),[[402,142.8],[410,143],[423,143],[431.5,142.6]],8.4,ink,{lift:.6,taper:t=>(1-abs(2*t-1)**5)**.5})
 m.trim([[406.5,142.8,1.5],[411,143,2.3],[422,143,2.3],[427,142.6,1.5]].map(([s,y,h])=>[...out(s,y,-.4),h,3.2]),{bands:bright,bare:true})
 m.trim([[115,158,322,2,4],[117,163,327,3,3.4],[120,169,332,2.8,2.6]],{bands:bright})
 m.trim([[122.5,173.5,335.8,9.6],[122.5,173.5,336.2,9.6]],{bands:[[.55,frost],[-.15,gleam],[-.55,steel],[-1,slate]],k:0,n:22})
}

// Black floor and wheel wells.
function floor(m){
 const none=[0,0,0],box=(x,lo,hi,a,b)=>{
  const c=[[x,lo],[x,hi],[-x,hi],[-x,lo],[x,lo]],v=[a,b].map(s=>c.map(([p,y])=>m.add([p,y,s],none,ink)));m.stitch(v)
  for(const r of v)m.indices.push(r[0],r[1],r[2],r[0],r[2],r[3])
 }
 box(86,26,110,92,604);box(86,44,110,604,672);box(132,28,60,262,488);box(120,40,70,652,672);box(96,24,60,64,112);box(96,100,140,128,540)
 for(const s of axles)for(const k of both){
  const v=seq(24,i=>m.add([88,max(24,hub+58*cos(tau*i/24)),s+58*sin(tau*i/24)],none,ink,k));for(let i=2;i<24;i++)m.indices.push(v[0],v[i-1],v[i])
 }
}

function wheel(side,s,inset,detail){
 const m=new Cruiser(),n=detail?48:22,sides=[side],P=(r,a,x)=>[x-inset,hub+r*sin(a),s-r*cos(a)]
 const shine=a=>{const k=sin(a);return k>.35?steel:k>-.2?gleam:k>-.75?frost:gleam}
 m.turn(P,[[90,.1],[90,47],[93,52],[99,54],[132,54],[139,52],[142,47.5],[142.4,46.4],[142.6,33.4],[142.2,32.6],[143.6,31],[144.4,29],[143.6,26],[143.4,25.4],[143.3,24.6]],
  [groove,groove,rubber,rubber,rubber,rubber,rubber,wall,ink,ink,shine,shine,ink,ink],{n,sides,bare:j=>j>7})
 if(detail)for(const x of [104,113,121,129])m.turn(P,[[x-1,54.25],[x+1,54.25]],[groove],{n,sides})
 // The cap is a shallow dome in two blues, with a cloud.
 const dome=m.panel((q,y)=>[143.1-inset+4*(1-(q*q+y*y)/640),hub+y,s-q],[0,0],[1,0,0],sides,.3)
 const disc=(r,x=0,y=0,k=n)=>seq(k,i=>[x+r*cos(tau*i/k),y+r*sin(tau*i/k)]),cell=detail?9:30
 m.art(dome,disc(25.2),capRim,0,{cell});m.art(dome,disc(23),cap,.25,{cell})
 m.art(dome,[...seq(n/2+1,i=>[22.9*cos(PI+PI*i/(n/2)),22.9*sin(PI+PI*i/(n/2))]),[12,-5],[0,-8],[-12,-5]],capLow,.45,{cell})
 const cloud=[[-9,6,1],[-6.5,11],[0,13.5],[6.5,11],[9,6,1],[14.5,5.5],[19,1],[17.5,-4.5],[11.5,-7,1],[6,-10],[0,-11],[-6,-10],[-11.5,-7,1],[-17.5,-4.5],[-19,1],[-14.5,5.5],[-9,6,1]]
 const rim=path(cloud,detail?4:2).slice(0,-1)
 m.art(dome,rim.map(([x,y])=>[x*1.13,(y-1)*1.15+1]),capRim,.7,{cell});m.art(dome,rim,cream,1,{cell})
 if(detail){m.art(dome,path([[-17,-3],[-11,-4.5],[-5,-6],[0,-7],[5,-6],[11,-4.5],[17,-3,1],[15.5,-5.5],[11.5,-7,1],[6,-10],[0,-11],[-6,-10],[-11.5,-7,1],[-15.5,-5.5]],3),haze,1.25,{cell});m.art(dome,[...seq(9,i=>[20.4*cos(.5+i*.13),20.4*sin(.5+i*.13)]),...seq(7,i=>{const a=1.41-i*.13;return [(20.4-3.4*sin((i+1)/8*PI))*cos(a),(20.4-3.4*sin((i+1)/8*PI))*sin(a)]})],frost,.7)}
 return m.finish()
}

function createCloud(){
 const shell=new Cruiser(),nose=new Cruiser(),rump=new Cruiser(),mascot=new Cruiser(),under=new Cruiser(),wheels=[]
 body(shell);cabin(shell);fittings(shell);front(shell,mascot);face(nose);tail(rump);floor(under)
 for(const s of axles)for(const side of both){
  // The rear wheels sit deeper, behind the lip of the arch.
  const inset=s===axles[0]?0:6,[x,y,z]=place([side*(track-inset),hub,s])
  wheels.push({x,y,z,front:!inset,mesh:wheel(side,s,inset,true),low:wheel(side,s,inset,false)})
 }
 return {name:'cloud car',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:mascot.finish(),belly:under.finish(),wheels,paints,ink:[.024,.004],pipes:[[.593,.228,-2.05]],height:1.64,half:[1.06,2.25],ultimate:'ghost',streaks:['#ffffff','#8fd3ff']}
}

return {createCloud,Cruiser,rail,path}
})();
