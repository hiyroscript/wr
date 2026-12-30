// Run with node --test. Keep the game playable from a single HTML file.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
// Read model metadata without building the meshes.
const garage=Array.from(html.matchAll(/return \{name:'([^']+)',.*half:(\[[\d.,]+\])(?:,ultimate:'(\w+)')?/g),
 m=>({name:m[1],half:JSON.parse(m[2]),ultimate:m[3]}))
const halo=garage.findIndex(c=>c.name==='black hoop-wing car')
const coupe=garage.findIndex(c=>c.name==='red coupe')
const {newRace,road,step,seat,activateUltimate,onFire,cooldownLeft,topSpeed,boosted,burn,refill,laps,lapLength,finish}=Function('garage',
 'const modules={}\n'+physics+draw+'\nreturn {...modules.race,seat}')(garage)

function solo(s=0,x=0,v=0){
 const r=newRace()
 r.time=0
 r.rivals.length=0
 r.cars.length=1
 const angle=road(s).angle
 Object.assign(r.player,{s,x,v,heading:angle,course:angle,view:angle})
 return r
}
function drive(r,seconds,turn=0,hz=120,brake=false,boost=false){
 for(let i=0;i<Math.round(seconds*hz);i++)step(r,turn,1/hz,brake,boost)
 return r.player
}

test('the grid waits for GO and all four cars accelerate from rest',()=>{
 const r=newRace()
 drive(r,2.9)
 assert.ok(r.cars.every(c=>c.v===0))
 drive(r,.2)
 assert.ok(r.cars.every(c=>c.v>0&&c.v<2))
 drive(r,1)
 assert.ok(r.cars.every(c=>c.v>13&&c.v<17))
})

test('all models handle alike, including during wall contact',()=>{
 assert.ok(garage.length>=6)
 const runs=garage.map((_,i)=>{
  const r=solo(0,0,45)
  seat(r.player,i)
  assert.equal(r.player.model,i)
  // Hold the car into the rail until it sticks, then turn away.
  drive(r,5,1)
  assert.equal(r.player.blocked,1)
  assert.ok(r.player.v<.5)
  drive(r,1.2,-1)
  const {model,ultimate,...motion}=r.player
  return motion
 })
 for(const run of runs)assert.deepEqual(run,runs[0])
 assert.equal(runs[0].blocked,0)
 assert.ok(runs[0].x<5.9&&runs[0].v>5)
})

test('release centers the wheels and preserves the chosen direction',()=>{
 function steer(seconds,turn,hz=120){
  const r=solo(0,0,50)
  const p=drive(r,seconds,turn,hz)
  const before=p.x
  drive(r,1-seconds,0,hz)
  assert.ok(Math.abs(p.x)>Math.abs(before))
  assert.ok(Math.abs(p.steer)<1e-6&&Math.abs(p.yaw)<.001&&Math.abs(p.slip)<.03)
  assert.ok(p.course*turn>.01)
  return p.x
 }
 const tap=steer(.1,1),hold=steer(.25,1)
 assert.ok(tap>.1&&tap<1)
 assert.ok(hold>3&&hold<6)
 assert.ok(Math.abs(hold+steer(.25,-1))<.001)
 assert.ok(Math.abs(hold-steer(.25,1,240))<.05)
})

test('the nose swings at once and the path follows it round',()=>{
 for(const speed of [15,30,50,topSpeed]){
  const r=solo(0,-4,speed)
  const p=drive(r,.1,1)
  assert.ok(p.yaw>.17,'start turning within 100 ms')
  drive(r,.2,1)
  assert.ok(p.yaw>.58,'swing the nose quickly')
  assert.ok(p.slip>.05&&p.slip<.2,'slide a little in every corner')
  assert.ok(p.roll<-.01,'lean out of the corner')
  drive(r,.15,-1)
  assert.ok(p.yaw<0,'reverse rotation within 150 ms')
  drive(r,.15,-1)
  drive(r,.1)
  const heading=p.heading
  drive(r,.3)
  assert.ok(Math.abs(p.yaw)<.01,'settle after release')
  assert.ok(Math.abs(p.heading-heading)<2*Math.PI/180,'coast less than two degrees')
  assert.equal(p.blocked,0)
 }
})

test('holding a turn costs little speed',()=>{
 const r=solo(0,-6,50)
 assert.ok(drive(r,.8,1).v>49)
})

