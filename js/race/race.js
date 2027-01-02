'use strict'
modules.race=(()=>{
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const mix=(a,b,t)=>a+(b-a)*t
const laps=3,topSpeed=60,lapLength=3600,finish=lapLength*laps,wall=8.22
// Boost adds 5% to top speed. A full tank burns for BURN seconds and takes
// REFILL seconds to fill again.
const boosted=topSpeed*1.05,burn=3,refill=5
// Mystery bubbles hang over the road in four pairs, with the middle of the road free between the
// two. At top speed each pair is fifteen seconds from the next, all the way round the lap, and the
// finish line is halfway between two of them. Whoever touches a bubble takes it, and it is back
// after REFILLING seconds.
const bubbleRows=[7.5,22.5,37.5,52.5].map(t=>t*topSpeed),bubbleLanes=[-4.3,4.3],bubbleSize=1.05,refilling=10
// Seconds for the wide lens and streaks of either boost to build and to fade.
const swell=.32,settle=.45
// Seconds for the coupe's fire to flare up and to die down. This is only for show:
// it burns others from the first moment of its ultimate to the last.
const kindling=.45,smouldering=.8
// Seconds for the truck's flowers to cover a view and to clear from it, for show too.
const blooming=.45,wilting=.6
// Seconds for the cloud car to fade into a ghost, and to fade back in. It is all there
// again at the very moment that it turns solid.
const fading=.5,returning=.9
const cooldown=60,ultimateDuration=15,ultimateSpeed=1.10,teleportDistance=30,respawnDelay=1
// The Racer Chaser drives as fast as a car during an ultimate, for as long as it is on
// the road. This is the one place to tune it.
const chaserSpeed=topSpeed*ultimateSpeed
// A car that respawns blinks for this many seconds. Until they are over it touches
// nothing but the rail, and nothing touches it. In that time it gets from rest to
// about 60% of its top speed, some 60 metres down the road.
const blinkTime=3
// All models share the same handling, but each has its own hitbox. Distances
// are metres, time is seconds and forces below are per unit mass.
const sin=Math.sin,cos=Math.cos,pi=Math.PI
const bends=[[0,0],[172,0],[340,.63],[568,-.44],[630,-.44],[905,1.06],[1110,1.06],[1370,2.4],[1490,2.13],[1700,pi],[1800,pi]]
const hills=[[0,10],[85,10],[350,4],[650,9],[1060,17],[1270,14],[1470,5],[1720,10],[1800,10]]
// Opposite tangents and mirrored gradients close the 3D loop exactly.
// Ease the curvature at both ends of each arc, keeping a large turning radius.
function value(s,guide,height=false){
 const half=guide.at(-1)[0],n=Math.floor(s/half),d=s-n*half
 for(let i=1;i<guide.length;i++){
  const [b,v]=guide[i], [a,u]=guide[i-1]
  if(d>b)continue
  const t=(d-a)/(b-a)
  if(height){
   const y=mix(u,v,.5-.5*cos(pi*t))
   return n%2===0?y:2*guide[0][1]-y
  }
  const blend=.22, m=Math.min(t,1-t)
  const f=(m<blend?.5*m*m/blend:m-.5*blend)/(1-blend)
  return pi*n+mix(u,v,t<.5?f:1-f)
 }
}
function circuit(bends,hills,length=lapLength){
 const path=[]
 let x=0,z=0
 for(let i=0;i<=length;i++){
  const angle=value(i,bends),h=value(i,hills,true)
  path.push({x,z,h,angle,k:value(i+.5,bends)-value(i-.5,bends),grade:value(i+.5,hills,true)-value(i-.5,hills,true),sin:sin(angle),cos:cos(angle)})
  const yaw=value(i+.5,bends),dy=value(i+1,hills,true)-h,run=Math.sqrt(1-dy*dy)
  x+=sin(yaw)*run; z+=cos(yaw)*run
 }
 return path
}
const track=circuit(bends,hills)
// The desert drops into a wash, climbs to the high bridge and doubles
// back along the rim. On the far side the same turns reverse the climbs.
const desertBends=[[0,0],[128,0],[308,-.9],[630,1.33],[765,1.33],[958,.28],[1050,.28],[1450,2.92],[1540,2.92],[1660,2.41],[1780,pi],[1800,pi]]
const desertHills=[[0,33],[100,33],[324,19],[670,47],[790,47],[1180,18],[1310,24],[1550,43],[1760,33],[1800,33]]
// Kumo has two 1,620 m runs and a 360 m vertical loop. The second
// run turns the first through 180 degrees, apart from the dogleg that
// offsets the two ends of the loop so its decks pass side by side.
const loopStart=1620,loopEnd=lapLength-loopStart
const kumoBends=[[0,0],[142,0],[330,-.74],[630,1.32],[745,1.32],[942,.55],[1250,2.7],[1360,pi],[1430,pi],[1490,pi-.24],[1550,pi],[1620,pi]]
function kumoCircuit(){
 const skyHills=[[0,18],[100,18],[370,5],[700,29],[980,8],[1200,21],[1400,18],[1620,18]]
 function profile(s){
  const d=s>=loopEnd?s-(loopEnd-loopStart):s
  const angle=value(d,kumoBends)
  return {angle:d>loopStart+1430?4*pi-angle:angle,h:value(d,skyHills,true)}
 }
 const path=[]
 let x=0,z=0
 function sample(s,angle,h){
  path[s]={x,z,h,angle,sin:sin(angle),cos:cos(angle),loop:0}
 }
 function run(start,end){
  for(let i=start;i<end;i++){
   const a=profile(i),b=profile(i+1),yaw=profile(i+.5).angle
   sample(i,a.angle,a.h)
   const length=Math.sqrt(1-(b.h-a.h)**2)
   x+=sin(yaw)*length;z+=cos(yaw)*length
  }
 }
 run(0,loopStart)
 // Unroll the loop for steering and contacts. Its sideways speed eases
 // in and out and its remaining speed goes round a circle in the YZ plane.
 const span=loopEnd-loopStart
 let shift=0
 for(let i=1430;i<1550;i++)shift+=2*sin(profile(i+.5).angle)
 const yaw=s=>pi+Math.asin(shift/span*(1-cos(2*pi*s/span)))
 const distance=[0]
 for(let i=0;i<span;i++)distance.push(distance[i]-cos(yaw(i+.5)))
 const radius=distance[span]/(2*pi)
 for(let i=0;i<span;i++){
  const pitch=distance[i]/radius
  sample(loopStart+i,yaw(i),18+radius*(1-cos(pitch)))
  Object.assign(path[loopStart+i],{z:z-radius*sin(pitch),loop:pitch,flat:z-distance[i]})
  x+=sin(yaw(i+.5))
 }
 run(loopEnd,lapLength)
 sample(lapLength,2*pi,18)
 for(let i=0;i<=lapLength;i++){
  const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,lapLength)]
  p.k=(b.angle-a.angle)/2
  p.grade=i>=loopStart&&i<=loopEnd?0:(b.h-a.h)/2
  if(i>=loopEnd)p.flat=p.z-distance[span]
 }
 return path
}
// Sugar Swell. The two long straights face opposite ways. The first
// crosses the sea, the second carries two roads around the fountain.
// Both branches use the same longitudinal stations, so rank and contacts
// still work in the ordinary road coordinates.
const sugarBends=[[0,0],[96,0],[276,.92],[422,.42],[606,1.60],[1092,1.60],[1428,3.77],[1560,3.02],[1656,2.67],[1764,pi],[1800,pi]]
const sugarHills=[[0,16],[78,16],[304,26],[490,10],[612,16],[1092,16],[1320,28],[1584,8],[1752,16],[1800,16]]
const ramp=804,lip=864,shore=942,sea=0,runUp=216,split=2448,merge=2832
const meter=s=>s-lapLength*Math.floor(s/lapLength)
const overSea=s=>course===circuits.sugar&&meter(s)>=lip&&meter(s)<shore
const easeHill=t=>.5-.5*cos(pi*clamp(t,0,1))
function fork(s){
 const d=Math.min(s-split,merge-s)
 if(d<=-48)return null
 const inner=20*easeHill(d/168),flare=easeHill(1+d/48)
 return {inner,outer:inner+mix(wall,12,flare),center:inner+6*flare}
}
// Open out the receiving end, then ease back to the normal width.
function verge(s){
 if(s>=shore&&s<shore+132)return wall+3*(1-easeHill((s-shore-60)/72))
 return fork(s)?.outer??wall
}
const sugar={ramp,lip,shore,sea,split,merge,fork,verge}
function roadRumble(s,x){
 const branch=layout.fork(s),outer=layout.verge(s)-x
 const room=branch?.inner?Math.min(outer,x-branch.inner):outer
 return clamp((2.35-room)/.68,0,1)
}
// Keep ground items on the same road as the car during the split.
function itemLane(s,x,reach){
 if(!layout)return clamp(x,-reach,reach)
 const d=meter(s),branch=layout.fork(d),margin=wall-reach
 return (Math.sign(x)||1)*clamp(Math.abs(x),branch?.inner?branch.inner+margin:0,layout.verge(d)-margin)
}
function sugarCircuit(){
 const path=circuit(sugarBends,sugarHills)
 // The gap has a reference height for the camera and effects only. No
 // surface is drawn there, and gravity takes over at the lip.
 const slope=.34,rise=slope*(lip-ramp)/2
 for(let s=ramp;s<shore;s++){
  const t=path[s],f=(s-ramp)/(lip-ramp)
  t.h+=rise*(s<lip?f*f:(shore-s)/(shore-lip))
  t.grade=s<=lip?slope*f:0
 }
 return path
}
// Neon Spire. The wall replaces 76 horizontal metres with two quarter
// turns and 100 m straight up. Steering and contacts use its unfolded
// length. The roof ends over a separate, street-level landing straight.
const tower=500,arc=60,radius=38,vertical=100,roof=tower+2*arc+vertical
const edge=864,rise=vertical+2*radius,extra=roof-tower-2*radius
const half=(lapLength-extra)/2,landingEnd=1218
const neonBends=[[0,0],[92,0],[264,.86],[444,0],[landingEnd-extra,0],[1360,1.91],[1472,1.55],[1710,pi],[half,pi]]
const neonHills=[[0,18],[96,18],[290,28],[444,18],[landingEnd-extra,18],[1350,34],[1560,13],[1710,18],[half,18]]
function neonCircuit(){
 const plan=circuit(neonBends,neonHills,2*half),path=[]
 for(let s=0;s<=lapLength;s++){
  const d=s<tower?s:s<roof?tower:s-extra
  const t={...plan[d],loop:0}
  if(s>=tower&&s<roof){
   const u=s-tower,v=roof-s,turn=Math.min(u,v,arc)/arc*(pi/2)
   t.loop=-turn
   t.z+=u<arc?radius*sin(turn):v<arc?radius*(2-sin(turn)):radius
   t.h+=u<arc?radius*(1-cos(turn)):v<arc?rise-radius*(1-cos(turn)):radius+u-arc
   t.flat=plan[tower].z+u
  }else if(s>=roof){
   if(s<edge)t.h+=rise
   else if(s<landingEnd)t.landing=true
   t.flat=t.z+extra
  }
  path.push(t)
 }
 return path
}
// The signed centreline changes sides through an open, at-grade X.
// Only draw a divider where the two six-metre half widths do not overlap.
const divide=2388,cross=2640,join=2*cross-divide
function junction(s){
 const d=Math.min(s-divide,join-s)
 if(d<=-48)return null
 const flare=easeHill(1+d/48)
 const center=d<120?6*flare+20*easeHill(d/120):26*cos((d-120)*pi/(2*(cross-divide-120)))
 return {center,inner:Math.max(0,center-6),outer:center+mix(wall,6,flare),line:s<cross?center:-center}
}
const neon={tower,roof,edge,rise,arc,radius,divide,cross,join,junction}
function diagonal(c,s){
 if(Math.abs(s-cross)<=20)return c.diagonal||-Math.sign(sin(c.course-road(c.s).angle))||1
 return (Math.sign(c.x)||1)*(s<cross?1:-1)
}
const layouts={sugar,neon:{fork:junction,verge:s=>junction(s)?.outer??wall}}
const circuits={neon:neonCircuit(),sugar:sugarCircuit(),city:track,kumo:kumoCircuit(),desert:circuit(desertBends,desertHills)}
let course=track,layout
function road(s,table=course){
 const n=Math.floor(s/lapLength),idx=s-n*lapLength,i=Math.floor(idx)
 const a=table[i],b=table[i+1]||table[1],t=idx-i
 if(!t&&!n)return a
 const angle=mix(a.angle,b.angle,t)+n*2*pi
 // Never interpolate a strip of road down the sheer end of the roof.
 const h=table===circuits.neon&&i===edge-1?a.h:mix(a.h,b.h,t)
 const p={x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),h,angle,sin:sin(angle),cos:cos(angle),k:mix(a.k,b.k,t),grade:mix(a.grade,b.grade,t)}
 if(a.landing)p.landing=true
 if(table===circuits.kumo||table===circuits.neon){
  p.loop=mix(a.loop,table===circuits.kumo&&i+1===loopEnd?2*pi:b.loop,t)
  if(a.flat!=null)p.flat=mix(a.flat,b.flat,t)
 }
 return p
}
// Distances on the tyres' plane. Use a shared origin for each nearby pair
// so an inverted car cannot hit something on the road below it.
function ground(s,origin=s){
 const t=road(s)
 if(t.flat==null)return t
 const d=(origin%lapLength+lapLength)%lapLength
 if(course===circuits.neon)return d>tower-180&&d<roof+180?{...t,z:t.flat}:t
 return d>loopStart-180&&d<loopEnd+180?{...t,z:t.flat}:t
}
// How sharply the road bends at S, without the rest.
function curve(s){
 const u=s-Math.floor(s/lapLength)*lapLength,i=Math.floor(u)
 return mix(course[i].k,(course[i+1]||course[1]).k,u-i)
}
// How steeply the road climbs in the loop, from 1 straight up to -1 straight down. The
// hills elsewhere hardly matter.
function climb(s){
 const p=course[Math.floor(s-Math.floor(s/lapLength)*lapLength)]
 return p.loop?-sin(p.loop)*p.cos:0
}
// Distance between cars on the physical circuit, including lapped traffic.
function gap(a,b){
 const ds=a.s-b.s
 return ds-Math.round(ds/lapLength)*lapLength
}
function car(s,x){
 const heading=road(s).angle
 return {s,x,air:false,lift:0,vy:0,model:0,hitbox:null,travel:0,v:0,heading,course:heading,view:heading,yaw:0,lock:0,steer:0,slide:0,slip:0,shove:0,roll:0,sway:0,pitch:0,dive:0,rumble:0,bump:0,blocked:0,propped:0,fuel:1,spent:false,oiled:false,boost:false,boostHeld:false,flame:0,surge:0,blaze:0,petals:0,pallor:0,shell:0,veil:0,finishTime:null,ultimateAt:cooldown,ultimateStart:0,ultimateEnd:0,item:null,itemAt:-9,wheelEnd:0,rate:1,struckAt:-9,spin:0,spinWay:1,drainAt:0,canTeleport:false,canPlant:false,ghost:false,light:null,stood:false,leaks:0,leakedAt:-9,slick:0,plan:null,warpedAt:-9,wreckedAt:-9,respawnAt:0,blinkEnd:0}
}
// Five racers line up in staggered boxes. The player starts from the back.
// Rivals use the same controls as the player, and each has a mind of its own. LEVEL is
// how well they think and SEED makes a race of theirs come out the same again. WAGON is the
// police wagon, SIGN the stop sign, CONE the traffic cone and CART the shopping cart, for their
// hitboxes, and SIGNAL the traffic light. Without one there is no such item in the bubbles.
function newRace({circuit='city',level=0,seed=Math.floor(Math.random()*2**31),wagon=null,sign=null,signal=null,cone=null,cart=null,horn=null,wheel=null}={}){
 course=circuits[circuit]
 layout=layouts[circuit]
 const player=car(-30,-1.65)
 const rivals=[[-24.5,1.65],[-18.5,-1.65],[-12.5,1.65],[-6.5,-1.65]].map(([s,x])=>car(s,x))
 return brief({circuit,time:-3,player,rivals,cars:[player,...rivals],puddles:[],sword:null,wagon:wagon&&wagon.hitbox,placard:sign&&sign.hitbox,chaser:null,signs:[],pylon:cone&&cone.hitbox,cones:[],horn:!!horn,wheel:!!wheel,waves:[],trolley:cart&&cart.hitbox,carts:[],signal:!!signal,light:null,opened:0,missiles:[],bubbles:bubbleRows.flatMap(s=>bubbleLanes.map(x=>({s,x,by:null,takenAt:-refilling,backAt:-refilling,ahead:0}))),splits:[],clock:0,place:1+rivals.length,won:false,done:false,contacts:{},shake:0},level,seed)
}

