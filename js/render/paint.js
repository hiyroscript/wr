'use strict'
modules.paint=(()=>{

// The indexed meshes and material palettes are shared with motor.js.
// Use one upload per part, including rigid front and rear wheel assemblies.
function carsGL(gl,models){
 const program=gl.createProgram()
 function shader(type,code){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,code);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program,sh)
 }
 shader(gl.VERTEX_SHADER,`#version 300 es
 precision highp float;
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in float material;
 uniform vec4 palette[40];
 uniform vec2 ink;
 uniform vec2 axis;
 uniform mat3 basis;
 uniform vec3 center,eye,lens,hub;
 uniform vec4 spin;
 uniform vec3 tilt;
 uniform bool isWheel,loose;
 uniform mat4 pose;
 uniform float base;
 out vec3 color;
 out float facing;
 out vec2 cel;
 vec3 rotateWheel(vec3 p){
   p.yz=mat2(spin.x,spin.y,-spin.y,spin.x)*p.yz;
   p.xz=mat2(spin.z,-spin.w,spin.w,spin.z)*p.xz;
   return p;
 }
 void main(){
   vec3 p=position,n=normal;
   // A loose part has a pose of its own on the car. Nothing shows below its BASE.
   if(loose){
    p=(pose*vec4(p,1.)).xyz;n=normalize(mat3(pose)*n);
    if(p.y<base){p.y=base;n.y=0.;}
   }
   if(isWheel){
    p=hub+rotateWheel(p-hub);
    n=rotateWheel(n);
   }else{
    p.xy+=vec2(p.y-.39,-p.x)*tilt.x;
    n.xy+=vec2(n.y,-n.x)*tilt.x;
    p.yz+=vec2(p.z,.39-p.y)*tilt.z;
    n.yz+=vec2(n.z,-n.y)*tilt.z;
   }
   p.y+=p.z*tilt.y;n.z-=n.y*tilt.y;
   p+=n*ink.x;cel=vec2(0.);
   vec3 v=normalize(eye-p);
   vec3 delta=center+basis*p;
   float depth=delta.z;
   gl_Position=vec4(delta.x*lens.x,delta.y*lens.y+depth*lens.z,1.0008893*depth-.72032,depth);
   // The outline is the same mesh, swollen and moved behind the paintwork.
   if(ink.x>0.){
    gl_Position.z=(1.0008893-.72032/(depth+ink.y))*depth;
    color=vec3(.008,.01,.014);
    // Half a step on a material marks paint on a panel, which has no outline.
    facing=fract(material)>.25?1.:dot(n,v);
    return;
   }
   vec4 mat=palette[int(material)];
   float view=dot(n,v);
   if(view<0.){n=-n;view=-view;}
   facing=mat.w==8.?1.:view;
   vec3 lightDir=vec3(-dot(axis,vec2(.83646,.54802))*.877,.48,dot(axis,vec2(-.54802,.83646))*.877);
   float sun=max(0.,dot(n,lightDir)),edge=pow(1.-min(1.,view),2.);
   float light=.64+.26*n.y+.28*sun+.08*n.x;
   vec3 highlight=vec3(0.);
   if(mat.w==4.||mat.w==8.){light=1.;}
   else if(mat.w==0.||mat.w==5.){light+=edge*(mat.w==5.?.18:.54);}
   else if(mat.w==6.){
    float glint=pow(max(0.,dot(2.*view*n-v,lightDir)),6.);
    light=.80+.25*n.y+.24*sun;
    highlight=edge*vec3(12.,15.,19.)+glint*vec3(7.,6.,7.);
   }
   else if(mat.w==7.){light=1.;cel=vec2(.52*n.y+.42*view+.2*dot(n,lightDir),1.);}
   else{
    vec3 r=2.*view*n-v;
    float align=clamp(dot(r,lightDir),0.,1.);
    float spec=pow(align,64.)*170.+pow(align,8.)*24.;
    float band=max(0.,1.-abs(r.y-.23)*4.);
    float glow=max(0.,.45+.55*dot(r.xz,vec2(-axis.x,axis.y)))*band;
    float stripe=max(0.,1.-abs(r.y-.36)*6.);
    if(mat.w==2.){
     light=.85;
     float amount=1.+edge*13.+max(0.,r.y)*2.4+11.*max(0.,1.-abs(r.x+.47-r.y*.37)*6.);
     highlight=amount*vec3(.97,.91,1.)+glow*vec3(15.,9.,10.)+spec*vec3(.1,.09,.1);
    }else if(mat.w==3.){
     light=.53+.21*n.y+.29*sun+.14*r.y;
     highlight=(25.*edge+spec*.79+band*43.)*vec3(1.,.93,1.03);
    }else{
     float streak=max(0.,1.-abs(r.x+.45-r.y*.24)*5.)*max(0.,r.y+.18);
     float k=spec*.66+edge*edge*40.+glow*31.+stripe*14.+streak*17.;
     light=.71+.18*n.y+.21*sun+.04*n.x+.07*max(0.,r.y);
     highlight=k*vec3(1.,.54,.57)+edge*vec3(21.,4.,6.)+max(0.,r.y)*vec3(0.,3.,4.);
     if(p.z< -1.34&&p.y<1.018&&p.y>.72&&abs(p.x)<.96)
      light*=1.-.54*max(0.,1.-abs(p.z+1.8)*3.5)*max(0.,1.-abs(p.y-.916)*6.);
    }
   }
   color=(mat.rgb*light+highlight)/255.;
 }`)
 shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec3 color;
 in float facing;
 in vec2 cel;
 uniform vec2 ink;
 uniform float flash;
 out vec4 result;
 void main(){
  // Only the far side of the swollen mesh shows, as a line at each silhouette.
  if(ink.x>0.){
   if(facing>.06)discard;
   result=vec4(mix(color,vec3(1.),flash),1.);return;
  }
  // Cartoon paint has three flat tones: its own, a rich shade and a pale light.
  vec3 shade=color*(.60+.33*color),pale=color+(1.-color)*.27*min(1.,1.6*max(color.r,max(color.g,color.b)));
  vec3 tone=mix(mix(shade,color,smoothstep(.13,.17,cel.x)),pale,smoothstep(.80,.84,cel.x));
  vec3 paint=mix(color,tone,cel.y)*mix(.35,1.,smoothstep(.01,.09,facing));
  result=vec4(mix(paint,vec3(1.),flash),1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const uniform={}
 for(let key of ['basis','axis','center','eye','lens','hub','spin','tilt','isWheel','loose','pose','base','ink','flash'])uniform[key]=gl.getUniformLocation(program,key)
 const palette=gl.getUniformLocation(program,'palette[0]')
 function upload({data,indices}){
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  for(let i=0;i<3;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,i*12)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return ()=>{gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)}
 }
 const cars=models.map(parts=>({
  paints:new Float32Array(parts.paints.flat()),ink:parts.ink,
  body:['shell','nose','tail','hood','belly'].filter(name=>parts[name]).map(name=>upload(parts[name])),
  wheels:parts.wheels.map(w=>({draw:upload(w.mesh),line:w.line&&upload(w.line),front:w.front,still:w.still,hub:[w.x,w.y,w.z]}))
 }))
 // A car may bring PAINTS of its own, which is how lights go on and off.
 const flat=new WeakMap()
 function own(paints){
  if(!flat.has(paints))flat.set(paints,new Float32Array(paints.flat()))
  return flat.get(paints)
 }
 return (cam,car)=>{
  const {ink,body,wheels}=cars[car.model],paints=car.paints?own(car.paints):cars[car.model].paints
  const {center,eye,basis,grade}=modules.frame.vehicle(cam,car),a=car.heading
  gl.useProgram(program)
  gl.uniform4fv(palette,paints)
  gl.uniform1f(uniform.flash,car.flash||0)
  gl.uniform1i(uniform.loose,car.pose?1:0)
  if(car.pose){gl.uniformMatrix4fv(uniform.pose,false,car.pose);gl.uniform1f(uniform.base,car.base)}
  gl.uniformMatrix3fv(uniform.basis,false,basis)
  gl.uniform2f(uniform.axis,Math.sin(a),Math.cos(a))
  gl.uniform3fv(uniform.eye,eye)
  gl.uniform3fv(uniform.center,center)
  gl.uniform3f(uniform.lens,cam.f*2/cam.w,cam.f*2/cam.h,1-cam.horizon*2/cam.h)
  gl.uniform3f(uniform.tilt,car.roll,grade,car.pitch)
  for(const [width,depth] of ink?[[0,0],ink]:[[0,0]]){
   gl.uniform2f(uniform.ink,width,depth)
   gl.uniform1i(uniform.isWheel,0)
   for(let draw of body)draw()
   gl.uniform1i(uniform.isWheel,1)
   for(let w of wheels){
    // Brakes steer with their wheel but do not turn with it.
    const rotation=w.still?0:car.travel/w.hub[1],turn=w.front?car.steer:0
    gl.uniform3fv(uniform.hub,w.hub)
    gl.uniform4f(uniform.spin,Math.cos(rotation),Math.sin(rotation),Math.cos(turn),Math.sin(turn))
    w.draw()
    if(width&&w.line)w.line()
   }
  }
  gl.bindVertexArray(null)
 }
}

return {carsGL}
})();
