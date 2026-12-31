// Run with node --test. Keep the game playable from a single HTML file.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
// Build the real cars, so every hitbox is measured from the mesh on screen.
const garage=Function(`const modules={}
${html.slice(html.indexOf('modules.mesh='),html.indexOf('modules.race='))}
const cars=[${/const garage=\[(.*?)\]/.exec(html)[1].replace(/create(\w+)/g,(name,car)=>`modules.${car.toLowerCase()}.${name}`)}]
for(const car of cars)car.hitbox=modules.hitbox.measure(car)
return cars`)()
const named=name=>garage.findIndex(c=>c.name===name)
const coupe=named('red coupe'),halo=named('black hoop-wing car'),truck=named('flower monster truck'),turtle=named('turtle car'),raider=named('armoured muscle car'),cloud=named('cloud car'),gray=named('graphite sports car'),box=named('cardboard box car'),hotrod=named('blue hot rod')
const game=Function('garage',
 'const modules={}\n'+physics+draw+'\nreturn {...modules.race,seat}')(garage)
const {road,gap,step,seat,activateUltimate,onFire,shielded,shieldRadius,shieldHeight,circleOwner,inBloom,inDrain,ringRadius,onAutopilot,onOil,lie,spread,wetness,cooldownLeft,topSpeed,boosted,burn,refill,swell,settle,laps,lapLength,finish}=game
// Every driver has a car by the time the countdown starts.
function newRace(){
 const r=game.newRace()
 for(const c of r.cars)seat(c,coupe)
 return r
}

function solo(s=0,x=0,v=0){
 const r=newRace()
 r.time=0
 r.rivals.length=0
 r.cars.length=1
 const angle=road(s).angle
 Object.assign(r.player,{s,x,v,heading:angle,course:angle,view:angle})
 return r
}
// How far a model reaches ahead of its centre, and behind it.
const nose=i=>Math.max(...garage[i].hitbox.pieces.flat().map(p=>p[1]))
const tail=i=>-Math.min(...garage[i].hitbox.pieces.flat().map(p=>p[1]))
const wide=i=>garage[i].hitbox.wide
const wall=8.22
// Hitbox corners on the ground, and the area two cars share.
function corners(c){
 const t=road(c.s),u=Math.cos(c.heading),v=Math.sin(c.heading),x=t.x+c.x*t.cos,z=t.z-c.x*t.sin
 return c.hitbox.pieces.map(piece=>piece.map(([a,b])=>[x+a*u+b*v,z-a*v+b*u]))
}
const area=p=>p.reduce((t,[x,y],i)=>{const q=p[(i+1)%p.length];return t+x*q[1]-q[0]*y},0)/2
function shared(a,b){
 if(Math.hypot(gap(a,b),a.x-b.x)>5)return 0
 let total=0
 for(const P of corners(a))for(const Q of corners(b)){
  let left=P
  const way=Math.sign(area(Q))
  Q.forEach((p,i)=>{
   const q=Q[(i+1)%Q.length],side=([x,z])=>way*((q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]))
   left=left.flatMap((m,k)=>{
    const n=left[(k+1)%left.length],d=side(m),e=side(n),f=d/(d-e)
    return [...(d>=0?[m]:[]),...(d*e<0?[[m[0]+f*(n[0]-m[0]),m[1]+f*(n[1]-m[1])]]:[])]
   })
  })
  if(left.length>2)total+=Math.abs(area(left))
 }
 return total
}
// Two cars standing still on the first straight, and whether they touch.
function pair(i,j,{s=0,x=0,turn=0,other=0}){
 const r=solo(20),a=r.player,b=solo(20+s,x).player
 seat(a,i);seat(b,j)
 a.heading+=turn;b.heading+=other
 b.command=0;b.think=1e9
 r.cars.push(b);r.rivals.push(b)
 return {r,a,b}
}
function touch(i,j,spot){
 const {r}=pair(i,j,spot)
 // Too short a step to move anything.
 step(r,0,1e-7)
 return Object.keys(r.contacts).length>0
}
function drive(r,seconds,turn=0,hz=120,brake=false,boost=false){
 for(let i=0;i<Math.round(seconds*hz);i++)step(r,turn,1/hz,brake,boost)
 return r.player
}

test('the grid waits for GO and all four cars accelerate from rest',()=>{
 const r=newRace()
 drive(r,2.9)
 assert.ok(r.cars.every(c=>c.v===0))
 drive(r,.2)
 assert.ok(r.cars.every(c=>c.v>0&&c.v<2))
 drive(r,1)
 assert.ok(r.cars.every(c=>c.v>13&&c.v<17))
})

test('a part that stays still beside a turning wheel shares its hub',()=>{
 const {wheels}=garage[named('graphite sports car')]
 const [brakes,turning]=[wheels.filter(w=>w.still),wheels.filter(w=>!w.still)]
 assert.ok(brakes.length===4&&turning.length===4)
 for(const b of brakes)assert.ok(turning.some(w=>w.x===b.x&&w.y===b.y&&w.z===b.z&&w.front===b.front))
 // Both renderers hold it still.
 assert.match(html,/w\.still\?0:car\.travel/);assert.match(html,/wheel\.still\?0:c\.travel/)
})

test('every hitbox follows the outline of its own car',()=>{
 assert.ok(garage.length>=9)
 for(const car of garage){
  const {pieces}=car.hitbox
  // Only the widest point of the mesh in each 2 mm slice could poke out.
  const meshes=[car.shell,car.nose,car.tail,car.hood,car.belly,...car.wheels.map(w=>w.mesh)]
  const ends=[Infinity,-Infinity],slices=new Map()
  for(const {data,indices} of meshes)for(const i of indices){
   const x=Math.abs(data[i*7]),z=data[i*7+2]
   const slice=Math.floor(z/.002)
   if(!(slices.get(slice)?.[0]>=x))slices.set(slice,[x,z])
   ends[0]=Math.min(ends[0],z);ends[1]=Math.max(ends[1],z)
  }
  const points=[...slices.values()],zs=pieces.flat().map(p=>p[1])
  assert.ok(Math.abs(Math.min(...zs)-ends[0])<.01&&Math.abs(Math.max(...zs)-ends[1])<.01,car.name+' length')
  const widest=points.reduce((most,[x])=>Math.max(most,x),0)
  assert.ok(Math.abs(car.hitbox.wide-widest)<.01,car.name+' width')
  // Nothing pokes out by more than a centimetre.
  const width=z=>Math.max(0,...pieces.flatMap(piece=>piece.map(([x,y],i)=>{
   const [u,v]=piece[(i+1)%piece.length]
   return z<Math.min(y,v)||z>Math.max(y,v)?0:y===v?Math.max(x,u):x+(u-x)*(z-y)/(v-y)
  })))
  for(const [x,z] of points)assert.ok(x<Math.max(width(z-.01),width(z),width(z+.01))+.01,`${car.name} at ${z}`)
  // No side of the hitbox stands in empty air: there is bodywork within six
  // centimetres of every corner.
  for(const [x,z] of pieces.flat()){
   assert.ok(points.some(p=>Math.abs(p[1]-z)<.06&&p[0]>Math.abs(x)-.06),`${car.name} corner ${x},${z}`)
  }
  // Both sides match, and every piece is convex.
  for(const piece of pieces)piece.forEach(([x,z,u,v],i)=>{
   assert.ok(piece.some(p=>Math.abs(p[0]+x)<1e-9&&Math.abs(p[1]-z)<1e-9))
   for(const p of piece)assert.ok((p[0]-x)*u+(p[1]-z)*v<1e-9)
  })
 }
 assert.equal(new Set(garage.map(c=>c.hitbox.wide.toFixed(3))).size,garage.length)
})

test('each pair of cars meets exactly at its own bumpers and flanks',()=>{
 for(let i=0;i<garage.length;i++)for(let j=0;j<garage.length;j++){
  const length=nose(i)+tail(j),width=wide(i)+wide(j)
  assert.ok(touch(i,j,{s:length-.02})&&!touch(i,j,{s:length+.02}),`${garage[i].name} behind ${garage[j].name}`)
  // Slide past to find the widest points of both, which need not be level.
  const spots=Array.from({length:81},(_,k)=>(k-40)*.05)
  for(const side of [-1,1]){
   assert.ok(spots.some(s=>touch(i,j,{s,x:side*(width-.03)})),`${garage[i].name} beside ${garage[j].name}`)
   assert.ok(!spots.some(s=>touch(i,j,{s,x:side*(width+.01)})))
  }
 }
})

test('hitboxes turn with the car and leave the gaps beside its nose open',()=>{
 // Side by side with room to spare, until one swings its tail round.
 const beside={x:2*wide(raider)+.3}
 assert.ok(!touch(raider,raider,beside)&&touch(raider,raider,{...beside,turn:.5})&&touch(raider,raider,{...beside,other:-.5}))
 // Square across the road, a car is as wide as it is long and far shorter. Its
 // nose meets a front wheel, but not the narrower door behind it.
 const across={x:nose(raider)+wide(raider)-.05,turn:Math.PI/2}
 assert.ok(touch(raider,raider,{...across,s:-1})&&!touch(raider,raider,across))
 assert.ok(!touch(raider,raider,{s:tail(raider)+wide(raider)+.05,turn:Math.PI/2}))
 // The old box hit the air beside these two snouts.
 for(const i of [truck,turtle]){
  const s=nose(i)+tail(raider)-.3
  assert.ok(touch(i,raider,{s})&&!touch(i,raider,{s,x:1.8}))
 }
})

test('cars never overlap or reach through the rail in a brawl',()=>{
 let seed=7
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 let hits=0
 for(let run=0;run<3;run++){
  const r=newRace(),p=r.player
  r.cars.forEach((c,i)=>seat(c,i+run))
  drive(r,3)
  while(r.time<25){
   // Chase the nearest rival and lean on it, with some wild inputs.
   const c=r.rivals.reduce((a,b)=>Math.abs(gap(a,p))<Math.abs(gap(b,p))?a:b)
   const drift=p.x+.5*p.v*Math.sin(p.course-road(p.s).angle)-c.x
   const turn=random()<.2?Math.floor(random()*3)-1:-Math.sign(drift)
   for(let i=0;i<12;i++){
    step(r,turn,1/120,gap(c,p)<-5,gap(c,p)>0)
    if(Object.values(r.contacts).some(t=>t===.35))hits++
    r.cars.forEach((a,i)=>{
     const t=road(a.s)
     for(const [x,z] of corners(a).flat())assert.ok(Math.abs((x-t.x)*t.cos-(z-t.z)*t.sin)<wall+1e-9)
     for(const b of r.cars.slice(i+1))assert.ok(shared(a,b)<1e-3)
    })
   }
  }
 }
 assert.ok(hits>50)
})

