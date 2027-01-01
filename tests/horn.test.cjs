const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,game}=require('./race.cjs')
const {newRace,step,seat,summon,road,lapLength,hornRadius}=game
function scene(circuit='city'){
 const r=newRace({circuit,seed:1,horn:garage.horn,level:3})
 r.time=10
 r.cars.forEach((c,i)=>{
  seat(c,i)
  const s=[0,-6,6,13,-300][i],x=[0,-3,3,0,0][i],a=road(s).angle
  Object.assign(c,{s,x,heading:a,view:a,course:a,input:{},mind:null})
 })
 return r
}
function run(r,n=120){for(let i=0;i<n;i++)step(r,0,1/120)}

for(const track of ['city','kumo']){
 test('a horn from a bubble pushes nearby cars away once on '+track,()=>{
  const r=scene(track),control=scene(track),[p,a,b,c]=r.cars
  r.bubbles=[{s:0,x:0,backAt:0,takenAt:-10}]
  run(r,1);run(control,1)
  assert.equal(p.item,'horn')
  assert.equal(summon(r),'horn')
  assert.equal(summon(r),undefined)
  run(r);run(control)
  assert.ok(a.x<-4&&b.x>4)
  assert.ok(a.s<control.cars[1].s-2&&b.s>control.cars[2].s+2)
  assert.equal(c.s,control.cars[3].s)
  assert.equal(p.s,control.player.s)
  assert.equal(r.waves.length,0)
 })
}
test('horn samples the radius on use, including lapped cars but excluding ghosts and blinking racers',()=>{
 const r=scene(),[p,a,b,c]=r.cars
 p.item='horn';a.s=lapLength+hornRadius;a.x=0;b.ghost=true;c.s=-5;c.blinkEnd=11
 summon(r)
 assert.deepEqual(r.waves[0].hits.map(h=>h.car),[a])
})
test('simultaneous blasts apply independently',()=>{
 const r=scene(),[p,a,b]=r.cars
 a.s=-4;b.s=4;a.item=b.item='horn'
 summon(r,a);summon(r,b)
 assert.ok(r.waves.every(w=>w.hits.some(h=>h.car===p)))
 run(r)
 assert.ok(Math.abs(p.x)<.01)
})
test('CPU uses a horn when a rival comes into range',()=>{
 const r=scene(),cpu=r.rivals[0]
 game.brief(r)
 cpu.item='horn';cpu.itemAt=8
 run(r,60)
 assert.ok(r.waves.some(w=>w.by===cpu))
})

test('CPU weighs a visible horn when planning a pass and drops the risk once used',()=>{
 const r=scene(),cpu=r.rivals[0],p=r.player
 game.brief(r)
 r.cars=[p,cpu];r.rivals=[cpu]
 p.v=cpu.v=45
 const hold=()=>game.ponder(r,cpu).options.find(o=>o.kind==='hold').risk
 const clear=hold()
 p.item='horn'
 assert.ok(hold()>clear)
 summon(r)
 assert.equal(hold(),clear)
})
