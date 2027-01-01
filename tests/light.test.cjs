// The Red Light: who gets it, who sees a traffic light and when it changes, who explodes and
// who gets away with it, how long everybody takes to stop, and what the CPU drivers and the
// autopilot make of it.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html,garage,fleet,named,game}=require('./race.cjs')
const {newRace,step,seat,road,mind,judge,intelligence,bubbleRows,lapLength,topSpeed,finish,loopStart,summon,canSummon,dwell,dimming,shining}=game
const wagon=fleet[0],gray=named('graphite sports car'),coupe=named('red coupe'),turtle=named('turtle car'),cloud=named('cloud car'),truck=named('flower monster truck'),violet=garage.findIndex(c=>c.ultimate==='autopilot'),hz=120,tick=1/hz
// Every rule holds on both tracks.
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}

function place(c,s,x=c.x,v=c.v){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle,course:angle,view:angle,lock:0,yaw:0,slip:0,slide:0,shove:0,roll:0,sway:0})
}
// A race with the given cars on the road and everybody else far behind, all without a driver
// and none of them with an ultimate to come.
function scene(circuit,spots,{time=20,bubbles=false,seed=1}={}){
 const r=newRace({circuit,seed,wagon,sign:garage.sign,signal:garage.signal})
 r.time=time
 if(!bubbles)r.bubbles=[]
 r.cars.forEach((c,i)=>{
  const {model=gray,s=-600-60*i,x=0,v=55,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
// Keeps a car without a driver in its lane.
const helm=(c,lane)=>{const {k}=road(c.s+.25*c.v);return Math.max(-1,Math.min(1,k*c.v/(1.3-.66*c.v/60)-5.5*Math.sin(c.course-road(c.s).angle)-.096*(c.x-lane)-.2*(c.yaw-road(c.s).k*c.v)))}
// EACH may end it early. The player brakes while BRAKE says so.
function run(r,seconds,each=()=>{},brake=()=>false){
 const lanes=r.cars.map(c=>c.x)
 for(let i=0;i<Math.round(seconds*hz);i++){
  r.cars.forEach((c,j)=>{if(!c.mind)c.input.turn=helm(c,lanes[j])})
  step(r,r.player.input.turn,tick,brake(r));if(each(r)===false)break
 }
 return r
}
const facing=c=>c.light==='green'||c.light==='yellow'
const age=r=>r.light?r.time-r.light.born:Infinity
// Somebody far behind uses one.
const use=(r,i=3)=>{r.cars[i].item='light';assert.equal(summon(r,r.cars[i]),'light');return r}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
// The first seed whose driver gets KEY right, or wrong.
function seedFor(level,key,sound,circuit,pick=()=>true){
 for(let seed=1;;seed++){const call=judge(mind(intelligence[level].units,seed,circuit),key,0);if(call.sound===sound&&pick(call.pick))return seed}
}

both('a bubble holds one of the three items at random, and everybody can have a Red Light at once',circuit=>{
 const row=bubbleRows[0],found={sign:0,chaser:0,light:0}
 for(let seed=1;seed<=300;seed++)found[run(scene(circuit,[{s:row-5,x:4.3},{s:row+300}],{bubbles:true,seed}),.15).player.item]++
 assert.ok(Object.values(found).every(n=>n>70&&n<130),JSON.stringify(found))
 // First place gets it as well, and so do all five at the same time.
 let all=false
 for(let seed=1;seed<400&&!all;seed++){
  const r=run(scene(circuit,[-4.3,4.3].flatMap(x=>bubbleRows.slice(0,3).map(s=>({s:s-6,x}))),{bubbles:true,seed}),.2)
  all=r.cars.every(c=>c.item==='light')
 }
 assert.ok(all)
 // Without the traffic light there is none in the bubbles.
 const bare=newRace({circuit,wagon,sign:garage.sign});assert.equal(bare.signal,false)
})

both('everybody but its user gets a light: three seconds of green, yellow and red, then it fades away',circuit=>{
 const r=scene(circuit,[{s:900},{s:300},{s:600},{s:1200}]),user=r.cars[1]
 for(const c of r.cars)c.item='light'
 assert.ok(canSummon(r,user)&&summon(r,user)==='light'&&user.item===null&&r.light.by===user)
 const born=r.time,seen=[]
 assert.equal(shining(r),0)
 run(r,12,()=>{
  const t=r.time-born
  assert.equal(user.light,null)
  const tones=new Set(r.cars.filter(c=>c!==user).map(c=>c.light));assert.equal(tones.size,1)
  const [tone]=tones
  if(tone!==seen.at(-1)?.tone)seen.push({tone,t})
  if(r.light)assert.ok(shining(r)>=0&&shining(r)<=1)
  if(t>.6&&t<9)assert.equal(shining(r),1)
  // Everybody still holds one, but nobody can use it until this one is gone.
  for(const c of r.cars)if(r.light)assert.ok(!canSummon(r,c)&&!summon(r,c)&&(c===user||c.item==='light'))
 },()=>true)
 assert.deepEqual(seen.map(e=>e.tone),['green','yellow','red','over',null])
 ;[0,dwell,2*dwell,3*dwell,3*dwell+dimming].forEach((t,i)=>assert.ok(Math.abs(seen[i].t-t)<2*tick,JSON.stringify(seen)))
 assert.equal(dwell,3);assert.equal(r.light,null)
 // Now the next one can, and this time the first user gets a light too.
 assert.ok(summon(r)==='light'&&user.light==='green'&&r.player.light===null)
})

both('whoever still moves when it is red explodes, and is back two seconds after the light is gone',circuit=>{
 const r=use(scene(circuit,[{s:300},{s:500},{s:700,v:30}])),born=r.time,went=[]
 // Three of them drive on, and the player stops.
 r.cars[1].item='sign'
 run(r,12,()=>{for(const c of r.cars)if(c.wreckedAt===r.time)went.push([c,r.time-born,c.respawnAt-born])},()=>age(r)>1)
 assert.deepEqual(went.map(([c])=>r.cars.indexOf(c)).sort(),[1,2,4])
 for(const [c,at,back] of went){
  assert.ok(Math.abs(at-2*dwell)<2*tick,`${at}`)
  assert.ok(Math.abs(back-(3*dwell+dimming+2))<1e-6,`${back}`)
  assert.ok(!c.respawnAt&&c.blinkEnd>r.time,'back on the road and blinking')
 }
 // It costs no item, and the user never had a light to stop for.
 assert.equal(r.cars[1].item,'sign');assert.ok(r.cars[3].wreckedAt<0&&r.cars[3].v>50)
})

both('it is red for three seconds: whoever drives off before they are over explodes, and afterwards nobody does',circuit=>{
 for(const [until,bang] of [[6.5,true],[8.5,true],[9.02,false]]){
  const r=use(scene(circuit,[{s:300}])),born=r.time;let at=0
  run(r,13,()=>{if(r.player.wreckedAt===r.time)at=r.time-born},()=>age(r)>1&&age(r)<until)
  assert.equal(at>0,bang,`${until} ${at}`)
  if(bang)assert.ok(at>until&&at<until+.3,`${at}`)
  else assert.ok(r.player.v>30)
 }
})

both('the brakes are the same as ever, so whoever is fast has to brake before it turns yellow',circuit=>{
 // Nobody brakes any harder in front of a light, whatever its colour.
 const speed=light=>{
  const r=scene(circuit,[{s:300}]);if(light!==undefined)use(r).light.born-=light
  return run(r,1,()=>{},()=>true).player.v
 }
 for(const light of [.1,3.5,4.5])assert.equal(speed(light),speed())
 // On a straight, yellow is a little too short for a stop from top speed, and long enough for
 // one from less than that. Whoever brakes as soon as the light appears always makes it, with
 // an ultimate and boost as well, and anywhere on the track, the loop included.
 const go=(s,v,from,more)=>{
  const r=use(scene(circuit,[{s,v,model:truck,...more},...[1,2,3].map(i=>({s:s-1200-60*i}))])),p=r.player;let blown=false
  run(r,6.5,()=>{blown||=p.wreckedAt===r.time;if(age(r)<from)p.v=v},()=>age(r)>from)
  return blown
 }
 // The place where the road is straightest from 120 to 300 metres further on.
 const bent=s=>Math.max(...Array.from({length:19},(_,i)=>{const t=road(s+120+10*i);return t.loop?1:Math.abs(t.k)+.02*Math.abs(t.grade)}))
 const straight=Array.from({length:lapLength-400},(_,s)=>s).reduce((a,b)=>bent(b)<bent(a)?b:a)
 assert.ok(go(straight,topSpeed,3.05));assert.ok(!go(straight,45,3.05));assert.ok(!go(straight,topSpeed,2.4))
 for(let i=0;i<26;i++)for(const [v,more] of [[topSpeed,{}],[1.1*(topSpeed+3),{ultimateStart:18,ultimateEnd:33}]])assert.ok(!go(i*lapLength/26+60,v,.25,more),`${i} ${v}`)
})

both('a shield, a ghost and a blinking car can drive on, but only for as long as that lasts',circuit=>{
 const cases=left=>[{model:turtle,ultimateStart:19,ultimateEnd:20+left},{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:20+left},{blinkEnd:20+left}]
 for(const spot of cases(9.5)){const r=run(use(scene(circuit,[{s:300,...spot}])),9.6);assert.ok(r.player.wreckedAt<0&&r.player.v>50,JSON.stringify(spot))}
 for(const spot of cases(7)){
  const r=use(scene(circuit,[{s:300,...spot}]));let at=0
  run(r,9,()=>{if(r.player.wreckedAt===r.time)at=r.time-20})
  assert.ok(Math.abs(at-7)<3*tick,`${JSON.stringify(spot)} ${at}`)
 }
 // Fire does not help.
 const r=use(scene(circuit,[{s:300,model:coupe,ultimateStart:19,ultimateEnd:34}]));run(r,6.1);assert.equal(r.player.wreckedAt>25.9,true)
})

both('whoever has stopped is safe from a push, as long as the brake stays down',circuit=>{
 for(const hold of [true,false]){
  const r=use(scene(circuit,[{s:400},{s:200}])),p=r.player,q=r.cars[1]
  run(r,6.2,()=>{},()=>age(r)>1)
  assert.ok(p.v===0&&p.wreckedAt<0)
  // Somebody who is not solid in the eyes of the light runs into the back of the car.
  place(q,p.s-30,p.x,40);q.respawnAt=0;q.light=null
  let fast=0
  run(r,1.5,()=>{fast=Math.max(fast,p.v)},()=>hold||p.v<2)
  assert.ok(fast>3,`${fast}`);assert.equal(p.wreckedAt<0,hold,`${hold}`)
 }
})

both('nobody who has finished gets one, and the end of the race takes it away',circuit=>{
 const r=scene(circuit,[{s:finish-250},{s:finish+40,finishTime:19},{s:900}]);use(r)
 assert.equal(r.cars[1].light,null)
 run(r,6.5,()=>r.player.finishTime===null)
 assert.ok(r.player.finishTime!==null&&r.player.light===null&&r.player.wreckedAt<0)
 assert.ok(r.done&&r.light===null&&r.cars.every(c=>c.light===null))
 // With nobody left to stop it is of no use.
 const alone=scene(circuit,[{item:'light',s:300},...[1,2,3,4].map(i=>({s:finish+20*i,finishTime:19}))]);assert.ok(!canSummon(alone)&&!summon(alone))
})

both('a wreck of another kind keeps its light, and comes back to it blinking',circuit=>{
 const r=use(scene(circuit,[{s:300}])),p=r.player
 p.respawnAt=r.time+1;p.wreckedAt=r.time
 run(r,1.5);assert.ok(!p.respawnAt&&p.light==='green')
})

both('the violet autopilot stops in time, waits and drives on, anywhere on the track',circuit=>{
 for(const s of [200,700,1200,loopStart-250,loopStart-120,loopStart+60,loopStart+200,lapLength-200])for(const x of [-3,2]){
  const r=use(scene(circuit,[{s:s+400},{model:violet,s,x,v:66,ultimateStart:19,ultimateEnd:34}])),q=r.cars[1];let moved=0,stood=0
  run(r,11,()=>{
   if(q.light==='red'){moved=Math.max(moved,q.v);stood++}
   if(age(r)<.8)assert.ok(q.v>60,`${s} ${q.v}`)
  })
  assert.ok(stood===dwell*hz&&moved<=1&&q.wreckedAt<0,`${s} ${x} ${moved}`);assert.ok(q.v>15,`${s} ${q.v}`)
 }
})

both('CPU drivers of every level stop in time if they get it right, and explode if they do not',circuit=>{
 for(const level of [0,1,2,3])for(const [sound,pick] of [[true,()=>true],[false,p=>p<.5],[false,p=>p>.7]]){
  const seed=seedFor(level,'light',sound,circuit,pick),r=scene(circuit,[{},{s:300},{s:900}]),c=wake(r.cars[1],level,seed,circuit);r.log=[]
  use(r);let moved=0,pressed=0,boosted=0
  run(r,sound?10.5:9,()=>{
   if(c.light==='red'&&!c.respawnAt)moved=Math.max(moved,c.v)
   if(!c.mind.input.brake&&facing(c))pressed=age(r)
   if(c.light==='red'&&c.mind.input.boost)boosted++
  })
  const mistake=r.log.find(e=>e.action==='light')?.mistake,what=`${level} ${sound} ${moved} ${mistake}`
  if(sound){
   assert.ok(c.wreckedAt<0&&moved<=1&&!mistake&&!boosted,what)
   // It keeps its speed for as long as it can, and sets off as soon as it may.
   assert.ok(pressed>1.5&&c.v>10,`${what} ${pressed} ${c.v}`)
  }else assert.ok(c.wreckedAt>0&&/red light|before the light/.test(mistake),what)
 }
})

both('a CPU driver does not run into those who have stopped, nor stop for a light of its own',circuit=>{
 const r=scene(circuit,[{},{s:300,x:0},{s:460,x:0},{s:1100,x:2.5}]),c=wake(r.cars[1],3,3,circuit)
 for(const q of [r.cars[2],r.cars[3]])q.input={brake:false}
 r.cars[1].item='light';summon(r,r.cars[1]);let hit=0
 run(r,9,()=>{for(const q of [r.cars[2],r.cars[3]])q.input={brake:age(r)>2};for(const k in r.contacts)hit=Math.max(hit,r.contacts[k])})
 assert.ok(hit===0&&c.v>50&&c.s>r.cars[2].s&&c.wreckedAt<0,`${hit} ${c.v}`)
})

both('flowers cover the light: a driver who has not seen it drives on, one who has goes by the clock',circuit=>{
 // The truck keeps next to the driver, so the flowers stay.
 const go=from=>{
  const seed=seedFor(3,'light',true,circuit),r=scene(circuit,[{},{s:400,x:-3},{s:395,x:3,model:truck}]),c=wake(r.cars[1],3,seed,circuit),t=r.cars[2]
  const bloom=()=>Object.assign(t,{ultimateStart:r.time-3,ultimateEnd:r.time+12})
  if(from<0){bloom();run(r,1,()=>{place(t,c.s-7,c.x+(c.x>0?-4:4),c.v)})}
  use(r);t.light=null
  run(r,6.3,()=>{t.light=null;place(t,c.s-7,c.x+(c.x>0?-4:4),c.v);if(from>=0&&!t.ultimateEnd&&age(r)>from)bloom()})
  return c
 }
 assert.ok(go(-1).wreckedAt>0);assert.ok(go(1).wreckedAt<0)
 // The page paints them over everything, the light included.
 assert.match(html,/if\(flowers\)both\(\(\)=>windscreen\(g,w,h,r\.time,flowers\)\)/)
})

both('CPU drivers use it when it stops somebody near, and never while there is one',circuit=>{
 const right=seedFor(3,'item:0',true,circuit),rash=seedFor(3,'item:0',false,circuit,p=>p<.45)
 const go=(seed,{ahead=null,behind=null,light=false,seconds=2,s=1000}={})=>{
  const r=scene(circuit,[{s:ahead===null?-900:s+ahead},{s,item:'light',itemAt:20},{s:behind===null?-700:s-behind}]),c=wake(r.cars[1],3,seed,circuit);r.log=[]
  if(light)use(r)
  run(r,seconds,()=>c.item==='light');return {used:!c.item,why:r.log.filter(e=>e.action==='item').at(-1)?.why,log:r.log}
 }
 assert.match(go(right,{ahead:80}).why,/ahead/);assert.match(go(right,{behind:25}).why,/behind/)
 assert.ok(!go(right,{ahead:80,light:true,seconds:5}).used)
 assert.ok(go(rash).log.some(e=>e.mistake==='uses the Red Light too early'))
 // Nobody near and nothing to gain: it waits.
 assert.ok(!go(right).used)
})

both('a driver with a shield ready uses it to drive through',circuit=>{
 const seed=seedFor(3,'light',true,circuit),r=scene(circuit,[{},{s:300,model:turtle,ultimateAt:0}]),c=wake(r.cars[1],3,seed,circuit);r.log=[]
 use(r);run(r,9.2);assert.ok(c.wreckedAt<0&&c.v>45,`${c.v}`);assert.ok(r.log.some(e=>e.action==='ultimate'&&/red light/.test(e.why)))
})

both('in whole races the CPU drivers use it, most of them stop, and every race is over in the end',circuit=>{
 let uses=0,faced=0,booms=0
 const go=seed=>{
  const r=newRace({circuit,level:3,seed,wagon,sign:garage.sign,signal:garage.signal}),p=r.player,trail=[]
  r.cars.forEach((c,i)=>seat(c,(seed*3+i*(1+seed%3))%garage.length));p.mind=mind(intelligence[3].units,seed+7919*4,circuit)
  r.player={...p,s:-1e4,mind:null};r.rivals=r.cars.slice()
  let last=null,i=0
  for(;i<400*hz&&r.cars.some(c=>c.finishTime===null);i++){
   step(r,0,tick)
   if(r.light&&r.light!==last){
    // One at a time: the one before is gone.
    assert.ok(!last||r.light.born-last.born>=3*dwell+dimming-1e-6)
    last=r.light;uses++;faced+=r.cars.filter(c=>c.light).length
   }
   booms+=r.cars.filter(c=>c.wreckedAt===r.time&&c.light==='red'&&c.respawnAt-c.wreckedAt>1.01).length
   if(i%240===0)trail.push(...r.cars.map(c=>[c.s,c.x,c.item,c.light]))
  }
  assert.ok(r.cars.every(c=>c.finishTime!==null))
  return JSON.stringify(trail)
 }
 const once=go(1);assert.equal(go(1),once,'the same seed gives the same race');go(2)
 assert.ok(uses>=9&&booms>0&&booms<.35*faced,`${uses} ${booms} ${faced}`)
})

test('each picture of the light has one lamp on, and the last has none',()=>{
 const {paints,lights}=garage.signal,bright=i=>paints[i].slice(0,3).reduce((a,b)=>a+b)
 const lit=tone=>[[16,24],[24,32],[32,38]].map(([a,b])=>Array.from({length:b-a},(_,i)=>a+i).every(i=>lights[tone][i]===paints[i]))
 assert.deepEqual([lit('red'),lit('yellow'),lit('green'),lit('over')],[[true,false,false],[false,true,false],[false,false,true],[false,false,false]])
 for(const tone in lights){
  assert.equal(lights[tone].length,paints.length)
  lights[tone].forEach((c,i)=>{if(i<16)assert.equal(c,paints[i]);else if(c!==paints[i]&&i%8>1)assert.ok(c[0]+c[1]+c[2]<.45*bright(i),`${tone} ${i}`)})
 }
})
