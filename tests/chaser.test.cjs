// The Racer Chaser: who gets it, how it hunts, whom it hurts, when it leaves and what the
// drivers make of it. How often it catches the leader over whole races is measured by
// tests/balance.cjs.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,fleet,named,game,drawing}=require('./race.cjs')
const {newRace,step,seat,road,gap,rank,mind,judge,ponder,intelligence,floating,bubbleRows,bubbleLanes,refilling,lapLength,topSpeed,finish,loopStart,cooldown,ultimateDuration,teleportDistance,activateUltimate,aim,onOil,onFire,shielded,summon,canSummon,presence,flash,beacon,chaserWarning,chaserSpeed}=game
const wagon=fleet[0],coupe=named('red coupe'),halo=named('black hoop-wing car'),truck=named('flower monster truck'),turtle=named('turtle car'),cloud=named('cloud car'),gray=named('graphite sports car'),violet=garage.findIndex(c=>c.ultimate==='autopilot'),box=garage.findIndex(c=>c.ultimate==='drain'),clock=garage.findIndex(c=>c.ultimate==='sword'),hotrod=garage.findIndex(c=>c.ultimate==='missile'),oily=garage.findIndex(c=>c.ultimate==='oil')
const hz=120,tick=1/hz,behind=8,arriving=.5,departing=.9
// Every rule holds on both tracks.
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}

