'use strict'
modules.renderer=(()=>{
const {hornRadius,clamp,road,lapLength,smoking,gap,shielded,shieldRadius,shieldHeight,circleOwner,ringRadius,lie,spread,wetness,aim,landing,pull,plunge,swell,settle,raising,floating,bubbleSize,presence,beacon,chaserWarning,signRadius,erected,shining,dwell,solidity,rolls}=modules.race
const {makeWorld}=modules.city
const {surface}=modules.frame
const {sugar,neon}=modules.race
const {raster,opacity,stamp}=modules.raster
const {poly,makeSky,random}=modules.scenery
const {createCars}=modules.motor
const {createCoupe}=modules.coupe
const {createHalo}=modules.halo
const {createBloom,flower}=modules.bloom
const {createTurtle}=modules.turtle
const {createCloud}=modules.cloud
const {createRaider}=modules.raider
const {createGraphite}=modules.graphite
const {createCardboard}=modules.cardboard
const {createHotrod}=modules.hotrod
const {createClockwork}=modules.clockwork
const {createTusker}=modules.tusker
const {createPolice}=modules.police
const {createCart}=modules.cart
const {createSword,crown}=modules.blade
const {createMissile}=modules.missile
const {createSignal}=modules.signal
const {createStopSign}=modules.stopsign
const {createCone}=modules.cone
const {createHorn}=modules.horn
const {createWheel}=modules.wheel
const {measure,enclose}=modules.hitbox
const {draw:drawBubble,drawMark,prepare:prepareBubbles}=modules.bubble
// Every car in the draw. A driver's MODEL is an index into this list. PIPES
// are the exhausts on the right of the cars that have them, and JET the colours
// of their fire if it is not orange. The others have a GLOW instead, the colour of
// the light under them. STREAKS are the colours of its speed lines:
// the dominant colour of the car, then a glint. A car with a HOVER outline flies.
const garage=[createCoupe(),createHalo(),createBloom(),createTurtle(),createCloud(),createRaider(),createGraphite(),createCardboard(),createHotrod(),createClockwork(),createTusker()],drawCar=createCars()
// Cars that both painters know but no racer gets: the draw, the rivals and the cards
// on Home all pick from the garage alone.
const fleet=[createPolice(),createCart()]
for(const car of [...garage,...fleet])car.hitbox=measure(car)
// The sword is drawn like a car. It stands in the road at full size and shrinks
// as a car takes it along.
const sword=createSword(),carried=.62
sword.extent=[[-sword.wide-.05,sword.wide+.05],[-sword.tip,sword.top],[-.2,.2]]
for(const car of [...garage,...fleet])car.crown=crown(car)
// So are the missile, the stop sign and the traffic light. Both car painters get the sword and
// the missile after the cars, then the fleet, which has the shopping cart in it, the sign, the
// light and the traffic cone. The face
// of the sign looks back down the road at whoever comes up to it, and so does the side of the cone
// that its drawing shows. The bulb horn sits inside the glass of a carried bubble. The car wheel
// also rides in a bubble. The cone and the wheel bring their own shadow.
const missile=createMissile(),sign=createStopSign(),signal=createSignal(),cone=createCone(),horn=createHorn(),wheel=createWheel(),models=[...garage,sword,missile,...fleet,sign,signal,cone,horn,wheel]
// The Racer Chaser drives the police wagon. PATROL is its place among the models, and PLACARD
// that of the stop sign, LANTERN that of the traffic light, PYLON that of the traffic cone and
// TROLLEY that of the shopping cart.
const [wagon,cart]=fleet,patrol=models.indexOf(wagon),trolley=models.indexOf(cart),placard=models.indexOf(sign),lantern=models.indexOf(signal),pylon=models.indexOf(cone)
for(const m of [missile,horn])m.extent=[m.half[0]+.13,m.height,m.half[1]+.14].map(d=>[-d,d])
// Every car is taller than the lower edge of its plate, so all of it is in the way.
sign.hitbox=measure(sign)
sign.extent=[[-sign.half[0]-.05,sign.half[0]+.05],[-.02,sign.height+.05],[-sign.half[1]-.05,sign.half[1]+.05]]
cone.hitbox=enclose(cone.outline)
cone.extent=[[-cone.half[0],cone.half[0]],[0,cone.height],[-cone.half[1],cone.half[1]]]
wheel.extent=[[-wheel.half[0]-.05,wheel.half[0]+.05],[-.02,wheel.height+.05],[-wheel.half[1]-.05,wheel.half[1]+.05]]
const sin=Math.sin,cos=Math.cos
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function camera(w,h,r,inspect,zoom){
 const p=r.player,t=surface(p),a=w/h,candy=r.circuit==='sugar',night=r.circuit==='neon'
 // The grid camera settles into the chase view before launch. Its orbit
 // only changes the eye position, never the car's heading.
 const k=reduced.matches?0:clamp((-r.time-.13)/2.87,0,1)
 const arc=k*k*(3-2*k),show=inspect==null?0:Math.min(1,Math.abs(inspect)*2.5)
 // Widen the lens and pull the chase camera back without moving the horizon.
 const lens=Math.min(.94*h,1.19*w),f=lens*(1-.12*zoom)
 const seg=(p.s+lapLength)%lapLength
 const panorama=r.circuit==='kumo'
  ?.5+.5*clamp(Math.min((seg-1050)/260,(2360-seg)/260),0,1)
  :night?.52+.48*clamp(Math.min(seg-neon.tower+130,neon.edge+360-seg)/110,0,1)
  :candy?.4+.6*clamp(Math.min(seg-sugar.ramp+100,sugar.shore+180-seg)/85,0,1)
  :r.circuit==='desert'?modules.desert.panorama(seg)
  :clamp(Math.min((seg-715)/115,(1300-seg)/115),0,1)
 const distance=2.15+panorama*1.75+lens*Math.max(5.25/h,4.04/w)+arc*clamp(3.45-2.45*a,.23,1.6)+show*(a<1?1.25:0)+.55*zoom
 // Look over the roof of the tall truck once the chase view settles. An
 // upright screen is already high enough.
 const rise=(1-arc)*(1-show)*clamp(1.7*a-1,0,1)*Math.max(0,garage[p.model].height-1.7)*.2
 const drop=.40+rise+panorama*.065-arc*(a<1?.071:.093)
 const elevation=(distance-2.15)*(drop*h/f)
 // Look where the car is going rather than along the road, so the view turns
 // with every corner. See drive() for how the view trails the car. An upright
 // screen is narrow, so it turns less to keep the road ahead in sight.
 const off=Math.atan2(sin(p.view-t.angle),cos(p.view-t.angle))*(.62+.30*clamp(a*1.4-.8,0,1))
 let yaw=t.angle+off-arc*clamp(.115+(a-.8)*.32,.084,.327)
 // A car crawling over the lip can fall almost straight down. Bring
 // the eye around to the open side before it would enter the cliff.
 if(candy&&p.air&&seg<sugar.lip+1.6*distance){
  const fall=reduced.matches?Number(p.vy<0):clamp(-p.vy/9,0,1)
  const side=1.73*(1-(seg-sugar.lip)/(1.6*distance))
  yaw+=(side-off)*fall*fall*(3-2*fall)
 }
 // Look beyond the lip, then down towards the receiving deck. A low
 // camera following the ramp pitch would lose the landing behind the car.
 const grade=p.air&&!night?-.24*clamp(Math.abs(p.lift)/10,0,1)-.32*clamp(-p.lift/15,0,1)
  :candy&&seg>=sugar.ramp&&seg<=sugar.lip?t.grade*clamp((sugar.lip-seg)/42,0,1):t.grade*cos(off)
 const cy=cos(yaw),sy=sin(yaw)
 const horizon=(.831-drop)*h+f*grade+h*(.0007*sin(p.s*1.3)*p.v/61+.006*r.shake*sin(p.s*1.8))
 const follow=a<1?.874+.066*clamp((Math.abs(p.x)-3.5)/3,0,1):.84
 const lane=night?neon.junction(seg)?.center||0:candy?sugar.fork(seg)?.center||0:0
 const center=p.air?p.x:clamp(p.x,-lane,lane)
 const lateral=center+clamp((p.x-center)*(follow+(1-follow)*show),-7.15,7.15)
 const slide=arc*(1-show)*clamp(1.57-.82*a,.53,.82)
 const offset=lateral-sin(yaw-t.angle)*distance+cos(yaw-t.angle)*slide
 const limit=p.air?0:clamp(offset,center-7.64,center+7.64)-offset
 const x=t.x+t.cos*(lateral+limit)-sy*distance+cy*slide
 // Look a little farther down than the car during the rooftop drop.
 const loop=night&&p.air?t.loop*1.5:t.loop||0,C=cos(loop),S=sin(loop)
 const [,y,z]=modules.frame.position(night&&p.air?{...t,loop}:t,x,t.h+elevation-distance*grade,t.z-t.sin*(lateral+limit)-cy*distance-sy*slide)
 function project(wx,wy,wz,base){
  if(base?.loop)[wx,wy,wz]=modules.frame.position(base,wx,wy,wz)
  const dx=wx-x,dz=C*(wz-z)-S*(wy-y),dy=C*(wy-y)+S*(wz-z),depth=dz*cy+dx*sy
  const scale=f/Math.max(.12,depth)
  return [w*.5+(dx*cy-dz*sy)*scale,horizon-dy*scale,scale,depth]
 }
 function locate(s,l,height=0){
  const t=road(s)
  return project(t.x+t.cos*l,t.h+height,t.z-t.sin*l,t)
 }
 const {tunnelStart,tunnelEnd}=r.circuit==='desert'?modules.desert:modules.city
 return {project,locate,distance,x,y,z,yaw,horizon,w,h,f,loop,C,S,kumo:r.circuit==='kumo',candy,night,tunnelStart,tunnelEnd}
}
// A tag is a screen overlay. Check the line to the roof against the
// intervening deck and tunnel so the label cannot reveal a hidden rival.
function visibleRoof(cam,p,c,delta,roof=garage[c.model].height-.21){
 if(delta<20||cam.loop||road(c.s).loop)return true
 const t=surface(c),dx=t.x+t.cos*c.x-cam.x,dz=t.z-t.sin*c.x-cam.z
 for(let i=0;i<delta-2;i+=2){
  const s=p.s+i,b=road(s)
  const a=((b.x-cam.x)*b.sin+(b.z-cam.z)*b.cos)/(dx*b.sin+dz*b.cos)
  if(a<=0||a>=1)continue
  const meter=(s+lapLength)%lapLength
  if(cam.candy&&meter>sugar.lip&&meter<sugar.shore)continue
  const height=cam.y+(t.h+roof-cam.y)*a-b.h
  if(height<=0)return false
  const x=Math.abs((cam.x+a*dx-b.x)*b.cos-(cam.z+a*dz-b.z)*b.sin)
  if(cam.night){
   const branch=neon.junction(meter)
   if(height<.84&&(x>(branch?.outer??8.22)||x<branch?.inner))return false
  }else if(cam.candy){
   if(height<.84&&(x>sugar.verge(meter)||x<sugar.fork(meter)?.inner))return false
  }else if(x>8.39&&(height<.84||!cam.kumo&&meter>=cam.tunnelStart&&meter<=cam.tunnelEnd||x>11))return false
 }
 return true
}
// Tapered streaks run from the vanishing point toward the screen edges.
// Keep the centre clear and use race time so they freeze with the game.
const rng=random(731)
const streaks=Array.from({length:76},(_,i)=>{
 const edge=i%4
 return {x:edge<2?edge:rng(),y:edge<2?rng():edge-2,
  phase:rng(),rate:1.6+1.8*rng(),length:.09+.17*rng(),width:.002+.007*rng()}
})
function speedLines(g,cam,time,strength,[main,glint]){
 const {w,h,horizon}=cam
 const glow=g.createLinearGradient(0,0,w,0)
 glow.addColorStop(0,main+'55');glow.addColorStop(.14,main+'00')
 glow.addColorStop(.86,main+'00');glow.addColorStop(1,main+'55')
 g.globalAlpha=strength;g.fillStyle=glow;g.fillRect(0,0,w,h)
 g.translate(w/2,horizon)
 for(const [i,s] of streaks.entries()){
  const t=(s.phase+time*s.rate)%1
  const x=(s.x-.5)*w,y=s.y*h-horizon
  const start=.60+.46*t,end=start+s.length
  const k=s.width*Math.min(w,h)*(.4+.6*t)/Math.hypot(x,y)
  g.globalAlpha=strength*.72*sin(Math.PI*t)
  poly(g,i%3?main:glint,x*start,y*start,x*end-y*k,y*end+x*k,x*end+y*k,y*end-x*k)
 }
}
// Warm light on the paint and asphalt. Stretch the same soft falloff for
// the pool under the car, the flame roots and the flash of an impact.
function glow(g,x,y,w,h,alpha,tones=[[0,'#ffad38'],[.38,'#ff4c08a0'],[1,'#ff230000']],mode='lighter'){
 g.save()
 g.translate(x,y);g.scale(w,h)
 const light=g.createRadialGradient(0,0,0,0,0,1)
 for(const [at,tone] of tones)light.addColorStop(at,tone)
 g.globalCompositeOperation=mode;g.globalAlpha*=alpha
 g.fillStyle=light;g.fillRect(-1,-1,2,2)
 g.restore()
}

// Anchor the flames to the roof, flanks and rear valance. The centre of
// the rear window and the stripes stay visible through the fire.
const flames=[]
for(const side of [-1,1]){
 for(let i=0;i<8;i++)flames.push([side*(.05+.087*i),1.43-.003*i*i,-.18,.5+.038*i+.18*cos(i*3.3),.1])
 for(let i=0;i<14;i++)flames.push([side*(1.05+.055*sin(i*2)),.89-.046*i,1.15-.24*i,1.18+.43*cos(i*1.63),.157])
 for(let i=0;i<5;i++)flames.push([side*(.54+.105*i),.24+.025*cos(i*5),-2.15,.25+.024*i*i,.1])
}
// A small heat map shared by both renderers. Two layers of noise moving
// upwards at different speeds curl the edges and break up the flame tips.
let texture
function heatMap(){
 if(texture)return texture
 const n=224,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const ctx=canvas.getContext('2d'),image=ctx.createImageData(n,n)
 const field=new Float32Array(n*n),noise=new Float32Array(128*128)
 const rng=random(405)
 for(const step of [16,8,4,2]){
  const cells=128/step,values=Array.from({length:cells*cells},()=>rng()*2-1)
  const at=(x,y)=>values[(y%cells)*cells+(x%cells)]
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   const i=Math.floor(x/step),j=Math.floor(y/step),u=x/step-i,v=y/step-j
   noise[y*128+x]+=Math.sqrt(step)*.25*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v)
  }
 }
 // Merge the heat of overlapping plumes before colouring the flame.
 function stamp(x,y,rad,heat){
  const left=Math.max(0,Math.floor(x-rad)),right=Math.min(n,x+rad)
  const bottom=Math.min(n,y+rad),falloff=1/(rad*rad)
  for(let row=Math.max(0,Math.floor(y-rad));row<bottom;row++){
   const t=heat-(row-y)**2*falloff
   for(let col=left;col<right;col++){
    const p=row*n+col
    field[p]=Math.max(field[p],t-(col-x)**2*falloff)
   }
  }
 }
 function draw(g,cx,cy,size,time){
  const data=image.data,scroll=Math.floor(time*86),drift=Math.floor(time*52)
  for(let y=0;y<n;y++){
   const row=((y+scroll)&127)*128,next=((y+drift)&127)*128
   for(let x=0;x<n;x++){
    const i=(y*n+x)*4,a=noise[row+(x&127)],b=noise[next+((x+56)&127)]
    const u=Math.round(x+4*a+2*b),v=Math.round(y+2*b)
    const base=u>=0&&u<n&&v>=0&&v<n?field[v*n+u]:0
    if(!base){data[i+3]=0;continue}
    const heat=base+.32*b+.19*a
    data[i]=255;data[i+1]=(heat-.25)*380;data[i+2]=(heat-.94)*565
    data[i+3]=Math.min(base*1150,(heat-.13)*750)
   }
  }
  ctx.putImageData(image,0,0)
  g.drawImage(canvas,cx-size/2,cy-size/2,size,size)
  field.fill(0)
 }
 texture={n,stamp,draw}
 return texture
}
function fire(g,cam,p,time,strength){
 const t=surface(p),hs=sin(p.heading),hc=cos(p.heading),pitch=p.pitch+t.grade*cos(p.heading-t.angle)
 const wind=clamp(p.v/modules.race.topSpeed,0,1),clock=reduced.matches?0:time
 function at(x,y,z,back=0){
  return cam.project(t.x+t.cos*p.x+hc*x+hs*z-sin(p.course)*back,t.h+y-x*p.roll+z*pitch-t.grade*back,
   t.z-t.sin*p.x-hs*x+hc*z-cos(p.course)*back,t)
 }
 g.save()
 g.globalAlpha=strength
 const [tx,ty,k]=at(0,.05,-2.1)
 glow(g,tx,ty,2.1*k,.5*k,.68)
 for(const side of [-1,1]){
  const [x,y]=at(side,.8,-1.7)
  glow(g,x,y,.95*k,1.16*k,.96)
 }
 const [x,y]=at(0,1.45,-.25)
 glow(g,x,y,1.3*k,.68*k,.65)
 // Flames rise off the body and trail the direction of travel in a slide.
 const {n,stamp,draw}=heatMap(),[cx,cy,scale]=at(0,1,-.85),unit=34/scale
 flames.forEach(([a,b,z,h,w],i)=>{
  const beat=clock*(8+i%5)+i*2.4
  const height=h*strength*(1+.21*sin(beat)+.15*sin(1.71*beat))
  const steps=Math.ceil(9*height)
  for(let j=0;j<=steps;j++){
   const f=j/steps,rise=f*height
   const [x,y,s]=at(a+rise*(Math.sign(a)*.2+.1*sin(beat-f*5)),b+rise,z,rise*wind*.63)
   stamp((x-cx)*unit+n/2,(y-cy)*unit+n/2,w*s*unit*(1.65-.54*f),1.05-.94*f)
  }
 })
 draw(g,cx,cy,n/unit,clock)
 if(!reduced.matches)for(let i=0;i<78;i++){
  const [a,b,z]=flames[i*17%flames.length],side=Math.sign(a),age=(time*(1.3+.37*(i%5))+i*.617)%1
  const [x,y,k]=at(a+side*age*(.5+.7*sin(i*3.3)+.4*wind),b+age*(1.6+.95*cos(i*2.4)),z,age*wind*1.55)
  const w=k*.019*sin(Math.PI*age),dx=side*w*(1+wind*2),dy=w*(2.3+1.7*sin(i))
  poly(g,i%3?'#ffea69':'#ff7522',x-w,y,x+dx,y-dy,x+w,y,x-dx*.55,y+dy*.55)
 }
 g.restore()
}