// Race time starts at GO and stops while paused.
function cooldownLeft(r,c=r.player){
 const left=c.ultimateAt-Math.max(0,r.time)
 return left>1e-9?left:0
}
function onFire(r,c=r.player){
 return c.ultimate==='fire'&&!r.done&&c.ultimateEnd>0&&c.ultimateEnd-r.time>1e-9
}
// The tusked truck rams: whoever it runs into from behind spins round once, see gore().
function ramming(r,c){
 return !!c.tusks&&c.ultimateEnd-r.time>1e-9
}
// Share the rear fire glow and its stereo warning, including the last embers.
const fireHeat=c=>c.blaze*c.blaze*(3-2*c.blaze)
function fireWarning(r){
 const p=r.player
 if(p.respawnAt||p.finishTime!==null||r.done)return
 const hunter=r.rivals.find(c=>c.blaze&&!c.respawnAt&&c.finishTime===null)
 if(!hunter)return
 const behind=gap(p,hunter)
 if(behind>2&&behind<45)return {
  side:clamp((hunter.x-p.x)*.09,-.35,.35),
  strength:fireHeat(hunter)*(1-behind/45)**.6
 }
}
// The driver cannot see a Racer Chaser that comes up from behind either, so that lights up
// the screen as well: fully for its target, faintly for whoever summoned it.
function chaserWarning(r){
 const p=r.player,hunter=r.chaser
 if(!hunter||p.respawnAt||p.finishTime!==null||r.done)return
 const behind=gap(p,hunter)
 if(behind>0&&behind<45)return {
  side:clamp((hunter.x-p.x)*.09,-.35,.35),
  strength:presence(r)*(hunter.target===p?1:hunter.by===p?.3:.6)*(.6+.4*(1-behind/45))*Math.min(1,(45-behind)/4)
 }
}
// Nor a shopping cart. It warns whoever is in its way, and the more so the closer it is.
function cartWarning(r){
 const p=r.player
 if(p.respawnAt||p.finishTime!==null||r.done)return
 let best
 for(const b of r.carts){
  const behind=gap(p,b),strength=b.by===p||b.goneAt||behind<0||behind>70?0:clamp((6-Math.abs(b.x-p.x))/3,0,1)*(.5+.5*(1-behind/70))*Math.min(1,(70-behind)/6)
  if(strength>(best?best.strength:0))best={side:clamp((b.x-p.x)*.09,-.35,.35),strength}
 }
 return best
}
// Leave room for the turtle's rear feet even as it leans into a slide.
const shieldRadius=2.8,shieldHeight=1.15
// Seconds for the shield to go up. It protects the turtle from the first moment.
const raising=.45
function shielded(r,c=r.player){
 return c.ultimate==='shield'&&!r.done&&c.ultimateEnd>0&&c.ultimateEnd-r.time>1e-9&&!c.respawnAt&&c.finishTime===null
}
// All circles use the same ground coordinates as the wheels, so the
// boundary holds on bends and across the start line. A ghost and a blinking car feel
// none of them.
const ringRadius=12
function circleOwner(r,ability){
 if(!r.done)return r.cars.find(c=>c.ultimate===ability&&c.ultimateEnd>0&&c.ultimateEnd-r.time>1e-9&&!c.respawnAt&&c.finishTime===null)
}
function inCircle(r,c,owner,radius=ringRadius){
 if(!owner||c.air||owner.air||c===owner||c.ghost||c.respawnAt||c.blinkEnd||c.finishTime!==null||shielded(r,c))return false
 if(Math.abs(gap(c,owner))>radius+3)return false
 const a=ground(c.s),b=ground(owner.s,c.s)
 const dx=a.x+a.cos*c.x-(b.x+b.cos*owner.x),dz=a.z-a.sin*c.x-(b.z-b.sin*owner.x)
 return dx*dx+dz*dz<=radius*radius
}
// With a sword in its roof, the owner feels its own circle and nobody else does.
// An autopilot does not need to see.
function inBloom(r,c){
 const truck=circleOwner(r,'bloom')
 return truck&&pierced(r,truck)?c===truck:!onAutopilot(c)&&inCircle(r,c,truck)
}
function inDrain(r,c){
 const box=circleOwner(r,'drain')
 return box&&pierced(r,box)?c===box:inCircle(r,c,box)
}
// Each rival has its own one-second clock. Leaving the circle resets it.
// Transfer whole five-second chunks and never empty another driver's meter. With
// a sword in the box car nobody loses anything: every chunk it would have gained
// comes off its own time instead, until there is none left.
const drainAmount=5
function drain(r,dt){
 const box=circleOwner(r,'drain')
 for(const c of r.cars){
  if(!inCircle(r,c,box)){c.drainAt=0;continue}
  if(!c.drainAt)c.drainAt=r.time+1
  const at=c.drainAt
  if(at-Math.min(r.time+dt,box.ultimateEnd)>1e-9)continue
  c.drainAt++
  const turned=pierced(r,box)
  if(c.ultimateEnd){
   if(c.ultimateEnd-at<=drainAmount+1e-9)continue
   if(!turned)c.ultimateEnd-=drainAmount
  }else{
   // Recharge counts down. Taking stored charge moves readiness later,
   // even when the driver has held a full charge for a while.
   const ready=Math.max(at,c.ultimateAt)
   if(cooldown-(ready-at)<=drainAmount+1e-9)continue
   if(!turned)c.ultimateAt=ready+drainAmount
  }
  box.ultimateEnd=turned?Math.max(at,box.ultimateEnd-drainAmount):box.ultimateEnd+drainAmount
 }
}
// The violet car drives itself for as long as its ultimate lasts.
function onAutopilot(c){
 return c.ultimate==='autopilot'&&c.ultimateEnd>0
}
// The gray car leaks three puddles of oil during its ultimate, one every LEAKGAP
// seconds. A puddle lies there for OILLIFE seconds. The first car to drive on it
// takes it along and steers the wrong way round, and the time starts again. After
// that it dries up, which is only for show.
const leakGap=5,oilLife=5,spreading=.25,drying=.6
// Each puddle gets its own shape at random: a circle that bulges out in two to
// five lobes, with smaller waves on top and a few drops around it. All of them
// cover the same area. The road shader draws it from these numbers, and OUTLINES
// follow the same edges to within a few millimetres for the hitbox.
function splash(){
 const random=Math.random,main=Math.floor(random()*4)
 const wave=[.3,.25,.17,.12].map((most,i)=>i===main?most*(.7+.4*random()):.11*random()),phase=wave.map(()=>random()*2*pi)
 const radius=2/Math.sqrt(1+wave.reduce((sum,a)=>sum+a*a,0)/2)
 const rim=a=>radius*wave.reduce((sum,w,i)=>sum+w*cos((i+2)*a-phase[i]),1)
 const drops=wave.map(()=>{
  const a=random()*2*pi,size=.1+.2*random(),far=rim(a)+size+.05+.4*random()
  return [far*sin(a),far*cos(a),size]
 })
 const ring=(n,point)=>Array.from({length:n},(_,i)=>point(i*2*pi/n))
 const outlines=[ring(128,a=>[rim(a)*sin(a),rim(a)*cos(a)]),...drops.map(([x,z,size])=>ring(24,a=>[x+size*sin(a),z+size*cos(a)]))]
 return {wave,phase,radius,drops,outlines,reach:Math.max(...outlines.flat().map(p=>Math.hypot(...p)))}
}
// The puddle that the autopilot expects from a leak that has not happened yet. Nobody
// can know its shape, so it is a plain circle with a little to spare.
const blot={drops:[],outlines:[Array.from({length:24},(_,i)=>[2.5*sin(i*pi/12),2.5*cos(i*pi/12)])],reach:2.5}
// Leak a puddle right behind the rear bumper, whichever way the car points.
function leak(r){
 for(const c of r.cars){
  // A wreck has to wait until it respawns.
  if(!c.leaks||c.respawnAt||c.air||c.finishTime!==null||c.ultimateEnd-r.time>leakGap*c.leaks+1e-9)continue
  c.leaks--
  // With a sword in its roof it is driving on its own oil already.
  if(pierced(r,c))continue
  c.leakedAt=r.time
  const shape=r.berth?blot:splash(),t=road(c.s),delta=c.heading-t.angle
  const back=Math.max(...c.hitbox.pieces.flat().map(p=>-p[1]))+Math.max(...shape.outlines.flat().map(p=>p[1]))
  const s=c.s-back*cos(delta)/(1-t.k*c.x)
  if(overSea(s))continue
  r.puddles.push({...shape,s,x:itemLane(s,c.x-back*sin(delta),5.5),turn:c.heading,born:r.time,end:r.time+oilLife,holder:null,across:0,along:0})
 }
}
// The blue car's missile locks on to the next car up in the race, or to the first
// one behind if nobody is left ahead. A ghost, a wreck, a blinking car and one
// that has finished cannot be hit, so it looks past them.
function quarry(r,c){
 const others=r.cars.filter(q=>q!==c&&solid(q)),ahead=others.filter(q=>q.s>c.s)
 return (ahead.length?ahead:others).sort((a,b)=>Math.abs(a.s-c.s)-Math.abs(b.s-c.s))[0]
}
// It appears high over the car and ASTERN metres back, behind the camera. To the driver
// it looks as if it was called in from afar: it comes over the roof and dives on to the
// target. With nobody to lock on to, it waits for another tap.
function launch(r,c){
 const target=quarry(r,c)
 if(!target)return
 const s=c.s-astern,way=gap(target,{s})<0?-1:1
 c.armed=false
 const m={owner:c,target,way,seen:target.s,s,x:c.x,y:0,v:c.v,heading:road(s).angle+(way<0?pi:0),pitch:-.35,flown:0,since:r.time,end:r.time+fuse,burst:0,home:c.s,line:null,misses:0,called:true,trail:[]}
 m.y=altitude(m,Infinity,0)
 r.missiles.push(m)
 return 'missile'
}
// It seeks heat: it steers after its target wherever that goes, takes the shorter
// way round the circuit and closes in ever faster, however fast the target
// drives. On the way it flies over the traffic.
// An autopilot sees it coming and tries to dodge it. The missile cannot turn any more
// for the last SIDESTEP seconds, so it misses a car that gets out of its way in time.
// Then it drops back and comes again, and leaves less time with every miss.
// It never looks for another target. If it loses the one that it has, or has not got
// there after FUSE seconds, it bursts, which hurts nobody.
const fuse=15,astern=8,smoking=.9,missileNose=1.1,flying=.75,over=1.7,missileLife=.8,sidestep=[.8,.6,.45],missileWide=.25
const notice=m=>sidestep[Math.min(m.misses,sidestep.length-1)]
// How fast it gains on its target, T seconds after it set out or missed.
const closing=(m,t)=>Math.min(240,(m.called?26:5)+6*t*t)+(m.misses?m.kick*Math.exp(-10*t)-60*Math.exp(-2.5*t):0)
// How high it flies with FAR metres to go. It comes down in one long curve and ends in
// a steep dive.
function altitude(m,far,rush){
 const ease=t=>{const k=clamp(t,0,1);return k*k*(3-2*k)}
 const sky=m.called?4*Math.max(0,(astern+40-m.flown)/40)**1.5:0
 return Math.min(flying+over*ease((far-4)/Math.max(22,.4*rush))+sky,flying+.55*far)
}
// The clear space beside car C as a missile comes past down the road at X, or minus
// how far it is in the way.
function clearOf(c,x){
 const angle=c.heading-road(c.s).angle,u=cos(angle),v=sin(angle)
 const sides=c.hitbox.pieces.flat().map(p=>c.x+p[0]*u+p[1]*v)
 return Math.max(Math.min(...sides)-x,x-Math.max(...sides))-missileWide
}
function fly(r,dt){
 const ease=t=>{const k=clamp(t,0,1);return k*k*(3-2*k)}
 for(const m of r.missiles){
  if(m.burst)continue
  // Somebody else got there first, or it has turned into a ghost or finished.
  if(!solid(m.target)||m.end-r.time<1e-9){m.burst=r.time;m.blastSpeed=m.v;continue}
  const q=m.target,moved=q.s-m.seen,since=r.time-m.since,rush=closing(m,since),wide=m.misses>0&&since<.6
  // It keeps pace with the car until it has passed over it. After that it gains on its
  // target and leaves its car behind, whichever of the two is faster, so it never flies
  // tail first. A target that warps away gets a head start.
  const c=m.owner,held=c.respawnAt||!m.called?0:1-ease((m.flown-astern)/10),carried=Math.abs(c.s-m.home)<2*topSpeed*dt?c.s-m.home:c.v*dt
  m.seen=q.s;m.home=c.s
  const away=Math.abs(moved)<2*topSpeed*dt?moved:q.v*dt,along=mix(Math[m.way>0?'max':'min'](away,carried),carried,held)
  m.s+=along
  m.flown+=rush*dt
  // Whichever side the target is on now, that is the way to go.
  const block=shielded(r,q),left=gap(q,m)*m.way,ends=q.hitbox.pieces.flat().map(p=>p[1])
  const reach=missileNose+(block?shieldRadius:m.way>0?-Math.min(...ends):Math.max(...ends))
  if(left<-reach){m.way=-m.way;m.since=r.time;m.called=false;continue}
  // It never overshoots, however long the step.
  const x=m.x,y=m.y,step=rush*dt,far=Math.max(0,left-reach-step)
  if(!onAutopilot(q))m.line=null
  else if(m.line===null&&!wide&&far<notice(m)*closing(m,since+notice(m)/2)){m.line=q.x;m.due=r.time+notice(m);q.think=0}
  // Right after a miss it is still beside the car.
  const goal=m.line??(wide?m.x:q.x),pace=Math.max(Math.abs(step),4*dt)
  m.s+=m.way*(wide?step:Math.min(step,Math.max(0,left-reach)))
  m.x+=(goal-m.x)*(1-Math.exp(-Math.max(2,3*rush/Math.max(far,.01))*dt))
  // It dives as steeply as it has to if its target comes towards it.
  const aim=1-Math.exp(-14*dt),slope=.6*(Math.abs(step)+Math.abs(along-away))+2*dt
  m.y+=clamp(altitude(m,far,rush)-y,-slope,slope)
  m.pitch+=(clamp((m.y-y)/pace,-.55,.32)-m.pitch)*aim
  m.heading+=turned(road(m.s).angle+Math.atan2(clamp((m.x-x)/pace,-.4,.4),m.way)-m.heading)*aim
  m.v=q.v+m.way*Math.min(rush,30)
  // It leaves smoke hanging in the air behind it.
  const last=m.trail[m.trail.length-1]
  if(!last||Math.abs(m.s-last.s)>.6)m.trail.push({s:m.s,x:m.x,y:m.y,time:r.time})
  while(m.trail.length&&r.time-m.trail[0].time>smoking)m.trail.shift()
  // With the target right alongside, it still has to come down on it.
  if(far>0||wide||m.y>1.6)continue
  if(m.line!==null&&m.due-r.time>1e-9)continue
  if(m.line!==null&&clearOf(q,m.x)>0){
   // Missed. It stays on the same car.
   Object.assign(m,{misses:m.misses+1,called:false,kick:Math.min(rush+55,95),since:r.time,line:null})
   continue
  }
  // It bursts on the outside of a shield, or on the bumper of a burning car, and
  // its target drives on.
  if(block)q.shieldHitAt=r.time
  if(block||onFire(r,q)){m.burst=r.time;m.blastSpeed=q.v}
  else{m.hit=true;wreck(r,q,m)}
 }
 r.missiles=r.missiles.filter(m=>!m.hit&&(!m.burst||r.time-m.burst<missileLife))
}
// Where a puddle is: its centre, the way it is turned and the slope of the road
// under it. One that a car has picked up goes wherever the car does.
function lie(p,c=p.holder,origin){
 const t=origin==null?road(c?c.s:p.s):ground(c?c.s:p.s,origin),x=c?c.x:p.x,turn=c?c.heading+p.turn:p.turn
 const u=c?cos(c.heading):1,v=c?sin(c.heading):0
 const dx=p.across*u+p.along*v,dz=p.along*u-p.across*v,slope=[t.grade*t.sin,t.grade*t.cos]
 return {x:t.x+x*t.cos+dx,y:t.h+dx*slope[0]+dz*slope[1],z:t.z-x*t.sin+dz,turn,slope}
}
// It spreads out as it lands and fades once its time is up.
const spread=(r,p)=>1-.65*(1-clamp((r.time-p.born)/spreading,0,1))**3
const wetness=(r,p)=>clamp(1-(r.time-p.end)/drying,0,1)
// Whether the line from A to B passes over a convex piece.
function cuts(a,b,piece){
 let from=0,to=1
 for(const [x,z,u,v] of piece){
  const d=(a[0]-x)*u+(a[1]-z)*v,e=(b[0]-x)*u+(b[1]-z)*v
  if(d>0&&e>0)return false
  if(d>0)from=Math.max(from,d/(d-e))
  else if(e>0)to=Math.min(to,d/(d-e))
  if(from>to)return false
 }
 return true
}
// Whether car C is on a puddle: some of the oil, drops included, is under its
// tyres or between them. This compares the outline that is drawn with the patch
// of road the car stands on, so a near miss is a miss.
function onOil(r,c,p){
 const near=c.hitbox.reach+p.reach
 if(Math.abs(gap(c,p))>near+1||Math.abs(c.x-p.x)>near+1)return false
 const {x,z,turn}=lie(p,p.holder,c.s),t=ground(c.s),dx=x-t.x-c.x*t.cos,dz=z-t.z+c.x*t.sin
 const u=cos(c.heading),v=sin(c.heading),a=dx*u-dz*v,b=dx*v+dz*u
 const size=spread(r,p)*(r.berth||1),i=size*cos(turn-c.heading),j=size*sin(turn-c.heading)
 const [X,Z]=c.hitbox.tread[0]
 for(const outline of p.outlines){
  const ring=outline.map(([x,z])=>[a+x*i+z*j,b-x*j+z*i])
  let from=ring.at(-1),inside=false
  for(const to of ring){
   if(cuts(from,to,c.hitbox.tread))return true
   // The oil may also reach out past the car on every side.
   if(from[1]>Z!==to[1]>Z&&X<from[0]+(to[0]-from[0])*(Z-from[1])/(to[1]-from[1]))inside=!inside
   from=to
  }
  if(inside)return true
 }
 return false
}
// A burning car or one with a shield takes oil along like any other, but it comes off
// at once and does nothing. Oil cannot stick to a ghost either.
const spotless=(r,c)=>onFire(r,c)||shielded(r,c)||c.ghost
function soak(r,dt){
 for(const p of r.puddles){
  if(p.holder){
   // The puddle slides in under the middle of the car.
   const rest=Math.exp(-6*dt)
   p.across*=rest;p.along*=rest
   continue
  }
  if(p.end-r.time<1e-9)continue
  const c=r.cars.find(c=>c.ultimate!=='oil'&&solid(c)&&onOil(r,c,p))
  if(!c)continue
  const {x,z,turn}=lie(p,p.holder,c.s),t=ground(c.s),dx=x-t.x-c.x*t.cos,dz=z-t.z+c.x*t.sin,u=cos(c.heading),v=sin(c.heading)
  Object.assign(p,{holder:c,across:dx*u-dz*v,along:dx*v+dz*u,turn:turn-c.heading,end:r.time+(spotless(r,c)?0:oilLife)})
  if(shielded(r,c))c.shieldHitAt=r.time
  c.slick=p.end
 }
 r.puddles=r.puddles.filter(p=>wetness(r,p)>0)
}
// The flying clock car's sword. During its ultimate a circle marks the place, a
// little ahead of the next racer, and a second tap plants the sword there, blade
// down. LEAD is how far ahead, in metres and in seconds of the racer's own speed. An
// autopilot gets more warning, so it can swerve in time.
// The first rival to drive through it pulls it out, and PULL seconds later it goes
// in through the roof of that car, where it turns the car's ultimate against it.
// It is gone as soon as the ultimate of the clock car is over.
const lead=[4,.25,.75],landing=.14,pull=.85,plunge=.45,swordReach=.45,vanishing=.5,reward=15
// The next racer up the road, or one that is being lapped just ahead. With nobody
// in front the circle is around the clock car itself.
function aim(r,c){
 let least=Infinity,car=c
 for(const q of r.cars){
  if(q===c||q.finishTime!==null)continue
  const near=gap(q,c),ahead=near>0&&near<100?near:q.s-c.s
  if(ahead>0&&ahead<least){least=ahead;car=q}
 }
 if(car===c)return {car,s:c.s,x:c.x}
 // The circle lies on the way that the racer is going.
 const ahead=lead[0]+lead[onAutopilot(car)?2:1]*car.v,t=road(car.s)
 const s=overSea(car.s+ahead)?car.s+ahead+shore-meter(car.s+ahead):car.s+ahead
 return {car,s,x:itemLane(s,car.x+ahead*clamp(turned(car.course-t.angle),-.2,.2),6)}
}
function plant(r,c){
 const {car,s,x}=aim(r,c),own=car===c
 c.canPlant=false
 r.sword={by:c,s,x,turn:own?0:road(s).angle,born:r.time,holder:own?c:null,takenAt:r.time,stuck:false,spent:own,goneAt:0}
 // Its own roof is the only one that it does good: both last longer.
 if(own)c.ultimateEnd+=reward
 // The autopilot sees it at once.
 for(const q of [...r.cars,r.chaser])if(q?.plan)q.think=0
}
function pierced(r,c){
 const b=r.sword
 return !!b&&b.holder===c&&b.stuck&&!b.spent&&!b.goneAt
}
// It fades within FADE seconds, or in a blink if its car has a shield or is a ghost.
const blip=.12
function vanish(r,fade=vanishing){
 const b=r.sword
 if(!b||b.goneAt)return
 b.goneAt=r.time;b.fade=fade
 // The oil that it turned on the gray car dries up with it.
 for(const p of r.puddles)if(p.own){p.end=Math.min(p.end,r.time);p.holder.slick=Math.min(p.holder.slick,r.time)}
}
// How far the sword is from a car's hitbox.
function distance(c,b){
 const t=ground(b.s,c.s),x=t.x+b.x*t.cos,z=t.z-b.x*t.sin
 return Math.min(...footprint(c).map(piece=>Math.max(...piece.map(([a,d,u,v])=>(x-a)*u+(z-d)*v))))
}
// Whoever is closest gets a bubble that several cars reach at once. A car takes only one
// of each pair. Only a wreck cannot touch them.
// There is an item in each, see earn(). BY, AHEAD and TAKENAT let one burst in front
// of the car that took it.
const floating=(r,b)=>b.backAt-r.time<1e-9
function collect(r){
 for(const b of r.bubbles){
  if(!floating(r,b))continue
  let nearest=bubbleSize,by=null
  for(const c of r.cars){
   if(c.respawnAt||Math.abs(gap(b,c))>6||r.bubbles.some(q=>q.s===b.s&&q.by===c&&r.time-q.takenAt<1))continue
   const far=distance(c,b)
   if(far<nearest){nearest=far;by=c}
  }
  if(!by)continue
  Object.assign(b,{by,takenAt:r.time,backAt:r.time+refilling,ahead:gap(b,by)})
  earn(r,by)
 }
}
// Whoever takes a bubble gets an item, unless they still hold one or have finished. Which one
// is luck, and every item that they could get is as likely as the others. Anybody can get a
// stop sign, a Red Light or a traffic cone, however many there are. A shopping cart hits whoever
// is ahead, so it is not for the leader, and neither is the Racer Chaser. There is only one of
// those in a race, whether somebody holds it or it is on the road.
function earn(r,c){
 if(c.item||c.finishTime!==null)return
 const prizes=r.placard?['sign']:[]
 if(r.wagon&&!r.chaser&&!r.cars.some(q=>q.item==='chaser')&&!leads(r,c))prizes.push('chaser')
 if(r.signal)prizes.push('light')
 if(r.pylon)prizes.push('cone')
 if(r.trolley&&!leads(r,c))prizes.push('cart')
 if(r.horn)prizes.push('horn')
 if(r.wheel&&!hasWheel(c,r.time))prizes.push('wheel')
 if(!prizes.length)return
 c.item=prizes[Math.floor(luck(r.seed,'bubble:'+r.opened++)*prizes.length)];c.itemAt=r.time
}
// The reverse of each ultimate. The flowers need nothing here.
function backfire(r,c,boost){
 const b=r.sword,left=c.ultimateEnd-r.time
 if(left<1e-9)return
 // The fire turns on the coupe, and the hot rod's missile hits its own car. One
 // that is on its way already burns out.
 if(c.ultimate==='fire'||c.ultimate==='missile'){
  for(const m of r.missiles)if(m.owner===c&&!m.burst){m.burst=r.time;m.blastSpeed=m.v}
  expire(r,c,r.time);wreck(r,c,c)
 }
 else if(c.ultimate==='autopilot'){b.spent=true;expire(r,c,r.time,boost)}
 else if(c.ultimate==='teleport'){b.spent=true;warp(r,c,-1)}
 // The truck spins round itself, and rams nobody after that.
 else if(c.ultimate==='ram'){b.spent=true;c.tusks=false;topple(r,c,c)}
 // The box car gives back all the time that it has gained so far.
 else if(c.ultimate==='drain')c.ultimateEnd=Math.max(r.time,Math.min(c.ultimateEnd,c.ultimateStart+ultimateDuration))
 else if(c.ultimate==='oil'&&!(c.slick-r.time>1e-9)){
  c.leakedAt=r.time
  c.slick=Math.min(c.ultimateEnd,b.by.ultimateEnd)
  r.puddles.push({...splash(),s:c.s,x:c.x,turn:0,born:r.time,end:c.slick,holder:c,own:true,across:0,along:-1.5})
 }
}
// Car C pulls the sword out of the road if it touches it.
function seize(r,c){
 const b=r.sword
 if(!b||b.holder||b.goneAt||r.time-b.born<landing||c===b.by||!solid(c)||Math.abs(gap(c,b))>=8||distance(c,b)>=swordReach+(r.berth?.25:0))return false
 take(r,c)
 return true
}
// From here on the sword moves with car C.
function take(r,c){
 const b=r.sword,t=ground(c.s),o=ground(b.s,c.s),dx=o.x+b.x*o.cos-t.x-c.x*t.cos,dz=o.z-b.x*o.sin-t.z+c.x*t.sin,u=cos(c.heading),v=sin(c.heading)
 Object.assign(b,{holder:c,takenAt:r.time,across:dx*u-dz*v,along:dx*v+dz*u,turn:b.turn-c.heading})
}
function wield(r,boost){
 const b=r.sword
 if(!b)return
 if(b.goneAt){if(r.time-b.goneAt>b.fade)r.sword=null;return}
 if(b.by.ultimateEnd-r.time<1e-9)return vanish(r)
 if(!b.holder){
  if(r.time-b.born<landing)return
  const near=q=>Math.abs(gap(q,b))<8&&!q.respawnAt&&q.finishTime===null
  // A shield takes it along, but it disappears at once. A ghost drives through it.
  const turtle=r.cars.find(q=>{
   if(!near(q)||!shielded(r,q))return false
   const t=ground(q.s),o=ground(b.s,q.s)
   return Math.hypot(t.x+t.cos*q.x-o.x-o.cos*b.x,t.z-t.sin*q.x-o.z+o.sin*b.x)<shieldRadius+.2
  })
  if(turtle){turtle.shieldHitAt=r.time;take(r,turtle);return vanish(r,blip)}
  if(!r.cars.some(q=>seize(r,q)))return
 }
 const c=b.holder
 if(c.ghost||shielded(r,c))return vanish(r,blip)
 if(!b.stuck&&r.time-b.takenAt>=(c===b.by?plunge:pull)-1e-9){
  b.stuck=true
  // The blow presses the car down on its springs.
  c.dive-=.55;c.sway+=.35
 }
 if(pierced(r,c))backfire(r,c,boost)
}
// The pieces of a car's hitbox where it stands on the circuit, turned with it.
function footprint(c,origin=c.s){
 const t=ground(c.s,origin),u=cos(c.heading),v=sin(c.heading),x=t.x+c.x*t.cos,z=t.z-c.x*t.sin
 return c.hitbox.pieces.map(piece=>piece.map(([a,b,p,q])=>[x+a*u+b*v,z-a*v+b*u,p*u+q*v,q*u-p*v]))
}
// The sphere is wider than the turtle. Check the nearest point on each
// edge of the returning cloud car against its circle, even on another lap.
function insideShield(c,turtle){
 const t=ground(turtle.s,c.s),x=t.x+turtle.x*t.cos,z=t.z-turtle.x*t.sin
 for(const piece of footprint(c)){
  for(let i=0;i<piece.length;i++){
   const [a,b]=piece[i],[u,v]=piece[(i+1)%piece.length],dx=u-a,dz=v-b
   const f=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
   if((a+f*dx-x)**2+(b+f*dz-z)**2<shieldRadius**2)return true
  }
 }
 return false
}
// How far a piece stays clear of one side of another, or minus how deep it is.
function clear([x,z,u,v],piece){
 let least=Infinity
 for(const p of piece)least=Math.min(least,(p[0]-x)*u+(p[1]-z)*v)
 return least
}
// How two pieces meet: the depth and the direction from A to B, or null if
// they are more than MARGIN apart. WAS holds both at the start of the step. A
// side they had already passed cannot be the one that met, so a fast car is
// never squeezed out sideways or through the other. Where corners meet and two
// sides are as good as each other, the direction lies between them.
function meet(A,B,margin,was){
 const sides=[]
 let least=Infinity,best
 for(const [i,j,way] of [[0,1,1],[1,0,-1]]){
  const on=[A,B][i],to=[A,B][j]
  for(let k=0;k<on.length;k++){
   const depth=-clear(on[k],to)
   if(depth<=-margin)return null
   const rank=was&&clear(was[i][k],was[j])<-.01?depth+10:depth
   sides.push([rank,way*on[k][2],way*on[k][3]])
   if(rank<least){least=rank;best=sides.at(-1)}
  }
 }
 let x=0,z=0
 for(const [rank,u,v] of sides){
  const weight=Math.max(0,least+.02-rank)
  x+=weight*u;z+=weight*v
 }
 // Opposite sides cancel out if one car is squarely on top of the other.
 const size=Math.hypot(x,z)
 if(size>1e-6){x/=size;z/=size}
 else [,x,z]=best
 const along=p=>p[0]*x+p[1]*z
 return {x,z,depth:Math.max(...A.map(along))-Math.min(...B.map(along))}
}
// The deepest contact between two cars. BEFORE holds copies of both from the
// start of the step.
function contact(a,b,margin=0,before){
 if(a.air||b.air)return null
 // Most pairs are nowhere near each other.
 const near=a.hitbox.reach+b.hitbox.reach+margin
 if(Math.abs(gap(a,b))>near+1||Math.abs(a.x-b.x)>near)return null
 const A=footprint(a),B=footprint(b,a.s),was=before?.map(c=>footprint(c,a.s))
 let deepest=null
 A.forEach((p,i)=>B.forEach((q,j)=>{
  const hit=meet(p,q,margin,was&&[was[0][i],was[1][j]])
  if(hit&&(!deepest||hit.depth>deepest.depth))deepest=hit
 }))
 return deepest
}
// Bumpers within a centimetre are touching.
const touching=.01
// The player taps for this and CPU drivers decide for themselves, by the same
// rules. It ignites the coupe immediately, even if the bumpers already touch,
// turns the cloud car into a ghost that no car can touch, hands the violet car to
// its autopilot, springs the gray car's first leak and lowers the tusks of the truck.
// Three cars get a second action during the speed bonus: the hoop-wing car jumps
// ahead, the clock car plants its sword and the blue car launches its missile.
function activateUltimate(r,c=r.player){
 if(r.done||!c.ultimate||c.respawnAt||c.spin||c.finishTime!==null||cooldownLeft(r,c)>0)return
 if(!c.ultimateEnd){
  c.ultimateStart=r.time
  c.ultimateEnd=r.time+ultimateDuration
  c.canTeleport=c.ultimate==='teleport'
  c.canPlant=c.ultimate==='sword'
  c.ghost=c.ultimate==='ghost'
  c.leaks=c.ultimate==='oil'?ultimateDuration/leakGap:0
  c.armed=c.ultimate==='missile'
  c.tusks=c.ultimate==='ram'
  c.v*=ultimateSpeed
  if(spotless(r,c)){
   // Any oil that it already has on its tyres comes off.
   for(const p of r.puddles)if(p.holder===c)p.end=Math.min(p.end,r.time)
   c.slick=0
  }
  // A sword in the roof turns it round before anyone else can feel it.
  if(pierced(r,c)){backfire(r,c,c.boostHeld);return 'backfire'}
  leak(r)
  if(onFire(r,c))for(const q of r.cars)if(q!==c)burnOnContact(r,c,q)
  return 'boost'
 }
 if(c.canPlant){plant(r,c);return 'sword'}
 if(c.canTeleport){warp(r,c);return 'teleport'}
 if(c.armed)return launch(r,c)
}
// Whether another tap would do anything now.
const tapAgain=(r,c)=>c.canTeleport||c.canPlant||c.armed&&!!quarry(r,c)
// The jump always covers the whole distance, whatever is in the way. WAY is -1 for
// a jump back. Carry the same lane, steering angle and momentum through a bend, so
// a car that was inside the barriers still is.
function warp(r,c,way=1){
 const previous=c.s,turn=road(previous+way*teleportDistance).angle-road(previous).angle
 c.s+=way*teleportDistance
 if(r.circuit==='neon'){
  const from=meter(previous),to=meter(c.s),a=junction(from),b=junction(to)
  if(a||b)c.x+=diagonal(c,from)*((b?.line||0)-(a?.line||0))
  if(from<edge&&to>=edge&&way>0)leaveRoof(c)
  if(c.air&&to<edge){c.air=false;c.vy=c.lift=0}
  shift(c,0)
 }
 if(r.circuit==='sugar'){
  // A warp over open water carries the car's altitude. A warp between
  // branches follows the same side of the island.
  const s=meter(c.s),from=fork(meter(previous)),to=fork(s)
  if(from||to)c.x+=(Math.sign(c.x)||1)*((to?.center||0)-(from?.center||0))
  if(overSea(c.s)||c.air&&s>=shore){
   if(!c.air)takeoff(c)
   c.lift+=road(previous).h-road(c.s).h
  }else{
   c.air=false;c.lift=c.vy=0
   shift(c,0)
  }
 }
 c.heading+=turn;c.course+=turn;c.view+=turn
 c.canTeleport=false
 c.warpedAt=r.time
 c.warpDirection=way
 // No driving time passes, so any stripe is crossed at the instant of the tap.
 // The step under way records a rival's crossing.
 checkFinish(c,previous)
 land(r,c)
 if(c===r.player)progress(r,previous,0)
}
// A missile seen from above, for a car that lands right in it.
const dart={pieces:[[[.37,-1.49,1,0],[.37,1.49,0,1],[-.37,1.49,-1,0],[-.37,-1.49,0,-1]]],reach:1.54}
// Car C has jumped into whatever is on this spot. Any car that it lands in blows up,
// unless that one is a ghost. A shield or a fire turns the blast back on it, by the
// same rules as for a car that turns solid. A missile that flies over the traffic there
// goes off, but not one that is still high above it.
function land(r,c){
 if(!solid(c))return
 solidify(r,[c])
 const m=solid(c)&&r.missiles.find(m=>!m.burst&&m.y<3&&contact(c,{...m,hitbox:dart}))
 if(m){r.missiles=r.missiles.filter(q=>q!==m);wreck(r,c,m)}
 if(!solid(c))return
 // It takes a puddle or the sword along before it can drive off.
 soak(r,0)
 seize(r,c)
}
// The ultimate of car C ends at time AT, and it starts to charge again.
function expire(r,c,at=c.ultimateEnd,boost=false){
 c.v/=ultimateSpeed
 Object.assign(c,{ultimateAt:at+cooldown,ultimateStart:0,ultimateEnd:0,canTeleport:false,canPlant:false,leaks:0,armed:false,tusks:false})
 // The driver is back in control. A boost carries on if its button is held.
 if(c.plan){c.plan=null;c.boostHeld=c===r.player&&boost}
}
// Cars pass straight through a ghost, a wreck, a car that blinks after respawning
// or one that has finished. This comes before any contact, so not even the burning
// coupe can hurt them.
function solid(c){
 return !c.air&&!c.ghost&&!c.respawnAt&&!c.blinkEnd&&c.finishTime===null
}
// The cars in BACK have just turned solid or teleported, and each blows up every car
// that it is inside. A shield turns the blast back on it, and so does a burning car, which
// destroys whatever appears inside it unless that has a shield of its own. Two
// that turn solid inside each other at the same moment both go, whatever their
// order in the race.
function solidify(r,back){
 const hits=back.flatMap(c=>{
  const victor=r.cars.find(q=>q!==c&&solid(q)&&(shielded(r,q)&&insideShield(c,q)||onFire(r,q)&&!shielded(r,c)&&contact(c,q)))
  return victor?[[c,victor]]:r.cars.filter(q=>q!==c&&solid(q)&&contact(c,q)).map(q=>[q,c])
 })
 for(const [c,by] of hits)if(solid(c)){
  if(shielded(r,by))by.shieldHitAt=r.time
  wreck(r,c,by)
 }
}
// Car BY blows up car C, which is out of the race until it respawns. Any oil
// that it had picked up burns away.
function wreck(r,c,by){
 c.blastSpeed=(by.v+c.v)*.5
 if(c.mind)refresh(c)
 r.puddles=r.puddles.filter(p=>p.holder!==c)
 if(r.sword?.holder===c)vanish(r)
 Object.assign(c,{wreckedAt:r.time,respawnAt:r.time+respawnDelay,v:0,boost:false,flame:0,slide:0,bump:0,rumble:0,blocked:0,propped:0,slick:0,spin:0})
}
function burnOnContact(r,c,q){
 if(!solid(c)||!solid(q)||shielded(r,q)||!contact(c,q,touching))return false
 wreck(r,q,c)
 return true
}
function respawn(r,c){
 // Its ultimate, its tank, its item and the light in front of it carry on as they were.
 const {model,hitbox,ultimate,ultimateAt,ultimateStart,ultimateEnd,canTeleport,canPlant,leaks,armed,tusks,fuel,spent,boostHeld,item,itemAt,wheelEnd,light}=c
 const kept={model,hitbox,ultimate,ultimateAt,ultimateStart,ultimateEnd,canTeleport,canPlant,leaks,armed,tusks,fuel,spent,boostHeld,item,itemAt,wheelEnd,light,think:0,blinkEnd:c.respawnAt+blinkTime}
 // A standing start on the ramp cannot clear the gap. Give wrecks on
 // the approach and in the water enough straight road to try again.
 const s=meter(c.s),retry=r.circuit==='sugar'&&(c.air||s>=lip-runUp&&s<shore)
 Object.assign(c,retry?vacant(r,c.s-s+lip-runUp,0,kept,c):vacant(r,c.s,c.x,kept,c))
}
// Whether cone B is on the spot, or so close in front of it that a car would only run into it.
const walled=(r,spot,b)=>standsUp(r,b)&&gap(b,spot)>-4&&gap(b,spot)<14&&Math.abs(b.x-spot.x)<spot.hitbox.wide+b.hitbox.wide+.2
// A car at the free spot closest to S and X, with everything in KEPT. It is nearly always
// right there. If the others fill the whole road, look further back.
function vacant(r,s,x,kept,own){
 const others=r.cars.filter(q=>q!==own&&!q.respawnAt&&!q.recorded)
 for(let back=0;;back++){
  const spot=Object.assign(car(s-back,x),kept)
  if(overSea(spot.s))continue
  const lo=-clearance(spot,-1)+.02,hi=clearance(spot,1)-.02,near=clamp(x,lo,hi)
  for(let i=0;i<=8*(hi-lo);i++){
   // Work outward from X a quarter of a metre at a time, on both sides.
   spot.x=near+(i%2?1:-1)*Math.ceil(i/2)*.25
   if(spot.x>=lo&&spot.x<=hi&&!others.some(q=>contact(spot,q,.02))&&!r.cones.some(b=>walled(r,spot,b)))return spot
  }
 }
}

