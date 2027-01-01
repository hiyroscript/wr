const {test}=require('node:test')
const assert=require('node:assert/strict')
const {game,named}=require('./race.cjs')

function pair(ds=12){
 const r=game.newRace({seed:41,level:3}),other=r.player,cpu=r.rivals[0]
 r.time=20;r.cars=[cpu,other];r.rivals=[cpu]
 for(const c of r.cars){
  const s=c===cpu?0:ds,a=game.road(s).angle
  game.seat(c,c===cpu?named('turtle car'):0)
  Object.assign(c,{s,x:0,v:45,course:a,heading:a,view:a})
 }
 return {r,cpu,other,look:()=>game.ponder(r,cpu)}
}

test('CPUs see every carried item, its replacement and an empty bubble slot',()=>{
 const {other,look}=pair()
 for(const item of ['wheel','horn','cone','cart','chaser','sign','light',null]){
  other.item=item
  assert.equal(look().others[0].item,item)
 }
 other.item='cart';other.respawnAt=21
 assert.equal(look().others[0].item,null)
 other.respawnAt=0;other.s=250
 assert.equal(look().others[0].item,null)
})

test('item changes reach the CPU through its delayed observations',()=>{
 const {r,cpu,other}=pair()
 const tick=()=>game.step(r,0,1/120)
 other.item='cone'
 tick()
 assert.ok(!cpu.mind.seen.get(other)?.item)
 for(let i=0;i<60;i++)tick()
 assert.equal(cpu.mind.seen.get(other).item,'cone')
 other.item=null
 tick()
 assert.equal(cpu.mind.seen.get(other).item,'cone')
 for(let i=0;i<60;i++)tick()
 assert.equal(cpu.mind.seen.get(other).item,null)
})

test('drivers leave room for a potential drop ahead or cart behind',()=>{
 for(const [item,ds] of [['cone',15],['sign',15],['cart',-15]]){
  const {other,look}=pair(ds)
  const risk=()=>look().options.find(o=>o.kind==='hold').risk
  const clear=risk()
  other.item=item
  assert.ok(risk()>clear,item)
 }
})

test('the leader considers protection against a held Red Light or Racer Chaser',()=>{
 const {cpu,other,look}=pair(-20)
 cpu.ultimateAt=0
 for(const item of ['light','chaser']){
  other.item=item
  assert.ok(look().effects.some(e=>e.counter&&e.target===other),item)
  other.item=null
  assert.ok(!look().effects.some(e=>e.counter&&e.target===other))
 }
})