// Echo the plates of the turtle's shell. The hexagons narrow as they
// curve away from the eye, and fade out in the middle of the driver's view.
let plates
function shieldPlates(){
 if(plates)return plates
 plates=new Path2D()
 const size=.22
 for(let i=-5;i<=5;i++)for(let j=-4;j<=4;j++){
  const x=i*1.5*size,y=(j+.5*(i%2))*Math.sqrt(3)*size
  const d=Math.hypot(x,y)
  if(d<.5||d>1.48)continue
  for(let k=0;k<6;k++){
   const a=k*Math.PI/3,u=x+size*.93*cos(a),v=y+size*.93*sin(a)
   const r=Math.hypot(u,v),s=sin(Math.min(r,Math.PI/2))/r
   if(k)plates.lineTo(u*s,v*s)
   else plates.moveTo(u*s,v*s)
  }
  plates.closePath()
 }
 return plates
}
// Project the silhouette of the sphere, then follow its intersection with
// the road across the front. Both renderers use the same translucent shell.
function shield(g,cam,c,time,strength){
 const R=shieldRadius,h=shieldHeight,t=surface(c),x=t.x+t.cos*c.x,z=t.z-t.sin*c.x
 const [cx,cy,,depth]=cam.locate(c.s,c.x,h+(c.lift||0))
 if(depth<=R+.5)return
 const [,y,zEye]=modules.frame.position({...t,loop:-t.loop},cam.x,cam.y,cam.z)
 const dx=cam.x-x,dz=zEye-z,d=Math.hypot(dx,dz),rise=y-t.h-h-t.grade*(dx*t.sin+dz*t.cos)
 const dist=Math.hypot(d,rise),k=(R/dist)**2,r=R*Math.sqrt(1-k)
 // Coordinates across the view, above the centre and towards the camera.
 const rim=new Path2D()
 function point(a,y,b){
  const u=(dx*b-dz*a)/d,v=(dz*b+dx*a)/d
  const [px,py]=cam.project(x+u,t.h+h+y+t.grade*(u*t.sin+v*t.cos),z+v,t)
  rim.lineTo(px,py)
 }
 // The points where a ray from the eye just grazes the sphere form a circle.
 const end=Math.acos(clamp((-h-k*rise)*dist/(r*d),-1,1))
 for(let i=-48;i<=48;i++){
  const a=end*i/48
  point(r*sin(a),k*rise+r*cos(a)*d/dist,k*d-r*cos(a)*rise/dist)
 }
 if(end<Math.PI){
  const base=Math.sqrt(R*R-h*h),angle=Math.atan2(r*sin(end),k*d-r*cos(end)*rise/dist)
  for(let i=15;i>-16;i--)point(base*sin(angle*i/16),-h,base*cos(angle*i/16))
 }
 rim.closePath()
 const scale=1/(1-(R/depth)**2),size=cam.f*R*Math.sqrt(scale)/depth
 const u=cam.w/2+(cx-cam.w/2)*scale,v=cam.horizon+(cy-cam.horizon)*scale
 const pulse=reduced.matches?0:sin(time*3)
 g.save()
 g.globalAlpha=strength*clamp((depth-R-.5)/2,0,1)*(.94+.06*pulse)
 const glass=g.createRadialGradient(u,v,0,u,v,size)
 glass.addColorStop(0,'#32ff8309');glass.addColorStop(.58,'#08ed7418')
 glass.addColorStop(.84,'#05e87042');glass.addColorStop(.97,'#34ff7885');glass.addColorStop(1,'#a5ff9ec2')
 g.fillStyle=glass;g.fill(rim)
 g.lineJoin='round'
 for(const [width,tint] of [[.085,'#04ff622d'],[.038,'#00d751aa'],[.014,'#afff8a'],[.005,'#f0fff2']]){
  g.lineWidth=Math.max(.7,size*width);g.strokeStyle=tint;g.stroke(rim)
 }
 // Reflected sky on the shoulder of the bubble. Leave the road ahead clear.
 if(size>25){
  g.clip(rim)
  g.translate(u,v);g.scale(size,size)
  const seams=g.createRadialGradient(0,0,.58,0,0,1)
  seams.addColorStop(0,'#aaffb700');seams.addColorStop(.78,'#bcffbc69');seams.addColorStop(1,'#72ff7e20')
  g.strokeStyle=seams;g.lineWidth=.006;g.stroke(shieldPlates())
  g.rotate(.06*pulse)
  for(const [x,y,w,b,a,color] of [[-.57,-.66,.25,.046,-.72,'#e2ffecbb'],[-.8,-.41,.055,.034,-1.1,'#ffffffc9'],[.83,.15,.027,.2,.22,'#bcffb985']]){
   g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,b,a,0,2*Math.PI);g.fill()
  }
 }
 g.restore()
}