test('braking slows the car, and only while it is held',()=>{
 const r=solo(0,0,50)
 const p=drive(r,1,0,120,true)
 assert.ok(p.v>28&&p.v<36)
 assert.equal(p.slide,0)
 assert.equal(p.heading,road(0).angle)
 drive(r,1)
 assert.ok(p.v>38)
 drive(r,4,0,120,true)
 assert.equal(p.v,0)
})

test('braking in a turn starts a powerslide that grows with the press',()=>{
 function slide(press){
  const r=solo(0,-6,45),p=drive(r,.15,1)
  drive(r,press,1,120,true)
  let slip=0
  for(let i=0;i<60;i++)slip=Math.max(slip,drive(r,1/120,1).slip)
  assert.equal(p.blocked,0)
  return {r,p,slip}
 }
 const grip=slide(0),tap=slide(.12),hold=slide(.4)
 assert.ok(tap.slip>grip.slip+.02&&hold.slip>tap.slip+.05)
 assert.ok(hold.slip<.65,'never spin round')
 assert.ok(hold.p.v>32,'carry the speed through')
 drive(hold.r,.4)
 assert.equal(hold.p.slide,0,'grip returns on release')
})

// Hold the car on the first straight, however long the test takes.
function cruise(r,seconds,boost){
 for(let i=0;i<Math.round(seconds*120);i++){
  if(r.player.s>120)r.player.s=0
  step(r,0,1/120,false,boost)
 }
 return r.player
}

test('boost adds five percent while held and fades on release',()=>{
 const r=solo(0,0,topSpeed)
 cruise(r,1,false)
 assert.equal(r.player.v,topSpeed)
 const p=cruise(r,1,true)
 assert.equal(boosted,topSpeed*1.05)
 assert.equal(p.v,boosted)
 assert.ok(p.boost&&Math.abs(p.fuel-(1-1/burn))<1e-6)
 cruise(r,.2,false)
 assert.ok(!p.boost&&p.v<boosted&&p.v>topSpeed,'ease off rather than snap back')
 cruise(r,.6,false)
 assert.equal(p.v,topSpeed)
})

test('a press during the countdown cannot start boost automatically at GO',()=>{
 const r=newRace()
 const p=drive(r,4,0,120,false,true)
 assert.ok(p.v>0&&!p.boost&&p.fuel===1)
 drive(r,.1)
 drive(r,.1,0,120,false,true)
 assert.ok(p.boost&&p.fuel<1)
})

test('boost needs a fresh press after a refill even if held the entire time',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,burn+refill+2,true)
 assert.ok(!p.boost&&!p.spent&&p.fuel===1)
 assert.equal(p.v,topSpeed)
 cruise(r,.1,false)
 cruise(r,.1,true)
 assert.ok(p.boost&&p.fuel<1)
})

test('a part used tank refills on release and is ready at once',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,1.5,true),left=p.fuel
 cruise(r,1,false)
 assert.ok(Math.abs(p.fuel-left-1/refill)<1e-6&&!p.spent)
 cruise(r,.1,true)
 assert.ok(p.boost)
})

test('emptying the tank locks the boost until it is full',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,burn+.1,true)
 assert.ok(p.spent&&!p.boost)
 // Holding or tapping the button changes nothing during the cooldown.
 cruise(r,refill*.5,true)
 cruise(r,.1,false)
 cruise(r,.1,true)
 assert.ok(p.spent&&!p.boost&&p.fuel>.5&&p.fuel<.65)
 assert.equal(p.v,topSpeed)
 cruise(r,refill*.5,false)
 assert.ok(!p.spent&&p.fuel===1)
 cruise(r,.1,true)
 assert.ok(p.boost)
})

test('rivals never boost',()=>{
 const r=newRace()
 drive(r,10,0,120,false,true)
 assert.ok(r.rivals.every(c=>!c.boost&&c.fuel===1&&c.v<=topSpeed))
})

