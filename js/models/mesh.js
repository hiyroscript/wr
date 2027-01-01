'use strict'
modules.mesh=(()=>{
// Indexed patch builder. Design units follow the reference elevations:
// X across the car, Y height off the ground, S station from nose to tail.
// All finished parts use the race's metric X,Y,Z frame with +Z forward.
const {sin,cos,abs,max,min,sqrt,PI}=Math, tau=PI*2
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i))
const lerp=(a,b,f)=>a+(b-a)*f
const blend=(a,b,f)=>a.map((x,i)=>lerp(x,b[i],f))
function curve(x,...data){
 for(let i=2;i<data.length;i+=2)
  if(x<=data[i])return lerp(data[i-1],data[i+1],max(0,(x-data[i-2])/(data[i]-data[i-2])))
 return data.at(-1)
}
const plus=(a,b)=>a.map((x,i)=>x+b[i]), diff=(a,b)=>a.map((x,i)=>x-b[i])
const scale=(v,k)=>v.map(x=>x*k)
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const unit=v=>scale(v,1/(Math.hypot(...v)||1))
function metric([x,y,s]){
 // Keep the wheels rigid and the tips round. Only the lower valance rises.
 const rear=max(0,min(1,(s-678)/18))
 const length=s+3*min(1,max(0,(s-437)/90))*min(1,max(0,(710-s)/33))
 return [x*.00652,(y+rear*max(0,min(1,(75-y)/23))*5)*.00617,(385-length)*.00638]
}
// Hermite curve through unevenly spaced points of any dimension.
function spline(p,n){
 const d=p.slice(1).map((q,i)=>Math.hypot(...diff(q,p[i]))||1e-6)
 const v=d.map((k,i)=>diff(p[i+1],p[i]).map(x=>x/k))
 const m=p.map((_,i)=>i===0?v[0]:i===p.length-1?v[i-1]:v[i-1].map((x,j)=>(x*d[i]+v[i][j]*d[i-1])/(d[i]+d[i-1])))
 const out=[]
 for(let i=0;i<d.length;i++)for(let j=0;j<n;j++){
  const t=j/n,u=t*t,w=u*t
  out.push(p[i].map((x,k)=>x*(2*w-3*u+1)+p[i+1][k]*(3*u-2*w)+d[i]*(m[i][k]*(w-2*u+t)+m[i+1][k]*(w-u))))
 }
 out.push(p.at(-1));return out
}
// Store each seam once inside its smoothing group. A new patch makes a
// hard edge. Coincident vertices at a material transition share normals.
class Mesh{
 constructor(place=metric){this.place=place;this.points=[];this.indices=[]}
 patch(rows,material,loop=false){
  const h=rows.length,w=rows[0].length
  const cache=new Map()
  const get=(j,i,m)=>{
   i%=w
   const key=(j*w+i)*128+m
   if(cache.has(key))return cache.get(key)
   const p=rows[j][i],left=rows[j][loop?(i+w-1)%w:max(0,i-1)],right=rows[j][loop?(i+1)%w:min(w-1,i+1)]
   const a=diff(right,left)
   let b=diff(rows[min(h-1,j+1)][i],rows[max(0,j-1)][i])
   let n=cross(a,b)
   if(Math.hypot(...n)<1e-6){
    const k=i?i-1:i+1
    b=diff(rows[min(h-1,j+1)][k],rows[max(0,j-1)][k])
    n=cross(diff(rows[j?j-1:1][min(w-1,i+1)],rows[j?j-1:1][max(0,i-1)]),b)
   }
   const [x,y,z]=unit(n),idx=this.points.length/7
   this.points.push(...this.place(p),x,y,-z,m)
   cache.set(key,idx)
   return idx
  }
  for(let j=0;j<h-1;j++)for(let i=0;i<w-(loop?0:1);i++){
   const m=typeof material==='function'?material(j,i):material
   if(m===undefined)continue
   const a=get(j,i,m),b=get(j,i+1,m),c=get(j+1,i+1,m),d=get(j+1,i,m)
   this.indices.push(a,b,c,a,c,d)
  }
 }
 // Prism between two convex loops, with optional beveled edges.
 solid(a,b,m,side=m,bevel=0){
  const center=v=>scale(v.reduce(plus),1/v.length)
  let start=a,end=b
  if(bevel){
   const c=center(a),d=center(b)
   start=a.map(p=>blend(p,c,bevel));end=b.map(p=>blend(p,d,bevel))
   const aa=a.map((p,i)=>blend(p,b[i],bevel)),bb=a.map((p,i)=>blend(p,b[i],1-bevel))
   this.patch([start,aa],m,true);this.patch([bb,end],m,true)
   a=aa;b=bb
  }
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length
   this.patch([[a[i],a[j]],[b[i],b[j]]],side)
  }
  this.cap(start,m);this.cap(end,m)
 }
 cap(ring,m){
  const v=this.points.length/7
  const [x,y,z]=unit(cross(diff(ring[1],ring[0]),diff(ring.at(-1),ring[0])))
  for(const p of ring)this.points.push(...this.place(p),x,y,-z,m)
  for(let i=2;i<ring.length;i++)this.indices.push(v,v+i-1,v+i)
 }
 pipe(path,r,m,n=6){
  let u
  const rings=path.map((p,i)=>{
   const a=unit(diff(path[min(path.length-1,i+1)],path[max(0,i-1)]))
   const b=unit(cross(a,u||(abs(a[1])>.85?[0,0,1]:[0,1,0])))
   u=unit(cross(b,a))
   return seq(n,j=>plus(p,plus(scale(u,r*cos(tau*j/n)),scale(b,r*sin(tau*j/n)))))
  })
  this.patch(rings,m,true);this.cap(rings[0],m);this.cap(rings.at(-1),m)
 }
 finish(){
  const data=new Float32Array(this.points),indices=new Uint16Array(this.indices)
  return {data,indices}
 }
}

return {Mesh,seq,curve,spline,plus,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI,metric}
})();