// Project the circle onto the road before either renderer draws the cars.
// Clip it at the rails and sample the hill under each point on the rim. TONES are those of
// the ground, the rim and its light edge, the middle and the ripple. That of a stop sign has
// the red and the white of its plate.
const rings={bloom:['#ff168456','#ff2789','#ffd3ec','#ff81c5','#ffcae7'],drain:['#9b531d85','#864618','#ffdb9e','#d99a4c','#ffdeac'],sign:['#eb0707b8','#eb0707','#fff','#ff4b3e','#ff4b3e']}
function roadEdge(cam,s){
 const d=(s+lapLength)%lapLength
 return cam.night?neon.junction(d)?.outer??8.22:cam.candy?sugar.verge(d):8.22
}
function roadRing(g,cam,c,time,tones=rings[c.ultimate],size=ringRadius){
 if(c.air)return
 const [ground,edge,light,middle,ripple]=tones
 g.save()
 g.beginPath()
 const limit=size+3
 for(const side of [-1,1])for(let i=-limit;i<=limit;i++){
  const s=c.s+i*side,branch=cam.night&&neon.junction((s+lapLength)%lapLength)
  const inner=branch?.inner&&c.x*side<0
  const [u,v]=cam.locate(s,side*(inner?-branch.inner:roadEdge(cam,s)))
  g.lineTo(u,v)
 }
 g.closePath();g.clip()
 function circle(radius){
  const p=new Path2D()
  for(let i=0;i<120;i++){
   const angle=i*Math.PI/60,along=radius*cos(angle),across=radius*sin(angle)
   const [u,v]=cam.locate(c.s+along,c.x+across)
   p.lineTo(u,v)
  }
  p.closePath()
  return p
 }
 const rim=circle(size),scale=cam.f/Math.max(8,cam.locate(c.s,c.x)[3])
 g.fillStyle=ground;g.fill(rim)
 g.strokeStyle=edge;g.lineWidth=Math.max(3,scale*.125);g.stroke(rim)
 g.strokeStyle=light;g.lineWidth=Math.max(1,scale*.035);g.stroke(rim)
 // The chase camera is often inside the circle. A ripple starts under the
 // wheels and runs out to the edge, so the driver can see where it begins.
 const wave=reduced.matches?.35:time%1.6/1.6
 g.strokeStyle=middle;g.lineWidth=scale*.08;g.stroke(circle(size/4))
 g.globalAlpha*=1-wave;g.strokeStyle=ripple;g.lineWidth=scale*.055
 g.stroke(circle(size/4+.75*size*wave))
 g.restore()
}

// The sword stands upright with its middle at the origin. GRIP is the point on the
// blade, in metres below the middle, that goes to X, Y, Z.
function pose([x,y,z],size,grip=0,spin=0,lean=0,tilt=0){
 const a=cos(spin),b=sin(spin),c=cos(lean),d=sin(lean),e=cos(tilt),f=sin(tilt)
 const turn=(u,v,w)=>{
  const V=v*e-w*f,W=v*f+w*e,U=u*c-V*d
  return [U*a+W*b,u*d+V*c,W*a-U*b].map(n=>n*size)
 }
 const [p,q,s]=turn(0,grip,0)
 return new Float32Array([...turn(1,0,0),0,...turn(0,1,0),0,...turn(0,0,1),0,x+p,y+q,z+s,1])
}
const ease=k=>k*k*(3-2*k)
// Where the sword is and how it moves, on the car C that has it or on the road.
// Race time drives all of it.
function placeSword(r,c){
 const b=r.sword,gone=b.goneAt?clamp((r.time-b.goneAt)/b.fade,0,1):0,now=b.goneAt||r.time
 const look={model:models.indexOf(sword),flash:0,base:-.02,cut:-.02}
 if(c){
  const [roof,saddle]=garage[c.model].crown,deep=Math.min(1.25,roof-.3),grip=sword.tip-deep/carried,own=b.holder===b.by
  const t=now-b.takenAt,time=own?plunge:pull,since=t-time,shake=since>0?Math.exp(-6*since)*sin(38*since):0
  if(since>=0||own){
   // It drops out of the sky, or it is in already.
   const k=clamp(t/time,0,1),lift=own?8*(1-k*k):0
   look.pose=pose([0,roof+lift,saddle],carried,grip,own?6*(1-k):0,.13+.07*shake,-.16+.05*shake)
   look.base=.3;look.cut=roof-.03
  }else{
   // Out of the road, round and up over the roof, then straight down.
   const up=ease(clamp(t/(.5*time),0,1)),down=clamp((t/time-.78)/.22,0,1)**2,lift=(deep+.45)*(1-down)+.08*sin(9*t)*(1-down)
   const mix=(a,b)=>a+(b-a)*up
   look.pose=pose([mix(b.across,0),mix(0,roof+lift),mix(b.along,saddle)],mix(1,carried),mix(0,grip),(b.turn||0)*(1-up)+4*Math.PI*ease(clamp(t/(.8*time),0,1)),.13*down,-.16*down)
   look.flash=.75*clamp(1-t/.16,0,1);look.cut=down?roof-.03:-.02
   if(down)look.base=.3
  }
  Object.assign(look,{s:c.s,x:c.x,heading:c.heading,roll:c.roll,pitch:c.pitch,float:c.float,rumble:c.rumble,air:c.air,lift:c.lift,vy:c.vy,v:c.v})
 }else{
  const t=now-b.born,fall=clamp(t/landing,0,1),since=t-landing
  look.pose=pose([0,6*(1-fall*fall),0],1,0,0,since>0?.07*Math.exp(-5*since)*sin(34*since):0)
  Object.assign(look,{s:b.s,x:b.x,heading:b.turn,roll:0,pitch:0,float:0,rumble:0})
 }
 if(gone){look.flash=Math.min(1,gone*3);look.alpha=1-gone;look.pose[13]+=1.6*gone}
 return look
}
// A closed line on the road around a point, following the hill under it.
function loop(cam,c,radius,n=60){
 const p=new Path2D()
 for(let i=0;i<n;i++){
  const angle=i*2*Math.PI/n,along=radius*cos(angle),across=radius*sin(angle)
  const [u,v]=cam.locate(c.s+along,c.x+across)
  p.lineTo(u,v)
 }
 p.closePath()
 return p
}
// The yellow circle where the sword will land. It is a clock face: twelve marks and
// a hand that goes round. Once the sword stands there, the circle closes on it.
const markRadius=2.3
function mark(g,cam,c,time,shrink=0){
 const size=markRadius*(1-.55*ease(shrink)),scale=cam.f/Math.max(3,cam.locate(c.s,c.x)[3])
 const at=(radius,angle)=>{
  const along=radius*cos(angle),across=radius*sin(angle)
  return cam.locate(c.s+along,c.x+across)
 }
 const ray=(from,to,angle,w)=>{
  const a=at(from,angle-w/from),b=at(from,angle+w/from),c=at(to,angle+w/to),d=at(to,angle-w/to)
  poly(g,g.fillStyle,a[0],a[1],b[0],b[1],c[0],c[1],d[0],d[1])
 }
 const beat=reduced.matches?.5:.5+.5*sin(time*9),rim=loop(cam,c,size)
 g.save()
 g.fillStyle='#ffd400'+(shrink?'2e':'4a');g.fill(rim)
 g.lineJoin='round'
 for(const [width,tint] of [[.42,'#ffc80040'],[.2,'#6b4300'],[.13,'#ffd90a'],[.045,'#fffbd0']]){g.lineWidth=Math.max(1,scale*width);g.strokeStyle=tint;g.stroke(rim)}
 g.fillStyle='#ffe53a'
 for(let i=0;i<12;i++)ray(size*(i%3?.8:.7),size*.92,i*Math.PI/6,i%3?.035:.07)
 if(!shrink){
  ray(.12,size*.62,reduced.matches?0:time*7,.06)
  g.globalAlpha=1-beat;g.lineWidth=Math.max(1,scale*.06);g.strokeStyle='#fff3a0';g.stroke(loop(cam,c,size*(1+.3*beat)))
 }
 g.restore()
}
// Golden stars fly out from a point in the car's own frame, or from the road.
function stars(g,cam,c,[x,y,z],age,life,{n=22,speed=3,up=2,fall=5,size=.13,seed=0,swirl=0}={}){
 if(age<0||age>=life)return
 const t=surface(c),hs=sin(c.heading),hc=cos(c.heading),grade=t.grade*cos(c.heading-t.angle)
 g.save()
 for(let i=0;i<n;i++){
  const late=swirl?i/n*.5*life:0,a=age-late
  if(a<=0)continue
  const f=a/(life-late),angle=i*2.4+seed+swirl*a,out=swirl?1.25+.2*sin(i*5):speed*a*(.55+.45*sin(i*3.7+seed)),rise=y+a*up*(1+.6*sin(i*4.3))-fall*a*a
  if(rise<.02||f>=1)continue
  const u=x+out*sin(angle),w=z+out*cos(angle)*(swirl?1.6:1)
  const [px,py,k,depth]=cam.project(t.x+t.cos*c.x+hs*w+hc*u,t.h+rise+w*grade,t.z-t.sin*c.x+hc*w-hs*u,t)
  if(depth<1)continue
  const s=Math.min(k,cam.f*.4)*size*(.6+.5*sin(i*7.1)**2)*(1-f)**.6
  g.fillStyle=['#fff8c8','#ffd80f','#ff9f05'][i%3]
  g.beginPath()
  for(let j=0;j<8;j++){const q=j*Math.PI/4+.4*i,m=j%2?s*.34:s;g.lineTo(px+m*sin(q),py-m*cos(q))}
  g.closePath();g.fill()
 }
 g.restore()
}
// Everything that flies about as the sword lands, is taken, goes in and is gone.
function swordEffects(g,cam,r,c){
 if(reduced.matches)return
 const b=r.sword,here=c||{s:b.s,x:b.x,heading:b.turn}
 if(!c)stars(g,cam,here,[0,.1,0],r.time-b.born-landing,.55,{n:26,speed:7,up:4.5,fall:9,size:.17})
 else{
  const own=b.holder===b.by,age=r.time-b.takenAt,time=own?plunge:pull,[roof,saddle]=garage[c.model].crown
  if(!own)stars(g,cam,c,[0,.2,0],age,time,{n:34,up:2.9,fall:0,size:.15,swirl:7})
  stars(g,cam,c,[0,roof,saddle],age-time,.6,{n:28,speed:4.6,up:3.4,fall:8,size:.16,seed:1})
 }
 if(b.goneAt)stars(g,cam,here,[0,c?garage[c.model].crown[0]+.5:1,0],r.time-b.goneAt,b.fade,{n:36,speed:6,up:3,fall:3,size:.2,seed:2})
}

