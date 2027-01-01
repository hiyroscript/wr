// The stop sign: who gets it, where it appears, whom its circle slows down and by how much,
// how long it stays, what happens to
// whoever runs into it, and what the CPU drivers and the autopilot make of it.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,fleet,named,game,drawing}=require('./race.cjs')
const {newRace,step,seat,road,gap,rank,mind,judge,ponder,line,intelligence,floating,bubbleRows,lapLength,topSpeed,finish,loopStart,ringRadius,activateUltimate,summon,canSummon,chaserSpeed,signRadius,slowdown,standing,rising,sinking,rooted,standsUp,erected,heldUp}=game
const {sign:placard}=garage,wagon=fleet[0],gray=named('graphite sports car'),coupe=named('red coupe'),turtle=named('turtle car'),cloud=named('cloud car'),violet=garage.findIndex(c=>c.ultimate==='autopilot'),hz=120,tick=1/hz
// Every rule holds on both tracks.
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}

function place(c,s,x=c.x,v=c.v){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle,course:angle,view:angle,lock:0,yaw:0,slip:0,slide:0,shove:0,roll:0,sway:0})
}
// A race with the given cars on the road and everybody else far behind, all without a driver
// and none of them with an ultimate to come.
function scene(circuit,spots,{time=20,bubbles=false,seed=1}={}){
 const r=newRace({circuit,seed,wagon,sign:placard})
 r.time=time
 if(!bubbles)r.bubbles=[]
 r.cars.forEach((c,i)=>{
  const {model=gray,s=-600-60*i,x=0,v=55,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
// EACH may end it early.
function run(r,seconds,each=()=>{}){
 for(let i=0;i<Math.round(seconds*hz);i++){step(r,0,tick);if(each(r)===false)break}
 return r
}
// A sign that has been there for a while. Car BY put it up.
const sign=(r,by,s,x=0,age=5)=>{const b={by,s,x,heading:road(s).angle,hitbox:placard.hitbox,born:r.time-age,end:r.time+standing-age,struckAt:-9,way:1};r.signs.push(b);return b}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
// The first seed whose driver gets KEY right, or wrong.
function seedFor(level,key,sound,circuit,pick=()=>true){
 for(let seed=1;;seed++){const call=judge(mind(intelligence[level].units,seed,circuit),key,0);if(call.sound===sound&&pick(call.pick))return seed}
}

both('a bubble holds a stop sign or the Racer Chaser at random, and any number of racers can have a sign',circuit=>{
 const row=bubbleRows[0],found={sign:0,chaser:0}
 for(let seed=1;seed<=200;seed++){
  const r=scene(circuit,[{s:row-5,x:4.3},{s:row+300}],{bubbles:true,seed});run(r,.15)
  found[r.player.item]++;assert.equal(r.player.itemAt>20,true)
 }
 assert.ok(found.sign>75&&found.chaser>75&&found.sign+found.chaser===200,JSON.stringify(found))
 // All five take one at once, and only one of them could have the Racer Chaser.
 for(const seed of [drawing('sign',5),drawing('chaser',5)]){
  const r=scene(circuit,[-4.3,4.3].flatMap(x=>bubbleRows.slice(0,3).map(s=>({s:s-6,x}))),{bubbles:true,seed});run(r,.2)
  const items=r.cars.map(c=>c.item)
  assert.equal(items.filter(k=>k==='chaser').length,seed===drawing('sign',5)?0:1)
  assert.equal(items.filter(k=>k==='sign').length,seed===drawing('sign',5)?5:4)
 }
 // Whoever still holds one keeps it, and whoever has finished gets none.
 for(const item of ['sign','chaser']){
  const r=scene(circuit,[{s:row-6,x:4.3,item,itemAt:7},{s:row+300}],{bubbles:true});run(r,.2)
  assert.ok(r.player.item===item&&r.player.itemAt===7&&r.bubbles.some(b=>!floating(r,b)))
 }
 const r=scene(circuit,[{},{s:finish+row-6,x:4.3,finishTime:19}],{bubbles:true});run(r,.2);assert.equal(r.cars[1].item,null)
})

both('it fades in on the road behind whoever puts it up, in any place, and is used up',circuit=>{
 for(const [s,x] of [[300,-6],[1200,0],[loopStart+90,4],[lapLength+2,1.5]])for(const ahead of [true,false]){
  const r=scene(circuit,[{s,x,item:'sign'},{s:ahead?s+60:s-60}]),p=r.player
  assert.ok(canSummon(r)&&rank(r,p)===(ahead?2:1));assert.equal(summon(r),'sign')
  const [b]=r.signs
  assert.ok(r.signs.length===1&&p.item===null&&!canSummon(r)&&!summon(r)&&!r.chaser)
  assert.ok(b.by===p&&b.x===x&&Math.abs(gap(p,b)-signRadius)<1e-9)
  assert.equal(erected(r,b),0)
  let last=0
  run(r,rising-tick,()=>{const now=erected(r,b);assert.ok(now>last&&now<1);last=now})
  run(r,2*tick);assert.equal(erected(r,b),1);assert.ok(b.s===s-signRadius&&b.x===x)
 }
 // Everybody can have one on the road, and more than one.
 const r=scene(circuit,[{s:300},{s:400},{s:500},{s:600},{s:700}])
 for(let i=0;i<3;i++){for(const c of r.cars){c.item='sign';assert.equal(summon(r,c),'sign')}run(r,.5)}
 assert.equal(r.signs.length,15);assert.ok(r.signs.every(b=>standsUp(r,b)))
 // Not from a wreck, which keeps the item, and not after the finish.
 const w=scene(circuit,[{s:300,item:'sign',respawnAt:20.5}]);assert.ok(!canSummon(w)&&!summon(w)&&!w.signs.length)
 run(w,1);assert.ok(w.player.item==='sign'&&canSummon(w))
 const f=scene(circuit,[{s:finish-3,item:'sign'}]);run(f,.3);assert.ok(f.done&&!f.player.item&&!canSummon(f))
 assert.deepEqual(newRace({circuit}).signs,[])
})

both('inside its circle everybody has exactly 0.8 times the speed, until the moment they leave it',circuit=>{
 assert.equal(slowdown,.8);assert.ok(signRadius<ringRadius*.6)
 const ways={'at full speed':{v:topSpeed},'from rest':{v:0,far:2},'with boost':{v:63,boost:true},'with an ultimate':{v:66,ultimateStart:19,ultimateEnd:34}}
 for(const [way,{far=30,boost=false,...more}] of Object.entries(ways)){
  // Past the sign itself, 3.5 metres to the side.
  const s=100,x=3.5,[r,free]=[true,false].map(there=>{const r=scene(circuit,[{s:s-far,...more},{}]);if(there)sign(r,r.cars[1],s,x);return r})
  const p=r.player,q=free.player;let inside=0,after=0
  for(let i=0;i<(far<9?1.6:1)*hz;i++){
   step(r,0,tick,false,boost);step(free,0,tick,false,boost)
   const within=Math.hypot(gap(p,r.signs[0]),p.x-x)<=signRadius
   if(within)inside++;else if(p.s>s)after++
   assert.equal(p.rate,within?slowdown:1,way)
   assert.ok(Math.abs(p.v/q.v/(within?slowdown:1)-1)<.012,`${way} ${p.s} ${p.v} ${q.v}`)
  }
  assert.ok(inside>15&&after>5,`${way} ${inside} ${after}`)
  // A pass at full speed costs a quarter of the way through, and no more.
  if(far===30)assert.ok(Math.abs(q.s-p.s-(1/slowdown-1)*2*Math.sqrt(signRadius**2-x*x))<.25,`${way} ${q.s-p.s}`)
 }
 // Two circles that overlap are no worse than one.
 const r=scene(circuit,[{s:700,v:topSpeed},{}]);sign(r,r.cars[1],702,3);sign(r,r.cars[2],703,-3);run(r,.02);assert.equal(r.player.rate,slowdown)
})

both('the edge of the circle is the same all around, and it spares its owner, a ghost, a shield and a blinking car',circuit=>{
 for(const s of [250,1200,loopStart+90,2*lapLength]){
  const r=scene(circuit,[{}, {s}]),[,by,c]=r.cars,b=sign(r,by,s,1)
  for(let a=0;a<2*Math.PI;a+=.3)for(const far of [.96,1.04]){
   const u=signRadius*far*Math.cos(a),k=road(s).k
   place(c,s+u/(1-k*1),1+signRadius*far*Math.sin(a),0)
   assert.equal(heldUp(r,c),far<1,`${s} ${a} ${far}`)
  }
 }
 const s=700
 for(const [who,more] of Object.entries({anybody:{},owner:{},ghost:{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:34},shield:{model:turtle,ultimateStart:19,ultimateEnd:34},blinking:{blinkEnd:23},fire:{model:coupe,ultimateStart:19,ultimateEnd:34}})){
  const r=scene(circuit,[{},{s:s-3,v:50,...more}]),[p,c]=r.cars;sign(r,who==='owner'?c:p,s,3);step(r,0,tick)
  assert.equal(c.rate,who==='anybody'||who==='fire'?slowdown:1,who)
 }
 // The Racer Chaser is no racer: the circles do not slow it down, and it goes round the signs.
 const r=scene(circuit,[{s:300},{s:460}]);r.player.item='chaser';summon(r)
 const cop=r.chaser,own=cop.s;for(let i=0;i<4;i++)for(const x of [-3.5,3.5])sign(r,r.cars[2],380+30*i,x)
 let inside=0
 run(r,3.5,()=>{place(r.cars[1],cop.s+120,0,60);if(r.signs.some(b=>Math.hypot(gap(b,cop),b.x-cop.x)<signRadius-.2)){inside++;assert.ok(cop.v>chaserSpeed-1.5&&cop.struckAt<0&&cop.rate===1,`${cop.v}`)}
  assert.ok(!r.signs.some(b=>Math.abs(gap(b,cop))<2&&Math.abs(b.x-cop.x)<cop.hitbox.wide+.55),`${cop.s} ${cop.x}`)})
 assert.ok(inside>20&&cop.s>own+200,`${inside} ${cop.s-own}`)
})

both('it stands for 15 seconds, then it fades away and does nothing',circuit=>{
 assert.equal(standing,15)
 const r=scene(circuit,[{s:700,item:'sign',v:0},{s:690,v:0}]),[p,q,z]=r.cars;summon(r)
 const contact=c=>Math.hypot(gap(c,r.signs[0]),c.x)<1
 // One car waits in the circle and another one where the sign is.
 const [b]=r.signs,hold=()=>{place(p,900,0,0);place(q,b.s,3,0);place(z,b.s,0,0)}
 let bangs=0
 run(r,standing-tick,()=>{assert.ok(r.signs[0]===b&&q.rate===slowdown);if(r.time-b.born>rising+tick){assert.ok(z.struckAt===r.time&&!contact(z));bangs++}hold()})
 assert.ok(bangs>1000&&erected(r,b)===1)
 run(r,2*tick,hold);assert.ok(q.rate===1&&!standsUp(r,b)&&!rooted(r,b))
 let last=1
 run(r,sinking-4*tick,()=>{const now=erected(r,b);assert.ok(now<last&&now>0&&q.rate===1&&z.struckAt<b.end);last=now;hold()})
 run(r,5*tick,hold);assert.equal(r.signs.length,0)
 // It does not go with its owner's car.
 const w=scene(circuit,[{},{s:700,item:'sign'}]),[a,c]=w.cars;summon(w,c);Object.assign(c,{respawnAt:w.time+1});run(w,.2);place(a,w.signs[0].s,3,50);step(w,0,tick);assert.equal(a.rate,slowdown)
})

test('its hitbox is the outline of the sign and its foot, seen from above',()=>{
 const {data}=placard.shell,{pieces,wide,reach}=placard.hitbox,inside=(x,z)=>pieces.some(piece=>piece.every(([a,b,p,q])=>(x-a)*p+(z-b)*q<.03))
 let widest=0
 for(let i=0;i<data.length;i+=7){widest=Math.max(widest,Math.abs(data[i]));assert.ok(inside(data[i],data[i+2]),`${data[i]} ${data[i+2]}`)}
 assert.ok(Math.abs(wide-widest)<.01&&reach<.65,`${wide} ${widest} ${reach}`)
 // There is nothing in front of the plate or next to it.
 for(const [x,z] of [[.66,0],[-.66,0],[0,.5],[0,-.5],[.55,-.3],[.5,.35]])assert.ok(!inside(x,z),`${x} ${z}`)
})

both('the sign itself is solid: whoever runs into it loses speed and gets round it, and it stays where it is',circuit=>{
 // Car C drives straight down its lane into a sign that is ACROSS metres to the side.
 const go=({model=gray,x=0,across=0,there=true,age=5,own=false,...more}={})=>{
  const s=100,r=scene(circuit,[{},{model,s:s-25,x,v:60,...more}]),[p,c]=r.cars,b=there&&sign(r,own?c:p,s,x+across,age);let low=99,deep=0
  run(r,2,()=>{
   low=Math.min(low,c.v)
   if(b&&b.end>r.time&&c.struckAt===r.time&&Math.abs(gap(c,b))<.3)deep=Math.max(deep,1-Math.abs(c.x-b.x))
   // It holds its lane on a road that hardly bends here.
   const {angle}=road(c.s);if(c.struckAt<0)Object.assign(c,{heading:angle,course:angle,x,lock:0,yaw:0})
  })
  return {c,b,low,deep,hit:c.struckAt>0,s:c.s}
 }
 for(let model=0;model<garage.length;model++){
  const free=go({model,there:false}),{wide}=garage[model].hitbox
  for(const across of [0,.3,-.7,wide+.3]){
   const a=go({model,across}),what=`${garage[model].name} ${across} ${a.low} ${a.s}`
   assert.ok(a.hit&&a.low<free.low-2&&(across>1||a.low<48)&&a.low>10,what)
   // It is past the sign and under way again two seconds later, and not inside it on the way.
   assert.ok(a.s>a.b.s+20&&a.s<free.s-(across>1?1:8)&&a.c.v>a.low&&!a.c.respawnAt&&a.deep<.2,what)
   assert.ok(a.b.s===100&&a.b.x===across&&a.b.struckAt>0)
  }
  // Next to it there is only the circle.
  const wider=go({model,across:wide+placard.hitbox.wide+.1});assert.ok(!wider.hit&&free.s-wider.s<3.5,garage[model].name)
 }
 // Right at the rail it lets them out on the side of the road.
 for(const side of [-1,1]){const a=go({x:side*6.2,across:side*.5});assert.ok(a.hit&&a.s>a.b.s+20&&side*a.c.x<6.2,`${side} ${a.s} ${a.c.x}`)}
 // Its owner has to look out as well. A ghost, a shield and a blinking car pass through, and
 // it is not in the way of anybody before it is all there.
 assert.ok(go({own:true}).hit)
 for(const more of [{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:34},{model:turtle,ultimateStart:19,ultimateEnd:34},{blinkEnd:23},{age:-.1},{age:standing-.2}])assert.ok(!go(more).hit,JSON.stringify(more))
 // Nobody gets stuck on it, not even from rest.
 const r=scene(circuit,[{},{s:96,v:0}]),c=r.cars[1];sign(r,r.player,100);run(r,4);assert.ok(c.struckAt>0&&c.s>120,`${c.s}`)
})

both('CPU drivers see it and go round it, better ones more often, and keep to the road',circuit=>{
 let bangs=0
 const through=(level,there=true)=>{
  let met=0,n=0
  for(const s of [300,1200,2100,3300])for(const x of [-5,-3.5,-2,2,3.5,5])for(const seed of [1,2]){
   const r=scene(circuit,[{},{s,x:line(s)}]),q=wake(r.cars[1],level,seed,circuit),b=sign(r,r.player,s+130,x,1)
   if(!there)r.signs=[]
   let hit=false
   run(r,3,()=>{hit||=Math.hypot(gap(b,q),q.x-x)<signRadius-.1;assert.ok(!q.respawnAt)})
   met+=hit;n++;bangs+=level===3&&there&&q.struckAt>0
  }
  return met/n
 }
 const easy=through(0),brutal=through(3),blind=through(3,false)
 assert.ok(brutal<.2&&brutal<easy&&easy<.6&&blind>.45,`${easy} ${brutal} ${blind}`)
 assert.equal(bangs,0,'the best ones never run into the sign')
 // What a driver knows about it: nothing about its own, one that is gone or one behind it.
 const view=(change=()=>{})=>{const r=scene(circuit,[{},{s:300}]),q=wake(r.cars[1],3,1,circuit),b=sign(r,r.player,350,2.5);change(r,q,b);return ponder(r,q)}
 const known=view();assert.equal(known.view.signs.length,1);assert.ok(known.options.some(o=>o.kind==='dodge'&&o.hazard==='sign'))
 for(const change of [(r,q,b)=>b.by=q,(r,q,b)=>b.end=r.time-.1,(r,q,b)=>b.s=280,(r,q,b)=>b.s=500]){
  const w=view(change).view,mine=String(change).includes('by=q')
  assert.equal(w.signs.length,0)
  // It has to go round the sign itself, whoever put it up.
  assert.equal(w.hazards.some(h=>h.kind==='post'),mine)
 }
 // It is not worth a crash.
 for(const beside of [true,false]){
  const r=scene(circuit,[{},{s:60,v:60},{s:beside?60:-900,x:-4,v:60}]);wake(r.cars[1],3,1,circuit);sign(r,r.player,105,3.6)
  assert.equal(ponder(r,r.cars[1]).plan.kind==='dodge',!beside)
 }
})

both('CPU drivers put it up in front of whoever follows them, or to make room for the next bubble',circuit=>{
 for(const level of [0,3]){
  const right=seedFor(level,'item:0',true,circuit),rash=seedFor(level,'item:0',false,circuit,p=>p<.5),slow=seedFor(level,'item:0',false,circuit,p=>p>.5)
  // The driver of car 1 holds it. Somebody follows BEHIND metres back, ACROSS metres to the side.
  const go=(seed,{behind=20,across=0,x=0,s=300,seconds=1,bubbles=false,...more}={})=>{
   const r=scene(circuit,[{},{s,x,v:58,item:'sign',itemAt:15},{s:s-behind,x:across,v:58,...more}],{bubbles}),q=wake(r.cars[1],level,seed,circuit)
   r.log=[];run(r,seconds,()=>!r.signs.length)
   return {r,q,up:!!r.signs.length,log:r.log.filter(e=>/item/.test(e.action))}
  }
  const a=go(right);assert.ok(a.up&&!a.q.item&&a.r.signs[0].by===a.q&&!a.r.chaser);assert.match(a.log.at(-1).why,/right behind/)
  // Whoever it was meant for drives into it, or has to swerve.
  assert.ok(gap(a.r.signs[0],a.r.cars[2])<signRadius+20)
  // Nobody there, too far away, on the other side of the road, or it would do nothing to them.
  for(const more of [{behind:-20},{behind:90},{x:-3.5,across:4.5,s:80,seconds:.6},{model:turtle,ultimateStart:19,ultimateEnd:34},{model:cloud,ghost:true,ultimateStart:19,ultimateEnd:34}]){const w=go(right,more);assert.ok(!w.up&&w.q.item==='sign',JSON.stringify(more))}
  // On its own it uses it before the next row, so that it can get something new there.
  const alone=go(right,{behind:400,s:bubbleRows[0]-140,seconds:4,bubbles:true});assert.ok(alone.up&&alone.r.signs[0].s<bubbleRows[0]);assert.match(alone.log.at(-1).why,/room/)
  assert.ok(go(rash,{behind:400}).log.some(e=>e.mistake==='puts the stop sign up too early'))
  assert.ok(!go(slow).up)
 }
})

both('in whole races the CPU drivers use both items, and several signs stand at the same time',circuit=>{
 let signs=0,most=0,slowed=0,cops=0
 const go=seed=>{
  const r=newRace({circuit,level:2,seed,wagon,sign:placard}),p=r.player,trail=[]
  r.cars.forEach((c,i)=>seat(c,(seed*3+i*(1+seed%3))%garage.length));p.mind=mind(intelligence[2].units,seed+7919*4,circuit)
  r.player={...p,s:-1e4,mind:null};r.rivals=r.cars.slice()
  let known=new Set(),cop=null
  for(let i=0;i<80*hz;i++){
   step(r,0,tick)
   for(const b of r.signs)if(!known.has(b)){known.add(b);signs++}
   if(r.chaser&&r.chaser!==cop){cop=r.chaser;cops++}
   most=Math.max(most,r.signs.length);slowed+=r.cars.some(c=>c.rate<1)
   if(i%120===0)trail.push(...r.cars.map(c=>[c.s,c.x,c.item]),r.signs.map(b=>[b.s,b.x]))
  }
  return JSON.stringify(trail)
 }
 const once=go(1),counted=signs;assert.equal(go(1),once,'the same seed gives the same race');assert.equal(signs,2*counted)
 go(2);go(3)
 assert.ok(signs>8&&most>=3&&slowed>0&&cops>0,`${signs} ${most} ${slowed} ${cops}`)
})

both('the violet autopilot goes round it where there is room',circuit=>{
 let passes=0,through=0
 for(const s of [300,800,1200,2100,3000])for(const x of [-5,-4,-2.5,2.5,4,5]){
  const r=scene(circuit,[{},{model:violet,s,x:0,v:66,ultimateStart:19,ultimateEnd:34}]),q=r.cars[1];let hit=0
  sign(r,r.player,s+150,x);run(r,3.2,()=>{hit+=q.rate<1})
  assert.ok(q.struckAt<0);passes++;through+=hit>0
 }
 assert.ok(through<=.35*passes,`${through} of ${passes}`)
})