test('only the hoop-wing car and red coupe charge an ultimate, 60 seconds after GO',()=>{
 assert.ok(halo>=0&&coupe>=0)
 const r=newRace(),p=r.player
 seat(p,halo)
 assert.ok(!activateUltimate(r))
 drive(r,3)
 assert.equal(cooldownLeft(r),60)
 cruise(r,60-1/120,false)
 assert.ok(!activateUltimate(r))
 cruise(r,1/120,false)
 for(let i=0;i<garage.length;i++){
  if(i===halo||i===coupe)continue
  seat(p,i)
  assert.ok(!activateUltimate(r))
 }
 seat(p,halo)
 const {s,v}=p
 assert.equal(activateUltimate(r),'boost')
 assert.equal(p.s,s)
 assert.equal(p.v,v*1.1)
})

test('one tap ignites the coupe for the full speed bonus, with no second action',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,coupe)
 r.time=60-1/120
 assert.ok(!onFire(r)&&!activateUltimate(r))
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(onFire(r)&&!r.canTeleport)
 assert.equal(p.v,topSpeed*1.1)
 const before=p.s
 assert.ok(!activateUltimate(r))
 assert.equal(p.s,before)
 cruise(r,1,true)
 assert.equal(p.v,boosted*1.1)
 cruise(r,14-1/120,false)
 assert.ok(onFire(r)&&!activateUltimate(r))
 cruise(r,1/120,false)
 assert.ok(!onFire(r)&&!activateUltimate(r))
 assert.ok(Math.abs(p.v-topSpeed)<1e-9)
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
 cruise(r,60,false)
 assert.ok(activateUltimate(r)&&onFire(r))
})

function traffic(speed=40){
 const r=newRace()
 r.time=60
 r.cars.forEach((c,i)=>{
  seat(c,coupe+i)
  Object.assign(c,{s:20+25*i,x:0,v:speed,command:0,think:10})
 })
 return r
}

test('ignition catches every touching rival, including lapped traffic, without hitting a near miss',()=>{
 const r=traffic(),[front,side,miss]=r.rivals
 front.s=r.player.s+lapLength+4.4
 Object.assign(side,{s:r.player.s,x:-2.32})
 Object.assign(miss,{s:r.player.s,x:2.33})
 activateUltimate(r)
 assert.equal(front.respawnAt,62)
 assert.equal(side.respawnAt,62)
 assert.ok(!miss.respawnAt&&!r.player.respawnAt)
 drive(r,.1)
 assert.ok(r.player.v>44)
 assert.equal(r.player.bump,0)
 assert.ok(!miss.respawnAt)
})

test('a rear impact during fire takes the attacker out of play for exactly two seconds',()=>{
 const r=traffic(10),c=r.rivals[0]
 Object.assign(c,{s:r.player.s-4.5,v:55})
 const {model,phase}=c
 activateUltimate(r)
 assert.ok(!c.respawnAt)
 step(r,0,1/120)
 const {s,x}=c
 assert.equal(c.respawnAt,r.time+2)
 assert.ok(r.player.v<12&&r.player.bump===0)
 // Another rival goes straight through the empty space.
 const next=r.rivals[1]
 Object.assign(next,{s:s-5,x,v:10})
 drive(r,.5)
 assert.ok(next.s>s&&next.bump===0)
 drive(r,1.5-1/120)
 assert.ok(c.respawnAt&&c.s===s&&c.x===x&&c.v===0)
 step(r,0,1/120)
 assert.ok(!c.respawnAt&&c.s===s&&c.x===x)
 assert.equal(c.model,model)
 assert.equal(c.phase,phase)
 drive(r,.1)
 assert.ok(c.v>0&&c.s>s)
})

test('respawning rivals get clear lanes even when the burning coupe stays put',()=>{
 const r=traffic(0)
 for(const c of r.rivals)c.s=r.player.s
 activateUltimate(r)
 drive(r,2,0,120,true)
 for(const c of r.rivals){
  assert.ok(!c.respawnAt&&Math.abs(c.x)<=7.06+1e-9)
  for(const q of r.cars)if(q!==c)assert.ok(Math.abs(c.x-q.x)>2.32)
 }
})

test('a late hit still respawns after fire expires and normal collisions return',()=>{
 const r=traffic(),[c,other]=r.rivals
 activateUltimate(r)
 r.time=74.9
 c.s=r.player.s+4.41
 step(r,0,1/120)
 assert.ok(c.respawnAt)
 drive(r,.2)
 assert.ok(!onFire(r)&&c.respawnAt)
 Object.assign(other,{s:r.player.s+4.41,v:10})
 step(r,0,1/120)
 assert.ok(!other.respawnAt&&other.v>20&&r.player.bump>0)
 drive(r,1.8)
 assert.ok(!c.respawnAt&&c.v>0)
})