// Put car C on the road at S, at speed V. In a bend it is turning already, as a car does that
// holds its lane there.
function place(c,s,x=c.x,v=c.v){
 const {angle,k}=road(s),most=Math.min(v/11,1.3-.66*v/topSpeed),lock=v>5?Math.max(-1,Math.min(1,k*v/(1-k*x)/most)):0,yaw=lock*most,slip=yaw/(4+60/Math.max(v,2))
 return Object.assign(c,{s,x,v,heading:angle+slip,course:angle,view:angle,lock,yaw,slip,slide:0,shove:0,roll:0,sway:0})
}
// A race with the given cars on the road and everybody else far behind, all without a
// driver and none of them with an ultimate to come. Nobody can take a bubble by accident.
function scene(circuit,spots,{time=20,bubbles=false,seed=1}={}){
 const r=newRace({circuit,seed,wagon,sign:garage.sign})
 r.time=time
 if(!bubbles)r.bubbles=[]
 r.cars.forEach((c,i)=>{
  const {model=gray,s=-600-60*i,x=0,v=55,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
// Keep a car in its lane at its speed, on bends and in the loop as well.
const keep=c=>{const {x,v}=c;return ()=>{if(!c.respawnAt)place(c,c.s,x,v)}}
// EACH may end it early.
function run(r,seconds,each=()=>{},holds=r.cars.filter(c=>!c.mind).map(keep)){
 for(let i=0;i<Math.round(seconds*hz);i++){
  for(const hold of holds)hold()
  step(r,0,tick)
  if(each(r)===false)break
 }
 return r
}
// The Racer Chaser of car BY is out, all there, and at S and X.
function out(r,by,s=r.chaser?.s,x=0){
 by.item='chaser';assert.equal(summon(r,by),'chaser')
 const p=r.chaser
 p.born-=1;p.blinkEnd=0
 if(s!==undefined)place(p,s,x,chaserSpeed)
 return p
}
const pour=(r,s,x)=>{r.puddles.push({s,x,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]]]});return r.puddles.at(-1)}
const plant=(r,by,s,x)=>r.sword={by,s,x,turn:0,born:r.time-1,holder:null,takenAt:0,stuck:false,spent:false,goneAt:0}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
// The first seed whose driver gets KEY right, or wrong.
function seedFor(level,key,sound,circuit,pick=()=>true){
 for(let seed=1;;seed++){const call=judge(mind(intelligence[level].units,seed,circuit),key,0);if(call.sound===sound&&pick(call.pick))return seed}
}
// Five CPU drivers, and nobody who stands about at the start.
function field(circuit,level,seed){
 const r=newRace({circuit,level,seed,wagon,sign:garage.sign}),p=r.player
 r.cars.forEach((c,i)=>seat(c,(seed*3+i*(1+seed%3))%garage.length))
 p.mind=mind(intelligence[level].units,seed+7919*4,circuit)
 r.player={...p,s:-1e4,mind:null};r.rivals=r.cars.slice()
 return r
}

both('every place but the first can get it, player and CPU alike',circuit=>{
 // The luck of the draw is on its side here. Whoever cannot get it has a stop sign.
 const seed=drawing('chaser')
 for(const row of bubbleRows)for(const place of [1,2,3,4,5])for(const i of [0,2]){
  const spots=[0,1,2,3,4].map(j=>({s:j===i?row-6:0,x:j===i?4.3:0}))
  let ahead=place-1
  spots.forEach((q,j)=>{if(j!==i)q.s=ahead-->0?row+200+40*j:row-300-40*j})
  const r=scene(circuit,spots,{bubbles:true,seed}),c=r.cars[i]
  run(r,.3)
  assert.equal(rank(r,c),place)
  assert.equal(r.bubbles.filter(b=>!floating(r,b)).length,1,'the bubble pops either way')
  assert.deepEqual(r.cars.map(q=>q.item),r.cars.map(q=>q!==c?null:place>1?'chaser':'sign'),`${row} ${place} ${i}`)
 }
 // Whoever has finished gets nothing either.
 const r=scene(circuit,[{s:finish+bubbleRows[0]-6,x:4.3},{s:finish+1500}],{bubbles:true})
 for(const c of r.cars.slice(0,2))c.finishTime=19
 run(r,.3);assert.ok(r.cars.every(c=>!c.item))
 // Once the winner is home, the next one counts as first, and so on.
 for(const home of [1,2])for(const ahead of [false,true]){
  const row=2*lapLength+bubbleRows[0],spots=[0,1,2,3].map(i=>i<home?{s:finish+300-40*i}:i===home?{s:row-6,x:4.3}:{s:ahead&&i===home+1?row+200:row-300-40*i}),r=scene(circuit,spots,{bubbles:true,seed}),c=r.cars[home]
  for(const q of r.cars.slice(0,home))Object.assign(q,{finishTime:19,recorded:true})
  // Nobody sees the player finish, so another car sits in for it.
  r.player={...r.player,s:-1e4,finishTime:null,recorded:false}
  run(r,.3)
  assert.equal(r.bubbles.filter(b=>!floating(r,b)).length,1);assert.equal(c.item,ahead?'chaser':'sign',`${home} ${ahead}`)
 }
})

both('nobody gets a second one while one is held or on the road, and it is there again afterwards',circuit=>{
 const row=bubbleRows[0],r=scene(circuit,[{},{s:2000},{s:row-6,x:-4.3},{s:row-6,x:4.3}],{bubbles:true,seed:drawing('chaser',12)}),[p,,a,b]=r.cars
 // Car C drives through a free bubble. Does it get the Racer Chaser? It has no use for a sign.
 const grab=c=>{
  if(c.item==='sign')c.item=null
  for(const q of r.bubbles)q.backAt=q.takenAt=-refilling
  place(c,row-6,4.3,55);run(r,.25)
  assert.ok(r.bubbles.some(q=>q.by===c&&!floating(r,q))&&c.item);place(c,-700,0,55)
  return c.item==='chaser'
 }
 // Two at the same moment: one of them has it.
 run(r,.3);assert.equal(r.bubbles.filter(q=>!floating(r,q)).length,2)
 assert.equal(r.cars.filter(c=>c.item==='chaser').length,1)
 const [first,second]=a.item==='chaser'?[a,b]:[b,a]
 assert.ok(!grab(second)&&!grab(p)&&first.item==='chaser')
 // It is on the road, and then on its way out.
 assert.ok(summon(r,first)&&!first.item)
 assert.ok(!grab(second)&&!grab(first))
 r.chaser.goneAt=r.time;r.chaser.ghost=true;assert.ok(!grab(p))
 run(r,departing);assert.equal(r.chaser,null)
 assert.ok(grab(second)&&!grab(p))
 // The holder takes it over the line without using it, and it is free again.
 place(second,finish-2,0,55);place(r.cars[1],finish-300)
 for(const c of r.cars)if(c!==second)c.s+=2*lapLength
 place(r.cars[1],finish-100);run(r,.1)
 assert.ok(second.finishTime!==null&&!second.item)
 for(const q of r.bubbles)q.backAt=q.takenAt=-refilling
 p.item=null;place(p,2*lapLength+row-6,4.3);run(r,.25);assert.equal(p.item,'chaser')
})

both('a wreck does not cost the item, and only a racer on the road behind the leader can summon',circuit=>{
 const r=scene(circuit,[{s:300,item:'chaser'},{model:coupe,s:302,ultimateStart:19,ultimateEnd:34}]),[p,q]=r.cars
 assert.ok(canSummon(r,p))
 run(r,.2);assert.ok(p.respawnAt&&p.item)
 assert.ok(!canSummon(r,p)&&!summon(r,p)&&!r.chaser)
 q.ultimateEnd=0;q.ultimateAt=1e9
 run(r,p.respawnAt-r.time+.1);assert.ok(!p.respawnAt&&p.item)
 // In the lead it stays in the hand.
 place(p,q.s+50);assert.ok(rank(r,p)===1&&!canSummon(r,p)&&!summon(r,p)&&p.item&&!r.chaser)
 place(p,q.s-50);p.finishTime=.5;assert.ok(!canSummon(r,p));p.finishTime=null
 assert.equal(summon(r,p),'chaser');assert.ok(!p.item&&r.chaser&&r.chaser.by===p)
 // It is used up.
 assert.ok(!canSummon(r,p)&&!summon(r,p))
 // With the winner home, it goes after whoever comes next, but not for that racer itself.
 const [,,z]=r.cars;r.chaser=null;q.finishTime=19;q.recorded=true
 place(z,p.s+100);p.item=z.item='chaser'
 assert.ok(!canSummon(r,z)&&canSummon(r,p));assert.equal(summon(r,p),'chaser');assert.equal(r.chaser.target,z)
 // Nobody is ahead any more.
 r.chaser=null;p.item='chaser';z.finishTime=19.5;assert.ok(!canSummon(r,p)&&!summon(r,p)&&p.item)
})

both('it appears behind whoever summoned it, at full speed, and touches nobody until it is all there',circuit=>{
 for(const x of [-6,-2,0,3.5]){
  const r=scene(circuit,[{s:300,x},{s:420}]),[c]=r.cars
  c.item='chaser';summon(r,c)
  const p=r.chaser
  assert.ok(Math.abs(gap(c,p)-behind)<1e-9&&Math.abs(p.x-x)<1e-9&&p.v===chaserSpeed)
  assert.equal(presence(r),0)
  let last=0
  run(r,arriving-tick,()=>{const now=presence(r);assert.ok(now>last&&now<1);last=now})
  run(r,2*tick);assert.equal(presence(r),1)
 }
 // A racer inside it is safe while it fades in, and not a moment longer.
 const r=scene(circuit,[{s:300},{s:420},{s:290}]),[c,,q]=r.cars
 c.item='chaser';summon(r,c)
 const inside=()=>place(q,r.chaser.s+.5,r.chaser.x,chaserSpeed)
 run(r,arriving-tick,inside,[keep(c)]);assert.ok(!q.respawnAt)
 run(r,3*tick,inside,[keep(c)]);assert.ok(q.respawnAt)
 // Next to the rail, or where somebody already is, it takes the closest spot that is free.
 for(const x of [-7.4,7.4]){
  const r=scene(circuit,[{s:300,x},{s:420}]),[c]=r.cars
  c.item='chaser';summon(r,c)
  assert.ok(Math.abs(r.chaser.x-x)<.5&&!r.chaser.blocked)
  step(r,0,tick);assert.equal(r.chaser.blocked,0)
 }
 const full=scene(circuit,[{s:300,x:1},{s:420},{s:300-behind,x:1.2}]);full.player.item='chaser';summon(full,full.player)
 const {s,x}=full.chaser,off=Math.abs(x-1.2)
 assert.ok(Math.abs(s-300+behind)<1e-9&&off>1.7&&off<2.7,`${x}`)
})

both('it holds 237.6 km/h on a clear, level road for as long as it is out, and never boosts',circuit=>{
 assert.ok(Math.abs(chaserSpeed*3.6-237.6)<1e-9)
 // The leader stays 100 metres ahead of it for more than a lap.
 const r=scene(circuit,[{s:300},{s:408,x:0}]),[c,q]=r.cars,p=out(r,c,300)
 let level=0,most=0,calm=0
 run(r,75,()=>{
  place(q,p.s+100,0,55)
  assert.ok(p.v<=chaserSpeed+1e-9&&!p.boost&&p.fuel===1&&!p.blocked)
  const here=road(p.s)
  calm=Math.abs(here.k)<.0005&&Math.abs(here.grade)<.01&&!here.loop&&Math.abs(p.lock)<.05?calm+tick:0
  if(calm>.5){level++;most=Math.max(most,chaserSpeed-p.v)}
 },[keep(c)])
 assert.equal(r.chaser,p,'there is no time limit')
 assert.ok(p.s>300+lapLength&&level>hz&&most<.25,`${level} ${most}`)
})

both('it drives whole laps without touching the rail or a racer who holds a lane',circuit=>{
 const r=scene(circuit,[{s:-300},{s:200},{s:160},{s:190}]),[c,q,a,b]=r.cars,p=out(r,c,100)
 let passed=0
 // Two of them hold a lane, and as soon as it has passed one, that one is ahead again.
 const again=(car,n)=>{place(car,p.s+110+15*(n%3),[2.5,5,1,4,-5,0,-2.5,-1][n%8],[52,58,40,45][n%4]);return keep(car)}
 const holds=[again(a,0),again(b,3)]
 run(r,112,()=>{
  place(q,p.s+140,0,60)
  for(const [i,car] of [a,b].entries()){
   holds[i]()
   if(car.s<p.s-30)holds[i]=again(car,++passed)
  }
  assert.ok(!a.respawnAt&&!b.respawnAt&&!p.blocked,`${p.s} ${p.x}`)
 },[])
 assert.ok(p.s>2*lapLength&&passed>12,`${p.s} ${passed}`)
})

both('it goes round oil and a sword',circuit=>{
 const starts=circuit==='city'?[100,700,2400]:[100,700,2100]
 for(const s of starts)for(const x of [-4,-1.5,0,2,4])for(const trap of ['oil','sword']){
  const r=scene(circuit,[{s:s-300},{s:s+110}]),[c,q]=r.cars,p=out(r,c,s,x)
  const spot=trap==='oil'?pour(r,s+100,x):plant(r,c,s+100,x)
  spot.end=r.time+20
  run(r,3,()=>{
   place(q,p.s+110,x,60)
   if(trap==='oil')assert.ok(!onOil(r,p,spot),`${s} ${x}`)
   else if(Math.abs(p.s-spot.s)<3)assert.ok(Math.abs(p.x-spot.x)>wagon.hitbox.wide,`${s} ${x} ${p.x}`)
   assert.equal(p.blocked,0)
  },[])
  assert.ok(p.s>s+150)
 }
})

both('it destroys the leader and anybody else who touches it, and does not slow down',circuit=>{
 // From where the racer meets it, and how fast.
 const ways={'from behind':[-3.6,0,70],'in front':[3.6,0,40],'at a standstill':[3.6,.5,0],'from the side':[.4,1.7,66]}
 for(const at of [250,1200])for(const [way,[ds,dx,v]] of Object.entries(ways))for(const target of [true,false]){
  const r=scene(circuit,[{s:at-300},{s:target?at-100:at+100}]),[c,q,z]=r.cars,p=out(r,c,at),victim=target?q:z
  place(victim,at+ds,dx,v)
  run(r,.05,()=>{},[])
  assert.ok(victim.respawnAt,`${at} ${way} ${target}`)
  assert.equal(r.cars.filter(k=>k.respawnAt).length,1)
  assert.ok(p.v>chaserSpeed-.3&&Math.abs(p.x)<.1,`${way}: ${p.v} ${p.x}`)
 }
 // Fire is no protection.
 const r=scene(circuit,[{s:0},{s:400},{model:coupe,s:253.4,ultimateStart:19,ultimateEnd:34}]),[c,,hot]=r.cars,p=out(r,c,250)
 assert.ok(onFire(r,hot));run(r,.05,()=>{},[]);assert.ok(hot.respawnAt&&r.chaser===p&&!p.goneAt)
 // Nor does it help to teleport into it, or to turn solid inside it.
 const t=scene(circuit,[{s:0},{s:400},{model:halo,s:250-teleportDistance,ultimateAt:0}]),[d,,jumper]=t.cars
 out(t,d,250);assert.ok(activateUltimate(t,jumper));step(t,0,tick)
 for(let i=0;i<2*hz&&!jumper.canTeleport;i++){place(jumper,jumper.s,0,1);step(t,0,tick)}
 place(t.chaser,jumper.s+teleportDistance+.5,0);place(t.cars[1],t.chaser.s+150);activateUltimate(t,jumper)
 for(let i=0;i<6;i++)step(t,0,tick)
 assert.ok(jumper.respawnAt)
 for(const how of [{blinkEnd:20.1},{model:cloud,ghost:true,ultimateStart:5,ultimateEnd:20.1}]){
  const r=scene(circuit,[{s:0},{s:400},{s:250,...how}]),[c,,q]=r.cars
  out(r,c,250)
  run(r,.08,()=>place(q,r.chaser.s,r.chaser.x,chaserSpeed),[]);assert.ok(!q.respawnAt)
  run(r,.1,()=>{if(!q.respawnAt)place(q,r.chaser.s,r.chaser.x,chaserSpeed)},[]);assert.ok(q.respawnAt,JSON.stringify(how))
 }
})

both('it passes through whoever summoned it, a ghost and a blinking car, and a shield pushes it aside',circuit=>{
 for(const at of [250,1200])for(const who of ['owner','ghost','blinking','finished']){
  const r=scene(circuit,[{s:at+3},{s:at+100},{s:at-200}]),[c,,z]=r.cars,q=who==='owner'?c:z
  const p=out(r,c,at)
  if(who!=='owner'){place(q,at+3,0,55);place(c,at-150)}
  if(who==='ghost')Object.assign(q,{ghost:true});if(who==='blinking')q.blinkEnd=1e3;if(who==='finished')q.finishTime=1
  const hold=keep(q);let closest=9
  run(r,1,()=>{hold();closest=Math.min(closest,Math.hypot(gap(q,p),q.x-p.x))},[])
  assert.ok(closest<2.5&&!q.respawnAt,`${who} ${closest}`)
 }
 for(const at of [250,1200])for(const [ds,dx] of [[4.8,0],[-4.8,-.5],[0,3.6]]){
  // The turtle drives on as if there were no Racer Chaser.
  const [r,free]=[true,false].map(there=>{
   const r=scene(circuit,[{s:at-300},{s:at+140},{model:turtle,s:at,ultimateStart:19,ultimateEnd:34}]),[c,,q]=r.cars
   place(q,at,0,50);assert.ok(shielded(r,q))
   if(there)out(r,c,at-ds,dx).think=9
   return r
  })
  const [,,q]=r.cars,[,,twin]=free.cars,p=r.chaser;let nearest=99
  for(let i=0;i<hz;i++){
   step(r,0,tick);step(free,0,tick)
   nearest=Math.min(nearest,Math.hypot(gap(q,p),q.x-p.x))
  }
  assert.ok(!q.respawnAt&&!p.goneAt&&r.chaser===p)
  for(const key of ['s','x','v','heading','course','shove'])assert.equal(q[key],twin[key],`${at} ${ds} ${dx} ${key}`)
  assert.ok(nearest>3,`${at} ${ds} ${dx} ${nearest}`)
 }
})

both('oil, fire, missiles, the sword, the brown circle and the flowers do nothing to it',circuit=>{
 // Both circles lie around it for seconds, and it drives as if they were not there.
 for(const model of [truck,box]){
  const [on,off]=[true,false].map(live=>{
   const r=scene(circuit,[{s:0},{s:360},{model,s:238,x:5,v:62,...live?{ultimateStart:19,ultimateEnd:34}:{}}]),[c]=r.cars
   out(r,c,250);run(r,2.5);return r
  })
  assert.ok(on.cars[2].ultimateEnd&&!on.chaser.goneAt)
  for(const key of ['s','x','v','fuel','slick'])assert.equal(on.chaser[key],off.chaser[key],`${garage[model].name} ${key}`)
 }
 // It could not avoid these: right under its wheels and right in front of its nose.
 for(const trap of ['none','oil','sword']){
  const r=scene(circuit,[{s:0},{s:420}]),[c]=r.cars,p=out(r,c,250)
  if(trap==='oil')pour(r,252,0);if(trap==='sword')plant(r,c,253,0)
  run(r,.3)
  assert.ok(!p.slick&&!p.respawnAt&&p.v>65&&!p.goneAt&&p.fuel===1,trap)
  if(trap==='sword')assert.ok(!r.sword.holder)
 }
 // A burning car right next to it, and its own driver summoned it so that the two can meet.
 const f=scene(circuit,[{model:coupe,s:252,v:chaserSpeed,ultimateStart:19,ultimateEnd:34},{s:420}]),p=out(f,f.player,250)
 run(f,1);assert.ok(f.chaser===p&&!p.goneAt&&!f.player.respawnAt&&p.v>60)
 // A missile flies past it to the racer ahead, and the sword is meant for that one too.
 for(const x of [0,.8]){
  const r=scene(circuit,[{model:hotrod,s:200,v:58,ultimateAt:0},{s:330,x,v:58}]),[c,q]=r.cars
  assert.equal(aim(r,c).car,q)
  const p=out(r,c,225,x);assert.equal(aim(r,c).car,q)
  assert.ok(activateUltimate(r,c));assert.equal(activateUltimate(r,c),'missile')
  assert.equal(r.missiles[0].target,q)
  run(r,4,()=>q.respawnAt?false:void place(p,p.s,x,58))
  assert.ok(q.respawnAt&&q.wreckedAt&&!p.respawnAt&&r.chaser===p,`${x}`)
 }
 // Alone ahead of the shooter it is no target at all.
 const m=scene(circuit,[{model:hotrod,s:400,ultimateAt:0},{s:330}]);m.player.item=null
 out(m,m.cars[1],450);activateUltimate(m);activateUltimate(m)
 assert.ok(m.missiles.every(q=>m.cars.includes(q.target)||!q.target)&&m.cars.includes(aim(m,m.player).car))
})

both('it follows a change of leader, and takes the new one after it has caught the old one',circuit=>{
 const r=scene(circuit,[{s:0},{s:350},{s:330},{s:320}]),[c,a,b,d]=r.cars,p=out(r,c,250)
 step(r,0,tick);assert.equal(p.target,a)
 place(b,a.s+5);step(r,0,tick);assert.equal(p.target,b)
 place(d,b.s+5);step(r,0,tick);assert.equal(p.target,d)
 // The leader is gone, and the next one is ahead of it.
 const hit=()=>{p.target.blinkEnd=0;place(p.target,p.s+3.6,p.x,40);step(r,0,tick)}
 hit();assert.ok(d.respawnAt&&!p.goneAt);step(r,0,tick);assert.equal(p.target,b)
 // Back on the road and in the lead again, it is the target once more.
 run(r,d.respawnAt-r.time+.05,()=>{place(b,p.s+60,5);place(a,p.s+50,-5)},[]);place(d,b.s+20)
 step(r,0,tick);assert.equal(p.target,d)
 // Everybody else is behind it now.
 for(const q of [a,b])place(q,p.s-20);hit();assert.ok(p.goneAt&&!p.target)
 // It leaves as well if the next one is whoever summoned it.
 const s=scene(circuit,[{s:301,x:5,v:66},{s:303.6,v:40}]),cop=out(s,s.player,300)
 step(s,0,tick);assert.ok(s.cars[1].respawnAt&&!s.player.respawnAt&&cop.goneAt)
})

both('it leaves only when it loses its target, and then it drives on without touching anybody',circuit=>{
 // The leader stays AHEAD metres away for SECONDS. When does the Racer Chaser leave?
 const watch=(ahead,seconds,first=60)=>{
  const r=scene(circuit,[{s:0},{s:250+first}]),[c,q]=r.cars,p=out(r,c,250),t=r.time
  p.target=null;step(r,0,tick)
  for(let i=0;i<Math.round(seconds*hz)&&!p.goneAt;i++){place(q,p.s+(typeof ahead==='function'?ahead(r.time-t):ahead),0,60);step(r,0,tick)}
  return p.goneAt?p.goneAt-t:null
 }
 const about=(a,b)=>assert.ok(a!==null&&Math.abs(a-b)<.06,`${a} and ${b}`)
 // Too far is 150 metres, for three seconds in a row.
 assert.equal(watch(149,6),null);about(watch(152,6),3)
 assert.equal(watch(t=>t%3<2.8?160:140,12),null)
 // Or 60 more than when it set off.
 assert.equal(watch(355,6,300),null);about(watch(365,6,300),3)
 // Its target is far behind it.
 assert.equal(watch(-14,4),null);about(watch(-16.5,4),0)
 // Its target finishes, and only the racer that summoned it comes next.
 const f=scene(circuit,[{s:finish-400},{s:finish-40}]),cop=out(f,f.player,finish-150)
 run(f,1,()=>!cop.goneAt);assert.ok(f.cars[1].finishTime!==null&&cop.goneAt)
 // If somebody else does, it goes after that one, and catches it too.
 const n=scene(circuit,[{s:finish-700},{s:finish-30},{s:finish-300,x:2}]),on=out(n,n.player,finish-330)
 step(n,0,tick);assert.equal(on.target,n.cars[1])
 run(n,1);assert.ok(n.cars[1].finishTime!==null&&!on.goneAt&&on.target===n.cars[2])
 run(n,9,()=>!on.goneAt);assert.ok(n.cars[2].wreckedAt>0&&n.cars[2].finishTime===null&&on.goneAt)
 // Unless that one is far behind it already.
 const m=scene(circuit,[{s:finish-700},{s:finish-20},{s:finish-300}]),past=out(m,m.player,finish-100)
 run(m,1,()=>!past.goneAt);assert.ok(m.cars[1].finishTime!==null&&past.goneAt&&m.cars[2].wreckedAt<0)
 // Whoever summoned it takes the lead.
 const g=scene(circuit,[{s:300},{s:310}]),own=out(g,g.player,250)
 step(g,0,tick);assert.ok(!own.goneAt);place(g.player,320);step(g,0,tick);assert.ok(own.goneAt)
 // On its way out it keeps its speed and its lane, and passes through everybody.
 const from=own.s,q=g.cars[1],gone=own.goneAt;let last=1
 for(let i=0;i<Math.round(.8*hz);i++){
  place(q,own.s+1,own.x,60);step(g,0,tick)
  const now=presence(g);assert.ok(now<last&&now>0);last=now
 }
 assert.ok(!q.respawnAt&&own.s-from>50&&own.v>60)
 while(g.chaser)step(g,0,tick)
 assert.ok(Math.abs(g.time-gone-departing)<.02)
 // A pause changes nothing, because all of it runs on the clock of the race.
 const h=scene(circuit,[{s:300},{s:400}]);out(h,h.player,250);const was=JSON.stringify(h.chaser.s);step(h,0,0);assert.equal(JSON.stringify(h.chaser.s),was)
})

both('the end of a race takes the item and the Racer Chaser away, and a new one starts without',circuit=>{
 const r=scene(circuit,[{s:finish-3},{s:finish-300},{s:finish-250}]),[p,q,z]=r.cars
 q.item='chaser';summon(r,q);z.item='chaser'
 run(r,.3);assert.ok(r.done&&!r.chaser&&r.cars.every(c=>!c.item))
 const fresh=newRace({circuit,wagon});assert.ok(!fresh.chaser&&fresh.cars.every(c=>!c.item))
 // Without the police wagon there is none in the bubbles, see earn().
 const bare=newRace({circuit});assert.equal(bare.wagon,null)
 assert.equal(p.finishTime!==null,true)
})

both('it never has a place, and changes neither the result nor the number of racers',circuit=>{
 // Five racers hold their lanes to the end, once with it and once without. They keep to one
 // side, so that it can get by.
 const [on,off]=[true,false].map(there=>{
  const start=finish-900,r=scene(circuit,[{s:start,x:-5,v:52},{s:start+60,x:-5,v:53},{s:start+30,x:-5,v:51},{s:start-30,x:-5,v:54},{s:start+90,x:-5,v:52}])
  const places=[],back=r.cars[3]
  if(there)out(r,back,start-60)
  // It may overtake everybody and cross the line itself.
  run(r,25,()=>{if(r.chaser&&!r.chaser.goneAt)place(r.chaser,r.chaser.s,4,chaserSpeed);places.push(r.place,...r.cars.map(c=>rank(r,c)));assert.equal(r.cars.length,5);assert.ok(!r.cars.includes(r.chaser)&&!r.rivals.includes(r.chaser));if(r.chaser)assert.equal(r.chaser.finishTime,null);return !r.done})
  assert.ok(r.done)
  return {places,times:r.cars.map(c=>c.finishTime),won:r.won,clock:r.clock,splits:r.splits,time:r.time}
 })
 assert.deepEqual(on,off)
 // Ahead of everybody, past the line, the race goes on.
 const r=scene(circuit,[{s:finish-60},{s:finish-50}]),p=out(r,r.player,finish-55)
 for(let i=0;i<20;i++){place(p,finish-1+i,5,chaserSpeed);step(r,0,tick)}
 assert.ok(!r.done&&p.finishTime===null&&rank(r,r.cars[1])===1)
})

both('its lights take turns every quarter of a second, and the warning follows them',circuit=>{
 for(let t=0;t<3;t+=.05)assert.equal(flash(t+1e-3),Math.floor((t+1e-3)/.25)%2?'blue':'red')
 const r=scene(circuit,[{s:300},{s:270},{s:500}]),[p,c,q]=r.cars,cop=out(r,c,270)
 assert.equal(beacon(r),flash(r.time-cop.born))
 const warned=()=>chaserWarning(r)?.strength||0
 const bystander=warned();cop.target=p;const hunted=warned();cop.target=q;cop.by=p;const own=warned()
 assert.ok(hunted>.7&&hunted>bystander&&bystander>own&&own>0)
 // Behind the player and within 45 metres, on the side where it is.
 cop.by=c;cop.target=p
 for(const [ds,seen] of [[-44,true],[-46,false],[3,false]]){cop.s=p.s+ds;assert.equal(!!warned(),seen,`${ds}`)}
 cop.s=p.s-20
 for(const x of [-4,4]){cop.x=x;assert.equal(Math.sign(chaserWarning(r).side),Math.sign(x))}
 p.respawnAt=30;assert.ok(!chaserWarning(r))
})

test('only the light bar changes when its lights take turns, and the tail lamps stay as they are',()=>{
 const {paints,lights:{red,blue,both:all}}=wagon,lum=c=>c[0]+c[1]+c[2],used=mesh=>new Set(mesh.data.filter((_,i)=>i%7===6))
 for(const set of [red,blue,all])assert.equal(set.length,paints.length)
 const flips=paints.map((_,i)=>i).filter(i=>red[i].join()!==blue[i].join())
 // Red is lit while blue is dark, and the other way round.
 assert.equal(flips.length,6)
 for(const i of flips){const [r,,b]=paints[i],[on,off]=r>b?[red,blue]:[blue,red];assert.ok(lum(on[i])>lum(off[i])+150);assert.equal(all[i].join(),on[i].join())}
 for(const [i,c] of paints.entries())if(!flips.includes(i))for(const set of [red,blue,all])assert.equal(set[i].join(),c.join())
 // They are on the roof alone.
 const {data}=wagon.shell
 for(const part of [wagon.nose,wagon.tail,wagon.hood,wagon.belly])for(const i of used(part))assert.ok(!flips.includes(i),`${i}`)
 for(let i=0;i<data.length;i+=7)if(flips.includes(data[i+6]))assert.ok(data[i+1]>1.3,`${data[i+1]}`)
})

both('CPU drivers go out of their way for the item, but not in first place or when they have it',circuit=>{
 // Another car is in between, so the way to the bubble costs a few metres. The leader has the
 // others a lap down, on the same spots of the road.
 const going=(side,{lead=false,change=()=>{}}={})=>{
  const at=bubbleRows[0]-80,down=lead?lapLength:0
  const r=scene(circuit,[{s:lead?at-1500:at+500},{s:at,x:-3*side,v:58},{s:at+8-down,x:-.4*side,v:53},{s:at-1600}],{bubbles:true}),[,q]=r.cars
  wake(q,3,seedFor(3,`collect:1:${bubbleRows[0]}`,true,circuit),circuit)
  r.bubbles=r.bubbles.filter(b=>b.s===bubbleRows[0]&&b.x===4.3*side)
  assert.equal(r.bubbles.length,1);assert.ok((rank(r,q)===1)===lead)
  change(r,q)
  return ponder(r,q).plan.kind==='collect'
 }
 for(const side of [-1,1]){
  assert.ok(going(side))
  assert.ok(!going(side,{lead:true}))
  assert.ok(!going(side,{change:(r,q)=>q.item='chaser'}))
  // Nor while there is one on the road that it can see.
  assert.ok(!going(side,{change:r=>out(r,r.cars[3],bubbleRows[0]+20,0)}))
 }
})

both('CPU drivers summon it when the leader is within reach, and make their mistakes with it',circuit=>{
 for(const level of [0,3]){
  // The driver of car 1 holds it, 40 metres behind the leader.
  const hold=(seed,{ahead=40,time=60,s=2*lapLength+100,...more}={})=>{
   const r=scene(circuit,[{s:s-300},{s,v:58,item:'chaser',itemAt:time-5,...more},{s:s+ahead,v:58}],{time}),[,q]=r.cars
   r.log=[];wake(q,level,seed,circuit);return [r,q]
  }
  const right=seedFor(level,'item:0',true,circuit),rash=seedFor(level,'item:0',false,circuit,p=>p<.5),slow=seedFor(level,'item:0',false,circuit,p=>p>.5)
  let [r,q]=hold(right);run(r,.6,()=>!r.chaser)
  assert.ok(r.chaser?.by===q&&!q.item);assert.ok(r.log.some(e=>e.action==='item'&&!e.mistake))
  // In first place it keeps it.
  ;[r,q]=hold(right,{ahead:-40});run(r,1);assert.ok(!r.chaser&&q.item)
  // Too far away, or too late for it to arrive.
  ;[r,q]=hold(right,{ahead:400});run(r,1);assert.ok(!r.chaser&&q.item)
  ;[r,q]=hold(right,{s:finish-200});run(r,1);assert.ok(!r.chaser&&q.item)
  // With the winner home, the next one ahead will do, and without one it keeps the item.
  for(const ahead of [40,-40]){
   ;[r,q]=hold(right,{ahead,s:2*lapLength+900});Object.assign(r.cars[3],{s:finish+200,finishTime:50,recorded:true});q.mind.seen.clear();wake(q,level,right,circuit)
   run(r,.6,()=>!r.chaser);assert.equal(r.chaser?.target??null,ahead>0?r.cars[2]:null,`${level} ${ahead}`);assert.equal(q.item,ahead>0?null:'chaser')
  }
  // Later in the race it is less picky.
  const far={ahead:75},early=hold(right,{...far,s:100}),late=hold(right,{...far,s:2*lapLength+1000})
  for(const [r] of [early,late])run(r,.6)
  assert.ok(!early[0].chaser&&late[0].chaser,`${level}`)
  // Wrong decisions: at a poor moment, or not at the good one.
  ;[r,q]=hold(rash,{ahead:400});run(r,1);assert.ok(r.chaser&&r.log.some(e=>e.action==='item'&&e.mistake))
  ;[r,q]=hold(slow);run(r,1);assert.ok(!r.chaser&&q.item&&r.log.some(e=>e.action==='hold item'&&e.mistake))
 }
 // Never together with a tap on the ultimate.
 let calls=0
 for(let seed=1;seed<=3;seed++){
  const r=field(circuit,3,seed)
  for(let i=0;i<50*hz;i++){
   const held=r.cars.find(c=>c.item),taps=r.cars.map(c=>[c.ultimateStart,c.warpedAt,c.canTeleport,r.missiles.length])
   step(r,0,tick)
   if(r.chaser&&held&&!held.item&&r.chaser.by===held){calls++;const k=r.cars.indexOf(held);assert.deepEqual([held.ultimateStart,held.warpedAt],taps[k].slice(0,2))}
  }
 }
 assert.ok(calls>2,`${calls}`)
})

both('CPU drivers give it room, and a leader does what it can to get away',circuit=>{
 // It comes down the lane of a driver who is not its target.
 const survive=(level,awake)=>{
  let n=0
  for(let seed=1;seed<=8;seed++){
   const x=[-2.5,0,2.5][seed%3],r=scene(circuit,[{s:0},{s:2*lapLength+500},{s:2*lapLength+100,x,v:57}]),[c,,q]=r.cars
   if(awake)wake(q,level,seed,circuit)
   const p=out(r,c,q.s-45,x),lane=keep(q)
   // Its own planner would go round, so hold it in its lane.
   run(r,5,()=>{if(!awake)lane();place(p,p.s,x,chaserSpeed);return !q.respawnAt&&p.s<q.s+15},[])
   n+=!q.respawnAt
  }
  return n
 }
 assert.equal(survive(3,false),0)
 const [easy,brutal]=[survive(0,true),survive(3,true)]
 assert.ok(easy>=4&&brutal>=7,`${easy} ${brutal}`)
 // The leader sees it coming: it knows what the danger is and uses what it has.
 const chased=(model,ds,home=false)=>{
  const s=2*lapLength+400,r=scene(circuit,[{s:s-400},{model,s,v:57,ultimateAt:0}]),[c,q,z]=r.cars
  if(home)Object.assign(z,{s:finish+300,finishTime:19,recorded:true})
  wake(q,3,seedFor(3,'power:0',true,circuit),circuit);out(r,c,s-ds);return ponder(r,q)
 }
 const seen=chased(gray,30);assert.equal(seen.threat?.kind,'chaser');assert.ok(seen.options.some(o=>/chaser/.test(o.hazard?.kind||o.why||'')||o.kind==='escape'),JSON.stringify(seen.options.map(o=>o.kind)))
 for(const model of [turtle,cloud,halo,violet])for(const home of [false,true]){
  // With the winner home, it is after the next one, who knows that just as well.
  assert.ok(chased(model,25,home).effects.some(e=>/Racer Chaser/.test(JSON.stringify([e.why,e.name,e.label]))),`${garage[model].name}`)
  assert.ok(!chased(model,300,home).effects.some(e=>/Racer Chaser/.test(JSON.stringify([e.why,e.name,e.label]))),`${garage[model].name}`)
 }
 // It gets further than a leader who sees nothing.
 const last=awake=>{
  let t=0
  for(let seed=1;seed<=4;seed++){
   const r=scene(circuit,[{s:0},{model:gray,s:400,v:58}]),[c,q]=r.cars
   if(awake)wake(q,3,seed,circuit)
   out(r,c,350);const since=r.time
   run(r,20,()=>!q.respawnAt&&!!r.chaser);t+=r.time-since
  }
  return t/4
 }
 const [blind,wary]=[last(false),last(true)];assert.ok(wary>blind+1.5,`${blind} ${wary}`)
})

both('drivers recognize a visible Racer Chaser bubble on a human or CPU rival',circuit=>{
 for(const level of [0,3])for(const s of [100,700,2*lapLength+300]){
  for(const holder of [null,0,2,3]){
   const r=scene(circuit,[{s:s-20,x:3},{s,v:57},{s:s+35,x:-3,v:57},{s:s-45,x:-1,v:58}],{bubbles:true}),[,q]=r.cars
   wake(q,level,5,circuit)
   if(holder!==null)Object.assign(r.cars[holder],{item:'chaser',itemAt:18})
   const w=ponder(r,q)
   const seen=w.others.filter(o=>o.item==='chaser').map(o=>r.cars.indexOf(o.car))
   assert.deepEqual(seen,holder===null?[]:[holder])
   assert.ok(!w.chaser,'a carried item is not an active pursuit')
  }
 }
})

both('the violet autopilot dodges it, and takes no notice of its own',circuit=>{
 for(const [s,v] of [[300,45],[1000,50]])for(const x of [-3,0,3]){
  // It is slower here than it ever is, so that the autopilot has to go round it.
  const r=scene(circuit,[{model:violet,s,x,v:66,ultimateStart:19,ultimateEnd:34},{s:-300},{s:s+400}]),[me,c]=r.cars,p=out(r,c,s+60,x)
  run(r,8,()=>{place(p,p.s,x,v);assert.ok(!me.respawnAt,`${s} ${x}`);return me.s<p.s+20},[])
  assert.ok(me.s>=p.s+20)
 }
 // The one that it summoned itself could just as well not be there.
 const [on,off]=[true,false].map(there=>{
  const r=scene(circuit,[{model:violet,s:300,v:66,ultimateStart:19,ultimateEnd:34},{s:420,v:60}]),[me]=r.cars
  if(there)out(r,me,330)
  run(r,2,()=>{},[keep(r.cars[1])]);return me
 })
 assert.ok(on.ultimateEnd&&Math.abs(on.s-off.s)<1e-9&&Math.abs(on.x-off.x)<1e-9)
})

both('the same seed still gives the same race',circuit=>{
 const go=()=>{
  const r=field(circuit,2,6),trail=[];r.log=[];let summoned=0
  // Keep the replay independent of garage length and unseeded oil shapes.
  const lineup=[box,hotrod,clock,named('tusked six-wheeler'),named('Gobbler')]
  r.cars.forEach((c,i)=>seat(c,lineup[i]))
  for(let i=0;i<70*hz;i++){const was=r.chaser;step(r,0,tick);summoned+=!was&&!!r.chaser;if(i%60===0)trail.push(...r.cars.map(c=>[c.s,c.x,c.item]),r.chaser&&[r.chaser.s,r.chaser.x])}
  return {summoned,trail:JSON.stringify(trail),log:JSON.stringify(r.log.map(({time,action,why})=>[time,action,why]))}
 }
 const [a,b]=[go(),go()]
 assert.ok(a.summoned>0);assert.deepEqual(a,b)
})
