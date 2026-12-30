// Run with node --test. Keep the game playable from a single HTML file.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
// Only the sizes of the visual models are needed to exercise the draw.
const garage=Array.from(html.matchAll(/half:(\[[\d.,]+\])/g),m=>({half:JSON.parse(m[1])}))
const {newRace,road,step,seat,topSpeed,laps,lapLength}=Function('garage',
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
function drive(r,seconds,turn=0,hz=120,brake=false){
 for(let i=0;i<Math.round(seconds*hz);i++)step(r,turn,1/hz,brake)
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

test('the draw changes only appearance, including during wall contact',()=>{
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
  const {model,...motion}=r.player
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
 for(const side of [-1,1]){
  const r=solo(0,side*6,0),p=r.player
  p.heading=p.course=side*1.2
  drive(r,1,side)
  assert.equal(p.v,0)
  drive(r,1.6,-side)
  assert.equal(p.blocked,0)
  assert.ok(p.v>5&&p.s>0)
 }
})

test('no mix of steering and braking breaks the car or turns it round',()=>{
 let seed=11
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 for(let run=0;run<12;run++){
  const r=newRace()
  drive(r,3)
  while(r.time<60&&!r.done){
   drive(r,.03+random()*.7,Math.floor(random()*3)-1,120,random()<.3)
   for(const c of r.cars){
    assert.ok(Object.values(c).every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.ok(c.v>=0&&c.v<=topSpeed&&Math.abs(c.x)<=7.1&&Math.abs(c.roll)<.25)
    assert.ok(Math.cos(c.heading-road(c.s).angle)>-.2)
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