// The Racer Chaser: a driverless police car that hunts whoever is in first place. It is not
// one of the CARS, so it has no place in the race, and nothing that happens to racers can
// happen to it. BY summoned it and TARGET is the racer that it is after.
// It appears BEHIND metres back and fades in for ARRIVING seconds. Until then it blinks like
// a car that has just respawned, so it touches nobody. After it has lost its target it is a
// ghost, and fades out for DEPARTING seconds.
const behind=8,arriving=.5,departing=.9
// It loses a target that has been too far ahead for LOSING seconds in a row. Too far is FAR
// metres, or SLACK more than there were when it took up this target. So does one that is
// more than PASSED metres behind it.
const farAhead=150,slackAhead=60,losing=3,passed=15
// Seconds for which its red lights or its blue one are on. Faster flashing could set off a
// seizure.
const flashing=.25
const flash=time=>Math.floor(time/flashing+1e-6)%2?'blue':'red'
const beacon=r=>flash(r.time-r.chaser.born)
// How much of it there is, from 0 to 1.
function presence(r){
 const {born,goneAt}=r.chaser
 return clamp(((goneAt||r.time)-born)/arriving,0,1)*(goneAt?clamp(1-(r.time-goneAt)/departing,0,1):1)
}
// Whether C is ahead of everybody who is still racing. Once the winner has crossed the line,
// that is whoever comes next, and so on.
const leads=(r,c)=>c.finishTime===null&&!r.cars.some(q=>q.finishTime===null&&q.s>c.s)
// Whom to hunt. A racer that it has just destroyed does not count until it is back on the
// road.
function leader(r){
 const {caught}=r.chaser||{},cars=r.cars.filter(c=>c!==caught||!c.respawnAt)
 return cars.find(c=>leads({cars},c))
}
// Take the radius at the instant of the tap. Each wave carries its own pushes
// so crossing waves add up and driving into an old ring does nothing.
const hornRadius=10,waveLife=.84
function honk(r,by){
 const hits=[]
 for(const car of r.cars){
  if(car===by||!solid(car))continue
  const x=car.x-by.x,s=gap(car,by),d=Math.hypot(x,s)
  if(d>hornRadius)continue
  const kick=5.4-.22*d
  hits.push({car,at:r.time+.28*d/hornRadius,x:d?kick*x/d:kick,s:d?kick*s/d:0,k:0})
 }
 r.waves.push({by,born:r.time,hits})
}
function scatter(r){
 for(const wave of r.waves)for(const hit of wave.hits){
  const {car,at}=hit
  if(!solid(car)){hit.k=1;continue}
  if(hit.k===1||r.time<at)continue
  const k=1-Math.max(0,1-(r.time-at)/.55)**3,delta=k-hit.k
  hit.k=k
  const previous=car.s
  car.s+=hit.s*delta
  shift(car,hit.x*delta)
  checkFinish(car,previous)
 }
 while(r.waves.length&&r.time-r.waves[0].born>=waveLife)r.waves.shift()
}
// The wheel changes response and traction, leaving top speed and maximum turn rate alone.
const wheelDuration=15
const hasWheel=(c,time)=>c.wheelEnd>0&&c.wheelEnd-time>1e-9
const response=(c,time)=>hasWheel(c,time)?10:1
const braking=(c,time)=>hasWheel(c,time)?3:1
function wheelGlow(r,c){
 if(r.done||!hasWheel(c,r.time))return 0
 const left=c.wheelEnd-r.time
 return clamp(Math.min((wheelDuration-left)/.45,left/1.5),0,1)
}
// Whether a tap on the item would do anything now.
function hasGround(c){
 if(!layout)return true
 if(c.item==='sign')return !c.air&&!overSea(c.s-signRadius)
 if(c.item==='cone')return !c.air&&!overSea(c.s-droppedAt)
 return c.item!=='cart'||!c.air
}
const canSummon=(r,c=r.player)=>!r.done&&!!c.item&&hasGround(c)&&!c.respawnAt&&!c.spin&&c.finishTime===null&&(['sign','cone','cart','horn','wheel'].includes(c.item)||(c.item==='light'?!r.light&&r.cars.some(q=>q!==c&&q.finishTime===null):!r.chaser&&!leads(r,c)))
function summon(r,c=r.player){
 if(!canSummon(r,c))return
 const {item}=c
 c.item=null
 if(item==='wheel'){c.wheelEnd=r.time+wheelDuration;return item}
 if(item==='horn'){honk(r,c);return item}
 if(item==='sign'){putUp(r,c);return item}
 if(item==='cone'){drop(r,c);return item}
 if(item==='cart'){push(r,c);return item}
 if(item==='light'){halt(r,c);return item}
 const p=r.chaser=vacant(r,c.s-behind,c.x,{hitbox:r.wagon,v:chaserSpeed,flame:1,by:c,born:r.time,blinkEnd:r.time+arriving,target:null,reach:0,farAt:0,caught:null,goneAt:0})
 // In a bend it is already turning, as a car is that has come this far at full speed.
 const {k}=road(p.s),most=agility(p.v)
 p.lock=clamp(k*p.v/(1-k*p.x)/most,-1,1)
 p.yaw=p.lock*most
 p.slip=p.yaw/bite(p.v)
 p.heading+=p.slip
 const side=Math.sign(p.x)
 p.x=side*Math.min(Math.abs(p.x),clearance(p,side)-.02)
 pursue(r)
 return 'chaser'
}
// Keep to whoever leads, and notice when there is nobody left to hunt. Race distance counts
// here, because GAP starts again after half a lap.
function pursue(r){
 const p=r.chaser,q=leader(r)
 if(p.goneAt)return
 if(!q||q===p.by)return leave(r)
 const ahead=q.s-p.s
 if(q!==p.target)Object.assign(p,{target:q,reach:Math.max(farAhead,ahead+slackAhead),farAt:0,think:0})
 if(ahead<=p.reach)p.farAt=0
 else p.farAt||=r.time
 if(ahead<-passed||p.farAt&&r.time-p.farAt>=losing-1e-9)leave(r)
}
function leave(r){
 Object.assign(r.chaser,{goneAt:r.time,ghost:true,target:null})
}
// It drives on by the rules of any other car, with an autopilot at the wheel.
function chase(r,dt){
 const p=r.chaser
 if(!p)return
 if(p.goneAt&&r.time-p.goneAt>=departing-1e-9){r.chaser=null;return}
 if(p.blinkEnd&&p.blinkEnd-r.time<1e-9)p.blinkEnd=0
 pursue(r)
 const factor=chaserSpeed/topSpeed,{turn,brake}=autopilot(r,p,dt,factor),before={...p}
 drive(p,turn,dt,brake,false,factor)
 if(p.air&&road(p.s).h+p.lift<=sea){r.chaser=null;return}
 for(const b of r.cones)ram(r,p,b,before,turn,dt)
 p.propped=propping(r,p)
 // It is not in the race, so the finish line means nothing to it.
 p.finishTime=null
 for(const c of r.cars)strike(r,c)
}
// Whoever touches it is destroyed, whoever ran into whom, but not the racer that summoned
// it. It does not even slow down. A green shield pushes it aside.
function strike(r,c){
 const p=r.chaser
 if(c===p.by||!solid(p)||!solid(c))return
 if(shielded(r,c)){
  // The Chaser can press against the shield for several physics steps.
  if(yieldTo(p,guarded(c))){
   if(r.time-(c.chaserTouchAt??-Infinity)>.35)c.shieldHitAt=r.time
   c.chaserTouchAt=r.time
  }
  return
 }
 if(!contact(p,c,touching))return
 wreck(r,c,p)
 // There is nothing left to brake for.
 p.think=0
 if(c!==p.target)return
 // It does not wait for its target to come back.
 p.caught=c
 const next=leader(r)
 if(next&&next.s>p.s)pursue(r)
 else leave(r)
}
// Move the Chaser out of the shield of C, which does not move at all. If the rail is in the
// way, it drops back.
function yieldTo(p,c){
 for(let i=0;i<9;i++){
  const hit=contact(p,c)
  if(!hit)return i>0
  const {x,z,depth}=hit,t=road(p.s)
  p.s-=depth*(x*t.sin+z*t.cos)
  p.s-=Math.abs(shift(p,-depth*(x*t.cos-z*t.sin)))
 }
 return true
}

// The stop sign: it appears on the road behind the racer who puts it up, BY, stands there for
// STANDING seconds and then fades away for SINKING seconds, in which it does nothing any more.
// Around it lies a circle, like those of the truck and the box car but only half as wide.
// Inside, everybody but that racer drives at SLOWDOWN times the speed that they would have,
// from the first moment there to the last. There can be any number of signs, and where two
// circles overlap they slow nobody down twice.
// A sign fades in for RISING seconds. The circle does not wait for that, because whoever
// follows closely is there before. But only then is the sign itself in the way, see crash().
const signRadius=6,slowdown=.8,rising=.4,standing=15,sinking=.8
const standsUp=(r,b)=>b.end-r.time>1e-9
const rooted=(r,b)=>standsUp(r,b)&&r.time-b.born>rising-1e-9
// How much of a sign there is, from 0 to 1.
const erected=(r,b)=>clamp((r.time-b.born)/rising,0,1)*clamp(1-(r.time-b.end)/sinking,0,1)
function putUp(r,c){
 // The circle ends right under the car.
 const s=c.s-signRadius
 r.signs.push({by:c,s,x:itemLane(s,c.x,wall),heading:road(s).angle,hitbox:r.placard,born:r.time,end:r.time+standing,struckAt:-9,way:1})
}
const heldUp=(r,c)=>r.signs.some(b=>b.by!==c&&standsUp(r,b)&&inCircle(r,c,b,signRadius))
// RATE is how fast car C drives compared with how fast it would without any signs, see
// drive(). The speed itself changes at the edge of the circle, both on the way in and out.
function obey(r,c){
 if(c.air)return
 const rate=heldUp(r,c)?slowdown:1
 if(rate===c.rate)return
 c.v*=rate/c.rate;c.rate=rate
}
// The shorter way for car C round something in the road, unless the rail is there: 1 to the right
// or -1 to the left, and how many metres that takes.
function detour(c,b){
 const off=b.x-c.x,wide=c.hitbox.wide+b.hitbox.wide,way=off?-Math.sign(off):-Math.sign(c.x)||1,room=wide-Math.abs(off)
 return way*c.x+room>clearance(c,way)?[-way,wide+Math.abs(off)]:[way,room]
}
// Car C runs into sign B, which gives no more than the ground it stands in. That costs as much
// speed as running into a car at rest. Then the sign throws it off to the side, so that it
// never gets stuck there. A shield, a ghost and a blinking car pass right through. BEFORE is a
// copy of the car from before this step.
function crash(r,c,b,before){
 if(!rooted(r,b)||!solid(c)||shielded(r,c))return
 const hit=contact(c,b,0,[before,b])
 if(!hit)return
 const {x,z,depth}=hit,t=road(c.s),along=depth*(x*t.sin+z*t.cos),across=depth*(x*t.cos-z*t.sin),[way,room]=detour(c,b)
 if(r.time-c.struckAt>.35){collide(c,{v:0,course:c.course},Math.atan2(x,z),true);b.struckAt=r.time;b.way=way}
 c.struckAt=r.time
 c.s-=along;shift(c,-across)
 if(Math.abs(along)>Math.abs(across))c.shove=way*Math.max(3,6.5*room,way*c.shove)
}

// The traffic cone: it appears on the road right behind the racer who drops it, BY, and stands
// there for as long as a stop sign. It is a piece of barrier in the middle of the road. So
// whatever the rail stops, it stops as well: that racer too, and a ghost, a shield, a blinking
// car and the Racer Chaser. It never moves, throws nobody off to the side and slows nobody down
// who does not touch it. There can be any number of cones.
// It only fades in for show. It is FIRM from the first moment at which nobody is on the spot.
const droppedAt=4.5
const firm=(r,b)=>b.firm&&standsUp(r,b)
const onRoad=c=>!!c&&!c.respawnAt&&c.finishTime===null
function drop(r,c){
 const s=c.s-droppedAt
 r.cones.push({by:c,s,x:itemLane(s,c.x,wall),heading:road(s).angle,hitbox:r.pylon,born:r.time,end:r.time+standing,firm:false})
 harden(r)
}
function harden(r){
 for(const b of r.cones)b.firm||=![...r.cars,r.chaser].some(c=>onRoad(c)&&contact(c,b))
}
// Car C drives against cone B. This is barrier() for something with sides all round: the car
// loses the speed that it has into the cone and carries on along it, if anything is left. With
// its nose against it, it sticks there until the driver turns away. BEFORE is a copy of the car
// from before this step, and DT is 0 if the cone has held it up already in this step.
const aside=6
function ram(r,c,b,before,turn,dt){
 if(!onRoad(c)||!firm(r,b))return
 const hit=contact(c,b,0,[before,b])
 if(!hit)return
 const t=road(c.s),{depth}=hit,normal=Math.atan2(hit.x,hit.z),off=normal-t.angle,u=sin(off),w=cos(off)
 c.s-=depth*w
 // With the rail in the way as well, it does not fit through between the two.
 c.s-=Math.abs(shift(c,-depth*u))*(gap(b,c)<0?-1:1)
 const delta=c.course-t.angle,fast=c.v,sideways=fast*sin(delta),into=fast*cos(c.course-normal)
 if(into>0){
  const along=fast*cos(delta)-into*w,most=Math.max(aside,Math.abs(sideways)),across=clamp(sideways-into*u,-most,most)
  c.v=Math.hypot(along,across)
  if(into>1&&r.time-c.struckAt>.35){
   c.v*=1-.5*into/(into+fast)
   c.bump=clamp(into*.07,.15,1)
   if(into>4)c.shove=-.16*into*u
   c.sway+=u*Math.min(1.2,into*.08);c.dive-=w*Math.min(.9,into*.02)
  }
  c.course=c.v>.5||c.spin?t.angle+Math.atan2(across,along):c.heading
 }
 c.struckAt=r.time
 const lean=turned(c.heading-normal),away=Math.abs(lean)<.1?turn:turn*lean>0
 c.v=Math.max(0,c.v-(3+40*Math.max(0,cos(lean)))*(away?.4:1)*dt)
}
// Which way a car has to turn to get off the cone that it stands in front of, or 0.
function propping(r,c){
 const b=onRoad(c)&&r.cones.find(b=>{
  const hit=firm(r,b)&&contact(c,b,.2)
  return hit&&cos(c.heading-Math.atan2(hit.x,hit.z))>.3
 })
 return b?c.propped||detour(c,b)[0]:0
}

// The shopping cart: it comes out of the nose of whoever uses it, BY, fades in for EMERGING seconds
// and rolls off dead straight the way that the car points, at CARTSPEED, which is more than any car
// can do. It never steers, so in a bend it ends up at the rail. Nothing but a collision stops it,
// however long that takes: with a racer, the rail, a traffic cone, a stop sign, the sword, the
// Racer Chaser or another cart. Then it bounces off and fades away for TUMBLING seconds, in which
// it touches nobody. It counts from the first moment. Only its owner never gets in its way, and it
// passes through a ghost, a wreck and a blinking car like any other car does.
const cartSpeed=1.5*topSpeed,emerging=.35,tumbling=.7
// Any racer that it hits spins round once, for SPINNING seconds, and has no control of the car at
// all until then. The tyres take off SKID metres a second every second. A shield keeps it off.
const spinning=1.2,skid=16
const rolls=b=>!b.goneAt
// How much of a cart there is, from 0 to 1.
const solidity=(r,b)=>clamp((r.time-b.born)/emerging,0,1)*(rolls(b)?1:clamp(1-(r.time-b.goneAt)/tumbling,0,1))
// A cart with its middle right at the front bumper of car C.
function ready(r,c){
 const t=road(c.s),off=c.heading-t.angle,front=Math.max(...c.hitbox.pieces.flat().map(p=>p[1]))
 return {by:c,hitbox:r.trolley,s:c.s+front*cos(off)/(1-t.k*c.x),x:c.x+front*sin(off),heading:c.heading,course:c.heading,v:cartSpeed,travel:0,born:r.time,goneAt:0,way:1}
}
function push(r,c){
 r.carts.push(ready(r,c))
 // The autopilot sees it at once.
 for(const q of r.cars)if(q.plan)q.think=0
}
// Roll on in a straight line, whatever the road does.
function trundle(b,dt){
 const t=road(b.s),far=b.v*dt,delta=b.course-t.angle,ds=far*cos(delta)/(1-t.k*b.x)
 b.s+=ds;b.x+=far*sin(delta-.5*t.k*ds);b.travel+=far
}
function offRoad(b){
 const side=Math.sign(b.x)||1
 return overSea(b.s)||side*b.x>=clearance(b,side)
  ||layout&&-side*b.x>=clearance(b,-side)
}
function roll(r,dt){
 for(const b of r.carts){
  trundle(b,dt)
  if(!rolls(b)){
   // It slows down and turns as it fades.
   b.v*=Math.exp(-3*dt);b.heading+=b.way*3*Math.exp(-3*(r.time-b.goneAt))*dt
   b.x=clamp(b.x,-clearance(b,-1),clearance(b,1))
  }
 }
 for(const b of r.carts)if(rolls(b))bump(r,b)
 r.carts=r.carts.filter(b=>!overSea(b.s)&&(rolls(b)||r.time-b.goneAt<tumbling-1e-9))
}
// What cart B runs into, if anything. It is over for the cart with the first contact.
function bump(r,b){
 const {heading}=b,end=(v,course=heading,way=Math.sign(b.x)||1)=>Object.assign(b,{goneAt:r.time,v,course,way})
 const hit=r.cars.filter(c=>c!==b.by&&solid(c)&&contact(b,shielded(r,c)?guarded(c):c,touching))
 for(const c of hit){
  if(shielded(r,c))c.shieldHitAt=r.time
  else topple(r,c,b)
 }
 if(hit.length)return end(.7*hit[0].v,hit[0].course,Math.sign(b.x-hit[0].x)||1)
 const cop=r.chaser,{sword}=r,post=r.signs.find(q=>rooted(r,q)&&contact(b,q)),other=r.carts.find(q=>q!==b&&rolls(q)&&contact(b,q))
 if(post){post.struckAt=r.time;post.way=Math.sign(post.x-b.x)||1}
 if(other)Object.assign(other,{goneAt:r.time,v:8,course:other.heading+pi,way:-1})
 if(post||other||r.cones.some(q=>firm(r,q)&&contact(b,q))||sword&&!sword.holder&&!sword.goneAt&&Math.abs(gap(b,sword))<8&&distance(b,sword)<swordReach)return end(8,heading+pi)
 if(cop&&solid(cop)&&contact(b,cop,touching))return end(.7*cop.v,cop.course)
 if(!offRoad(b))return
 const {angle}=road(b.s),along=cos(heading-angle)
 end(.35*cartSpeed*Math.abs(along),along<0?angle+pi:angle,-Math.sign(b.x))
}
// Car C spins away from the side that cart or truck B has hit it on. Whoever was braking for a
// light cannot help it, see touch().
function topple(r,c,b){
 Object.assign(c,{spin:spinning,spinWay:Math.sign(c.x-b.x)||1,plan:null,boost:false,propped:0,blocked:0,bump:.8})
 c.dive-=.45;c.sway+=.3*c.spinWay
 if(c.mind)refresh(c)
 if(facing(c))c.stood=true
}

// The Red Light: a traffic light appears in front of everybody who is still racing, except for
// the racer who uses it, BY. Any number of racers can hold one, but there is never more than one
// use of it at a time. It is green for DWELL seconds, then yellow and then red for as long, and
// whoever still moves while it is red explodes. Then it fades away for DIMMING seconds, in which
// it does nothing any more. It fades in for GLEAMING seconds. LIGHT is the colour that a car sees
// in front of it, or 'over' while that fades away.
const dwell=3,gleaming=.5,dimming=.8,phases=['green','yellow','red','over']
// The brakes are the same as ever. A stop from top speed takes longer than the light is yellow,
// so whoever drives that fast has to brake while it is still green.
const facing=c=>!!c.light&&c.light!=='over'
// Slower than CRAWL counts as standing. Whoever has stopped and keeps the brake down is safe even
// if somebody else pushes the car, and so is whoever was hit from behind while braking. STOOD
// says so.
const crawl=1
function halt(r,c){
 r.light={by:c,born:r.time}
 for(const q of r.cars)if(q!==c&&q.finishTime===null){q.light='green';q.stood=false}
 // The autopilot sees it at once.
 for(const q of [...r.cars,r.chaser])if(q?.plan)q.think=0
}
function change(r){
 const b=r.light
 if(!b)return
 const age=r.time-b.born+1e-9,over=age>=3*dwell+dimming,tone=phases[Math.min(3,Math.floor(age/dwell))]
 for(const c of r.cars)if(c.light)c.light=over||c.finishTime!==null?null:tone
 if(over)r.light=null
}
// How much of the lights there is, from 0 to 1.
function shining(r){
 const age=r.time-r.light.born
 return clamp(age/gleaming,0,1)*clamp(1-(age-3*dwell)/dimming,0,1)
}
// A shield, a ghost and a car that blinks or has exploded get away with it, but only for as long
// as that lasts. An explosion at a red light takes longer than any other: the car is not back
// until two seconds after the light has gone. Otherwise it would cost less than to stop.
function caughtMoving(r,inputs){
 if(!r.light)return
 r.cars.forEach((c,i)=>{
  // Nobody can brake in a spin. What counts is what they do after it.
  if(!c.light||c.spin)return
  if(!inputs[i]?.brake)c.stood=false
  else if(c.v<=crawl)c.stood=true
  if(c.light!=='red'||c.stood||c.v<=crawl||!solid(c)||shielded(r,c))return
  wreck(r,c,c)
  c.respawnAt=r.light.born+3*dwell+dimming+2*respawnDelay
 })
}
// When car C has to stand still: once the light turns red, or later if something protects it
// until then. Infinity if it can just drive on.
function deadline(r,c){
 if(!facing(c))return Infinity
 const red=r.light.born+2*dwell,due=Math.max(red,c.blinkEnd,c.ghost||shielded(r,c)?c.ultimateEnd:0)
 return due-red<dwell-1e-9?due:Infinity
}
// The steering of a driver who stops in LANE. Much lock makes a braking car slide, see
// powerslide(), and then it takes up to twice as long to stop. So turn no further than that,
// unless the car runs out of road on the outside of the bend, and do not go far to the side.
function gently(c,lane){
 const turn=helm(c,clamp(lane,c.x-1.2,c.x+1.2)),out=-Math.sign(turn),wide=c.x*out+.5*c.v*sin(c.course-road(c.s).angle)*out
 const most=c.blocked||c.v<13||wide>5.6?1:.34
 return clamp(turn,-most,most)
}
// How many seconds car C takes to stand still if it brakes from now on, but no more than MOST. A
// copy of it runs through the same physics.
function stopTime(r,c,most){
 const q={...c},pace=.05,factor=c.ultimateEnd>r.time?ultimateSpeed:1
 let t=0
 while(t<most&&q.v>.5*crawl){drive(q,gently(q,clamp(q.x,-4.5,4.5)),pace,true,false,factor,r.time+t);t+=pace}
 return t
}
// Whether C has to be on the brakes right now to make it with SPARE seconds to go, or to stay
// where it is. A ROUGH answer takes the road to be straight, which is enough to look ahead.
function mustStop(r,c,spare=.1,rough=false){
 const left=deadline(r,c)-r.time-spare,{v}=c
 // No car stops any faster or takes any longer than this.
 const extra=hasWheel(c,r.time)?Math.min(Math.max(0,left),c.wheelEnd-r.time)*(braking(c,r.time)-1):0
 return left+extra<=v/22||left<v/11+.5&&(rough?left+extra<=v/18:stopTime(r,c,left+.05)>=left)
}

