// The red plane: how high it flies, what it passes over, what can still reach it up there, how it
// lands and what the drivers make of it, in the cockpit as well as down on the road.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {garage,fleet,named,game}=require('./race.cjs')
const {newRace,step,seat,road,gap,mind,ponder,intelligence,lapLength,topSpeed,finish,ultimateDuration,cooldown,activateUltimate,onOil,inDrain,inBloom,onFire,shielded,summon,chaserSpeed,heldUp,firm,dwell,peak,aloft,inFlight,downAt,floating,bubbleRows,loopStart,mustStop}=game
const plane=named('red jet plane'),wing=garage[plane],of=ability=>garage.findIndex(c=>c.ultimate===ability)
const coupe=of('fire'),halo=of('teleport'),truck=of('bloom'),turtle=of('shield'),cloud=of('ghost'),gray=of('oil'),violet=of('autopilot'),box=of('drain'),hotrod=of('missile'),clock=of('sword')
const hz=120,tick=1/hz
const both=(name,check)=>{for(const circuit of ['city','kumo'])test(`${name}, ${circuit}`,()=>check(circuit))}

function place(c,s,x=c.x,v=c.v){
 const {angle,k}=road(s),most=Math.min(v/11,1.3-.66*v/topSpeed),lock=v>5?Math.max(-1,Math.min(1,k*v/(1-k*x)/most)):0,yaw=lock*most,slip=yaw/(4+60/Math.max(v,2))
 return Object.assign(c,{s,x,v,heading:angle+slip,course:angle,view:angle,lock,yaw,slip,slide:0,shove:0,roll:0,sway:0})
}
function scene(circuit,spots,{time=20,bubbles=false,seed=1}={}){
 const r=newRace({circuit,seed,wagon:fleet[0],sign:garage.sign,signal:garage.signal,cone:garage.cone,cart:garage.cart})
 r.time=time
 if(!bubbles)r.bubbles=[]
 r.cars.forEach((c,i)=>{
  const {model=gray,s=-600-60*i,x=0,v=55,...more}=spots[i]||{}
  seat(c,model);Object.assign(place(c,s,x,v),{mind:null,input:{},ultimateAt:1e9},more)
 })
 return r
}
const keep=c=>{const {x,v}=c;return ()=>{if(!c.respawnAt)place(c,c.s,x,v)}}
function run(r,seconds,each=()=>{},holds=r.cars.filter(c=>!c.mind).map(keep)){
 for(let i=0;i<Math.round(seconds*hz);i++){
  for(const hold of holds)hold()
  step(r,0,tick)
  if(each(r)===false)break
 }
 return r
}
// Plane C is up in the air already, with LEFT seconds of its flight to go.
function fly(r,c,left=10){
 Object.assign(c,{ultimateAt:0,ultimateStart:r.time-(ultimateDuration-left),ultimateEnd:r.time+left,climb:1,lift:peak})
 return c
}
const wake=(c,level=3,seed=1,circuit='city')=>{c.mind=mind(intelligence[level].units,seed,circuit);return c}
const cone=(r,s,x=0,by=r.cars[3])=>{r.cones.push({by,s,x,heading:road(s).angle,hitbox:r.pylon,born:r.time-1,end:r.time+14,firm:true});return r.cones.at(-1)}
const post=(r,s,x=0,by=r.cars[3])=>{r.signs.push({by,s,x,heading:road(s).angle,hitbox:r.placard,born:r.time-1,end:r.time+14,struckAt:-9,way:1});return r.signs.at(-1)}
const pour=(r,s,x)=>{r.puddles.push({s,x,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]]]});return r.puddles.at(-1)}

test('it floats low like the clock car and has wings that stick out',()=>{
 assert.equal(wing.wheels.length,0)
 assert.ok(wing.hover.length)
 assert.equal(wing.ultimate,'flight')
 assert.ok(wing.height>1.7&&wing.height<2.1)
 // Its outline follows the wings, so there is a gap between them and the nose.
 const wide=z=>Math.max(...wing.hitbox.pieces.filter(p=>Math.min(...p.map(q=>q[1]))<=z&&Math.max(...p.map(q=>q[1]))>=z).flat().map(p=>p[0]))
 assert.ok(wide(1.7)<.75,`${wide(1.7)}`)
 assert.ok(wing.hitbox.wide>1.4&&wing.hitbox.wide<1.7)
})