test('all models handle alike, and each rests against the rail on its own bodywork',()=>{
 const runs=garage.map((_,i)=>{
  const r=solo(0,0,45),p=r.player
  seat(p,i)
  assert.equal(p.model,i)
  drive(r,.3,1);drive(r,.3,-1)
  assert.equal(p.blocked,0)
  const {model,ultimate,hitbox,...motion}=p
  // Hold the car into the rail until it sticks, then turn away.
  drive(r,5,1)
  assert.equal(p.blocked,1)
  assert.ok(p.v<.5)
  const t=road(p.s),reach=Math.max(...corners(p).flat().map(([x,z])=>(x-t.x)*t.cos-(z-t.z)*t.sin))
  assert.ok(Math.abs(reach-wall)<1e-9)
  drive(r,1.2,-1)
  assert.equal(p.blocked,0)
  assert.ok(p.x<6.2&&p.v>5)
  return motion
 })
 for(const run of runs)assert.deepEqual(run,runs[0])
})

test('release centers the wheels and preserves the chosen direction',()=>{
 function steer(seconds,turn,hz=120){
  const r=solo(0,0,50)
  const p=drive(r,seconds,turn,hz)
  const before=p.x
  drive(r,1-seconds,0,hz)
  assert.ok(Math.abs(p.x)>Math.abs(before))
  assert.ok(Math.abs(p.steer)<1e-6&&Math.abs(p.yaw)<.001&&Math.abs(p.slip)<.03)
  assert.ok(p.course*turn>.01)
  return p.x
 }
 const tap=steer(.1,1),hold=steer(.25,1)
 assert.ok(tap>.1&&tap<1)
 assert.ok(hold>3&&hold<6)
 assert.ok(Math.abs(hold+steer(.25,-1))<.001)
 assert.ok(Math.abs(hold-steer(.25,1,240))<.05)
})

test('the nose swings at once and the path follows it round',()=>{
 for(const speed of [15,30,50,topSpeed]){
  const r=solo(0,-4,speed)
  const p=drive(r,.1,1)
  assert.ok(p.yaw>.17,'start turning within 100 ms')
  drive(r,.2,1)
  assert.ok(p.yaw>.58,'swing the nose quickly')
  assert.ok(p.slip>.05&&p.slip<.2,'slide a little in every corner')
  assert.ok(p.roll<-.01,'lean out of the corner')
  drive(r,.15,-1)
  assert.ok(p.yaw<0,'reverse rotation within 150 ms')
  drive(r,.15,-1)
  drive(r,.1)
  const heading=p.heading
  drive(r,.3)
  assert.ok(Math.abs(p.yaw)<.01,'settle after release')
  assert.ok(Math.abs(p.heading-heading)<2*Math.PI/180,'coast less than two degrees')
  assert.equal(p.blocked,0)
 }
})

test('holding a turn costs little speed',()=>{
 const r=solo(0,-6,50)
 assert.ok(drive(r,.8,1).v>49)
})

test('braking slows the car, and only while it is held',()=>{
 const r=solo(0,0,50)
 const p=drive(r,1,0,120,true)
 assert.ok(p.v>28&&p.v<36)
 assert.equal(p.slide,0)
 assert.equal(p.heading,road(0).angle)
 drive(r,1)
 assert.ok(p.v>38)
 drive(r,4,0,120,true)
 assert.equal(p.v,0)
})

test('braking in a turn starts a powerslide that grows with the press',()=>{
 function slide(press){
  const r=solo(0,-6,45),p=drive(r,.15,1)
  drive(r,press,1,120,true)
  let slip=0
  for(let i=0;i<60;i++)slip=Math.max(slip,drive(r,1/120,1).slip)
  assert.equal(p.blocked,0)
  return {r,p,slip}
 }
 const grip=slide(0),tap=slide(.12),hold=slide(.4)
 assert.ok(tap.slip>grip.slip+.02&&hold.slip>tap.slip+.05)
 assert.ok(hold.slip<.65,'never spin round')
 assert.ok(hold.p.v>32,'carry the speed through')
 drive(hold.r,.4)
 assert.equal(hold.p.slide,0,'grip returns on release')
})

// Hold the car on the first straight, however long the test takes.
function cruise(r,seconds,boost){
 for(let i=0;i<Math.round(seconds*120);i++){
  if(r.player.s>120)r.player.s=0
  step(r,0,1/120,false,boost)
 }
 return r.player
}

test('boost adds five percent while held and fades on release',()=>{
 const r=solo(0,0,topSpeed)
 cruise(r,1,false)
 assert.equal(r.player.v,topSpeed)
 const p=cruise(r,1,true)
 assert.equal(boosted,topSpeed*1.05)
 assert.equal(p.v,boosted)
 assert.ok(p.boost&&Math.abs(p.fuel-(1-1/burn))<1e-6)
 cruise(r,.2,false)
 assert.ok(!p.boost&&p.v<boosted&&p.v>topSpeed,'ease off rather than snap back')
 cruise(r,.6,false)
 assert.equal(p.v,topSpeed)
})

test('a press during the countdown cannot start boost automatically at GO',()=>{
 const r=newRace()
 const p=drive(r,4,0,120,false,true)
 assert.ok(p.v>0&&!p.boost&&p.fuel===1)
 drive(r,.1)
 drive(r,.1,0,120,false,true)
 assert.ok(p.boost&&p.fuel<1)
})

test('boost needs a fresh press after a refill even if held the entire time',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,burn+refill+2,true)
 assert.ok(!p.boost&&!p.spent&&p.fuel===1)
 assert.equal(p.v,topSpeed)
 cruise(r,.1,false)
 cruise(r,.1,true)
 assert.ok(p.boost&&p.fuel<1)
})

test('a part used tank refills on release and is ready at once',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,1.5,true),left=p.fuel
 cruise(r,1,false)
 assert.ok(Math.abs(p.fuel-left-1/refill)<1e-6&&!p.spent)
 cruise(r,.1,true)
 assert.ok(p.boost)
})

test('emptying the tank locks the boost until it is full',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,burn+.1,true)
 assert.ok(p.spent&&!p.boost)
 // Holding or tapping the button changes nothing during the cooldown.
 cruise(r,refill*.5,true)
 cruise(r,.1,false)
 cruise(r,.1,true)
 assert.ok(p.spent&&!p.boost&&p.fuel>.5&&p.fuel<.65)
 assert.equal(p.v,topSpeed)
 cruise(r,refill*.5,false)
 assert.ok(!p.spent&&p.fuel===1)
 cruise(r,.1,true)
 assert.ok(p.boost)
})

test('every car builds the boost view while held and lets it fade on release or an empty tank',()=>{
 for(let i=0;i<garage.length;i++){
  const r=solo(0,0,topSpeed),p=r.player
  seat(p,i)
  assert.equal(p.surge,0)
  cruise(r,swell/2,true)
  assert.ok(p.surge>.4&&p.surge<.6,garage[i].name)
  cruise(r,swell,true)
  assert.equal(p.surge,1)
  cruise(r,settle/2,false)
  assert.ok(p.surge>.4&&p.surge<.6)
  cruise(r,settle,false)
  assert.equal(p.surge,0)
  cruise(r,refill,false)
  cruise(r,burn-.1,true)
  assert.equal(p.surge,1)
  cruise(r,.1+settle+.1,true)
  assert.ok(p.spent&&p.surge===0)
 }
})

test('no two cars share the colour of their speed lines',()=>{
 for(const car of garage){
  assert.equal(car.streaks?.length,2,car.name)
  // The renderer adds its own two digits of opacity.
  assert.ok(car.streaks.every(c=>/^#[0-9a-f]{6}$/.test(c)),car.name)
 }
 assert.equal(new Set(garage.map(c=>c.streaks[0])).size,garage.length)
})

test('rivals never boost',()=>{
 const r=newRace()
 drive(r,10,0,120,false,true)
 assert.ok(r.rivals.every(c=>!c.boost&&c.surge===0&&c.fuel===1&&c.v<=topSpeed))
})

test('every car charges its ultimate in 60 seconds after GO',()=>{
 assert.equal(new Set(garage.map(c=>c.ultimate)).size,garage.length)
 assert.ok(garage.every(c=>c.ultimate))
 const r=newRace(),p=r.player
 seat(p,halo)
 assert.ok(!activateUltimate(r))
 drive(r,3)
 assert.equal(cooldownLeft(r),60)
 cruise(r,60-1/120,false)
 assert.ok(!activateUltimate(r))
 cruise(r,1/120,false)
 const {s,v}=p
 assert.equal(activateUltimate(r),'boost')
 assert.equal(p.s,s)
 assert.equal(p.v,v*1.1)
})

test('one tap ignites the coupe for the full speed bonus, with no second action',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,coupe)
 r.time=60-1/120
 assert.ok(!onFire(r)&&!activateUltimate(r))
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(onFire(r)&&!r.player.canTeleport)
 assert.equal(p.v,topSpeed*1.1)
 const before=p.s
 assert.ok(!activateUltimate(r))
 assert.equal(p.s,before)
 cruise(r,1,true)
 assert.equal(p.v,boosted*1.1)
 cruise(r,14-1/120,false)
 assert.ok(onFire(r)&&!activateUltimate(r))
 cruise(r,1/120,false)
 assert.ok(!onFire(r)&&!activateUltimate(r))
 assert.ok(Math.abs(p.v-topSpeed)<1e-9)
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
 cruise(r,60,false)
 assert.ok(activateUltimate(r)&&onFire(r))
})

// Everyone drives straight on, and the rivals keep their ultimates to themselves.
function traffic(speed=40){
 const r=newRace()
 r.time=60
 r.cars.forEach((c,i)=>{
  seat(c,coupe+i)
  Object.assign(c,{s:20+25*i,x:0,v:speed,command:0,think:10})
  if(i)c.ultimateAt=Infinity
 })
 return r
}

test('the green sphere encloses the whole turtle for one 15-second speed bonus',()=>{
 const car=garage[turtle]
 for(const {data,indices} of [car.shell,car.nose,car.tail,car.hood,car.belly,...car.wheels.map(w=>w.mesh)]){
  for(const i of indices)assert.ok(Math.hypot(data[i*7],data[i*7+1]-shieldHeight,data[i*7+2])<shieldRadius)
 }
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,turtle)
 r.time=60-1/120
 assert.ok(!activateUltimate(r)&&!shielded(r))
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(shielded(r)&&!activateUltimate(r)&&!p.ghost)
 assert.equal(p.v,topSpeed*1.1)
 cruise(r,15-1/120,false)
 assert.ok(shielded(r))
 cruise(r,1/120,false)
 assert.ok(!shielded(r)&&Math.abs(cooldownLeft(r)-60)<1e-9)
})

test('a shield stops ignition and burning impacts while the bumpers still collide',()=>{
 for(const player of [true,false]){
  const {r,p,c}=rival(player?coupe:turtle,{})
  seat(p,player?turtle:coupe)
  const [shell,red]=player?[p,c]:[c,p]
  activateUltimate(r,shell)
  r.time++
  Object.assign(red,{s:shell.s-tail(turtle)-nose(coupe)-.005,v:55})
  activateUltimate(r,red)
  assert.ok(!shell.respawnAt&&onFire(r,red))
  step(r,0,1/120)
  assert.ok(!shell.respawnAt&&!red.respawnAt&&shell.bump>0&&shared(shell,red)<1e-6)
  r.time=shell.ultimateEnd-1/120
  Object.assign(red,{s:shell.s-tail(turtle)-nose(coupe),x:shell.x,v:60})
  step(r,0,1/120)
  assert.ok(shell.respawnAt&&!shielded(r,shell)&&onFire(r,red))
 }
})

