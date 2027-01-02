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
 // Cars and their attached effects share the flight path. Tilt into
 // the descent, with a gentler dip as the suspension meets the deck.
 function surface(car){
  const t=modules.race.road(car.s)
  if(!car.air)return t
  if(t.landing){
   // Follow the dive, then pull the nose level before touchdown.
   const f=Math.min(1,car.lift/68)
   const tilt=.76*Math.atan2(-car.vy,Math.max(35,car.v))
   return {...t,h:t.h+car.lift,loop:tilt*f*f*(3-2*f)}
  }
  return {...t,h:t.h+car.lift,grade:Math.max(-.24,car.vy/Math.max(15,car.v))}
 }
 function vehicle(cam,car){
  const t=surface(car),a=car.heading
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
  return {center,eye,basis:[...right,...up,...forward],grade:t.grade*cos(a-t.angle)}
 }
 return {position,surface,vehicle}
})();
