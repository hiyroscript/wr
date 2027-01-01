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
// A race with the given cars on the road and everybody else far behind, between two pairs, all
// without a driver. There is only something in the bubbles if there are ITEMS.
const items={wagon:fleet[0],sign:garage.sign,signal:garage.signal,cone:garage.cone,cart:garage.cart}
function scene(circuit,spots,{time=20,...items}={}){
 const r=newRace({circuit,seed:1,...items})
 r.time=time
 r.cars.forEach((c,i)=>{
  const {model=coupe,s=-2000-20*i,x,v,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
const run=(r,seconds,each=()=>{})=>{for(let i=0;i<Math.round(seconds*hz);i++){each(r);step(r,0,1/hz)}return r}
const at=(r,s,x)=>r.bubbles.find(b=>b.s===s&&b.x===x)
const taken=r=>r.bubbles.filter(b=>!floating(r,b))
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}

test('four pairs hang fifteen seconds apart all the way round, with the finish line halfway between two',()=>{
 for(const circuit of tracks){
  const r=newRace({circuit})
  assert.equal(r.bubbles.length,8)
  assert.deepEqual([...new Set(r.bubbles.map(b=>b.s))],[450,1350,2250,3150])
  // One on either side, where the outer ones of three used to be, and the middle is free.
  assert.deepEqual(bubbleLanes,[-4.3,4.3])
  for(const s of bubbleRows)assert.deepEqual(r.bubbles.filter(b=>b.s===s).map(b=>b.x),bubbleLanes)
  assert.ok(r.bubbles.every(b=>floating(r,b)))
  // The real time at full speed, from the line past all four pairs and on to the first one of the
  // next lap.
  const [p]=scene(circuit,[{s:-1}]).cars,race=newRace({circuit}),marks=[0,...bubbleRows,lapLength,lapLength+bubbleRows[0]],passed=[]
  race.rivals.length=0;race.cars=[race.player];race.time=0
  Object.assign(race.player,p,{model:coupe,hitbox:garage[coupe].hitbox,ultimate:null})
  const q=race.player
  for(let i=0;i<80*hz&&passed.length<marks.length;i++){
   const t=road(q.s),ahead=road(q.s+.25*q.v)
   step(race,Math.max(-1,Math.min(1,ahead.k*q.v/(1.3-.66*q.v/topSpeed)-5.5*(q.course-t.angle)-.096*q.x-.2*(q.yaw-t.k*q.v))),1/hz)
   if(q.s>=marks[passed.length])passed.push(race.time)
  }
  const gaps=passed.slice(1).map((time,i)=>time-passed[i])
  assert.equal(gaps.length,6);gaps.forEach((time,i)=>assert.ok(Math.abs(time-[7.5,15,15,15,7.5,7.5][i])<.35,`${circuit} ${i}: ${time}`))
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
   const r=scene(circuit,[{s:s-20,x:4.3,fuel:.6},...first?[]:[{s:s+400}]])
   r.wagon=fleet[0].hitbox;r.placard=garage.sign.hitbox;r.seed=drawing('chaser')
   if(!there)r.bubbles=[]
   for(let i=0;i<2*hz;i++)step(r,0,1/hz,false,i>30)
   return r
  })
  assert.equal(taken(a).length,1,`${circuit} ${s}`)
  // First place cannot get the Racer Chaser. The item changes nothing by itself.
  assert.equal(a.player.item,first?'sign':'chaser')
  for(const key of Object.keys(a.player))if(typeof a.player[key]!=='object'&&key!=='item'&&key!=='itemAt')assert.equal(a.player[key],b.player[key],key)
  assert.equal(b.bubbles.length,0);assert.equal(b.player.item,null)
 }
})

test('one car takes one bubble, the closest takes it from the others, and a wreck takes none',()=>{
 const [row]=bubbleRows
 // On either side even the widest car gets one, and nobody gets two.
 for(let x=-6.25;x<=6.25;x+=.25){
  const n=taken(run(scene('city',[{model:turtle,s:row-8,x}]),.4)).length
  assert.ok(n<=1&&(n===1||Math.abs(x)<2.5)&&(n===0||Math.abs(x)>1.5),`${x}: ${n}`)
 }
 for(const x of bubbleLanes)for(const off of [-1.8,0,1.8])assert.deepEqual(taken(run(scene('city',[{s:row-8,x:x+off}]),.4)).map(b=>b.x),[x])
 // There is nothing in the middle any more, whatever somebody drives.
 for(let model=0;model<garage.length;model++)assert.equal(taken(run(scene('city',[{model,s:row-8}]),.4)).length,0,garage[model].name)
 // Two cars reach the same one side by side.
 for(const [near,far] of [[1,2],[2,1]]){
  const r=scene('city',[{},{},{}]);place(r.cars[near],row-3,3.4);place(r.cars[far],row-3,5.65)
  run(r,.1);assert.equal(at(r,row,4.3).by,r.cars[near])
 }
 const r=scene('city',[{s:row-1,x:4.3,v:0,respawnAt:30}])
 run(r,.2);assert.equal(taken(r).length,0)
 // A ghost and a car that still blinks are on the road like anybody else.
 for(const more of [{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:30},{blinkEnd:23}])assert.equal(taken(run(scene('city',[{s:row-8,x:4.3,...more}]),.4)).length,1)
})

test('a jump down the road leaves the bubbles in between alone',()=>{
 const [row]=bubbleRows,r=scene('city',[{model:named('black hoop-wing car'),s:row-18,x:4.3,ultimateAt:0}])
 assert.ok(activateUltimate(r));step(r,0,1/hz)
 r.time+=1;assert.ok(activateUltimate(r));run(r,.3)
 assert.ok(r.player.s>row+10);assert.equal(taken(r).length,0)
})

test('CPU drivers take one of every pair, and the one that is left if somebody was there before them',()=>{
 // They come round the bends before it, as in a race, on the left, in the middle or on the right.
 const go=(circuit,s,level,free,seed)=>{
  const r=scene(circuit,[{},{model:5*seed%garage.length,s:s-300,x:[0,-3,3][seed%3]}],items),q=wake(r.cars[1],level,seed,circuit)
  for(const b of r.bubbles)if(b.s===s&&!free.includes(b.x))Object.assign(b,{by:r.rivals[2],takenAt:19,backAt:60,ahead:0})
  for(let i=0;i<8*hz&&q.s<s+4;i++)step(r,0,1/hz)
  const own=r.bubbles.filter(b=>b.by===q);assert.ok(own.every(b=>b.s===s&&free.includes(b.x)))
  return own.length
 }
 for(const circuit of tracks)for(const level of [0,3]){
  let got=0,all=0
  for(const s of bubbleRows){
   // These are not about to make a mistake with it.
   const seeds=Array.from({length:60},(_,i)=>i+1).filter(seed=>judge(mind(intelligence[level].units,seed,circuit),`collect:1:${s}`,0).sound).slice(0,6)
   assert.equal(seeds.length,6)
   for(const seed of seeds)assert.equal(go(circuit,s,level,bubbleLanes,seed),1,`${circuit} ${s} ${level} ${seed}`)
   // In the tightest bends the far side is hard to reach now and then.
   for(const x of bubbleLanes){const n=seeds.filter(seed=>go(circuit,s,level,[x],seed)).length;got+=n;all+=6;assert.ok(n>=4,`${circuit} ${s} ${level} ${x}: ${n}`)}
  }
  assert.ok(got>=.9*all,`${circuit} ${level}: ${got} of ${all}`)
 }
})

test('a driver looks for a free one: not one that is gone, nor one that somebody else gets first',()=>{
 const view=(spots,change=()=>{})=>{const r=scene('city',[{},{s:bubbleRows[0]-50},...spots]);wake(r.cars[1]);change(r);return ponder(r,r.cars[1])}
 const lanes=o=>o.view.bubbles.map(b=>b.x)
 assert.deepEqual(lanes(view([])),bubbleLanes)
 assert.ok(view([]).options.some(o=>o.kind==='collect'))
 assert.deepEqual(lanes(view([],r=>Object.assign(at(r,bubbleRows[0],-4.3),{takenAt:19,backAt:29}))),[4.3])
 assert.deepEqual(lanes(view([{s:bubbleRows[0]-25,x:4}])),[-4.3])
 assert.deepEqual(lanes(view([{s:bubbleRows[0]-25,x:0}])),bubbleLanes)
 // It does not know when one that is gone will be back, only that it is not there.
 assert.deepEqual(lanes(view([],r=>Object.assign(at(r,bubbleRows[0],4.3),{takenAt:10.1,backAt:20.1}))),[-4.3])
 // Those far away or behind do not matter, and flowers hide them.
 assert.deepEqual(lanes(view([],r=>place(r.cars[1],bubbleRows[0]-200))),[])
 assert.deepEqual(lanes(view([],r=>place(r.cars[1],bubbleRows[0]+5))),[])
 assert.deepEqual(lanes(view([{model:truck,s:bubbleRows[0]-52,x:4,ultimateStart:19,ultimateEnd:34}])),[])
})

test('no bubble is worth a crash: a driver leaves the one behind a fire or on the oil',()=>{
 const row=bubbleRows[1],plan=(spots,change=()=>{})=>{
  const r=scene('city',[{},{s:row-75,x:1},...spots],items);wake(r.cars[1]);r.bubbles=[at(r,row,4.3)];change(r)
  return ponder(r,r.cars[1]).plan.kind
 }
 assert.equal(plan([]),'collect')
 assert.notEqual(plan([],r=>r.puddles.push({s:row-7,x:4.3,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.6,-1.1],[1.6,-1.1],[1.6,1.1],[-1.6,1.1]]]})),'collect')
 assert.notEqual(plan([{s:row-62,x:4.6,v:58,ultimateStart:19,ultimateEnd:34}]),'collect')
})