const flowers=[]
function blossom(count){
 return flowers[count]??=flower(count)
}
// K is how much of it shows. The flowers overlap, so they fade as one picture.
let pane
function windscreen(view,w,h,time,k){
 let g=view
 if(k<1){
  pane??=document.createElement('canvas').getContext('2d')
  g=pane
  // Setting the size also wipes it.
  g.canvas.width=w;g.canvas.height=h
 }
 const rng=random(753),step=Math.min(w,h)*.32,t=reduced.matches?0:time
 g.save()
 g.fillStyle='#b5005355';g.fillRect(0,0,w,h)
 // Stagger the rows, then break them up with different sizes and angles.
 // The seed keeps the same flowers on the glass from one frame to the next.
 for(let j=0;j<h/step+1;j++)for(let i=0;i<w/step+1;i++){
  const angle=rng()*Math.PI*2,phase=t+angle
  const x=(i-.5*(j%2)+.28*rng()+.04*sin(phase))*step
  const y=(j+.28*rng()+.04*cos(phase))*step
  const size=step*(1.38+.53*rng())
  g.save()
  g.translate(x,y);g.rotate(angle+.13*sin(phase))
  g.drawImage(blossom(rng()<.5?5:6),-size/2,-size/2,size,size)
  g.restore()
 }
 g.restore()
 if(k<1){view.globalAlpha=k;view.drawImage(g.canvas,0,0);view.globalAlpha=1}
}

// Oil for the software renderer, which paints it flat on the finished road before
// any car. The WebGL road shader draws the same outlines with more shine.
function puddle(g,cam,p){
 const {surface}=cam,u=cos(p.turn)*p.size,v=sin(p.turn)*p.size
 const [cx,cy,,far]=cam.project(p.x,p.y,p.z,p.base)
 if(far>90)return
 // Leave it out if a crest or a wall hides its middle.
 const i=Math.floor(cx*surface.scale),j=Math.floor(cy*surface.scale)
 if(i>=0&&i<surface.width&&j>=0&&j<surface.height&&far>1&&surface.depth[j*surface.width+i]*far>1.08+.08/far)return
 g.save()
 g.globalAlpha=p.wet
 for(const outline of p.outlines){
  const points=outline.map(([a,b])=>{
   const x=a*u+b*v,z=b*u-a*v
   return cam.project(p.x+x,p.y+x*p.slope[0]+z*p.slope[1],p.z+z,p.base)
  }).filter(at=>at[3]>.5)
  if(points.length<3)continue
  g.beginPath()
  for(const [x,y] of points)g.lineTo(x,y)
  g.closePath()
  g.fillStyle='#0b0912';g.fill()
  // The film shows as rings of colour inside the edge.
  const k=cam.f/Math.max(far,1)
  g.save();g.clip()
  for(const [tint,width] of [['#143138',.62],['#372048',.4],['#0b0912',.13]]){g.strokeStyle=tint;g.lineWidth=width*k;g.stroke()}
  g.restore()
 }
 g.restore()
}