test('only a ghost turning solid inside the active sphere blows itself up',()=>{
 for(const player of [true,false])for(const x of [0,3,shieldRadius+wide(cloud)+.05]){
  const {r,p,c}=rival(player?turtle:cloud,{})
  seat(p,player?cloud:turtle)
  const [ghost,shell]=player?[p,c]:[c,p]
  activateUltimate(r,ghost)
  r.time++
  activateUltimate(r,shell)
  place(ghost,shell.s+lapLength,x,shell.v)
  if(x===3)assert.equal(shared(ghost,shell),0,'inside the shield but clear of the turtle')
  r.time=ghost.ultimateEnd-2/120
  step(r,0,1/120)
  assert.ok(ghost.ghost&&!ghost.respawnAt&&!shell.respawnAt)
  step(r,0,1/120)
  assert.ok(!ghost.ghost&&!shell.respawnAt&&shielded(r,shell))
  assert.equal(ghost.respawnAt,x<=3?r.time+2:0)
  if(ghost.respawnAt){
   drive(r,2)
   assert.ok(!ghost.respawnAt&&!ghost.ghost&&ghost.model===cloud)
  }
 }
})

test('when both ultimates expire together the turtle is vulnerable in either player order',()=>{
 for(const player of [true,false]){
  const {r,p,c}=rival(player?turtle:cloud,{})
  seat(p,player?cloud:turtle)
  activateUltimate(r,p);activateUltimate(r,c)
  c.s=p.s
  r.time=75-1/120
  step(r,0,1/120)
  assert.ok((player?c:p).respawnAt&&!(player?p:c).respawnAt)
 }
})

test('the turtle sees through flowers only while its shield is up, whoever goes first',()=>{
 for(const first of [turtle,truck]){
  const {r,p,c}=rival(truck,{s:12})
  seat(p,turtle)
  activateUltimate(r,first===truck?c:p)
  assert.equal(inBloom(r,p),first===truck)
  r.time++
  activateUltimate(r,first===truck?p:c)
  assert.ok(!inBloom(r,p)&&circleOwner(r,'bloom')===c)
  r.time=75-1/120
  step(r,0,1/120)
  assert.equal(inBloom(r,p),first===turtle)
 }
})

test('a shielded turtle leaves the oil on the road for the next car',()=>{
 const {r,c}=spill(turtle),[q]=r.puddles
 c.ultimateAt=60
 place(c,q.s,q.x)
 step(r,0,1/120)
 assert.ok(shielded(r,c)&&onOil(r,c,q)&&!q.holder&&!c.slick)
 place(c,q.s-10,q.x)
 const next=Object.assign(solo(q.s,q.x).player,{phase:0,ultimateAt:Infinity})
 seat(next,halo)
 r.cars.push(next);r.rivals.push(next)
 step(r,0,1/120)
 assert.equal(q.holder,next)
 assert.equal(next.slick,r.time+5)
})

test('a puddle under the player takes hold on the first step without the shield',()=>{
 const {r,p,c}=rival(gray,{s:35})
 seat(p,turtle)
 activateUltimate(r)
 r.time=74
 activateUltimate(r,c)
 const [q]=r.puddles
 place(p,q.s,q.x)
 r.time=75-2/120
 step(r,0,1/120)
 assert.ok(shielded(r)&&!q.holder&&!p.slick)
 step(r,0,1/120)
 assert.ok(!shielded(r)&&q.holder===p&&p.slick===r.time+5)
})

test('the truck carries a circle for the whole speed bonus and keeps its own view clear',()=>{
 const r=traffic(),p=r.player,[front,back,side]=r.rivals
 seat(p,truck);seat(back,cloud)
 Object.assign(front,{s:p.s+ringRadius})
 Object.assign(back,{s:p.s+lapLength-ringRadius+.1})
 Object.assign(side,{s:p.s+ringRadius-1,x:6})
 r.time=59
 assert.ok(!circleOwner(r,'bloom')&&!activateUltimate(r))
 r.time=60
 assert.equal(activateUltimate(r),'boost')
 assert.equal(p.v,44)
 assert.ok(!activateUltimate(r))
 const covered=c=>inBloom(r,c)
 assert.ok(!covered(p)&&covered(front)&&covered(back)&&!covered(side))
 p.s+=2
 assert.ok(covered(front)&&!covered(back)&&covered(side))
 p.s-=2
 assert.ok(covered(back)&&!covered(side))
 r.time=75-1/120
 assert.ok(covered(front))
 step(r,0,1/120)
 assert.ok(!circleOwner(r,'bloom')&&!covered(front))
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
})

test('a CPU truck blinds the player even from behind, but a wreck or finish clears the view',()=>{
 const {r,p,c}=rival(truck,{s:5,phase:5})
 seat(p,turtle)
 step(r,0,1/120)
 assert.ok(!circleOwner(r,'bloom'))
 c.s=p.s-8
 step(r,0,1/120)
 const covered=()=>inBloom(r,p)
 assert.ok(covered())
 for(const car of [c,p]){
  car.respawnAt=r.time+2
  assert.ok(!covered())
  car.respawnAt=0
  assert.ok(covered())
  car.finishTime=r.time
  assert.ok(!covered())
  car.finishTime=null
 }
 r.done=true
 assert.ok(!covered())
})

test('flowers hide distant traffic from CPU drivers only while they are inside the circle',()=>{
 const {r,p,c}=rival(coupe,{s:10,phase:Math.PI})
 p.x=4
 // The burning coupe sees the truck ahead and turns right to chase it.
 activateUltimate(r,c)
 step(r,0,1/120)
 assert.ok(c.command>0)
 activateUltimate(r)
 c.think=0
 step(r,0,1/120)
 assert.ok(inBloom(r,c)&&c.command<0)
 // As soon as the truck pulls clear the coupe can see it again.
 p.s+=8;c.think=0
 step(r,0,1/120)
 assert.ok(!inBloom(r,c)&&c.command>0)
})

test('the cardboard circle takes five seconds per rival per second to extend its own ultimate',()=>{
 for(const hz of [30,120]){
  const r=traffic(),p=r.player,[front,back,miss]=r.rivals
  seat(p,box);seat(back,cloud)
  Object.assign(front,{s:p.s+9,ultimateAt:80})
  Object.assign(back,{s:p.s+lapLength-7,ultimateAt:60})
  Object.assign(miss,{s:p.s+ringRadius-1,x:6,ultimateAt:90})
  assert.equal(activateUltimate(r),'boost')
  activateUltimate(r,back)
  assert.ok(!inDrain(r,p)&&inDrain(r,front)&&inDrain(r,back)&&!inDrain(r,miss))
  // Hold the cars level so neither the field nor the miss moves past a rival.
  for(let i=0;i<hz;i++){
   front.s=p.s+9;back.s=p.s+lapLength-7;miss.s=p.s+ringRadius-1
   step(r,0,1/hz)
  }
  assert.ok(Math.abs(front.ultimateAt-85)<1e-9)
  assert.ok(Math.abs(back.ultimateEnd-70)<1e-9&&back.ghost)
  assert.equal(miss.ultimateAt,90)
  assert.equal(p.ultimateEnd,85)
  front.s=p.s+40;back.s=p.s+60;miss.s=p.s+80
  r.time=75
  assert.equal(circleOwner(r,'drain'),p)
  r.time=85-1/hz
  step(r,0,1/hz)
  assert.ok(!circleOwner(r,'drain')&&Math.abs(cooldownLeft(r)-60)<1e-9)
 }
})

test('a CPU box catches a ready player from behind and clears the effect outside the circle',()=>{
 const {r,p,c}=rival(box,{s:5,phase:5})
 p.ultimateAt=10
 step(r,0,1/120)
 assert.ok(!c.ultimateEnd)
 c.s=p.s-9
 step(r,0,1/120)
 assert.ok(inDrain(r,p)&&!inDrain(r,c))
 drive(r,1)
 assert.ok(Math.abs(cooldownLeft(r)-5)<1e-9&&!activateUltimate(r))
 assert.ok(Math.abs(c.ultimateEnd-r.time-19)<1e-9)
 for(const car of [p,c]){
  car.respawnAt=r.time+2
  assert.ok(!inDrain(r,p))
  car.respawnAt=0
  car.finishTime=r.time
  assert.ok(!inDrain(r,p))
  car.finishTime=null
 }
 c.s=p.s-25
 assert.ok(!inDrain(r,p))
 drive(r,.5)
 assert.ok(Math.abs(cooldownLeft(r)-4.5)<1e-9&&Math.abs(c.ultimateEnd-r.time-18.5)<1e-9)
 c.s=p.s-6
 r.done=true
 assert.ok(!inDrain(r,p))
})

test('ten active seconds become four after one second inside, with no further drain',()=>{
 const {r,p,c}=rival(box,{s:28,think:10})
 seat(p,cloud)
 activateUltimate(r)
 r.time+=5
 activateUltimate(r,c)
 drive(r,1)
 assert.ok(p.ghost&&Math.abs(p.ultimateEnd-r.time-4)<1e-9)
 assert.ok(Math.abs(c.ultimateEnd-r.time-19)<1e-9)
 drive(r,1)
 assert.ok(inDrain(r,p)&&p.ultimateEnd===70&&c.ultimateEnd===85)
 drive(r,3)
 assert.ok(!p.ghost&&!p.ultimateEnd&&Math.abs(cooldownLeft(r)-60)<1e-9)
})

test('drain requires strictly more than five seconds at the tick, active or stored',()=>{
 for(const active of [true,false])for(const amount of [4,5,5.1]){
  const {r,p,c}=rival(box,{s:26,think:10})
  if(active){
   activateUltimate(r)
   r.time=p.ultimateEnd-1-amount
  }else p.ultimateAt=r.time+1+60-amount
  activateUltimate(r,c)
  const end=c.ultimateEnd,taken=amount>5?5:0
  drive(r,1)
  assert.ok(inDrain(r,p))
  const left=active?p.ultimateEnd-r.time:60-cooldownLeft(r)
  assert.ok(Math.abs(left-(amount-taken))<1e-9)
  assert.equal(c.ultimateEnd,end+taken)
 }
})

test('leaving the circle resets each rival’s one-second timer independently',()=>{
 const r=traffic(),p=r.player,[front,back]=r.rivals
 seat(p,box)
 Object.assign(front,{s:p.s+8,ultimateAt:80})
 Object.assign(back,{s:p.s-6,ultimateAt:90})
 activateUltimate(r)
 drive(r,.5)
 assert.equal(p.ultimateEnd,75)
 front.s=p.s+20
 step(r,0,1/120)
 front.s=p.s+10
 drive(r,.5)
 assert.equal(front.ultimateAt,80)
 assert.equal(back.ultimateAt,95)
 assert.equal(p.ultimateEnd,80)
 drive(r,.5)
 assert.equal(front.ultimateAt,85)
 assert.equal(p.ultimateEnd,85)
})

