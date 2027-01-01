// The traffic cone: who gets it, where it appears, that it stops everybody like the rail at the
// side of the road, how to get off it, how long it stays, and what the CPU drivers, the autopilot
// and the Racer Chaser make of it.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,fleet,named,game}=require('./race.cjs')
const {newRace,step,seat,road,gap,mind,judge,ponder,line,intelligence,floating,bubbleRows,lapLength,topSpeed,finish,loopStart,summon,canSummon,signRadius,standing,rising,sinking,standsUp,erected,firm,droppedAt,contact}=game
const {cone,sign,signal}=garage,wagon=fleet[0],gray=named('graphite sports car'),coupe=named('red coupe'),turtle=named('turtle car'),cloud=named('cloud car'),wings=named('red jet plane'),violet=garage.findIndex(c=>c.ultimate==='autopilot'),hz=120,tick=1/hz
// Every rule holds on both tracks.
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}

function place(c,s,x=c.x,v=c.v,turn=0){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle+turn,course:angle+turn,view:angle,lock:0,yaw:0,slip:0,slide:0,shove:0,roll:0,sway:0})
}
// A race with the given cars on the road and everybody else far behind, all without a driver
// and none of them with an ultimate to come.
function scene(circuit,spots,{time=20,bubbles=false,seed=1,...items}={}){
 const r=newRace({circuit,seed,wagon,cone,...items})
 r.time=time
 if(!bubbles)r.bubbles=[]
 r.cars.forEach((c,i)=>{
  const {model=gray,s=-600-60*i,x=0,v=55,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
// EACH may end it early.
function run(r,seconds,each=()=>{},dt=tick){
 for(let i=0;i<Math.round(seconds/dt);i++){step(r,0,dt);if(each(r)===false)break}
 return r
}
// A cone that has been there for a while. Car BY dropped it.
const put=(r,by,s,x=0,age=5)=>{const b={by,s,x,heading:road(s).angle,hitbox:cone.hitbox,born:r.time-age,end:r.time+standing-age,firm:true};r.cones.push(b);return b}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
const active={ultimateStart:19,ultimateEnd:34}
// How deep a car is in a cone, in metres.
const into=(c,b)=>contact(c,b)?.depth||0
// The first seed whose driver gets KEY right, or wrong.
function seedFor(level,key,sound,circuit,pick=()=>true){
 for(let seed=1;;seed++){const call=judge(mind(intelligence[level].units,seed,circuit),key,0);if(call.sound===sound&&pick(call.pick))return seed}
}

both('a bubble holds a cone as often as any other item, and any number of racers can have one',circuit=>{
 const row=bubbleRows[0],found={}
 for(let seed=1;seed<=400;seed++){
  const r=scene(circuit,[{s:row-5,x:4.3},{s:row+300}],{bubbles:true,seed,sign,signal});run(r,.15)
  found[r.player.item]=(found[r.player.item]||0)+1
 }
 assert.ok(Object.keys(found).length===4&&Object.values(found).every(n=>n>70&&n<130),JSON.stringify(found))
 // All four racers have one at once, first place as well, and there are some on the road already.
 for(let seed=1,all=false;!all;seed++){
  assert.ok(seed<400)
  const r=scene(circuit,[-4.3,4.3].flatMap(x=>bubbleRows.slice(0,2).map(s=>({s:s-6,x}))),{bubbles:true,seed});put(r,r.player,900);put(r,r.cars[1],950);run(r,.2)
  all=r.cars.every(c=>c.item==='cone')
 }
 // Without the cone there is none in the bubbles.
 const bare=newRace({circuit,wagon,sign});assert.ok(bare.pylon===null&&!bare.cones.length)
})

both('it fades in on the road right behind whoever drops it, in any place, and is used up',circuit=>{
 for(const [s,x] of [[300,-7],[1200,0],[loopStart+90,4],[lapLength+2,1.5]])for(const ahead of [true,false])for(const v of [0,topSpeed]){
  const r=scene(circuit,[{s,x,v,item:'cone'},{s:ahead?s+60:s-60}]),p=r.player
  assert.ok(canSummon(r));assert.equal(summon(r),'cone')
  const [b]=r.cones
  assert.ok(r.cones.length===1&&p.item===null&&!canSummon(r)&&!summon(r)&&!r.signs.length&&!r.chaser)
  assert.ok(b.by===p&&b.x===x&&Math.abs(gap(p,b)-droppedAt)<1e-9&&b.end-b.born===15)
  // There is some road between the two, even for the longest car.
  for(const {hitbox} of garage)assert.ok(droppedAt-Math.max(...hitbox.pieces.flat().map(p=>-p[1]))-cone.hitbox.reach>.5)
  assert.equal(erected(r,b),0)
  let last=0
  run(r,rising-tick,()=>{const now=erected(r,b);assert.ok(now>last&&now<1);last=now})
  run(r,2*tick);assert.equal(erected(r,b),1);assert.ok(b.s===s-droppedAt&&b.x===x&&p.struckAt<0)
 }
 // Everybody can have one on the road, and more than one.
 const r=scene(circuit,[{s:300},{s:400},{s:500},{s:600}])
 for(let i=0;i<3;i++){for(const c of r.cars){c.item='cone';assert.equal(summon(r,c),'cone')}run(r,.5)}
 assert.equal(r.cones.length,12);assert.ok(r.cones.every(b=>firm(r,b)))
 // Not from a wreck, which keeps the item, and not after the finish.
 const w=scene(circuit,[{s:300,item:'cone',respawnAt:20.5}]);assert.ok(!canSummon(w)&&!summon(w)&&!w.cones.length)
 run(w,1);assert.ok(w.player.item==='cone'&&canSummon(w))
 const f=scene(circuit,[{s:finish-3,item:'cone'}]);run(f,.3);assert.ok(f.done&&!f.player.item&&!canSummon(f))
 assert.deepEqual(newRace({circuit}).cones,[])
})

test('its hitbox is the outline of the plate, without the shadow',()=>{
 const {data}=cone.shell,{pieces,wide,reach}=cone.hitbox,inside=(x,z,more=0)=>pieces.some(piece=>piece.every(([a,b,p,q])=>(x-a)*p+(z-b)*q<more))
 let widest=0
 for(let i=0;i<data.length;i+=7)if(data[i+1]>.1){widest=Math.max(widest,Math.abs(data[i]));assert.ok(inside(data[i],data[i+2],.01),`${data[i]} ${data[i+2]}`)}
 assert.ok(Math.abs(wide-widest)<.01&&reach<wide+.02,`${wide} ${widest} ${reach}`)
 // Every side faces outwards, and there is nothing next to the plate.
 for(const [x,z,u,v] of pieces[0]){assert.ok(Math.abs(Math.hypot(u,v)-1)<1e-9&&x*u+z*v>.4);assert.ok(!inside(1.02*x,1.02*z))}
 // It is as large as a barrier has to be to show over the roof of a car, but lower than most.
 assert.ok(cone.height>1.1&&cone.height<1.25&&wide>.7&&wide<.8,`${cone.height} ${wide}`)
})

// Car C of the MODEL drives straight on into a cone that is ACROSS metres to the side. The road
// is straight here on both tracks.
function go(circuit,{model=gray,x=0,across=0,there=true,age=5,own=false,seconds=2,turn=0,dt=tick,...more}={}){
 const s=100,r=scene(circuit,[{},{model,s:s-25,x,v:60,...more}]),[p,c]=r.cars,b=put(r,own?c:p,s,x+across,age);let low=99,deep=0,wide=0
 if(!there)r.cones=[]
 run(r,seconds,()=>{
  low=Math.min(low,c.v);wide=Math.max(wide,Math.abs(c.x-x))
  if(there&&b.end>r.time)deep=Math.max(deep,into(c,b))
  // It holds its lane up to there.
  const {angle}=road(c.s);if(c.struckAt<0)Object.assign(c,{heading:angle,course:angle,x,lock:0,yaw:0})
  else if(turn)c.input={turn}
 },dt)
 return {r,c,b,low,deep,wide,hit:c.struckAt>0,s:c.s-s}
}

both('nobody gets through it, whatever they drive and whatever protects them, and it stays where it is',circuit=>{
 const ways={'any car':{},owner:{own:true},ghost:{model:cloud,ghost:true,...active},shield:{model:turtle,...active},fire:{model:coupe,...active},blinking:{blinkEnd:30},boost:{boost:true}}
 for(const [way,more] of Object.entries(ways))for(const model of more.model===undefined?garage.keys():[more.model])for(const across of [0,.15]){
  const a=go(circuit,{...more,model,across}),what=`${way} ${garage[model].name} ${across} ${a.low} ${a.s} ${a.deep}`
  // It stops dead within one step, and does not come out on the other side.
  assert.ok(a.hit&&a.low<12&&a.deep<.03,what)
  if(!across)assert.ok(a.low<.5,what)
  assert.ok(!a.c.respawnAt&&a.r.cones[0]===a.b&&a.b.s===100&&a.b.x===across,what)
 }
 // The same at any frame rate.
 for(const dt of [1/30,1/60,1/240]){const a=go(circuit,{dt});assert.ok(a.hit&&a.low<1&&a.deep<.03&&a.s<-1,`${dt} ${a.low} ${a.s}`)}
 // It stops a car from the side and from behind as well.
 for(const [spot,turn] of [[[100,3.2],-Math.PI/2],[[104.5,0],Math.PI]]){
  const r=scene(circuit,[{},{}]),c=r.cars[1];put(r,r.player,100);place(c,...spot,12,turn);run(r,.5)
  assert.ok(c.struckAt>0&&(turn<-2||turn>2?c.s>102:c.x>1.5),`${turn} ${c.s} ${c.x}`)
 }
})

both('whoever clips it loses less speed, whoever misses it none, and it throws nobody across the road',circuit=>{
 for(let model=0;model<garage.length;model++){
  const free=go(circuit,{model,there:false}),{wide}=garage[model].hitbox,edge=wide+cone.hitbox.wide
  const lows=[.5,.9].map(k=>{const a=go(circuit,{model,across:k*edge});assert.ok(a.hit&&a.wide<4&&Math.abs(a.c.shove)<9,`${garage[model].name} ${k} ${a.wide}`);return a.low})
  assert.ok(lows[1]>lows[0]+5&&lows[1]<free.low-1,`${garage[model].name} ${lows} ${free.low}`)
  // Next to it nothing happens at all. There is no circle around it.
  const beside=go(circuit,{model,across:edge+.03});assert.ok(!beside.hit&&Math.abs(free.s-beside.s)<1e-9,garage[model].name)
 }
})

both('with its nose against it a car stays there until the driver turns away, to either side',circuit=>{
 for(const model of garage.keys()){
  const stuck=go(circuit,{model,seconds:4});assert.ok(stuck.c.v<1&&stuck.s<-1&&stuck.c.propped,`${garage[model].name} ${stuck.c.v} ${stuck.s}`)
  for(const turn of [-1,1]){
   // Turn until it is off the cone, then straighten up. The wings of the plane brush past it.
   const r=scene(circuit,[{},{model,s:100-4,v:0}]),c=r.cars[1];put(r,r.player,100);let free=0
   run(r,5,()=>{
    const {angle}=road(c.s);c.input={turn:c.propped?turn:Math.max(-1,Math.min(1,4*(angle-c.course)))}
    if(!free&&gap(c,r.cones[0])>1)free=r.time
   })
   assert.ok(free&&free<23.6&&Math.sign(c.x)===turn&&c.s>(model===wings?106:110),`${garage[model].name} ${turn} ${free} ${c.s} ${c.x}`)
  }
 }
 // It points the short way round, but not into the rail.
 const way=(x,across)=>go(circuit,{x,across}).c.propped
 assert.ok(way(0,.1)===-1&&way(0,-.1)===1&&way(6.6,-.1)===-1&&way(-6.6,.1)===1)
 // Between the cone and the rail there is no way through either if the car is wider than that.
 for(const side of [-1,1]){
  const r=scene(circuit,[{},{s:80,x:side*6.9,v:60}]),c=r.cars[1],b=put(r,r.player,100,side*5.7);run(r,3,()=>assert.ok(into(c,b)<.03))
  assert.ok(c.struckAt>0&&c.s<100&&c.v<1,`${side} ${c.s} ${c.x}`)
 }
})

both('it is a barrier for 15 seconds, then it fades away and does nothing',circuit=>{
 const r=scene(circuit,[{s:100+droppedAt,item:'cone',v:50},{s:80,v:30}]),c=r.cars[1];summon(r)
 const [b]=r.cones
 run(r,standing-tick,()=>{assert.ok(r.cones[0]===b);assert.ok(into(c,b)<.03&&c.s<100,`${r.time} ${c.s}`)})
 assert.ok(c.propped&&erected(r,b)===1&&c.v<1)
 run(r,2*tick);assert.ok(!standsUp(r,b)&&!firm(r,b)&&!c.propped)
 let last=1
 run(r,sinking-4*tick,()=>{const now=erected(r,b);assert.ok(now<last&&now>0);last=now})
 run(r,5*tick);assert.equal(r.cones.length,0)
 // The car that it has held up drives off right over the spot.
 run(r,1);assert.ok(c.s>105&&c.v>15,`${c.s} ${c.v}`)
})

both('it is in the way from the first moment, but not before nobody is on the spot',circuit=>{
 // Somebody follows a few metres behind.
 const r=scene(circuit,[{s:100,v:60,item:'cone'},{s:88,v:60}]),q=r.cars[1];summon(r);assert.ok(firm(r,r.cones[0]))
 run(r,.3);assert.ok(q.struckAt>0&&q.v<1,`${q.v}`)
 // Somebody is right there already, drives on and is none the worse for it. The next one is held up.
 const a=scene(circuit,[{s:100,v:60,item:'cone'},{s:94.6,v:60},{s:70,v:60}]),[,on,next]=a.cars;summon(a);assert.ok(!firm(a,a.cones[0]))
 run(a,.2,()=>assert.ok(on.struckAt<0&&on.v>59));assert.ok(firm(a,a.cones[0])&&on.s>102)
 run(a,.5);assert.ok(next.struckAt>0&&next.s<94)
 // A car that stays on the spot is free to go, whenever that is.
 const w=scene(circuit,[{s:100,v:60,item:'cone'},{s:95.5,v:0}]);w.cars[1].input={brake:true};summon(w);run(w,2);assert.ok(!firm(w,w.cones[0])&&w.cars[1].struckAt<0)
 w.cars[1].input={};run(w,2);assert.ok(firm(w,w.cones[0])&&w.cars[1].s>105)
})

both('nobody is put back on the road in a cone or right in front of one',circuit=>{
 for(const x of [-6.5,-2,0,3,6.5])for(const ds of [-1,0,2,8]){
  const r=scene(circuit,[{s:100,x,respawnAt:20.1,v:0}]),p=r.player;put(r,r.cars[1],100+ds,x);run(r,1.5)
  assert.ok(!p.respawnAt&&p.struckAt<0&&p.s>102,`${x} ${ds} ${p.s} ${p.x}`)
 }
 // One that blinks is held up too, and it is solid again later.
 const r=scene(circuit,[{s:70,v:60,blinkEnd:22.9}]),p=r.player;put(r,r.cars[1],100);run(r,2);assert.ok(p.blinkEnd&&p.v<1&&p.s<100)
 run(r,1);assert.ok(!p.blinkEnd&&!p.respawnAt&&p.s<100)
})

both('CPU drivers see it and go round it, better ones more often, and none of them stays stuck on one',circuit=>{
 const count=(level,there=true)=>{
  let hits=0,n=0
  for(const s of [300,1200,2100,3300])for(const off of [-1,0,1])for(let seed=1;seed<=6;seed++){
   const r=scene(circuit,[{},{s,x:line(s),v:60}]),q=wake(r.cars[1],level,seed,circuit),b=put(r,r.player,s+130,Math.max(-6,Math.min(6,line(s+130)+off)),1)
   if(!there)r.cones=[]
   let hit=false
   run(r,5,()=>{hit||=Math.abs(gap(q,b))<2.5&&Math.abs(q.x-b.x)<q.hitbox.wide+b.hitbox.wide;assert.ok(!q.respawnAt)})
   assert.ok(q.s>s+150,`${level} ${s} ${off} ${seed} ${q.s}`)
   hits+=hit||q.struckAt>0;n++
  }
  return hits/n
 }
 const easy=count(0),brutal=count(3),blind=count(3,false)
 assert.ok(blind>.6&&easy<.3&&brutal<.03&&brutal<=easy,`${blind} ${easy} ${brutal}`)
 // What a driver knows about it: its own counts as well, but not one that is gone or behind it. No
 // shield and no ghost is of any help.
 const view=(change=()=>{})=>{const r=scene(circuit,[{},{s:60,x:line(60)}]),q=wake(r.cars[1],3,1,circuit),b=put(r,r.player,110,line(110));change(r,q,b);return ponder(r,q)}
 for(const change of [()=>{},(r,q,b)=>b.by=q,(r,q)=>{seat(q,turtle);Object.assign(q,active)},(r,q)=>{seat(q,cloud);Object.assign(q,active,{ghost:true})},(r,q)=>q.blinkEnd=24]){
  const w=view(change);assert.equal(w.view.hazards.filter(h=>h.kind==='cone').length,1)
  assert.ok(w.options.some(o=>o.kind==='dodge'&&o.hazard==='cone')&&w.plan.kind==='dodge',`${change} ${w.plan.kind}`)
 }
 for(const change of [(r,q,b)=>b.end=r.time-.1,(r,q,b)=>b.s=40,(r,q,b)=>b.s=260])assert.equal(view(change).view.hazards.length,0)
 // Right in front of one, from rest, in any place: every level is past it soon.
 for(const level of [0,3])for(const x of [-6.5,-3,0,3,6.5])for(const d of [-.5,0,.5]){
  const r=scene(circuit,[{},{s:95,x,v:0}]),q=wake(r.cars[1],level,3,circuit);put(r,r.player,100,x+d);run(r,3.5,()=>q.s<106)
  assert.ok(q.s>=106,`${level} ${x} ${d} ${q.s}`)
 }
})

both('CPU drivers drop it in front of whoever follows them, or to make room for the next bubble',circuit=>{
 for(const level of [0,3]){
  const right=seedFor(level,'item:0',true,circuit),rash=seedFor(level,'item:0',false,circuit,p=>p<.5),slow=seedFor(level,'item:0',false,circuit,p=>p>.5)
  // The driver of car 1 holds it. Somebody follows BEHIND metres back, ACROSS metres to the side.
  const use=(seed,{behind=20,across=0,x=0,s=100,seconds=1,bubbles=false,...more}={})=>{
   const r=scene(circuit,[{},{s,x,v:58,item:'cone',itemAt:15},{s:s-behind,x:across,v:58,...more}],{bubbles}),q=wake(r.cars[1],level,seed,circuit)
   r.log=[];run(r,seconds,()=>!r.cones.length)
   return {r,q,down:!!r.cones.length,log:r.log.filter(e=>/item/.test(e.action))}
  }
  const a=use(right);assert.ok(a.down&&!a.q.item&&a.r.cones[0].by===a.q);assert.match(a.log.at(-1).why,/right behind/)
  // Whoever it was meant for drives into it.
  run(a.r,1);assert.ok(a.r.cars[2].struckAt>0)
  // A shield, a ghost and a car that blinks are no exception.
  for(const more of [{model:turtle,...active},{model:cloud,ghost:true,...active},{blinkEnd:24}])assert.ok(use(right,more).down,JSON.stringify(more))
  // Nobody there, too far away or too close, or in another lane.
  for(const more of [{behind:-20},{behind:60},{behind:6,seconds:.2},{x:-3.5,across:2,seconds:.4}]){const w=use(right,more);assert.ok(!w.down&&w.q.item==='cone',JSON.stringify(more))}
  // On its own it uses it before the next row, so that it can get something new there.
  const alone=use(right,{behind:400,s:bubbleRows[0]-140,seconds:4,bubbles:true});assert.ok(alone.down&&alone.r.cones[0].s<bubbleRows[0]);assert.match(alone.log.at(-1).why,/room/)
  assert.ok(use(rash,{behind:400}).log.some(e=>e.mistake==='drops the cone too early'))
  assert.ok(!use(slow).down)
 }
 // It is good against the Racer Chaser too.
 const seed=seedFor(3,'item:0',true,circuit),r=scene(circuit,[{s:180,item:'chaser'},{s:300,v:58,item:'cone',itemAt:15}]),q=wake(r.cars[1],3,seed,circuit);summon(r);r.log=[]
 place(r.chaser,275,0,66);r.chaser.blinkEnd=0
 run(r,2,()=>!r.cones.length);assert.ok(r.cones.length&&r.log.some(e=>e.why==='the Racer Chaser is right behind'),JSON.stringify(r.log.map(e=>e.why)))
})

both('the violet autopilot goes round it, and gets off one that it stands at',circuit=>{
 const drive=(s,x,v,b,d)=>{const r=scene(circuit,[{},{model:violet,s,x,v,...active}]),q=r.cars[1];put(r,r.player,s+b,d,1);return [r,q]}
 for(const s of [300,1200,2100,3000])for(const x of [-6,-3,0,3,6]){
  const [r,q]=drive(s,0,66,150,x),copy={...r.cones[0]};run(r,3);assert.ok(q.struckAt<0&&q.s>s+170,`${s} ${x} ${q.s}`)
  // What it tries out in its head leaves the real one alone.
  assert.deepEqual(r.cones[0],copy)
 }
 for(const x of [-6.5,0,6.5])for(const d of [-.5,0,.5]){const [r,q]=drive(95,x,0,5,x+d);run(r,3.5,()=>q.s<106);assert.ok(q.s>=106,`${x} ${d} ${q.s}`)}
})

both('the Racer Chaser goes round it if it can, and is held up if it cannot',circuit=>{
 for(let k=0;k<4;k++){
  const r=scene(circuit,[{s:300},{s:460}]);r.player.item='chaser';summon(r)
  const cop=r.chaser;for(let i=0;i<4;i++)put(r,r.cars[2],370+35*i,[-4,0,3,-1.5][(i+k)%4],1)
  let low=99
  run(r,3.5,()=>{place(r.cars[1],cop.s+120,0,60);if(r.time>21)low=Math.min(low,cop.v)})
  // At worst it brushes against one.
  assert.ok(low>55&&cop.s>500,`${k} ${cop.s} ${low}`)
 }
 const r=scene(circuit,[{s:300},{s:400}]);r.player.item='chaser';summon(r)
 const cop=r.chaser;run(r,.6);const b=put(r,r.cars[2],cop.s+4,cop.x);run(r,.15);assert.ok(cop.struckAt>0&&cop.v<5&&into(cop,b)<.03,`${cop.v}`)
 // Then it finds its way round and hunts on.
 run(r,4,()=>{place(r.cars[1],cop.s+90,0,40)});assert.ok(r.chaser===cop&&cop.s>b.s+20,`${cop.s-b.s}`)
})

both('in whole races the CPU drivers use all four items, and nobody waits at a cone for long',circuit=>{
 let dropped=0,most=0,hits=0,longest=0
 const go=seed=>{
  const r=newRace({circuit,level:2,seed,wagon,sign,signal,cone}),p=r.player,trail=[],slow=new Map()
  r.cars.forEach((c,i)=>seat(c,(seed*3+i*(1+seed%3))%garage.length));p.mind=mind(intelligence[2].units,seed+7919*3,circuit)
  r.player={...p,s:-1e4,mind:null};r.rivals=r.cars.slice()
  const known=new Set(),used=new Set()
  for(let i=0;i<80*hz;i++){
   const held=r.cars.map(c=>c.item);step(r,0,tick)
   r.cars.forEach((c,j)=>{if(held[j]&&!c.item)used.add(held[j]);const t=c.propped?(slow.get(c)||0)+tick:0;if(t===tick)hits++;slow.set(c,t);longest=Math.max(longest,t)})
   for(const b of r.cones)if(!known.has(b)){known.add(b);dropped++}
   most=Math.max(most,r.cones.filter(b=>standsUp(r,b)).length)
   if(i%120===0)trail.push(...r.cars.map(c=>[c.s,c.x,c.item]),r.cones.map(b=>[b.s,b.x]))
  }
  return [JSON.stringify(trail),used]
 }
 const [once]=go(1);assert.equal(go(1)[0],once,'the same seed gives the same race')
 // In the last of these somebody gets the leader within reach of the Racer Chaser early on.
 const all=new Set([2,3,10].flatMap(seed=>[...go(seed)[1]]));assert.equal(all.size,4,[...all].join())
 assert.ok(dropped>6&&most>=2&&longest<4,`${dropped} ${most} ${hits} ${longest}`)
})
