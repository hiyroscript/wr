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
 Object.assign(r.player,{s,x,v,heading:road(s).angle,course:road(s).angle})
 return r
}
function drive(r,seconds,turn=0,hz=120){
 for(let i=0;i<Math.round(seconds*hz);i++)step(r,turn,1/hz)
 return r.player
}

test('the grid waits for GO and all four cars accelerate from rest',()=>{
 const r=newRace()
 drive(r,2.9)
 assert.ok(r.cars.every(c=>c.v===0))
 drive(r,.2)
 assert.ok(r.cars.every(c=>c.v>0&&c.v<1))
 drive(r,1)
 assert.ok(r.cars.every(c=>c.v>8&&c.v<10))
})

test('the draw changes only appearance, including during wall contact',()=>{
 assert.ok(garage.length>=6)
 const runs=garage.map((_,i)=>{
  const r=solo(0,0,45)
  seat(r.player,i)
  assert.equal(r.player.model,i)
  drive(r,2.5,1)
  assert.equal(r.player.blocked,1)
  const stopped=r.player.s
  drive(r,2)
  assert.equal(r.player.s,stopped)
  assert.equal(r.player.blocked,1)
  drive(r,2,-1)
  const {model,...motion}=r.player
  return motion
 })
 for(const run of runs)assert.deepEqual(run,runs[0])
 assert.equal(runs[0].blocked,0)
 assert.ok(runs[0].x<5.9&&runs[0].v>0)
})

test('release centers the wheels and preserves the chosen direction',()=>{
 function steer(seconds,turn,hz=120){
  const r=solo(0,0,50)
  const p=drive(r,seconds,turn,hz)
  const before=p.x
  drive(r,1-seconds,0,hz)
  assert.ok(Math.abs(p.x)>Math.abs(before))
  assert.ok(Math.abs(p.steer)<1e-6&&Math.abs(p.yaw)<.001)
  assert.ok(p.course*turn>.01)
  return p.x
 }
 const tap=steer(.1,1),hold=steer(.25,1)
 assert.ok(tap>.1&&tap<1)
 assert.ok(hold>2&&hold<4)
 assert.ok(Math.abs(hold+steer(.25,-1))<.001)
 assert.ok(Math.abs(hold-steer(.25,1,240))<.05)
})

test('the car responds promptly to a press, reversal and release',()=>{
 for(const speed of [15,30,50,topSpeed]){
  const r=solo(0,-2,speed)
  const p=drive(r,.1,1)
  assert.ok(p.yaw>.17,'start turning within 100 ms')
  drive(r,.3,1)
  assert.ok(p.yaw>.4,'reach a sustained turn')
  drive(r,.1,-1)
  assert.ok(p.yaw<0,'reverse rotation within 100 ms')
  drive(r,.2,-1)
  const heading=p.heading
  drive(r,.2)
  assert.ok(Math.abs(p.yaw)<.02,'settle within 200 ms')
  assert.ok(Math.abs(p.heading-heading)<2*Math.PI/180,'coast less than two degrees')
  assert.equal(p.blocked,0)
 }
})

test('a bend cannot turn or brake the player, even near the edge',()=>{
 const r=solo(570,0,50),p=r.player
 const heading=p.heading
 for(let i=0;i<270;i++){
  const speed=p.v
  step(r,0,1/120)
  assert.ok(p.v>speed)
  assert.equal(p.steer,0)
  assert.equal(p.heading,heading)
  assert.equal(p.course,heading)
 }
 assert.ok(p.x< -3)
 drive(r,2)
 assert.equal(p.blocked,-1)
 assert.equal(p.heading,heading)
 assert.equal(p.v,0)
})

test('hands off from the grid cannot carry the player around the first bend',()=>{
 const r=newRace()
 r.rivals.forEach((c,i)=>c.phase=i*2)
 const p=drive(r,16)
 assert.ok(p.s>172&&p.s<340)
 assert.equal(p.blocked,-1)
 assert.equal(p.v,0)
 const stopped=p.s
 drive(r,5)
 assert.equal(p.s,stopped)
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