test('a shield blocks the brown circle and a partial second cannot extend it',()=>{
 const {r,p,c}=rival(box,{s:28,think:10})
 seat(p,turtle)
 activateUltimate(r)
 r.time+=.5
 activateUltimate(r,c)
 drive(r,1)
 assert.ok(!inDrain(r,p)&&c.ultimateEnd===75.5&&p.ultimateEnd===75)
 r.time=75-1/120
 step(r,0,1/120)
 assert.ok(inDrain(r,p))
 p.ultimateAt=90
 drive(r,.5)
 assert.ok(!inDrain(r,p)&&!c.ultimateEnd&&p.ultimateAt===90)
})

test('ignition catches every touching rival, including lapped traffic, without hitting a near miss',()=>{
 const r=traffic(),[front,side,miss]=r.rivals
 front.s=r.player.s+lapLength+nose(coupe)+tail(front.model)
 Object.assign(side,{s:r.player.s,x:-wide(coupe)-wide(side.model)+.05})
 Object.assign(miss,{s:r.player.s,x:wide(coupe)+wide(miss.model)+.03})
 activateUltimate(r)
 assert.equal(front.respawnAt,62)
 assert.equal(side.respawnAt,62)
 assert.ok(!miss.respawnAt&&!r.player.respawnAt)
 drive(r,.1)
 assert.ok(r.player.v>44)
 assert.equal(r.player.bump,0)
 assert.ok(!miss.respawnAt)
})

test('a rear impact during fire takes the attacker out of play for exactly two seconds',()=>{
 const r=traffic(10),c=r.rivals[0]
 Object.assign(c,{s:r.player.s-4.5,v:55})
 const {model,phase}=c
 activateUltimate(r)
 assert.ok(!c.respawnAt)
 step(r,0,1/120)
 const {s,x}=c
 assert.equal(c.respawnAt,r.time+2)
 assert.ok(r.player.v<12&&r.player.bump===0)
 // Another rival goes straight through the empty space.
 const next=r.rivals[1]
 Object.assign(next,{s:s-5,x,v:10})
 drive(r,.5)
 assert.ok(next.s>s&&next.bump===0)
 drive(r,1.5-1/120)
 assert.ok(c.respawnAt&&c.s===s&&c.x===x&&c.v===0)
 step(r,0,1/120)
 assert.ok(!c.respawnAt&&c.s===s&&c.x===x)
 assert.equal(c.model,model)
 assert.equal(c.phase,phase)
 drive(r,.1)
 assert.ok(c.v>0&&c.s>s)
})

test('respawning rivals get clear lanes even when the burning coupe stays put',()=>{
 const r=traffic(0)
 for(const c of r.rivals)c.s=r.player.s
 activateUltimate(r)
 drive(r,2,0,120,true)
 for(const c of r.rivals){
  assert.ok(!c.respawnAt&&Math.abs(c.x)<=wall-wide(c.model))
  for(const q of r.cars)if(q!==c)assert.equal(shared(c,q),0)
 }
})

test('a late hit still respawns after fire expires and normal collisions return',()=>{
 const r=traffic(),[c,other]=r.rivals
 activateUltimate(r)
 r.time=74.9
 c.s=r.player.s+nose(coupe)+tail(c.model)+.01
 step(r,0,1/120)
 assert.ok(c.respawnAt)
 drive(r,.2)
 assert.ok(!onFire(r)&&c.respawnAt)
 Object.assign(other,{s:r.player.s+nose(coupe)+tail(other.model)+.01,v:10})
 step(r,0,1/120)
 assert.ok(!other.respawnAt&&other.v>20&&r.player.bump>0)
 drive(r,1.8)
 assert.ok(!c.respawnAt&&c.v>0)
})

test('the cloud car is a ghost for exactly 15 seconds, with no second action',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,cloud)
 r.time=60-1/120
 assert.ok(!activateUltimate(r)&&!p.ghost)
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(p.ghost&&!r.player.canTeleport&&!onFire(r))
 assert.equal(p.v,topSpeed*1.1)
 assert.ok(!activateUltimate(r))
 cruise(r,15-1/120,false)
 assert.ok(p.ghost)
 cruise(r,1/120,false)
 assert.ok(!p.ghost&&!activateUltimate(r))
 assert.ok(Math.abs(p.v-topSpeed)<1e-9)
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
 // No other car's ultimate makes a ghost.
 for(const i of [halo,coupe]){
  const r=solo()
  seat(r.player,i)
  r.time=60
  assert.ok(activateUltimate(r)&&!r.player.ghost)
 }
})

test('a ghost and the cars it meets drive on exactly as if they were alone',()=>{
 // Run into one car, get run into by another, and start on top of a third.
 function run(ghost,others){
  const r=traffic(),p=r.player,[front,back,inside]=r.rivals
  r.cars.forEach((c,i)=>seat(c,cloud+i))
  Object.assign(front,{s:p.s+9,v:10})
  Object.assign(back,{s:p.s-9,v:topSpeed})
  Object.assign(inside,{s:p.s+.5,x:.6})
  if(!others)r.cars.length=1,r.rivals.length=0
  if(ghost)activateUltimate(r)
  let overlap=0
  for(let i=0;i<240;i++){
   step(r,0,1/120)
   overlap+=r.rivals.filter(c=>shared(p,c)>.5).length
  }
  return {r,p,front,back,inside,overlap}
 }
 const met=run(true,true),alone=run(true,false)
 assert.ok(met.overlap>30,'drive right through them')
 assert.deepEqual(met.p,alone.p)
 assert.ok(met.p.s>met.front.s)
 // The same meeting without the ultimate is a pile-up.
 const crash=run(false,true)
 assert.equal(crash.overlap,0)
 assert.ok(crash.p.bump>0||Object.keys(crash.r.contacts).length>0)
 // Every rival stays in its lane and in one piece.
 const {contacts,rivals}=met.r
 assert.ok(!Object.keys(contacts).some(key=>Number(key)<met.r.cars.length),'no contact with the player')
 for(const c of rivals)assert.ok(!c.respawnAt)
})

test('a burning coupe cannot blow up a ghost, on ignition or afterwards',()=>{
 for(const late of [false,true]){
  const r=traffic(),[ghost,other]=r.rivals,p=r.player
  seat(ghost,cloud)
  ghost.ghost=true
  const place=()=>{
   Object.assign(ghost,{s:p.s+1,x:p.x})
   Object.assign(other,{s:p.s-1,x:p.x})
  }
  if(!late)place()
  activateUltimate(r)
  if(late){place();step(r,0,1/120)}
  assert.ok(onFire(r)&&other.respawnAt,'an ordinary car explodes')
  assert.ok(!ghost.respawnAt&&ghost.v>0)
  drive(r,.2)
  assert.ok(!ghost.respawnAt&&ghost.bump===0&&p.bump===0)
  // The fire catches it again as soon as it is solid.
  ghost.ghost=false
  Object.assign(ghost,{s:p.s+1,x:p.x})
  step(r,0,1/120)
  assert.ok(ghost.respawnAt)
 }
})

test('a ghost turns solid on time and blows up every car it is inside, for two seconds',()=>{
 const r=traffic(),p=r.player,[front,side,miss]=r.rivals
 r.cars.forEach((c,i)=>seat(c,cloud+i))
 activateUltimate(r)
 r.time=75-1/240
 Object.assign(front,{s:p.s+2,x:.3})
 Object.assign(side,{s:p.s-1,x:-1.2})
 Object.assign(miss,{s:p.s,x:wide(cloud)+wide(miss.model)+.05})
 const {v}=p
 step(r,0,1/120)
 assert.ok(!p.ghost&&!p.ultimateEnd&&!p.respawnAt)
 assert.ok(Math.abs(p.v-v/1.1)<.5&&p.bump===0,'the cloud car drives on unharmed')
 assert.ok(!miss.respawnAt)
 for(const c of [front,side]){
  assert.equal(c.respawnAt,r.time+2)
  assert.equal(c.v,0)
 }
 drive(r,2-1/120)
 assert.ok(front.respawnAt&&side.respawnAt)
 step(r,0,1/120)
 assert.ok(!front.respawnAt&&!side.respawnAt)
 // From here on it hits other cars as usual.
 Object.assign(miss,{s:p.s+nose(cloud)+tail(miss.model)+.01,x:p.x,v:10})
 step(r,0,1/120)
 assert.ok(p.bump>0&&miss.v>20&&!miss.respawnAt)
})

test('a ghost turning solid inside the burning coupe is the one that survives',()=>{
 const r=traffic(),p=r.player,c=r.rivals[0]
 seat(p,cloud);seat(c,coupe)
 activateUltimate(r)
 r.time=75-1/240
 Object.assign(c,{s:p.s+1,x:.2,ultimateEnd:80,ultimateAt:60})
 assert.ok(onFire(r,c))
 step(r,0,1/120)
 assert.ok(c.respawnAt&&!p.respawnAt&&!p.ghost)
})

// A rival with a charged ultimate and nothing on its mind but driving.
function rival(model,spot){
 const r=traffic(),c=r.rivals[0]
 r.cars.length=2;r.rivals.length=1
 seat(r.player,truck);seat(c,model)
 Object.assign(c,{s:r.player.s-20,v:40,think:0,phase:3,ultimateAt:60},spot)
 return {r,p:r.player,c}
}

test('a burning rival blows up the player, who respawns two seconds later',()=>{
 const {r,p,c}=rival(coupe,{})
 c.s=p.s-nose(coupe)-tail(truck)-.005
 Object.assign(p,{fuel:.2,spent:true,surge:1,ultimateAt:100})
 assert.equal(activateUltimate(r,c),'boost')
 assert.ok(onFire(r,c)&&!onFire(r))
 assert.equal(p.respawnAt,62)
 const {s,x}=p
 // Nothing the player presses does anything until then.
 drive(r,2-1/120,1,120,false,true)
 assert.ok(p.respawnAt&&p.s===s&&p.x===x&&p.v===0&&!p.boost)
 assert.equal(p.surge,0)
 assert.ok(c.s>s+40,'the coupe drives on')
 step(r,0,1/120,false,true)
 assert.ok(!p.respawnAt&&p.s===s&&p.model===truck)
 assert.ok(Math.abs(p.fuel-.2-2/refill)<.01&&p.spent&&p.ultimateAt===100,'the tank and the charge carry on')
 drive(r,.5)
 assert.ok(p.v>5&&p.s>s)
})

