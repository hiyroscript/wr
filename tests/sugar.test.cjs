// Sugar Swell uses the same physics and car meshes as a real race.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {game,garage}=require('./race.cjs')
const {lapLength,newRace,road,seat,step,topSpeed,sugar:{lip,shore,sea,ramp,split,merge,fork}}=game

function run(s,x=0,v=topSpeed,off=0,model=0){
 const r=newRace({circuit:'sugar',seed:3}),a=road(s).angle+off
 r.rivals=[];r.cars=[r.player];r.time=12
 seat(r.player,model)
 Object.assign(r.player,{s,x,v,heading:a,course:a,view:a})
 return r
}
const tick=r=>step(r,0,1/120)
function until(r,done,seconds=12){
 for(let i=0;i<seconds*120;i++){
  tick(r)
  if(done(r.player))return
 }
 assert.fail('Timed out at '+r.player.s)
}

test('Sugar Swell closes smoothly and the ramp rises into a gap above the sea',()=>{
 const route=game.routeFor('sugar'),a=route(0),b=route(lapLength-.001)
 assert.ok(Math.hypot(b.x-a.x,b.z-a.z,b.h-a.h)<.002)
 assert.ok(Math.abs(b.angle-a.angle-Math.PI*2)<1e-6)
 assert.ok(route(lip).h-route(ramp).h>=10&&route(lip).grade>.3)
 assert.ok(shore-lip>70&&route(shore).h>sea)
})

test('the unboosted jump peaks over the gap and lands beyond the opposite lip on every lap',()=>{
 for(let lap=0;lap<3;lap++){
  const start=lap*lapLength,r=run(start+ramp),p=r.player
  until(r,c=>c.air)
  assert.ok(p.s>=start+lip&&p.vy>0)
  until(r,c=>c.vy<0)
  assert.ok(p.s<start+shore&&road(p.s).h+p.lift>road(lip).h+5)
  until(r,c=>!c.air)
  assert.ok(p.s>start+shore&&p.v>55&&!p.respawnAt)
  assert.equal(p.lift,0)
 }
})

test('a slow roll off the ramp clears the cliff before dropping to the sea',()=>{
 for(const [model,car] of garage.entries()){
  const r=run(lip,0,.5,0,model)
  const rear=Math.max(...car.hitbox.pieces.flat().map(p=>-p[1]))
  until(r,c=>{
   const h=road(c.s).h+c.lift
   if(h<road(lip).h-2)assert.ok(c.s-lip>=rear,car.name)
   if(h>sea)assert.equal(c.respawnAt,0)
   return c.respawnAt
  },3)
  assert.equal(road(r.player.s).h+r.player.lift,sea)
 }
})

test('close landings use the position at deck height, independent of the step size',()=>{
 // The straight jumps fall 17 cm short and clear by 11 cm. The angled
 // jumps reach the edge of the landing with only centimetres to spare.
 for(const [v,angle,lands] of [[48,0,false],[48.11,0,true],[60.21,.1,true],[60.32,-.1,false]]){
  for(const hz of [120,144,240]){
   const r=run(lip,0,v,angle),p=r.player
   for(let i=0;i<3*hz;i++){
    const before=p.s
    step(r,0,1/hz)
    assert.ok(p.s>=before,'a short jump must not snap backwards')
    if(!p.air||p.respawnAt)break
   }
   assert.equal(!p.air,lands,`${v} m/s at ${hz} Hz`)
   assert.equal(!!p.respawnAt,!lands)
   if(!lands)assert.equal(road(p.s).h+p.lift,sea)
  }
 }
})

for(const [miss,speed,angle] of [['short',34,0],['left',60,-.17],['right',60,.17]]){
 test('a '+miss+' miss explodes only on contact with the sea and leaves room to retry',()=>{
  const r=run(lapLength+lip-.05,0,speed,angle),p=r.player
  until(r,c=>c.air)
  until(r,c=>{
   const height=road(c.s).h+c.lift
   if(height>sea)assert.equal(c.respawnAt,0)
   return height<=sea
  },3)
  assert.equal(p.wreckedAt,r.time)
  assert.ok(p.respawnAt>r.time&&p.v===0)
  assert.equal(p.s<lapLength+shore,miss==='short')
  until(r,c=>!c.respawnAt)
  assert.ok(p.s>lapLength&&p.s<lapLength+ramp&&!p.air&&p.blinkEnd>r.time)
  until(r,c=>c.air)
  until(r,c=>!c.air||c.respawnAt)
  assert.ok(p.s>lapLength+shore&&!p.respawnAt&&!p.boost)
 })
}

test('the divider keeps cars on either side around the fountain and opens again',()=>{
 for(const side of [-1,1]){
  const r=run(split-24,side*4),p=r.player
  until(r,c=>{
   const branch=fork(c.s)
   if(branch?.inner)assert.ok(c.x*side>=branch.inner+c.hitbox.wide-.1&&c.x*side<branch.outer)
   return c.s>=(split+merge)/2
  })
  assert.ok(p.x*side>20)
  until(r,c=>c.s>=merge+48)
  assert.ok(!fork(p.s)&&Math.abs(p.x)<8.22&&p.v>0&&!p.respawnAt)
 }
})

test('the rivals jump, take both branches and make it out of the merge',()=>{
 const r=newRace({circuit:'sugar',seed:3,level:2}),sides=new Set(),jumped=new Set()
 r.cars.forEach((c,i)=>seat(c,i%garage.length))
 r.player.ghost=true
 // Hold the player on the grid while the four rivals drive the course.
 for(let i=0;i<70*120&&r.rivals.some(c=>c.s<merge+48);i++){
  step(r,0,1/120,true)
  for(const c of r.rivals){
   if(c.air)jumped.add(c)
   if(c.s>split+180&&c.s<merge-180)sides.add(Math.sign(c.x))
  }
 }
 assert.equal(jumped.size,4)
 assert.deepEqual(sides,new Set([-1,1]))
 assert.ok(r.rivals.every(c=>c.s>=merge+48))
})

test('taking off with a shield still ends in a wreck on sea contact',()=>{
 const r=run(lip-.1,0,32),p=r.player
 p.ultimate='shield';p.ultimateAt=0
 game.activateUltimate(r)
 until(r,c=>c.air)
 assert.ok(game.shielded(r,p))
 until(r,c=>c.respawnAt,3)
 assert.equal(road(p.s).h+p.lift,sea)
})

test('a teleport preserves height over the gap and cannot drop a cone until there is road',()=>{
 const r=run(ramp),p=r.player
 p.ultimate='teleport';p.ultimateAt=0;p.item='cone';r.pylon=garage.cone.hitbox
 game.activateUltimate(r)
 until(r,c=>c.air)
 const height=road(p.s).h+p.lift
 assert.equal(game.activateUltimate(r),'teleport')
 assert.ok(p.air&&Math.abs(road(p.s).h+p.lift-height)<1e-6)
 assert.ok(!game.canSummon(r))
 until(r,c=>!c.air)
 assert.equal(game.summon(r),'cone')
 assert.ok(r.cones[0].s>shore)
})