both('its flight lasts fifteen seconds, and it is back down exactly when they are over',circuit=>{
 const r=scene(circuit,[{model:plane,s:300,ultimateAt:0}]),c=r.player
 assert.equal(activateUltimate(r),'boost')
 const start=r.time,{ultimateEnd}=c
 assert.equal(ultimateEnd-start,ultimateDuration)
 let up=0,down=0,was=0
 run(r,ultimateDuration+1,()=>{
  const since=r.time-start
  assert.ok(Math.abs(c.lift-was)<.08,'it never jumps');was=c.lift
  assert.ok(c.lift>=0&&c.lift<=peak+1e-9)
  if(aloft(c)){up||=since;down=since}
  if(since>.75&&since<14)assert.equal(c.lift,peak)
  if(since>.75&&since<15)assert.ok(Math.abs(downAt(r.time,c)-(ultimateEnd-.45))<.01||!aloft(c))
 })
 assert.ok(up<.45,`${up}`)
 assert.ok(down>14.4&&down<14.6,`${down}`)
 assert.equal(c.lift,0);assert.equal(c.ultimateEnd,0)
 assert.ok(Math.abs(c.ultimateAt-ultimateEnd-cooldown)<1e-9)
})

test('up there it is over everybody, and under everything that crosses the road',()=>{
 // The highest roof, the one of the cart included, and the lowest beam, that of the start gate.
 const tallest=Math.max(...[...garage,...fleet].filter(c=>c!==wing).map(c=>c.height))
 assert.ok(peak+.15>tallest,`${tallest}`)
 // Not even the top of a green shield reaches its belly.
 assert.ok(peak+.2>game.shieldHeight+game.shieldRadius)
 assert.ok(peak+wing.height+.1<5.75,`${peak+wing.height}`)
 // The ceiling of the tunnel, 8.62 m to either side, over the tip of the fin and the wings.
 const ceiling=x=>3.7+8.62*.74*Math.sqrt(1-(x/8.62)**2)
 assert.ok(peak+wing.height<ceiling(8.22-wing.hitbox.wide))
 assert.ok(peak+1.2<ceiling(8.2))
})

both('the barriers hold it up there as they do on the road',circuit=>{
 for(const side of [-1,1])for(const v of [20,55,75]){
  const r=scene(circuit,[{model:plane,s:200,x:3*side,v}]),c=fly(r,r.player)
  c.heading=c.course=road(c.s).angle+.5*side
  let most=0
  for(let i=0;i<4*hz;i++){
   step(r,.5*side,tick)
   for(const piece of c.hitbox.pieces)for(const [a,b] of piece){
    const turn=c.heading-road(c.s).angle
    most=Math.max(most,side*(c.x+a*Math.cos(turn)+b*Math.sin(turn)))
   }
  }
  assert.ok(aloft(c));assert.ok(most>8.1&&most<=8.2201,`${most}`)
 }
})

both('it passes over cars, a fire, the Racer Chaser, a shield, oil, signs, cones and carts',circuit=>{
 for(const what of ['car','fire','shield','chaser','oil','sign','cone','cart','sword']){
  const r=scene(circuit,[{model:plane,s:330,v:68},{model:{fire:coupe,shield:turtle}[what]??truck,s:what==='car'||what==='fire'||what==='shield'?350:-600,v:40}]),c=fly(r,r.player),q=r.cars[1]
  if(what==='fire'||what==='shield'){Object.assign(q,{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+9});assert.ok((what==='fire'?onFire:shielded)(r,q))}
  if(what==='chaser'){const by=r.cars[2];by.item='chaser';summon(r,by);Object.assign(place(r.chaser,350,0,40),{born:r.time-2,blinkEnd:0})}
  if(what==='oil')pour(r,350,0)
  if(what==='sign')post(r,350)
  if(what==='cone')cone(r,350)
  if(what==='cart'){const by=r.cars[2];Object.assign(place(by,345,0,40));by.item='cart';summon(r,by);place(by,-900)}
  if(what==='sword')r.sword={by:r.cars[2],s:350,x:0,turn:0,born:r.time-1,holder:null,takenAt:0,stuck:false,spent:false,goneAt:0},r.cars[2].ultimateEnd=r.time+9
  run(r,1.5,()=>{
   assert.equal(c.wreckedAt,-9,what);assert.equal(c.slick,0,what);assert.equal(c.spin,0,what);assert.equal(c.bump,0,what);assert.equal(c.rate,1,what)
  })
  assert.ok(c.s>400,what)
  assert.equal(r.puddles.filter(p=>p.holder).length,0);assert.ok(!r.sword?.holder)
  assert.equal(q.wreckedAt,-9,what)
 }
})