test('a wrecked player cannot use an ultimate, and one under way runs out on time',()=>{
 const {r,p,c}=rival(coupe,{})
 seat(p,halo)
 assert.equal(activateUltimate(r),'boost')
 c.s=p.s-nose(coupe)-tail(halo)-.005
 activateUltimate(r,c)
 assert.ok(p.respawnAt&&p.canTeleport&&!activateUltimate(r))
 drive(r,2)
 assert.ok(!p.respawnAt&&p.ultimateEnd===75&&p.canTeleport)
 assert.equal(activateUltimate(r),'teleport')
 drive(r,13)
 assert.ok(!p.ultimateEnd&&Math.abs(cooldownLeft(r)-60)<1e-9)
})

test('a ghost slips past a burning rival, but its driver can blow up the player at the end',()=>{
 const a=rival(coupe,{})
 seat(a.p,cloud)
 activateUltimate(a.r);activateUltimate(a.r,a.c)
 for(let i=0;i<120;i++){a.c.s=a.p.s-1;step(a.r,0,1/120)}
 assert.ok(!a.p.respawnAt&&!a.c.respawnAt)
 const {r,p,c}=rival(cloud,{})
 activateUltimate(r,c)
 r.time=75-1/240
 Object.assign(c,{s:p.s-1,x:p.x})
 step(r,0,1/120)
 assert.ok(p.respawnAt===r.time+2&&!c.respawnAt&&!c.ghost)
})

// The player in the blue car with rivals at the given places on a straight, all
// driving on in their own lanes with their ultimates kept to themselves.
function hunt(spots,model=coupe,{s=1500,v=55}={}){
 const r=newRace(),p=r.player
 r.time=60
 seat(p,hotrod)
 Object.assign(p,{s,x:0,v})
 r.rivals.forEach((c,i)=>{
  seat(c,i?truck+i:model)
  Object.assign(c,{s:s+spots[i],x:[2.5,-2.5,0][i],v,ultimateAt:Infinity})
 })
 for(const c of r.cars)c.heading=c.course=c.view=road(c.s).angle
 return r
}
// Hold every car in its lane and at its speed until the time is up.
function chase(r,seconds,each=()=>{}){
 const lanes=r.cars.map(c=>[c.x,c.v])
 for(let i=0;i<Math.round(seconds*120);i++){
  r.cars.forEach((c,j)=>{
   if(c.respawnAt)return
   const angle=road(c.s).angle
   Object.assign(c,{x:lanes[j][0],v:lanes[j][1],heading:angle,course:angle,command:0,think:10})
  })
  step(r,0,1/120)
  if(each(r)===false)return
 }
}

test('the missile locks on to the next car ahead and destroys only that one',()=>{
 const r=hunt([90,40,-15]),[far,near,behind]=r.rivals,p=r.player,v=p.v
 assert.equal(activateUltimate(r),'boost')
 assert.equal(p.v,v*1.1)
 assert.equal(r.missiles.length,1)
 const m=r.missiles[0]
 // It starts inside the car, nose first.
 assert.ok(m.target===near&&m.way===1&&Math.abs(gap(m,p))<nose(hotrod)&&m.x===p.x&&m.y>.3&&m.y<garage[hotrod].height)
 assert.ok(!activateUltimate(r))
 let last=Infinity,top=0,at
 chase(r,5,()=>{
  if(!r.missiles.length){at=r.time;return false}
  const left=gap(near,m)
  assert.ok(left<last+1e-9&&m.y>.25&&Math.abs(m.x)<wall-.4&&Math.abs(m.pitch)<.4)
  last=left;top=Math.max(top,m.y)
 })
 // It arrives at the bumper, in the lane of its target, after flying over the traffic.
 assert.ok(at>61&&at<64&&near.respawnAt===near.wreckedAt+2&&near.wreckedAt===at)
 assert.ok(last>tail(coupe)&&last<tail(garage.indexOf(garage[near.model]))+2.5&&Math.abs(m.x-near.x)<.4&&top>1.4)
 assert.ok(!far.respawnAt&&!behind.respawnAt&&!p.respawnAt)
 chase(r,2.1)
 assert.ok(!near.respawnAt&&solidAgain(near)&&r.missiles.length===0)
})
const solidAgain=c=>!c.ghost&&c.finishTime===null&&c.v>0

test('with nobody in front the missile turns on the first car behind',()=>{
 const r=hunt([-70,-25,-120]),near=r.rivals[1]
 activateUltimate(r)
 const m=r.missiles[0]
 assert.ok(m.target===near&&m.way===-1&&Math.cos(m.heading-road(m.s).angle)<-.99)
 chase(r,4,()=>r.missiles.length>0)
 assert.ok(near.respawnAt>0&&r.cars.every(c=>c===near||!c.respawnAt))
 // It backs away from a car that stands still, never tail first.
 for(const way of [1,-1]){
  const still=hunt([way*60,way*200,way*300]),q=still.rivals[0]
  still.player.v=0
  activateUltimate(still)
  const m=still.missiles[0]
  let s=m.s
  chase(still,4,()=>{
   if(!still.missiles.length)return false
   assert.ok((m.s-s)*way>0&&Math.cos(m.heading-road(m.s).angle)*way>.8)
   s=m.s
  })
  assert.ok(q.respawnAt>0&&still.cars.every(c=>c===q||!c.respawnAt))
 }
 // Race position decides, not who happens to drive nearby. The leader is almost
 // a lap ahead, so the short way to it is back down the road.
 const lap=hunt([lapLength-60,-20,-40]),leader=lap.rivals[0]
 activateUltimate(lap)
 assert.ok(lap.missiles[0].target===leader&&lap.missiles[0].way===-1)
 chase(lap,6,()=>lap.missiles.length>0)
 assert.ok(leader.respawnAt>0&&lap.cars.every(c=>c===leader||!c.respawnAt))
})

test('the missile seeks heat: it follows a car that swerves, brakes or races away',()=>{
 for(const [lane,speed] of [[t=>4*Math.sin(4*t),()=>55],[()=>-4,t=>Math.max(5,55-40*t)],[t=>4-3*t,()=>66]]){
  const r=hunt([35,300,400]),q=r.rivals[0],m=(activateUltimate(r),r.missiles[0])
  for(let i=0;i<600&&!q.respawnAt;i++){
   const t=i/120,angle=road(q.s).angle
   Object.assign(q,{x:Math.max(-4,lane(t)),v:speed(t),heading:angle,course:angle,command:0,think:10})
   step(r,0,1/120)
  }
  assert.ok(q.respawnAt>0&&Math.abs(m.x-q.x)<.6)
 }
 // A car right alongside: the missile still comes out first.
 const beside=hunt([.5,300,400]),q=beside.rivals[0]
 activateUltimate(beside)
 chase(beside,.2)
 assert.ok(!q.respawnAt&&beside.missiles.length===1)
 chase(beside,2,()=>beside.missiles.length>0)
 assert.ok(q.respawnAt>0&&!beside.player.respawnAt)
 // From half a lap away, across the finish line and at any frame rate.
 const times=[30,60,144].map(hz=>{
  const r=hunt([1700,-1700,-1750],coupe,{s:2600}),q=r.rivals[0]
  activateUltimate(r)
  let at=0
  for(let i=0;i<12*hz&&!at;i++){step(r,0,1/hz);if(q.respawnAt)at=q.wreckedAt}
  return at-60
 })
 assert.ok(times.every(t=>t>5&&t<12)&&Math.max(...times)-Math.min(...times)<.1,times.join())
})

test('a green shield stops the missile, and the turtle drives on',()=>{
 const r=hunt([40,120,200],turtle),shell=r.rivals[0]
 shell.ultimateAt=60;activateUltimate(r,shell)
 activateUltimate(r)
 const m=r.missiles[0]
 assert.equal(m.target,shell)
 chase(r,5,()=>!m.burst)
 // It bursts on the outside of the sphere, and the blast soon clears.
 assert.ok(m.burst&&!shell.respawnAt&&shell.v>50&&gap(shell,m)>shieldRadius)
 chase(r,1)
 assert.ok(r.missiles.length===0&&r.cars.every(c=>!c.respawnAt))
})

test('the missile looks past ghosts, wrecks and finished cars, and finds a new target if it loses one',()=>{
 const r=hunt([30,60,-20],cloud),[ghost,next,behind]=r.rivals
 ghost.ultimateAt=60;activateUltimate(r,ghost)
 activateUltimate(r)
 assert.equal(r.missiles[0].target,next)
 chase(r,4,()=>r.missiles.length>0)
 assert.ok(next.respawnAt>0&&!ghost.respawnAt)
 // The cloud car slips away in mid flight.
 const slip=hunt([30,60,-20],cloud),[gone,then]=slip.rivals
 activateUltimate(slip)
 assert.equal(slip.missiles[0].target,gone)
 chase(slip,.6)
 gone.ultimateAt=60;activateUltimate(slip,gone)
 chase(slip,5,()=>slip.missiles.length>0)
 assert.ok(then.respawnAt>0&&!gone.respawnAt&&!behind.respawnAt)
 // It waits in the car while there is nobody to hit, and leaves with the first who comes back.
 const wait=hunt([130,160,-20])
 for(const c of wait.rivals)Object.assign(c,{respawnAt:61,wreckedAt:59})
 assert.equal(activateUltimate(wait),'boost')
 assert.equal(wait.missiles.length,0)
 chase(wait,.9)
 assert.equal(wait.missiles.length,0)
 chase(wait,.2)
 assert.equal(wait.missiles.length,1)
 // One that has nobody left to chase burns out without hurting anyone.
 const alone=hunt([30,60,-20])
 activateUltimate(alone)
 for(const c of alone.rivals)c.finishTime=59
 chase(alone,.1)
 assert.ok(alone.missiles[0].burst)
 chase(alone,1)
 assert.ok(alone.missiles.length===0&&alone.cars.every(c=>!c.respawnAt))
})

test('a CPU missile hunts the player, who sees the warning from the launch to the hit',()=>{
 const {r,p,c}=rival(hotrod,{phase:6})
 step(r,0,1/120)
 assert.ok(c.ultimateEnd>0&&r.missiles[0]?.target===p)
 const start=r.time
 for(let i=0;i<4*120&&!p.respawnAt;i++)step(r,0,1/120)
 assert.ok(p.respawnAt>0&&p.wreckedAt>start+.6&&p.wreckedAt<start+3)
 // It does not waste one on a shield, unless its patience runs out.
 const hold=rival(hotrod,{phase:6})
 seat(hold.p,turtle);activateUltimate(hold.r)
 step(hold.r,0,1/120)
 assert.ok(!hold.c.ultimateEnd)
 // The glow asks for a missile with the player in its sights.
 assert.match(html,/r\.missiles\.find\(m=>m\.target===p&&!m\.burst\)/)
})