test('one optional teleport keeps the full 15-second bonus, then charging takes 60 seconds',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,halo)
 r.time=60
 assert.equal(activateUltimate(r),'boost')
 cruise(r,5,false)
 assert.equal(p.v,topSpeed*1.1)
 const before=p.s
 assert.equal(activateUltimate(r),'teleport')
 assert.ok(!activateUltimate(r))
 assert.equal(p.s,before+30)
 cruise(r,10-1/120,false)
 assert.equal(p.v,topSpeed*1.1)
 cruise(r,1/120,false)
 assert.ok(Math.abs(p.v-topSpeed)<1e-9)
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
 cruise(r,60-1/120,false)
 assert.ok(!activateUltimate(r))
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
})

test('the speed bonus stacks with ordinary boost and an unused teleport expires',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,halo)
 r.time=64
 assert.equal(activateUltimate(r),'boost')
 cruise(r,12,false)
 assert.equal(p.fuel,1)
 assert.equal(p.v,topSpeed*1.1)
 cruise(r,2,true)
 assert.equal(p.v,boosted*1.1)
 assert.ok(p.boost&&p.fuel<1&&r.canTeleport)
 cruise(r,1,true)
 assert.ok(Math.abs(p.v-boosted)<1e-9)
 assert.ok(!r.canTeleport&&!activateUltimate(r))
})

test('teleport carries the same lane and momentum around a bend in zero time',()=>{
 const r=solo(700,3,50),p=r.player
 seat(p,halo)
 r.time=61
 p.heading+=.14;p.course+=.07;p.boost=true;p.fuel=.52
 assert.equal(activateUltimate(r),'boost')
 const before={...p}
 assert.equal(activateUltimate(r),'teleport')
 assert.equal(r.time,61)
 assert.equal(p.s,before.s+30)
 for(const key of ['x','v','travel','boost','fuel'])assert.equal(p[key],before[key])
 for(const key of ['heading','course','view']){
  assert.ok(Math.abs(p[key]-road(p.s).angle-(before[key]-road(before.s).angle))<1e-9)
 }
})

test('teleport passes traffic but lands clear of cars across the lap seam',()=>{
 const r=newRace(),p=r.player
 seat(p,halo)
 r.time=70
 p.s=lapLength-20
 r.splits=[2]
 const [passed,blocking,otherLane]=r.rivals
 Object.assign(passed,{s:p.s+8,x:p.x})
 Object.assign(blocking,{s:10,x:p.x})
 Object.assign(otherLane,{s:5,x:p.x+4})
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
 assert.equal(p.s,lapLength+5)
 assert.equal(passed.s,lapLength-12)
 assert.equal(blocking.s,10)
 assert.equal(r.place,1)
 assert.deepEqual(r.splits,[2,70])
})

test('a teleport across the finish counts immediately and only once',()=>{
 const r=solo(finish-10,0,45)
 seat(r.player,halo)
 r.time=200
 r.splits=[2,72,139]
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
 assert.ok(r.done&&r.won)
 assert.equal(r.player.finishTime,200)
 assert.equal(r.clock,198)
 assert.deepEqual(r.splits,[2,72,139,200])
 assert.ok(!activateUltimate(r))
})

test('a glancing hit slides along the rail and a square one stops the car',()=>{
 function hit(angle){
  const r=solo(0,5,50),p=r.player
  p.heading=p.course=angle
  drive(r,1)
  assert.equal(p.blocked,1)
  assert.equal(p.heading,angle,'the rail never steers')
  return p.v
 }
 const [scrape,glance,square]=[.1,.2,1.3].map(hit)
 assert.ok(scrape>42&&glance>33&&glance<scrape)
 assert.ok(square<2)
})

test('a car pinned nose first drives away when the player turns out',()=>{
 // A braked slide at low speed can leave the nose past square to the rail.
 for(const side of [-1,1])for(const angle of [.5,1.2,2.1]){
  const r=solo(20,side*7,0),p=r.player
  p.heading=p.course=side*angle
  drive(r,1,side)
  assert.ok(p.v<.5)
  assert.ok(Math.abs(p.heading)<angle+.02,'the rail holds the nose')
  while(r.time<4&&Math.abs(p.heading)>.1)drive(r,1/120,-side)
  drive(r,1)
  assert.equal(p.blocked,0)
  assert.ok(p.v>10&&p.s>20)
 }
})