// The autopilot tries out the next two seconds before it drives them. Copies of
// its own car and of the traffic around it run through the same physics, once
// for each lane it could take, and it picks the run that gets furthest without
// touching anything. That also finds the shortest line through each bend. It
// thinks again ten times a second. The Racer Chaser drives the same way. FACTOR is how much
// faster than other cars either of them is.
const foresight=2,boxLength=2.3,lanes=[0,-1.4,1.4,-2.8,2.8,-4.2,4.2,-5.5,5.5]
function autopilot(r,c,dt,factor=ultimateSpeed){
 c.think=(c.think||0)-dt
 if(!c.plan||c.think<=0){
  c.plan=choose(r,c,factor)
  // Think twice as fast in a tight spot.
  c.think=c.plan.risk>1?.05:.1
 }
 return heed(r,c,c.plan,follow(c,c.plan,dt,untouchable(r,c.target)))
}
// It stops for a red light, at the last moment.
const heed=(r,c,plan,input,rough)=>mustStop(r,c,.6,rough)?{turn:plan.swerve>0?input.turn:gently(c,r.cars.some(q=>q!==c&&Math.abs(gap(q,c))<60)?plan.lane:c.x),brake:true,boost:false}:input
// A plan is a lane to take. In an emergency the car may first brake for a while,
// or swerve at full lock. It holds boost until the tank is empty, and presses it
// again once it has refilled. The Chaser never boosts, and brakes to stay behind PREY.
function follow(c,plan,dt,prey){
 const brake=plan.brake>0||!!prey&&crowds(c,prey)
 const turn=plan.swerve>0?plan.side:helm(c,plan.lane,plan.sharp?.35:.9)
 plan.brake-=dt;plan.swerve-=dt
 // The player may still have been holding the button. Let go before pressing it.
 return {turn,brake,boost:!c.by&&!brake&&!c.spent&&(c.boost||!c.boostHeld)}
}
// The target of the Chaser, if a hit would do nothing to it right now.
const untouchable=(r,q)=>q&&(!solid(q)||shielded(r,q))?q:null
// Whether C has to brake to end up TAILING metres behind Q, which is a couple of car lengths
// between the bumpers. Closer than that it drops back again.
const tailing=14
function crowds(c,q){
 const room=q.s-c.s-tailing
 return c.v-q.v>(room>0?Math.sqrt(24*room):.6*room)
}
// Hold a lane to within half a metre at full speed. Lock for the bend just
// ahead comes first, then a correction toward the lane, which takes about TAU seconds.
// SLOPE is how fast the lane itself moves across the road, per metre.
function helm(c,lane,tau=.9,slope=0){
 if(c.blocked)return -c.blocked
 if(c.propped)return c.propped
 const v=Math.max(c.v,5),t=road(c.s),k=road(c.s+.25*v).k
 // Once alongside the island, follow the selected branch's tangent.
 // Aim into the straight before takeoff so the car keeps its lane in air.
 if(layout){
  const s=meter(c.s)
  if(course===circuits.sugar&&s>=lip-128&&s<shore+48){lane=clamp(lane,-3.6,3.6)*(1-easeHill((s-lip+128)/88));slope=0}
  const branch=layout.fork(s)
  if(branch){
   // Hold the incoming diagonal until the divider reappears.
   const side=Math.sign(c.x)||Math.sign(lane)||1
   const crossing=course===circuits.neon
   const path=crossing?diagonal(c,s):side
   const at=d=>{
    const b=layout.fork(s+d)
    return b?path*(crossing?b.line:b.center):0
   },look=.24*v
   const angle=d=>Math.atan((at(d+2)-at(d-2))/4)
   const bend=(angle(look+4)-angle(look-4))/8*v
   const aim=t.angle+angle(0)+clamp((at(0)-c.x)/(.64*v),-.18,.18)
   return clamp(bend/agility(v)+5.5*turned(aim-c.course)-.2*(c.yaw-bend),-1,1)
  }
 }
 const bend=k*v/(1-k*c.x)/agility(v)
 const most=tau<.5?.32:.22,target=t.angle+slope+clamp((lane-c.x)/(tau*v),-most,most)
 return clamp(bend+5.5*turned(target-c.course)-.2*(c.yaw-t.k*v),-1,1)
}
function choose(r,c,factor){
 const others=nearby(r,c),old=c.plan?.lane??clamp(c.x,-5.5,5.5)
 // Close to its target, the Chaser also tries the lane that this one is heading for.
 const aim=c.target&&Math.abs(c.target.s-c.s)<scent?[foresee(c.target).lane]:[]
 let best={score:-Infinity}
 const consider=(lane,brake=0,side=0,swerve=0,sharp=false)=>{
  const plan={lane,brake,side,swerve,sharp},change=.05*Math.abs(lane-old)
  const run=rehearse(r,c,others,plan,best.score+change,factor)
  if(run)best={...plan,...run,score:run.score-change}
 }
 for(const lane of [old,old-.5,old+.5,...aim,...lanes])consider(clamp(lane,-5.5,5.5))
 // Only if every lane at full speed ends in contact.
 if(best.risk>1)for(const lane of [old,...aim,...lanes])consider(clamp(lane,-5.5,5.5),0,0,0,true)
 // At rest in front of a cone it is no use to wait: that would look best for ever.
 const waits=c.v>3||!r.cones.some(b=>standsUp(r,b)&&gap(b,c)>0&&gap(b,c)<14)
 if(best.risk>1)for(const brake of waits?[0,.25,.7]:[0]){
  if(brake)for(const lane of [0,-2.8,2.8,-5.5,5.5])consider(lane,brake)
  for(const side of [-1,1])for(const swerve of [.15,.35])consider(clamp(c.x+3*side,-5.5,5.5),brake,side,swerve)
 }
 return best
}
// The cars that could meet C within its foresight, or leak oil in its way. It cannot
// see a ghost, not even one that is about to turn solid. The Racer Chaser counts for all
// but the racer that summoned it, and looks past that one and its target itself.
function nearby(r,c){
 const reach=(front,back)=>12+foresight*Math.max(0,front-back)
 return [...r.cars,r.chaser].filter(q=>{
  if(!q||q===c||q.ghost||q.finishTime!==null||q===c.by||q===c.target||q.by===c)return false
  const ahead=gap(q,c)
  return ahead>0?ahead<reach(Math.max(topSpeed*1.15,c.v),q.leaks?0:q.v):-ahead<reach(q.by?q.v:q.v&&topSpeed*ultimateSpeed,c.v)
 })
}
// Nobody can tell what another driver is about to do, whoever that is. So everybody is
// taken to straighten up on the way that they are drifting, and gets more room the more
// they move about. A car that slides on oil could go anywhere, and one whose nose dips
// is braking and will not let go at once.
const foresee=q=>{
 const drift=q.v*sin(turned(q.course-road(q.s).angle))
 return {...q,mind:null,plan:null,lane:clamp(q.x+.4*drift,-6.2,6.2),dips:q.pitch<-.02,berth:Math.min(2.2,1.35+.25*Math.abs(drift)+(q.slick?.6:0))}
}
// How the Chaser lines up with its target: from SCENT metres away, and the more so the
// closer it gets. Hitting anybody else costs more than that can ever bring.
const scent=70,keen=.7,bystander=200
// Drive copies of C and the cars around it along one plan. Returns how it went,
// or nothing as soon as it can no longer beat the best score so far.
function rehearse(r,c,near,plan,best,factor){
 const me={...c,mind:null},drill={...plan},others=near.map(foresee),prey=c.target&&foresee(c.target)
 // Oil, circles and the sword do not know the Chaser, so it is among the others but not in
 // the world. When it plans for itself, it goes round them like anybody else.
 const traffic=prey?[...others,prey]:others,ahead=r.signs.filter(b=>gap(b,c)>-signRadius&&gap(b,c)<200),world={time:r.time,cars:[me,...traffic.filter(q=>!q.by)],puddles:r.puddles.map(p=>({...p,own:false})),signs:c.by?[]:ahead.filter(b=>b.by!==c),cones:r.cones.filter(b=>standsUp(r,b)&&gap(b,c)>-20&&gap(b,c)<200).map(b=>({...b,firm:true})),sword:null,light:r.light,missiles:[],carts:c.by?[]:r.carts.filter(b=>rolls(b)&&b.by!==c).map(b=>({...b})),berth:1.15,done:false}
 // The sword may be in the roof of a car that is far from here. It must not pierce the
 // real one a dozen times over, so that car gets a copy as well.
 const {holder}=r.sword||{}
 if(r.sword)world.sword={...r.sword,holder:holder&&(holder===c?me:others[near.indexOf(holder)]??{...holder})}
 const free=!r.sword?.holder
 const darts=r.missiles.filter(m=>m.target===c&&m.line!==null&&!m.burst)
 let risk=0,cost=0,input={turn:c.lock,brake:false,boost:c.boost}
 // The cones hold up everybody, as they do in the race.
 const beside=q=>world.cones.some(b=>Math.abs(gap(b,q))<9)&&{...q},prop=(q,was,turn,dt)=>{
  for(const b of world.cones)ram(world,q,b,was,turn,dt)
  q.propped=propping(world,q)
 }
 // The next half second needs small steps, and the rest can do with fewer.
 for(let t=0,tick=1/60;t<foresight-1e-9;){
  if(t>=.5-1e-9)tick=.05
  t+=tick
  drain(world,tick)
  world.time=r.time+t
  change(world)
  for(const q of world.cars)if(q.blinkEnd&&q.blinkEnd<=world.time)q.blinkEnd=0
  // A large step acts on the steering too soon. Commands that take effect one
  // step late make up for it.
  const {turn,brake,boost}=input
  input=heed(world,me,drill,follow(me,drill,tick,untouchable(world,prey)),true)
  for(const q of traffic){
   if(q.respawnAt){
    if(q.respawnAt>world.time)continue
    q.blinkEnd=q.respawnAt+blinkTime
    q.respawnAt=0;q.heading=q.course=road(q.s).angle
   }
   // The Chaser comes straight for its target.
   const lane=q.by&&q.target===c?clamp(me.x,-6.2,6.2):q.lane,{v}=q,steer=helm(q,lane),was=beside(q)
   drive(q,steer,tick,q.dips&&t<.25||mustStop(world,q,0,true),q.boost,q.by?chaserSpeed/topSpeed:q.ultimateEnd>world.time?ultimateSpeed:1,world.time-tick)
   if(was)prop(q,was,steer,tick)
   // The Chaser comes up too fast to count on anybody to speed up in time.
   if(c.by)q.v=Math.min(q.v,v)
  }
  const was=beside(me),weight=25*tick*Math.exp(-t),{slick}=me
  drive(me,turn,tick,brake,boost,factor,world.time-tick)
  if(was){
   for(const b of world.cones){const hit=b.end>world.time&&contact(me,b,.15);if(hit)risk+=weight*(hit.depth>0?40:10)}
   prop(me,was,turn,tick)
  }
  obey(world,me)
  // It goes round a stop sign like everybody else, if there is room.
  if(me.rate<1)cost+=3*weight
  // The sign itself is as hard as a car. The Chaser could drive right through it, but does not.
  for(const b of ahead)if(b.end>world.time&&!(me.blinkEnd>world.time)&&Math.abs(gap(b,me))<6){
   const hit=contact(me,b,.15)
   if(hit)risk+=weight*(hit.depth>.15?40+40*hit.depth:10)
  }
  // Oil cannot fool the autopilot, but it might still be there when the driver
  // takes over, so go round it and leave a little room.
  leak(world);soak(world,tick)
  if(me.slick!==slick)risk+=12*Math.exp(-t)
  // A shopping cart rolls on until it hits somebody or the rail.
  for(const b of world.carts)if(rolls(b)){
   trundle(b,tick)
   if(offRoad(b))b.goneAt=world.time
   else if(!(me.blinkEnd>world.time)&&contact(me,b,.3)){b.goneAt=world.time;risk+=60*Math.exp(-t)}
  }
  // The later steps are too long to notice every drop, so keep well clear of it.
  for(const p of world.puddles)if(!p.holder&&onOil({time:world.time,berth:1.45},me,p))cost+=2*weight
  // The sword would put an end to the autopilot. Even if it looks too late to miss it,
  // a plan that nearly does is better.
  wield(world)
  if(free&&world.sword?.holder===me){risk+=60*Math.exp(-t)*(1-.15*Math.min(3,Math.abs(me.x-world.sword.x)));world.sword=null}
  // A missile comes past at a known moment, on a known line.
  for(const {line,due} of darts)if(due>world.time-tick&&due<=world.time){
   const room=clearOf(me,line)-.1
   if(room<0)risk+=80-20*room
   else cost+=10*Math.max(0,1-room/.6)
  }
  for(const q of others){
   if(q.respawnAt||Math.abs(gap(q,me))>12)continue
   const room=space(world,me,q)
   if(q.ghost)continue
   // A blinking car is harmless until just before it is solid again.
   if(Math.max(q.blinkEnd,me.blinkEnd)-.3>world.time){if(room<0)cost+=.2*weight;continue}
   // Give the Chaser, and a car that burns or could, a much wider berth.
   const fiery=!!q.by||ramming(world,q)||q.ultimate==='fire'&&(q.ultimateEnd>0||!cooldownLeft(world,q)),margin=fiery?2.4:q.berth
   const hit=room<.3&&contact(me,shielded(world,q)?guarded(q,1):q,.12)
   if(hit)risk+=weight*(fiery?3:1)*(hit.depth>0?40+40*hit.depth:10)+(c.by?bystander:0)
   else if(room<margin)cost+=weight*6*(1-Math.max(0,room)/margin)**2
  }
  if(me.blocked)risk+=8*weight
  else risk+=8*weight*Math.max(0,Math.abs(me.x)-6.5)
  cost+=.5*me.rumble*weight
  if(prey)cost+=keen*weight*clamp(1-Math.abs(prey.s-me.s)/scent,0,1)*Math.abs(prey.x-me.x)
  // Be near the middle of the road when the driver takes over.
  if(!c.by&&world.time>me.ultimateEnd)cost+=.3*weight*Math.max(0,Math.abs(me.x)-2.5)
  if(me.s-c.s+(foresight-t)*(topSpeed*factor+9)-cost-risk<best)return
 }
 const score=me.s-c.s-cost-risk
 return score>best?{risk,score}:null
}
// The clear space between two cars, or minus the overlap, treating each as a box.
function space(r,a,b){
 const box=c=>{
  if(shielded(r,c))return [shieldRadius,shieldRadius]
  const angle=c.heading-road(c.s).angle,u=Math.abs(cos(angle)),v=Math.abs(sin(angle))
  return [c.hitbox.wide*u+boxLength*v,boxLength*u+c.hitbox.wide*v]
 }
 const [w,l]=box(a),[wide,long]=box(b)
 const across=Math.abs(a.x-b.x)-w-wide,along=Math.abs(gap(a,b))-l-long
 return across>0&&along>0?Math.hypot(across,along):Math.max(across,along)
}

// CPU Intelligence. These whole numbers are the only measure of how well the rivals
// think, and each is exactly a tenth more than the one before. They never touch a car:
// all of them always have the same engine, grip, tank and ultimates.
const intelligence=[['Easy',1000],['Medium',1100],['Hard',1210],['Brutal',1331]].map(([name,units])=>({name,units}))
// Every real decision draws one of 100,000 equally likely numbers. Below this limit
// the driver finds the best plan that it can see and carries it out. From the limit on
// it makes a mistake. In the city that is 72% sound decisions on Easy, and 1.1 times as
// many with every step. The tighter bends of Kumo cost a beginner about four seconds
// that the rivals would not lose. Kumo and Red Mesa both start at 65% for their tighter
// bends, with the same steps between levels.
const sound={city:72,kumo:65,desert:65,sugar:65,neon:65}
const soundBelow=(units,circuit='city')=>sound[circuit]*units
const isSound=(units,draw,circuit)=>draw<soundBelow(units,circuit)
// All other traits follow from the same number: how many seconds of traffic a driver
// plays through in its head, how many pass before it takes in what it sees, how hard a
// bend it trusts its tyres to take flat out (in m/s², and the tyres can always do more),
// for how many seconds it brakes before one at most and how much it doubts itself, which
// is its share of mistakes. On Kumo they go down along with the limit.
const wit=units=>({far:1.2*units/1000,lag:.24/(units/1000),nerve:14.6*units/1000,dab:.6/(units/1000)**2,doubt:1-.72*units/1000})
// Luck comes from the driver's own seed and the name of the decision. It never depends
// on the other drivers, the draw, the oil or how often anybody asks, and the same
// opportunity gets the same number on every level.
function luck(seed,key){
 let h=2166136261^seed
 for(let i=0;i<key.length;i++)h=Math.imul(h^key.charCodeAt(i),16777619)
 h=Math.imul(h^h>>>16,0x85ebca6b);h=Math.imul(h^h>>>13,0xc2b2ae35)
 return ((h^h>>>16)>>>0)/2**32
}
// What one driver has on its mind: what it has seen, what it has decided and what it is
// doing about it. Nobody else ever reads it, and it runs on race time alone. TASTE only
// settles close calls. It makes nobody smarter.
function mind(units,seed,circuit='city'){
 const lean=name=>2*luck(seed,name)-1
 const limit=soundBelow(units,circuit)
 return {units,seed,limit,...wit(limit/sound.city),taste:{attack:lean('attack'),defend:lean('defend'),save:lean('save'),side:lean('side')},
  look:0,next:.1*luck(seed,'beat'),sights:[],oil:[],sword:null,chaser:null,missiles:[],bubbles:[],signs:[],cones:[],carts:[],fog:false,seen:new Map(),calls:new Map(),counts:{},...blank()}
}
// The part of it that a wreck, a new car or the autopilot wipes out.
const blank=()=>({plan:null,slip:null,bend:null,halt:null,burn:null,tap:null,brakeUntil:0,restUntil:0,readyAt:0,fullAt:0,slickAt:0,slowAt:0,tapAt:-9,call:false,callAt:-9,shyUntil:0,refills:0,uses:0,items:0,waiting:null,holding:null,keeping:null,said:null,input:{turn:0,brake:false,boost:false}})
function refresh(c){
 const m=c.mind,{refills,uses,items}=m
 m.calls.clear()
 Object.assign(m,blank(),{refills:refills+1,uses,items,model:c.model,hitbox:c.hitbox})
}
// Give the rivals in race R their level and an empty head each. The seats, the
// draw and everything else about the race stay as they are.
function brief(r,level=r.level,seed=r.seed){
 r.level=clamp(Math.round(level)||0,0,intelligence.length-1);r.seed=seed
 r.rivals.forEach((c,i)=>c.mind=mind(intelligence[r.level].units,seed+7919*i|0,r.circuit))
 return r
}
// One draw for each opportunity. The driver sticks to what came out for as long as the
// opportunity lasts, so an opening that it missed stays missed. Only once nobody has
// thought of it for a while does the next one count as new.
const lapse=2.5
function judge(m,key,now){
 let call=m.calls.get(key)
 if(!call||now-call.seen>lapse){
  const n=m.counts[key]=(m.counts[key]||0)+1,draw=Math.floor(luck(m.seed,key+'#'+n)*1e5)
  call={key,draw,sound:draw<m.limit,pick:luck(m.seed,key+'!'+n),at:now}
  m.calls.set(key,call)
 }
 call.seen=now
 return call
}

// Every driver knows the circuits. LORE holds what it takes to remember of each: the
// quickest way round, which is a band pulled tight between the two edges of the road, and
// the real bends, with the way they turn and how tight they get. Legs say where the lap
// goes through a list of bends again. In the city and the desert the band repeats
// after half a lap.
const stride=20,apex=4.7
function study(table,guide,legs,period=lapLength){
 course=table
 const n=period/stride,band=new Float64Array(n),spots=Array.from({length:n},(_,i)=>[-1,0,1].map(d=>ground((i+d)*stride,i*stride)))
 for(let go=0;go<500;go++)for(let i=0;i<n;i++){
  const [from,p,to]=spots[i],u=band[(i+n-1)%n],v=band[(i+1)%n]
  const a=from.x+from.cos*u,b=from.z-from.sin*u,dx=to.x+to.cos*v-a,dz=to.z-to.sin*v-b
  const cross=((a-p.x)*dz-(b-p.z)*dx)/(p.cos*dz+p.sin*dx)
  band[i]=clamp(band[i]+1.6*(cross-band[i]),-apex,apex)
 }
 const corners=legs.flatMap(leg=>guide.slice(1).flatMap(([to,v],i)=>{
  const [from,u]=guide[i],turn=v-u
  return Math.abs(turn)<.3?[]:[{from:from+leg,to:to+leg,way:Math.sign(turn),k:Math.abs(turn)/(to-from)/.78}]
 }))
 return {band,corners}
}
// Move the first half's bend stations by the extra distance up the tower.
const neonGuide=neonBends.map(([s,a])=>[s>tower?s+extra:s,a])
 .concat(neonBends.slice(1).map(([s,a])=>[half+extra+s,pi+a]))
const lore=new Map([
 [circuits.neon,study(circuits.neon,neonGuide,[0])],
 [circuits.sugar,study(circuits.sugar,sugarBends,[0,lapLength/2],lapLength/2)],
 [circuits.kumo,study(circuits.kumo,kumoBends,[0,loopEnd])],
 [circuits.desert,study(circuits.desert,desertBends,[0,lapLength/2],lapLength/2)],
 [track,study(track,bends,[0,lapLength/2],lapLength/2)]
])
function line(s){
 const {band}=lore.get(course),n=band.length,u=s/stride,f=Math.floor(u),t=u-f,i=(f%n+n)%n,a=band[(i+n-1)%n],b=band[i],c=band[(i+1)%n],d=band[(i+2)%n]
 return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
}
// The bend that a car at S is in or comes to next, how far away it starts and its number
// in the race.
function cornerAhead(s){
 const {corners}=lore.get(course),lap=Math.floor(s/lapLength),at=s-lap*lapLength,i=corners.findIndex(b=>b.to>at),b=corners[Math.max(i,0)],over=i<0
 return {...b,away:b.from-at+(over?lapLength:0),end:b.to-at+(over?lapLength:0),id:(lap+over)*corners.length+Math.max(i,0)}
}

// Where a car is in the race, by the same rule as the result: who crossed the finish
// first, and then who has come further.
const rank=(r,c)=>1+r.cars.filter(q=>q!==c&&(c.recorded?q.recorded&&q.finishTime<c.finishTime:q.recorded||q.s>c.s)).length
// How likely a driver LEAD metres ahead is to finish ahead with LEFT seconds to go. Ten
// metres mean little on the first lap and nearly everything in the final sprint.
const odds=(lead,left)=>1/(1+Math.exp(-lead/(3+.6*left**.9)))
// A place is worth as much as PLACE metres of open road, and those count a bit for
// themselves too. A wreck costs about WRECKED metres and a slide on oil SMEARED. A bubble is
// always worth a small detour of TREAT metres, and one of PRIZE metres to a driver who could
// get more than a stop sign out of it. A shopping cart costs TOPPLED. Nobody likes to be held up
// either, so the circle of a stop sign is worth a detour of SHUN metres, although it costs about
// three. Running into the sign itself costs about BUMPED, and into a traffic cone JAMMED, because
// that means to start again from rest. Whoever stops for a Red Light from full speed loses
// STOPPED metres.
const placeWorth=60,openRoad=.3,wrecked=220,smeared=45,toppled=55,treat=5,prize=20,shun=6,bumped=75,jammed=150,stopped=420
// The most speed that a car can still have AT a time if it stops for the light in front of it.
// UNTIL is when its shield, its ghost or its blinking is over.
const braced=c=>c.light==='yellow'||c.light==='red'
function allowed({red,off},until,at){
 const due=Math.max(red,until)
 return at>=off||due>=off?Infinity:Math.max(0,18*(due-at))
}

// The ends and the width of a car, from its own measured outline.
const builds=new WeakMap()
function build(hitbox){
 let b=builds.get(hitbox)
 if(!b){
  const zs=hitbox.pieces.flat().map(p=>p[1])
  builds.set(hitbox,b={front:Math.max(...zs),back:-Math.min(...zs),wide:hitbox.wide,tread:Math.max(...hitbox.tread.map(p=>p[0]))})
 }
 return b
}
// The strips across the road that a puddle covers, each drop on its own. A car passes
// between them if its tread does.
const strips=new WeakMap()
function wetStrips(p){
 let l=strips.get(p)
 if(!l){
  const t=road(p.s),a=p.turn-t.angle,u=cos(a),v=sin(a)
  strips.set(p,l=p.outlines.map(o=>{const xs=o.map(([x,z])=>p.x+x*u+z*v);return [Math.min(...xs),Math.max(...xs)]}))
 }
 return l
}