test('CPU drivers hold an ultimate until 60 seconds, then wait for a good moment',()=>{
 const used=c=>c.ultimateEnd>0
 // Nobody around: each waits as long as its own patience lasts.
 for(const model of [coupe,halo,cloud,raider,gray,truck,turtle,box,hotrod]){
  const {r,p,c}=rival(model,{phase:4})
  r.time=58;p.s=c.s-300;p.v=0
  drive(r,2+6-.05,0,120,true)
  assert.ok(!used(c))
  drive(r,.1,0,120,true)
  assert.ok(used(c)&&c.v>40)
 }
 // The coupe strikes with a car in reach ahead, not behind.
 const strike=rival(coupe,{phase:6})
 step(strike.r,0,1/120)
 assert.ok(onFire(strike.r,strike.c))
 const hold=rival(coupe,{phase:6,s:80})
 step(hold.r,0,1/120)
 assert.ok(!used(hold.c))
 // The cloud car escapes from a fire that gets close.
 const flee=rival(cloud,{phase:6,s:80})
 seat(flee.p,coupe)
 step(flee.r,0,1/120)
 assert.ok(!used(flee.c))
 activateUltimate(flee.r)
 flee.c.s=flee.p.s+30
 step(flee.r,0,1/120)
 assert.ok(flee.c.ghost)
 // The gray car leaks with somebody behind it, not ahead.
 const lead=rival(gray,{phase:6})
 lead.c.s=lead.p.s+30
 step(lead.r,0,1/120)
 assert.ok(used(lead.c)&&lead.r.puddles.length===1)
 const wait=rival(gray,{phase:6})
 step(wait.r,0,1/120)
 assert.ok(!used(wait.c))
})

test('a CPU hoop-wing car warps past the next car once, and always before time runs out',()=>{
 const {r,p,c}=rival(halo,{phase:0,s:30})
 p.s=45
 step(r,0,1/120)
 assert.ok(c.ultimateEnd&&c.canTeleport&&c.s<p.s,'not both in one tap')
 while(c.canTeleport&&r.time<63)step(r,0,1/120)
 assert.ok(!c.canTeleport&&c.s>p.s&&r.time>=61&&c.bump===0)
 const alone=rival(halo,{phase:0,s:300})
 drive(alone.r,11.9)
 assert.ok(alone.c.canTeleport)
 drive(alone.r,.3)
 assert.ok(alone.c.ultimateEnd&&!alone.c.canTeleport)
})

test('a burning rival steers for the car ahead, on either side',()=>{
 function chase(x,ultimateAt){
  const {r,p,c}=rival(coupe,{phase:0,ultimateAt})
  for(let i=0;i<240;i++){Object.assign(p,{s:c.s+15,x,v:c.v});step(r,0,1/120)}
  return Math.abs(c.x-x)
 }
 for(const x of [-3.5,3.5])assert.ok(chase(x,60)<1.2)
 // Without the fire it keeps to its own line, which cannot be near both.
 assert.ok(Math.max(chase(-3.5,Infinity),chase(3.5,Infinity))>2.5)
})

// A violet car with a charged ultimate among three moving rivals.
function convoy(run,spot={}){
 let seed=run*7919+17
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const r=newRace(),start=random()*lapLength,others=[coupe,halo,truck,turtle,cloud].sort(()=>random()-.5)
 r.time=60
 r.splits=[2]
 r.cars.forEach((c,i)=>{
  seat(c,i?others[i-1]:raider)
  // Nobody starts within five metres of anyone else.
  const s=start+(i?[-22,16,45][i-1]+8*random():0),angle=road(s).angle
  Object.assign(c,{s,x:random()*8-4,v:45+random()*15,heading:angle,course:angle,view:angle,ultimateAt:i?60+random()*12:0})
  if(i)c.phase=random()*2*Math.PI
 })
 Object.assign(r.player,spot)
 return r
}

test('the violet car drives itself for exactly 15 seconds and ignores every control',()=>{
 function run(press){
  const r=convoy(3),p=r.player
  assert.equal(activateUltimate(r),'boost')
  assert.ok(onAutopilot(p)&&!activateUltimate(r))
  for(let i=0;i<15*120-1;i++)step(r,...press(i))
  assert.ok(onAutopilot(p))
  const {boostHeld,...last}={...p,plan:null}
  step(r,0,1/120)
  assert.ok(!onAutopilot(p)&&!p.plan&&!activateUltimate(r))
  assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
  return last
 }
 const alone=run(()=>[0,1/120])
 assert.deepEqual(run(i=>[i%200<100?1:-1,1/120,i%90<45,i%70<35]),alone)
})

test('the autopilot stacks boost on its bonus for 15%, and boosts again as soon as the tank refills',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,raider)
 r.time=60
 activateUltimate(r)
 let top=0,start=null
 const boosts=[],pauses=[]
 while(onAutopilot(p)){
  const {boost,fuel}=p
  step(r,0,1/120)
  top=Math.max(top,p.v)
  assert.ok(p.v<=topSpeed*1.15+1e-9)
  if(p.boost===boost)continue
  if(!p.boost)assert.equal(fuel,0,'empty the tank before letting go')
  else if(boosts.length)assert.equal(fuel,1,'wait for a full one')
  if(start!==null)(boost?boosts:pauses).push(r.time-start)
  start=r.time
 }
 assert.ok(Math.abs(top-topSpeed*1.15)<1e-9)
 assert.ok(boosts.length+(p.fuel<1)>=2&&pauses.length===1)
 assert.ok(boosts.every(t=>Math.abs(t-burn)<.03)&&pauses.every(t=>Math.abs(t-refill)<.03))
})

test('the autopilot boosts at once even if the player was already holding the button',()=>{
 const r=solo(0,0,topSpeed),p=cruise(r,burn+refill+1,true)
 seat(p,raider)
 assert.ok(!p.boost&&p.boostHeld&&p.fuel===1,'the player needs a new press')
 r.time=60
 activateUltimate(r)
 drive(r,.1,0,120,false,true)
 assert.ok(p.boost)
})

test('a boost the autopilot started carries on only if the player holds the button',()=>{
 for(const held of [false,true]){
  const r=solo(0,0,topSpeed),p=r.player
  seat(p,raider)
  r.time=60
  activateUltimate(r)
  // Let the time run out in the middle of a boost.
  drive(r,1,0,120,false,held)
  assert.ok(p.boost)
  p.ultimateEnd=r.time+.1
  drive(r,.2,0,120,false,held)
  assert.ok(!onAutopilot(p)&&p.boost===held)
  // Steering works again at once.
  const {lock}=p
  drive(r,.1,1,120,false,held)
  assert.ok(p.lock>lock+.3)
 }
})

test('the autopilot never touches a car or the rail, nor leaves the road, in any part of the lap',()=>{
 const met=new Set()
 let passed=0
 // In the last two, a coupe catches fire the moment the car has passed it.
 for(const run of [...Array(12).keys(),42,118]){
  const r=convoy(run),p=r.player
  activateUltimate(r)
  const behind=new Set()
  while(onAutopilot(p)){
   step(r,0,1/120)
   const where=`run ${run} at ${(r.time-60).toFixed(2)}`
   for(const key of [1,2,3])assert.ok(!(r.contacts[key]>0),where)
   assert.ok(!p.blocked&&!p.bump&&!p.respawnAt&&Math.abs(p.x)<6.6,where)
   r.rivals.forEach((c,i)=>{
    if(Math.abs(gap(c,p))<6&&!c.respawnAt)met.add(c.model)
    if(gap(c,p)>4.5)behind.add(i)
    else if(gap(c,p)<-4.5&&behind.delete(i))passed++
   })
  }
  // The driver gets the car back in the middle of the road, pointing along it.
  assert.ok(Math.abs(p.x)<4&&Math.abs(p.course-road(p.s).angle)<.15,`run ${run} hands over`)
 }
 assert.deepEqual(met,new Set([coupe,halo,truck,turtle,cloud]))
 assert.ok(passed>14)
})

test('the autopilot outruns a burning coupe on its tail',()=>{
 for(const x of [-3,0,3]){
  const {r,p,c}=rival(coupe,{x})
  seat(p,raider)
  Object.assign(p,{s:300,v:55,ultimateAt:0,heading:road(300).angle,course:road(300).angle})
  Object.assign(c,{s:291,v:55,heading:road(291).angle,course:road(291).angle})
  activateUltimate(r)
  activateUltimate(r,c)
  while(onAutopilot(p)){
   step(r,0,1/120)
   assert.ok(!p.respawnAt)
  }
 }
})

test('the autopilot frees a car that is stuck against the rail',()=>{
 for(const side of [-1,1]){
  const r=solo(20,side*7,0),p=r.player
  seat(p,raider)
  p.heading=p.course=side*1.2
  drive(r,1,side)
  assert.ok(p.blocked===side&&p.v<.5)
  r.time=60
  activateUltimate(r)
  drive(r,2.5)
  assert.ok(!p.blocked&&p.v>25&&Math.abs(p.x)<6.2)
 }
})

test('a wreck on autopilot respawns and drives itself again',()=>{
 const {r,p,c}=rival(coupe,{})
 seat(p,raider)
 p.ultimateAt=0
 activateUltimate(r)
 c.s=p.s-nose(coupe)-tail(raider)-.005
 activateUltimate(r,c)
 assert.ok(p.respawnAt)
 drive(r,2,1,120,false,true)
 assert.ok(!p.respawnAt&&onAutopilot(p))
 drive(r,2,1,120,false,true)
 assert.ok(!p.blocked&&p.v>25&&p.boost)
})

// The gray car leaking at 60 seconds, 100 metres down the road, and one rival out
// of the way halfway round the lap until the test puts it somewhere.
function spill(model=truck){
 const r=solo(100,0,50),c=solo(1800).player
 seat(r.player,gray);seat(c,model)
 Object.assign(c,{command:0,think:1e9,phase:1,ultimateAt:Infinity})
 r.cars.push(c);r.rivals.push(c)
 r.time=60
 assert.equal(activateUltimate(r),'boost')
 return {r,p:r.player,c}
}
// Put a car on the road, pointing along it.
function place(c,s,x,v=0){
 const {angle}=road(s)
 Object.assign(c,{s,x,v,heading:angle,course:angle,view:angle,lock:0,yaw:0,slick:c.slick})
}

test('the gray car leaks right away, with 10 seconds left and with 5 left, always behind it',()=>{
 const {r,p}=spill(),born=[...r.puddles]
 assert.equal(born.length,1)
 assert.ok(!activateUltimate(r))
 while(r.time<79){
  // Hold the car on the first straight.
  if(p.s>120)p.s=40
  step(r,0,1/120)
  const fresh=r.puddles.filter(q=>!born.includes(q))
  born.push(...fresh)
  for(const q of fresh)assert.ok(gap(p,q)>3.5&&gap(p,q)<7&&!onOil(r,p,q))
 }
 assert.deepEqual(born.map(q=>Math.round(q.born*120)),[60,65,70].map(t=>t*120))
 assert.ok(!p.ultimateEnd&&!p.leaks&&!p.slick)
 // It stays off the rail however close to it the car leaks.
 const wide=spill()
 Object.assign(wide.p,{x:7,ultimateAt:0,ultimateEnd:0})
 activateUltimate(wide.r)
 assert.ok(Math.abs(wide.r.puddles.at(-1).x)<=5.5)
})

