'use strict'
modules.raster=(()=>{
const {carsGL}=modules.paint
const {road}=modules.race
// Both paths draw the same world-space triangle buffers with a depth test,
// perspective-correct texture coordinates, atmospheric haze and near clipping.
const {sin,cos,min,max,abs,ceil,floor,sqrt}=Math
const near=.36,far=810
// While the colours drain away, MASK covers all that turns grey. The player's car cuts
// a hole in it, and whatever is DULL and in front of that car closes the hole again.
function stamp(mask,alpha,dull,paint){
 mask.save()
 mask.globalCompositeOperation=dull?'source-over':'destination-out'
 mask.globalAlpha=dull?1:sqrt(alpha)
 paint(mask)
 mask.restore()
}
// A ghost fades until it is half transparent, a wreck is gone and a car that has
// respawned blinks, and so do their shadows.
const opacity=({alpha,respawnAt,veil=0,blink=1})=>alpha??(respawnAt?0:(1-.5*veil*veil*(3-2*veil))*blink)
function visible(cam,b){
 const s=sin(cam.yaw),c=cos(cam.yaw),dx=b.x-cam.x,dz=cam.loop?cam.C*(b.z-cam.z)-cam.S*(b.y-cam.y):b.z-cam.z
 const z=dx*s+dz*c,side=abs(dx*c-dz*s)
 const f=cam.w*.5/cam.f,r=b.radius
 return z+r>near && z-r<min(b.limit,far)&&side<z*f+r*sqrt(1+f*f)
}
function hardware(canvas,gl,world,models){
 const program=gl.createProgram()
 function shader(type,code){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,code);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec2 uv;
 layout(location=2) in float paint;
 uniform vec3 eye;
 uniform vec2 direction,level;
 uniform vec3 lens;
 out vec2 tex;
 out vec3 ground;
 flat out vec4 tint;
 void main(){
   vec3 d=position-eye;
   d.yz=mat2(level.x,-level.y,level.y,level.x)*d.yz;
   float z=dot(d.xz,direction);
   float x=dot(d.xz,vec2(direction.y,-direction.x));
   gl_Position=vec4(x*lens.x,d.y*lens.y+z*lens.z,1.0008893*z-.72032,z);
   tex=uv/2048.;ground=position;
   int c=int(paint);
   tint=vec4(vec3((c>>16)&255,(c>>8)&255,c&255)/255.,paint<0.?1.:0.);
 }`)
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D atlas;
 in vec2 tex;
 in vec3 ground;
 uniform vec3 eye;
 uniform vec4 cars[7];
 uniform vec3 girth[7],deck[7],wings[7];
 // Up to three puddles. TURN holds the sine and cosine of the way each is
 // turned, its size and how wet it is. The rest is its shape, see splash().
 uniform vec3 oilPlace[3],oilDrops[12];
 uniform vec4 oilTurn[3],oilWave[3],oilPhase[3];
 uniform vec3 oilLie[3];
 uniform vec2 oilPitch[3];
 uniform int oils;
 uniform bool clouds;
 // Paint the oil over tarmac, kerbs and road markings alike, wherever they are
 // level with the road under the puddle.
 vec3 oily(vec3 color,vec3 across,vec3 down){
  for(int i=0;i<oils;i++){
   vec4 turn=oilTurn[i];
   vec3 d=ground-oilPlace[i];
   vec2 pitch=oilPitch[i];
   mat2 level=mat2(pitch.x,-pitch.y,pitch.y,pitch.x);
   d.yz=level*d.yz;
   if(abs(d.y-dot(d.xz,oilLie[i].xy))>(clouds?.12:.07))continue;
   vec2 p=vec2(dot(d.xz,vec2(turn.y,-turn.x)),dot(d.xz,turn.xy))/turn.z;
   float far=length(p),angle=atan(p.x,p.y);
   if(far>4.4)continue;
   // How far inside the edge of the pool, or of a drop, in metres. The slope of
   // the edge turns the distance along the radius into the shortest one.
   vec4 lobes=vec4(2.,3.,4.,5.),beat=lobes*angle-oilPhase[i];
   float edge=oilLie[i].z*(1.+dot(oilWave[i],cos(beat)));
   vec2 ray=p/max(far,.001),side=ray+vec2(ray.y,-ray.x)*oilLie[i].z*dot(oilWave[i]*lobes,sin(beat))/edge;
   float steep=length(side),deep=(edge-far)/steep;
   side/=steep;
   for(int j=i*4;j<i*4+4;j++){
    vec2 q=p-oilDrops[j].xy;
    float rim=oilDrops[j].z-length(q);
    if(rim>deep){deep=rim;side=q/max(length(q),.001);}
   }
   vec2 facing=vec2(dot(side,vec2(turn.y,turn.x)),dot(side,vec2(-turn.x,turn.y)));
   float pixel=(abs(dot(facing,vec2(across.x,(level*across.yz).y)))+abs(dot(facing,vec2(down.x,(level*down.yz).y))))/turn.z+.0001;
   float cover=clamp(deep/pixel+.5,0.,1.)*turn.w;
   if(cover<=0.)continue;
   // Nearly black, with a rainbow film that thins out from the edge, a dull
   // reflection of the sky and one crisp highlight.
   vec3 view=normalize(eye-ground);
   vec3 film=.5+.5*cos(6.2832*(deep*1.25+.10*sin(3.*angle+oilPhase[i].x)+vec3(.02,.36,.70)));
   float sheen=smoothstep(.02,.12,deep)*(1.-smoothstep(.30,1.15,deep));
   float shine=smoothstep(.13,.19,deep)*(1.-smoothstep(.29,.37,deep))*smoothstep(.62,.86,dot(facing,vec2(-.60,.80)));
   vec3 oil=vec3(.026,.022,.044)+film*sheen*vec3(.36,.30,.42)+pow(1.-abs(view.y),4.)*vec3(.012,.018,.040);
   oil=mix(oil,vec3(.93,.95,1.),shine*.85);
   color=mix(color,oil,cover);
  }
  return color;
 }
 // SHIFT is how far ahead of the middle of the car this box is.
 float shadow(vec4 car,vec2 size,vec3 plane,float shift){
  vec2 yz=ground.yz-vec2(plane.x,car.y);
  if(abs(dot(yz,vec2(plane.y,plane.z)))>1.)return 1.;
  vec2 d=vec2(ground.x-car.x,dot(yz,vec2(-plane.z,plane.y)));
  vec2 q=abs(vec2(dot(d,vec2(car.w,-car.z)),dot(d,car.zw)-shift));
  return smoothstep(-.25,.33,length(max(q-size,0.))-.24);
 }
 flat in vec4 tint;
 out vec4 result;
 void main(){
  vec3 color=mix(tint.rgb,texture(atlas,tex).rgb,tint.a);
  if(oils>0)color=oily(color,dFdx(ground),dFdy(ground));
  if(tint.a>.5&&(clouds||tex.x<.5&&tex.y<.75)){
   float lit=1.;
   for(int i=0;i<7;i++){
    float dark=shadow(cars[i],girth[i].xy,deck[i],0.);
    if(wings[i].x>0.)dark=min(dark,shadow(cars[i],wings[i].xy,deck[i],wings[i].z));
    lit=min(lit,mix(1.,dark,girth[i].z));
   }
   color*=mix(vec3(.23,.21,.31),vec3(1.),lit);
  }
  result=vec4(mix(color,vec3(.70,.845,1.),clamp((1./gl_FragCoord.w-40.)*.00128,0.,1.)),1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const tex=gl.createTexture()
 gl.bindTexture(gl.TEXTURE_2D,tex)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
 const ext=gl.getExtension('EXT_texture_filter_anisotropic')
 if(ext)gl.texParameterf(gl.TEXTURE_2D,ext.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
 gl.enable(gl.DEPTH_TEST)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 function scenery(scene){
  world=scene
  gl.bindTexture(gl.TEXTURE_2D,tex)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,world.atlas)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,world.data,gl.STATIC_DRAW)
 }
 scenery(world)
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,[3,2,1][i],gl.FLOAT,false,24,[0,12,20][i])
 }
 const eye=gl.getUniformLocation(program,'eye'),direction=gl.getUniformLocation(program,'direction'),level=gl.getUniformLocation(program,'level'),lens=gl.getUniformLocation(program,'lens')
 const shade=[0,1,2,3,4,5,6].map(i=>['cars','girth','deck','wings'].map(name=>gl.getUniformLocation(program,name+'['+i+']')))
 const oil=[0,1,2].map(i=>['Place','Turn','Lie','Wave','Phase','Pitch'].map(name=>gl.getUniformLocation(program,'oil'+name+'['+i+']')))
 const clouds=gl.getUniformLocation(program,'clouds'),oils=gl.getUniformLocation(program,'oils'),drops=[0,4,8].map(i=>gl.getUniformLocation(program,'oilDrops['+i+']'))
 function pour(puddles){
  gl.uniform1i(oils,puddles.length)
  puddles.forEach((p,i)=>{
   const [place,turn,lie,wave,phase,pitch]=oil[i],a=p.base.loop||0
   gl.uniform2f(pitch,cos(a),sin(a))
   gl.uniform3fv(place,modules.frame.position(p.base,p.x,p.y,p.z));gl.uniform4f(turn,sin(p.turn),cos(p.turn),p.size,p.wet)
   gl.uniform3f(lie,...p.slope,p.radius);gl.uniform4fv(wave,p.wave);gl.uniform4fv(phase,p.phase)
   gl.uniform3fv(drops[i],p.drops.flat())
  })
 }
 const drawVehicle=carsGL(gl,models)
 function shadow(location,plane,car){
  if(!car){gl.uniform4f(location,3000,3000,0,1);return}
  const t=road(car.s)
  const [x,y,z]=modules.frame.position(t,t.x+t.cos*car.x,t.h,t.z-t.sin*car.x)
  gl.uniform3f(plane,y,cos(t.loop||0),sin(t.loop||0))
  gl.uniform4f(location,x,z,sin(car.heading),cos(car.heading))
 }
 const paint=(g,cam,cars,layers,puddles,mask)=>{
  gl.useProgram(program)
  pour(puddles)
  gl.uniform1i(clouds,cam.kumo?1:0)
  shade.forEach(([place,girth,plane,wings],i)=>{
   const car=cars[i]
   // The shadow of a plane has a box for its body and one for its wings. It gets fainter as the
   // plane climbs.
   const {half,shade=[half]}=car?models[car.model]:{},[body,wing]=shade
   shadow(place,plane,car);gl.uniform3f(girth,body?body[0]-.25:0,body?body[1]-.24:0,body?opacity(car)*(1-.14*(car.lift||0)):0)
   gl.uniform3f(wings,wing?wing[0]-.25:0,wing?wing[1]-.24:0,wing?wing[2]:0)
  })
  const {w,h,f,horizon,yaw,x,y,z}=cam
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.uniform3f(eye,x,y,z);gl.uniform2f(direction,sin(yaw),cos(yaw));gl.uniform2f(level,cam.C,cam.S)
  gl.uniform3f(lens,f*2/w,f*2/h,1-horizon*2/h)
  let start=0,end=0
  for(const b of world.batches){
   if(!visible(cam,b))continue
   if(b.start!==end){
    if(end>start)gl.drawArrays(gl.TRIANGLES,start,end-start)
    start=b.start
   }
   end=b.end
  }
  if(end>start)gl.drawArrays(gl.TRIANGLES,start,end-start)
  // Cars share one image until something flat, such as a fire, belongs between
  // two of them. The depth buffer carries on across all of them, so whatever is
  // nearer still covers the rest. A ghost is blended as one image of its own, so
  // its far side never shows through the near.
  let fresh=true
  function flush(alpha=1,car=false,dull=false){
   if(!fresh)return
   g.globalAlpha=alpha;g.drawImage(canvas,0,0);g.globalAlpha=1
   if(mask&&car)stamp(mask,alpha,dull,g=>g.drawImage(canvas,0,0))
   gl.clear(gl.COLOR_BUFFER_BIT)
   fresh=false
  }
  // Draw from far to near, but a ghost or a blinking car after any car it could
  // be passing through, which has to show inside it.
  const place=({at,car})=>car?.veil||car?.blinkEnd?at-5:at
  if(mask)flush()
  for(const {car,effect,dull} of [...layers].sort((a,b)=>place(b)-place(a))){
   if(effect){flush();effect();continue}
   const alpha=opacity(car)
   if(alpha<1)flush()
   drawVehicle(cam,car)
   fresh=true
   if(alpha<1||mask)flush(alpha,true,dull)
  }
  flush()
  return true
 }
 // One car on a clear background.
 const portrait=(g,cam,car)=>{
  canvas.width=cam.w;canvas.height=cam.h;gl.viewport(0,0,cam.w,cam.h)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  drawVehicle(cam,car)
  g.drawImage(canvas,0,0)
 }
 return {paint,portrait,scenery}
}
function software(world){
 const canvas=document.createElement('canvas'),g=canvas.getContext('2d')
 const mip=[]
 for(let i=0;i<6;i++){
  const size=2048>>i
  canvas.width=canvas.height=size;g.drawImage(world.atlas,0,0,size,size)
  mip.push(new Uint32Array(g.getImageData(0,0,size,size).data.buffer))
 }
 const v=new Float64Array(72),data=world.data
 let depth,buffer,image,w=0,h=0,f,horizon
 function project(i){
  const z=1/v[i+2]
  v[i]=w*.5-.5+v[i]*f*z;v[i+1]=horizon-.5-v[i+1]*f*z
  v[i+2]=z;v[i+3]*=z;v[i+4]*=z
 }
 function triangle(a,b,c,paint){
  let t
  if(v[a+1]>v[b+1]){t=a;a=b;b=t}
  if(v[b+1]>v[c+1]){t=b;b=c;c=t}
  if(v[a+1]>v[b+1]){t=a;a=b;b=t}
  const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1]
  const top=max(0,ceil(ay)),bottom=min(h,ceil(cy))
  if(top>=bottom||max(ax,bx,cx)<0||min(ax,bx,cx)>w)return
  const dx1=bx-ax,dx2=cx-ax,dy1=by-ay,dy2=cy-ay
  const det=dx1*dy2-dx2*dy1
  if(abs(det)<.006)return
  const split=ceil(by),ab=dx1/(dy1||1),ac=dx2/dy2,bc=(cx-bx)/(cy-by||1)
  const x1=dy2/det,x2=-dy1/det
  const az=v[a+2],bz=v[b+2],cz=v[c+2],dz=(bz-az)*x1+(cz-az)*x2,zstep=(cz-az)/dy2
  const au=v[a+3],av=v[a+4],du=(v[b+3]-au)*x1+(v[c+3]-au)*x2,uStep=(v[c+3]-au)/dy2
  const dv=(v[b+4]-av)*x1+(v[c+4]-av)*x2,vStep=(v[c+4]-av)/dy2
  const dist=3/(az+bz+cz),fog=min(254,max(0,(dist-40)*.328|0)),alpha=256-fog
  const add1=(179+255*65536)*fog,add2=215*256*fog
  const color=0xff000000|(((((paint>>16)&255)*alpha+179*fog)>>8))|((paint&0xff00)*alpha+add2>>8&0xff00)|(((paint&255)*alpha+255*fog)<<8&0xff0000)
  const rate=dist*max(abs(du-au*dist*dz),abs(dv-av*dist*dz))
  const level=rate<1.8?0:rate<3.6?1:rate<7.2?2:rate<14.4?3:rate<29?4:5
  const map=mip[level],stride=11-level
  for(let y=top;y<bottom;y++){
   const rel=y-ay,long=ax+rel*ac,short=y<split?ax+rel*ab:bx+(y-by)*bc
   const l=max(0,ceil(min(long,short))),r=min(w,ceil(max(long,short)))
   const base=y*w,d=l-long
   let z=az+rel*zstep+d*dz
   if(paint>=0){
    for(let j=base+l,end=base+r;j<end;j++,z+=dz)if(z>depth[j]){depth[j]=z;buffer[j]=color}
   }else{
    let u=au+rel*uStep+d*du,q=av+rel*vStep+d*dv
    for(let j=base+l,end=base+r;j<end;j++,z+=dz,u+=du,q+=dv){
     if(z<=depth[j])continue
     depth[j]=z
     const k=1/z
     const col=map[((q*k>>level)<<stride)+(u*k>>level)]
     buffer[j]=fog===0?col:0xff000000|((((col&0xff00ff)*alpha+add1)>>>8)&0xff00ff)|((((col&0xff00)*alpha+add2)>>8)&0xff00)
    }
   }
  }
 }
 function clip(paint){
  let count=0
  for(let b=0,a=10;b<=10;a=b,b+=5){
   const front=v[b+2]>=near
   if(front!==(v[a+2]>=near)){
    const t=(near-v[a+2])/(v[b+2]-v[a+2])
    for(let j=0;j<5;j++)v[15+count++]=v[a+j]+t*(v[b+j]-v[a+j])
   }
   if(front)for(let j=0;j<5;j++)v[15+count++]=v[b+j]
  }
  for(let i=15;i<15+count;i+=5)project(i)
  triangle(15,20,25,paint)
  if(count===20)triangle(15,25,30,paint)
 }
 return (out,cam)=>{
  const scale=min(1,sqrt((cam.inspect?1350000:cam.pixels)/(cam.w*cam.h)))
  const width=Math.round(cam.w*scale),height=Math.round(cam.h*scale)
  if(w!==width||h!==height){
   canvas.width=w=width;canvas.height=h=height
   image=g.createImageData(w,h);depth=new Float32Array(w*h);buffer=new Uint32Array(image.data.buffer)
  }
  buffer.fill(0);depth.fill(1/far)
  f=cam.f*scale;horizon=cam.horizon*scale
  const s=sin(cam.yaw),c=cos(cam.yaw),cx=cam.x,cz=cam.z,cy=cam.y
  for(const batch of world.batches){
   if(!visible(cam,batch))continue
   for(let i=batch.start*6,end=batch.end*6;i<end;i+=18){
    for(let j=i,m=0;m<15;j+=6,m+=5){
     const x=data[j]-cx,y=data[j+1]-cy,dz=data[j+2]-cz,z=cam.C*dz-cam.S*y
     v[m]=x*c-z*s;v[m+1]=cam.C*y+cam.S*dz;v[m+2]=z*c+x*s
     v[m+3]=data[j+3];v[m+4]=data[j+4]
    }
    if(min(v[2],v[7],v[12])<near){
     if(max(v[2],v[7],v[12])>=near)clip(data[i+5])
    }else{
     project(0);project(5);project(10)
     triangle(0,5,10,data[i+5])
    }
   }
  }
  // Keep the opaque environment depths for the independently shaded
  // car pass. These are inverse metres in the same chase camera.
  cam.surface={depth,width:w,height:h,scale}
  g.putImageData(image,0,0)
  out.drawImage(canvas,0,0,cam.w,cam.h)
 }
}
function raster(world,models){
 let draw=null,portrait=null,scenery=null
 const canvas=document.createElement('canvas')
 try{
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true})
  if(gl){
   ({paint:draw,portrait,scenery}=hardware(canvas,gl,world,models))
   canvas.addEventListener('webglcontextlost',()=>{scenery=portrait=null;draw=software(world)})
  }
 }catch(e){console.warn('Switching to software rendering',e)}
 draw=draw||software(world)
 return {draw:(...args)=>draw(...args),get portrait(){return portrait},change(scene){
  world=scene
  if(scenery)scenery(scene)
  else draw=software(scene)
 }}
}

return {raster,opacity,stamp}
})();