both('no circle reaches it, and it cannot take a bubble',circuit=>{
 for(const [model,inside] of [[box,inDrain],[truck,inBloom]]){
  const r=scene(circuit,[{model:plane,s:330},{model,s:336,x:3}]),[c,q]=r.cars
  Object.assign(q,{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+9})
  Object.assign(c,{ultimateAt:0,ultimateStart:r.time-5,ultimateEnd:r.time+10})
  assert.ok(inside(r,c),'down on the road')
  fly(r,c)
  assert.ok(!inside(r,c))
 }
 const r=scene(circuit,[{model:plane,s:330}]),c=r.player
 post(r,330)
 assert.ok(heldUp(r,c));fly(r,c);assert.ok(!heldUp(r,c))
 const row=bubbleRows[1]
 for(const high of [false,true]){
  const r=scene(circuit,[{model:plane,s:row-8,x:4.3}],{bubbles:true}),c=r.player
  if(high)fly(r,c)
  run(r,.4)
  assert.equal(r.bubbles.filter(b=>!floating(r,b)).length,high?0:1);assert.equal(!!c.item,!high)
 }
})

both('only a missile follows it up there',circuit=>{
 const r=scene(circuit,[{model:plane,s:330,v:60},{model:hotrod,s:270,v:55,ultimateAt:0}]),[c,q]=r.cars
 fly(r,c,12)
 activateUltimate(r,q)
 assert.equal(activateUltimate(r,q),'missile')
 assert.equal(r.missiles[0].target,c)
 let high=0
 run(r,6,()=>{if(r.missiles[0])high=r.missiles[0].y;return !c.respawnAt})
 assert.ok(c.respawnAt);assert.ok(high>peak,'it hits the plane where that is');assert.equal(c.blastLift,peak);assert.equal(c.lift,0)
 // The rest of the flight goes on once it is back.
 run(r,2.2);assert.ok(aloft(c)||c.climb>0);assert.ok(c.ultimateEnd>r.time)
})

both('it blows up whoever it lands on, and loses against a shield and a fire',circuit=>{
 for(const [model,wins] of [[gray,true],[truck,true],[turtle,false],[coupe,false]]){
  const r=scene(circuit,[{model:plane,s:330,v:60},{model,s:330.5,x:.3,v:60}]),[c,q]=r.cars
  fly(r,c,1)
  if(!wins)Object.assign(q,{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+9})
  const down=downAt(r.time,c)
  run(r,2,()=>{if(r.time<down-.02)assert.ok(!c.respawnAt&&!q.respawnAt);return !c.respawnAt&&!q.respawnAt})
  assert.equal(!!q.respawnAt,wins,garage[model].name);assert.equal(!!c.respawnAt,!wins)
  assert.ok(Math.abs(r.time-down)<.05)
 }
 // A cone that it comes down on lets go of it.
 const r=scene(circuit,[{model:plane,s:330,v:0,input:{brake:true}}]),c=fly(r,r.player,1),b=cone(r,331)
 run(r,1.5);assert.ok(!firm(r,b));assert.ok(Math.abs(c.s-330)<.2)
 place(c,320);run(r,.1);assert.ok(firm(r,b))
})

both('a Red Light means nothing to it until the flight is over',circuit=>{
 const r=scene(circuit,[{model:plane,s:330},{s:200}]),c=r.player,by=r.cars[1]
 by.item='light';summon(r,by);assert.equal(c.light,'green')
 run(r,2*dwell+.5);assert.equal(c.light,'red');assert.ok(c.respawnAt,'down on the road')
 const again=scene(circuit,[{model:plane,s:330},{s:200}]),p=fly(again,again.player,9)
 again.cars[1].item='light';summon(again,again.cars[1])
 assert.ok(!mustStop(again,p))
 run(again,3*dwell-.1);assert.equal(p.light,'red');assert.ok(!p.respawnAt)
})