test('every puddle has a shape of its own and covers the same area',()=>{
 const shapes=Array.from({length:60},()=>spill().r.puddles[0])
 assert.equal(new Set(shapes.map(q=>q.phase.join())).size,60)
 // Each number of lobes gets its turn to stand out.
 const bold=q=>q.wave.findIndex((a,i)=>a/[.3,.25,.17,.12][i]>=Math.max(...q.wave.map((b,j)=>b/[.3,.25,.17,.12][j])))
 assert.equal(new Set(shapes.map(bold)).size,4)
 for(const q of shapes)assert.ok(Math.abs(Math.abs(area(q.outlines[0]))-4*Math.PI)<.05)
})

test('a puddle lies there for five seconds and then dries up without catching anyone',()=>{
 for(const late of [false,true]){
  const {r,p,c}=spill(),[q]=r.puddles
  p.leaks=0
  // Drive on it in the last step of its five seconds, or in the one after.
  drive(r,5-(late?1:2)/120)
  assert.ok(r.puddles.includes(q)&&wetness(r,q)===1)
  place(c,q.s,q.x)
  step(r,0,1/120)
  assert.equal(q.holder,late?null:c)
  assert.equal(c.slick>0,!late)
  if(!late)continue
  // It takes a moment to fade away, and is harmless by then.
  drive(r,.3)
  assert.ok(!c.slick&&wetness(r,q)>0&&wetness(r,q)<1)
  drive(r,.5)
  assert.equal(r.puddles.length,0)
 }
})

test('the first car on a puddle takes it along and steers the wrong way for exactly five seconds',()=>{
 const {r,p,c}=spill(),[q]=r.puddles
 p.leaks=0
 drive(r,3)
 // Two metres short of the edge, and then on it.
 place(c,q.s-q.reach-nose(truck)-2,q.x,30)
 step(r,0,1/120)
 assert.ok(!q.holder&&!c.slick)
 while(!q.holder&&r.time<64)step(r,0,1/120)
 assert.ok(q.holder===c&&Math.abs(c.slick-r.time-5)<1e-9&&q.end===c.slick)
 // The driver steers right all along, and the wheel turns left meanwhile.
 let last=0
 for(let i=0;i<700;i++){
  // Keep it off the rail, where a CPU driver would steer back out.
  Object.assign(c,{x:0,command:.3,heading:road(c.s).angle,course:road(c.s).angle})
  step(r,0,1/120)
  if(Math.abs(c.lock+.3)<1e-9)last=i
  if(i>90&&i<590){
   // The puddle ends up under the car and goes where the car goes.
   const at=lie(q),t=road(c.s)
   assert.ok(Math.hypot(at.x-t.x-c.x*t.cos,at.z-t.z+c.x*t.sin)<.05)
   assert.equal(wetness(r,q),1)
  }
 }
 assert.equal(last,599)
 assert.ok(Math.abs(c.lock-.3)<1e-9)
 assert.equal(r.puddles.length,0)
})

test('oil swaps left and right for the player, and nothing else',()=>{
 function run(slick,turn){
  const r=solo(20,0,40),p=r.player
  r.time=60;p.slick=slick
  drive(r,.4,turn,120,true,true)
  const {slick:_,...rest}=p
  return rest
 }
 for(const turn of [-1,1])assert.deepEqual(run(65,turn),run(0,-turn))
 // A CPU gray car catches the player just the same.
 const {r,p,c}=rival(gray,{phase:0})
 c.s=p.s+30
 activateUltimate(r,c)
 const [q]=r.puddles
 while(!q.holder&&r.time<65)step(r,0,1/120)
 assert.ok(q.holder===p&&p.slick===q.end)
 drive(r,.3,1)
 assert.ok(p.lock<-.9)
 drive(r,5,1)
 assert.ok(p.lock>.9)
})

test('driving on a second puddle starts another five seconds',()=>{
 const {r,p,c}=spill(),[q]=r.puddles
 p.leaks=0
 place(c,q.s,q.x)
 drive(r,2)
 assert.equal(q.holder,c)
 const first=c.slick
 Object.assign(p,{s:c.s+20,x:c.x,ultimateEnd:0,ultimateAt:0})
 activateUltimate(r)
 const other=r.puddles.at(-1)
 p.leaks=0
 place(c,other.s,other.x)
 // Let it spread before the car lands on it.
 step(r,0,1/120)
 assert.ok(other.holder===c&&c.slick===other.end&&c.slick>first+1.9&&q.end===first)
})

test('oil catches a car exactly where the two outlines on the road meet',()=>{
 // Work out both from scratch on a fine grid. The oil is what the renderers draw.
 const wet=(q,at,size,X,Z)=>{
  const dx=X-at.x,dz=Z-at.z,u=Math.cos(at.turn),v=Math.sin(at.turn),x=(dx*u-dz*v)/size,z=(dx*v+dz*u)/size,a=Math.atan2(x,z)
  return Math.hypot(x,z)<q.radius*q.wave.reduce((sum,w,i)=>sum+w*Math.cos((i+2)*a-q.phase[i]),1)||q.drops.some(([i,j,s])=>Math.hypot(x-i,z-j)<s)
 }
 const results=[0,0]
 for(let i=0;i<280;i++){
  const {r,c}=spill(i%garage.length),[q]=r.puddles
  Object.assign(q,{s:Math.random()*lapLength})
  r.time+=Math.random()*.4
  const s=q.s+(Math.random()-.5)*10
  Object.assign(c,{s:s+lapLength*(i%3),x:q.x+(Math.random()-.5)*8,heading:road(s).angle+(Math.random()-.5)*2})
  const hit=onOil(r,c,q),at=lie(q),size=spread(r,q),t=road(c.s),u=Math.cos(c.heading),v=Math.sin(c.heading)
  // Anything within two centimetres of the edge may go either way.
  let found=false
  for(let a=-1.3;a<1.3&&!found;a+=.02)for(let b=-1.9;b<1.7&&!found;b+=.02){
   if(c.hitbox.tread.every(([X,Z,n,m])=>(a-X)*n+(b-Z)*m<=(hit?.02:-.02)))
    found=wet(q,at,size,t.x+c.x*t.cos+a*u+b*v,t.z-c.x*t.sin-a*v+b*u)
  }
  assert.equal(found,hit,`${garage[c.model].name} at ${c.x-q.x}, ${gap(c,q)}`)
  results[+hit]++
 }
 assert.ok(Math.min(...results)>50)
})

test('the patch a car stands on is the ground between its own tyres',()=>{
 for(const car of garage){
  const xs=car.hitbox.tread.map(p=>p[0]),zs=car.hitbox.tread.map(p=>p[1]),tyres=car.wheels.filter(w=>!w.still)
  assert.ok(Math.max(...xs)<=car.hitbox.wide+1e-9&&Math.max(...xs)>Math.max(...tyres.map(w=>w.x)))
  // A little past the hubs, where the tyres touch the road, but short of the bumpers.
  const hubs=tyres.map(w=>w.z),ends=[Math.min(...zs)-Math.min(...hubs),Math.max(...zs)-Math.max(...hubs)]
  assert.ok(ends[0]<-.05&&ends[0]>-.2&&ends[1]>.05&&ends[1]<.2,car.name)
  for(const p of car.hitbox.tread)for(const q of car.hitbox.tread)assert.ok((q[0]-p[0])*p[2]+(q[1]-p[1])*p[3]<1e-9)
 }
})

test('oil spares the gray car and ghosts, and burns away with a wreck',()=>{
 const own=spill(),[q]=own.r.puddles
 place(own.p,q.s,q.x)
 step(own.r,0,1/120)
 assert.ok(!q.holder&&!own.p.slick)
 const spook=spill(cloud),[puddle]=spook.r.puddles
 drive(spook.r,.5)
 place(spook.c,puddle.s,puddle.x)
 spook.c.ghost=true
 step(spook.r,0,1/120)
 assert.ok(!puddle.holder)
 spook.c.ghost=false
 step(spook.r,0,1/120)
 assert.equal(puddle.holder,spook.c)
 // A burning car hits the one with the oil.
 const blaze=solo(0).player
 seat(blaze,coupe)
 Object.assign(blaze,{phase:1,command:0,think:1e9,ultimateEnd:90,s:spook.c.s-nose(coupe)-tail(cloud)-.005,x:spook.c.x})
 spook.r.cars.push(blaze);spook.r.rivals.push(blaze)
 step(spook.r,0,1/120)
 assert.ok(spook.c.respawnAt&&!spook.c.slick&&!spook.r.puddles.includes(puddle))
})

test('a wrecked gray car makes up for the leak it missed when it respawns',()=>{
 const {r,p}=spill()
 drive(r,4)
 Object.assign(p,{respawnAt:66,v:0})
 drive(r,2-1/120)
 assert.ok(p.respawnAt&&p.leaks===2)
 drive(r,1/60)
 assert.ok(!p.respawnAt&&p.leaks===1&&Math.abs(r.puddles.at(-1).born-66)<.02)
 drive(r,4.1)
 assert.equal(p.leaks,0)
})

test('the autopilot goes round oil, and is not fooled by any that it already has',t=>{
 // Give the puddles the same shapes every time.
 let seed=5
 t.mock.method(Math,'random',()=>(seed=seed*16807%2147483647)/2147483647)
 for(let run=0;run<12;run++){
  // One puddle lies in its way. The gray car is about to leak another, which leaves
  // so little time that only a straight has the room.
  for(const soon of [false,true]){
   const start=run%2&&!soon?1300:60,r=solo(start,run%3*2-2,60),p=r.player,c=solo(start+(soon?45:125),p.x,60).player
   seat(p,raider);seat(c,gray)
   Object.assign(c,{phase:run,ultimateAt:0})
   r.cars.push(c);r.rivals.push(c)
   r.time=60
   activateUltimate(r);activateUltimate(r,c)
   if(soon){r.puddles=[];Object.assign(c,{leaks:1,ultimateEnd:67})}
   else c.leaks=0
   let passed=false
   while(r.time<65){
    step(r,0,1/120)
    passed||=r.puddles.length>0&&gap(p,r.puddles[0])>4
    assert.ok(!p.slick&&!p.blocked,`run ${run} at ${r.time-60}`)
   }
   assert.ok(passed)
  }
 }
 const r=solo(300,0,55),p=r.player
 seat(p,raider)
 r.time=60;p.slick=65
 activateUltimate(r)
 for(let i=0;i<600;i++){step(r,1,1/120);assert.ok(!p.blocked&&Math.abs(p.x)<6.6)}
})

test('a ghost is solid again when it crosses the finish',()=>{
 const r=solo(finish-10,0,45)
 seat(r.player,cloud)
 r.time=200
 r.splits=[2,72,139]
 activateUltimate(r)
 drive(r,.5)
 assert.ok(r.done&&!r.player.ghost)
})