test('in whole races the rivals of every level take most of the bubbles that they find',()=>{
 for(const circuit of tracks)for(const level of [0,3]){
  let got=0,left=0
  for(const seed of [5,6]){
   const r=newRace({circuit,level,seed,...items}),had=r.bubbles.map(()=>-refilling)
   r.cars.forEach((c,i)=>{seat(c,[turtle,coupe,cloud,named('graphite sports car'),truck][i])})
   for(let i=0;i<300*hz&&!r.rivals.every(c=>c.recorded);i++){
    place(r.player,-400,0,0)
    const was=r.rivals.map(c=>c.s);step(r,0,1/hz)
    r.bubbles.forEach((b,k)=>{if(b.takenAt>had[k]){assert.ok(b.takenAt-had[k]>=refilling-1e-6);had[k]=b.takenAt}})
    // Two are not enough for four rivals in a bunch, so only those that are still there count.
    r.rivals.forEach((c,j)=>{
     if(c.finishTime!==null||c.respawnAt)return
     const s=bubbleRows.find(s=>{const at=Math.floor((was[j]-3)/lapLength)*lapLength+s+3;return was[j]<at&&c.s>=at})
     if(s===undefined)return
     const pair=r.bubbles.filter(b=>b.s===s)
     if(pair.some(b=>b.by===c&&r.time-b.takenAt<2))got++;else if(pair.some(b=>floating(r,b)))left++
    })
   }
  }
  // Twelve pairs for each of the four, twice.
  assert.ok(got+left>73&&got>=(level?.8:.65)*(got+left),`${circuit} ${level}: ${got} of ${got+left}`)
 }
})