// Twenty times a second a driver looks around. All of this is there for anybody on the
// road to see: where the others are and how they move, flames, ultimates and what lies
// on the road. It holds no input, tank, charge or plan.
const glimpse=.05,beat=.1,sightInBloom=9,sightOfGhost=30
function glance(r,c,m){
 const cop=r.chaser&&!r.chaser.goneAt?r.chaser:null
 m.sights.push({at:r.time,fog:inBloom(r,c),x:c.x,
  cars:r.cars.filter(q=>q!==c).map(q=>{
   const t=road(q.s),off=turned(q.course-t.angle)
   return {car:q,wheelEnd:q.wheelEnd,item:q.respawnAt?null:q.item,near:gap(q,c),s:q.s,x:q.x,v:q.v,drift:q.v*sin(off),tilt:q.spin?sin(q.heading-t.angle):turned(q.heading-t.angle),boost:q.boost,active:q.ultimateEnd>0,ghost:q.ghost,shield:shielded(r,q),fire:onFire(r,q),rams:ramming(r,q),blink:q.blinkEnd>0,out:q.respawnAt>0,done:q.finishTime!==null,slick:q.slick>r.time,drained:inDrain(r,q),pierced:pierced(r,q),light:q.light}
  }),
  // Everybody knows their own Chaser. Nobody can tell who summoned another.
  chaser:cop&&{car:cop,mine:cop.by===c,near:gap(cop,c),s:cop.s,x:cop.x,v:cop.v,drift:cop.v*sin(turned(cop.course-road(cop.s).angle)),solidAt:cop.blinkEnd},
  oil:r.puddles.filter(p=>!p.holder&&p.end>r.time),bubbles:r.bubbles.filter(b=>floating(r,b)),signs:r.signs.filter(b=>standsUp(r,b)),cones:r.cones.filter(b=>standsUp(r,b)),carts:r.carts.filter(rolls).map(({by,s,x,course,hitbox})=>({by,s,x,course,hitbox,v:cartSpeed,travel:0,at:r.time})),
  sword:r.sword&&!r.sword.holder&&!r.sword.goneAt?{s:r.sword.s,x:r.sword.x,by:r.sword.by}:null,swordBy:r.sword?.by,
  missiles:r.missiles.filter(d=>!d.burst).map(d=>({to:d.target,by:d.owner,s:d.s,x:d.x,y:d.y}))})
}
// What it saw sinks in after its reaction time. From one glimpse to the next it works
// out what the rules imply about the others: how much is left in a tank whose flame it
// has watched, and when an ultimate that it has seen will end or be ready again.
// Returns whether something happened that calls for a new plan at once.
function recall(m,shot){
 let alarm=false
 for(const g of shot.cars){
  let q=m.seen.get(g.car)
  if(!q)m.seen.set(g.car,q={at:shot.at,s:g.s,x:0,v:g.v,drift:0,tilt:0,fuel:1,ready:cooldown,ends:0,since:0,held:false,guard:0,clear:-9})
  const dt=shot.at-q.at,far=Math.abs(g.near)
  // Through the flowers it only sees what is right beside it. The rest fades away.
  if(shot.fog&&far>sightInBloom)continue
  // The map shows everybody, but not what they are up to.
  if(g.near>150||g.near<-90||g.ghost&&far>sightOfGhost){
   if(dt>0)q.v=clamp((g.s-q.s)/dt,0,80)
   Object.assign(q,{at:shot.at,s:g.s,drift:0,ghost:g.ghost,out:g.out,done:g.done,active:g.active,light:g.light})
   continue
  }
  // Only a clear sighting reveals the contents of a carried bubble.
  if(g.wheelEnd!==(q.wheelEnd||0)&&far<60)alarm=true
  if(g.item!==(q.item??null)&&(far<60||g.item==='light'||g.item==='chaser'))alarm=true
  q.fuel=clamp(q.fuel+(g.slick?-dt/emptying:g.boost?-dt/burn:dt/refill),0,1)
  // A jump down the road gives a teleport away, and a missile or a sword its owner.
  if(q.held&&(g.s-q.s-g.v*dt>teleportDistance*.6||shot.missiles.some(d=>d.by===g.car)||shot.swordBy===g.car))q.held=false
  if(g.active&&!q.active){
   Object.assign(q,{since:shot.at,ends:shot.at+ultimateDuration,held:true})
   if(far<60)alarm=true
  }
  if(!g.active&&q.active)q.ready=shot.at+cooldown
  if(g.active&&q.ends<=shot.at)q.ends=shot.at+1
  // The brown circle takes five seconds of either every second.
  if(g.drained)g.active?q.ends-=drainAmount*dt:q.ready=Math.max(q.ready,shot.at)+drainAmount*dt
  if(g.blink&&!q.blink)q.solidAt=shot.at+blinkTime
  // Does it move over in front of whoever follows?
  if(g.near>4&&g.near<32&&Math.abs(shot.x-g.x)>.8){
   const over=clamp(g.drift*Math.sign(shot.x-g.x)/2.5,-.4,1)
   q.guard=clamp(q.guard+(over-q.guard)*Math.min(1,.9*dt),0,1)
  }else q.guard*=1-.05*dt
  if((g.fire&&!q.fire||g.rams&&!q.rams)&&far<60||g.out!==!!q.out&&far<25)alarm=true
  const {car,near,...plain}=g
  Object.assign(q,plain,{at:shot.at,clear:shot.at})
 }
 // The same goes for the Racer Chaser: flowers hide it, and further away there is only its
 // dot on the map.
 const cop=shot.chaser,known=m.chaser&&m.chaser.car===cop?.car?m.chaser:null
 if(cop&&(!shot.fog||Math.abs(cop.near)<=sightInBloom)){
  if(!known&&!cop.mine&&Math.abs(cop.near)<60)alarm=true
  m.chaser=cop.near>150||cop.near<-90?{...cop,x:known?known.x:0,drift:0,at:shot.at,clear:known?known.clear:-9}:{...cop,at:shot.at,clear:shot.at}
 }
 if(!shot.fog){
  if(!cop)m.chaser=null
  if(shot.oil.length>m.oil.length||shot.cones.length>m.cones.length||shot.carts.length>m.carts.length||shot.sword&&!m.sword)alarm=true
  Object.assign(m,{oil:shot.oil,sword:shot.sword,bubbles:shot.bubbles,signs:shot.signs,cones:shot.cones,carts:shot.carts})
 }
 if(shot.missiles.length>m.missiles.length)alarm=true
 Object.assign(m,{missiles:shot.missiles,fog:shot.fog})
 return alarm
}

// The race as driver C believes it to be right now: its own car exactly, and the others
// from what has sunk in, moved on to the present. The others carry the same fields as
// real cars, so the rules of the game work on them too. They come sorted by distance,
// never by who they are or who drives them.
const grab=v=>4+60/v
// Whether it has taken in the light that is there now.
const heeds=(r,c,m)=>!!r.light&&(r.light.by===c||m.halt?.red===r.light.born+2*dwell)
const speedOf=(active,boost)=>(boost?boosted:topSpeed)*(active?ultimateSpeed:1)
const thrust=(v,boost,factor)=>(boost?4+15*(1-(v/factor/65)**1.6):15*(1-(v/factor/62)**1.6))*factor
function survey(r,c,m){
 const now=r.time,t=road(c.s),me=build(c.hitbox),away=finish-c.s,v=Math.max(c.v,5),lean=turned(c.course-t.angle)
 const w={r,c,m,now,left:away/62+.03*Math.max(0,topSpeed-c.v),drift:c.v*sin(lean),lean,nose:lean+c.slip-t.k*v/(grab(v)*response(c,now)),lock:c.lock-t.k*v/agility(v),active:c.ultimateEnd>0,
  shield:shielded(r,c),fire:onFire(r,c),rams:ramming(r,c),ghost:c.ghost,blink:c.blinkEnd,stuck:pierced(r,c),others:[]}
 Object.assign(w,{wide:w.shield?shieldRadius:me.wide,front:w.shield?shieldRadius:me.front,back:w.shield?shieldRadius:me.back,tread:me.tread})
 w.lap=clamp(Math.floor(c.s/lapLength)+1,1,laps);w.rank=rank(r,c);w.leads=leads(r,c);w.corner=cornerAhead(c.s)
 // How far over it dares to go, and how much room it leaves beside another car.
 w.edge=wall-me.wide-.75;w.leave=.42+1.5*m.doubt;w.trust=1-2.1*m.doubt
 // A Red Light concerns everybody, so they all know when it turns red and when it is gone. But
 // flowers cover it: whoever has not seen it before they came has no idea of it.
 w.light=heeds(r,c,m)||r.light&&!m.fog?{by:r.light.by,red:r.light.born+2*dwell,off:r.light.born+3*dwell}:null
 // Whether it is about to brake for it, or stands there already.
 w.halting=!!w.light&&mustStop(r,c,.6)
 for(const [car,q] of m.seen){
  const age=now-q.at,s=q.s+q.v*age,x=clamp(q.x+q.drift*Math.min(age,.6),-7,7),b=build(car.hitbox),e=q.shield?{wide:shieldRadius,front:shieldRadius,back:shieldRadius}:b
  const ends=q.active?Math.max(q.ends,now+.1):0
  const o={car,mem:q,wheelEnd:q.wheelEnd,item:now-q.clear<1&&!q.done&&!q.out?q.item:null,look:car.ultimate,s,x,v:q.v,drift:q.drift,tilt:q.tilt||0,ds:gap({s},c),lead:c.s-s,wide:e.wide,front:e.front,back:e.back,
   conf:Math.exp(-Math.max(0,now-q.clear-.5)/1.2),boost:!!q.boost,fuel:q.fuel,active:!!q.active,ends,left:ends?ends-now:0,ready:q.active?ends+cooldown:q.ready,held:q.held,guard:q.guard,
   fire:!!q.fire,rams:!!q.rams,shield:!!q.shield,ghost:!!q.ghost,blink:!!q.blink,out:!!q.out,done:!!q.done,slick:!!q.slick,pierced:!!q.pierced,light:w.light&&q.light||null,solidAt:q.blink?q.solidAt:q.ghost?ends:0,
   ultimate:car.ultimate,ultimateEnd:ends,ultimateAt:q.ready,hitbox:car.hitbox,model:car.model,heading:road(s).angle+(q.tilt||0),course:road(s).angle+Math.asin(clamp(q.drift/Math.max(q.v,1),-1,1)),
   finishTime:q.done?car.finishTime:null,respawnAt:q.out?now+1:0,blinkEnd:q.blink?q.solidAt:0}
  o.auto=o.look==='autopilot'&&o.active
  w.others.push(o)
 }
 w.others.sort((a,b)=>Math.abs(a.ds)-Math.abs(b.ds)||a.x-b.x)
 // The Racer Chaser is no racer, so it stays out of the list. It is a danger only as long
 // as it is somebody else's.
 w.chaser=w.chased=null
 if(m.chaser){
  const q=m.chaser,age=now-q.at,s=q.s+q.v*age,b=build(q.car.hitbox)
  w.chaser={car:q.car,mine:q.mine,look:'chaser',s,x:clamp(q.x+q.drift*Math.min(age,.6),-7,7),v:q.v,drift:q.drift,ds:gap({s},c),wide:b.wide,front:b.front,back:b.back,conf:Math.exp(-Math.max(0,now-q.clear-.5)/1.2),solidAt:q.solidAt}
  // Everybody knows whom it is after.
  if(!q.mine&&w.leads&&w.chaser.ds<0&&w.chaser.ds>-60&&w.chaser.conf>.15)w.chased=w.chaser
 }
 w.treat=!c.item&&(r.wheel&&!hasWheel(c,now)||r.signal||r.pylon||r.trolley&&!w.leads||r.wagon&&!w.leads&&!w.chaser)?prize:treat
 // The cars whose finish it could still change, and what a metre and a place are worth
 // against them at this point of the race.
 for(const q of w.others)q.odds=q.done?0:odds(q.lead,w.left)
 w.metre=openRoad+w.others.reduce((sum,q)=>q.done?sum:sum+placeWorth*q.odds*(1-q.odds)/(3+.6*w.left**.9),0)
 // Losing or winning METRES itself, and somebody else losing them.
 w.self=metres=>openRoad*metres+w.others.reduce((sum,q)=>q.done?sum:sum+placeWorth*(odds(q.lead+metres,w.left)-q.odds),0)
 w.stake=(q,metres)=>q.done?0:placeWorth*(odds(q.lead+metres,w.left)-q.odds)
 // What is coming for it.
 w.incoming=m.missiles.filter(d=>d.to===c).map(d=>({...d,eta:Math.abs(gap(d,c))/38+.25})).sort((a,b)=>a.eta-b.eta)[0]||null
 const reach=m.fog?14:110
 w.oil=c.ultimate==='oil'?[]:m.oil.filter(p=>!p.holder).map(p=>({kind:'oil',ds:gap(p,c),spans:wetStrips(p),gone:p.end,cost:smeared})).filter(p=>p.ds>-3&&p.ds<reach)
 w.blade=null
 if(m.sword&&m.sword.by!==c){const ds=gap(m.sword,c);if(ds>-3&&ds<reach)w.blade={kind:'sword',ds,spans:[[m.sword.x-swordReach,m.sword.x+swordReach]],gone:Infinity,cost:bladeCost(w)}}
 // Stop signs, its own as well: everybody can run into them, but only those of others slow it
 // down in their circles.
 const placards=m.signs.map(b=>({ds:gap(b,c),x:b.x,mine:b.by===c,wide:b.hitbox.wide,gone:b.end})).filter(b=>b.ds>-signRadius&&b.ds<reach)
 w.signs=placards.filter(b=>!b.mine)
 w.hazards=[...w.oil,...w.blade?[w.blade]:[],...placards.map(b=>({kind:'post',ds:b.ds,spans:[[b.x-b.wide,b.x+b.wide]],gone:b.gone,cost:bumped})),
  // Nobody gets through a traffic cone, whoever dropped it.
  ...m.cones.map(b=>({kind:'cone',ds:gap(b,c),spans:[[b.x-b.hitbox.wide,b.x+b.hitbox.wide]],gone:b.end,cost:jammed})).filter(b=>b.ds>-3&&b.ds<reach)]
 // Where the shopping carts of others will be, step by step. They all roll straight on.
 w.carts=m.carts.filter(b=>b.by!==c).map(b=>{
  const p={...b},path=[],{front,wide}=build(b.hitbox)
  trundle(p,now-b.at)
  for(let i=0;i<m.far/pace&&!offRoad(p);i++){trundle(p,pace);path.push({ds:gap(p,c),x:p.x})}
  return {path,front,wide}
 }).filter(b=>b.path.length&&Math.abs(b.path[0].ds)<reach)
 // The bubbles that it can still get to first. One with a car right in front of it is as
 // good as gone.
 w.bubbles=m.bubbles.map(b=>({bubble:b,ds:gap(b,c),x:b.x})).filter(b=>b.ds>w.front&&b.ds<reach&&!w.others.some(q=>q.ds>0&&q.ds<b.ds&&!q.out&&!q.done&&Math.abs(q.x-b.x)<build(q.car.hitbox).wide+bubbleSize))
 w.safe=until=>w.shield&&c.ultimateEnd>=until||w.fire&&c.ultimateEnd>=until||w.ghost&&c.ultimateEnd>=until
 return w
}
// A sword in the roof spoils the ultimate for as long as it is there: more for a car
// that would blow itself up, and hardly anything for one that is far from ready.
const reversal={fire:wrecked,missile:wrecked,autopilot:70,teleport:55,ram:toppled,oil:50,drain:45,bloom:25,shield:0,ghost:0,sword:10}
const bladeCost=({c,active,now})=>reversal[c.ultimate]*(active?1:c.ultimateAt-now<8?.4:.08)+4
// Whether another car can be touched at a certain time, and whether that would hurt it.
const there=(q,at)=>!q.done&&!q.out&&(!q.solidAt||q.solidAt<=at)
const hittable=(q,at)=>there(q,at)&&!(q.shield&&q.ends>at)

// Play one plan forward in small steps and count what it brings in metres: how far the
// car gets, what it costs the others and what may go wrong. The wheel, the nose and the
// path of the car follow each other like the real ones, so it takes half a second to
// change lanes and as long to stop doing so. A bumper in the way holds it up.
// The model is rough on purpose. It is quick, it only knows the driver's own view, and
// it changes nothing.
const pace=.15,halted=.5
function project(w,plan){
 const {c,m,others}=w,steps=Math.ceil(m.far/pace-1e-9),near=[]
 for(const q of others){
  if(q.done||q.out||q.conf<.12||Math.abs(q.ds)>60)continue
  near.push({q,ds:q.ds,x:q.x,v:q.v,drift:q.drift,lost:0,met:false})
 }
 const most=plan.tau<.5?.32:.22
 let x=c.x,drift=w.drift,{lean,nose,lock}=w,was=plan.live?plan.live(c.s+.3*c.v-.15*c.v):0,v=c.v,run=0,risk=0,treats=0,stop=null,spun=null,worst=0,why=null,whom=null,blockedBy=null
 const pay=(much,name,q)=>{risk+=much;if(much>worst){worst=much;why=name;whom=q}}
 const cop=w.chaser&&!w.chaser.mine&&w.chaser.conf>.12&&Math.abs(w.chaser.ds)<60?{...w.chaser,met:false}:null
 const burning=plan.boost&&!c.spent,rail=wall-build(c.hitbox).wide-.2
 for(let i=0;i<steps;i++){
  const t=i*pace,at=w.now+t+pace,s=c.s+run,factor=w.active&&c.ultimateEnd>at?ultimateSpeed:1,brake=plan.brake>t
  let to=plan.then!==undefined&&t>=plan.when?plan.then:plan.lane,slope=0
  const u=Math.max(v,5),from=x,swing=agility(u),bite=1-Math.exp(-grab(u)*response(c,at)*pace/2)
  if(plan.live){const next=plan.live(s+.3*v);slope=(next-was)/(u*pace);to=next-slope*.3*v;was=next}
  for(let half=0;half<2;half++){
   const want=slope+clamp((to-x)/(plan.tau*u),-most,most),turn=clamp(5.5*(want-lean)-.2*lock*swing,-1,1),before=lean
   const reach=(turn*lock>=0&&Math.abs(turn)>Math.abs(lock)?5.2:16)*response(c,at)*pace/2
   nose+=lock*swing*pace/2;lock+=clamp(turn-lock,-reach,reach);lean+=(nose-lean)*bite
   x+=(before+lean)/2*u*pace/2
  }
  drift=lean*u
  if(Math.abs(x)>rail){pay(5+.8*Math.abs(drift),'rail');x=Math.sign(x)*rail;lean=nose=lock=drift=0}
  else if(Math.abs(x)>5.9)pay((Math.abs(x)-5.9)*4*pace,'rough edge')
  const boost=burning&&!brake&&t<c.fuel*burn
  v=Math.min(Math.max(0,v+(brake?-18*braking(c,at):thrust(v,boost,factor)-5.9*climb(s))*pace),Math.max(speedOf(factor>1,boost),v-6*pace))
  // It stops for its light, and so does everybody else.
  if(w.light&&c.light)v=Math.min(v,allowed(w.light,Math.max(w.blink,w.shield||w.ghost?c.ultimateEnd:0),at))
  const safe=w.safe(at),phantom=w.ghost&&c.ultimateEnd>at||w.blink>at
  // Everybody slows down in the circle of a stop sign, and would rather go round it.
  const held=!phantom&&!(w.shield&&safe)&&w.signs.find(b=>(b.ds-run)**2+(b.x-x)**2<signRadius*signRadius)
  if(held&&held!==stop)pay(shun,'sign')
  stop=held||null
  const step=v*pace/(1-curve(s)*x)*(held?slowdown:1),before=run
  run+=step
  for(const n of near){
   const {q}=n
   // A car on fire goes after whoever is in front of it, a moment late. One that has
   // shut the door before will do so again.
   if(q.fire&&n.ds<0&&n.ds>-40&&!safe)n.drift+=.4*(clamp((x-.3*drift-n.x)*1.6,-7,7)-n.drift)
   else if(q.guard>.25&&n.ds>3&&n.ds<30&&t>.2)n.drift+=.4*(clamp((x-n.x)*1.2,-3.5,3.5)*q.guard-n.drift)
   else n.drift*=.85
   n.x=clamp(n.x+n.drift*pace,-6.6,6.6)
   n.v=Math.min(n.v+((n.v<topSpeed?thrust(n.v,false,1):0)-5.9*climb(s+n.ds))*pace,Math.max(n.v,topSpeed))
   if(w.light&&q.light){
    // Many brake a little early, and then they go on braking until they stand.
    const until=Math.max(q.solidAt,q.shield?q.ends:0),most=allowed(w.light,until,at)
    n.v=Math.min(n.v,most,braced(q)&&most<Infinity&&q.v<allowed(w.light,until,w.now)-3?Math.max(0,q.v-18*braking(q,at)*(t+pace)):Infinity)
   }
   const ds=n.ds+(n.v-v)*pace,along=ds>0?ds-w.front-q.back:-ds-w.back-q.front,side=Math.abs(n.x-x)-w.wide-q.wide-Math.abs(q.tilt)*1.6
   const alongWas=n.ds>0?n.ds-w.front-q.back:-n.ds-w.back-q.front
   n.ds=ds
   // The visible horn bubble makes a tight pass risky. Prefer more clearance
   // without treating the entire road as blocked. Only the target must be solid.
   if(q.item==='horn'&&!phantom&&Math.abs(ds)<hornRadius){
    const distance=Math.hypot(ds,n.x-x)
    if(distance<hornRadius)pay((1-distance/hornRadius)*6*pace*q.conf,'horn',q)
   }
   // Give an armed racer room without treating a possible drop or launch
   // as a solid obstacle. Cones also stop ghosts and shielded racers.
   if(q.item==='cone'&&ds>w.front+droppedAt&&ds<startled&&v>20){
    pay(Math.max(0,3-Math.abs(n.x-x))*2*pace*q.conf,'cone',q)
   }
   if(!phantom&&!(w.shield&&c.ultimateEnd>at)){
    if(q.item==='sign'&&ds>w.front&&ds<warned)
     pay(Math.max(0,signRadius-Math.abs(n.x-x))*.62*pace*q.conf,'sign',q)
    if(q.item==='cart'&&ds<0&&-ds<(cartSpeed-v)*aiming)
     pay(Math.max(0,3-Math.abs(n.x-x))*2*pace*q.conf,'cart',q)
   }
   if(phantom||!there(q,at)){
    // It cannot be touched yet, but it may come back right on top of someone.
    if(q.ghost&&!phantom&&!safe&&q.ends-at<pace&&q.ends>at-pace&&along<.5&&side<.6)pay(.3*wrecked*q.conf,'ghost',q)
    continue
   }
   if(q.fire&&!safe){
    if(along<.25&&side<.25){if(!n.met)pay(wrecked*q.conf*(1-.4*t/m.far),'fire',q);n.met=true}
    else if(along<4&&side<2.2)pay((9*(1-Math.max(0,side)/2.2)+2)*pace*q.conf,'fire',q)
    continue
   }
   if(w.fire&&!q.shield){if(along<.1&&side<.05&&!n.met){n.met=true;n.lost+=wrecked}continue}
   // Somebody who can jump thirty metres ahead may land right here.
   if(q.look==='teleport'&&q.active&&q.held&&!safe&&ds<-25&&ds>-35&&side<.2)pay(9*pace*q.conf,'teleport',q)
   if(along<0&&side<0){
    if(alongWas>=-.05){
     // Bumper to bumper: whoever is behind is held up.
     const closing=ds>0?v-n.v:n.v-v
     if(closing>0){
      // The tusks of whoever is behind count once.
      if(!n.met&&(ds>0?w.rams&&!q.shield:q.rams&&!safe))if(ds>0)n.lost+=toppled;else pay(toppled*q.conf*(1-.4*t/m.far),'ram',q)
      pay(n.met?1.5*pace:.6+.4*closing+.06*closing*closing,'bumper',q)
      if(ds>0){v=n.v+.25*closing;n.ds=w.front+q.back;blockedBy=q}
      else{n.lost+=closing*pace;n.v=v;n.ds=-(w.back+q.front)}
     }
     n.met=true
    }else{
     pay((n.met?.5:2.5)+.7*Math.abs(drift-n.drift)+(Math.abs(x)>4.6?3:0),'contact',q);n.met=true
     x=n.x+(x>n.x||x===n.x&&n.x<0?1:-1)*(w.wide+q.wide);drift=n.drift;lean=nose=drift/u;lock=0
    }
   }else{
    // It takes more room to go past somebody who has stopped for a light.
    const rush=braced(q)&&v-n.v>15,leave=w.leave+(rush?halted:0)
    if(along<(rush?3:.4)&&side<leave)pay((leave-side)/leave*(rush?24:3)*pace*q.conf,'close',q)
   }
  }
  // The Racer Chaser wrecks whoever touches it. It is after the leader, a moment late, and
  // goes round everybody else.
  if(cop){
   cop.drift+=w.leads&&cop.ds<0?.4*(clamp((x-.3*drift-cop.x)*1.6,-7,7)-cop.drift):-.15*cop.drift
   cop.x=clamp(cop.x+cop.drift*pace,-6.6,6.6);cop.ds+=(cop.v-v)*pace
   const along=cop.ds>0?cop.ds-w.front-cop.back:-cop.ds-w.back-cop.front,side=Math.abs(cop.x-x)-w.wide-cop.wide
   if(!phantom&&!(w.shield&&c.ultimateEnd>at)&&cop.solidAt<=at){
    if(along<.25&&side<.25){if(!cop.met)pay(wrecked*cop.conf*(1-.4*t/m.far),'chaser',cop);cop.met=true}
    else if(along<4&&side<2.2)pay((9*(1-Math.max(0,side)/2.2)+2)*pace*cop.conf,'chaser',cop)
   }
  }
  // A shopping cart only counts once, and only if it is where the car is at that moment.
  if(!phantom&&!(w.shield&&c.ultimateEnd>at))for(const b of w.carts){
   const p=b.path[i]
   if(!p||spun===b||Math.abs(p.ds-run)>b.front+Math.max(w.front,w.back)+.5)continue
   const side=Math.abs(p.x-x)-w.wide-b.wide
   if(side<.3){pay(toppled*(side<0?1:.4),'cart');spun=b}
  }
  for(const h of w.hazards){
   // The bumper has to clear a stop sign or a cone, which is there before the middle of the
   // car. Only the cone stops a shield and a ghost as well.
   const hard=h.kind==='post'||h.kind==='cone',spot=hard?h.ds-w.front:h.ds
   if(spot>run||spot<=before||h.gone<at||h.kind!=='cone'&&(safe&&!(h.kind!=='oil'&&w.fire)||phantom&&hard))continue
   const half=h.kind==='oil'?w.tread:build(c.hitbox).wide
   const there=from+(x-from)*(spot-before)/(run-before)
   const room=half+(hard?.45:.2)
   if(!h.spans.some(([a,b])=>there+room>a&&there-room<b))continue
   // It is better to clip one than to hit it square, so a late swerve is worth it.
   const [a,b]=h.spans[0],square=hard?clamp(Math.min(there+room-a,b-there+room)/(room+(b-a)/2),0,1):1
   pay(h.cost*(.4+.6*square),h.kind)
  }
  for(const b of w.bubbles){
   const at=b.ds-w.front
   if(at>before&&at<=run&&Math.abs(from+(x-from)*(at-before)/(run-before)-b.x)<build(c.hitbox).wide+.6*bubbleSize)treats+=w.treat
  }
  for(const n of near){
   // Both circles, whoever is in the middle.
   const d=n.ds*n.ds+(n.x-x)**2
   if(d>ringRadius*ringRadius)continue
   const {q}=n
   if(q.active&&!q.pierced&&!w.shield&&!phantom){
    if(q.look==='drain')pay(9*pace*q.conf,'drain',q)
    if(q.look==='bloom')pay(4*pace*q.conf,'bloom',q)
   }
   if(w.active&&!w.stuck&&hittable(q,at)){
    // A full second in the brown circle is worth five to its owner.
    if(c.ultimate==='drain'&&charged(q,at)){n.lost+=18*pace;run+=14*pace}
    if(c.ultimate==='bloom'&&!q.auto)n.lost+=5*pace
   }
  }
 }
 // A cheaper look at what comes after that: who is still in the way on this lane, and
 // how far it is off the good line.
 const free=speedOf(w.active&&c.ultimateEnd>w.now+m.far+1,burning&&c.fuel*burn>m.far),later=2.4
 for(const n of near){
  const ahead=n.ds-w.front-n.q.back
  if(ahead<-.5||ahead>30||Math.abs(n.x-x)>w.wide+n.q.wide+.05||w.fire||w.ghost||!there(n.q,w.now+m.far+.5))continue
  const gain=free-Math.max(n.v,55),after=later-ahead/Math.max(gain,.1)
  if(gain>0&&after>0){run-=gain*after;blockedBy||=n.q}
 }
 run-=.22*Math.abs(x-w.trust*line(c.s+run))+Math.max(0,free-v)*.8
 const gain=run-c.v*m.far
 let score=w.metre*(gain+treats-Math.min(risk,30))-(risk>30?-w.self(-(risk-30)):0),taken=0,victim=null
 for(const n of near)if(n.lost){const won=w.stake(n.q,n.lost);score+=won;if(won>taken){taken=won;victim=n.q}}
 return {gain,risk,score,why,whom,blockedBy,taken,victim,x}
}
// Whether a car has more than the five seconds that the brown circle takes at a time.
const charged=(q,at)=>q.active?q.ends-at>drainAmount+1:cooldown-Math.max(0,q.ready-at)>drainAmount+1

