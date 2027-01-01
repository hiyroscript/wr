// How the CPU drivers think: how often they are right, that they treat everybody alike,
// what they know about the race and what they do about it. The balance over whole races
// is measured by tests/balance.cjs, which takes a few minutes.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html,garage,named,game}=require('./race.cjs')
const {intelligence,soundBelow,isSound,brief,mind,judge,ponder,rank,odds,line,cornerAhead,road,gap,step,seat,newRace,activateUltimate,tapAgain,cooldownLeft,onFire,shielded,inBloom,inDrain,onAutopilot,steered,pierced,teleportDistance,ultimateDuration,cooldown,blinkTime,topSpeed,boosted,burn,laps,lapLength,finish}=game
const coupe=named('red coupe'),halo=named('black hoop-wing car'),truck=named('flower monster truck'),turtle=named('turtle car'),raider=named('armoured muscle car'),cloud=named('cloud car'),gray=named('graphite sports car'),box=named('cardboard box car'),hotrod=named('blue hot rod'),clock=named('flying clock car'),tusker=named('tusked six-wheeler'),gobbler=named('Gobbler')
const levels=[0,1,2,3],easy=0,brutal=3,wall=8.22
const wide=i=>garage[i].hitbox.wide

// Put car C on the road at S, pointing along it.
function place(c,s,x=c.x,v=c.v){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle,course:angle,view:angle,lock:0,yaw:0,slip:0})
}
// Up to four cars at the given places, with nobody behind the wheel yet. They drive straight
// on until they get other INPUT, and never use an ultimate. Cars that are not given are
// far away, and the fifth always is. HUMAN says which of them the player drives.
function scene(spots,{time=80,human=0,order=[0,1,2,3]}={}){
 const r=newRace({level:brutal,seed:1})
 r.time=time
 for(const i of [...order,4]){
  const {model=truck,s,x=0,v=58,...more}=spots[i]||{s:Math.min(...spots.map(q=>q.s))-900-60*i}
  const c=r.cars[i<4?order.indexOf(i):4]
  seat(c,model)
  Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 }
 r.player=r.cars[order.indexOf(human)]
 r.rivals=r.cars.filter(c=>c!==r.player)
 return r
}
// Give the driver of car C a mind, which sees the road for the first time.
function wake(c,level=brutal,seed=1){
 c.mind=mind(intelligence[level].units,seed)
 return c
}
// The ultimate of car C is running already, with LEFT seconds to go.
function start(r,c,left=ultimateDuration){
 c.ultimateAt=0;activateUltimate(r,c);c.ultimateEnd=r.time+left
 return c
}
function drive(r,seconds,each=()=>{},hz=120){
 for(let i=0;i<Math.round(seconds*hz);i++){step(r,0,1/hz);if(each(r)===false)break}
 return r
}
// The driver that the brief calls basic: straight back to the middle, and nothing else.
const basic=p=>{const drift=p.x+.5*p.v*Math.sin(p.course-road(p.s).angle);return Math.abs(drift)>1?-Math.sign(drift):0}
// A square puddle of a known size, 2.2 metres wide.
const pour=(r,s,x)=>r.puddles.push({s,x,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]]]})
// The first seed whose driver gets KEY right or wrong the first time that it comes up.
function seedFor(level,key,sound){
 for(let seed=1;;seed++)if(judge(mind(intelligence[level].units,seed),key,0).sound===sound)return seed
}
// A straight with nothing but road for 300 metres, on any lap.
const straight=100,last=2*lapLength+straight

test('every level is exactly a tenth smarter than the one before',()=>{
 assert.deepEqual(intelligence.map(l=>l.name),['Easy','Medium','Hard','Brutal'])
 assert.deepEqual(intelligence.map(l=>l.units),[1000,1100,1210,1331])
 intelligence.slice(1).forEach(({units},i)=>assert.equal(10*units,11*intelligence[i].units))
 // The chance of a sound decision follows it without any rounding.
 assert.deepEqual(intelligence.map(l=>soundBelow(l.units)),[72000,79200,87120,95832])
 for(const {units} of intelligence){
  const limit=soundBelow(units)
  assert.ok(isSound(units,0)&&isSound(units,limit-1)&&!isSound(units,limit)&&!isSound(units,99999))
 }
 // So do the other two traits: how far ahead a driver looks, and how fast it reacts.
 for(const {units} of intelligence){
  const m=mind(units,1),S=units/1000
  assert.ok(Math.abs(m.far-1.2*S)<1e-12&&Math.abs(m.lag-.24/S)<1e-12)
 }
})

test('on Kumo every level starts lower by the same share, and the steps between them stay the same',()=>{
 const limits=intelligence.map(l=>soundBelow(l.units,'kumo'))
 assert.deepEqual(limits,[65000,71500,78650,86515])
 limits.slice(1).forEach((limit,i)=>assert.equal(10*limit,11*limits[i]))
 for(const level of levels){
  const {units}=intelligence[level],S=65/72*units/1000
  const [city,kumo]=['city','kumo'].map(circuit=>newRace({circuit,level,seed:3}).rivals.map(c=>c.mind))
  assert.ok(isSound(units,limits[level]-1,'kumo')&&!isSound(units,limits[level],'kumo'))
  for(const m of city)assert.ok(m.limit===soundBelow(units)&&m.far===mind(units,1).far)
  for(const m of kumo){
   assert.ok(m.units===units&&m.limit===limits[level])
   assert.ok(Math.abs(m.far-1.2*S)<1e-12&&Math.abs(m.lag-.24/S)<1e-12&&Math.abs(m.doubt-(1-.72*S))<1e-12)
  }
  // It is the limit of the track that decides.
  let sound=0
  for(let i=0;i<4000;i++)sound+=judge(kumo[0],'chance '+i,0).sound
  assert.ok(Math.abs(sound/4000-limits[level]/1e5)<.02,String(sound))
 }
 newRace()
})

test('the same opportunities get the same draws on every level, and the right share is sound',()=>{
 const n=4000,seen=levels.map(level=>{
  const m=mind(intelligence[level].units,77)
  return Array.from({length:n},(_,i)=>judge(m,'chance '+i,0))
 })
 for(let i=0;i<n;i++){
  assert.ok(seen.every(l=>l[i].draw===seen[0][i].draw&&Number.isInteger(l[i].draw)&&l[i].draw>=0&&l[i].draw<1e5))
  // Whatever a driver gets right, every smarter one does too.
  for(const level of [1,2,3])assert.ok(!seen[level-1][i].sound||seen[level][i].sound)
 }
 levels.forEach(level=>{
  const share=seen[level].filter(c=>c.sound).length/n
  assert.ok(Math.abs(share-soundBelow(intelligence[level].units)/1e5)<.02,`${intelligence[level].name} ${share}`)
 })
})

