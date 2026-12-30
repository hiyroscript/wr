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
  drive(r,2)
  const {model,...motion}=r.player
  return motion
 })
 for(const run of runs)assert.deepEqual(run,runs[0])
 assert.equal(runs[0].blocked,0)
 assert.ok(runs[0].x<5.9&&runs[0].v>0)
})

test('a tap makes a fine correction, a hold changes lanes and release settles',()=>{
 function steer(seconds,turn,hz=120){
  const r=solo(0,0,50)
  const p=drive(r,seconds,turn,hz)
  assert.ok(p.heading*turn>0)
  const before=p.x
  drive(r,1.5,0,hz)
  assert.ok(Math.abs(p.x)>Math.abs(before))
  assert.ok(Math.abs(p.course)<.01&&Math.abs(p.yaw)<.02)
  return p.x
 }
 const tap=steer(.1,1),hold=steer(.65,1)
 assert.ok(tap>.1&&tap<1)
 assert.ok(hold>2.5&&hold<4)
 assert.ok(Math.abs(hold+steer(.65,-1))<.001)
 assert.ok(Math.abs(hold-steer(.65,1,240))<.05)
})

test('automatic braking slows the car before the tightest bend',()=>{
 const r=solo(570,0,50)
 const entry=drive(r,1).v
 const p=drive(r,1,1)
 assert.ok(p.v<entry&&p.pitch<0&&p.s<690)
 drive(r,3,1)
 assert.ok(p.v>35&&p.v<42&&p.roll<0)
 assert.equal(p.rumble,0)
})

test('equal-mass bumper contact transfers speed across the lap seam',()=>{
 const r=solo(-2,0,40)
 const other=solo(lapLength+2.3,0,20).player
 r.cars.push(other)
 step(r,0,1/120)
 assert.ok(r.player.v<30&&other.v>30)
 assert.ok(Math.abs(r.player.v+other.v-60)<.2)
})

test('a sideswipe transfers lateral momentum and both cars straighten',()=>{
 const r=solo(0,-1.1,40)
 const left=r.player,right=solo(0,1.1,40).player
 left.heading=left.course=.1
 right.heading=right.course=-.1
 r.cars.push(right)
 step(r,0,1/120)
 assert.ok(left.course<0&&right.course>0)
 assert.ok(Math.abs(left.v-right.v)<1e-6)
 drive(r,2)
 for(const car of r.cars){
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