test('no mix of steering, braking and boost breaks the car or turns it round',()=>{
 let seed=11
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 for(let run=0;run<12;run++){
  const r=newRace()
  drive(r,3)
  while(r.time<60&&!r.done){
   drive(r,.03+random()*.7,Math.floor(random()*3)-1,120,random()<.3,random()<.4)
   for(const c of r.cars){
    assert.ok(Object.values(c).every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.ok(c.v>=0&&c.v<=boosted&&Math.abs(c.x)<=7.1&&Math.abs(c.roll)<.25)
    assert.ok(c.fuel>=0&&c.fuel<=1)
    assert.ok(Math.cos(c.heading-road(c.s).angle)>-.6)
   }
  }
 }
})

test('a bend cannot turn or brake the player, even near the edge',()=>{
 const r=solo(570,0,50),p=r.player
 const heading=p.heading
 for(let i=0;i<270;i++){
  const speed=p.v
  step(r,0,1/120)
  assert.ok(p.v>=speed)
  assert.equal(p.steer,0)
  assert.equal(p.heading,heading)
  assert.equal(p.course,heading)
 }
 assert.ok(p.x< -3)
 drive(r,6)
 assert.equal(p.blocked,-1)
 assert.equal(p.heading,heading)
 assert.ok(p.v<.5)
})

test('hands off from the grid cannot carry the player around the first bend',()=>{
 const r=newRace()
 r.rivals.forEach((c,i)=>c.phase=i*2)
 const p=drive(r,16)
 assert.ok(p.s>172&&p.s<340)
 assert.equal(p.blocked,-1)
 const stopped=p.s
 drive(r,20)
 assert.ok(p.s-stopped<3&&p.s<340)
 assert.ok(r.rivals.every(c=>c.s>340))
})

test('the same steering input gives the same lock anywhere on track',()=>{
 for(const turn of [-1,0,1]){
  const samples=[solo(0,0,60),solo(0,6.25,60),solo(720,4,60),solo(440,-4,60)]
  const angles=samples.map(r=>drive(r,.15,turn).steer)
  for(const angle of angles)assert.equal(angle,angles[0])
 }
})

test('equal-mass bumper contact transfers speed across the lap seam',()=>{
 const r=solo(-2,0,40)
 const other=solo(lapLength+2.3,0,20).player
 other.phase=0
 r.cars.push(other)
 step(r,0,1/120)
 assert.ok(r.player.v<30&&other.v>30)
 assert.ok(Math.abs(r.player.v+other.v-60)<.2)
})

test('a sideswipe transfers lateral momentum without steering the wheels',()=>{
 const r=solo(0,-1.1,40)
 const left=r.player,right=solo(0,1.1,40).player
 left.heading=left.course=.1
 right.heading=right.course=-.1
 right.command=0
 right.think=3
 r.cars.push(right)
 step(r,0,1/120)
 assert.ok(left.course<0&&right.course>0)
 assert.ok(Math.abs(left.v-right.v)<1e-6)
 drive(r,2)
 assert.equal(left.heading,.1)
 assert.equal(right.heading,-.1)
 for(const car of r.cars){
  assert.equal(car.steer,0)
  assert.ok(Math.abs(car.course)<.01)
  assert.equal(car.blocked,0)
 }
})

test('a four-car race records three laps and finishes with steering alone',()=>{
 const r=newRace()
 r.rivals.forEach((c,i)=>c.phase=i*2)
 for(let i=0;i<300*120&&!r.done;i++){
  const p=r.player
  const drift=p.x+.5*p.v*Math.sin(p.course-road(p.s).angle)
  step(r,Math.abs(drift)>1?-Math.sign(drift):0,1/120)
  for(const c of r.cars){
   assert.ok(c.v>=0&&c.v<=topSpeed&&Math.abs(c.x)<7.1)
   assert.ok(Math.abs(c.heading-road(c.s).angle)<.5)
  }
 }
 assert.ok(r.done)
 assert.equal(r.splits.length,laps+1)
 assert.ok(r.splits.every((t,i)=>!i||t>r.splits[i-1]))
 assert.equal(r.clock,r.player.finishTime-r.splits[0])
})
