// The shopping cart: who gets it, how it rolls, that the first collision with anything ends it,
// that whoever it hits turns round once without any control of the car, and what the CPU drivers
// and the autopilot make of it.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html,garage,fleet,named,game}=require('./race.cjs')
const {newRace,step,seat,road,gap,mind,judge,ponder,line,intelligence,bubbleRows,lapLength,topSpeed,finish,loopStart,summon,canSummon,activateUltimate,standing,rolls,solidity,cartSpeed,cartWarning,spinning,emerging,tumbling}=game
const {cart,cone,sign,signal}=garage,wagon=fleet[0],gray=named('graphite sports car'),coupe=named('red coupe'),turtle=named('turtle car'),cloud=named('cloud car'),violet=garage.findIndex(c=>c.ultimate==='autopilot'),hz=120,tick=1/hz
// Every rule holds on both tracks.
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}
const turned=a=>Math.atan2(Math.sin(a),Math.cos(a))

function place(c,s,x=c.x,v=c.v,turn=0){
 const {angle}=road(s)
 return Object.assign(c,{s,x,v,heading:angle+turn,course:angle+turn,view:angle,lock:0,yaw:0,slip:0,slide:0,shove:0,roll:0,sway:0})
}
// A race with the given cars on the road and everybody else far behind, all without a driver
// and none of them with an ultimate to come.
function scene(circuit,spots,{time=20,bubbles=false,seed=1,...items}={}){
 const r=newRace({circuit,seed,wagon,cart,...items})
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
// A cart that is on its way already. Car BY has pushed it.
const put=(r,by,s,x=0,turn=0)=>{const b={by,s,x,heading:road(s).angle+turn,course:road(s).angle+turn,hitbox:cart.hitbox,v:cartSpeed,travel:0,born:r.time-1,goneAt:0,way:1};r.carts.push(b);return b}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
const active={ultimateStart:19,ultimateEnd:34}
// The first seed whose driver gets KEY right, or wrong.
function seedFor(level,key,sound,circuit,pick=()=>true){
 for(let seed=1;;seed++){const call=judge(mind(intelligence[level].units,seed,circuit),key,0);if(call.sound===sound&&pick(call.pick))return seed}
}
// It stays in its lane without any help.
const hold=(c,x=c.x)=>{const {angle}=road(c.s);Object.assign(c,{heading:angle,course:angle,x,lock:0,yaw:0})}
// Car 1 is AHEAD metres in front of car 0, which uses a cart. The road is straight here on both tracks.
function hit(circuit,{ahead=20,across=0,seconds=3,dt=tick,each=()=>{},items={},time=20,...more}={}){
 const r=scene(circuit,[{s:60,v:60,item:'cart'},{s:60+ahead,x:across,v:60,...more}],{time,...items}),c=r.cars[1]
 summon(r);const [b]=r.carts
 run(r,seconds,()=>{if(!c.spin&&!c.spinHit)hold(c,across);c.spinHit||=!!c.spin;return each(r,c,b)},dt)
 return {r,c,b}
}

both('a bubble holds a cart as often as any other item, but not for first place, and any number can be out',circuit=>{
 const row=bubbleRows[0],count=ahead=>{
  const found={}
  for(let seed=1;seed<=400;seed++){
   const r=scene(circuit,[{s:row-5,x:4.3},{s:row+(ahead?-300:300)}],{bubbles:true,seed,sign,signal,cone});run(r,.15)
   found[r.player.item]=(found[r.player.item]||0)+1
  }
  return found
 }
 const behind=count(false),first=count(true)
 assert.ok(Object.keys(behind).length===5&&Object.values(behind).every(n=>n>50&&n<115),JSON.stringify(behind))
 assert.ok(Object.keys(first).length===3&&!first.cart&&!first.chaser,JSON.stringify(first))
 // Three racers have one at once, and there are some on the road already.
 for(let seed=1,all=false;!all;seed++){
  assert.ok(seed<400)
  const r=scene(circuit,[{s:row-6,x:-4.3},{s:row-6,x:4.3},{s:bubbleRows[1]-6,x:4.3},{s:bubbleRows[2]}],{bubbles:true,seed});put(r,r.player,1000);put(r,r.cars[1],1040,3);run(r,.2)
  all=r.cars.slice(0,3).every(c=>c.item==='cart')
 }
 // Without the cart there is none in the bubbles.
 const bare=newRace({circuit,wagon,sign});assert.ok(bare.trolley===null&&!bare.carts.length)
})

both('it comes out of the front of the car, fades in, and is used up',circuit=>{
 for(const [s,x] of [[300,-6],[1200,0],[loopStart+90,4],[lapLength+2,1.5]])for(const ahead of [true,false])for(const model of garage.keys()){
  const r=scene(circuit,[{model,s,x,v:30,item:'cart'},{s:ahead?s-60:s+90,x:-x}]),p=r.player
  // Whoever has one can use it in any place.
  assert.ok(canSummon(r));assert.equal(summon(r),'cart')
  const [b]=r.carts,front=Math.max(...garage[model].hitbox.pieces.flat().map(p=>p[1]))
  assert.ok(r.carts.length===1&&p.item===null&&!canSummon(r)&&!summon(r)&&!r.cones.length&&!r.chaser)
  assert.ok(b.by===p&&Math.abs(b.x-x)<1e-9&&Math.abs(gap(b,p)*(1-road(s).k*x)-front)<1e-6,`${s} ${model} ${gap(b,p)} ${front}`)
  assert.equal(solidity(r,b),0)
  let last=0
  run(r,emerging-tick,()=>{if(!rolls(b))return false;const now=solidity(r,b);assert.ok(now>last&&now<1);last=now})
  run(r,2*tick);if(rolls(b))assert.equal(solidity(r,b),1)
  // Its owner has nothing to do with it.
  assert.ok(!p.spin&&gap(b,p)>10)
 }
 // Not from a wreck, which keeps the item, not in a spin, and not after the finish.
 const w=scene(circuit,[{s:300,item:'cart',respawnAt:20.5}]);assert.ok(!canSummon(w)&&!summon(w)&&!w.carts.length)
 run(w,1);assert.ok(w.player.item==='cart'&&canSummon(w))
 const f=scene(circuit,[{s:finish-3,item:'cart'}]);run(f,.3);assert.ok(f.done&&!f.player.item&&!canSummon(f))
 assert.deepEqual(newRace({circuit}).carts,[])
})

both('it rolls dead straight the way that the car points, faster than any car, until the rail ends it',circuit=>{
 assert.ok(cartSpeed>1.3*topSpeed)
 for(const s of [0,300,1100,1500,2400,loopStart-40,3300])for(const turn of [-.12,0,.12]){
  const r=scene(circuit,[{s,x:0,v:60,item:'cart'}]);place(r.player,s,0,60,turn);summon(r)
  const [b]=r.carts,{course}=b,spot=()=>{const t=road(b.s);return [t.x+t.cos*b.x,t.z-t.sin*b.x]},[x,z]=spot(),from=r.time;let straight=0
  run(r,20,()=>{
   if(!rolls(b))return false
   const [u,w]=spot(),far=Math.hypot(u-x,w-z)
   // Off the line, in metres. The loop is the only place where the road itself is not flat.
   straight=Math.max(straight,Math.abs((u-x)*Math.cos(course)-(w-z)*Math.sin(course)))
   assert.ok(b.v===cartSpeed&&b.course===course&&b.heading===course&&Math.abs(b.travel-cartSpeed*(r.time-from))<1e-6)
   if(!road(s).loop&&!road(b.s).loop)assert.ok(Math.abs(far-b.travel)<.02*b.travel+.05,`${s} ${far} ${b.travel}`)
  })
  // Nothing but the rail could stop it here, however long that took.
  assert.ok(!rolls(b)&&Math.abs(b.x)>6&&Math.abs(b.x)<8.2&&straight<.6,`${s} ${turn} ${b.x} ${straight}`)
  // It bounces off, stays on the road and fades away.
  run(r,Math.max(0,b.born+emerging-r.time));let last=1
  run(r,b.goneAt+tumbling-r.time-2*tick,()=>{const now=solidity(r,b);assert.ok(now<last&&r.carts[0]===b&&Math.abs(b.x)<8.22);last=now})
  run(r,4*tick);assert.equal(r.carts.length,0)
 }
})

both('whoever it hits turns all the way round once, in either direction, and drives on',circuit=>{
 for(const model of garage.keys())for(const across of [-.9,-.3,.3,.9]){
  let total=0,last=null,start=null,end=null,far=0,from=0,bent=0
  const {r,c,b}=hit(circuit,{model,across,each:(r,c)=>{
   if(c.spin||start&&!end){
    if(start===null){start=r.time;last=from=c.heading}
    total+=turned(c.heading-last);last=c.heading;far=Math.max(far,Math.abs(turned(c.heading-c.course)))
    if(!c.spin){end=r.time;bent=turned(c.heading-from);return false}
   }
  }}),what=`${garage[model].name} ${across} ${total} ${start} ${end}`
  assert.ok(start&&end&&Math.abs(end-start-spinning)<3*tick,what)
  // The bend of the road comes on top of that.
  assert.ok(Math.abs(Math.abs(total)-2*Math.PI-Math.sign(total)*bent)<1e-6&&far>3.1,what)
  // Away from the side that it was hit on.
  assert.equal(Math.sign(total),Math.sign(across),what)
  assert.ok(Math.abs(turned(c.heading-road(c.s).angle))<.35&&c.v>30&&!c.respawnAt&&Math.abs(c.x)<8,what)
  assert.ok(!rolls(b)&&!r.player.item&&r.player.v>50&&!r.player.spin,what)
 }
 // The same at any frame rate.
 const spots=[1/30,1/60,tick,1/240].map(dt=>{const {c}=hit(circuit,{dt,across:.2});return [c.s,c.v]})
 assert.ok(spots.every(([s,v])=>Math.abs(s-spots[2][0])<5&&Math.abs(v-spots[2][1])<1.5),spots.join(' '))
 // Two at once do not turn it twice, and the second one is used up as well.
 const {r,c}=hit(circuit,{seconds:.9});assert.ok(c.spin>0);const left=c.spin,b=put(r,r.player,c.s-6,c.x)
 run(r,.2);assert.ok(!rolls(b)&&c.spin>left&&c.spin<=spinning);run(r,1.2);assert.equal(c.spin,0)
})

both('a car in a spin does nothing that its driver wants, and everything works again after it',circuit=>{
 // Whatever the driver does, the car goes the same way.
 const ride=(input,act=()=>{})=>{
  const spots=[];const {r,c}=hit(circuit,{model:turtle,seconds:2.2,item:'cone',ultimateAt:0,fuel:1,items:{cone},each:(r,c)=>{c.input=c.spin?input:{};if(c.spin){act(r,c);spots.push([c.s,c.x,c.v,c.heading])}if(c.spinHit&&!c.spin)return false}})
  return {spots,r,c}
 }
 const free=ride({}).spots
 assert.ok(free.length>100)
 for(const input of [{turn:1},{turn:-1},{brake:true},{boost:true},{turn:1,brake:true,boost:true}])assert.deepEqual(ride(input).spots,free,JSON.stringify(input))
 const tried=ride({},(r,c)=>{activateUltimate(r,c);assert.ok(!canSummon(r,c)&&!summon(r,c))})
 assert.deepEqual(tried.spots,free)
 assert.ok(tried.c.item==='cone'&&!tried.c.ultimateEnd&&!tried.c.boost&&!tried.r.cones.length)
 // It has slowed down, but neither stands still nor leaves the road.
 const [,,v]=free.at(-1);assert.ok(v>35&&v<48,`${v}`)
 const {r,c}=tried;activateUltimate(r,c);assert.ok(c.ultimateEnd&&canSummon(r,c)&&summon(r,c)==='cone')
 // An ultimate that is on goes on, and its clock with it, but there is no second tap.
 const hot=named('blue hot rod')
 if(hot>=0){const a=hit(circuit,{model:hot,...active,seconds:.8});assert.ok(a.c.spin&&a.c.ultimateEnd===34);const n=a.r.missiles.length;activateUltimate(a.r,a.c);assert.equal(a.r.missiles.length,n)}
 // Not even the autopilot steers, and it takes over again afterwards.
 const auto=hit(circuit,{model:violet,...active,seconds:4});assert.ok(auto.c.spinHit&&!auto.c.spin&&auto.c.v>55&&Math.abs(auto.c.x)<7.5)
 // The player has to press the boost again.
 const p=scene(circuit,[{s:80,v:60,fuel:1},{s:60,v:60,item:'cart'}]),q=p.player;summon(p,p.cars[1]);let spun=false
 for(let i=0;i<2*hz;i++){step(p,0,tick,false,i<3);spun||=!!q.spin;if(q.spin)assert.ok(!q.boost&&!q.flame||q.flame<1)}
 assert.ok(spun)
})

both('a spinning car stays between the rails and on the road, wherever it is hit',circuit=>{
 for(const s of [200,700,1150,1500,2300,loopStart+60,3200])for(const x of [-7,-3,0,3,7])for(const model of [gray,cloud,turtle]){
  const r=scene(circuit,[{},{s,x,v:60,model}]),c=r.cars[1];put(r,r.player,s-5,x);let spun=false
  run(r,1.6,()=>{spun||=!!c.spin;assert.ok(Math.abs(c.x)<8.22,`${s} ${x} ${c.x}`)})
  assert.ok(spun&&!c.spin&&c.s>s+45&&c.v>25&&Math.abs(turned(c.heading-road(c.s).angle))<.5,`${s} ${x} ${spun} ${c.s-s} ${c.v}`)
 }
 // It can cross the line in the middle of it.
 const r=scene(circuit,[{},{s:finish-20,v:60}]),c=r.cars[1];put(r,r.player,finish-26);run(r,1);assert.ok(c.finishTime!==null)
})

both('a raised shield stops it, and ghosts, blinking cars and wrecks let it through',circuit=>{
 const shield=hit(circuit,{model:turtle,...active});assert.ok(!shield.c.spinHit&&!shield.r.carts.length&&shield.c.v>55)
 assert.equal(shield.c.shieldHitAt,shield.b.goneAt)
 const armed=hit(circuit,{model:turtle,ahead:20,...active,seconds:.9});assert.ok(armed.b.goneAt||armed.r.time<21)
 for(const more of [{model:cloud,ghost:true,...active},{blinkEnd:60,blinkStart:0}]){
  const a=hit(circuit,{...more,seconds:1.2});assert.ok(!a.c.spinHit,JSON.stringify(more))
  assert.ok(gap(a.b,a.c)>10||Math.abs(a.b.x)>6,`${gap(a.b,a.c)}`)
 }
 const w=scene(circuit,[{s:60,v:60,item:'cart'},{s:90,v:0,respawnAt:40}]);summon(w);run(w,.6);assert.ok(rolls(w.carts[0])&&gap(w.carts[0],w.cars[1])>5)
 // Fire does not help.
 assert.ok(hit(circuit,{model:coupe,...active,seconds:1}).c.spinHit)
})

both('anything else that is in its way ends it too',circuit=>{
 // A traffic cone, which does not mind, a stop sign, which wobbles, and another cart.
 const base=()=>scene(circuit,[{s:60,v:60,item:'cart'}],{cone,sign}),go=(r,seconds=.8)=>{summon(r);const b=r.carts.at(-1);run(r,seconds,()=>rolls(b));return b}
 {const r=base(),post={by:r.cars[1],s:100,x:0,heading:road(100).angle,hitbox:cone.hitbox,born:10,end:10+standing,firm:true};r.cones.push(post);const b=go(r);assert.ok(!rolls(b)&&b.s<100&&b.s>95&&r.cones[0]===post,`${b.s}`)}
 {const r=base(),post={by:r.cars[1],s:100,x:0,heading:road(100).angle,hitbox:sign.hitbox,born:10,end:25,struckAt:-9,way:1};r.signs.push(post);const b=go(r);assert.ok(!rolls(b)&&b.s<101&&post.struckAt===b.goneAt,`${b.s}`)}
 {const r=base(),other=put(r,r.cars[1],130,0,Math.PI),b=go(r);assert.ok(!rolls(b)&&!rolls(other)&&b.s<other.s,`${b.s} ${other.s}`)}
 // The Racer Chaser, which drives on.
 {const r=base();r.cars[2].item='chaser';place(r.cars[2],100,0,60);place(r.cars[3],400,0,60);summon(r,r.cars[2]);const cop=r.chaser;run(r,.6);Object.assign(place(cop,90,0,60),{blinkEnd:0});place(r.player,70,0,60);r.cars[2].s=-900
  const b=go(r);assert.ok(!rolls(b)&&b.s<cop.s&&r.chaser===cop&&cop.v>50&&!cop.spin,`${b.s} ${cop.s} ${cop.v}`)}
 // A sword that stands in the road, and stays there.
 {const r=base(),blade={by:r.cars[1],s:100,x:0,turn:road(100).angle,born:r.time,holder:null,takenAt:r.time,stuck:false,spent:false,goneAt:0};Object.assign(r.cars[1],active);r.sword=blade;const b=go(r);assert.ok(!rolls(b)&&b.s<100&&b.s>95&&r.sword===blade&&!blade.holder&&!blade.goneAt,`${b.s}`)}
 // None of them, and it rolls on.
 const b=go(base(),.8);assert.ok(rolls(b)&&b.s>125)
 // Once it has hit something it is harmless.
 const r=scene(circuit,[{},{s:106,v:0}]),dead=put(r,r.player,98);Object.assign(dead,{goneAt:r.time,v:60});run(r,.5);assert.ok(!r.cars[1].spin)
})

both('nobody explodes at a Red Light for a car that a cart has taken out of their hands',circuit=>{
 for(const level of [0,3]){
  const r=scene(circuit,[{s:60,v:60},{s:400,v:0}],{signal}),c=r.cars[1];r.player.item='light';summon(r);run(r,.1);c.input={brake:true}
  run(r,6.4,()=>{place(c,400,0,0)});assert.ok(!c.respawnAt)
  put(r,r.player,394);run(r,.3);assert.ok(c.spin&&!c.respawnAt);run(r,1.6);assert.ok(!c.spin&&!c.respawnAt&&c.light,`${level} ${c.v}`)
 }
})

both('the player sees one coming from behind',circuit=>{
 const warn=(change=()=>{})=>{const r=scene(circuit,[{s:200,v:60}]),b=put(r,r.cars[1],170,1);change(r,b);return cartWarning(r)}
 const near=warn(),far=warn((r,b)=>b.s=150);assert.ok(near.strength>far.strength&&far.strength>0&&near.side>0)
 assert.ok(warn((r,b)=>b.x=-1).side<0)
 for(const change of [(r,b)=>b.by=r.player,(r,b)=>b.s=210,(r,b)=>b.s=100,(r,b)=>b.goneAt=r.time,(r,b)=>{r.player.x=-5;b.x=5},r=>r.player.respawnAt=30])assert.ok(!warn(change),`${change}`)
})

both('CPU drivers see it and get out of its way, better ones more often',circuit=>{
 const count=(level,blind=false)=>{
  let hits=0,n=0
  for(const s of [60,1700])for(const off of [-1.5,0,1.5])for(let seed=1;seed<=8;seed++){
   const r=scene(circuit,[{},{s,x:line(s),v:60}]),q=r.cars[1],b=put(r,r.player,s-45,line(s)+off)
   if(!blind)wake(q,level,seed,circuit)
   else q.input={}
   let out=false
   run(r,2.4,()=>{if(blind&&!q.spin)hold(q);out||=!!q.spin;return rolls(b)})
   hits+=out;n++
  }
  return hits/n
 }
 const blind=count(0,true),easy=count(0),brutal=count(3)
 assert.ok(blind>brutal+.3&&brutal<=easy,`${blind} ${easy} ${brutal}`)
 // What a driver knows about it: not its own, and not one that is over.
 const view=(change=()=>{})=>{const r=scene(circuit,[{},{s:100,x:0,v:60}]),q=wake(r.cars[1],3,1,circuit),b=put(r,r.player,70);change(r,q,b);return ponder(r,q)}
 const w=view();assert.ok(w.view.carts.length===1&&w.options.some(o=>o.kind==='dodge'&&o.hazard==='cart'))
 for(const change of [(r,q,b)=>b.by=q,(r,q,b)=>b.goneAt=r.time])assert.equal(view(change).view.carts.length,0)
})

both('CPU drivers push it at somebody who is in its way, or make room for the next bubble',circuit=>{
 for(const level of [0,3]){
  const right=seedFor(level,'item:0',true,circuit),rash=seedFor(level,'item:0',false,circuit,p=>p<.5),slow=seedFor(level,'item:0',false,circuit,p=>p>.5)
  // The driver of car 1 holds it. Somebody drives AHEAD metres in front, ACROSS metres to the side.
  const use=(seed,{ahead=25,across=0,x=0,s=10,seconds=.6,bubbles=false,...more}={})=>{
   const r=scene(circuit,[{},{s,x,v:58,item:'cart',itemAt:15},{s:s+ahead,x:across,v:58,...more}],{bubbles}),q=wake(r.cars[1],level,seed,circuit)
   // Both stay in their lanes, because the cart goes where the nose points.
   r.log=[];let out=null;run(r,seconds,()=>{if(!bubbles)hold(q,x);hold(r.cars[2]);out||=r.carts[0];return !out})
   return {r,q,out,log:r.log.filter(e=>/item/.test(e.action))}
  }
  const a=use(right);assert.ok(a.out&&!a.q.item&&a.out.by===a.q);assert.match(a.log.at(-1).why,/in its way/)
  let spun=false;run(a.r,2,()=>{if(!a.r.cars[2].spin&&!spun)hold(a.r.cars[2]);spun||=!!a.r.cars[2].spin});assert.ok(spun)
  // Nobody there, behind, in another lane, or somebody whom it does nothing to.
  for(const more of [{ahead:-20},{ahead:150},{x:-4,across:5},{model:turtle,...active},{model:cloud,ghost:true,...active},{blinkEnd:24}]){const w=use(right,more);assert.ok(!w.out&&w.q.item==='cart',`${level} ${JSON.stringify(more)}`)}
  // On its own it uses it before the next row, so that it can get something new there.
  const alone=use(right,{ahead:400,s:bubbleRows[0]-140,seconds:4,bubbles:true});assert.ok(alone.out);assert.match(alone.log.at(-1).why,/room/)
  assert.ok(use(rash,{ahead:400}).log.some(e=>e.mistake==='pushes the shopping cart off too early'))
  assert.ok(!use(slow).out)
 }
})

both('the violet autopilot gets out of its way',circuit=>{
 let hits=0,n=0
 for(const x of [-4,-2,0,2,4])for(const off of [-1,0,1])for(const behind of [30,45]){
  const r=scene(circuit,[{},{model:violet,s:90,x,v:66,...active}]),q=r.cars[1],b=put(r,r.player,90-behind,x+off),copy={...b};let out=false
  step(r,0,tick);assert.ok(Math.abs(r.carts[0].travel-cartSpeed*tick)<1e-9,'what it tries out in its head leaves the real one alone');assert.equal(copy.travel,0)
  run(r,2.5,()=>{out||=!!q.spin;return rolls(b)});hits+=out;n++
 }
 assert.ok(hits/n<.2,`${hits}/${n}`)
})

both('in whole races the CPU drivers use all seven items, and the carts hit somebody now and then',circuit=>{
 let pushed=0,most=0,spins=0
 const go=seed=>{
  const r=newRace({circuit,level:2,seed,wagon,sign,signal,cone,cart,horn:garage.horn,wheel:garage.wheel}),p=r.player,trail=[],known=new Set(),used=new Set(),was=new Map()
  r.cars.forEach((c,i)=>seat(c,(seed*3+i*(1+seed%3))%garage.length));p.mind=mind(intelligence[2].units,seed+7919*4,circuit)
  r.player={...p,s:-1e4,mind:null};r.rivals=r.cars.slice()
  for(let i=0;i<80*hz;i++){
   const held=r.cars.map(c=>c.item);step(r,0,tick)
   r.cars.forEach((c,j)=>{if(held[j]&&!c.item)used.add(held[j]);if(c.spin>(was.get(c)||0))spins++;was.set(c,c.spin);assert.ok(Math.abs(c.x)<8.22)})
   for(const b of r.carts){if(!known.has(b)){known.add(b);pushed++};assert.ok(Math.abs(b.x)<8.5&&r.time-b.born<20)}
   most=Math.max(most,r.carts.length)
   if(i%120===0)trail.push(...r.cars.map(c=>[c.s,c.x,c.item]),r.carts.map(b=>[b.s,b.x]))
  }
  return [JSON.stringify(trail),used]
 }
 const [once]=go(1);assert.equal(go(1)[0],once,'the same seed gives the same race')
 const all=new Set([2,3,4,5,6,7,8,9,10].flatMap(seed=>[...go(seed)[1]]));assert.equal(all.size,7,[...all].join())
 assert.ok(pushed>=3&&spins>0,`${pushed} ${most} ${spins}`)
})

test('the page shows it on the button, on the map and in the description',()=>{
 assert.match(html,/<canvas id="trolley"/);assert.match(html,/view\.portrait\(el\('trolley'\),trolley,/)
 assert.match(html,/wagon,sign,signal,cone,cart,horn,wheel:modules\.renderer\.wheel\}\)/)
 assert.match(html,/for\(const b of race\.carts\)/);assert.match(html,/a small white square is a shopping cart/)
 assert.match(html,/a stop sign, a traffic cone, a shopping cart, a horn, a wheel, a Red Light or the Racer Chaser/)
})
