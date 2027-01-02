'use strict'
modules.motor=(()=>{
const {clamp}=modules.race

const {abs,min,max,ceil,floor,cos,sin,sqrt}=Math

// A small software rasterizer for the cars. Uses the same perspective and
// world space as the road, including when GPU contexts are unavailable.
// Each sample carries reciprocal camera depth. Triangle order is immaterial.
function raster(){
 const buffer=document.createElement('canvas'),ctx=buffer.getContext('2d')
 let rgba,image,depth,width,height,capacity=0,vertices=new Float32Array(0)
 function begin(w,h){
  width=w;height=h
  if(w>buffer.width||h>buffer.height||!image){
   buffer.width=ceil(max(w,buffer.width)/64)*64;buffer.height=ceil(max(h,buffer.height)/64)*64
  }
  if(w*h>capacity){
   capacity=ceil(w*h/65536)*65536
   depth=new Float32Array(capacity)
   rgba=new Uint8ClampedArray(capacity*4)
  }
  image=new ImageData(rgba.subarray(0,w*h*4),w,h)
  rgba.fill(0,0,w*h*4);depth.fill(0,0,w*h)
 }
 // Scan on pixel centres. The top and left edges own ties so adjacent
 // triangles meet even at the edges of the bright stripes and windows.
 function triangles(idx){
  const v=vertices,zbuf=depth,out=rgba,w=width,h=height
  for(let i=0;i<idx.length;i+=3){
   let a=idx[i]*6,b=idx[i+1]*6,c=idx[i+2]*6
   let tmp
   if(v[b+1]<v[a+1]){tmp=b;b=a;a=tmp}
   if(v[c+1]<v[b+1]){tmp=c;c=b;b=tmp}
   if(v[b+1]<v[a+1]){tmp=b;b=a;a=tmp}
   const ax=v[a],ay=v[a+1],by=v[b+1],cy=v[c+1]
   const top=max(0,ceil(ay)),bottom=min(h,ceil(cy))
   if(top>=bottom)continue
   const bx=v[b],cx=v[c],dx1=bx-ax,dx2=cx-ax,dy1=by-ay,dy2=cy-ay
   const det=dx1*dy2-dx2*dy1
   if(abs(det)<.0001)continue
   const split=ceil(by),ab=dx1/(dy1||1),ac=dx2/dy2,bc=(cx-bx)/(cy-by||1)
   const x1=dy2/det,x2=-dy1/det
   const az=v[a+2],ar=v[a+3],ag=v[a+4],au=v[a+5]
   const dz=(v[b+2]-az)*x1+(v[c+2]-az)*x2,zstep=(v[c+2]-az)/dy2
   const dr=(v[b+3]-ar)*x1+(v[c+3]-ar)*x2,rstep=(v[c+3]-ar)/dy2
   const dg=(v[b+4]-ag)*x1+(v[c+4]-ag)*x2,gstep=(v[c+4]-ag)/dy2
   const du=(v[b+5]-au)*x1+(v[c+5]-au)*x2,ustep=(v[c+5]-au)/dy2
   for(let y=top;y<bottom;y++){
    const rel=y-ay,long=ax+rel*ac,short=y<split?ax+rel*ab:bx+(y-by)*bc
    const l=max(0,ceil(min(long,short))),r=min(w,ceil(max(long,short)))
    const base=y*w
    let z=az+rel*zstep+(l-long)*dz
    for(let x=l;x<r;x++,z+=dz){
     const p=base+x
     if(z<=zbuf[p])continue
     const k=p*4,d=x-long
     zbuf[p]=z
     out[k]=ar+rel*rstep+d*dr
     out[k+1]=ag+rel*gstep+d*dg
     out[k+2]=au+rel*ustep+d*du
     out[k+3]=255
    }
   }
  }
 }
 // Transform, light and project a rigid part. Normals follow wheel travel,
 // steering, chassis lean, hill grade and heading independently.
 function draw(part,frame,wheel){
  const {data,indices}=part
  const {paints,eyex,eyey,eyez,dy,dx,dz,basis:B,roll,grade,ox,oy,f,sunx,sunz,skyX,skyZ}=frame
  if(vertices.length<data.length)vertices=new Float32Array(data.length)
  const v=vertices
  const steer=wheel?.steer||0,spin=wheel?.spin||0
  const st=sin(steer),ct=cos(steer),sp=sin(spin),cp=cos(spin)
  for(let i=0,j=0;i<data.length;i+=7,j+=6){
   let x=data[i],y=data[i+1],z=data[i+2]
   let nx=data[i+3],ny=data[i+4],nz=data[i+5]
   if(wheel){
    const u=x-wheel.x,l=y-wheel.y,t=z-wheel.z,k=l*sp+t*cp
    x=wheel.x+u*ct+k*st
    y=wheel.y+l*cp-t*sp
    z=wheel.z-u*st+k*ct
    const b=ny*sp+nz*cp
    ny=ny*cp-nz*sp;nz=b*ct-nx*st;nx=b*st+nx*ct
   }else{
    if(frame.pose){
     const m=frame.pose,a=x,b=y
     x=m[0]*a+m[4]*b+m[8]*z+m[12];y=max(frame.base,m[1]*a+m[5]*b+m[9]*z+m[13]);z=m[2]*a+m[6]*b+m[10]*z+m[14]
    }
    const turn=(y-.39)*roll
    y-=x*roll;x+=turn
    nx+=ny*roll;ny-=nx*roll
    y+=z*frame.pitch;z-=(y-.39)*frame.pitch
    ny+=nz*frame.pitch;nz-=ny*frame.pitch
   }
   y+=z*grade
   nz-=ny*grade
   const d=dz+x*B[2]+y*B[5]+z*B[8],iz=1/max(.22,d)
   v[j]=ox+f*(dx+x*B[0]+y*B[3]+z*B[6])*iz
   v[j+1]=oy-f*(dy+x*B[1]+y*B[4]+z*B[7])*iz
   v[j+2]=iz
   const m=paints[data[i+6]|0],type=m[3]
   if(type===4||type===8){
    v[j+3]=m[0];v[j+4]=m[1];v[j+5]=m[2]
    continue
   }
   let vx=eyex-x,vy=eyey-y,vz=eyez-z
   const inv=1/sqrt(vx*vx+vy*vy+vz*vz)
   vx*=inv;vy*=inv;vz*=inv
   let view=nx*vx+ny*vy+nz*vz
   if(view<0){view=-view;nx=-nx;ny=-ny;nz=-nz}
   const sun=max(0,nx*sunx+ny*.48+nz*sunz)
   const rim=1-min(1,view),edge=rim*rim
   let light=.64+.26*ny+.28*sun+.08*nx
   let rr=0,gg=0,bb=0
   if(type===0||type===5){
    light+=type===5?edge*.18:edge*.54
   }else if(type===6){
    // Painted graphite keeps its traced tone, with a cool rim and a glint.
    const glint=max(0,2*view*(nx*sunx+ny*.48+nz*sunz)-(vx*sunx+vy*.48+vz*sunz))
    const k=glint*glint*glint*glint*glint*glint
    light=.80+.25*ny+.24*sun
    rr=edge*12+k*7;gg=edge*15+k*6;bb=edge*19+k*7
   }else if(type===7){
    // Cartoon paint has three tones: its own, a rich shade and a pale light.
    const tone=.52*ny+.42*min(1,view)+.2*(nx*sunx+ny*.48+nz*sunz)
    const shade=min(1,max(0,(.16-tone)*4)),pale=min(1,max(0,(tone-.70)*4))
    const glow=.27*pale*min(1,max(m[0],m[1],m[2])/160),cel=c=>c*(1-shade*(.40-.0013*c))+(255-c)*glow
    v[j+3]=cel(m[0]);v[j+4]=cel(m[1]);v[j+5]=cel(m[2])
    continue
   }else{
    // Analytic environment: deep asphalt, peach horizon, dark high-rise
    // silhouettes and violet sky. Clearcoat reflects it over the base paint.
    const rx=2*view*nx-vx,ry=2*view*ny-vy,rz=2*view*nz-vz
    const alignment=max(0,rx*sunx+ry*.48+rz*sunz)
    const spec2=alignment*alignment,spec8=spec2*spec2*spec2*spec2
    const spec32=spec8*spec8*spec8*spec8
    const spec=spec32*spec32*170+spec8*24
    const sky=rx*skyX+rz*skyZ
    const band=max(0,1-abs(ry-.23)*4)
    const glow=max(0,.45+sky*.55)*band
    const horizon=max(0,1-abs(ry-.36)*6)
    if(type===2){
     light=.85
     const reflection=max(0,1-abs(rx+.47-ry*.37)*6)
     const amount=1+edge*13+max(0,ry)*2.4+11*reflection
     rr=amount*.97+glow*15+spec*.10
     gg=amount*.91+glow*9+spec*.09
     bb=amount+glow*10+spec*.10
    }else if(type===3){
     const gleam=25*edge+spec*.79+band*43
     light=.53+.21*ny+.29*sun+.14*ry
     rr=gleam;gg=gleam*.93;bb=gleam*1.03
    }else{
     const streak=max(0,1-abs(rx+.45-ry*.24)*5)*max(0,ry+.18)
     const k=spec*.66+edge*edge*40+glow*31+horizon*14+streak*17
     light=.71+.18*ny+.21*sun+.04*nx+.07*max(0,ry)
     rr=k+edge*21;gg=k*.54+edge*4+max(0,ry)*3;bb=k*.57+edge*6+max(0,ry)*4
     if(z< -1.34&&y<1.018&&y>.72&&abs(x)<.96){
      const shadow=max(0,1-abs(z+1.80)*3.5)*max(0,1-abs(y-.916)*6)
      light*=1-.54*shadow
     }
    }
   }
   v[j+3]=m[0]*light+rr
   v[j+4]=m[1]*light+gg
   v[j+5]=m[2]*light+bb
  }
  triangles(indices)
 }
 function finish(g,x,y,ratio,surface,flash){
  // A small dark contour only at silhouettes and depth breaks, preserving
  // the reference's inked edges without drawing any flat body panels.
  if(width>115){
   for(let i=width+1,n=(height-1)*width-1;i<n;i++){
    const z=depth[i]
    if(z===0){
     // The ink line follows the actual silhouette, including the openings
     // under the spoiler and the gaps between the mirrors and the hood.
     if(width>215&&(depth[i-1]||depth[i+1]||depth[i-width]||depth[i+width])){
      const k=i*4
      rgba[k]=10;rgba[k+1]=6;rgba[k+2]=9;rgba[k+3]=min(244,120+width*.2)
     }
     continue
    }
    const d=z-.33*z*z
    if(depth[i-1]<d||depth[i+1]<d||depth[i-width]<d||depth[i+width]<d){
     const k=i*4
     rgba[k]*=.23;rgba[k+1]*=.23;rgba[k+2]*=.23
    }
   }
  }
  if(surface){
   const {depth:scene,width:w,height:h,scale}=surface
   const d=scale/ratio
   let visible=0
   for(let v=0;v<height;v++){
    const sy=floor(y*scale+(v+.5)*d)
    if(sy<0||sy>=h)continue
    for(let u=0;u<width;u++){
     const i=v*width+u
     if(!rgba[i*4+3])continue
     const sx=floor(x*scale+(u+.5)*d)
     if(sx<0||sx>=w)continue
     const z=depth[i]||max(depth[i-1]||0,depth[i+1]||0,depth[i+width]||0,depth[i-width]||0)
     if(scene[sy*w+sx]>z*(1+.08*z))rgba[i*4+3]=0
     else visible++
    }
   }
   if(!visible)return false
  }
  if(flash){
   for(let i=0;i<width*height*4;i+=4){
    if(!rgba[i+3])continue
    for(let j=i;j<i+3;j++)rgba[j]+=(255-rgba[j])*flash
   }
  }
  // Leave a transparent texel around the active source rectangle when
  // downsampling. The shared buffer may still contain the larger car.
  ctx.clearRect(width,0,2,height+2)
  ctx.clearRect(0,height,width,2)
  ctx.putImageData(image,0,0)
  copy(g,x,y,ratio)
  return true
 }
 function copy(g,x,y,ratio){g.drawImage(buffer,0,0,width,height,x,y,width/ratio,height/ratio)}
 return {begin,draw,finish,copy}
}

function shadow(g,P,[wide,long]){
 g.save()
 for(let i=0;i<19;i++){
  const w=wide+.16-.022*i,a=long+.19-.036*i
  g.beginPath()
  for(const [x,z] of [[-w,-a+.32],[-w+.23,-a],[w-.23,-a],[w,-a+.32],[w,a-.32],[w-.27,a],[-w+.27,a],[-w,a-.32]]){
   const [u,v]=P(x,.006,z)
   g.lineTo(u,v)
  }
  g.closePath()
  g.fillStyle=i<7?'#08041710':'#0703142d';g.fill()
 }
 g.restore()
}
function createCars(){
 const renderer=raster()
 // MASK gets the outline of the car as well, see stamp(). A car may bring PAINTS of its
 // own, which is how lights go on and off.
 return function drawCar(g,c,cam,parts,mask){
  const {shell,nose,tail,hood,belly,wheels,height,half,extent,open}=parts,{pose,paints=parts.paints}=c
  const {center:[dx,dy,dz],eye,basis:B,grade}=modules.frame.vehicle(cam,c)
  if(dz<.45||abs(dx)>cam.w*.5*dz/cam.f+3.5||g.globalAlpha<=0)return null
  function P(a,b,z){
   b+=z*grade
   const d=dz+a*B[2]+b*B[5]+z*B[8],k=cam.f/max(.22,d)
   return [cam.w*.5+(dx+a*B[0]+b*B[3]+z*B[6])*k,cam.horizon-(dy+a*B[1]+b*B[4]+z*B[7])*k,k,d]
  }
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  const [xs,ys,zs]=extent||[[-half[0]-.13,half[0]+.13],[-.06,height],[-half[1]-.14,half[1]+.14]]
  for(const a of xs)for(const b of ys)for(const z of zs){
   const [u,v]=pose?P(...[0,1,2].map(i=>pose[i]*a+pose[4+i]*b+pose[8+i]*z+pose[12+i])):P(a,b,z)
   left=min(left,u);right=max(right,u);top=min(top,v);bottom=max(bottom,v)
  }
  left=max(-24,floor(left)-2);top=max(-24,floor(top)-2)
  right=min(cam.w+24,ceil(right)+2);bottom=min(cam.h+24,ceil(bottom)+2)
  if(right<=left||bottom<=top)return null
  const surface=dz>cam.distance+3?cam.surface:null
  if(!c.air&&!extent&&(!surface||dz<32))shadow(g,P,half)
  // Supersample small details without tying race performance to the
  // device's pixel density. Full inspection is rendered at higher quality.
  const limit=cam.inspect?440000:dz>10?84000:cam.w<cam.h?174000:195000
  const ratio=min(cam.inspect?2:1.5,sqrt(limit/((right-left)*(bottom-top))))
  const w=ceil((right-left)*ratio),h=ceil((bottom-top)*ratio)
  renderer.begin(w,h)
  const frame={
   paints,dx,dy,dz,basis:B,roll:c.roll,pitch:c.pitch,grade,pose,base:c.cut,
   eyex:eye[0],eyey:eye[1],eyez:eye[2],
   ox:(cam.w*.5-left)*ratio-.5,oy:(cam.horizon-top)*ratio-.5,f:cam.f*ratio,
   sunx:-sin(c.heading+.58)*.877,sunz:cos(c.heading+.58)*.877,
   skyX:-sin(c.heading),skyZ:cos(c.heading)
  }
  // Discard the fully hidden bumper and floor before transforming their
  // vertices. The depth buffer resolves partial visibility at oblique angles.
  const along=frame.eyez,side=abs(frame.eyex)
  const rear=along< -2.45-side*.41,front=along>2.45+side*.41
  if(!front&&tail)renderer.draw(tail,frame)
  if(!rear&&nose)renderer.draw(nose,frame)
  renderer.draw(shell,frame)
  if(hood)if(!rear||frame.eyey> -along*.8)renderer.draw(hood,frame)
  // The underside of the monster truck shows from every side.
  if(belly)if(!front&&!rear||frame.eyey<1.4||height>2)renderer.draw(belly,frame)
  // An OPEN car has nothing in front of its far wheels.
  for(const wheel of wheels){
   if(!open&&(rear&&wheel.front||front&&!wheel.front)&&side<.65)continue
   wheel.steer=wheel.front?c.steer:0
   wheel.spin=wheel.still?0:c.travel/wheel.y
   renderer.draw(Math.sign(wheel.x)*frame.eyex>.7&&cam.f/dz>60?wheel.mesh:wheel.low,frame,wheel)
  }
  if(!renderer.finish(g,left,top,ratio,surface,c.flash))return null
  if(c.wheelGlow)glow(g,c.wheelGlow,()=>renderer.copy(g,left,top,ratio))
  mask?.(g=>renderer.copy(g,left,top,ratio))
  return pose?null:P(0,height+.04,0)
 }
}

// Paint the isolated silhouette before the next car joins the depth buffer.
function glow(g,amount,paint){
 g.save()
 g.globalAlpha*=amount
 g.shadowColor='white'
 for(const blur of [32,16,6,3]){
  g.shadowBlur=blur*g.canvas.height/540
  paint()
 }
 g.shadowBlur=0
 g.globalCompositeOperation='screen'
 g.globalAlpha*=.24
 paint()
 g.restore()
}
return {createCars,glow}
})();