// The few things a driver could do next, all within reach: keep to its line or its
// lane, go past somebody on either side, sell a dummy, wait behind, shut the door on
// somebody, steer round trouble or make for a target or a bubble.
function choices(w){
 const {c,m,others,edge}=w,list=[],slip=m.bend?.slip
 const off=slip==='wide'?-1.9*m.bend.way:0,late=slip==='late'?26:0
 w.own=s=>clamp(w.trust*line(s-late)+.55*m.taste.side+off,-edge,edge)
 const add=(kind,lane,more={})=>list.push({kind,lane:clamp(lane,-edge,edge),tau:.7,brake:0,target:null,side:0,...more})
 list.push({kind:'line',lane:w.own(c.s+.3*c.v),live:w.own,tau:.9,brake:0,target:null,side:0})
 // Where it ends up if it just straightens the wheel.
 add('hold',c.x+.35*w.drift)
 for(const q of others){
  if(q.done||q.conf<.15)continue
  const beside=w.wide+q.wide+w.leave+(braced(q)&&!w.halting?halted:0),closing=c.v-q.v
  const soon=q.ds>0&&(q.solidAt?Math.max(0,q.solidAt-w.now)*60<q.ds+30:true)&&!q.out&&!w.ghost&&!w.fire
  if(soon&&q.ds<Math.max(17,8+3*closing)&&q.ds<70){
   for(const side of [-1,1]){
    const lane=q.x+side*beside
    // There has to be road there, all the way past.
    if(Math.abs(lane)>edge+.3){if(Math.abs(q.x+side*(beside-w.leave+.15))>edge)continue}
    add('pass',lane,{target:q,side})
    if(q.guard>.25&&q.ds>5&&q.ds<16)add('switch',q.x-side*1.3,{target:q,side,then:lane,when:.45})
   }
   if(q.v>8&&(closing>2.5||q.ds<9))add('wait',c.x+.35*w.drift,{target:q,brake:clamp(closing/(18*braking(c,w.now)),.1,.3)})
  }
  // Shut the door early, but never on somebody who is already alongside.
  const behind=-q.ds
  if(behind>w.back+q.front+.8&&behind<26&&!q.out&&!q.solidAt&&!q.fire&&!q.rams&&(q.v>c.v+.4||q.boost)&&Math.abs(q.x-c.x)>.3){
   add('cover',clamp(q.x,c.x-2.6,c.x+2.6),{target:q,side:Math.sign(q.x-c.x)})
   if(w.corner.away<110&&w.corner.way*(w.corner.way*3.2-c.x)>0)add('cover',w.corner.way*3.2,{target:q,side:w.corner.way})
  }
  // Out of the way of a fire, or slow down and let it overshoot.
  if(q.fire&&Math.abs(q.ds)<32&&!w.shield&&!w.ghost){
   for(const side of [-1,1])add('escape',q.x+side*(beside+2.6),{target:q,side,tau:.55})
   if(q.ds<0&&q.ds>-9)add('escape',c.x+(c.x>q.x?2:-2),{target:q,side:Math.sign(c.x-q.x),tau:.55,brake:.3})
  }
  // Tusks only hurt from behind, so it is enough to let them pass.
  if(q.rams&&q.ds<0&&q.ds>-32&&!w.safe(w.now+1))for(const side of [-1,1])add('escape',q.x+side*beside,{target:q,side,tau:.55})
  if(q.active&&(q.look==='drain'||q.look==='bloom')&&Math.abs(q.ds)<14&&!w.shield&&!w.ghost)add('leave',c.x+(c.x>q.x?2.5:-2.5),{target:q,side:Math.sign(c.x-q.x),brake:q.ds>3?.25:0})
  if(w.active&&hittable(q,w.now+1)){
   const mine=c.ultimate
   if(mine==='fire'&&q.ds>-4&&q.ds<70)add('hunt',q.x+q.drift*.3,{target:q,tau:.6,hope:hunt(w,q)})
   // The tusks only work from behind, so there is nothing to hunt once it is alongside.
   if(w.rams&&!q.fire&&q.ds>w.front+q.back-.5&&q.ds<45)add('hunt',q.x+q.drift*.3,{target:q,tau:.6,hope:hunt(w,q,toppled)})
   if(mine==='teleport'&&c.canTeleport&&q.ds>teleportDistance-3&&q.ds<teleportDistance+32)add('hunt',q.x,{target:q,hope:.25*w.stake(q,wrecked)*clamp(1-(q.ds-teleportDistance)/32,0,1)})
   if((mine==='drain'&&charged(q,w.now+1)||mine==='bloom')&&Math.abs(q.ds)<30)add('hunt',clamp(q.x+(c.x>q.x?1:-1)*(beside+.2),-edge,edge),{target:q,brake:q.ds<-9?.12:0})
  }
  if(w.ghost&&c.ultimateEnd-w.now<1.4&&hittable(q,c.ultimateEnd)&&Math.abs(q.ds)<7)add('hunt',q.x,{target:q,hope:.3*w.stake(q,wrecked)})
 }
 // Out of the way of the Racer Chaser too, on either side.
 const cop=w.chaser
 if(cop&&!cop.mine&&cop.conf>.15&&Math.abs(cop.ds)<32&&!w.shield&&!w.ghost)for(const side of [-1,1])add('escape',cop.x+side*(w.wide+cop.wide+w.leave+2.6),{target:cop,side,tau:.55})
 // Round oil, the sword, a stop sign and a cone on either side.
 for(const h of w.hazards){
  const cone=h.kind==='cone',hard=cone||h.kind==='post'
  if(h.ds<0||!cone&&w.safe(w.now+h.ds/60)&&!(hard&&w.fire))continue
  const half=h.kind==='oil'?w.tread:w.wide,lo=Math.min(...h.spans.map(s=>s[0])),hi=Math.max(...h.spans.map(s=>s[1]))
  // With little time left it has to swing out further to get clear in time.
  const extra=h.ds<c.v?1.6:hard?.6:.35
  for(const side of [-1,1]){
   const by=side<0?lo-half:hi+half
   if(Math.abs(by)>edge+.1)continue
   add('dodge',by+side*extra,{side,tau:hard&&h.ds<c.v?.4:.5,hazard:h.kind})
   if(h.ds<c.v)add('dodge',by+side*extra,{side,tau:.5,hazard:h.kind,brake:.3})
  }
 }
 // Out of the way of a shopping cart, which comes up too fast to outrun.
 if(!w.shield&&!w.ghost)for(const b of w.carts){
  const p=b.path.find((p,i)=>p.ds-c.v*(i+1)*pace>-b.front-w.back-2&&p.ds-c.v*(i+1)*pace<b.front+w.front)
  if(p&&Math.abs(p.x-c.x)<w.wide+b.wide+2.5)for(const side of [-1,1]){
   const lane=p.x+side*(w.wide+b.wide+.7)
   if(Math.abs(lane)<edge+.1)add('dodge',lane,{side,tau:.4,hazard:'cart'})
  }
 }
 // Round the whole circle of a stop sign, wherever the road leaves room next to it.
 for(const b of w.signs)if(b.ds>0&&!w.shield&&!w.ghost)for(const side of [-1,1]){
  const lane=b.x+side*(signRadius+.45)
  if(Math.abs(lane)<edge)add('dodge',lane,{side,tau:.6,hazard:'sign'})
 }
 for(const {bubble,ds,x} of w.bubbles)if(ds<Math.max(20,m.far*c.v+w.front))add('collect',x,{bubble,side:Math.sign(x)})
 // Back to the middle after a scrape. If it hardly gets anywhere, whatever holds it up,
 // it backs off for a moment and goes where there is most room.
 if(w.stalled){
  const wall=[...others.filter(q=>q.ds>0&&q.ds<14&&there(q,w.now)),...w.hazards.filter(h=>h.kind==='cone'&&h.ds>0&&h.ds<14).map(({ds,spans:[[a,b]]})=>({ds,x:(a+b)/2,wide:(b-a)/2,back:0}))],room=x=>Math.min(9,...wall.map(q=>Math.abs(q.x-x)-w.wide-q.wide))
  const lane=[c.x,-edge+1,0,edge-1].sort((a,b)=>room(b)-room(a)||Math.abs(a-c.x)-Math.abs(b-c.x))[0]
  return [{kind:'recover',lane,tau:.4,brake:c.v>6&&wall.some(q=>q.ds<w.front+q.back+.6&&Math.abs(q.x-c.x)<w.wide+q.wide)?.2:0,target:null,side:Math.sign(lane-c.x),stalled:true}]
 }
 if(Math.abs(c.x)>edge-.4||c.blocked)add('recover',Math.sign(c.x)*Math.min(3,edge-2),{tau:.6})
 return list
}
// The chance to catch somebody with the fire or the tusks, in points.
function hunt(w,q,metres=wrecked){
 const time=Math.max(0,q.ds-w.front-q.back)/Math.max(1.5,speedOf(true,!w.c.spent&&w.c.fuel>.3)-q.v),left=w.c.ultimateEnd-w.now
 return q.auto||time>left?0:.35*w.stake(q,metres)*(1-time/Math.max(left,1))*Math.exp(-time/6)
}

// The next bend is one decision: how to take it. A driver slows down before a bend that
// it does not trust itself to take flat out, and getting it wrong means turning in late,
// running wide or braking far too soon.
function approach(w){
 const {c,m,now,corner}=w
 if(m.bend&&(m.bend.id!==corner.id||corner.end<=0))m.bend=null
 if(!m.bend&&corner.away<1.5*c.v&&corner.end>30&&c.v>25){
  const call=judge(m,'bend:'+corner.id,now)
  m.bend={id:corner.id,way:corner.way,slip:call.sound||m.slip?null:['late','wide','early'][Math.floor(call.pick*3)],braked:false,call}
  if(m.bend.slip)note(w,{action:'bend',mistake:{late:'turns in too late',wide:'runs wide of the apex',early:'brakes too early'}[m.bend.slip]})
 }
 const b=m.bend
 if(!b||b.braked||Math.abs(c.lock)>.3)return
 const early=b.slip==='early',safe=Math.sqrt(m.nerve/corner.k),need=Math.min(m.dab,(c.v-safe)/(18*braking(c,now)))+(early?.16:0),room=corner.away+.12*(corner.end-corner.away)
 if(need<.05||w.chased?.ds>-30||w.others.some(q=>q.fire&&q.ds<0&&q.ds>-30))return
 if(room<c.v*need+(early?34:8)&&room>-12){b.braked=true;m.brakeUntil=now+need;note(w,{action:'brake',why:'for the bend'})}
}

// Pick a plan. Anything other than driving on is an opportunity, and that takes one
// decision. A driver that gets it wrong hesitates, goes for the worse side or leaves far
// too much room, for a second or two. Then it drives on until the situation changes.
const calm=new Set(['line','hold','recover'])
const errors={pass:['misjudges the gap','hesitates'],switch:['hesitates','misjudges the gap'],cover:['defends the wrong side','covers too late'],hunt:['hesitates','misjudges the gap'],dodge:['reacts late','goes round the wrong side'],escape:['reacts late','goes round the wrong side'],leave:['reacts late','reacts late'],wait:['reacts late','reacts late'],collect:['misjudges the gap','hesitates']}
function plot(w){
 const {c,m,now}=w,old=m.plan,ready=!c.spent&&c.fuel>.25&&!(c.slick>now)
 // A dummy that has been sold turns into an ordinary pass on the same side.
 const same=p=>old&&(p.kind===old.kind||p.kind==='pass'&&old.kind==='switch'&&now>=old.until)&&p.target?.car===old.target?.car&&p.side===old.side&&p.bubble===old.bubble
 const list=choices(w).map(p=>{
  const plan={...p,boost:ready}
  if(p.then!==undefined){plan.until=same(p)&&old.until||now+p.when;plan.when=Math.max(0,plan.until-now)}
  const run=project(w,plan)
  const lean=p.kind==='cover'?m.taste.defend:p.kind==='pass'||p.kind==='hunt'?m.taste.attack:0
  return Object.assign(plan,run,{score:run.score+(p.hope||0)+(.35*lean+.12*m.taste.side*p.side)*w.metre})
 }).sort((a,b)=>b.score-a.score||Math.abs(a.lane-c.x)-Math.abs(b.lane-c.x)||a.lane-b.lane)
 const easy=list.filter(p=>calm.has(p.kind)),rest=easy.find(same)&&easy.find(same).score>easy[0].score-.6*w.metre?easy.find(same):easy[0]
 let pick=list[0],mistake=null,call=null
 // Two plans that are nearly as good as each other are no reason to change, and least of
 // all right after a move has begun. A gap that closes or a danger costs far more than
 // that, so nobody sticks to a plan that has gone wrong.
 const kept=list.find(same),moving=kept&&!calm.has(kept.kind),firm=1.1+(moving?2*Math.exp(-(now-old.at)/.7):0)
 if(kept&&kept!==pick&&kept.score>pick.score-firm*w.metre)pick=kept
 if(!calm.has(pick.kind)){
  if(pick!==kept&&pick.score-rest.score<.9*w.metre)pick=rest
  else{
   const of=pick.hazard||pick.target?.look,key=pick.bubble?`collect:${w.lap}:${pick.bubble.s}`:`${pick.kind==='switch'?'pass':pick.kind}:${of}:${pick.hazard?'':w.corner.id}`
   call=judge(m,key,now)
   if(!call.sound){
    // Under pressure from both sides it picks badly, and with time it dithers.
    const rushed=w.others.filter(q=>!q.done&&Math.abs(q.ds)<14).length>1,urgent=pick.kind==='dodge'||pick.kind==='escape'
    if(m.slip?.key!==key){
     const kind=errors[pick.kind][call.pick<(rushed?.65:.4)?0:1]
     m.slip={key,kind,until:now+(urgent?.3+.4*call.pick:1.1+.9*call.pick)}
    }
    mistake=m.slip.kind
    const other=list.find(p=>p.kind===pick.kind&&p.target?.car===pick.target?.car&&p.side===-pick.side)
    if(now<m.slip.until){
     if(/wrong side/.test(mistake)&&other&&other.risk<pick.risk+15)pick=other
     else if(/misjudges/.test(mistake)&&pick.risk<12)pick={...pick,lane:clamp(pick.lane+(pick.side||Math.sign(pick.lane-c.x))*1.3,-w.edge,w.edge)}
     else pick=rest
    }else if(!urgent&&rest.risk<18)pick=rest
   }
  }
 }
 if(!mistake)m.slip=m.slip&&m.slip.until>now?m.slip:null
 const over=old&&!calm.has(old.kind)&&!same(pick)?!old.target?'clear of it':old.target.car&&!w.others.find(q=>q.car===old.target.car&&q.ds>-4)&&old.kind==='pass'?'passed':kept?kept.risk>old.risk+6?'the gap closed':'a better plan':'the chance is gone':null
 if(!old||!same(pick)||mistake&&m.said!==call.key){
  m.said=mistake?call.key:null
  const next=list.find(p=>p!==pick&&!(p.kind===pick.kind&&p.side===pick.side))
  note(w,{action:'plan',plan:pick.kind,side:pick.side,target:pick.target?.car||null,score:pick.score,risk:pick.risk,alternative:next&&{plan:next.kind,side:next.side,target:next.target?.car||null,score:next.score},mistake,abort:over,draw:call?.draw})
 }
 if(pick.brake)m.brakeUntil=Math.max(m.brakeUntil,now+Math.min(pick.brake,beat*1.05))
 m.plan={...pick,at:same(pick)?old.at:now}
 w.options=list
 return m.plan
}

// What to do with the tank. A burn at top speed is worth nine metres and one from rest
// four times that, but only on a road with room to use it. Each full tank is one decision:
// a driver that gets it wrong burns it at once, wherever it is, or forgets about it.
function tank(w){
 const {c,m,now,corner}=w,plan=m.plan,factor=w.active?ultimateSpeed:1,fast=boosted*factor
 const stop=why=>{if(m.burn){note(w,{action:'boost off',why,fuel:c.fuel});m.burn=null;m.refills++}}
 if(c.slick>now)return stop('oil')
 if(c.spent)return stop('empty')
 if(w.halting)return stop('a red light')
 let room=99,front=null
 for(const q of w.others){
  if(q.done||q.ds<=0||q.conf<.2||w.ghost||w.fire&&!q.shield||!there(q,now+q.ds/60)||Math.abs(q.x-plan.x)>w.wide+q.wide)continue
  const time=Math.max(0,q.ds-w.front-q.back-.3)/Math.max(.5,fast-Math.max(q.v,50))
  if(time<room){room=time;front=q}
 }
 let sharp=0
 for(const at of [.15,.5,.9])sharp=Math.max(sharp,Math.abs(curve(c.s+at*c.v)))
 const tight=sharp*Math.max(c.v,fast-3)**2>m.nerve*1.3,time=c.fuel*burn,left=w.left
 const chaser=w.others.find(q=>q.ds<0&&q.ds>-22&&!q.done&&!q.out&&(q.v>c.v-.5||q.fire)),rival=w.others.find(q=>q.ds>0&&q.ds<18&&!q.done&&!q.out)
 // The leader runs from the Racer Chaser as from a fire.
 const hunted=w.chased?.ds>-30,hot=(!!chaser?.fire||hunted)&&!w.shield&&!w.ghost,sprint=left<time+.3,slow=c.v<48*factor
 if(m.burn){
  const b=m.burn
  if(!b.wild&&room<.12)return stop('a bumper in the way')
  if(!b.wild&&!hot&&!sprint&&tight&&now-b.at>.35)return stop('lifts for the bend')
  // Letting go just before the tank is empty keeps the button alive.
  if(!b.dry&&!sprint&&!hot&&!slow&&c.fuel<.03+(b.calm?.9*m.doubt:0))return stop('keeps a reserve')
  return
 }
 if(c.finishTime!==null||now<m.restUntil||plan.brake||m.brakeUntil>now)return
 const useful=Math.min(time,room,left),gain=slow?2.2*useful*useful+2.5*useful:3*useful-.5
 const why=hot?chaser?.fire?'escapes the fire':'escapes the Racer Chaser':sprint?'sprints for the line':slow?'gets back up to speed':plan.kind==='pass'||plan.kind==='switch'?'goes for the pass':chaser?'defends its place':'uses the open road'
 const pushed=chaser&&chaser.ds>-13&&chaser.v>c.v+.8,urgent=hot||sprint||slow||pushed||plan.kind==='pass'||plan.kind==='hunt'
 // In a fight a full tank is worth most on the way out of a bend. Just before the end it
 // is better to arrive with one than to be caught refilling it.
 const exit=corner.away<0&&corner.end>25&&corner.end<1.4*c.v&&(chaser||rival)&&!hot&&!slow&&!sprint
 const last=!sprint&&left<burn+refill&&!hot
 if(c.fuel<(hot||sprint||slow?.3:urgent?.5:.94))return
 if(c.fuel>.94)m.fullAt||=now
 const idle=m.fullAt?now-m.fullAt:0,need=(urgent?1.2:4+34*m.doubt+1.2*m.taste.save)*Math.exp(-idle/(1.5+22*m.doubt))
 const open=!tight&&!exit&&!last&&gain>need&&room>.5
 if(!open&&c.fuel<.99)return
 const call=judge(m,'burn:'+m.refills,now)
 if(!call.sound){
  if(call.pick<.45&&room>.3){m.burn={at:now,wild:true,dry:true};m.fullAt=0;note(w,{action:'boost',why,fuel:c.fuel,mistake:'spends boost before the exit'});return}
  m.restUntil=now+2.5+3.5*call.pick;m.refills++;m.fullAt=0
  note(w,{action:'hold boost',fuel:c.fuel,mistake:'sits on a full tank'})
  return
 }
 if(!open){
  const reason=exit?'saves it for the exit':last?'saves it for the line':tight?'waits for the bend to open':room<=.5?'no room to use it':'keeps a reserve'
  if(m.holding!==reason){m.holding=reason;note(w,{action:'hold boost',why:reason,fuel:c.fuel})}
  return
 }
 m.burn={at:now,dry:sprint,calm:!urgent};m.fullAt=0;m.holding=null
 note(w,{action:'boost',why,fuel:c.fuel})
}

