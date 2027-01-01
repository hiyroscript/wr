const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,game}=require('./race.cjs')
const {newRace,seat,step,summon,wheelGlow}=game
const dt=1/120
function scene(circuit='city'){
 const r=newRace({circuit,seed:77,level:3,wheel:garage.wheel})
 r.time=1
 r.cars.forEach((c,i)=>{seat(c,i);c.v=25})
 return r
}
function close(a,b){assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)}

for(const circuit of ['city','kumo']){
 test('wheel from a bubble lasts 15 race seconds on '+circuit,()=>{
  const r=scene(circuit),p=r.player
  r.bubbles=[{x:p.x,s:p.s,backAt:0,takenAt:-10}]
  step(r,0,dt)
  assert.equal(p.item,'wheel')
  assert.equal(summon(r),'wheel')
  assert.equal(summon(r),undefined)
  const start=r.time
  close(p.wheelEnd-start,15)
  for(const [elapsed,value] of [[0,0],[.225,.5],[.45,1],[13.5,1],[14.25,.5],[15,0]]){
   r.time=start+elapsed
   close(wheelGlow(r,p),value)
  }
 })
}

test('wheel accelerates steering and braking only during the effect',()=>{
 function drive(age,turn){
  const r=scene(),p=r.player
  if(age!==null){p.item='wheel';summon(r);r.time+=age}
  step(r,turn,dt,true)
  return {lock:p.lock,deceleration:(25-p.v)/dt}
 }
 close(drive(0,1).lock,10*drive(null,1).lock)
 close(drive(14,0).deceleration,3*drive(null,0).deceleration)
 close(drive(15,1).lock,drive(null,1).lock)
 close(drive(15,0).deceleration,drive(null,0).deceleration)
})

test('CPU fits the wheel and nearby racers observe its expiry time',()=>{
 const r=scene(),[cpu,observer]=r.rivals
 cpu.item='wheel';cpu.itemAt=0
 for(let i=0;i<120;i++)step(r,0,dt)
 assert.equal(cpu.item,null)
 assert.ok(cpu.wheelEnd>r.time)
 assert.equal(observer.mind.seen.get(cpu).wheelEnd,cpu.wheelEnd)
})

test('a wreck does not shorten or restart the active wheel',()=>{
 const r=scene(),p=r.player
 p.item='wheel'
 summon(r)
 const end=p.wheelEnd
 p.respawnAt=r.time+dt
 step(r,0,dt)
 assert.equal(p.respawnAt,0)
 assert.equal(p.wheelEnd,end)
 assert.ok(wheelGlow(r,p)>0)
})