both('a sword in its roof brings it down at once',circuit=>{
 const r=scene(circuit,[{model:plane,s:330,ultimateAt:0},{model:clock,s:200}]),[c,q]=r.cars
 Object.assign(q,{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+14})
 r.sword={by:q,s:330,x:0,turn:0,born:r.time-1,holder:c,takenAt:r.time,stuck:false,spent:false,goneAt:0,across:0,along:0}
 activateUltimate(r);run(r,.6);assert.ok(aloft(c))
 let was=c.lift
 run(r,1.4,()=>{assert.ok(Math.abs(c.lift-was)<.08);was=c.lift})
 assert.equal(c.ultimateEnd,0);assert.equal(c.lift,0);assert.ok(!c.respawnAt);assert.ok(r.sword.spent)
})

test('oil on its belly comes off as it takes off',()=>{
 const r=scene('city',[{model:plane,s:330,ultimateAt:0}]),c=r.player
 pour(r,331,0);run(r,.05);assert.ok(c.slick>r.time)
 activateUltimate(r);run(r,.45);assert.equal(c.slick,0)
})

test('the loop changes nothing about its flight',()=>{
 const r=scene('kumo',[{model:plane,s:loopStart-40}]),c=fly(r,r.player,14)
 run(r,6,()=>{assert.equal(c.lift,peak);assert.ok(!c.respawnAt)},[()=>{}])
 assert.ok(c.s>loopStart+120)
})

// A CPU driver in the plane, or near it.
both('a driver in the air flies straight over the traffic and everything else on its line',circuit=>{
 for(let seed=1;seed<=6;seed++){
  const r=scene(circuit,[{model:plane,s:330,v:66},{model:truck,s:345,x:0,v:40},{model:gray,s:352,x:2.6,v:40},{model:gray,s:360,x:-2.6,v:40}]),c=r.player
  r.player=r.cars[1]
  fly(r,wake(c,3,seed,circuit),10);cone(r,372,0,r.cars[1]);post(r,378,1,r.cars[1])
  const p=ponder(r,c)
  assert.ok(!p.options.some(o=>['pass','wait','dodge','escape','leave','cover','collect'].includes(o.kind)),p.options.map(o=>o.kind).join())
  assert.equal(p.threat,null)
  assert.ok(['line','hold'].includes(p.plan.kind));assert.equal(p.plan.risk,0)
  // Down on the road, the same driver has to go round all that.
  Object.assign(c,{climb:0,lift:0,ultimateStart:0,ultimateEnd:0,ultimateAt:1e9})
  const low=ponder(r,c)
  assert.ok(low.options.some(o=>o.kind==='pass')&&low.options.some(o=>o.kind==='dodge'))
  assert.ok(low.options.find(o=>o.kind==='hold').risk>5)
 }
})

both('a driver does not take a plane in the air for an obstacle, and gets out from under it in time',circuit=>{
 let clear=0,hit=0
 for(let seed=1;seed<=12;seed++){
  const r=scene(circuit,[{model:plane,s:344,v:60},{model:gray,s:330,v:61,ultimateAt:1e9}]),[c,q]=r.cars
  fly(r,c,10);wake(q,3,seed,circuit)
  const far=ponder(r,q),seen=far.others.find(o=>o.car===c)
  assert.ok(seen.aloft&&seen.solidAt>r.time+9)
  assert.ok(!far.options.some(o=>o.target?.car===c&&o.kind!=='cover'),far.options.map(o=>o.kind).join())
  // About to land right on top of it.
  Object.assign(c,{ultimateEnd:r.time+1.9});place(c,331,0,61);place(q,330,.2,61)
  q.mind=null;wake(q,3,seed,circuit)
  const near=ponder(r,q)
  assert.ok(near.threat?.kind==='flight'||near.others.find(o=>o.car===c).solidAt-r.time>1.6)
  const hold=keep(c)
  run(r,2.2,()=>{},[hold])
  q.wreckedAt>0?hit++:clear++
 }
 assert.ok(clear>=9,`${clear} clear, ${hit} hit`)
})

