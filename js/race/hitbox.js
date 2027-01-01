'use strict'
modules.hitbox=(()=>{
const {abs,min,max,floor,ceil,hypot}=Math
// Each car collides with its own outline seen from above, measured from the
// finished mesh so the two always agree. The outline is cut across into a few
// convex pieces that follow it to within SLACK metres, which leaves the space
// beside a snout and between the wheels open.
const spacing=.01,slack=.05
// Half the width of the car, tyres and mirrors included, along its length.
// Both sides take the wider of the two so that no car favours one side.
function profile(meshes){
 let back=Infinity,front=-Infinity
 for(const {data,indices} of meshes)for(const i of indices){
  const z=data[i*7+2]
  back=min(back,z);front=max(front,z)
 }
 // Sample just inside the flat ends.
 back+=.001;front-=.001
 const n=ceil((front-back)/spacing),gap=(front-back)/n,widths=new Float64Array(n+1)
 for(const {data,indices} of meshes)for(let i=0;i<indices.length;i++){
  const p=indices[i]*7,q=indices[i%3===2?i-2:i+1]*7
  const x=data[p],z=data[p+2],dx=data[q]-x,dz=data[q+2]-z
  if(!dz)continue
  const a=(z-back)/gap,b=(z+dz-back)/gap
  for(let j=max(0,ceil(min(a,b))),end=min(n,floor(max(a,b)));j<=end;j++)
   // Never beyond the ends of the edge, however little of it there is along the car.
   widths[j]=max(widths[j],abs(x+dx*max(0,min(1,(back+j*gap-z)/dz))))
 }
 return Array.from(widths,(x,j)=>[x,back+j*gap])
}
const turn=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(p[0]-a[0])*(b[1]-a[1])
const off=(a,b,p)=>abs(turn(a,b,p))/hypot(b[0]-a[0],b[1]-a[1])
function hull(line){
 const ring=[]
 for(const p of line){
  while(ring.length>1&&turn(ring.at(-2),ring.at(-1),p)<=0)ring.pop()
  ring.push(p)
 }
 return ring
}
// The furthest that a hull stands off the outline it wraps.
function excess(ring,line){
 let k=0,most=0
 for(const p of line){
  while(k<ring.length-2&&ring[k+1][1]<p[1])k++
  most=max(most,off(ring[k],ring[k+1],p))
 }
 return most
}
// Drop the points of a smooth curve that move it by less than four millimetres.
function simplify(line){
 let far=.004,at=0
 for(let i=1;i<line.length-1;i++){
  const d=off(line[0],line.at(-1),line[i])
  if(d>far){far=d;at=i}
 }
 return at?[...simplify(line.slice(0,at+1)).slice(0,-1),...simplify(line.slice(at))]:[line[0],line.at(-1)]
}
// Corners of a piece in order, each with the outward normal of the side that
// runs from it to the next.
function piece(ring){
 const points=[...ring,...ring.map(([x,z])=>[-x,z]).reverse()].filter(([x,z],i,all)=>{
  const [u,v]=all[(i+1)%all.length]
  return hypot(u-x,v-z)>1e-6
 })
 return points.map(([x,z],i)=>{
  const [u,v]=points[(i+1)%points.length],d=hypot(u-x,v-z)
  return [x,z,(v-z)/d,(x-u)/d]
 })
}
// The patch of road that a car stands on: the ground under its tyres and between
// them, without the mirrors and bumpers that only hang over it. A tyre touches
// the road wherever it is within a finger's breadth of its lowest point. A car
// that flies has no tyres and brings the outline of its cushion of air instead.
function tread(car){
 const line=[...car.hover||[]]
 for(const {mesh:{data},still} of car.wheels){
  if(still)continue
  let low=Infinity,wide=0,back=Infinity,front=-Infinity
  for(let i=0;i<data.length;i+=7)low=min(low,data[i+1])
  for(let i=0;i<data.length;i+=7)if(data[i+1]<low+.03){
   wide=max(wide,abs(data[i]));back=min(back,data[i+2]);front=max(front,data[i+2])
  }
  line.push([wide,back],[wide,front])
 }
 return piece(hull(line.sort((a,b)=>a[1]-b[1]||b[0]-a[0])))
}
function measure(car){
 const line=profile([car.shell,car.nose,car.tail,car.hood,car.belly,...car.wheels.map(w=>w.mesh)].filter(Boolean))
 const pieces=[]
 for(let a=0,b;a<line.length-1;a=b){
  // Take the longest run that a single convex piece can follow. It starts
  // level with the end of the one before but at its own width.
  const start=a?[[line[a+1][0],line[a][1]]]:[line[0]],run=[...start,line[a+1]]
  let ring=run
  for(b=a+1;b<line.length-1;b++){
   run.push(line[b+1])
   const next=hull(run)
   if(excess(next,run)>slack)break
   ring=next
  }
  pieces.push(piece(simplify(ring)))
 }
 const corners=pieces.flat()
 return {pieces,tread:tread(car),wide:max(...corners.map(p=>p[0])),reach:max(...corners.map(p=>hypot(p[0],p[1])))}
}

// The same for something that stands on the road and has one convex OUTLINE. It need not be as
// wide to the left as to the right.
function enclose(outline){
 const area=outline.reduce((sum,[x,z],i)=>{const [u,v]=outline[(i+1)%outline.length];return sum+x*v-u*z},0),ring=area<0?[...outline].reverse():outline
 const sides=ring.map(([x,z],i)=>{const [u,v]=ring[(i+1)%ring.length],d=hypot(u-x,v-z);return [x,z,(v-z)/d,(x-u)/d]})
 return {pieces:[sides],wide:max(...ring.map(p=>abs(p[0]))),reach:max(...ring.map(p=>hypot(...p)))}
}
return {measure,enclose}
})();