test('an opportunity is decided once, however often the driver looks at it',()=>{
 for(const every of [1/960,.1,1]){
  const m=mind(1000,5),first=judge(m,'pass',10)
  for(let now=10;now<30;now+=every)assert.equal(judge(m,'pass',now),first)
  // It only counts as a new one after it has been gone for a while.
  assert.equal(judge(m,'pass',31.5),first)
  assert.notEqual(judge(m,'pass',35),first)
  assert.equal(m.counts.pass,2)
 }
})

test('a missed opening stays missed for as long as it lasts',()=>{
 // The hot rod has somebody right in its sights, and nothing else going on.
 const key='start:has a clear shot:bloom'
 for(const sound of [true,false]){
  const r=scene([{s:last+60,v:55},{model:hotrod,s:last,v:55,ultimateAt:0}])
  const c=wake(r.cars[1],easy,seedFor(easy,key,sound))
  r.log=[]
  let used=0
  drive(r,2,()=>{place(r.cars[0],c.s+60,0,55);place(c,c.s,0,c.v);used||=c.ultimateEnd})
  assert.equal(!!used,sound)
  assert.equal(c.mind.counts[key],1,'one draw in two seconds')
  if(!sound)assert.ok(r.log.some(e=>e.car===c&&e.mistake==='hesitates over the ultimate'))
 }
})