// Fire out of an exhaust: orange, yellow and a pale core. AT gives the spot on
// screen that lies D metres along a flame, a share K of the way to its tip, and
// each flame licks to its own beat.
function jets(g,flames,time,strength,size=1,tones=['#ff4f1c','#ffb01f','#fff7cf']){
 for(const [tone,width,reach] of [[0,.135,1],[1,.095,.74],[2,.052,.48]]){
  g.fillStyle=tones[tone];g.beginPath()
  for(const {phase,at,wide=1} of flames){
   const beat=time*47+phase,length=size*reach*strength*(.82+.13*sin(beat)+.09*sin(beat*2.3))
   for(let j=0;j<=24;j++){
    const k=j/24,[x,y,scale,depth]=at(length*k,k)
    if(depth<1)continue
    const radius=scale*size*width*wide*(.72+.9*k)*(1-k)**.7*(.7+.3*strength)
    g.moveTo(x+radius,y);g.arc(x,y,radius,0,Math.PI*2)
   }
  }
  g.fill()
 }
}
// Boost and ultimates show at the back of a car that has exhausts, as fire, and under
// any other, as a light on the road. FLAME says how strongly. Both fade as a car passes
// the camera.
const lit=c=>c.flame>.05&&!c.respawnAt
const passing=(cam,c)=>clamp((cam.locate(c.s-2.2,c.x)[3]-1.5)/2,0,1)
function tailpipes(g,cam,c,time){
 const {pipes,jet,pipeSides=[-1,1]}=models[c.model]
 const t=surface(c),hs=sin(c.heading),hc=cos(c.heading),grade=t.grade*cos(c.heading-t.angle)
 g.save();g.globalAlpha*=(c.blink??1)*passing(cam,c)
 jets(g,pipes.flatMap(([across,height,behind,wide],i)=>pipeSides.map(side=>({phase:i*2.1+side,wide,at:(d,k)=>{
  const z=behind-d,x=side*across,lift=height-x*c.roll+z*c.pitch+z*grade+.1*k*k
  return cam.project(t.x+t.cos*c.x+hs*z+hc*x,t.h+lift,t.z-t.sin*c.x+hc*z-hs*x,t)
 }}))),time,c.flame,1,jet)
 g.restore()
}
// The light is brightest along the sills and bumpers and fades out over the road, up to
// the barriers. Thin sheets of it, each a little wider and fainter than the last, add up
// to that, with the glint of the car's speed lines next to it. A car far away needs fewer.
function underglow(g,cam,c){
 if(c.air)return
 const {glow,half,streaks}=garage[c.model],t=road(c.s),u=sin(c.heading-t.angle),v=cos(c.heading-t.angle),reach=.6+.65*c.flame
 // A rounded rectangle on the road, WIDE metres outside the car.
 const outline=wide=>Array.from({length:48},(_,j)=>{
  const a=(j+.5)*Math.PI/24,x=Math.sign(sin(a))*(half[0]-.5)+(wide+.5)*sin(a),z=Math.sign(cos(a))*(half[1]-.5)+(wide+.5)*cos(a)
  const edge=roadEdge(cam,c.s)
  return cam.locate(c.s+z*v-x*u,clamp(c.x+x*v+z*u,-edge,edge),.01)
 })
 const inner=outline(-.1),outer=outline(reach),sheets=Math.round(clamp(cam.locate(c.s,c.x)[2]*.3,8,30))
 g.save();g.fillStyle=glow
 const alpha=g.globalAlpha*Math.min(1,c.flame)*(c.blink??1)*passing(cam,c)
 function sheet(k,strength){
  g.globalAlpha=alpha*strength
  g.beginPath()
  inner.forEach(([x,y,,near],j)=>{
   const [X,Y,,far]=outer[j],a=(1-k)*near,b=k*far
   g.lineTo((a*x+b*X)/(a+b),(a*y+b*Y)/(a+b))
  })
  g.fill()
 }
 for(let i=1;i<=sheets;i++)sheet(i/sheets,1-.05**((2-(2*i-1)/sheets)/sheets))
 g.fillStyle=streaks[1]
 for(let i=1;i<=sheets;i+=2)sheet(.5*i/sheets,1.8*(1-i/sheets)/sheets)
 g.restore()
}
// The light bar of the Racer Chaser: a soft glow around the sections that are lit, and a
// little of their colour on the road, more of the blue, which the eye sees less well. With
// reduced motion, all of them stay lit. SECTIONS says where they are across the roof, and
// BAR how high the bar is and how far ahead of the middle.
const shine={red:[[0,'#ff9a8c'],[.22,'#ff2a30c8'],[.55,'#ff10204a'],[1,'#ff001000']],blue:[[0,'#a8d2ff'],[.22,'#2f74ffc8'],[.55,'#1c50ff4a'],[1,'#0030ff00']]}
const lamps=r=>reduced.matches?['red','blue']:[beacon(r)]
const sections={red:[-.37,.37],blue:[0]},bar=[1.6,-.32]
function lightBar(g,cam,c,on,alpha){
 const t=surface(c),hs=sin(c.heading),hc=cos(c.heading),grade=t.grade*cos(c.heading-t.angle),[up,back]=bar
 for(const tone of on)for(const x of sections[tone]){
  const lift=up-x*c.roll+back*c.pitch+back*grade
  const [u,v,scale,depth]=cam.project(t.x+t.cos*c.x+hs*back+hc*x,t.h+lift,t.z-t.sin*c.x+hc*back-hs*x,t),near=clamp((depth-1.2)/2,0,1)
  if(near)glow(g,u,v,.62*scale,.42*scale,.8*alpha*near,shine[tone])
 }
}
function lightRoad(g,cam,c,on,alpha){
 for(const tone of on)for(const side of [-1,1]){
  const [aside,strength]=tone==='red'?[1.6,.36]:[1.2,.7],x=clamp(c.x+side*aside,-7.6,7.6),[u,v,scale,depth]=cam.locate(c.s-.3,x,.02),[,far]=cam.locate(c.s+2.4,x,.02)
  if(depth>1.5)glow(g,u,v,2.3*scale,Math.max(1,Math.abs(v-far)),strength*alpha*clamp((depth-1.5)/2,0,1),shine[tone])
 }
}
// The traffic light of a Red Light hangs in the air in front of its car, above the road, and
// looks back at the driver. AHEAD is how far away, ALOFT how high its foot and GROWN how many
// times the size of the model. The player's own is larger, so nobody takes another for it.
const ahead=7,aloft=own=>own?2.25:1.95,grown=own=>own?2.3:1.5
const gleams={green:[[0,'#d9ffb8'],[.25,'#5dff2bb0'],[.6,'#22d61040'],[1,'#0a800000']],yellow:[[0,'#fff3bd'],[.25,'#ffcf1cb0'],[.6,'#ff9d0040'],[1,'#a0500000']],red:[[0,'#ffb3a8'],[.25,'#ff2a24c0'],[.6,'#ff080848'],[1,'#a0000000']]}
function hang(r,c,i,alpha){
 const s=c.s+ahead,t=road(s),overEdge=r.circuit==='neon'&&t.landing&&!road(c.s).landing
 const float=aloft(c===r.player)+(c.air||overEdge?surface(c).h-t.h:0)+(reduced.matches?0:.05*sin(2.2*r.time+1.9*i))
 return {model:lantern,paints:signal.lights[c.light],pose:pose([0,0,0],grown(c===r.player)),base:-1,cut:-1,s,x:c.x,heading:t.angle+Math.PI,roll:0,pitch:0,float,travel:0,steer:0,rumble:0,alpha}
}
// The lamp that is on glows, and brighter for a moment when it has just come on.
function gleam(g,cam,r,c,o){
 const big=grown(c===r.player),up=o.float+big*signal.lamps[c.light],[u,v,scale,depth]=cam.locate(o.s-.35,o.x,up)
 if(depth<1)return
 const since=(r.time-r.light.born)%dwell,size=scale*big*(.38+(reduced.matches?0:.35*Math.exp(-5*since)))
 glow(g,u,v,size,size,o.alpha*(c.light==='red'?.8:.6),gleams[c.light])
}
// A mystery bubble bobs over the road while the mark turns to and fro inside it. A new one
// swells up in its place. HOVER is the height of its middle.
const hover=1.3
function orb(g,cam,b,time,alpha){
 const still=reduced.matches,[x,y,scale,depth]=cam.locate(b.s,b.x,hover+(still?0:.07*sin(2*time+b.x))),near=clamp((depth-1.3)/1.5,0,1)
 const k=still?1:clamp((time-b.backAt)/.35,0,1),size=1+2.7*(k-1)**3+1.7*(k-1)**2
 if(!near||size<=0)return
 g.save();g.globalAlpha*=alpha*near
 drawBubble(g,x,y,scale*bubbleSize*size,still?0:.42*sin(1.5*time+1.3*b.x))
 g.restore()
}
function orbShade(g,cam,b,alpha,size=1.35){
 const [x,y,scale,depth]=cam.locate(b.s,b.x,.02),[,far]=cam.locate(b.s+.96*size,b.x,.02)
 if(depth>1.5)glow(g,x,y,size*scale,Math.max(1,Math.abs(y-far)),alpha,[[0,'#07031499'],[.45,'#07031466'],[1,'#07031400']],'source-over')
}
// It bursts in front of the car that took it, and flies along with that car: drops all
// around, and the mark rises over the roof.
const bursting=.55
function burst(g,cam,b,age){
 const k=age/bursting,c=b.by,[x,y,scale,depth]=cam.locate(c.s+b.ahead,b.x+(c.x-b.x)*k,hover+(garage[c.model].height+.2)*(1-(1-k)**2))
 if(depth<1)return
 const r=scale*bubbleSize
 g.save();g.globalAlpha*=1-k*k
 if(!reduced.matches){
  g.strokeStyle='#d294f4';g.lineWidth=.12*r*(1-k)**2;g.beginPath();g.arc(x,y,r*(1+.9*k),0,2*Math.PI);g.stroke()
  for(const [tone,size] of [['#000',1.35],['#a354de',1]]){
   g.fillStyle=tone;g.beginPath()
   for(let i=0;i<11;i++){
    const a=i*2.4,far=r*(.8+(1.1+.5*sin(i*5.1))*k),u=x+far*cos(a),v=y+far*sin(a)+r*1.3*k*k,q=r*(.1+.05*sin(i*3.7))*(1-.6*k)*size
    g.moveTo(u+q,v);g.arc(u,v,q,0,2*Math.PI)
   }
   g.fill()
  }
 }
 drawMark(g,x,y,2*r*(1+.15*k),reduced.matches?0:4*k)
 g.restore()
}
// A missile fades out, flame and all, just before it reaches the camera.
const closeness=(cam,m)=>clamp((cam.locate(m.s,m.x,m.y)[3]-1.8)*1.5,0,1)
// The flame at its tail.
function exhaust(g,cam,m,time){
 const t=road(m.s),hs=sin(m.heading),hc=cos(m.heading),slope=m.pitch+t.grade*cos(m.heading-t.angle)
 const at=d=>cam.project(t.x+t.cos*m.x-hs*(1.42+d),t.h+m.y-slope*(1.42+d),t.z-t.sin*m.x-hc*(1.42+d),t)
 const strength=closeness(cam,m)
 if(strength)jets(g,[{phase:0,at}],reduced.matches?0:time,strength,1.6)
}
// The smoke that it leaves in the air. Low over the road there is none, so that the
// view ahead stays clear. Puffs swell and shrink away, and those near the camera are gone.
function contrail(g,cam,m,time){
 g.save();g.globalAlpha*=.9
 for(const [tint,size,up] of [['#b9aed0',1,0],['#fbf6ff',.78,.12]]){
  g.fillStyle=tint;g.beginPath()
  for(const p of m.trail){
   const k=(time-p.time)/smoking,wave=sin(p.s*1.9),[x,y,scale,depth]=cam.locate(p.s,p.x+.35*k*wave,p.y+up+.3*k*sin(p.s*3.1))
   if(k>=1||depth<2)continue
   const r=scale*size*(.16+.5*sin(Math.PI*k**.8))*(1-k)**.4*(.9+.1*wave)*clamp((p.y-2.2)/2.5,0,1)*clamp((depth-2)/5,0,1)
   g.moveTo(x+r,y);g.arc(x,y,r,0,Math.PI*2)
  }
  g.fill()
 }
 g.restore()
}
// A soft shadow on the road shows how high it flies.
function shade(g,cam,m){
 const t=road(m.s),u=sin(m.heading-t.angle),v=cos(m.heading-t.angle),k=1/(1+.35*m.y)
 g.save();g.fillStyle='#0703142d'
 for(let i=0;i<4;i++){
  g.beginPath()
  for(let j=0;j<24;j++){
   const a=(.52-.08*i)*cos(j*Math.PI/12),b=(1.6-.2*i)*sin(j*Math.PI/12),[x,y,,depth]=cam.locate(m.s+b*v-a*u,m.x+a*v+b*u,.02)
   if(depth>.8)g.lineTo(x,y)
  }
  g.globalAlpha*=k;g.fill()
 }
 g.restore()
}

