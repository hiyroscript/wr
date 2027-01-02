const {test}=require('node:test')
const assert=require('node:assert/strict')
const {game,garage}=require('./race.cjs')
const {road,step,seat,contact,lapLength,topSpeed,newRace,activateUltimate,canSummon,summon,
 neon:{tower,arc,roof,edge,rise,divide,cross,join,junction}}=game

function solo(s,x=0,v=topSpeed,model=0){
 const r=newRace({circuit:'neon',seed:3,cone:garage.cone}),a=road(s).angle
 r.time=12;r.rivals=[];r.cars=[r.player]
 seat(r.player,model)
 Object.assign(r.player,{s,x,v,course:a,heading:a,view:a})
 return r
}

test('Neon Spire closes smoothly and the tower has a vertical face and a level roof',()=>{
 const route=game.routeFor('neon'),a=route(0),b=route(lapLength-.001)
 assert.ok(Math.hypot(b.x-a.x,b.z-a.z,b.h-a.h)<.002)
 assert.ok(Math.abs(b.angle-a.angle-Math.PI*2)<1e-6)
 const foot=route(tower+arc)
 for(let s=tower+arc;s<=roof-arc;s+=.5){
  const p=route(s)
  assert.equal(p.loop,-Math.PI/2)
  assert.equal(p.z,foot.z)
  assert.equal(p.x,foot.x)
  assert.equal(p.h-foot.h,s-tower-arc)
 }
 for(let s=roof;s<edge;s+=.25){
  assert.equal(route(s).h,route(edge).h+rise)
  assert.equal(route(s).loop,0)
 }
})

test('every car can start on the wall and contacts use distance up the building',()=>{
 for(const model of garage.keys()){
  const r=solo(tower+arc+5,0,0,model),p=r.player
  assert.equal(contact(p,{...p,s:p.s+6}),null)
  assert.ok(contact(p,{...p,s:p.s+1}))
  for(let i=0;i<12*120&&p.s<roof;i++){
   step(r,0,1/120)
   assert.ok(!p.air&&!p.respawnAt)
  }
  assert.ok(p.s>=roof&&p.v>30,garage[model].name)
 }
})

test('the roof ends abruptly and the free fall lands on the street on all laps',()=>{
 for(let lap=0;lap<3;lap++)for(const hz of [120,144,240]){
  const end=lap*lapLength+edge,r=solo(end-.25),p=r.player
  step(r,0,1/hz)
  assert.ok(p.air&&p.vy<=0&&Math.abs(p.lift-rise)<.01)
  assert.equal(contact(p,{...p,air:false}),null)
  for(let i=0;i<hz*4&&p.air;i++){
   const h=p.lift
   step(r,0,1/hz)
   assert.ok(p.lift<h)
  }
  assert.ok(!p.air&&!p.respawnAt&&p.bump>0)
  assert.equal(p.lift,0)
  assert.ok(Math.abs(p.s-end-topSpeed*Math.sqrt(rise/14))<.51)
  assert.equal(road(p.s).h,road(tower).h)
 }
})

test('even a slow launch clears the roof, keeps air steering and resumes item drops on landing',()=>{
 for(const dir of [-1,1]){
  const r=solo(edge-.001,0,.5),p=r.player
  p.item='cone'
  step(r,0,1/120)
  assert.ok(p.air&&!canSummon(r))
  for(let i=0;i<480&&p.air;i++)step(r,dir,1/120)
  assert.ok(!p.air&&p.x*dir>2&&Math.abs(p.x)<8.22&&p.s>edge+30)
  assert.equal(summon(r),'cone')
  assert.ok(r.cones[0].s>edge)
 }
})

test('warping past the lip preserves height, and warping through the X follows the diagonal',()=>{
 for(const s of [edge-15,cross-15]){
  const r=solo(s,junction(s)?.line),p=r.player
  p.ultimate='teleport';p.ultimateAt=0
  activateUltimate(r)
  assert.equal(activateUltimate(r),'teleport')
  if(s<edge)assert.ok(p.air&&p.lift===rise)
  else assert.ok(p.x<0&&Math.abs(p.x-junction(p.s).line)<1e-6)
 }
})

test('the roads share a contact plane at the X, with two separate stretches and a final merge',()=>{
 const r=solo(cross),p=r.player
 assert.equal(junction(divide-48),null)
 assert.equal(junction(join+48),null)
 assert.equal(junction(cross).inner,0)
 assert.ok(contact({...p,heading:p.heading+.3},{...p,heading:p.heading-.3}))
 for(const s of [divide+120,join-120]){
  const {inner,line}=junction(s)
  assert.ok(inner>=19&&Math.sign(line)===Math.sign(cross-s))
  assert.equal(contact({...p,s,x:line},{...p,s,x:-line}),null)
 }
})

test('four rivals climb, drop, cross to the opposite side and rejoin the main road',()=>{
 const r=newRace({circuit:'neon',level:2,seed:3})
 r.cars.forEach((c,i)=>seat(c,i))
 r.player.ghost=true
 const jumped=new Set(),sides=new Map(),exits=new Map()
 for(let i=0;i<80*120&&r.rivals.some(c=>c.s<join+48);i++){
  step(r,0,1/120,true)
  for(const c of r.rivals){
   if(c.air)jumped.add(c)
   if(c.s>divide+100&&c.s<divide+140)sides.set(c,Math.sign(c.x))
   if(c.s>join-140&&c.s<join-100)exits.set(c,Math.sign(c.x))
   const b=junction(c.s)
   if(b)assert.ok(Math.abs(c.x)>=b.inner&&Math.abs(c.x)<=b.outer)
  }
 }
 assert.equal(jumped.size,4)
 assert.deepEqual(new Set(sides.values()),new Set([-1,1]))
 for(const c of r.rivals){
  assert.equal(exits.get(c),-sides.get(c))
  assert.ok(c.s>=join+48&&Math.abs(c.x)<8.22)
 }
})
