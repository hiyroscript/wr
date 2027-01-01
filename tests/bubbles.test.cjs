// The mystery bubbles: where they hang, who takes them, when they come back and what the
// CPU drivers make of them.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,fleet,named,game,drawing}=require('./race.cjs')
const {newRace,step,seat,road,gap,mind,judge,ponder,intelligence,floating,bubbleRows,bubbleLanes,bubbleSize,refilling,lapLength,topSpeed,activateUltimate}=game
const coupe=named('red coupe'),truck=named('flower monster truck'),turtle=named('turtle car'),cloud=named('cloud car'),tracks=['city','kumo'],hz=120

function place(c,s,x=0,v=topSpeed){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle,course:angle,view:angle,lock:0,yaw:0,slip:0})
}
// A race with the given cars on the road and everybody else far behind, all without a driver.
function scene(circuit,spots,time=20){
 const r=newRace({circuit,seed:1})
 r.time=time
 r.cars.forEach((c,i)=>{
  const {model=coupe,s=-400-60*i,x,v,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
const run=(r,seconds,each=()=>{})=>{for(let i=0;i<Math.round(seconds*hz);i++){each(r);step(r,0,1/hz)}return r}
const at=(r,s,x)=>r.bubbles.find(b=>b.s===s&&b.x===x)
const taken=r=>r.bubbles.filter(b=>!floating(r,b))
const wake=(c,level=3,seed=1)=>{c.mind=mind(intelligence[level].units,seed);return c}

test('three rows of three hang fifteen seconds apart, and as far from the finish line',()=>{
 for(const circuit of tracks){
  const r=newRace({circuit})
  assert.equal(r.bubbles.length,9)
  assert.deepEqual([...new Set(r.bubbles.map(b=>b.s))],[900,1800,2700])
  for(const s of bubbleRows)assert.deepEqual(r.bubbles.filter(b=>b.s===s).map(b=>b.x),bubbleLanes)
  assert.ok(r.bubbles.every(b=>floating(r,b)))
  // The real time at full speed, from the line through all three rows to the line again.
  const [p]=scene(circuit,[{s:-1}]).cars,race=newRace({circuit}),marks=[0,...bubbleRows,lapLength],passed=[]
  race.rivals.length=0;race.cars=[race.player];race.time=0
  Object.assign(race.player,p,{model:coupe,hitbox:garage[coupe].hitbox,ultimate:null})
  const q=race.player
  for(let i=0;i<70*hz&&passed.length<marks.length;i++){
   const t=road(q.s),ahead=road(q.s+.25*q.v)
   step(race,Math.max(-1,Math.min(1,ahead.k*q.v/(1.3-.66*q.v/topSpeed)-5.5*(q.course-t.angle)-.096*q.x-.2*(q.yaw-t.k*q.v))),1/hz)
   if(q.s>=marks[passed.length])passed.push(race.time)
  }
  passed.slice(1).forEach((time,i)=>assert.ok(Math.abs(time-passed[i]-15)<.35,`${circuit} ${i}: ${time-passed[i]}`))
 }
})

test('whoever touches a bubble takes it, and it is back ten seconds later on every lap',()=>{
 for(const circuit of tracks)for(const s of bubbleRows)for(const x of bubbleLanes)for(const lap of [0,2]){
  const r=scene(circuit,[{},{s:lap*lapLength+s-8,x}]),[,q]=r.cars,b=at(r,s,x)
  run(r,.3)
  assert.deepEqual(taken(r),[b],`${circuit} ${s} ${x}`)
  assert.equal(b.by,q)
  assert.ok(b.ahead>1.5&&b.ahead<4)
  // Nobody can take it again until it is back.
  const since=b.takenAt
  place(q,-3000)
  run(r,since+refilling-r.time-.02);assert.ok(!floating(r,b))
  place(r.player,lap*lapLength+s,x,0);run(r,1/hz);assert.ok(!floating(r,b)&&b.by===q)
  place(r.player,-3000)
  run(r,.05);assert.ok(floating(r,b))
  place(r.player,lap*lapLength+s-2,x);run(r,.05);assert.ok(b.by===r.player&&b.takenAt>since)
 }
})

test('a bubble gives an item and nothing else: a car drives on exactly as if there were none',()=>{
 for(const circuit of tracks)for(const s of bubbleRows)for(const first of [true,false]){
  const [a,b]=[true,false].map(there=>{
   const r=scene(circuit,[{s:s-40,fuel:.6},...first?[]:[{s:s+400}]])
   r.wagon=fleet[0].hitbox;r.placard=garage.sign.hitbox;r.seed=drawing('chaser')
   if(!there)r.bubbles=[]
   for(let i=0;i<2*hz;i++)step(r,0,1/hz,false,i>30)
   return r
  })
  assert.equal(taken(a).length,1)
  // First place cannot get the Racer Chaser. The item changes nothing by itself.
  assert.equal(a.player.item,first?'sign':'chaser')
  for(const key of Object.keys(a.player))if(typeof a.player[key]!=='object'&&key!=='item'&&key!=='itemAt')assert.equal(a.player[key],b.player[key],key)
  assert.equal(b.bubbles.length,0);assert.equal(b.player.item,null)
 }
})

test('one car takes one bubble, the closest takes it from the others, and a wreck takes none',()=>{
 // Anywhere across the road, not even the widest car gets two.
 for(let x=-6;x<=6;x+=.25)assert.equal(taken(run(scene('city',[{model:turtle,s:892,x}]),.4)).length,1,`${x}`)
 for(const x of bubbleLanes)for(const off of [-1.8,0,1.8])assert.deepEqual(taken(run(scene('city',[{s:892,x:x+off}]),.4)).map(b=>b.x),[x])
 // Two cars reach the same one side by side.
 for(const [near,far] of [[1,2],[2,1]]){
  const r=scene('city',[{},{},{}]);place(r.cars[near],897,-.9);place(r.cars[far],897,1.35)
  run(r,.1);assert.equal(at(r,900,0).by,r.cars[near])
 }
 const r=scene('city',[{s:899,v:0,respawnAt:30}])
 run(r,.2);assert.equal(taken(r).length,0)
 // A ghost and a car that still blinks are on the road like anybody else.
 for(const more of [{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:30},{blinkEnd:23}])assert.equal(taken(run(scene('city',[{s:892,...more}]),.4)).length,1)
})

test('a jump down the road leaves the bubbles in between alone',()=>{
 const r=scene('city',[{model:named('black hoop-wing car'),s:882,ultimateAt:0}])
 assert.ok(activateUltimate(r));step(r,0,1/hz)
 r.time+=1;assert.ok(activateUltimate(r));run(r,.3)
 assert.ok(r.player.s>910);assert.equal(taken(r).length,0)
})

test('a CPU driver steers for the last bubble of a row, wherever it hangs',()=>{
 for(const circuit of tracks)for(const s of bubbleRows)for(const level of [1,3]){
  for(const x of [bubbleLanes[0],bubbleLanes[2]]){
   const seed=[1,2,3,4,5,6,7,8,9].find(seed=>judge(mind(intelligence[level].units,seed,circuit),`collect:1:${s}`,0).sound)
   const r=scene(circuit,[{},{s:s-130,x:0}]),q=wake(r.cars[1],level,seed)
   r.bubbles=[at(r,s,x)]
   run(r,2.3)
   assert.equal(r.bubbles[0].by,q,`${circuit} ${s} ${x} ${level}`)
  }
 }
})

test('a driver looks for a free one: not one that is gone, nor one that somebody else gets first',()=>{
 const view=(spots,change=()=>{})=>{const r=scene('city',[{},{s:850},...spots]);wake(r.cars[1]);change(r);return ponder(r,r.cars[1])}
 const lanes=o=>o.view.bubbles.map(b=>b.x)
 assert.deepEqual(lanes(view([])),bubbleLanes)
 assert.ok(view([]).options.some(o=>o.kind==='collect'))
 assert.deepEqual(lanes(view([],r=>Object.assign(at(r,900,0),{takenAt:19,backAt:29}))),[-4.3,4.3])
 assert.deepEqual(lanes(view([{s:875,x:4}])),[-4.3,0])
 // It does not know when one that is gone will be back, only that it is not there.
 assert.deepEqual(lanes(view([],r=>Object.assign(at(r,900,0),{takenAt:10.1,backAt:20.1}))),[-4.3,4.3])
 // Those far away or behind do not matter, and flowers hide them.
 assert.deepEqual(lanes(view([],r=>place(r.cars[1],700))),[])
 assert.deepEqual(lanes(view([],r=>place(r.cars[1],905))),[])
 assert.deepEqual(lanes(view([{model:truck,s:848,x:4,ultimateStart:19,ultimateEnd:34}])),[])
})

test('no bubble is worth a crash: a driver leaves the one behind a fire or on the oil',()=>{
 const plan=(spots,change=()=>{})=>{
  const r=scene('city',[{},{s:825,x:1},...spots]);wake(r.cars[1]);r.bubbles=[at(r,900,4.3)];change(r)
  return ponder(r,r.cars[1]).plan.kind
 }
 assert.equal(plan([]),'collect')
 assert.notEqual(plan([],r=>r.puddles.push({s:893,x:4.3,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.6,-1.1],[1.6,-1.1],[1.6,1.1],[-1.6,1.1]]]})),'collect')
 assert.notEqual(plan([{s:838,x:4.6,v:58,ultimateStart:19,ultimateEnd:34}]),'collect')
})

test('in whole races the rivals of every level take most of the bubbles that they pass',()=>{
 for(const circuit of tracks)for(const level of [0,3]){
  const r=newRace({circuit,level,seed:5}),had=r.bubbles.map(()=>-refilling);let got=0
  r.cars.forEach((c,i)=>{seat(c,[turtle,coupe,cloud,named('graphite sports car')][i])})
  for(let i=0;i<230*hz&&!r.rivals.every(c=>c.recorded);i++){
   place(r.player,-400,0,0);step(r,0,1/hz)
   r.bubbles.forEach((b,k)=>{if(b.takenAt>had[k]){assert.ok(b.takenAt-had[k]>=refilling-1e-6);had[k]=b.takenAt;if(b.by!==r.player)got++}})
  }
  // Nine rows for each of them. Without looking they would get about five.
  assert.ok(got/3>=6.3,`${circuit} ${level}: ${got/3}`)
 }
})