// The burst inherits forward motion briefly, then the car outruns it.
// Race time drives the whole effect, including the smoke and falling sparks.
const blastDuration=.7
function explosion(g,cam,c,age){
 const [x,y,k,depth]=cam.locate(c.s+c.blastSpeed*age/(1+age*2),c.x,(c.lift||0)+(c.y??1)+age*3.5)
 if(depth<=1.2)return
 const scale=Math.min(k,cam.f*.185),fade=clamp((depth-1.2)/2,0,1)*(1-age/blastDuration)
 const burst=Math.min(1,age/.3),radius=.55+1.13*(1-(1-burst)**3)
 g.save()
 g.translate(x,y);g.scale(scale,scale)
 g.globalAlpha=fade
 if(!reduced.matches){
  // Debris and an expanding pressure ring.
  g.lineWidth=.086*(1-burst);g.strokeStyle='#ffeda0'
  if(burst<1){
   g.beginPath();g.arc(0,0,.85+2*burst,0,Math.PI*2);g.stroke()
  }
  for(let i=0;i<30;i++){
   const a=i*2.4,dx=cos(a),dy=sin(a),d=radius*(1.1+.63*sin(4.8*i))+age*2
   const u=dx*d,v=dy*d+age*age*5,w=i%3?.055:.14,l=w*(i%3?9:2)
   poly(g,i%3?'#ffdb36':'#382039',u-dx*l,v-dy*l,u-dy*w,v+dx*w,u+dx*l,v+dy*l,u+dy*w,v-dx*w)
  }
 }
 // Expanding smoke behind the fireball.
 for(let i=0;i<12;i++){
  const a=i*2.4,d=radius*(.52+.2*sin(i*7))+age
  g.fillStyle=i%2?'#39213adb':'#563449db'
  g.beginPath();g.arc(cos(a)*d,sin(a)*d,radius*(.51+.14*cos(i*5.2))*(1-age/blastDuration),0,2*Math.PI);g.fill()
 }
 if(age<.38){
  const {n,stamp,draw}=heatMap(),unit=n/6
  const heat=1.48-3.7*age
  stamp(n/2,n/2,radius*unit,heat+.18)
  for(let i=0;i<14;i++){
   const a=i*2.4,d=radius*unit*(.65+.22*sin(i*7))
   stamp(n/2+cos(a)*d,n/2+sin(a)*d,radius*unit*(.63+.12*sin(5.2*i)),heat)
  }
  glow(g,0,0,3,3,1-burst)
  draw(g,0,0,6,reduced.matches?0:age)
 }
 g.restore()
}
// A teleport goes off like a camera flash: a burst of white light around the car, on
// the road under it and in thin rays, all at its brightest at once. K is how much of
// it is left. The rays shrink back into the car as it goes out.
const dazzling=[[0,'#ffffff'],[.3,'#ffffffe6'],[.55,'#dcf6ff70'],[1,'#a8e6ff00']]
function dazzle(g,cam,c,k){
 const [x,y,near,depth]=cam.locate(c.s,c.x,.75)
 if(depth<=1.2)return
 const scale=Math.min(near,cam.f*.185),calm=reduced.matches?.45:1,[u,v]=cam.locate(c.s,c.x,.03)
 g.save()
 g.globalAlpha=clamp((depth-1.2)/2,0,1)*calm
 glow(g,u,v,5.2*scale,1.25*scale,k,dazzling)
 glow(g,x,y,(3.1+1.1*(1-k))*scale,(2.3+.8*(1-k))*scale,Math.min(1,1.25*k),dazzling)
 if(!reduced.matches){
  g.translate(x,y);g.globalCompositeOperation='lighter'
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8,long=i%8?i%4?i%2?1.7:2.3:3.1:6.4,d=long*scale*(.25+.75*k),w=.085*scale*k*(i%2?.6:1)
   const dx=cos(a),dy=sin(a)
   g.globalAlpha=.9*k
   poly(g,'#f2fcff',dx*d,dy*d,-dy*w,dx*w,-dx*w,-dy*w,dy*w,-dx*w)
  }
 }
 g.restore()
}
function shock(g,cam,c,age){
 g.save()
 g.lineJoin='round';g.lineCap='round'
 const scale=cam.f/cam.distance
 for(let j=0;j<3;j++){
  const t=age-.095*j
  if(t<0||t>.57)continue
  const rad=.45+(hornRadius-.45)*Math.min(1,t/.31),opacity=Math.min(1,(.57-t)/.29)*(1-j*.19)
  const point=(a,r,h)=>cam.locate(c.s+r*cos(a),c.x+r*sin(a),h)
  function arc(r,h,start,end){
   g.beginPath()
   for(let i=0;i<=144;i++){
    const a=start+(end-start)*i/144,[x,y,k,z]=point(a,r,h)
    if(z>.6)g.lineTo(x,y);else g.moveTo(x,y)
   }
  }
  arc(rad,.08,0,Math.PI*2)
  for(const [w,col,alpha] of [[.61,'#bcbcbc',.25],[.29,'#565656',.85],[.17,'#ababab',1],[.065,'#ebebeb',1]]){
   g.globalAlpha=alpha*opacity;g.lineWidth=Math.max(1,w*scale/(1+.4*j));g.strokeStyle=col;g.stroke()
  }
  if(j)continue
  for(let i=0;i<48;i++){
   const a=i*2*Math.PI/48,b=rad*(.62+.18*sin(i*8)),[x,y,k,z]=point(a,b,.15),[u,v,,depth]=point(a,rad-.1,.22)
   if(Math.min(z,depth)<1)continue
   g.globalAlpha=.87*opacity;g.lineWidth=Math.max(1,.04*k);g.strokeStyle=i%2?'#dedede':'#969696'
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
 }
 g.restore()
}

function makeRenderer(canvas,icons){
 const view=canvas.getContext('2d',{alpha:false}),world=raster(makeWorld('city'),models),sky=makeSky()
 let circuit='city'
 // Fit each inventory portrait between the two glass layers. The police
 // wagon uses a wide canvas and the stop sign has a long post.
 const contents={}
 for(const [kind,icon] of Object.entries(icons)){
  const [left,top,width]={
   wheel:[-.46,-.46,.92],horn:[-.475,-.57,1],chaser:[-.48,-.38,1.03],cart:[-.46,-.52,.87],
   cone:[-.47,-.55,.92],sign:[-.45,-.48,.89],light:[-.45,-.5,.92]
  }[kind]
  contents[kind]=(g,x,y,size)=>{
   g.save()
   g.translate(x,y)
   if(kind==='horn')g.rotate(.08)
   g.drawImage(icon,left*size,top*size,width*size,width*size*icon.height/icon.width)
   g.restore()
  }
 }
 function switchTo(name){
  if(name===circuit)return
  circuit=name
  world.change(makeWorld(name))
 }
 let g=view,cover=null
 let w=0,h=0,dpr,slow=0,frames=0
 function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight
  dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(2400000/(width*height)))
  canvas.width=w=Math.max(1,Math.floor(width*dpr));canvas.height=h=Math.max(1,Math.floor(height*dpr))
 }
 resize()
 // A car that has respawned blinks three times a second, and twice as fast in the
 // last second as a warning that it is about to turn solid. It ends fully visible.
 function blink(r,c){
  // A zero deadline means no respawn, including during the negative countdown.
  if(!c.blinkEnd||c.blinkEnd<=r.time)return 1
  const left=c.blinkEnd-r.time
  return reduced.matches?.5:left*(left>1?3:6)%1<.5?1:.25
 }
 function background(g,cam){
  if(cam.night)return modules.neon.sky(g,cam)
  const {w,h}=cam
  g.save()
  const tile=Math.ceil(cam.f*2.0943951),skyHeight=Math.ceil(tile*768/2048)
  g.fillStyle='#1556d3';g.fillRect(0,0,w,h)
  const phase=-cam.yaw/(2*Math.PI)*3
  const y=Math.round(cam.horizon-skyHeight+2+cam.f*cam.S/(Math.max(.01,Math.abs(cam.C))))
  if(cam.C<0){g.translate(0,Math.round(2*cam.horizon));g.scale(1,-1)}
  for(let x=Math.floor((phase%1-1)*tile);x<w;x+=tile)g.drawImage(sky,x,y,tile,skyHeight)
  g.fillStyle=cam.kumo?'#c4e5ff':'#b5dcff'
  g.fillRect(0,y+skyHeight,w,Math.max(0,h*2-y-skyHeight))
  g.restore()
 }
 function draw(r,inspect){
  switchTo(r.circuit)
  // How far the ultimate of a car has built up, or faded again.
  const power=c=>c.ultimateEnd&&!r.done?clamp(Math.min((r.time-c.ultimateStart)/swell,(c.ultimateEnd-r.time)/settle),0,1):0
  // Ordinary boost widens the view just as far. Using both adds nothing more,
  // and one can take over from the other without a dip.
  const p=r.player
  // A flying car rides gently up and down on the air, never touching the road.
  r.cars.forEach((c,i)=>{c.wheelGlow=modules.race.wheelGlow(r,c);c.float=garage[c.model].hover&&!reduced.matches?.022*sin(2.3*r.time+1.7*i):0;c.blink=blink(r,c)})
  // The fire flares up and dies down gently, whoever is burning.
  const heat=modules.race.fireHeat
  // A shield fades in. For its last three seconds it blinks, twice as fast in the
  // last one, to warn that it is about to go. It protects the turtle until then.
  const guard=c=>{
   const left=c.ultimateEnd-r.time,wink=reduced.matches?.5:.22+.78*clamp(.5+1.6*cos(2*Math.PI*left*(left>1?3:6)),0,1)
   return ease(clamp((r.time-c.ultimateStart)/raising,0,1))*(left>3?1:wink)*clamp(left/.2,0,1)
  }
  const rush=r.done||inspect!=null?0:Math.max(power(p)*clamp(p.v/20,0,1),p.surge),zoom=rush*rush*(3-2*rush)
  const cam=camera(w,h,r,inspect,reduced.matches?0:zoom)
  cam.inspect=inspect!=null
  // Inside the brown circle the world, the rivals and every effect turn grey, but the
  // player's own car keeps its colours. MASK covers all that turns grey, see stamp(). Each effect is drawn
  // on it as well, so one in front of a car is as grey as the rest.
  const grey=cam.inspect?0:ease(p.pallor)
  let mask=null
  if(grey){
   mask=cover??=document.createElement('canvas').getContext('2d')
   if(mask.canvas.width!==w||mask.canvas.height!==h){mask.canvas.width=w;mask.canvas.height=h}
   mask.fillStyle='#808080';mask.fillRect(0,0,w,h)
  }
  const both=paint=>{
   paint()
   if(!mask)return
   g=mask;g.save();paint();g.restore();g=view
  }
  // The art of the bubbles, long before the first of them comes into view.
  if(r.time<0)prepareBubbles()
  // Build the noise tile during the countdown, once the draw has settled.
  if(!texture&&r.time>-3&&r.time<0&&r.cars.some(c=>c.ultimate==='fire'))heatMap()
  g.save()
  background(g,cam)
  const started=performance.now()
  cam.pixels=slow>5?345000:545000
  // Everything in view, each at its distance ahead of the player.
  const rivals=r.rivals.map((car,i)=>({car,i,delta:gap(car,p)})).filter(({car,delta})=>delta>2.52-cam.distance&&delta<104&&!car.recorded&&!car.respawnAt)
  const player=inspect?{...p,heading:p.heading+inspect,steer:0,roll:0,pitch:0}:p
  const layers=rivals.map(q=>({at:q.delta,car:q.car,q,dull:true}))
  if(!p.respawnAt)layers.push({at:0,car:player})
  const truck=cam.inspect?null:circleOwner(r,'bloom')
  for(const owner of [truck,cam.inspect?null:circleOwner(r,'drain')]){
   if(!owner)continue
   const delta=gap(owner,p),age=r.time-owner.ultimateStart
   if(delta>-ringRadius&&delta<85&&visibleRoof(cam,p,owner,delta))
    layers.push({at:Infinity,effect:()=>roadRing(g,cam,owner,age)})
  }
  // A stop sign fades in with its circle, and away again as it passes the camera.
  for(const b of r.signs){
   const delta=gap(b,p),shown=ease(erected(r,b))
   if(delta<1-cam.distance-signRadius||delta>150||!shown)continue
   if(!cam.inspect&&delta<100&&visibleRoof(cam,p,b,delta,.25)){
    const alpha=shown*clamp((100-delta)/15,0,1)
    layers.push({at:Infinity,effect:()=>{g.globalAlpha=alpha;roadRing(g,cam,b,r.time-b.born,rings.sign,signRadius);g.globalAlpha=1;orbShade(g,cam,b,alpha,.5)}})
   }
   const alpha=shown*clamp((150-delta)/25,0,1)*clamp((cam.locate(b.s,b.x,1)[3]-1)/2.5,0,1)
   // It shakes when somebody has run into it.
   const since=r.time-b.struckAt,shake=since<1.2&&!reduced.matches?.2*b.way*Math.exp(-3.5*since)*sin(27*since):0
   if(alpha&&visibleRoof(cam,p,b,delta,sign.height-.3))layers.push({at:delta,car:{model:placard,...shake?{pose:pose([0,0,0],1,0,0,shake),base:-.02,cut:-.02}:{},s:b.s,x:b.x,heading:b.heading,roll:0,pitch:0,float:0,travel:0,steer:0,rumble:0,alpha},dull:true})
  }
  // A traffic cone fades in and away in the same way, with the shadow that it brings along.
  for(const b of r.cones){
   const delta=gap(b,p)
   if(delta<1-cam.distance||delta>150||!visibleRoof(cam,p,b,delta,cone.height-.3))continue
   const alpha=ease(erected(r,b))*clamp((150-delta)/25,0,1)*clamp(cam.locate(b.s,b.x,.4)[3]-1,0,1)
   if(alpha)layers.push({at:delta,car:{model:pylon,s:b.s,x:b.x,heading:b.heading,roll:0,pitch:0,float:0,travel:0,steer:0,rumble:0,alpha},dull:true})
  }
  // A shopping cart fades in as it comes out of the car. When it has hit something, it hops, turns
  // and fades away.
  const carts=[]
  for(const b of r.carts){
   const delta=gap(b,p)
   if(delta<2-cam.distance||delta>190||!visibleRoof(cam,p,b,delta,cart.height-.3))continue
   const alpha=ease(solidity(r,b))*clamp((190-delta)/30,0,1)*clamp((cam.locate(b.s,b.x,1)[3]-1.6)/2,0,1),since=r.time-b.goneAt
   if(!alpha)continue
   const hop=rolls(b)||reduced.matches?0:Math.max(0,2.6*since-7*since*since)
   carts.push({...b,model:trolley,float:hop,roll:.16*b.way*Math.min(1,3*hop),pitch:0,steer:0,rumble:0,alpha})
   layers.push({at:delta,car:carts.at(-1),dull:true})
  }
  carts.sort((a,b)=>Math.abs(gap(a,p))-Math.abs(gap(b,p)))
  // Everybody's light shows, also that of a rival who is behind the camera.
  if(r.light){
   const shown=ease(shining(r))
   for(const [i,c] of r.cars.entries()){
    const delta=gap(c,p)+ahead
    if(!c.light||c.recorded||delta<1.5-cam.distance||delta>150)continue
    const o=hang(r,c,i,0),near=c===p?1:clamp((cam.locate(o.s,o.x,o.float)[3]-3)/3,0,1)
    o.alpha=shown*near*clamp((150-delta)/25,0,1)
    if(!o.alpha||c!==p&&!visibleRoof(cam,p,{s:o.s,x:o.x},delta,o.float))continue
    // In the brown circle the player's own light keeps its colours, as the car does.
    layers.push({at:delta,car:o,dull:c!==p})
    if(gleams[c.light]&&!cam.inspect)layers.push({at:delta-.02,effect:()=>gleam(g,cam,r,c,o),vivid:c===p})
   }
  }
  // The circle rides along ahead of its target until the sword comes down.
  const smith=!r.done&&!cam.inspect&&r.cars.find(c=>c.canPlant&&!c.respawnAt),steel=r.sword
  if(smith){
   const spot=aim(r,smith),delta=gap(spot,p)
   if(delta>-5&&delta<104&&visibleRoof(cam,p,{...spot,model:spot.car.model},delta))layers.push({at:Infinity,effect:()=>mark(g,cam,spot,r.time)})
  }
  if(steel){
   const holder=steel.holder,car=holder===p?player:holder,delta=holder===p?0:gap(holder||steel,p)
   const spot=holder||{s:steel.s,x:steel.x,model:p.model}
   if(!holder?.recorded&&delta>2.52-cam.distance&&delta<104){
    const seen=visibleRoof(cam,p,spot,delta)
    if(!holder&&!steel.goneAt&&!cam.inspect&&seen)layers.push({at:Infinity,effect:()=>mark(g,cam,steel,r.time,clamp((r.time-steel.born)/.3,.01,1))})
    layers.push({at:delta-.01,car:placeSword(r,car),dull:true})
    if(seen&&!cam.inspect)layers.push({at:delta-.02,effect:()=>swordEffects(g,cam,r,car)})
   }
  }
  for(const c of r.cars){
   const content=contents[c.item]
   if(!content||c.respawnAt)continue
   if(Math.abs(gap(c,p))>104)continue
   const age=r.time-c.itemAt,a=reduced.matches?Math.PI/2:age*2.23-.65,ds=2.5*cos(a)
   const across=c.x+2.3*sin(a),up=.94+.09*sin(2*a)
   // Keep the carried bubble with the car when its orbit straddles the roof edge.
   const t=cam.night&&surface(c)
   const [x,y,k,z]=t?cam.project(t.x+t.cos*across+t.sin*ds,t.h+up+t.grade*ds,t.z-t.sin*across+t.cos*ds,t)
    :cam.locate(c.s+ds,across,c.lift+up)
   const rad=k*.68*clamp(age/.22,0,1)
   if(z>2&&rad>0)layers.push({at:gap(c,p)+ds,effect:()=>drawBubble(g,x,y,rad,content)})
  }
  for(const wave of r.waves){
   const age=r.time-wave.born,c=wave.by
   if(age<.76&&Math.abs(gap(c,p))<104&&!c.respawnAt)layers.push({at:Infinity,effect:()=>shock(g,cam,c,age)})
  }
  for(const b of r.bubbles){
   const delta=gap(b,p),alpha=clamp((230-delta)/40,0,1),age=r.time-b.takenAt
   if(floating(r,b)&&delta>1.5-cam.distance&&alpha&&visibleRoof(cam,p,b,delta,hover)){
    if(delta<120)layers.push({at:Infinity,effect:()=>orbShade(g,cam,b,clamp((120-delta)/20,0,1))})
    layers.push({at:delta,effect:()=>orb(g,cam,b,r.time,alpha)})
   }
   if(b.by&&age<bursting&&!cam.inspect&&!b.by.respawnAt){
    const at=gap(b.by,p)+b.ahead
    if(at>1.5-cam.distance&&at<104&&visibleRoof(cam,p,{s:b.by.s+b.ahead,x:b.x},at,hover))layers.push({at,effect:()=>burst(g,cam,b,age)})
   }
  }
  // The Racer Chaser is one more car on the road, with lights that flash. It fades, and so
  // do its shadow, its fire and its light.
  let cop=null
  if(r.chaser){
   const delta=gap(r.chaser,p),alpha=ease(presence(r)),on=lamps(r),paints=wagon.lights[on.length>1?'both':on[0]]
   if(delta>2.52-cam.distance&&delta<104&&alpha){
    cop={car:{...r.chaser,model:patrol,paints,alpha,blink:alpha,veil:+(alpha<1)},delta}
    layers.push({at:delta,car:cop.car,dull:true})
    if(visibleRoof(cam,p,cop.car,delta,wagon.height-.21))layers.push({at:Infinity,effect:()=>lightRoad(g,cam,cop.car,on,alpha)},{at:delta-.02,effect:()=>lightBar(g,cam,cop.car,on,alpha)})
   }
  }
  // Exhaust fire goes on top of its car, unless the loop shows the car from the front.
  for(const {car,delta} of [...inspect?[]:[{car:p,delta:0}],...rivals,...cop?[cop]:[]])if(lit(car)&&visibleRoof(cam,p,car,delta,.3)){
   const front=cam.locate(car.s+2,car.x)[3]<cam.locate(car.s-2,car.x)[3]
   if(models[car.model].glow)layers.push({at:Infinity,effect:()=>underglow(g,cam,car)})
   else if(car!==p)layers.push({at:delta+(front?.01:-.01),effect:()=>tailpipes(g,cam,car,r.time)})
  }
  if(!cam.inspect){
   for(const {car,delta} of rivals)if(shielded(r,car)&&visibleRoof(cam,p,car,delta)){
    layers.push({at:delta,effect:()=>shield(g,cam,car,r.time,guard(car))})
   }
   for(const {car,delta} of rivals)if(car.blaze&&visibleRoof(cam,p,car,delta)){
    // It fades as it passes the camera.
    const near=clamp((cam.locate(car.s,car.x)[3]-3.3)/2,0,1)
    if(near)layers.push({at:delta,effect:()=>fire(g,cam,car,r.time,heat(car)*near)})
   }
   for(const m of r.missiles){
    const delta=gap(m,p),tail=delta-1.45*m.way,age=r.time-m.burst
    // The blast flies on, so it can still be ahead of a car that has passed the spot.
    if(delta>230||!m.burst&&cam.locate(m.s,m.x,m.y)[3]<1.4||!visibleRoof(cam,p,m,delta,m.y))continue
    if(m.burst){
     if(age<blastDuration)layers.push({at:Math.max(delta,.01),effect:()=>explosion(g,cam,m,age)})
     continue
    }
    layers.push({at:delta+1,effect:()=>contrail(g,cam,m,r.time)},{at:delta+2,effect:()=>shade(g,cam,m)},{at:delta,car:{...m,model:models.indexOf(missile),alpha:clamp(m.flown/5,0,1),float:m.y,roll:0,travel:0,steer:0,rumble:0},dull:true},{at:tail,effect:()=>exhaust(g,cam,m,r.time)})
   }
   // A rival's teleport, even if it was the end of it.
   for(const c of r.rivals){
    const delta=gap(c,p)
    if(c.flare&&delta<104&&visibleRoof(cam,p,c,delta))layers.push({at:delta-.01,effect:()=>dazzle(g,cam,c,c.flare)})
   }
   // The player's own car always shows in front of a blast.
   for(const c of r.cars){
    const age=r.time-c.wreckedAt,delta=gap(c,p)
    if(c.respawnAt&&age<blastDuration&&delta<104&&visibleRoof(cam,p,c,delta))layers.push({at:Math.max(delta,.01),effect:()=>explosion(g,cam,c,age)})
   }
  }
  // Oil on the road, or under the car that has picked it up.
  const puddles=r.puddles.filter(({holder})=>!holder?.recorded).slice(-3).map(p=>({...p,...lie(p,p.holder===r.player?player:p.holder),base:road(p.holder?.s??p.s),size:spread(r,p),wet:wetness(r,p)}))
  for(const layer of layers)if(layer.effect&&!layer.vivid){const {effect}=layer;layer.effect=()=>both(effect)}
  if(world.draw(g,cam,[player,...rivals.map(q=>q.car),...cop?[cop.car]:[],...carts],layers,puddles,mask)){
   for(const q of rivals)q.tag=cam.locate(q.car.s,q.car.x,q.car.lift+garage[q.car.model].height+.04)
  }else{
   for(const p of puddles)puddle(g,cam,p)
   for(const {at,car,q,effect,dull} of layers.sort((a,b)=>b.at-a.at)){
    if(effect){effect();continue}
    g.globalAlpha=opacity(car)*(car.y?closeness(cam,car):at<0?clamp((cam.distance-2.22+at)*.8,0,1):1)
    const alpha=g.globalAlpha,tag=drawCar(g,car,cam,models[car.model],mask&&(paint=>stamp(mask,alpha,dull,paint)))
    g.globalAlpha=1
    if(q)q.tag=tag
   }
   if(++frames>24&&!cam.inspect){
    const elapsed=performance.now()-started
    slow=clamp(slow+(elapsed>39?1:elapsed<22?-.25:0),0,12)
   }
  }
  both(()=>{
  // Smoke off the back tyres in a powerslide, or vapour from under a flying car.
  const smoke=p.slide*Math.min(1,Math.abs(p.slip)*4)*clamp(p.v/15,0,1)
  if(smoke>.05&&!inspect){
   const t=surface(p),hs=sin(p.heading),hc=cos(p.heading),cs=sin(p.course),cc=cos(p.course)
   // Puffs swell, drift apart and shrink away. One path keeps each cloud a
   // single flat shape.
   for(const [tint,size,up] of garage[p.model].hover?[['#5cc3e0',1,0],['#e2fbff',.8,.1]]:[['#b9aed0',1,0],['#fbf6ff',.8,.1]]){
    g.fillStyle=tint;g.beginPath()
    for(let i=0;i<18;i++){
     const side=i%2?1:-1,k=(p.travel*.12+i*.0556)%1,back=.1+3.3*k,out=side*(.95+.5*k)+.22*sin(i*2.4)*k
     const at=cam.project(t.x+t.cos*p.x-hs*1.35+hc*out-cs*back,t.h+.12+up+(.5+.35*sin(i*4.1))*k,t.z-t.sin*p.x-hc*1.35-hs*out-cc*back,t)
     if(at[3]<1)continue
     const r=at[2]*size*smoke*.4*sin(Math.PI*k**.6)
     g.moveTo(at[0]+r,at[1]);g.arc(at[0],at[1],r,0,Math.PI*2)
    }
    g.globalAlpha=.82;g.fill()
   }
   g.globalAlpha=1
  }
  // Oil gushes from under the rear bumper with each leak. The puddle itself is
  // soon behind the camera.
  const gush=(r.time-p.leakedAt)/.6
  if(gush<1&&!p.respawnAt&&!inspect){
   const t=surface(p),hs=sin(p.heading),hc=cos(p.heading),grade=t.grade*cos(p.heading-t.angle)
   // Dark drops with an ink edge, then a glint on each.
   for(const [tint,size,up] of [['#07050d',1.3,0],['#1d1730',1,0],['#a9a3cf',.22,.35]]){
    g.fillStyle=tint;g.beginPath()
    for(let i=0;i<34;i++){
     const age=(gush*1.5-i/68)*.6
     if(age<0)continue
     const out=.75*sin(i*2.4)*(1+1.6*age),z=-2.15-age*(3.2+1.9*sin(i*4.1)),y=.3+age*(1.5+.9*sin(i*3.3))-6*age*age
     if(y<.02)continue
     const at=cam.project(t.x+t.cos*p.x+hs*z+hc*out,t.h+y+z*grade,t.z-t.sin*p.x+hc*z-hs*out,t)
     if(at[3]<1)continue
     const radius=at[2]*(.075+.045*sin(i*5.3)),q=radius*size
     g.moveTo(at[0]-up*radius+q,at[1]-up*radius);g.arc(at[0]-up*radius,at[1]-up*radius,q,0,Math.PI*2)
    }
    g.fill()
   }
  }
  if(p.blaze&&!p.respawnAt&&!cam.inspect)fire(g,cam,p,r.time,heat(p))
  // It shows in front of the flames of a burning car.
  if(!inspect&&lit(p)&&garage[p.model].pipes)tailpipes(g,cam,p,r.time)
  if(shielded(r)&&!cam.inspect)shield(g,cam,p,r.time,guard(p))
  if(p.flare&&!cam.inspect)dazzle(g,cam,p,p.flare)
  const scrape=p.blocked&&p.v>6?.55:0
  if((p.rumble>0&&p.v>1)||p.bump>0){
   const side=p.x>0?1:-1,origin=cam.locate(p.s-2,p.x+side,0.2)
   g.globalAlpha=Math.max(p.rumble*.8,p.bump,scrape)
   for(let i=0;i<18;i++){
    const t=(p.s*.063+i*.272)%1,x=origin[0]+side*h*(.29*t),y=origin[1]+h*(.29*t+.04*sin(i*2.34))
    poly(g,i%2?'#ff8247':'#fff1a6',x,y,x+side*t*h*.045,y+t*h*.051,x+side*3*dpr,y+1)
   }
   g.globalAlpha=1
  }
  // The player cannot see a burning rival close in from behind, so its heat
  // lights the bottom of the screen on that side.
  const warning=!cam.inspect&&modules.race.fireWarning(r)
  if(warning){
   const flicker=reduced.matches?1:.88+.12*sin(r.time*19)*sin(r.time*31)
   glow(g,w*(.5+warning.side),h,w*.42,h*.36,warning.strength*flicker)
  }
  // A missile that has locked on to the player warns the same way, in the blue
  // and yellow of the car that fired it, from the moment it is launched.
  const inbound=r.done||cam.inspect||p.respawnAt?null:r.missiles.find(m=>m.target===p&&!m.burst)
  if(inbound){
   const flicker=reduced.matches?1:.86+.14*sin(r.time*19)*sin(r.time*31),near=clamp(1-Math.abs(gap(inbound,p))/70,0,1)
   const x=w*(.5+clamp((inbound.x-p.x)*.09,-.35,.35)),strength=flicker*(.6+.4*near)*clamp((r.time-inbound.since)*6,0,1)
   glow(g,x,h,w*.48,h*.4,strength,[[0,'#1f7dff'],[.4,'#0a55ffa8'],[1,'#0030ff00']])
   // Mixed in rather than added, or blue and yellow would come to white.
   glow(g,x,h,w*.24,h*.13,strength,[[0,'#ffd21e'],[.35,'#ffcb1ecc'],[1,'#ffc21a00']],'source-over')
  }
  // The Racer Chaser warns in red and blue, in step with its light bar.
  const siren=!cam.inspect&&chaserWarning(r)
  if(siren)for(const tone of lamps(r)){
   // With reduced motion both colours are there at once, side by side.
   const x=w*(.5+siren.side+(reduced.matches?tone==='red'?-.13:.13:0))
   glow(g,x,h,w*.46,h*.4,siren.strength,tone==='red'?[[0,'#ff3038'],[.4,'#ff0a1ea8'],[1,'#ff001000']]:[[0,'#2f74ff'],[.4,'#0a48ffa8'],[1,'#0030ff00']])
   glow(g,x,h,w*.24,h*.14,siren.strength,tone==='red'?[[0,'#ff2433'],[.35,'#ff2433b0'],[1,'#ff243300']]:[[0,'#2a62ff'],[.35,'#2a62ffb0'],[1,'#2a62ff00']],'source-over')
  }
  // A shopping cart that rolls towards the player warns in white.
  const rattle=!cam.inspect&&modules.race.cartWarning(r)
  if(rattle){
   const x=w*(.5+rattle.side)
   glow(g,x,h,w*.42,h*.34,rattle.strength,[[0,'#dfe9f6'],[.4,'#8fa6c2a0'],[1,'#7088a800']])
   glow(g,x,h,w*.2,h*.11,rattle.strength,[[0,'#ffffff'],[.35,'#f2f7ffc8'],[1,'#dfe9f600']],'source-over')
  }
  // The player's own flash lights up the whole view for an instant.
  if(p.flare&&!cam.inspect&&!reduced.matches){g.globalAlpha=.62*p.flare**1.5;g.fillStyle='#fff';g.fillRect(0,0,w,h);g.globalAlpha=1}
  if(zoom&&!reduced.matches)speedLines(g,cam,r.time,zoom,garage[p.model].streaks)
  })
  g.restore()
  const tags=r.rivals.map(()=>null),flowers=cam.inspect?0:ease(p.petals)
  // No name covers the player's own light.
  const own=r.light&&p.light?[0,1].map(k=>cam.locate(p.s+ahead,p.x,aloft(true)+k*grown(true)*signal.height)):null
  // Mark each affected rival just below its name.
  for(const {car,i,delta,tag} of rivals){
   if(!tag||tag[3]>92||tag[3]<4.8||tag[0]<12*dpr||tag[0]>w-12*dpr||tag[1]>h*.84||!visibleRoof(cam,p,car,delta))continue
   const {height,crown}=garage[car.model],armed=r.sword?.holder===car
   let lift=shielded(r,car)?(shieldHeight+shieldRadius-height)*tag[2]:armed?(crown[0]+2.1-height)*tag[2]:0
   // The name goes on top of the light in front of the car if the two are in line.
   if(r.light&&car.light){
    const top=cam.locate(car.s+ahead,car.x,aloft(false)+grown(false)*signal.height+.1)
    if(Math.abs(top[0]-tag[0])<.4*top[2]+34*dpr)lift=Math.max(lift,tag[1]-top[1])
   }
   const y=tag[1]-lift
   if(own&&Math.abs(tag[0]-own[0][0])<.6*own[0][2]+34*dpr&&y<own[0][1]+26*dpr&&y>own[1][1]-4*dpr)continue
   tags[i]=[tag[0]/dpr,y/dpr-4,tag[3]]
   if(car.petals&&!cam.inspect&&!r.done){
    const size=clamp(tag[2],24*dpr,48*dpr)
    both(()=>{
     g.globalAlpha=ease(car.petals)
     g.drawImage(blossom(5),tag[0]-size/2,tag[1],size,size)
     g.globalAlpha=1
    })
   }
  }
  // Flowers cover the whole view, including speed lines. The names lie on top of it,
  // so render() fades them out.
  if(flowers)both(()=>windscreen(g,w,h,r.time,flowers))
  if(mask){
   // Whatever colour the mask has by now, only its shape counts.
   mask.save();mask.globalCompositeOperation='source-in';mask.fillStyle='#808080';mask.fillRect(0,0,w,h);mask.restore()
   g.save();g.globalCompositeOperation='saturation';g.globalAlpha=grey;g.drawImage(mask.canvas,0,0);g.restore()
  }
  return tags
 }
 // Paint one car for the draw box or the item, all to one scale. The camera is DISTANCE
 // metres away and TURN from where the car looks, and what is NEAR metres closer than its
 // middle touches the ground FOOT of the way down.
 function portrait(canvas,model,{turn=Math.PI-.66,distance=8.3,near=1.6,foot=.86,shadow=true}={}){
  const w=canvas.width,h=canvas.height,g=canvas.getContext('2d'),t=road(0),f=w*1.5,yaw=t.angle+turn
  const car={s:0,x:0,model,travel:0,heading:t.angle,roll:0,pitch:0,steer:0,rumble:0}
  const cam={w,h,f,yaw,distance,horizon:h*foot-1.9*f/(distance-near),x:t.x-sin(yaw)*distance,y:t.h+1.9,z:t.z-cos(yaw)*distance,inspect:true}
  if(world.portrait){
   // The shadow is the car's own rounded footprint, seen by the same camera. A traffic cone
   // brings its own.
   const [wide,long]=models[model].half,round=v=>Math.sign(v)*Math.abs(v)**.55
   g.beginPath()
   for(let i=0;i<72;i++){
    const across=wide*round(cos(i*Math.PI/36)),along=long*round(sin(i*Math.PI/36))
    const dx=t.x+t.cos*across+t.sin*along-cam.x,dz=t.z-t.sin*across+t.cos*along-cam.z,k=f/(dz*cos(yaw)+dx*sin(yaw))
    g.lineTo(w*.5+(dx*cos(yaw)-dz*sin(yaw))*k,cam.horizon+1.9*k)
   }
   g.fillStyle='#0b061699';if(shadow)g.fill()
   world.portrait(g,cam,car)
  }
  else drawCar(g,car,cam,models[model])
 }
 // Paint each postcard from the same scene as the race, once.
 function preview(canvas,name){
  switchTo(name)
  const g=canvas.getContext('2d'),{width:w,height:h}=canvas,kumo=name==='kumo'
  const vantage=kumo?{x:337,y:61,z:405,yaw:2.12,horizon:h*.59,f:h*1.3}
                     :name==='neon'?{x:-4.6,y:21.1,z:-24,yaw:.14,horizon:h*.53,f:h*1.21}
                     :name==='sugar'?{x:-5,y:23.5,z:-32,yaw:.141,horizon:h*.45,f:h*1.38}
                     :name==='desert'?{x:-12,y:48,z:-36,yaw:.195,horizon:h*.245,f:h*1.36}
                     :{x:-2.9,y:14.4,z:-38,yaw:.066,horizon:h*.48,f:h*1.32}
  const cam={...vantage,kumo,night:name==='neon',w,h,loop:0,C:1,S:0,pixels:w*h}
  background(g,cam)
  world.draw(g,cam,[],[],[],null)
 }
 return {draw,resize,portrait,preview}
}

return {makeRenderer,wheel,wheelIndex:models.indexOf(wheel),horn,honker:models.indexOf(horn),garage,fleet,wagon,patrol,sign,placard,signal,lantern,cone,pylon,cart,trolley}
})();