both('a driver sends no sword after a plane in the air, but a missile',circuit=>{
 const r=scene(circuit,[{model:plane,s:360,v:60},{model:clock,s:330,v:60,ultimateAt:0},{model:hotrod,s:325,x:3,v:60,ultimateAt:0}]),[c,q,h]=r.cars
 fly(r,c,12);wake(q,3,1,circuit);wake(h,3,1,circuit)
 assert.ok(!ponder(r,q).effects.some(e=>e.target===c))
 place(q,-900);assert.ok(ponder(r,h).effects.some(e=>e.target===c))
})

both('a driver takes off when that gets it past a fire, the Racer Chaser or a red light',circuit=>{
 for(const what of ['fire','chaser','light']){
  let up=0
  for(let seed=1;seed<=8;seed++){
   const r=scene(circuit,[{s:-900},{model:plane,s:330,v:58,ultimateAt:0},{model:coupe,s:what==='fire'?318:-700,v:66},{s:-800}]),c=r.cars[1]
   wake(c,3,seed,circuit)
   if(what==='fire')Object.assign(r.cars[2],{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+12,blaze:1})
   if(what==='chaser'){r.cars[3].item='chaser';summon(r,r.cars[3]);Object.assign(place(r.chaser,312,0,chaserSpeed),{born:r.time-2,blinkEnd:0})}
   if(what==='light'){r.cars[3].item='light';summon(r,r.cars[3])}
   const p=ponder(r,c);assert.ok(p.effects.some(e=>({fire:/fire/,chaser:/Chaser/,light:/light/})[what].test(e.why)),what)
   run(r,what==='light'?6.5:1.2,()=>!c.ultimateEnd)
   if(c.ultimateEnd&&!c.respawnAt)up++
  }
  assert.ok(up>=6,`${what}: ${up}`)
 }
})

both('a driver comes down on somebody if it can, but never on a shield',circuit=>{
 let won=0,lost=0
 for(let seed=1;seed<=10;seed++){
  for(const model of [gray,turtle]){
   const r=scene(circuit,[{model:plane,s:60,v:62},{model,s:60+[2,5,-1][seed%3],x:seed%2?1.4:-1.4,v:62}]),[c,q]=r.cars
   r.player=r.cars[3]
   if(model===turtle)Object.assign(q,{ultimateAt:0,ultimateStart:r.time-1,ultimateEnd:r.time+9})
   fly(r,wake(c,3,seed,circuit),1.9)
   run(r,2,()=>{},[keep(q)])
   if(model===gray)won+=q.wreckedAt>0
   else lost+=c.wreckedAt>0
  }
 }
 assert.ok(won>=6,`${won} landings`);assert.ok(lost<=2,`${lost} crashes`)
})

both('the autopilot drives on under a plane, but not when it is about to land',circuit=>{
 let clear=0
 for(let i=0;i<6;i++){
  const r=scene(circuit,[{model:plane,s:330+i,v:66},{model:violet,s:330,v:66,ultimateAt:0}]),[c,q]=r.cars
  r.player=r.cars[3];fly(r,c,2.2)
  Object.assign(q,{ultimateStart:r.time-1,ultimateEnd:r.time+12})
  run(r,2.6,()=>{},[keep(c)])
  clear+=q.wreckedAt<0
 }
 assert.ok(clear>=5,`${clear}`)
})

both('four drivers finish a race with it, and it flies about as often as the others use theirs',circuit=>{
 let flights=0
 for(let seed=1;seed<=2;seed++){
  const r=newRace({circuit,level:3,seed,wagon:fleet[0],sign:garage.sign,signal:garage.signal,cone:garage.cone,cart:garage.cart})
  r.cars.forEach((c,i)=>seat(c,i%2?plane:(seed*3+i)%(garage.length-1)))
  r.player.mind=mind(intelligence[3].units,seed+99,circuit)
  r.player={...r.player,s:-1e4,mind:null};r.rivals=r.cars.slice()
  const was=new Map()
  for(let i=0;i<260*60&&r.cars.some(c=>c.finishTime===null);i++){
   step(r,0,1/60)
   for(const c of r.cars){
    if(inFlight(c)&&!was.get(c))flights++
    was.set(c,inFlight(c));assert.ok(c.lift>=0&&c.lift<=peak);assert.ok(Math.abs(c.x)<8.22)
   }
  }
  assert.ok(r.cars.every(c=>c.finishTime!==null))
 }
 assert.ok(flights>=4,`${flights} flights`)
})