test('one optional teleport keeps the full 15-second bonus, then charging takes 60 seconds',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,halo)
 r.time=60
 assert.equal(activateUltimate(r),'boost')
 cruise(r,5,false)
 assert.equal(p.v,topSpeed*1.1)
 const before=p.s
 assert.equal(activateUltimate(r),'teleport')
 assert.ok(!activateUltimate(r))
 assert.equal(p.s,before+30)
 cruise(r,10-1/120,false)
 assert.equal(p.v,topSpeed*1.1)
 cruise(r,1/120,false)
 assert.ok(Math.abs(p.v-topSpeed)<1e-9)
 assert.ok(Math.abs(cooldownLeft(r)-60)<1e-9)
 cruise(r,60-1/120,false)
 assert.ok(!activateUltimate(r))
 cruise(r,1/120,false)
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
})

test('the speed bonus stacks with ordinary boost and an unused teleport expires',()=>{
 const r=solo(0,0,topSpeed),p=r.player
 seat(p,halo)
 r.time=64
 assert.equal(activateUltimate(r),'boost')
 cruise(r,12,false)
 assert.equal(p.fuel,1)
 assert.equal(p.v,topSpeed*1.1)
 cruise(r,2,true)
 assert.equal(p.v,boosted*1.1)
 assert.ok(p.boost&&p.fuel<1&&r.player.canTeleport)
 cruise(r,1,true)
 assert.ok(Math.abs(p.v-boosted)<1e-9)
 assert.ok(!r.player.canTeleport&&!activateUltimate(r))
})

test('teleport carries the same lane and momentum around a bend in zero time',()=>{
 const r=solo(700,3,50),p=r.player
 seat(p,halo)
 r.time=61
 p.heading+=.14;p.course+=.07;p.boost=true;p.fuel=.52
 assert.equal(activateUltimate(r),'boost')
 const before={...p}
 assert.equal(activateUltimate(r),'teleport')
 assert.equal(r.time,61)
 assert.equal(p.s,before.s+30)
 for(const key of ['x','v','travel','boost','fuel'])assert.equal(p[key],before[key])
 for(const key of ['heading','course','view']){
  assert.ok(Math.abs(p[key]-road(p.s).angle-(before[key]-road(before.s).angle))<1e-9)
 }
})

test('teleport passes traffic but lands clear of cars across the lap seam',()=>{
 const r=newRace(),p=r.player
 seat(p,halo)
 r.time=70
 p.s=lapLength-20
 r.splits=[2]
 const [passed,blocking,otherLane]=r.rivals
 Object.assign(passed,{s:p.s+8,x:p.x})
 Object.assign(blocking,{s:10,x:p.x})
 Object.assign(otherLane,{s:5,x:p.x+4})
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
 assert.equal(p.s,lapLength+5)
 assert.equal(passed.s,lapLength-12)
 assert.equal(blocking.s,10)
 assert.equal(r.place,1)
 assert.deepEqual(r.splits,[2,70])
})

test('a teleport across the finish counts immediately and only once',()=>{
 const r=solo(finish-10,0,45)
 seat(r.player,halo)
 r.time=200
 r.splits=[2,72,139]
 assert.equal(activateUltimate(r),'boost')
 assert.equal(activateUltimate(r),'teleport')
 assert.ok(r.done&&r.won)
 assert.equal(r.player.finishTime,200)
 assert.equal(r.clock,198)
 assert.deepEqual(r.splits,[2,72,139,200])
 assert.ok(!activateUltimate(r))
})

test('a glancing hit slides along the rail and a square one stops the car',()=>{
 function hit(angle){
  const r=solo(0,5,50),p=r.player
  p.heading=p.course=angle
  drive(r,1)
  assert.equal(p.blocked,1)
  assert.equal(p.heading,angle,'the rail never steers')
  return p.v
 }
 const [scrape,glance,square]=[.1,.2,1.3].map(hit)
 assert.ok(scrape>42&&glance>33&&glance<scrape)
 assert.ok(square<2)
})

test('a car pinned nose first drives away when the player turns out',()=>{
 // A braked slide at low speed can leave the nose past square to the rail.
 for(const side of [-1,1])for(const angle of [.5,1.2,2.1]){
  const r=solo(20,side*7,0),p=r.player
  p.heading=p.course=side*angle
  drive(r,1,side)
  assert.ok(p.v<.5)
  assert.ok(Math.abs(p.heading)<angle+.02,'the rail holds the nose')
  while(r.time<4.2&&Math.abs(p.heading)>.1)drive(r,1/120,-side)
  drive(r,1)
  assert.equal(p.blocked,0)
  assert.ok(p.v>10&&p.s>20)
 }
})

test('no mix of steering, braking and boost breaks the car or turns it round',t=>{
 let seed=11
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 // The rivals draw at random too. Seed them, so that a failure comes back.
 t.mock.method(Math,'random',random)
 for(let run=0;run<12;run++){
  const r=newRace()
  // From 60 seconds on, every ultimate in the draw joins in.
  r.cars.forEach((c,i)=>seat(c,run+i))
  drive(r,3)
  while(r.time<90&&!r.done){
   if(random()<.3)activateUltimate(r)
   drive(r,.03+random()*.7,Math.floor(random()*3)-1,120,random()<.3,random()<.4)
   for(const c of r.cars){
    assert.ok(Object.values(c).every(v=>typeof v!=='number'||Number.isFinite(v)))
    assert.ok(c.v>=0&&c.v<=boosted*1.1&&Math.abs(c.x)<=wall-.9&&Math.abs(c.roll)<.25)
    assert.ok(c.fuel>=0&&c.fuel<=1)
    assert.ok(Math.cos(c.heading-road(c.s).angle)>-.1)
   }
  }
 }
})

test('a long slide from rail to rail leaves the car side on at most',()=>{
 for(let s=0;s<lapLength;s+=60)for(const side of [-1,1])for(const v of [20,28,40,60])for(const seconds of [.9,1.6,3]){
  const r=solo(s,-side*5.8,v),p=r.player,start=p.s
  for(let i=0;i<4*120;i++){
   step(r,side,1/120,i<seconds*120)
   assert.ok(Math.cos(p.heading-road(p.s).angle)>-.1)
   assert.ok(p.s>start-.5,'it never drives backwards')
  }
  // Steering the other way brings the nose back round to the road.
  drive(r,2,-side)
  assert.ok(p.v>8&&Math.cos(p.heading-road(p.s).angle)>0)
 }
})

test('a bend cannot turn or brake the player, even near the edge',()=>{
 const r=solo(570,0,50),p=r.player
 const heading=p.heading
 for(let i=0;i<270;i++){
  const speed=p.v
  step(r,0,1/120)
  assert.ok(p.v>=speed)
  assert.equal(p.steer,0)
  assert.equal(p.heading,heading)
  assert.equal(p.course,heading)
 }
 assert.ok(p.x< -3)
 drive(r,6)
 assert.equal(p.blocked,-1)
 assert.equal(p.heading,heading)
 assert.ok(p.v<.5)
})

test('hands off from the grid cannot carry the player around the first bend',()=>{
 const r=newRace()
 r.rivals.forEach((c,i)=>c.phase=i*2)
 const p=drive(r,16)
 assert.ok(p.s>172&&p.s<340)
 assert.equal(p.blocked,-1)
 const stopped=p.s
 drive(r,20)
 assert.ok(p.s-stopped<3&&p.s<340)
 assert.ok(r.rivals.every(c=>c.s>340))
})

test('the same steering input gives the same lock anywhere on track',()=>{
 for(const turn of [-1,0,1]){
  const samples=[solo(0,0,60),solo(0,6.25,60),solo(720,4,60),solo(440,-4,60)]
  const angles=samples.map(r=>drive(r,.15,turn).steer)
  for(const angle of angles)assert.equal(angle,angles[0])
 }
})

test('equal-mass bumper contact transfers speed across the lap seam',()=>{
 const r=solo(-2,0,40)
 const other=solo(lapLength+2.3,0,20).player
 other.phase=0
 r.cars.push(other)
 step(r,0,1/120)
 assert.ok(r.player.v<30&&other.v>30)
 assert.ok(Math.abs(r.player.v+other.v-60)<.2)
})

test('a sideswipe transfers lateral momentum without steering the wheels',()=>{
 const r=solo(0,-1.1,40)
 const left=r.player,right=solo(0,1.1,40).player
 left.heading=left.course=.1
 right.heading=right.course=-.1
 right.command=0
 right.think=3
 r.cars.push(right)
 step(r,0,1/120)
 assert.ok(left.course<0&&right.course>0)
 assert.ok(Math.abs(left.v-right.v)<1e-6)
 drive(r,2)
 assert.equal(left.heading,.1)
 assert.equal(right.heading,-.1)
 for(const car of r.cars){
  assert.equal(car.steer,0)
  assert.ok(Math.abs(car.course)<.01)
  assert.equal(car.blocked,0)
 }
})

test('four-car races with every ultimate record three laps and finish with steering alone',()=>{
 const seen=new Set()
 let wrecks=0,caught=0
 // One line-up in which the burning coupe catches somebody, then every car in turn.
 const lineups=[[raider,gray,box,coupe],...garage.map((_,k)=>[k,k+1,k+2,k+3])]
 for(const [run,lineup] of lineups.entries()){
  const r=newRace()
  r.cars.forEach((c,i)=>seat(c,lineup[i]))
  r.rivals.forEach((c,i)=>c.phase=(i*2+.7*run)%(2*Math.PI))
  for(let i=0;i<300*120&&!r.done;i++){
   const p=r.player,out=r.cars.map(c=>c.respawnAt)
   const drift=p.x+.5*p.v*Math.sin(p.course-road(p.s).angle)
   step(r,Math.abs(drift)>1?-Math.sign(drift):0,1/120)
   r.cars.forEach((c,j)=>{
    assert.ok(c.v>=0&&c.v<=topSpeed*(onAutopilot(c)?1.15:1.1)+1e-9&&Math.abs(c.x)<wall-.9)
    // Oil sends a CPU car the wrong way, into the rail. It gets back out by itself.
    if(c.slick>r.time)caught++
    if(!c.slick||r.time>c.slick+4)assert.ok(Math.abs(c.heading-road(c.s).angle)<.6)
    else assert.ok(Math.abs(c.heading-road(c.s).angle)<1.6)
    if(c.ultimateEnd){assert.ok(c!==p&&c.ultimate&&r.time>60-1e-6);seen.add(c.model)}
    if(c.respawnAt&&!out[j])wrecks++
    // Cars still racing never end up inside each other, however an ultimate ends.
    const solid=c=>!c.ghost&&!c.respawnAt&&c.finishTime===null
    if(solid(c))for(const q of r.cars.slice(j+1))if(solid(q))assert.ok(shared(c,q)<1e-3)
   })
  }
  assert.ok(r.done)
  assert.equal(r.splits.length,laps+1)
  assert.ok(r.splits.every((t,i)=>!i||t>r.splits[i-1]))
  assert.equal(r.clock,r.player.finishTime-r.splits[0])
  assert.ok(r.cars.every(c=>!c.ghost))
 }
 assert.deepEqual(seen,new Set([coupe,halo,cloud,raider,gray,truck,turtle,box,hotrod]))
 assert.ok(wrecks>0&&caught>0)
})