// The most urgent thing that somebody else is about to do to this driver.
function threatTo(w){
 if(w.incoming)return {kind:'missile',car:w.incoming.by,eta:w.incoming.eta}
 for(const q of w.others)if(!q.done&&!q.out&&q.fire&&q.ds>-32&&q.ds<14)return {kind:'fire',car:q.car,ds:q.ds}
 for(const q of w.others)if(!q.done&&!q.out&&q.rams&&q.ds>-32&&q.ds<0)return {kind:'ram',car:q.car,ds:q.ds}
 const cop=w.chaser
 if(cop&&!cop.mine&&cop.conf>.15&&cop.ds>(w.chased?-45:-32)&&cop.ds<14)return {kind:'chaser',car:cop.car,ds:cop.ds}
 for(const q of w.others)if(q.look==='teleport'&&q.active&&q.held&&Math.abs(q.ds+teleportDistance)<8&&Math.abs(q.x-w.c.x)<2.6)return {kind:'teleport',car:q.car,ds:q.ds}
 for(const h of w.hazards)if(h.ds>0&&h.spans.some(([a,b])=>w.c.x+w.tread>a&&w.c.x-w.tread<b))return {kind:h.kind,ds:h.ds}
 for(const q of w.others)if(q.active&&!q.done&&(q.look==='drain'||q.look==='bloom')&&Math.abs(q.ds)<15)return {kind:q.look,car:q.car,ds:q.ds}
 const chaser=w.others.filter(q=>!q.done&&!q.out&&!q.solidAt&&q.ds<0&&q.ds>-28&&(q.v>w.c.v+.4||q.boost||q.active)).sort((a,b)=>b.ds/Math.max(1,b.v-w.c.v)-a.ds/Math.max(1,a.v-w.c.v)||a.x-b.x)[0]
 return chaser?{kind:'challenger',car:chaser.car,ds:chaser.ds}:null
}
// What starting the ultimate now would do beyond its speed, in points: to whom, and how
// likely that is. Every other car goes through the same sums.
function effects(w){
 const {c,m,now,others}=w,list=[],mine=c.ultimate,end=now+ultimateDuration
 const hurt=(why,q,chance,metres)=>{const worth=chance*q.conf*w.stake(q,metres);if(worth>.05)list.push({why,target:q.car,worth:worth*(1+.08*m.taste.attack),chance})}
 const save=(why,chance,metres,car=null)=>{const worth=-chance*w.self(-metres);if(worth>.05)list.push({why,target:car,worth:worth*(1+.08*m.taste.defend),chance,counter:true})}
 const open=others.filter(q=>!q.done&&!q.out&&q.conf>.15),threat=w.threat
 const wet=w.oil.find(p=>p.ds>0&&p.ds<40&&p.spans.some(([a,b])=>c.x+w.tread>a&&c.x-w.tread<b)),burnt=threat?.kind==='fire'&&threat.ds<0?clamp((threat.ds+26)/26,0,1):0
 if(['shield','fire','ghost','autopilot'].includes(mine)){
  if(w.incoming&&w.incoming.eta<3)save('stops the missile',mine==='autopilot'?.6:.92,wrecked,w.incoming.by)
  if(burnt&&mine!=='fire')save('gets away from the fire',.45*burnt,wrecked,threat.car)
  if(threat?.kind==='ram')save('gets away from the tusks',.45*clamp((threat.ds+26)/26,0,1),toppled,threat.car)
  if(wet)save('drives over the oil',.8,smeared)
 }
 // A jump leaves the Racer Chaser behind, and it cannot touch the others that help here.
 if(w.chased&&['shield','ghost','autopilot','teleport'].includes(mine))save('gets away from the Racer Chaser',(mine==='shield'||mine==='ghost'?.8:.6)*clamp((w.chased.ds+45)/25,0,1),wrecked)
 if(['shield','ghost'].includes(mine)){
  // A visible global item is a reason to value protection, not a cue
  // to brake or dodge before its owner has actually used it.
  const light=!w.light&&open.find(q=>q.item==='light')
  const cop=w.leads&&!w.chaser&&open.find(q=>q.item==='chaser')
  if(light)save('may need to pass a Red Light',.12*light.conf,30,light.car)
  if(cop)save('the leader may face a Racer Chaser',.12*cop.conf,40,cop.car)
  // Whoever has stopped already has only the rest of the wait to win.
  if(w.light&&facing(c))save('drives through the red light',.9,c.v>crawl?stopped:topSpeed*Math.max(0,w.light.off-Math.max(now,w.light.red)),w.light.by)
  const near=look=>others.find(q=>q.look===look&&q.active)?.car||null
  if(inDrain(w.r,c))save('leaves the drain',.8,30,near('drain'))
  if(inBloom(w.r,c))save('sees through the flowers',.8,14,near('bloom'))
  if(threat?.kind==='sword')save('is not caught by the sword',.8,w.blade?.cost||0)
 }
 if(mine==='shield'){
  for(const q of open)if(q.ghost&&q.ends-now<8&&Math.abs(q.ds)<14)hurt('a ghost is about to turn solid',q,.12,wrecked)
  if(threat?.kind==='teleport')save('a jump would backfire',.25,wrecked,threat.car)
 }
 for(const q of open){
  const away=Math.abs(q.ds),lane=Math.abs(q.x-c.x),reach=q.ds>0?q.ds-w.front-q.back:-q.ds-w.back-q.front
  // An effect has to outlast whatever protects the other car.
  const shut=q.shield||q.ghost?q.left:q.blink?Math.max(0,q.solidAt-now):0
  if(mine==='fire'&&!q.shield&&!q.ghost&&!q.auto){
   if(q.ds>0){const time=Math.max(shut,reach/7);if(time<11)hurt('catches the car ahead',q,.5*(1-time/11)*Math.exp(-time/7)*(lane<3?1:.75),wrecked)}
   else if(reach<9)hurt('burns whoever comes close',q,reach<1&&lane<2.6?.6:.22*(1-reach/9),wrecked)
  }
  if(mine==='ram'&&q.ds>0&&!q.shield&&!q.ghost&&!q.fire&&!q.auto){const time=Math.max(shut,reach/7);if(time<8)hurt('rams the car ahead',q,.6*(1-time/8)*Math.exp(-time/5)*(lane<3?1:.75),toppled)}
  if(mine==='teleport'&&away>teleportDistance-6&&q.ds<teleportDistance+14&&q.ds>0&&shut<1.5&&!q.fire)hurt('lines up a landing',q,.3*(lane<1.5?1:.5),wrecked)
  if(mine==='bloom'&&!q.auto&&shut<2){const d=Math.hypot(q.ds,lane);if(d<ringRadius+5)hurt('blinds whoever is near',q,.85*clamp((ringRadius+5-d)/8,0,1),w.corner.away<130?20:12)}
  if(mine==='drain'&&shut<2){const d=Math.hypot(q.ds,lane);if(d<ringRadius+4&&charged(q,now+1)){const chance=.8*clamp((ringRadius+4-d)/7,0,1);hurt('drains whoever is near',q,chance,45);list.push({why:'gains time from it',target:q.car,worth:chance*w.self(50),chance})}}
  if(mine==='ghost'&&reach<9&&q.ds>0&&q.v<c.v+1)save('drives through the traffic',.7,10,q.car)
  if(mine==='autopilot'&&away<38)save('finds the way through traffic',.6,9,q.car)
  if(mine==='oil'&&q.ds<-w.back-1&&q.ds>-75){
   // The first puddle lands right behind the bumper. Who will drive over it, and will
   // anything still protect that car by then?
   const arrive=Math.max(.05,(-q.ds-w.back-q.front-2)/Math.max(q.v,20)),cross=q.x+q.drift*Math.min(arrive,.5)
   if(arrive<oilLife&&!((q.shield||q.fire||q.ghost)&&q.left>arrive)&&!(q.blink&&q.solidAt-now>arrive))
    hurt('oil in the path of the car behind',q,clamp(1.25-Math.abs(cross-c.x)/3.4,0,.85)*Math.exp(-Math.max(0,arrive-.3)/1.6),smeared)
  }
 }
 if(mine==='missile'){const shot=aimed(w);if(shot)hurt('has a clear shot',shot.q,shot.chance*.95,wrecked)}
 if(mine==='sword'){const spot=marked(w);if(spot.own)list.push({why:'leads, so its own roof',target:c,worth:w.self(6*reward)*.95,chance:1});else if(spot.chance)hurt('a sword in the way of the car ahead',spot.q,spot.chance,spot.metres)}
 return list
}
// The real rules pick the target of the missile and the place for the sword. The driver
// applies them to the race as it sees it.
const believed=w=>({cars:[w.c,...w.others]})
function aimed(w){
 const q=quarry(believed(w),w.c)
 if(!q)return null
 const flight=.9+Math.abs(gap(q,w.c))/75,counter=['fire','shield','ghost'].includes(q.look)&&!q.active&&w.now+flight>q.ready
 return {q,chance:(q.shield||q.fire)&&q.left>flight?0:q.ghost?0:q.auto?.3:counter?.6:.93,wait:(q.shield||q.fire)&&q.left<9}
}
function marked(w){
 const {car:q,s,x}=aim(believed(w),w.c)
 if(q===w.c)return {own:true,s,x}
 if(q.shield||q.ghost||q.out||q.blink||q.auto)return {q,s,x,chance:0,metres:0}
 const sword=w.active?w.c.ultimateEnd-w.now:ultimateDuration
 return {q,s,x,chance:.6,metres:reversal[q.look]*(q.active?1:q.ready-w.now<sword-3?.45:.05)+2}
}
// What the jump would land on.
function touchdown(w){
 const {c,now}=w,best={worth:w.self(teleportDistance),why:'thirty metres for free',target:null,harm:0,danger:null}
 for(const q of w.others){
  const ds=q.ds-teleportDistance,along=Math.abs(ds)-(ds>0?w.front+q.back:w.back+q.front),side=Math.abs(q.x-c.x)-w.wide-q.wide
  if(q.done||q.out||q.ghost||q.solidAt>now)continue
  const chance=clamp(.5-Math.max(along,side)/.9,0,1)*q.conf
  if(!chance)continue
  if(q.shield||q.fire){best.harm-=chance*w.self(-wrecked);best.danger=q.shield?'a shield':'a fire'}
  else{const won=chance*w.stake(q,wrecked);if(won>1){best.worth+=won;best.why='lands on a car';best.target=q.car}}
 }
 for(const h of w.hazards)if(Math.abs(h.ds-teleportDistance)<3.4&&h.spans.some(([a,b])=>c.x+w.wide>a&&c.x-w.wide<b)){best.harm-=w.self(-h.cost);best.danger=h.kind}
 const cop=w.chaser
 if(cop&&!cop.mine&&cop.solidAt<=now&&Math.abs(cop.ds-teleportDistance)<w.front+cop.back+.5&&Math.abs(cop.x-c.x)<w.wide+cop.wide+.4){best.harm-=cop.conf*w.self(-wrecked);best.danger='the Racer Chaser'}
 for(const d of w.m.missiles)if(d.y<3&&Math.abs(gap(d,c)-teleportDistance)<4.5&&Math.abs(d.x-c.x)<w.wide+.6){best.harm-=w.self(-wrecked);best.danger='a missile'}
 return best
}
// How long it can still wait without losing any of the speed that is left to use before
// the finish. Two uses fit into most races, and they share what there is to spare.
function slack(w){
 if(w.left<=ultimateDuration)return 0
 const over=w.left-ultimateDuration,again=cooldown+ultimateDuration,uses=1+Math.floor(over/again)
 return over%again/uses
}
// Start the ultimate, use its second tap, or wait? The speed is the same whenever it is
// used, as long as there is time, so what counts is what else it does right now. The
// longer a driver can wait, the more it asks for.
const hopes={fire:15,teleport:6,bloom:5,shield:13,ghost:9,autopilot:8,oil:8,drain:13,missile:19,sword:16,ram:8}
function power(w){
 const {c,m,now}=w,mine=c.ultimate
 if(!mine||c.finishTime!==null||c.respawnAt)return
 const tap=(act,why,target,worth,mistake)=>{m.tap=act;m.tapAt=now;note(w,{action:act==='start'?'ultimate':'second tap',why,target,worth,ask:w.ask,mistake,threat:w.threat})}
 const hold=(why,worth,mistake)=>{if(m.waiting!==why){m.waiting=why;note(w,{action:'hold ultimate',why,worth,ask:w.ask,mistake,threat:w.threat})}}
 if(c.ultimateEnd){
  const left=c.ultimateEnd-now
  // Never both taps in one go. The second needs a decision of its own.
  if(now-c.ultimateStart<.45+m.lag||left<.02)return
  const last=left<m.lag+.45
  let worth=0,harm=0,why='',target=null
  if(c.canTeleport){
   const spot=touchdown(w),over=finish-c.s<=teleportDistance
   ;({worth,harm,why,target}=spot)
   const soon=w.others.find(q=>hittable(q,now+2)&&!q.fire&&q.ds>teleportDistance+1&&q.ds<teleportDistance+38&&Math.abs(q.x-c.x)<3.4)
   w.ask=over||last?0:worth>w.self(teleportDistance)+1?0:soon?w.self(teleportDistance)+.3*w.stake(soon,wrecked)*clamp(left/6,0,1):left>5?w.self(teleportDistance)+1.5:0
   if(w.threat?.kind==='fire'||w.chased||w.others.some(q=>q.ds>3&&q.ds<teleportDistance-5&&Math.abs(q.x-c.x)<2.2))w.ask=Math.min(w.ask,worth)
   if(over)why='jumps over the line'
   if(harm>1)return hold('would land in '+spot.danger,worth-harm)
  }else if(c.armed){
   const shot=aimed(w)
   if(!shot)return hold('nobody to aim at',0)
   worth=shot.chance*w.stake(shot.q,wrecked);why='clear shot';target=shot.q.car
   w.ask=last?0:shot.wait&&left>1?worth+1:Math.min(12,.55*w.stake(shot.q,wrecked))*clamp((left-1)/13,0,1)
   if(!shot.chance)return hold('the target is protected',0)
   if(worth<.3&&!last)return hold('nothing to gain from it',worth)
  }else if(c.canPlant){
   const spot=marked(w)
   target=spot.own?c:spot.q.car
   if(spot.own){worth=w.self(6*reward);why='fifteen more seconds';w.ask=0}
   else{worth=spot.chance*w.stake(spot.q,spot.metres);why='in the way of the car ahead';w.ask=last?0:.5*w.stake(spot.q,70)*clamp((left-2)/11,0,1)}
   if(!worth)return hold('it would not catch anybody',0)
  }else return
  if(worth<w.ask)return hold('waits for a better moment',worth)
  const call=judge(m,`tap:${why}:${target?.ultimate||''}`,now)
  if(!call.sound&&!last)return hold('misses the moment',worth,'hesitates over the second tap')
  m.waiting=null
  return tap('use',why,target,worth-harm)
 }
 if(cooldownLeft(w.r,c)>0){m.readyAt=0;return}
 if(!m.readyAt){m.readyAt=now;m.uses++}
 const list=effects(w).sort((a,b)=>b.worth-a.worth||a.chance-b.chance),spare=slack(w),best=list[0]
 const worth=list.reduce((sum,e)=>sum+e.worth,0),speed=w.self(6*Math.min(ultimateDuration,w.left)*(w.stuckBehind?.7:1))
 w.effects=list;w.speed=speed
 w.ask=hopes[mine]*clamp(spare/16,0,1)**.7*(1+.15*m.taste.save)
 // A sword in the roof turns it against its owner.
 if(w.stuck&&!['shield','ghost'].includes(mine)){
  const harm=-w.self(-reversal[mine])
  if(spare>0||harm>speed)return hold('there is a sword in the roof',-harm)
 }
 if(w.left<1.2)return
 // Nobody starts one just to stand at a red light with it, unless it gets them past that.
 if(w.light&&facing(c)&&!['shield','ghost'].includes(mine))return hold('waits for the light to go',worth)
 const due=spare<=.05
 if(worth>=w.ask&&worth>.8||due){
  const why=worth>=w.ask&&worth>.8?best.why:w.left<ultimateDuration+2?'the last chance to use it':'no more time to wait',target=worth>.8?best?.target||null:null
  const call=judge(m,due&&!(worth>.8)?'due:'+m.uses:`start:${best.why}:${best.target?.ultimate||''}`,now)
  if(call.sound){m.waiting=null;return tap('start',why,target,worth)}
  return hold('misses the moment',worth,best?.counter?'misses the counter':'hesitates over the ultimate')
 }
 // Some cannot wait and waste a good one as soon as it is ready.
 const nerves=judge(m,'ready:'+m.uses,now)
 if(!nerves.sound&&nerves.pick<.5&&now-m.readyAt>.4+3*nerves.pick){m.waiting=null;return tap('start','cannot wait',null,worth,'uses the ultimate too early')}
 hold('waits for a better moment',worth)
}

// Use the item now, or keep it for later? The Racer Chaser gains about CATCHING metres a
// second on a leader who drives flat out, and nothing on one whose ultimate lasts. A driver
// waits for a leader that it can catch within a few seconds, and settles for a longer hunt as
// the race runs out, but never for one that would last beyond the finish.
const catching=Math.max(.5,chaserSpeed-topSpeed*1.02)
function hunting(w){
 const first=w.others.filter(q=>!q.done&&q.lead<0).sort((a,b)=>a.lead-b.lead)[0]
 if(!first)return {idle:'nobody to hunt'}
 const need=(first.active?first.left:0)+(behind-first.lead)/catching,time=(finish-first.s)/topSpeed
 return {first,need,good:!first.out&&need<Math.min(time-1,10+22*(1-clamp(w.left/(laps*lapLength/topSpeed),0,1))),why:'the leader is within reach',rash:'summons the Racer Chaser too early'}
}
// A stop sign belongs right in front of somebody who comes up from behind on the same side of
// the road, too close to get out of its way: no further than WARNED metres. If nobody does, a
// driver puts it up all the same just before the next bubbles, which may hold something
// better.
const warned=60
function blocking(w){
 const {c}=w,first=w.others.filter(q=>q.ds<-w.back-q.front&&q.ds>-warned&&q.conf>.3&&hittable(q,w.now+.2)&&Math.abs(q.x-c.x)<signRadius-1).sort((a,b)=>b.ds-a.ds)[0]
 const spare=!first&&w.bubbles.length>0
 return {first,need:0,good:!!first||spare,why:spare?'makes room for the next bubble':'somebody is right behind',rash:'puts the stop sign up too early'}
}
// A traffic cone belongs right in front of somebody who comes up from behind in the same lane:
// far enough back to meet it, but no more than STARTLED metres, or they have the time to go round
// it. It stops everybody, so it is just as good against the Racer Chaser.
const startled=36
function fencing(w){
 const {c,r}=w,cop=w.chased,first=[...cop?[cop]:[],...w.others].filter(q=>{
  const far=-q.ds-droppedAt-q.front-r.pylon.wide,late=clamp(far/Math.max(q.v,20),0,.5)
  return !q.done&&!q.out&&q.conf>.3&&q.v>20&&far>.5&&-q.ds<startled&&Math.abs(q.x+q.drift*late-c.x)<q.wide+r.pylon.wide-.2
 }).sort((a,b)=>b.ds-a.ds)[0]
 const spare=!first&&w.bubbles.length>0
 return {first,need:0,good:!!first||spare,why:spare?'makes room for the next bubble':first===cop?'the Racer Chaser is right behind':'somebody is right behind',rash:'drops the cone too early'}
}
// A shopping cart is for somebody whom it would hit if it set off right now, within AIMING seconds.
// Everybody is taken to drive on as they do. The rail, a cone or a sign on the way would stop it.
const aiming=1.6
function shoving(w){
 const {r,c,m,now}=w,b=ready(r,c),{front,wide}=build(b.hitbox),step=.05
 let first=null
 for(let t=step;t<aiming&&!first&&!offRoad(b);t+=step){
  trundle(b,step)
  if([...m.cones,...m.signs].some(q=>Math.abs(gap(b,q))<front+1&&Math.abs(b.x-q.x)<wide+q.hitbox.wide))break
  first=w.others.find(q=>q.conf>.3&&hittable(q,now+t)&&Math.abs(gap(b,{s:q.s+q.v*t}))<front+q.back&&Math.abs(b.x-clamp(q.x+q.drift*Math.min(t,.6),-7,7))<wide+q.wide-.3)
 }
 const spare=!first&&w.bubbles.length>0
 return {first,need:0,good:!!first||spare,why:spare?'makes room for the next bubble':'somebody is right in its way',rash:'pushes the shopping cart off too early'}
}
// A Red Light is worth the most to a driver who can pass somebody while they stand, or who has
// somebody close behind. It does nothing to those who are about to finish, or who are ghosts or
// under a shield until it is over. Nobody waits beyond the next bubbles, which may hold another.
function stopping(w){
 const {c,now}=w
 if(w.r.light)return {idle:'there is a light already'}
 const caught=w.others.filter(q=>!q.done&&(finish-q.s)/topSpeed>2*dwell+1&&!((q.shield||q.ghost)&&q.ends>now+3*dwell))
 if(!caught.length)return {idle:'nobody to stop'}
 const ahead=caught.filter(q=>q.lead<0&&q.lead>-stopped).sort((a,b)=>b.lead-a.lead)[0],behind=caught.filter(q=>q.lead>=0&&q.lead<warned).sort((a,b)=>a.lead-b.lead)[0]
 const first=ahead||behind,spare=!first&&w.bubbles.length>0
 return {first,need:0,good:!!first||spare,why:spare?'makes room for the next bubble':ahead?'passes whoever is ahead while they stand':'somebody is close behind',rash:'uses the Red Light too early'}
}
// Every light is one decision. A driver who gets it wrong brakes too late, or drives off before
// it is gone, and explodes. The others leave a little time to spare, each as much as they like.
function regard(w){
 const {c,m,now,light}=w
 if(!light||!facing(c)){m.halt=null;return}
 if(m.halt?.red===light.red)return
 const call=judge(m,'light',now),late=!call.sound&&call.pick<.6
 m.halt={red:light.red,spare:late?-.5-.5*call.pick:.2+.35*call.pick,until:call.sound||late?light.off:light.off-.3-2*(call.pick-.6)}
 note(w,{action:'light',mistake:call.sound?null:late?'brakes too late for the red light':'drives off before the light is gone'})
}
function honking(w){
 const first=w.others.find(q=>!q.done&&!q.out&&!q.ghost&&!q.blink&&Math.hypot(q.ds,q.x-w.c.x)<=hornRadius)
 return first?{first,good:true,why:'push a nearby rival away',rash:'sounds the horn early'}:{idle:'nobody within horn range'}
}
function fittingWheel({c,m,now}){
 if(now-c.itemAt<.7||hasWheel(c,now))return {idle:'waits to fit the wheel'}
 return {good:!!m.bend||c.v>17||!!c.light,why:'improve grip and braking',rash:'fits the wheel early'}
}
function hail(w){
 const {c,m,now}=w
 if(!c.item||c.finishTime!==null||c.respawnAt)return
 const {first,need,good,idle,why:reason,rash}=c.item==='wheel'?fittingWheel(w):c.item==='horn'?honking(w):c.item==='sign'?blocking(w):c.item==='cone'?fencing(w):c.item==='cart'?shoving(w):c.item==='light'?stopping(w):hunting(w)
 const hold=(why,mistake)=>{if(m.keeping!==why){m.keeping=why;note(w,{action:'hold item',why,mistake})}}
 const call=(why,mistake)=>{m.call=true;m.callAt=now;m.items++;m.keeping=null;note(w,{action:'item',item:c.item,why,target:first?.car||null,need,mistake})}
 if(idle)return hold(idle)
 // Never both taps in one go.
 if(m.tap||now-m.tapAt<.45+m.lag)return
 if(now<m.shyUntil)return
 const choice=judge(m,'item:'+m.items,now)
 if(!choice.sound&&choice.pick<.5){
  if(now-c.itemAt>.4+3*choice.pick)return call('cannot wait',rash)
 }else if(good){
  if(choice.sound)return call(reason)
  // It lets the moment pass, and thinks again a few seconds later.
  m.items++;m.shyUntil=now+3+5*choice.pick
  return hold('misses the moment','hesitates over the item')
 }
 hold('waits for a better moment')
}

// Look at the race as it stands and settle on the next moves.
function think(r,c,m){
 const w=survey(r,c,m)
 if(c.finishTime!==null){m.bend=m.burn=null;w.own=s=>w.trust*line(s);m.plan={kind:'line',lane:0,live:w.own,tau:.9,brake:0,x:c.x,side:0,at:w.now,risk:0};return w}
 w.threat=threatTo(w)
 // A car takes under two seconds from rest to this speed, so something is in its way.
 if(c.v>15||w.halting)m.slowAt=0
 else m.slowAt||=w.now
 w.stalled=!!m.slowAt&&w.now-m.slowAt>2.2
 regard(w)
 approach(w)
 plot(w)
 w.stuckBehind=m.plan.blockedBy
 tank(w)
 if(w.now-m.callAt>=.45+m.lag)power(w)
 hail(w)
 return w
}
// Hands and feet, on every step: hold the lane of the plan and the button of the burn.
// This is the same for everybody and never fails. Oil on the tyres swaps the steering for
// a driver like for any other, and it takes a moment to realise and to steer the other way.
function act(r,c,m){
 const p=m.plan,now=r.time,look=.3*c.v,input=m.input
 let lane=now>=p.until?p.then:p.lane,slope=0
 if(p.live){
  slope=clamp((p.live(c.s+look+6)-p.live(c.s+look-6))/12,-.12,.12)
  lane=p.live(c.s+look)-slope*look
 }
 // Pick a side before the divider while there is still room to change lanes.
 const divider=r.circuit==='neon'?divide:split
 if(layout&&meter(c.s)>divider-114&&meter(c.s)<divider-48){
  lane=4.2*Math.sign(m.taste.side);slope=0
 }
 input.turn=helm(c,lane,p.tau,slope)
 input.brake=m.brakeUntil>now&&!c.blocked&&!c.propped
 // If full lock is not enough to stay off the rail, a dab of the brake swings the tail
 // round. Let go before the slide eats up the speed.
 const out=Math.sign(c.x),wide=turned(c.course-road(c.s).angle)*out
 if(!input.brake&&!c.blocked&&Math.abs(c.lock)>.95&&c.lock*out<0&&c.x*out>5.6&&wide>.05&&Math.abs(c.slip)<.3&&c.v>30)input.brake=true
 if(c.slick>now){
  m.slickAt||=now
  const call=judge(m,'slick:'+Math.round(m.slickAt*20),now)
  if(now-m.slickAt>(call.sound?2.4:6.5)*m.lag)input.turn=-input.turn
 }else m.slickAt=0
 // From here on it goes by the clock, so flowers that come later make no difference.
 if(heeds(r,c,m)&&mustStop(r,c,m.halt?.spare)&&!(now>=m.halt?.until)){input.brake=true;input.turn=gently(c,lane)}
 input.boost=!!m.burn&&!input.brake&&!c.spent&&(c.boost||!c.boostHeld)
 return input
}
// One step of one rival's life behind the wheel. The race asks all of them before
// anything moves, and carries out their taps and controls itself, by the usual rules.
function decide(r,c){
 const m=c.mind
 if(m.model!==c.model||m.hitbox!==c.hitbox)refresh(c)
 let alarm=!m.plan
 if(r.time>=m.look-1e-9){m.look=Math.max(m.look+glimpse,r.time+.5*glimpse);glance(r,c,m)}
 while(m.sights.length&&m.sights[0].at<=r.time-m.lag+1e-9)alarm=recall(m,m.sights.shift())||alarm
 m.tap=null;m.call=false
 if(c.respawnAt||c.spin||onAutopilot(c)){
  m.plan=m.burn=m.bend=null;m.brakeUntil=0
  // The autopilot leaves the item to its driver.
  if(!c.item||c.respawnAt||c.spin||r.time<m.next-1e-9)return null
  m.next=Math.max(m.next+beat,r.time+.5*beat)
  hail(survey(r,c,m))
  return m.call?m:null
 }
 if(alarm||r.time>=m.next-1e-9){
  if(r.time>=m.next-1e-9)m.next=Math.max(m.next+beat,r.time+.5*beat)
  think(r,c,m)
 }
 act(r,c,m)
 return m
}
// The tap that a driver asked for, if the rules still allow it by the time it is its turn.
const tapped=(r,c,tap)=>(tap==='start'?!c.ultimateEnd:tap==='use'&&!!c.ultimateEnd&&tapAgain(r,c))&&activateUltimate(r,c)
// A test can hang a list on the race to follow what its drivers think. It changes nothing.
function note(w,entry){
 const {r,c,m}=w
 if(!r.log)return
 const ahead=w.others.filter(q=>q.lead<0&&!q.done).sort((a,b)=>b.lead-a.lead)[0],behind=w.others.filter(q=>q.lead>=0&&!q.done).sort((a,b)=>a.lead-b.lead)[0]
 r.log.push({time:w.now,car:c,level:intelligence[r.level].name,units:m.units,rank:w.rank,lap:w.lap,left:w.left,ahead:ahead?-ahead.lead:null,behind:behind?behind.lead:null,threat:w.threat||null,...entry})
}
// What a driver would do at this moment if it had been watching for a while, without it
// ever knowing that somebody asked.
function ponder(r,c){
 const {mind:kept}=c,{log}=r
 const m=c.mind={...kept,sights:[...kept.sights],seen:new Map(Array.from(kept.seen,([k,v])=>[k,{...v}])),calls:new Map(Array.from(kept.calls,([k,v])=>[k,{...v}])),counts:{...kept.counts},input:{...kept.input},slip:kept.slip&&{...kept.slip},bend:kept.bend&&{...kept.bend},burn:kept.burn&&{...kept.burn}}
 r.log=[]
 try{
  if(m.model!==c.model||m.hitbox!==c.hitbox)refresh(c)
  glance(r,c,m)
  for(const shot of m.sights)recall(m,shot)
  m.tap=null;m.call=false
  const w=think(r,c,m)
  return {time:w.now,rank:w.rank,lap:w.lap,left:w.left,threat:w.threat,others:w.others,plan:m.plan,options:w.options||[],effects:w.effects||[],speed:w.speed,ask:w.ask,tap:m.tap,call:m.call,chaser:w.chaser,burn:m.burn,slack:slack(w),notes:r.log,view:w}
 }finally{c.mind=kept;r.log=log}
}