test('a level changes nobody’s car, and every rival gets the same one',()=>{
 const plain=c=>{const {mind,...rest}=c;return rest}
 const [a,b]=[0,3].map(level=>brief(newRace({seed:9}),level))
 assert.deepEqual(a.cars.map(plain),b.cars.map(plain))
 assert.ok(a.rivals.every(c=>c.mind.units===1000)&&b.rivals.every(c=>c.mind.units===1331)&&!a.player.mind&&!b.player.mind)
 // The same controls take it to the same place.
 const run=level=>{
  const r=brief(newRace({seed:9}),level);r.time=0
  r.cars.forEach((c,i)=>{seat(c,gray+i);c.input={turn:0,boost:true};c.mind=null})
  drive(r,8)
  return r.cars.map(plain)
 }
 assert.deepEqual(run(0),run(3))
 // The page never lets the level near the physics.
 const brain=html.indexOf('// CPU Intelligence. These whole numbers'),handling=html.indexOf('// Kart handling.')
 assert.ok(brain>0&&handling>brain)
 const cars=html.slice(html.indexOf('modules.race='),brain)+html.slice(handling,html.indexOf('modules.motor='))
 assert.doesNotMatch(cars,/units|\.level|wit\(|doubt|nerve/)
 // Nothing is left of the old drivers, who swung from side to side by a phase.
 assert.doesNotMatch(html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor=')),/\b(pilot|tempted|inSights|command|patience)\b|\bc\.phase\b|phase:Math/)
})

test('a race can be started without a word, and then the rivals are on Easy',()=>{
 const r=newRace()
 assert.ok(r.level===0&&r.rivals.length===4&&r.rivals.every(c=>c.mind.units===1000))
 assert.equal(new Set(r.rivals.map(c=>c.mind.seed)).size,4,'each with a head of its own')
 assert.equal(newRace({level:3}).rivals[3].mind.units,1331)
})

test('nobody thinks before GO, and a race that stands still goes nowhere',()=>{
 const r=newRace({level:2,seed:3})
 r.cars.forEach((c,i)=>seat(c,i))
 const blank=r.rivals.map(c=>structuredClone({...c.mind,seen:[...c.mind.seen],calls:[...c.mind.calls]}))
 drive(r,2.9)
 r.rivals.forEach((c,i)=>assert.deepEqual({...c.mind,seen:[...c.mind.seen],calls:[...c.mind.calls]},blank[i]))
 // Asking what they think does not change what they do either.
 const run=ask=>{
  const r=newRace({level:2,seed:3});r.cars.forEach((c,i)=>seat(c,i))
  if(ask)r.log=[]
  drive(r,25,()=>{if(ask&&Math.random()<.02)for(const c of r.rivals)ponder(r,c)})
  return r.cars.map(c=>[c.s,c.x,c.v,c.fuel])
 }
 assert.deepEqual(run(true),run(false))
})

// The last lap of the brief: a gray car leads with its oil ready, somebody is right
// behind it and faster, and two others are far away.
function finale({human=2,shield=0,order}={}){
 const r=scene([{model:gray,s:last,v:54,ultimateAt:0},{model:shield?turtle:truck,s:last-14,v:60},{model:clock,s:last-90,x:3.5,v:55},{model:hotrod,s:last-260,v:55}],{human,order,time:140})
 const at=i=>r.cars[(order||[0,1,2,3]).indexOf(i)]
 if(shield)start(r,at(1),shield)
 return {r,lead:wake(at(0)),near:at(1),far:at(2),back:at(3)}
}

test('on the last lap the leader defends against the car right behind it, whoever that is',()=>{
 const it=finale(),p=ponder(it.r,it.lead)
 assert.ok(p.lap===3&&p.rank===1&&p.left<65)
 assert.ok(p.threat.kind==='challenger'&&p.threat.car===it.near)
 const oil=p.effects.find(e=>e.why==='oil in the path of the car behind')
 assert.ok(oil.target===it.near&&oil.worth>5&&p.tap==='start')
 assert.ok(!p.effects.some(e=>e.target===it.far))
 // It really does it, by the usual rules, and says why.
 it.r.log=[]
 drive(it.r,.5,()=>!it.lead.ultimateEnd)
 const entry=it.r.log.find(e=>e.action==='ultimate')
 assert.ok(it.lead.ultimateEnd&&it.r.puddles.length===1)
 assert.ok(entry.car===it.lead&&entry.target===it.near&&entry.threat.car===it.near&&entry.why==='oil in the path of the car behind')
 // The same again with the human as the challenger: nothing is any different.
 const other=finale({human:1}),q=ponder(other.r,other.lead)
 assert.ok(other.r.player===other.near&&it.r.player===it.far)
 const facts=(p,cars)=>({tap:p.tap,ask:p.ask,speed:p.speed,threat:{...p.threat,car:cars.indexOf(p.threat.car)},effects:p.effects.map(e=>({...e,target:cars.indexOf(e.target)})),options:p.options.map(o=>[o.kind,o.side,o.score,cars.indexOf(o.target?.car)])})
 assert.deepEqual(facts(q,other.r.cars),facts(p,it.r.cars))
})

test('there is no point in sabotaging a challenger whose shield outlasts the encounter',()=>{
 const safe=finale({shield:15}),p=ponder(safe.r,safe.lead)
 assert.equal(p.threat.car,safe.near)
 assert.ok(!p.effects.some(e=>e.target===safe.near),'no oil for a shield')
 assert.ok(p.speed>5,'the speed is worth as much as ever')
 assert.equal(p.tap,null)
 // It keeps the oil until it does some good again, and then it does not wait.
 const {r,lead,near}=safe,spots=r.cars.map(c=>[c.s,c.x]),end=near.ultimateEnd
 drive(r,16,()=>{r.cars.forEach((c,i)=>place(c,spots[i][0]+57*(r.time-140),spots[i][1],57));return !lead.ultimateEnd})
 assert.ok(lead.ultimateEnd&&lead.ultimateStart>end-.5&&lead.ultimateStart<end+1,`${lead.ultimateStart-end}`)
})

test('it makes no difference who is human or in which order the cars are listed',()=>{
 const orders=[]
 const permute=(left,done=[])=>left.length?left.forEach((v,i)=>permute(left.filter((_,j)=>j!==i),[...done,v])):orders.push(done)
 permute([0,1,2,3])
 // A crowd in the last bends: a fire behind, a slow car ahead and another alongside.
 const spots=[{model:box,s:last,v:59,ultimateAt:0},{model:coupe,s:last-16,x:1,v:64},{model:truck,s:last+11,x:-.6,v:55},{model:gray,s:last+1,x:4.4,v:60}]
 const facts=(r,at)=>{
  const c=wake(at(0),2,41),name=q=>q?garage[q.model].name:null,p=ponder(r,c)
  return {tap:p.tap,ask:p.ask,threat:{...p.threat,car:name(p.threat?.car)},plan:[p.plan.kind,p.plan.side,p.plan.lane,name(p.plan.target?.car)],options:p.options.map(o=>[o.kind,o.side,o.score,name(o.target?.car)]),effects:p.effects.map(e=>[e.why,e.worth,name(e.target)]),burn:!!p.burn}
 }
 let expected
 for(const order of orders)for(const human of [1,2,3]){
  const r=scene(spots,{order,human}),at=i=>r.cars[order.indexOf(i)]
  start(r,at(1),9)
  const seen=facts(r,at)
  expected??=seen
  assert.deepEqual(seen,expected)
 }
 assert.ok(expected.threat.car==='red coupe')
})

test('two equally good targets are told apart by where they are, not by who they are',()=>{
 for(const human of [1,2]){
  const r=scene([{model:coupe,s:last,ultimateAt:0},{s:last+20,x:-2.6,v:55},{s:last+20,x:2.6,v:55}],{human}),c=wake(r.cars[0]),p=ponder(r,c)
  const [a,b]=[1,2].map(i=>p.effects.find(e=>e.target===r.cars[i]).worth)
  assert.ok(Math.abs(a-b)<1e-9)
  // The first in the list from left to right, whichever of them is human.
  assert.equal(p.effects[0].target,r.cars[1])
 }
})

test('two CPU cars fight over a place while the player is half a lap away',()=>{
 let passed=0,fought=0
 for(const seed of [1,2,3,4,5,6]){
  // The one in front has just emptied its tank.
  const r=scene([{model:clock,s:last-1500,v:55},{model:truck,s:last,v:56,fuel:0,spent:true},{model:halo,s:last-13,x:.4,v:60}])
  const [,a,b]=r.cars
  wake(a,brutal,seed);wake(b,brutal,seed+50);r.log=[]
  drive(r,9,()=>assert.ok(!a.respawnAt&&!b.respawnAt))
  if(b.s>a.s)passed++
  const about=r.log.filter(e=>e.target===(e.car===a?b:a))
  if(about.some(e=>e.plan==='pass'||e.plan==='switch'))fought++
  assert.ok(!r.log.some(e=>e.target===r.player))
 }
 assert.ok(passed>=4&&fought>=5,`passed ${passed}, fought ${fought}`)
})

test('leaving the human alone is right when somebody else decides the race',()=>{
 // The human is close, but a lap down. The one to beat is the CPU car ahead.
 const r=scene([{model:truck,s:last-lapLength-20,v:50},{model:hotrod,s:last,ultimateAt:0},{model:box,s:last+45,v:58}],{time:140})
 const c=wake(r.cars[1]),p=ponder(r,c)
 assert.equal(p.effects[0].target,r.cars[2])
 assert.ok(!p.effects.some(e=>e.target===r.player&&e.worth>.2*p.effects[0].worth))
 const out=new Set()
 drive(r,7,()=>r.cars.forEach(q=>q.respawnAt&&out.add(q)))
 assert.deepEqual([...out],[r.cars[2]])
})

test('drivers know the lap, the places and how far it is, from the grid to the finish',()=>{
 const grid=newRace({seed:1});grid.time=.01;grid.cars.forEach((c,i)=>seat(c,i))
 const at=ponder(grid,grid.rivals[0])
 assert.ok(grid.rivals[0].s<0&&at.lap===1&&at.left>170)
 for(const [s,lap] of [[-10,1],[10,1],[lapLength-1,1],[lapLength+1,2],[2*lapLength+1,3],[finish-1,3]]){
  const r=scene([{s:s+40},{s},{s:s-50}])
  assert.ok(ponder(r,wake(r.cars[1])).lap===lap&&ponder(r,wake(r.cars[1])).rank===2,String(s))
 }
 // Cars on other laps are near on the road and far away in the race.
 const lapped=scene([{s:20+lapLength},{s:lapLength-10},{s:20}]),p=ponder(lapped,wake(lapped.cars[1]))
 const [ahead,slow]=[0,2].map(i=>p.others.find(q=>q.car===lapped.cars[i]))
 assert.ok(Math.abs(ahead.ds-30)<.5&&Math.abs(slow.ds-30)<.5)
 assert.ok(p.rank===2&&slow.lead>lapLength-40&&ahead.lead<0)
 // Whoever has crossed the line stays ahead of everybody who has not.
 const end=scene([{s:finish+40},{s:finish-30},{s:finish+60}])
 Object.assign(end.cars[0],{finishTime:178,recorded:true});Object.assign(end.cars[2],{finishTime:177,recorded:true})
 const q=ponder(end,wake(end.cars[1]))
 assert.ok(q.rank===3&&q.others.filter(o=>o.done).every(o=>o.odds===0))
 assert.deepEqual(end.cars.slice(0,3).map(c=>rank(end,c)),[2,3,1])
 // A wreck keeps its place until somebody drives past it.
 const out=scene([{s:last+90,respawnAt:81,v:0},{s:last}])
 assert.equal(ponder(out,wake(out.cars[1])).rank,2)
})

test('the same gap matters far more in the final sprint than on the first lap',()=>{
 const early=scene([{s:straight+10},{model:hotrod,s:straight,ultimateAt:0}]),late=scene([{s:finish-590},{model:hotrod,s:finish-600,ultimateAt:0}],{time:170})
 const [a,b]=[early,late].map(r=>ponder(r,wake(r.cars[1])))
 assert.ok(b.view.metre>2.5*a.view.metre)
 assert.ok(odds(10,170)<.6&&odds(10,2.6)>.85&&odds(0,50)===.5)
 // And with no time left to wait it takes whatever it can get.
 assert.ok(a.ask>0&&b.ask===0&&b.slack===0)
})

test('a jump over the stripe counts as distance, not as a lost lap',()=>{
 const r=scene([{model:truck,s:lapLength+80},{model:halo,s:lapLength-15}]),c=wake(r.cars[1])
 start(r,c,8)
 const before=rank(r,c)
 activateUltimate(r,c)
 const p=ponder(r,c)
 assert.ok(c.s===lapLength+15&&p.lap===2&&p.rank===before&&Math.abs(p.others[0].lead+65)<.5)
})

test('a narrow car sees a gap where a wide one stays behind',()=>{
 // Two cars side by side leave room for a car of up to 2.4 metres.
 const run=(model,shield)=>{
  const r=scene([{model:truck,s:last+13,x:-1.45-wide(truck),v:50},{model,s:last,v:60},{model:truck,s:last+13,x:1.45+wide(truck),v:50}]),c=r.cars[1]
  if(shield)start(r,c)
  wake(c)
  return {p:ponder(r,c),r,c}
 }
 const thin=garage.map((_,i)=>i).sort((a,b)=>wide(a)-wide(b))[0]
 const go=run(thin)
 assert.ok(['line','hold','pass'].includes(go.p.plan.kind)&&go.p.plan.risk<4&&Math.abs(go.p.plan.lane)<.8,'straight through')
 const big=run(turtle,true)
 assert.ok(big.p.options.filter(o=>Math.abs(o.lane)<.8).every(o=>o.risk>go.p.plan.risk+3),'not with the shield up')
})

test('a car that stands across the road takes up more of it',()=>{
 const [along,across]=[0,.5].map(tilt=>{
  // There is a hand's breadth between them as long as both point down the road.
  const r=scene([{s:last+22,x:2*wide(truck)+.7,v:30},{s:last,v:55}])
  r.cars[0].heading+=tilt
  return ponder(r,wake(r.cars[1])).options.find(o=>o.kind==='hold').risk
 })
 assert.ok(along<3&&across>along+3,`${along} ${across}`)
})

test('with every way blocked a driver waits, and it goes as soon as there is room',()=>{
 const r=scene([{s:last+16,x:-4.6,v:50},{s:last,x:0,v:58},{s:last+16,x:0,v:50},{s:last+16,x:4.6,v:50}]),c=wake(r.cars[1])
 let least=99
 r.log=[]
 drive(r,3,()=>{r.cars.forEach((q,i)=>{if(q!==c)place(q,q.s,[-4.6,0,0,4.6,0][i],50)});least=Math.min(least,gap(r.cars[2],c));assert.ok(!Object.entries(r.contacts).some(([k,t])=>t===.35&&least>4.6))})
 assert.ok(c.s<r.cars[2].s&&Math.abs(c.v-50)<8,'it is still behind them')
 // One of them drops back.
 drive(r,7,()=>{r.cars.forEach((q,i)=>{if(q!==c)place(q,q.s,[-4.6,0,0,4.6][i],i===3?42:50)})})
 assert.ok(c.s>r.cars[2].s,'through the gap')
})

test('a door that closes halfway through a pass makes the driver think again',()=>{
 let aborted=0,touched=0,runs=0,steps=0
 for(let seed=1;seed<=8;seed++)for(const side of [-1,1]){
  const at=lapLength+60*seed,r=scene([{model:truck,s:at+17,x:line(at+40)+side*.3,v:52},{model:halo,s:at,x:line(at),v:61}],{human:3}),[q,c]=r.cars
  wake(c,brutal,seed);r.log=[];runs++
  drive(r,2.5,()=>{
   // It moves over as soon as the other one shows its nose, and lifts so as to block it.
   const near=gap(q,c),{angle,k}=road(q.s),to=near<14&&near>3?c.x:q.x
   q.input={turn:Math.max(-1,Math.min(1,k*q.v/.7+5*((to-q.x)/(.6*q.v)-Math.sin(q.course-angle)))),brake:q.v>53}
   if(near<14&&near>3)steps++
   if(r.contacts[1]===.35)touched++
  })
  const plans=r.log.filter(e=>e.action==='plan'&&e.car===c)
  if(plans.some((e,i)=>i&&e.abort&&['pass','switch'].includes(plans[i-1].plan)))aborted++
 }
 assert.ok(aborted>=5&&touched<.25*steps,`${aborted} of ${runs} aborted, ${touched} of ${steps} steps in contact`)
})

test('a faster car behind is noticed, and only somebody in reach is held up',()=>{
 const cover=(ds,v,x)=>{
  const r=scene([{s:last-ds,x,v},{s:last,v:57}],{time:150}),p=ponder(r,wake(r.cars[1]))
  return {p,blocks:p.options.some(o=>o.kind==='cover')}
 }
 const near=cover(14,62,2)
 assert.ok(near.blocks&&near.p.threat.kind==='challenger')
 assert.ok(!cover(14,54,2).blocks,'it is not coming closer')
 assert.ok(!cover(60,62,2).blocks,'too far away')
 assert.ok(!cover(2,62,3.5).blocks,'never on a car that is alongside')
})

test('oil in the way is driven round, and oil beside the tyres is left alone',()=>{
 const plan=(x,model=truck)=>{
  const r=scene([{s:last+600},{model,s:last,v:58}]),c=r.cars[1]
  c.x=line(last);pour(r,last+80,line(last+80)+x)
  wake(c)
  return {r,c,p:ponder(r,c)}
 }
 const hit=plan(0)
 assert.ok(hit.p.plan.kind==='dodge'&&hit.p.threat.kind==='oil')
 drive(hit.r,1.7)
 assert.ok(hit.c.s>last+84&&!hit.c.slick)
 const tread=Math.max(...garage[truck].hitbox.tread.map(q=>q[0])),miss=plan(-1.1-tread-.4)
 assert.ok(miss.p.plan.kind!=='dodge'&&miss.p.threat?.kind!=='oil')
 drive(miss.r,1.7)
 assert.ok(!miss.c.slick&&Math.abs(miss.c.x-line(miss.c.s))<1)
 // With a shield it is worth nothing to go round it.
 const safe=plan(0,turtle);start(safe.r,safe.c)
 assert.notEqual(ponder(safe.r,safe.c).plan.kind,'dodge')
})

test('smart drivers get round most oil and swords, and fewer of them end up on one',()=>{
 let n=0
 const caught=[easy,brutal].map(level=>{
  let hits=0;n=0
  for(let i=0;i<150;i++)for(const ahead of [100,108]){
   // Somebody else got away from this one. It lies exactly where the next car is going,
   // with room on both sides, and turns up when that is a good second away.
   const s=lapLength+12*i,at=s+ahead
   if(Math.abs(line(at))>2)continue
   const run=trap=>{
    const r=scene([{model:clock,s:s-60,v:55},{model:box,s,v:60,x:line(s)}]),[me,c]=r.cars
    start(r,me);wake(c,level,i+1);drive(r,.5)
    if(trap)trap(r,me)
    let x
    drive(r,1.7,()=>{if(x===undefined&&c.s>=at)x=c.x})
    return {r,c,x}
   }
   const {x}=run()
   for(const trap of [(r,me)=>r.sword={by:me,s:at,x,turn:0,born:r.time-1,holder:null,takenAt:0,stuck:false,spent:false,goneAt:0},r=>pour(r,at,x)]){
    const {r,c}=run(trap);n++
    if(c.slick||r.sword?.holder===c)hits++
   }
  }
  return hits
 })
 assert.ok(n>30&&caught[1]<.6*caught[0]&&caught[1]<.15*n,`${caught} of ${n}`)
})

test('flowers hide the traffic further away, and it comes back into view behind them',()=>{
 const r=scene([{model:truck,s:last+9,x:3,v:58},{model:coupe,s:last,v:58},{model:box,s:last+34,v:52}]),[pink,c,box_]=r.cars
 wake(c)
 drive(r,.5)
 const spot=()=>ponder(r,c).others.find(q=>q.car===box_)
 assert.ok(spot().conf>.9)
 start(r,pink)
 drive(r,1.2,()=>place(pink,c.s+8,3,c.v))
 assert.ok(inBloom(r,c)&&spot().conf<.75&&ponder(r,c).view.m.fog)
 // It only remembers where that car was going.
 assert.ok(Math.abs(spot().ds-gap(box_,c))<4)
 drive(r,.6,()=>place(pink,c.s+40,3,c.v))
 assert.ok(!inBloom(r,c)&&spot().conf>.9)
})

test('nobody can see the keys, the tank or the plan of anybody else',()=>{
 const r=scene([{s:last+12,v:55},{model:halo,s:last}]),c=wake(r.cars[1])
 wake(r.cars[0])
 const secret=['mind','plan','input','fuel','spent','boostHeld','lock','steer','ultimateAt','think']
 const watched=new Proxy(r.cars[0],{get(q,key){
  if(secret.includes(key)&&watching)seen.add(key)
  return q[key]
 }}),seen=new Set()
 let watching=false
 r.cars[0]=watched;if(r.player===r.cars[0])r.player=watched
 // The rules that both of them live by are free to look.
 watching=true
 ponder(r,c)
 watching=false
 assert.deepEqual([...seen],[])
 // What is left in the tank comes from watching the flame.
 const race=scene([{s:last+12,v:58},{model:halo,s:last}],{human:3}),d=wake(race.cars[1])
 race.cars[0].input={boost:true}
 drive(race,2)
 const guess=ponder(race,d).others.find(q=>q.car===race.cars[0])
 assert.ok(guess.boost&&Math.abs(guess.fuel-race.cars[0].fuel)<.08)
 // And the charge from when the last ultimate ended.
 const e=scene([{s:last+12,v:58},{model:halo,s:last}]),f=wake(e.cars[1])
 start(e,e.cars[0],.5)
 drive(e,2)
 const q=ponder(e,f).others.find(q=>q.car===e.cars[0])
 assert.ok(!q.active&&Math.abs(q.ready-e.cars[0].ultimateAt)<.2)
})

test('everybody gets off the rail and back up to speed, whatever the level',()=>{
 for(const level of levels)for(const side of [-1,1]){
  const r=scene([{s:last+900},{s:last}]),c=wake(r.cars[1],level,level+1)
  Object.assign(c,{x:side*7,v:0});c.heading=c.course=road(c.s).angle+side*1.2
  drive(r,5)
  assert.ok(!c.blocked&&Math.abs(c.x)<6&&c.v>35,`${level} ${side}: ${c.x} ${c.v}`)
 }
 // A wreck that stands in the way holds nobody up for long.
 for(const seed of [1,2,3,4]){
  const r=scene([{s:last+6.5,v:0},{s:last,v:0}]),c=wake(r.cars[1],easy,seed)
  drive(r,8,()=>place(r.cars[0],last+6.5,0,0))
  assert.ok(c.s>last+20,`seed ${seed} got to ${c.s-last}`)
 }
})

test('a wreck wipes the driver’s plans but not its skill, its charge or its tank',()=>{
 const r=scene([{s:last-9,model:coupe,v:66},{model:hotrod,s:last,v:50}]),[red,c]=r.cars
 wake(c,2,7);c.fuel=.4;c.ultimateAt=95
 drive(r,.5)
 assert.ok(c.mind.plan)
 start(r,red)
 drive(r,2,()=>!c.respawnAt)
 assert.ok(c.respawnAt&&!c.mind.plan&&!c.mind.burn&&c.mind.units===1210&&c.mind.seed===7&&c.ultimateAt===95)
 drive(r,1.1)
 assert.ok(!c.respawnAt&&c.blinkEnd&&c.mind.plan&&c.mind.units===1210)
 drive(r,3)
 assert.ok(c.v>40&&!c.blocked)
 // The same goes for a driver who is given another car.
 seat(c,gray)
 ponder(r,c)
 step(r,0,1/120)
 assert.ok(c.mind.model===gray&&c.mind.units===1210)
})

// A driver with a charged ultimate and one other car. Returns what it makes of it.
function choice(model,other,{ds=16,active=0,v=57,x=0,mine={},time=80,s=last,level=brutal,seed=1}={}){
 const r=scene([{model:other,s:s+ds,x,v},{model,s,v:58,ultimateAt:0,...mine}],{time}),[q,c]=r.cars
 if(active)start(r,q,active)
 wake(c,level,seed)
 return {r,q,c,p:ponder(r,c)}
}

test('every ultimate has a moment that is worth it and one that is not',()=>{
 const cases=[
  // model, what makes it worth it, and what speaks against it
  [coupe,'catches the car ahead',[truck,{ds:15,s:straight}],[turtle,{ds:15,active:15,s:straight}]],
  [halo,'lines up a landing',[truck,{ds:32}],[truck,{ds:-60}]],
  [truck,'blinds whoever is near',[box,{ds:7}],[cloud,{ds:7,active:15}]],
  [turtle,'gets away from the fire',[coupe,{ds:-10,v:66,active:15}],[truck,{ds:-10,v:57}]],
  [cloud,'gets away from the fire',[coupe,{ds:-10,v:66,active:15}],[truck,{ds:-60,v:57}]],
  [raider,'finds the way through traffic',[truck,{ds:12,v:52,s:straight}],[truck,{ds:-90}]],
  [gray,'oil in the path of the car behind',[truck,{ds:-15,v:62}],[truck,{ds:15}]],
  [box,'drains whoever is near',[truck,{ds:7}],[turtle,{ds:7,active:15}]],
  [hotrod,'has a clear shot',[truck,{ds:60}],[coupe,{ds:60,active:15}]],
  [clock,'a sword in the way of the car ahead',[hotrod,{ds:20,active:15}],[raider,{ds:20,active:15}]],
  [gobbler,'swallows the car ahead',[truck,{ds:10,s:straight}],[turtle,{ds:10,active:15,s:straight}]],
  [tusker,'rams the car ahead',[truck,{ds:10,s:straight}],[turtle,{ds:10,active:15,s:straight}]],
 ]
 assert.equal(cases.length,garage.length)
 for(const [model,why,[a,good],[b,bad]] of cases){
  const name=garage[model].name,yes=choice(model,a,good),no=choice(model,b,bad)
  assert.ok(yes.p.effects.some(e=>e.why===why&&e.target===(yes.q)),`${name}: ${why}`)
  assert.equal(yes.p.tap,'start',name)
  assert.equal(no.p.tap,null,name+' waits')
  assert.ok(!no.p.effects.some(e=>e.why===why),name+' has no reason')
  // What it does is what it thought, by the rules that hold for the player.
  drive(yes.r,.35,()=>!yes.c.ultimateEnd)
  assert.ok(yes.c.ultimateEnd>0,name)
 }
})

test('nobody starts an ultimate before it is charged, and nobody lets the last one go to waste',()=>{
 for(const model of garage.keys()){
  const {r,c}=choice(model,truck,{ds:18,mine:{ultimateAt:80.5}})
  drive(r,.45)
  assert.ok(!c.ultimateEnd&&cooldownLeft(r,c)>0)
  // With nobody around it still uses the speed while there is time to.
  const alone=scene([{s:finish-3000},{model,s:finish-1100,v:58,ultimateAt:0}],{time:160}),d=wake(alone.cars[1],brutal,3)
  drive(alone,5)
  assert.ok(d.ultimateEnd||d.ultimateAt>160,garage[model].name)
 }
})

test('the two taps are two decisions, never in the same moment',()=>{
 for(const [model,other,spot] of [[halo,truck,{ds:33,v:57}],[hotrod,truck,{ds:55}],[clock,hotrod,{ds:20}]]){
  const {r,q,c}=choice(model,other,spot)
  if(model===clock)start(r,q)
  r.log=[]
  let first=0,second=0
  drive(r,14,()=>{
   if(c.ultimateEnd&&!first)first=r.time
   if(first&&!second&&!tapAgain(r,c)&&c.ultimateEnd&&!c.canTeleport&&!c.canPlant&&!c.armed)second=r.time
   return !second
  })
  assert.ok(first&&second-first>=.45,`${garage[model].name} ${first} ${second}`)
  const taps=r.log.filter(e=>e.car===c&&/ultimate|second tap/.test(e.action)&&!/hold/.test(e.action))
  assert.deepEqual(taps.map(e=>e.action),['ultimate','second tap'])
  assert.ok(taps.every(e=>e.why))
 }
})

test('a jump is never made into a shield, a fire or oil, even as the time runs out',()=>{
 for(const model of [turtle,coupe]){
  const {r,q,c}=choice(halo,model,{ds:200,active:15,mine:{ultimateAt:0}})
  start(r,c,6);r.log=[]
  drive(r,5.9,()=>{place(q,c.s+teleportDistance,c.x,c.v);q.ultimateEnd=r.time+5})
  assert.ok(c.canTeleport&&!c.respawnAt&&!q.respawnAt)
  assert.ok(r.log.some(e=>e.why===`would land in a ${model===turtle?'shield':'fire'}`))
  // As soon as the way is clear it goes.
  drive(r,.09,()=>place(q,c.s+300,0,58))
 }
 // An ordinary car in the same place is a reason to jump.
 const hit=choice(halo,truck,{ds:200});start(hit.r,hit.c,8)
 drive(hit.r,3,()=>{if(!hit.q.respawnAt)place(hit.q,hit.c.s+teleportDistance,hit.c.x,hit.c.v);return hit.c.canTeleport})
 assert.ok(!hit.c.canTeleport&&hit.q.respawnAt&&!hit.c.respawnAt)
})

test('the missile waits for a target without protection, and changes its mind with the lock',()=>{
 for(const model of [turtle,coupe]){
  const {r,q,c}=choice(hotrod,model,{ds:70,seed:2})
  start(r,c,14);start(r,q,4)
  drive(r,2.5,()=>place(q,c.s+70,0,58))
  assert.ok(r.time<83&&c.armed&&!r.missiles.length,'it would burst on the '+garage[model].name)
  drive(r,8,()=>{if(!q.respawnAt)place(q,c.s+70,0,58);return c.armed})
  assert.ok(!c.armed&&r.missiles[0].target===q&&r.time>84)
 }
 // Nobody at all to aim at.
 const {r,c}=choice(hotrod,truck,{ds:60});start(r,c,10)
 for(const q of r.cars)if(q!==c)Object.assign(q,{finishTime:70,recorded:true})
 drive(r,2)
 assert.ok(c.armed&&!r.missiles.length)
 // Somebody new gets in between: the rules pick the target, and it knows.
 const three=scene([{s:last+80,v:58},{model:hotrod,s:last,v:58},{s:last+400,v:58}]),d=three.cars[1]
 start(three,d,14);wake(d)
 assert.equal(ponder(three,d).others.find(q=>q.car===three.cars[0]).ds.toFixed(0),'80')
 place(three.cars[2],last+40,0,58)
 drive(three,2,()=>!!d.armed)
 assert.equal(three.missiles[0]?.target,three.cars[2])
})

test('a clock car knows whether it leads, and plants no sword for a shield',()=>{
 const own=choice(clock,truck,{ds:-30});start(own.r,own.c,14)
 const end=own.c.ultimateEnd
 drive(own.r,2,()=>own.c.canPlant)
 assert.ok(own.r.sword.holder===own.c&&own.c.ultimateEnd===end+15)
 const shut=choice(clock,turtle,{ds:25,active:15});start(shut.r,shut.c,10)
 drive(shut.r,5,()=>{place(shut.q,shut.c.s+25,0,58);shut.q.ultimateEnd=shut.r.time+9})
 assert.ok(shut.c.canPlant&&!shut.r.sword)
})

test('a sword in the roof keeps a driver from blowing itself up, and a shield gets rid of it',()=>{
 const stuck=model=>{
  const {r,q,c}=choice(model,clock,{ds:-25,mine:{ultimateAt:0}})
  start(r,q)
  r.sword={by:q,s:c.s,x:c.x,turn:0,born:r.time-2,holder:c,takenAt:r.time-1,stuck:true,spent:false,goneAt:0,across:0,along:0}
  assert.ok(pierced(r,c))
  return {r,q,c}
 }
 for(const model of [coupe,hotrod]){
  const {r,c}=stuck(model)
  r.log=[]
  drive(r,3)
  assert.ok(!c.ultimateEnd&&!c.respawnAt,garage[model].name)
  assert.ok(r.log.some(e=>e.why==='there is a sword in the roof'))
 }
 for(const model of [turtle,cloud]){
  const {r,c}=stuck(model)
  start(r,c);drive(r,.1)
  assert.ok(!c.respawnAt&&r.sword.goneAt)
 }
})

test('a burning driver goes after the car ahead, on either side, and gives up on a shield',()=>{
 const run=(x,model=truck,active=0)=>{
  const {r,q,c}=choice(coupe,model,{ds:18,x,v:56})
  start(r,c)
  if(active)start(r,q)
  drive(r,5,()=>{if(!q.respawnAt)place(q,q.s,x,active?60:56);return !q.respawnAt})
  return !!q.respawnAt
 }
 for(const x of [-3.5,3.5]){
  assert.ok(run(x),`at ${x}`)
  assert.ok(!run(x,turtle,1))
 }
})

test('a driver steers out of the brown circle and away from a fire, and a shield does not care',()=>{
 const drain=choice(gray,box,{ds:4,active:15,x:1,mine:{ultimateAt:1e9}})
 assert.ok(drain.p.threat.kind==='drain'&&drain.p.options.some(o=>o.kind==='leave'))
 const fire=choice(gray,coupe,{ds:-9,active:15,v:64,mine:{ultimateAt:1e9}})
 assert.ok(fire.p.threat.kind==='fire'&&fire.p.options.some(o=>o.kind==='escape')&&fire.p.burn)
 const safe=choice(turtle,coupe,{ds:-9,active:15,v:64});start(safe.r,safe.c)
 assert.ok(!ponder(safe.r,safe.c).options.some(o=>o.kind==='escape'))
 // It stays clear for longer than somebody who just drives straight on.
 const alive=mindful=>{
  const {r,q,c}=choice(gray,coupe,{ds:-14,active:15,v:64,x:1,mine:{ultimateAt:1e9}})
  if(!mindful)c.mind=null
  // The fire follows as well as it can.
  drive(r,2.5,()=>{q.input={turn:Math.sign(c.x-q.x-.45*q.v*Math.sin(q.course-road(q.s).angle))*Math.min(1,Math.abs(c.x-q.x)),boost:true};return !c.respawnAt})
  return r.time-80
 }
 assert.ok(alive(true)>alive(false)+.3,`${alive(true)} ${alive(false)}`)
})

test('a missile on its way is a reason for whoever can stop it',()=>{
 for(const model of [turtle,cloud,coupe]){
  const r=scene([{model:hotrod,s:last-60,v:55},{model,s:last,v:55,ultimateAt:0}]),[blue,c]=r.cars
  wake(c)
  start(r,blue);activateUltimate(r,blue)
  assert.equal(r.missiles[0].target,c)
  drive(r,3)
  assert.ok(c.ultimateEnd&&c.wreckedAt<80,garage[model].name)
 }
})

test('oil turns the wheel round exactly once, and the driver gets the hang of it',()=>{
 const off=levels.map(level=>{
  let most=0
  for(let seed=1;seed<=8;seed++){
   const r=scene([{s:last+700},{s:last,x:2.5,v:55}]),c=wake(r.cars[1],level,seed)
   drive(r,.3)
   c.slick=r.time+5
   let flipped=0
   drive(r,5,()=>{
    if(steered(c,1,r.time)<0&&c.mind.input.turn*c.lock<0&&Math.abs(c.lock)>.05)flipped++
    most=Math.max(most,Math.abs(c.x))
    assert.ok(!c.boost&&Math.abs(c.x)<wall)
   })
   assert.ok(flipped>10,'the car does the opposite of what the driver does')
  }
  return most
 })
 assert.ok(off[3]<6.6,String(off))
})

test('rivals use boost where it helps, keep some back, and never beat the rules',()=>{
 const r=newRace({level:2,seed:4});r.cars.forEach((c,i)=>seat(c,i+3))
 for(const c of r.cars)c.ultimateAt=1e9
 const uses=r.rivals.map(()=>[]),was=r.rivals.map(c=>({...c}))
 drive(r,100,()=>r.rivals.forEach((c,i)=>{
  const q=was[i]
  // Only a fresh press starts a burn, and never before GO or from an empty tank.
  if(c.boost&&!q.boost){assert.ok(!q.boostHeld&&!q.spent&&r.time>0);uses[i].push({at:r.time,from:q.fuel,v:c.v})}
  if(!c.boost&&q.boost){const u=uses[i].at(-1);u.to=c.fuel;u.empty=c.spent;u.time=r.time-u.at}
  if(c.boost&&c.fuel&&r.time>.1)assert.ok(Math.abs(q.fuel-c.fuel-1/burn/120)<1e-9,'it costs what it costs')
  assert.ok(c.fuel>=0&&c.fuel<=1&&c.v<=boosted+1e-9)
  Object.assign(q,{boost:c.boost,boostHeld:c.boostHeld,spent:c.spent,fuel:c.fuel})
 }))
 const all=uses.flat().filter(u=>u.time)
 assert.ok(uses.every(l=>l.length>=5),'everybody boosts')
 assert.ok(all.filter(u=>!u.empty).length>all.length/2,'most burns stop short of an empty tank')
 assert.ok(all.some(u=>u.time<2)&&all.some(u=>u.time>2.5),'some are short and some are long')
 // They do not all press at the same time, or like clockwork.
 const starts=uses.map(l=>l.slice(1,6).map(u=>u.at))
 assert.ok(starts[0].some((t,i)=>starts.slice(1).every(l=>Math.abs(l[i]-t)>.2)))
 const gaps=uses[0].slice(1).map((u,i)=>u.at-uses[0][i].at)
 assert.ok(Math.max(...gaps)-Math.min(...gaps)>.5)
})

test('a driver holds its boost behind a bumper and lets go before a tight bend',()=>{
 // A wall of cars, bumper to bumper with it. It may drop back and take a run-up, but it
 // must not burn its tank against them.
 const stuck=scene([{s:last+5.6,x:-4.6,v:50},{s:last,v:50},{s:last+5.6,v:50},{s:last+5.6,x:4.6,v:50}]),c=wake(stuck.cars[1])
 let on=0
 drive(stuck,3,()=>{stuck.cars.forEach((q,i)=>{if(q!==c)place(q,q.s,[-4.6,0,0,4.6,0][i],50)});if(c.boost&&stuck.cars.some(q=>q!==c&&Math.abs(gap(q,c))<8))on++})
 assert.ok(on<60,`boosted for ${on/120} seconds with nowhere to go`)
 // With an empty road it gets going at once.
 const free=scene([{s:last+900},{s:last,v:20}]),d=wake(free.cars[1])
 drive(free,.6)
 assert.ok(d.boost)
 // It saves it for the bend to open.
 const {away}=cornerAhead(last),bend=scene([{s:last+1500},{s:last+away-20,v:60}]),e=wake(bend.cars[1],easy,2)
 bend.log=[]
 drive(bend,2)
 assert.ok(bend.log.some(l=>l.car===e&&(l.why==='waits for the bend to open'||l.why==='lifts for the bend'||l.action==='brake')))
})

test('a boost and an ultimate stack for a rival as they do for the player',()=>{
 const r=scene([{s:last+900},{model:truck,s:last,v:60}]),c=wake(r.cars[1])
 start(r,c)
 let top=0
 drive(r,6,()=>{top=Math.max(top,c.v)})
 assert.ok(top>topSpeed*1.1&&top<=boosted*1.1+1e-9)
})

test('the autopilot takes over from a CPU driver and hands back cleanly',()=>{
 const {r,c}=choice(raider,truck,{ds:14,v:52,s:straight})
 drive(r,.5,()=>!onAutopilot(c))
 assert.ok(onAutopilot(c))
 drive(r,.3)
 assert.ok(!c.mind.plan&&!c.mind.burn&&c.plan,'only one of them drives')
 drive(r,15)
 assert.ok(!onAutopilot(c)&&!c.plan&&c.mind.plan&&c.mind.units===1331)
 const x=c.x
 drive(r,1)
 assert.ok(!c.blocked&&Math.abs(c.x-x)<5&&c.v>50)
})

test('a car that has finished rolls on and leaves everybody alone',()=>{
 const r=scene([{s:finish-600,v:55},{model:hotrod,s:finish-20,v:60,ultimateAt:0}],{time:170}),c=wake(r.cars[1])
 r.log=[]
 drive(r,4)
 assert.ok(c.recorded&&!r.missiles.length&&!c.boost&&Math.abs(c.x)<6)
 assert.ok(!r.log.some(e=>e.time>c.finishTime+.2&&/ultimate|tap|boost$/.test(e.action)&&!/hold/.test(e.action)))
})

test('the same seed gives the same race, and the frame rate does not change its character',()=>{
 const run=(hz,level=2)=>{
  const r=newRace({level,seed:11});r.cars.forEach((c,i)=>{seat(c,[turtle,truck,cloud,box,gray][i]);c.ultimateAt=1e9})
  let i=0
  while(r.time<70){const dt=hz==='mixed'?[1/120,1/60,1/90,1/240][i++%4]:1/hz;step(r,basic(r.player),dt)}
  return r
 }
 const facts=r=>r.cars.map(c=>[c.s,c.x,c.v,c.fuel,c.heading])
 assert.deepEqual(facts(run(120)),facts(run(120)))
 const calm=[run(60),run(120),run(240),run('mixed')]
 for(const i of [1,2,3]){
  const s=calm.map(r=>r.cars[i].s),n=calm.map(r=>Object.values(r.cars[i].mind.counts).reduce((a,b)=>a+b,0))
  assert.ok(Math.max(...s)-Math.min(...s)<130,`car ${i}: ${s.map(Math.round)}`)
  // Twice the frames are no reason to decide twice as much.
  assert.ok(Math.max(...n)<1.5*Math.min(...n),`car ${i}: ${n} decisions`)
 }
})

test('rivals make up their minds about one and the same moment',t=>{
 // Every puddle gets the same shape.
 t.mock.method(Math,'random',()=>.5)

 // Both have oil ready with the other in reach behind or ahead. Whoever comes first in
 // the list must not have the last word.
 const run=order=>{
  const r=scene([{s:last-700},{model:gray,s:last,v:56,ultimateAt:0},{model:hotrod,s:last-16,v:60,ultimateAt:0}],{order})
  const at=i=>r.cars[order.indexOf(i)]
  wake(at(1),brutal,3);wake(at(2),brutal,4)
  drive(r,.6)
  return [at(1),at(2)].map(c=>[c.ultimateStart,c.s,c.x,c.v])
 }
 assert.deepEqual(run([0,1,2,3]),run([3,2,1,0]))
})

// ---- Kumo ----

test('every driver knows both tracks: the quick line cuts the bends of the one it is on',()=>{
 const seen={}
 for(const circuit of ['city','kumo','city']){
  newRace({circuit})
  const at=Array.from({length:180},(_,i)=>line(20*i))
  assert.ok(at.every(x=>Math.abs(x)<=4.7+1e-9))
  // It is smooth, also over the finish line, and the same on every lap.
  for(let s=0;s<lapLength;s+=5)assert.ok(Math.abs(line(s+5)-line(s))<1.2&&Math.abs(line(s+lapLength)-line(s))<1e-9,`${circuit} ${s}`)
  if(seen[circuit])assert.deepEqual(at,seen[circuit])
  seen[circuit]=at
  const bends=new Map()
  for(let s=0;s<lapLength;s+=10){const b=cornerAhead(s);bends.set(b.id,b)}
  assert.equal([...bends.keys()].filter(id=>id<10).length,10)
  for(const b of bends.values()){
   const s=(b.from+b.to)/2,{k}=road(s)
   assert.ok(Math.sign(k)===b.way&&Math.abs(Math.abs(k)-b.k)<.0004,`${circuit}: the bend at ${s}`)
   // The tight ones are cut on the inside.
   if(b.k>.0065)assert.ok(line(s)*b.way>4,`${circuit}: the line at ${s}`)
  }
 }
 assert.notDeepEqual(seen.city,seen.kumo)
})

test('all four levels race through the loop of Kumo without a scrape, and the smarter ones are faster',()=>{
 const times=levels.map(level=>{
  const r=newRace({circuit:'kumo',level,seed:4}),{loopStart,loopEnd}=game,loops=new Map(r.rivals.map(c=>[c,0]))
  r.cars.forEach((c,i)=>{seat(c,i);c.ultimate=null})
  // The player stays at the start, so that nobody waits for it.
  let least=99,most=0,rail=0
  const start=r.time
  while(r.rivals.some(c=>c.s<2*lapLength)&&r.time<140){
   place(r.player,-30,-1.65,0);r.player.ghost=true
   const before=r.rivals.map(c=>c.s)
   step(r,0,1/60)
   r.rivals.forEach((c,i)=>{
    assert.ok(Number.isFinite(c.s)&&Number.isFinite(c.x))
    most=Math.max(most,Math.abs(c.x));if(c.blocked)rail++
    const u=c.s%lapLength;if(u>loopStart&&u<loopEnd)least=Math.min(least,c.v)
    if(before[i]%lapLength<loopEnd&&u>=loopEnd)loops.set(c,loops.get(c)+1)
   })
  }
  assert.ok([...loops.values()].every(n=>n>=2),'twice round the loop')
  assert.ok(rail<30&&most<7.4&&least>38,`${rail} ${most} ${least}`)
  return r.rivals.reduce((t,c)=>t+r.time-start-(c.s-2*lapLength)/60,0)/r.rivals.length
 })
 assert.ok(times[0]>times[1]&&times[1]>times[3]&&times[2]>times[3],times.join())
 newRace()
})

test('CPU drivers hunt and evade only while Gobbler still has a bite',()=>{
 const chase=choice(gobbler,truck,{ds:12})
 start(chase.r,chase.c)
 const hunts=()=>ponder(chase.r,chase.c).options.some(o=>o.kind==='hunt')
 assert.ok(hunts())
 chase.c.bite=false
 assert.ok(!hunts())
 const {r,c,q,p}=choice(gray,gobbler,{ds:-9,active:15,v:64,mine:{ultimateAt:1e9}})
 assert.ok(p.threat.kind==='gulp'&&p.options.some(o=>o.kind==='escape'))
 q.bite=false
 assert.ok(!ponder(r,c).options.some(o=>o.kind==='escape'))
})
