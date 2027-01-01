'use strict'
// The loop turns the local road plane about the X axis. Apply this
// rotation after steering, and undo the camera's rotation before yaw.
modules.frame=(()=>{
 const {sin,cos}=Math
 function position(t,x,y,z){
  if(!t.loop)return [x,y,z]
  const c=cos(t.loop),s=sin(t.loop),dy=y-t.h,dz=z-t.z
  return [x,t.h+c*dy-s*dz,t.z+s*dy+c*dz]
 }
 function vehicle(cam,car){
  const t=modules.race.road(car.s),a=car.heading
  const [x,y,z]=position(t,t.x+t.cos*car.x,t.h+(car.float||0)+car.rumble*.016*sin(1.6*car.s),t.z-t.sin*car.x)
  const C=cos(cam.yaw),S=sin(cam.yaw),c=cos(cam.loop||0),s=sin(cam.loop||0)
  const dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,along=c*dz-s*dy
  const center=[C*dx-S*along,c*dy+s*dz,S*dx+C*along]
  const pitch=(t.loop||0)-(cam.loop||0),u=cos(pitch),v=sin(pitch)
  const axis=(x,y,z)=>{
   const d=v*y+u*z
   return [C*x-S*d,u*y-v*z,S*x+C*d]
  }
  const right=axis(cos(a),0,-sin(a)),up=axis(0,1,0),forward=axis(sin(a),0,cos(a))
  const eye=[right,up,forward].map(d=>-d[0]*center[0]-d[1]*center[1]-d[2]*center[2])
  // Scale the whole car, including its rotating wheels, into the mouth.
  const basis=[...right,...up,...forward]
  if(car.swallowed){
   const size=car.swallowed.size
   for(let i=0;i<3;i++)center[i]+=up[i]*.55*(1-size)
   for(let i=0;i<9;i++)basis[i]*=size
  }
  return {center,eye,basis,grade:t.grade*cos(a-t.angle)}
 }
 return {position,vehicle}
})();