// Kart handling. The nose swings as soon as the wheel turns, and the car's
// path follows it a moment later, so every corner carries a little slide.
// Forward acceleration is the only automatic control for the player, except on
// autopilot.
// Releasing centers the wheel without pointing the car down the track.
const turned=a=>Math.atan2(sin(a),cos(a))
function steering(c,turn,dt,grip=1){
 // The wheel winds on over a fifth of a second, so a tap is a small
 // correction. It snaps back to center three times as fast.
 const winding=turn*c.lock>=0&&Math.abs(turn)>Math.abs(c.lock)
 const reach=(winding?5.2:16)*grip*dt
 c.lock+=clamp(turn-c.lock,-reach,reach)
}
// Braking in a turn unsticks the back wheels: a tap gives a small slide and
// a longer press a big one. Grip returns gradually once the brake is off, or
// quickly when the driver straightens up.
function powerslide(c,turn,brake,dt){
 const turning=turn*c.lock>0
 if(brake&&turning&&Math.abs(c.lock)>.35&&c.v>13)c.slide=Math.min(1,c.slide+dt/.35)
 else c.slide=Math.max(0,c.slide-dt/(turning&&c.v>9?1.3:.3))
}
// Turning circles are tight at low speed and open out as the car speeds up.
const agility=v=>Math.min(v/11,mix(1.3,.64,v/topSpeed))
// How fast the tyres bring a sliding car back into line.
const bite=v=>4+60/Math.max(v,2)
// Turn the body, then bring the direction of travel round after it. AHEAD is the
// way the road runs. Returns the cornering acceleration.
function cornering(c,ahead,dt,grip){
 const v=c.v
 let rate=agility(v)
 // Nose against the barrier, the car can pivot away from it even at rest. Away from a cone it
 // can do so on either side.
 if(c.blocked*c.lock<0||c.propped)rate=Math.max(rate,1.5)
 let target=c.lock*rate*(1+.35*c.slide)
 // The rail holds the nose, so pushing harder cannot turn it any further in.
 if(c.blocked*c.lock>0)target=c.yaw=0
 // Hold a full slide at about 34 degrees rather than spinning round.
 if(Math.abs(c.slip)>.6&&c.slip*target>0)target*=.25
 // Steering alone never brings the car side on to the road. A long slide could
 // go on to turn it round, so the turn fades out there.
 const off=turned(c.heading-ahead)
 if(off*target>0)target*=clamp((1.55-Math.abs(off))/.2,0,1)
 c.yaw=mix(c.yaw,target,1-Math.exp(-20*dt))
 c.heading+=c.yaw*dt
 c.slip=turned(c.heading-c.course)
 const most=75/Math.max(v,1)*dt
 const swing=clamp(c.slip*(1-Math.exp(-bite(v)*grip*(1-.70*c.slide)*dt)),-most,most)
 c.course+=swing
 c.slip-=swing
 c.steer=c.lock*.40-c.slide*c.slip
 return v*swing/dt
}

// Boost lasts as long as the driver holds it. Letting go refills the tank.
// A refill makes boost available again, but only a new press can start it. Oil cuts
// the boost off, empties the tank and keeps it empty until the steering is right again.
const emptying=.3
function nitro(c,pressed,dt,active){
 const fresh=pressed&&!c.boostHeld
 c.boostHeld=pressed
 if(c.oiled)c.spent=true
 c.boost=pressed&&!c.spent&&(c.boost||fresh)
 c.fuel=clamp(c.fuel+(c.oiled?-dt/emptying:c.boost?-dt/burn:dt/refill),0,1)
 if(c.fuel===0)c.spent=true
 else if(c.fuel===1)c.spent=false
 // An ultimate lights the exhausts as well, and boost on top makes the fire longer.
 c.flame=mix(c.flame,active?c.boost?1.35:1:c.boost?1:0,1-Math.exp(-18*dt))
 c.surge=clamp(c.surge+(c.boost?dt/swell:-dt/settle),0,1)
}

// Soft springs let the body lean out of a corner and settle with a wobble.
function spring(c,lean,nod,dt){
 c.sway+=(150*(lean-c.roll)-13*c.sway)*dt
 c.roll+=c.sway*dt
 c.dive+=(150*(nod-c.pitch)-13*c.dive)*dt
 c.pitch+=c.dive*dt
}
// A car that a shopping cart has hit turns round once, fast at first, while it slides on down the
// road. So it ends up pointing the way that it goes, and costs as much in a bend as anywhere else.
// Nothing that its driver does has any effect.
function whirl(c,t,dt,speedFactor){
 const previous=c.s,{v}=c,turnLeft=()=>c.spinWay*2*pi*(c.spin/spinning)**2
 // How far the nose is off the way that it should point by now. That goes away in the end.
 const was=c.spin,off=turned(c.heading+turnLeft()-c.course)
 c.spin=was-dt>1e-9?was-dt:0
 steering(c,0,dt);nitro(c,false,dt,speedFactor>1)
 c.v=Math.max(0,v-skid*dt)
 spring(c,0,0,dt)
 const distance=(v+c.v)*.5*dt,delta=turned(c.course-t.angle)*Math.exp(-3*dt)
 c.travel+=distance
 c.s+=distance*cos(delta)/(1-t.k*c.x)
 c.x+=distance*sin(delta)+c.shove*dt
 c.shove=Math.abs(c.shove)<.2?0:c.shove*Math.exp(-6*dt)
 c.course=road(c.s).angle+delta
 c.heading=c.course-turnLeft()+off*c.spin/was
 Object.assign(c,{yaw:0,blocked:0,slip:turned(c.heading-c.course),slide:Math.min(1,3*c.spin/spinning),steer:0})
 // Its corners scrape along the rail as it turns.
 if(shift(c,0)){c.course=road(c.s).angle;c.shove=0}
 // The camera does not turn with it.
 c.view+=turned(c.course-c.view)*(1-Math.exp(-6.5*dt))
 checkFinish(c,previous)
}

// Takeoff fixes the direction of travel. Steering, road friction and
// guardrails resume only after the tyres actually come down on pavement.
function takeoff(c){
 const grade=road(lip).grade
 c.air=true;c.vy=c.v*grade/Math.hypot(1,grade)
 c.blocked=c.rumble=c.slide=c.yaw=c.bump=0
}
function soar(c,dt){
 const t=road(c.s),gravity=25,speed=c.v/Math.hypot(1,road(lip).grade)
 const delta=c.course-t.angle,s=meter(c.s),deck=road(shore).h
 const forward=speed*cos(delta),across=speed*sin(delta),height=t.h+c.lift
 const y=height+(c.vy-gravity*dt/2)*dt
 // The receiving straight is level. Test its front and side edges at
 // the instant of touchdown, even if both are crossed in one step.
 const hit=height>=deck?(c.vy+Math.sqrt(c.vy*c.vy+2*gravity*(height-deck)))/gravity:-1
 const at=s+forward*hit
 const landed=hit>=0&&hit<=dt&&at>=shore&&Math.abs(c.x+across*hit)<=verge(at)
 c.vy-=gravity*dt
 c.travel+=speed*dt
 c.x+=across*dt
 // As a slow car tips over the lip, its tail slides clear of the
 // cliff. At the far end a short jump stops nose first. A wide miss
 // goes past the side without hitting a rail.
 const half=2.4
 const short=s<shore&&(hit<0||at<shore)&&Math.abs(c.x)<verge(shore)+1
 let advance=forward*dt
 if(s<lip+half&&c.vy<0)advance=Math.max(advance,lip+half*easeHill(-c.vy/8)-s)
 if(short)advance=Math.min(advance,Math.max(0,shore-half-s))
 c.s+=advance
 // A wheel over the kerb can still recover if the car's centre lands
 // on the deck. Only then may the rails push the body back inside.
 if(landed){
  c.air=false;c.lift=c.vy=0
  c.bump=.38;c.dive=-.7
  shift(c,0)
 }else c.lift=Math.max(sea,y)-road(c.s).h
 c.view+=turned(c.course-c.view)*(1-Math.exp(-6.5*dt))
}
// The lip launches straight out. Even at walking pace the magnetic
// strip kicks the tail clear. Air steering trims the landing line, while
// forward momentum and gravity determine where the tyres touch down.
function leaveRoof(c){
 c.air=true;c.lift=rise;c.vy=0;c.v=Math.max(c.v,18)
 c.shove=c.blocked=c.rumble=c.slide=c.yaw=c.bump=0
}
function fall(c,turn,dt){
 const angle=road(c.s).angle
 steering(c,turn,dt)
 const off=mix(turned(c.course-angle),.115*c.lock,1-Math.exp(-4*dt))
 c.course=angle+off
 if(c.spin){
  const before=c.spin
  c.spin=Math.max(0,c.spin-dt)
  c.heading+=c.spinWay*2*pi*(before**2-c.spin**2)/spinning**2
 }else c.heading+=turned(c.course-c.heading)*(1-Math.exp(-6*dt))
 c.view+=turned(c.course-c.view)*(1-Math.exp(-5*dt))
 c.slip=turned(c.heading-c.course);c.steer=.25*c.lock
 c.travel+=c.v*dt;c.s+=c.v*cos(off)*dt
 shift(c,c.v*sin(off)*dt)
 spring(c,-.06*c.lock,0,dt)
 const gravity=28
 c.lift+=(c.vy-gravity*dt/2)*dt;c.vy-=gravity*dt
 if(c.lift<=0){
  c.air=false;c.vy=c.lift=0
  c.bump=.82;c.dive=-1.1
 }
}
function drive(c,turn,dt,brake=false,boost=false,speedFactor=1,time=0){
 if(course===circuits.neon){
  if(c.air){
   nitro(c,boost,dt,speedFactor>1)
   return fall(c,turn,dt)
  }
  const s=meter(c.s),{x,travel}=c
  driveRoad(c,turn,dt,brake,boost,speedFactor,time)
  const end=meter(c.s)
  if(s<edge&&end>=edge){
   const fraction=(edge-s)/(end-s)
   c.s-=end-edge;c.x=mix(x,c.x,fraction);c.travel=mix(travel,c.travel,fraction)
   leaveRoof(c)
   fall(c,turn,dt*(1-fraction))
  }
  return
 }
 if(course!==circuits.sugar)return driveRoad(c,turn,dt,brake,boost,speedFactor,time)
 const s=meter(c.s)
 if(!c.air&&overSea(c.s))takeoff(c)
 if(c.air){
  nitro(c,boost,dt,speedFactor>1)
  return soar(c,dt)
 }
 const {x,travel}=c
 driveRoad(c,turn,dt,brake,boost,speedFactor,time)
 if(s<lip&&overSea(c.s)){
  // Divide the crossing step at the lip so only the time past it is
  // airborne. In particular, count the sideways motion just once.
  const end=meter(c.s),fraction=(lip-s)/(end-s)
  c.s-=end-lip;c.x=mix(x,c.x,fraction);c.travel=mix(travel,c.travel,fraction)
  takeoff(c)
  soar(c,dt*(1-fraction))
 }
}
function driveRoad(c,turn,dt,brake,boost,speedFactor,time){
 if(c.s>finish+230)return
 // A stop sign scales the whole speed range like the ultimate does, but downwards.
 const scale=speedFactor*c.rate
 const t=road(c.s),previous=c.s,v=c.v
 const rough=layout?roadRumble(meter(c.s),Math.abs(c.x)):clamp((Math.abs(c.x)-5.87)/.68,0,1)
 c.rumble=rough
 c.bump=Math.max(0,c.bump-3.5*dt)
 if(c.spin)return whirl(c,t,dt,speedFactor)

 const grip=response(c,time)
 steering(c,turn,dt,grip)
 powerslide(c,turn,brake,dt)
 nitro(c,boost,dt,speedFactor>1)
 const startCourse=c.course,corner=cornering(c,t.angle,dt,grip)
 // The throttle is always open unless the driver brakes. A strong launch
 // tails off toward top speed. Corners cost little, and a long slide more.
 // The ultimate scales the whole speed range, including ordinary boost.
 const base=v/scale
 const engine=brake?-(18-10*c.slide)*braking(c,time):c.boost?4+15*(1-(base/65)**1.6):15*(1-(base/62)**1.6)
 const slope=t.loop?-sin(t.loop)*t.cos:t.grade
 const acceleration=engine*scale-5.9*slope-rough*5-9*Math.abs(sin(c.slip))
 // The extra speed bleeds away over half a second once ordinary boost ends.
 const limit=c.boost?boosted:Math.max(topSpeed,base-6*dt)
 // The autopilot adds the two bonuses up to 15%.
 const most=c.boost&&onAutopilot(c)?(boosted+topSpeed*(speedFactor-1))*c.rate:limit*scale
 c.v=clamp(v+acceleration*dt,0,most)
 spring(c,clamp(-.0019*corner,-.1,.1),clamp(acceleration*.0026,-.05,.036),dt)

 // Project the actual distance onto the circuit. An inside line is
 // shorter, and motion across the road no longer counts as forward travel.
 const distance=(v+c.v)*.5*dt,delta=(startCourse+c.course)*.5-t.angle
 const ds=distance*cos(delta)/(1-t.k*c.x)
 c.travel+=distance
 c.s+=ds
 c.x+=distance*sin(delta-.5*t.k*ds)+c.shove*dt
 c.shove=Math.abs(c.shove)<.2?0:c.shove*Math.exp(-6*dt)
 barrier(c,road(c.s),turn,dt)
 // The chase camera swings round behind the car a beat late. In a slide it
 // looks mostly along the direction of travel, which shows the car side on.
 c.view+=turned(c.course+.45*turned(c.heading-c.course)-c.view)*(1-Math.exp(-6.5*dt))
 checkFinish(c,previous)
}
// Save the fraction of this move at which the car crossed the finish.
// progress() converts it to race time after all cars have moved.
function checkFinish(c,previous){
 if(c.s<finish||c.finishTime!==null)return
 c.finishTime=(finish-previous)/(c.s-previous||1)
 // An item that it has not used is free again.
 c.item=null
 c.light=null
}
// Cars glance off the rail and keep going. It never steers them: a nose
// left pointing into the barrier grinds along it, and past a shallow angle
// the car sticks there until the driver turns away.
function barrier(c,next,turn,dt){
 const branch=layout?.fork(meter(c.s)),out=Math.sign(c.x)||1
 if(branch?.inner&&course===circuits.neon)c.diagonal=diagonal(c,meter(c.s))
 const side=branch?.inner&&Math.abs(c.x)<branch.center?-out:out
 const edge=clearance(c,side,next)
 // Both rails on a branch bend with it. Resolve glancing blows along
 // that rail, including a centred approach to the tip of the divider.
 let angleAt=next.angle
 if(branch){
  const s=meter(c.s),rail=d=>side===out?layout.verge(d):layout.fork(d)?.inner||0
  angleAt+=Math.atan(out*(rail(s+1)-rail(s-1))/2)
 }
 const angle=turned(c.course-angleAt),nose=side*sin(c.heading-angleAt)
 const into=c.v*side*sin(angle)
 if(side*c.x>=edge&&(into>0||nose>0)){
  // Lose the speed into the rail and carry on along it.
  c.course-=Math.abs(angle)>pi/2?angle-Math.sign(angle)*pi:angle
  c.v*=Math.abs(cos(angle))
  if(!c.blocked&&into>1){
   c.v*=1-.5*into/(into+c.v)
   c.bump=clamp(into*.07,.15,1)
   if(into>4)c.shove=-side*.16*into
   c.sway+=side*Math.min(1.2,into*.08)
  }
  const drag=(3+40*Math.max(0,nose))*(turn*side<0?.4:1)
  c.v=Math.max(0,c.v-drag*dt)
  if(c.yaw*side>0)c.yaw=0
  c.blocked=side
 }else if(nose<=0||c.blocked!==side||edge-side*c.x>1.1){
  // Until then, a nose still pointing into the rail is part of the same hit.
  c.blocked=0
 }
 c.x=side*Math.min(side*c.x,edge)
}
// How far from the centreline a car can be before a corner meets the rail on
// one side of the road.
function clearance(c,side=1,t=road(c.s)){
 const u=side*cos(c.heading-t.angle),v=side*sin(c.heading-t.angle)
 let most=0
 for(const piece of c.hitbox.pieces)for(const p of piece)most=Math.max(most,p[0]*u+p[1]*v)
 if(layout){
  const s=meter(c.s),branch=layout.fork(s)
  if(branch?.inner&&side*(Math.sign(c.x)||1)<0)return -branch.inner-most
  return layout.verge(s)-most
 }
 return wall-most
}
// Move a car across the road as far as the rail allows. Returns the rest.
function shift(c,dx){
 const x=c.x+dx
 c.x=clamp(x,-clearance(c,-1),clearance(c,1))
 return x-c.x
}
// Part two cars along the contact. The one behind drops back, so nobody is
// thrown forward, and they share the move across the road.
function part(a,b,{x,z,depth}){
 const t=road(a.s),along=depth*(x*t.sin+z*t.cos),across=depth*(x*t.cos-z*t.sin)
 if(along>0)a.s-=along
 else b.s+=along
 // Neither car may be pushed through the barrier on its own side.
 shift(a,-shift(b,across/2-shift(a,-across/2)))
}
// A car with oil on its tyres goes left when its driver steers right. TIME is the
// start of the step.
const steered=(c,turn,time)=>c.slick-time>1e-9?-turn:turn
// Rivals run into the shield rather than the turtle inside it. This adds the circle
// to its hitbox, for other cars only: the turtle itself can still get as close to the
// rail as ever. The circle grows as the shield goes up, so a car that was already
// alongside is eased out of the way. SIZE is how far it has grown.
const circle=Array.from({length:32},(_,i)=>{
 const a=i*pi/16,b=a+pi/32,far=1/cos(pi/32)
 return [far*cos(a),far*sin(a),cos(b),sin(b)]
})
function guarded(c,size=c.shell){
 const R=mix(1.2,shieldRadius,size),{pieces,reach}=c.hitbox
 return {...c,hitbox:{pieces:[...pieces,circle.map(([x,z,u,v])=>[R*x,R*z,u,v])],reach:Math.max(reach,1.01*R)}}
}
// Exchange momentum along the contact normal, a compass direction from A to
// B. This also handles side swipes and cars on different laps.
function collide(a,b,normal,impact){
 const da=normal-a.course,db=normal-b.course
 const closing=Math.max(0,a.v*cos(da)-b.v*cos(db))
 if(!closing)return
 const impulse=closing*(impact?.56:.5)
 function push(c,angle,dv){
  const forward=c.v+dv*cos(angle),across=dv*sin(angle)
  c.course+=Math.atan2(across,forward)
  c.v=Math.min(Math.max(topSpeed,c.v),Math.hypot(forward,across))
 }
 push(a,da,-impulse)
 push(b,db,impulse)
 if(impact)a.bump=b.bump=clamp(closing*.13,.1,1)
}
// A tusked truck that rams sends the other car into a spin, but only from behind: right before
// they touch, all of it has to be behind that car, going the same way. Tails are round at the
// corners, so half a metre of its nose does not matter. One hit counts once, however long they
// stay together. A shield keeps the tusks off.
function trails(c,q){
 const u=sin(q.course),v=cos(q.course),along=p=>p[0]*u+p[1]*v
 return cos(c.heading-q.course)>Math.SQRT1_2&&Math.max(...footprint(c,q.s).flat().map(along))<Math.min(...footprint(q).flat().map(along))+.5
}
function gore(r,key,a,b,[was,is]){
 const held='ram'+key
 for(const [c,q,from,to] of [[a,b,was,is],[b,a,is,was]]){
  if(!ramming(r,c)||shielded(r,q))continue
  if(!r.contacts[held]&&!q.spin){
   if(c.spin||!trails(from,to))continue
   c.ramHitAt=r.time
   topple(r,q,c)
  }
  r.contacts[held]=.35
 }
}
// Resolve one pair. BEFORE holds copies of both from before this step.
function touch(r,key,a,b,before){
 if(!solid(a)||!solid(b))return
 // A shield stops the fire, but the other car still bumps into it.
 if(onFire(r,a)&&burnOnContact(r,a,b))return
 if(onFire(r,b)&&burnOnContact(r,b,a))return
 const [A,B]=[a,b].map(c=>shielded(r,c)?guarded(c):c)
 const hit=contact(A,B,0,[A===a?before[0]:guarded(before[0]),B===b?before[1]:guarded(before[1])])
 if(!hit)return
 part(a,b,hit)
 // Whoever is braking for a light cannot help it if somebody runs into the back of the car.
 const front=gap(a,b)>0?a:b
 if(facing(front))front.stood=true
 if(!r.contacts[key]){
  if(A!==a)a.shieldHitAt=r.time
  if(B!==b)b.shieldHitAt=r.time
 }
 collide(a,b,Math.atan2(hit.x,hit.z),!r.contacts[key])
 r.contacts[key]=.35
 gore(r,key,a,b,before)
}
function step(r,turn,dt,brake=false,boost=false){
 if(r.done)return
 const prev=r.time,{player:p,cars}=r
 drain(r,dt)
 r.time+=dt
 if(r.time<=0){p.boostHeld=boost;return}
 if(prev<=0)dt=r.time
 change(r)
 // The rivals all make up their minds about the same moment before any of them acts, so
 // nobody profits from a place in the list. Then their taps go through the same rules as
 // the player's.
 const minds=cars.filter(c=>c!==p&&c.mind).map(c=>[c,decide(r,c)])
 for(const [c,m] of minds)if(m?.tap)tapped(r,c,m.tap);else if(m?.call)summon(r,c)
 const previous=p.s,pairs=[],before=cars.map(c=>({...c}))
 cars.forEach((a,i)=>cars.slice(i+1).forEach((b,j)=>pairs.push([i*cars.length+i+1+j,a,b,[before[i],before[i+1+j]]])))
 // Oil takes the boost away for exactly as long as it swaps the steering.
 for(const c of cars)c.oiled=!onAutopilot(c)&&steered(c,1,prev)<0
 // The autopilot takes every control away from its driver. A car with neither a mind nor
 // a player just keeps the controls that it has been given.
 const inputs=cars.map(c=>{
  if(c.respawnAt)return null
  // In a spin nobody has any, not even the autopilot.
  if(c.spin)return {turn:0,brake:false,boost:false}
  if(onAutopilot(c))return autopilot(r,c,dt)
  const input=c===p?{turn,brake,boost}:c.mind?c.mind.input:{turn:0,...c.input}
  return {...input,turn:steered(c,input.turn,prev)}
 })
 cars.forEach((c,i)=>{
  const input=inputs[i]
  // Motor audio follows the applied brake, even when autopilot has the controls.
  if(c===p)r.playerBraking=!!input?.brake
  if(input)return drive(c,input.turn,dt,input.brake,input.boost,c.ultimateEnd?ultimateSpeed:1,prev)
  // A wreck's tank refills, but only a new press can start boost again. The
  // camera swings round to face the way the car will.
  nitro(c,false,dt)
  c.boostHeld=c===p&&boost
  c.view+=turned(road(c.s).angle-c.view)*(1-Math.exp(-3*dt))
 })
 if(r.circuit==='sugar')for(const c of cars){
  if(c.air&&!c.respawnAt&&road(c.s).h+c.lift<=sea){
   wreck(r,c,c)
   c.blastSpeed=0
  }
 }
 if(r.waves.length)scatter(r)
 for(const key in r.contacts)r.contacts[key]=Math.max(0,r.contacts[key]-dt)
 for(const c of cars)c.shell=shielded(r,c)&&solid(c)?Math.min(1,c.shell+dt/raising):0
 harden(r)
 // Parting one pair can push a car into the next, so go round more than once.
 for(let i=0;i<3;i++){
  for(const [key,a,b,was] of pairs)touch(r,key,a,b,was)
  for(const b of r.signs)cars.forEach((c,j)=>crash(r,c,b,before[j]))
  for(const b of r.cones)cars.forEach((c,j)=>ram(r,c,b,before[j],inputs[j]?.turn||0,i?0:dt))
 }
 for(const c of cars)c.propped=propping(r,c)
 fly(r,dt)
 chase(r,dt)
 roll(r,dt)
 caughtMoving(r,inputs)
 for(const c of cars)if(c.respawnAt&&c.respawnAt-r.time<1e-9)respawn(r,c)
 leak(r)
 soak(r,dt)
 const passing=cars.filter(c=>!solid(c))
 for(const c of cars){
  if(c.ultimateEnd&&c.ultimateEnd-r.time<1e-9){expire(r,c,c.ultimateEnd,boost);c.ghost=false}
  if(c.blinkEnd&&c.blinkEnd-r.time<1e-9)c.blinkEnd=0
  c.blaze=c.respawnAt?0:clamp(c.blaze+(onFire(r,c)?dt/kindling:-dt/smouldering),0,1)
 }
 solidify(r,passing.filter(solid))
 wield(r,boost)
 collect(r)
 r.signs=r.signs.filter(b=>r.time-b.end<sinking-1e-9)
 r.cones=r.cones.filter(b=>r.time-b.end<sinking-1e-9)
 for(const c of cars)obey(r,c)
 for(const c of cars)c.veil=c.ghost?clamp(Math.min((r.time-c.ultimateStart)/fading,(c.ultimateEnd-r.time)/returning),0,1):0
 // The colours drain away and come back just as gently as the flowers.
 for(const c of cars)c.pallor=clamp(c.pallor+(inDrain(r,c)?dt/blooming:-dt/wilting),0,1)
 for(const c of cars)c.petals=clamp(c.petals+(inBloom(r,c)?dt/blooming:-dt/wilting),0,1)
 progress(r,previous,dt)
}
function progress(r,previous,dt){
 const {player:p,cars}=r
 for(const a of cars)if(a.finishTime!==null&&!a.recorded){a.finishTime=r.time-dt+dt*a.finishTime;a.recorded=true}
 // The clock and each split use interpolated stripe crossings, independent
 // of frame rate. The launch from the grid feeds into the first timed lap.
 const stripe=r.splits.length*lapLength
 if(p.s>=stripe&&r.splits.length<=laps){
  r.splits.push(r.time-dt+dt*clamp((stripe-previous)/(p.s-previous||1),0,1))
 }
 r.clock=r.splits.length?(p.finishTime??r.time)-r.splits[0]:0
 r.shake=p.bump*.95+p.rumble*.22
 r.place=rank(r,p)
 if(p.recorded){r.won=r.place===1;r.done=true;r.time=p.finishTime;r.sword=r.chaser=r.light=null;for(const c of cars){c.ghost=false;c.blinkEnd=0;c.item=c.light=null}}
}

return {sugar,neon,wheelDuration,wheelGlow,hornRadius,intelligence,soundBelow,isSound,luck,brief,mind,judge,ponder,rank,odds,line,cornerAhead,road,routeFor:name=>s=>road(s,circuits[name]),clamp,lapLength,loopStart,loopEnd,smoking,gap,finish,newRace,step,activateUltimate,tapAgain,summon,canSummon,presence,flash,beacon,chaserWarning,cartWarning,cartSpeed,spinning,emerging,tumbling,solidity,rolls,chaserSpeed,signRadius,slowdown,standing,rising,sinking,standsUp,rooted,erected,heldUp,droppedAt,firm,contact,dwell,dimming,shining,mustStop,onFire,fireHeat,fireWarning,shielded,shieldRadius,shieldHeight,circleOwner,inCircle,ringRadius,inBloom,inDrain,onAutopilot,steered,lie,spread,wetness,onOil,aim,pierced,floating,bubbleSize,bubbleRows,bubbleLanes,refilling,landing,pull,plunge,vanishing,reward,ultimateDuration,cooldown,cooldownLeft,blinkTime,topSpeed,boosted,burn,refill,swell,settle,raising,wilting,fading,returning,laps,teleportDistance,sidestep,clearOf,missileNose}
})();
