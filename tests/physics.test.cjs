// Run with node --test. Keep the game playable from a single HTML file.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html,garage,fleet,signal,game,named}=require('./race.cjs')
const coupe=named('red coupe'),halo=named('black hoop-wing car'),truck=named('flower monster truck'),turtle=named('turtle car'),raider=named('armoured muscle car'),cloud=named('cloud car'),gray=named('graphite sports car'),box=named('cardboard box car'),hotrod=named('blue hot rod'),clock=named('flying clock car'),tusker=named('tusked six-wheeler'),gobbler=named('Gobbler')
const {road,gap,step,seat,brief,activateUltimate,tapAgain,onFire,shielded,shieldRadius,shieldHeight,circleOwner,inBloom,inDrain,ringRadius,onAutopilot,onOil,aim,pierced,landing,pull,plunge,vanishing,reward,steered,lie,spread,wetness,cooldownLeft,blinkTime,spinning,topSpeed,boosted,burn,refill,swell,settle,laps,lapLength,finish,teleportDistance,sidestep,clearOf}=game
// Every driver has a car by the time the countdown starts. The seed keeps the rivals'
// decisions the same on every run. tests/intelligence.test.cjs is about those.
function newRace(seed=1){
 const r=game.newRace({seed})
 for(const c of r.cars)seat(c,coupe)
 return r
}
// Take the driver out of a car. It only does what the test tells it to, by default to
// go straight on. INPUT takes turn, brake and boost.
function script(c,input={}){
 c.mind=null;c.input=input
 return c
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

test('five racers line up in staggered boxes behind the line, with the player at the back',()=>{
 for(const circuit of ['city','kumo']){
  const r=game.newRace({circuit}),[p,...rivals]=r.cars
  assert.ok(r.cars.length===5&&p===r.player&&r.place===5)
  assert.deepEqual(rivals,r.rivals)
  // Everybody is in the other lane from the car ahead, and has the same room behind it.
  r.cars.slice(1).forEach((c,i)=>{const q=r.cars[i];assert.ok(c.x===-q.x&&c.s-q.s>=5.5&&c.s-q.s<=6)})
  // Each stands on the front line of a box that is painted on the road.
  const lane=Function('s','return '+/const P=\(x,z=0\)=>paint\(s,x,z\),x=(.*)/.exec(html)[1])
  for(const c of r.cars){const s=6*Math.round(c.s/6);assert.ok(Math.abs(c.s-s)<=.5&&c.x===lane(s),`${c.s} ${c.x}`)}
  // Whatever the draw brings, nobody touches anybody or stands over the line.
  garage.forEach((_,i)=>{
   r.cars.forEach((c,j)=>seat(c,i+j))
   r.cars.forEach((c,j)=>{assert.ok(c.s+nose(c.model)<0);for(const q of r.cars.slice(j+1))assert.equal(shared(c,q),0)})
  })
 }
 game.newRace()
})

test('the grid waits for GO and all five cars accelerate from rest',()=>{
 const r=newRace()
 drive(r,2.9)
 assert.ok(r.cars.every(c=>c.v===0))
 drive(r,.2)
 assert.ok(r.cars.every(c=>c.v>0&&c.v<2))
 drive(r,1)
 // A rival may use its boost by now, which is worth most from rest.
 assert.ok(r.cars.every(c=>c.v>13&&c.v<(c===r.player?17:21)))
})

test('a part that stays still beside a turning wheel shares its hub',()=>{
 const {wheels}=garage[named('graphite sports car')]
 const [brakes,turning]=[wheels.filter(w=>w.still),wheels.filter(w=>!w.still)]
 assert.ok(brakes.length===4&&turning.length===4)
 for(const b of brakes)assert.ok(turning.some(w=>w.x===b.x&&w.y===b.y&&w.z===b.z&&w.front===b.front))
 // Both renderers hold it still.
 assert.match(html,/w\.still\?0:car\.travel/);assert.match(html,/wheel\.still\?0:c\.travel/)
})

test('the police wagon and the shopping cart are in the game, but no racer can get them',()=>{
 assert.deepEqual(fleet.map(car=>car.name),['police wagon','shopping cart'])
 // The draw, the rivals and the cards on Home pick by the garage alone.
 assert.ok(fleet.every(car=>!garage.includes(car)&&named(car.name)<0))
 for(let i=0;i<5*garage.length;i++){
  const car={};game.seat(car,i)
  assert.ok(garage[car.model]&&fleet.every(other=>car.hitbox!==other.hitbox))
 }
 // Both car painters know them, after everything that a race can already hold.
 assert.match(html,/models=\[\.\.\.garage,sword,missile,\.\.\.fleet,sign,signal,cone,horn,wheel\]/)
 for(const car of fleet){
  assert.ok(!html.includes(`data-car="${car.name}"`))
  // They fit them too: 40 paints, and corners that a 16 bit index can reach.
  assert.ok(car.paints.length<=40)
  for(const {data,indices} of [car.shell,car.nose,car.tail,car.hood,car.belly,...car.wheels.flatMap(w=>w.line?[w.mesh,w.low,w.line]:[w.mesh,w.low])]){
   assert.ok(data.length/7<65536&&data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
   for(let i=6;i<data.length;i+=7)assert.ok(data[i]>=0&&data[i]<car.paints.length)
  }
 }
})

test('the shopping cart rolls on four casters whose forks do not turn',()=>{
 const cart=fleet.find(c=>c.name==='shopping cart'),rolling=cart.wheels.filter(w=>!w.still),forks=cart.wheels.filter(w=>w.still)
 assert.ok(rolling.length===4&&forks.length===4)
 for(const w of rolling){
  assert.ok(forks.some(f=>f.x===w.x&&f.y===w.y&&f.z===w.z&&f.front===w.front))
  // It stands on the road, and spins at the speed that it rolls.
  let low=Infinity;for(let i=1;i<w.mesh.data.length;i+=7)low=Math.min(low,w.mesh.data[i])
  assert.ok(Math.abs(low)<.01)
 }
 // It is a frame of wire: a painter that leaves out hidden parts has to draw all of it.
 assert.ok(cart.open&&[cart.nose,cart.tail,cart.hood].every(part=>!part.indices.length))
})

test('the traffic light fits both car painters, stands on its foot and shows red over yellow over green',()=>{
 const {shell:{data,indices},paints,height,half,extent}=signal,ends=[0,1,2].map(()=>[Infinity,-Infinity])
 assert.ok(paints.length<=38&&data.length/7<65536&&data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
 // How high the bright reds, yellows and greens of the lenses lie.
 const heights={red:[],yellow:[],green:[]}
 for(let i=0;i<data.length;i+=7){
  assert.ok(data[i+6]>=0&&data[i+6]<paints.length)
  assert.ok(Math.abs(Math.hypot(data[i+3],data[i+4],data[i+5])-1)<1e-3)
  ends.forEach((e,k)=>{e[0]=Math.min(e[0],data[i+k]);e[1]=Math.max(e[1],data[i+k])})
  const [r,g,b]=paints[Math.floor(data[i+6])]
  if(r>240?g<b+60||g>180:g>200)heights[r<200?'green':g<b+60?'red':'yellow'].push(data[i+1])
 }
 assert.ok(Math.abs(ends[1][0])<1e-6&&Math.abs(ends[1][1]-height)<1e-6)
 assert.ok(Math.abs(ends[0][0]+ends[0][1])<1e-6&&Math.abs(ends[0][1]-half[0])<1e-6)
 // The software painter crops to EXTENT, which has to leave room for the ink too.
 extent.forEach(([a,b],k)=>assert.ok(a<ends[k][0]-signal.ink[0]&&b>ends[k][1]+signal.ink[0]))
 const {red,yellow,green}=heights
 assert.ok(Math.min(...red)>Math.max(...yellow)&&Math.min(...yellow)>Math.max(...green)&&green.length)
})

test('the stop sign is as tall as in its large drawing, and no car',()=>{
 const {sign}=garage,{data,indices}=sign.shell
 // Both car painters know it, and it fits them: 40 paints, and corners that a 16 bit index can reach.
 assert.match(html,/sign=createStopSign\(\),signal=createSignal\(\),cone=createCone\(\),horn=createHorn\(\),wheel=createWheel\(\),models=\[\.\.\.garage,sword,missile,\.\.\.fleet,sign,signal,cone,horn,wheel\]/)
 assert.ok(sign.paints.length<=40&&data.length/7<65536&&data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
 const low=[9,9,9],high=[-9,-9,-9]
 let plate=9
 for(let i=0;i<data.length;i+=7){
  assert.ok(data[i+6]>=0&&data[i+6]<sign.paints.length)
  for(let k=0;k<3;k++){low[k]=Math.min(low[k],data[i+k]);high[k]=Math.max(high[k],data[i+k])}
  // Only the plate reaches this far from the post at this height.
  if(Math.abs(data[i])>.2&&data[i+1]>.5)plate=Math.min(plate,data[i+1])
 }
 // It stands on the road and in the middle of it all, and its size is the one it tells.
 assert.ok(low[1]>=0&&low[1]<.01)
 assert.ok(Math.abs(low[0]+high[0])<.01&&Math.abs(high[0]-sign.half[0])<.01&&Math.abs(high[1]-sign.height)<.01)
 // The small drawings have a shorter post. The large one is 2.2 plates tall.
 const ratio=high[1]/(high[1]-plate)
 assert.ok(ratio>2.1&&ratio<2.3,`${ratio}`)
 // It is no car, so nobody can draw it.
 assert.ok(![...garage,...fleet].includes(sign)&&named(sign.name)<0)
})

test('the traffic cone is in the game as a model, but no racer can get it',()=>{
 const {cone}=garage,{data,indices}=cone.shell,[x,z]=cone.half
 assert.ok(!garage.includes(cone)&&!fleet.includes(cone)&&named(cone.name)<0)
 // It fits both car painters: 38 paints, and corners that a 16 bit index can reach.
 assert.ok(cone.paints.length<=38&&data.length/7<65536&&indices.length%3===0)
 assert.ok(data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
 let foot=Infinity,top=0
 for(let i=0;i<data.length;i+=7){
  assert.ok(data[i+6]>=0&&data[i+6]<cone.paints.length)
  // Its size covers all of it, with the shadow.
  assert.ok(Math.abs(data[i])<=x&&Math.abs(data[i+2])<=z)
  foot=Math.min(foot,data[i+1]);top=Math.max(top,data[i+1])
 }
 // Its shadow lies just over the road, which would cover it, and it is as tall as it says.
 assert.ok(foot>.01&&foot<.03&&Math.abs(top-cone.height)<.02,`${foot} ${top} ${cone.height}`)
})

test('the bulb horn fits both painters and stays out of the car draw',()=>{
 const {horn}=garage,{data,indices}=horn.shell,low=[9,9,9],high=[-9,-9,-9]
 assert.ok(!garage.includes(horn)&&!fleet.includes(horn)&&named(horn.name)<0)
 // It fits both car painters: 40 paints, and corners that a 16 bit index can reach.
 assert.ok(horn.paints.length<=40&&!horn.wheels.length&&data.length/7<65536)
 assert.ok(data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
 for(let i=0;i<data.length;i+=7){
  assert.ok(data[i+6]>=0&&data[i+6]<horn.paints.length)
  for(let k=0;k<3;k++){low[k]=Math.min(low[k],data[i+k]);high[k]=Math.max(high[k],data[i+k])}
 }
 // It is round, its axis is its middle, and it is as long and as wide as it says.
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.01,`${a} is not ${b}`)
 for(const k of [0,1]){near(low[k],-high[k]);near(high[k],horn.half[0])}
 near(low[2],-high[2]);near(high[2],horn.half[1]);near(high[1],horn.height)
})

test('the car wheel is in the game as a model that can roll, but no race has one',()=>{
 const {wheel}=garage,{shell,wheels:[star]}=wheel
 assert.ok(!garage.includes(wheel)&&!fleet.includes(wheel)&&named(wheel.name)<0)
 // It fits both car painters: 40 paints, and corners that a 16 bit index can reach.
 assert.ok(wheel.paints.length<=40&&wheel.wheels.length===1&&star.low===star.mesh)
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.003,`${a} is not ${b}`),tall=wheel.height/2
 // How far a part reaches: to both sides, and from the axle. Shadow aside, which lies on the road.
 const reach=({data,indices})=>{
  const left=[9],right=[-9];let round=0,blot=0
  assert.ok(data.length/7<65536&&data.every(Number.isFinite)&&indices.every(i=>i<data.length/7))
  for(let i=0;i<data.length;i+=7){
   const [x,y,z]=data.slice(i,i+3)
   assert.ok(data[i+6]>=0&&data[i+6]<wheel.paints.length)
   if(Math.abs(y-.02)<1e-6&&data[i+4]>.99){blot=Math.max(blot,Math.hypot(x,z));continue}
   left[0]=Math.min(left[0],x);right[0]=Math.max(right[0],x);round=Math.max(round,Math.hypot(y-tall,z))
  }
  return {left:left[0],right:right[0],round,blot}
 }
 // The tread is the outside of it. It turns about the axle and stands on the road. The sides of
 // the tyre, its shadow and the brake stay as they are.
 const still=reach(shell),turning=reach(star.mesh)
 assert.deepEqual([star.x,star.z,star.still],[0,0,undefined]);near(star.y,tall)
 near(turning.round,tall);near(wheel.half[1],tall);assert.ok(still.round<turning.round&&!turning.blot)
 near(still.blot,wheel.half[0]);near(still.left,-still.right);assert.ok(still.right<wheel.half[0])
})

test('every hitbox follows the outline of its own car',()=>{
 assert.ok(garage.length>=11)
 for(const car of [...garage,...fleet]){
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
  // Everyone chases the nearest car and leans on it, with some wild inputs.
  const lean=a=>{
   const c=r.cars.filter(c=>c!==a).reduce((b,c)=>Math.abs(gap(c,a))<Math.abs(gap(b,a))?c:b)
   const drift=a.x+.5*a.v*Math.sin(a.course-road(a.s).angle)-c.x
   return {turn:random()<.2?Math.floor(random()*3)-1:-Math.sign(drift),brake:gap(c,a)<-5,boost:gap(c,a)>0}
  }
  r.rivals.forEach(c=>script(c))
  drive(r,3)
  while(r.time<25){
   const {turn,brake,boost}=lean(p)
   for(const c of r.rivals)c.input=lean(c)
   for(let i=0;i<12;i++){
    step(r,turn,1/120,brake,boost)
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

test('boost and every ultimate light the exhausts, and both together burn longer',()=>{
 for(let i=0;i<garage.length;i++){
  const {name}=garage[i],r=solo(0,0,topSpeed),p=r.player
  seat(p,i);r.time=60
  cruise(r,.5,false);assert.ok(p.flame<.01,name)
  assert.ok(activateUltimate(r),name)
  cruise(r,.4,false)
  // The autopilot is quick to boost as well.
  assert.ok(Math.abs(p.flame-(p.boost?1.35:1))<.01,`${name} ${p.flame}`)
  cruise(r,.4,true);assert.ok(p.boost&&p.flame>1.3,name)
  // The fire goes out with the ultimate, or passes to the boost that is still on.
  p.ultimateEnd=r.time+.01
  cruise(r,.4,true);assert.ok(!p.ultimateEnd&&p.boost&&Math.abs(p.flame-1)<.01,name)
  cruise(r,.4,false);assert.ok(p.flame<.01,name)
 }
})

test('every car has either exhausts or a light of its own colour under it',()=>{
 for(const car of garage){
  assert.notEqual(!!car.pipes,!!car.glow,car.name)
  if(car.glow)assert.match(car.glow,/^#[0-9a-f]{6}$/,car.name)
 }
 const lights=garage.filter(c=>c.glow).map(c=>c.glow)
 assert.equal(lights.length,4);assert.equal(new Set(lights).size,4)
})

test('no two cars share the colour of their speed lines',()=>{
 for(const car of garage){
  assert.equal(car.streaks?.length,2,car.name)
  // The renderer adds its own two digits of opacity.
  assert.ok(car.streaks.every(c=>/^#[0-9a-f]{6}$/.test(c)),car.name)
 }
 assert.equal(new Set(garage.map(c=>c.streaks[0])).size,garage.length)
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
  Object.assign(script(c),{s:20+25*i,x:0,v:speed})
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
  assert.equal(ghost.respawnAt,x<=3?r.time+1:0)
  if(ghost.respawnAt){
   drive(r,1)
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

test('a shielded turtle takes oil along, but it comes off at once and leaves the steering alone',()=>{
 for(const blinking of [false,true]){
  const {r,c}=spill(turtle),[q]=r.puddles
  c.ultimateAt=60
  activateUltimate(r,c)
  if(blinking)c.ultimateEnd=r.time+.5
  place(c,q.s,q.x)
  step(r,0,1/120)
  assert.ok(shielded(r,c)&&q.holder===c&&q.end===r.time&&!(c.slick>r.time))
  assert.equal(steered(c,1,r.time),1)
  // It dries up under the turtle, so the next car finds nothing.
  place(c,q.s-10,q.x)
  const next=Object.assign(solo(q.s,q.x).player,{ultimateAt:Infinity})
  seat(next,halo)
  r.cars.push(next);r.rivals.push(next)
  drive(r,.7)
  assert.ok(!r.puddles.includes(q)&&!(next.slick>r.time)&&!(c.slick>r.time))
 }
 // Oil that it had picked up before comes off as the shield goes up.
 const {r,c}=spill(turtle),[q]=r.puddles
 place(c,q.s,q.x)
 step(r,0,1/120)
 assert.ok(q.holder===c&&steered(c,1,r.time)===-1)
 c.ultimateAt=60
 activateUltimate(r,c)
 assert.ok(steered(c,1,r.time)===1&&q.end===r.time)
})

test('a puddle takes hold of the player as soon as the shield is gone, and not a step before',()=>{
 for(const late of [false,true]){
  const {r,p,c}=rival(gray,{s:35})
  seat(p,turtle)
  activateUltimate(r)
  r.time=74
  activateUltimate(r,c)
  const [q]=r.puddles
  r.time=75-(late?.5:1.5)/120
  place(p,q.s,q.x)
  step(r,0,1/120)
  assert.ok(q.holder===p&&shielded(r)===!late)
  assert.equal(p.slick>r.time,late)
 }
})

// How far a car stays from the centre of the shield.
function room(shell,c){
 const t=road(shell.s),x=t.x+shell.x*t.cos,z=t.z-shell.x*t.sin
 return Math.min(...corners(c).flatMap(P=>P.map(([a,b],i)=>{
  const [u,v]=P[(i+1)%P.length],dx=u-a,dz=v-b,f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(a+f*dx-x,b+f*dz-z)
 })))
}
// The turtle with its shield fully up at 300 metres, and a rival with nothing on its mind.
function dome(model,player=true){
 const r=traffic(),q=r.rivals[0],[shell,c]=player?[r.player,q]:[q,r.player]
 r.cars.length=2;r.rivals.length=1
 seat(shell,turtle);seat(c,model)
 shell.ultimateAt=60;c.ultimateAt=1e9
 place(shell,280,0,40);place(c,900,0,40)
 activateUltimate(r,shell)
 drive(r,.5)
 assert.equal(shell.shell,1)
 place(shell,300,0,40)
 return {r,shell,c}
}

test('rivals run into the green shield from every side, not into the turtle inside it',()=>{
 for(const player of [true,false])for(const model of [coupe,truck,box]){
  // Behind, in front and on both sides: just clear of it, and just inside it.
  for(const [along,across] of [[-1,0],[1,0],[0,-1],[0,1]])for(const near of [false,true]){
   const {r,shell,c}=dome(model,player),d=shieldRadius+(near?-.05:.05)
   place(c,300+along*(d+(along<0?nose(model):tail(model))),across*(d+wide(model)),40)
   // Its widest point need not be level with the middle of the shield.
   for(let i=0;across&&i<9;i++)c.x-=across*(room(shell,c)-d)
   step(r,0,1e-7)
   assert.equal(Object.keys(r.contacts).length>0,near)
   assert.equal(shell.shieldHitAt===r.time,near)
   assert.ok(room(shell,c)>shieldRadius-.01&&!c.respawnAt&&!shell.respawnAt)
  }
  // It bounces off the back at full speed and never gets inside.
  const {r,shell,c}=dome(model,player)
  place(c,290,.4,64)
  let least=9
  for(let i=0;i<180;i++){step(r,0,1/120);least=Math.min(least,room(shell,c))}
  assert.ok(least>shieldRadius-.03&&least<shieldRadius+.1,least)
  assert.ok(!c.respawnAt&&!shell.respawnAt&&shared(shell,c)===0)
 }
 // Without the shield they get right up to the turtle itself.
 const r=traffic(),p=r.player,c=r.rivals[0]
 seat(p,turtle)
 place(p,300,0,40);place(c,300,wide(turtle)+wide(c.model)+.02,40)
 step(r,0,1e-7)
 assert.ok(!Object.keys(r.contacts).length&&room(p,c)<shieldRadius-1)
})

test('the shield eases cars that are already alongside out of the way as it goes up',()=>{
 for(const player of [true,false])for(const side of [-1,1]){
  const r=traffic(),q=r.rivals[0],[shell,c]=player?[r.player,q]:[q,r.player]
  r.cars.length=2;r.rivals.length=1
  seat(shell,turtle);seat(c,coupe)
  shell.ultimateAt=60;c.ultimateAt=1e9
  place(shell,300,0,40);place(c,300,side*(wide(turtle)+wide(coupe)+.05),44)
  activateUltimate(r,shell)
  assert.ok(shielded(r,shell)&&shell.shell===0,'it protects from the start')
  let most=0
  for(let i=0;i<72;i++){
   const x=c.x-shell.x
   step(r,0,1/120)
   most=Math.max(most,Math.abs(c.x-shell.x-x))
  }
  assert.ok(room(shell,c)>shieldRadius-.03&&most<.08,'no jump: '+most)
  assert.ok(!c.respawnAt&&!shell.respawnAt)
 }
})

test('the shield is there for rivals only: the turtle gets as close to the barrier as ever',()=>{
 for(const side of [-1,1]){
  const r=solo(300,0,40),p=r.player,x=side*(wall-wide(turtle)-.01)
  seat(p,turtle)
  r.time=60
  place(p,300,x,40)
  activateUltimate(r)
  for(let i=0;i<120;i++){place(p,p.s,x,40);step(r,0,1/120);assert.ok(!p.blocked&&!p.bump&&Math.abs(p.x-x)<.02)}
  assert.equal(p.shell,1)
 }
})

test('the shield protects to the very end, while it blinks',()=>{
 for(const player of [true,false])for(const left of [2.9,1.1,.3,.03]){
  const a=dome(coupe,player),{r,shell,c}=a
  r.time=shell.ultimateEnd-left
  c.ultimateAt=0
  place(c,300-shieldRadius-nose(coupe)-.002,0,60)
  activateUltimate(r,c)
  step(r,0,1/120)
  assert.ok(onFire(r,c)&&shielded(r,shell)&&!shell.respawnAt&&!c.respawnAt&&shell.bump>0)
  const b=dome(halo,player)
  b.r.time=b.shell.ultimateEnd-left
  b.c.ultimateAt=0
  place(b.c,270.5,0,40)
  activateUltimate(b.r,b.c);activateUltimate(b.r,b.c)
  assert.ok(b.c.respawnAt&&!b.shell.respawnAt)
 }
 // Both the player's and a rival's are drawn by the same fade and blink.
 assert.match(html,/shield\(g,cam,car,r\.time,guard\(car\)\)/)
 assert.match(html,/shield\(g,cam,p,r\.time,guard\(p\)\)/)
 // Its strength over time, taken from the page.
 const guard=Function('r','reduced','raising','ease','clamp','cos',/const guard=(c=>\{[\s\S]*?\n  \})/.exec(html)[0]+';return guard')
 const r={time:0},look=guard(r,{matches:false},.45,k=>k*k*(3-2*k),(v,a,b)=>Math.max(a,Math.min(b,v)),Math.cos)
 const at=t=>{r.time=t;return look({ultimateStart:60,ultimateEnd:75})}
 assert.equal(at(60),0);assert.ok(at(60.2)>.2&&at(60.2)<.6);assert.equal(at(61),1);assert.equal(at(71.9),1)
 const dips=(from,to)=>{let n=0,dark=false;for(let t=from;t<to;t+=1/240){const k=at(t);assert.ok(k>.2,'still visible');if(k<.4&&!dark)n++;dark=k<.4}return n}
 assert.equal(dips(72,74),6)
 assert.equal(dips(74,74.8),5)
 assert.ok(at(74.999)<.01)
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

test('a rival truck blinds the player even from behind, but a wreck or finish clears the view',()=>{
 const {r,p,c}=rival(truck,{s:5})
 seat(p,turtle)
 activateUltimate(r,c)
 step(r,0,1/120)
 const covered=()=>inBloom(r,p)
 assert.ok(circleOwner(r,'bloom')===c&&!covered())
 c.s=p.s-8
 step(r,0,1/120)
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

test('flowers cannot touch the cloud car while it is a ghost, whoever goes first',()=>{
 for(const player of [true,false])for(const first of [cloud,truck]){
  const {r,p,c}=rival(truck,{}),[ghost,pink]=player?[p,c]:[c,p]
  seat(ghost,cloud);seat(pink,truck)
  ghost.ultimateAt=pink.ultimateAt=60
  pink.s=ghost.s+5
  activateUltimate(r,first===truck?pink:ghost)
  assert.equal(inBloom(r,ghost),first===truck)
  r.time++
  activateUltimate(r,first===truck?ghost:pink)
  assert.ok(ghost.ghost&&circleOwner(r,'bloom')===pink&&!inBloom(r,ghost))
  // They catch it as soon as it is solid again, if they are still there.
  r.time=ghost.ultimateEnd-.5/120
  pink.s=ghost.s+8;pink.v=ghost.v
  step(r,0,1/120)
  assert.ok(!ghost.ghost&&inBloom(r,ghost)===(first===cloud))
 }
})

test('flowers do nothing to the violet car on autopilot, until it hands back the wheel',()=>{
 for(const player of [true,false])for(const first of [raider,truck]){
  const {r,p,c}=rival(truck,{}),[violet,pink]=player?[p,c]:[c,p]
  seat(violet,raider);seat(pink,truck)
  violet.ultimateAt=pink.ultimateAt=60
  pink.s=violet.s+9
  activateUltimate(r,first===truck?pink:violet)
  assert.equal(inBloom(r,violet),first===truck)
  r.time++
  activateUltimate(r,first===truck?violet:pink)
  assert.ok(onAutopilot(violet)&&circleOwner(r,'bloom')===pink&&!inBloom(r,violet))
  for(let i=0;i<120;i++){place(pink,violet.s+9,-4,violet.v);step(r,0,1/120);assert.ok(!inBloom(r,violet)&&!violet.petals)}
  r.time=violet.ultimateEnd-.5/120
  place(pink,violet.s+9,-4,violet.v)
  step(r,0,1/120)
  assert.ok(!onAutopilot(violet)&&inBloom(r,violet)===(first===raider))
 }
})

test('flowers fade in and out of the view of everybody that they reach',()=>{
 for(const player of [true,false])for(const hz of [30,120]){
  const {r,p,c}=rival(truck,{}),[pink,q]=player?[c,p]:[p,c]
  seat(pink,truck);seat(q,coupe)
  pink.ultimateAt=q.ultimateAt=1e9
  const seen=[],run=(seconds,away)=>{for(let i=0;i<Math.round(seconds*hz);i++){place(q,300,0,0);place(pink,300+away,0,0);step(r,0,1/hz);seen.push(q.petals)}}
  run(1/hz,5)
  assert.equal(q.petals,0)
  pink.ultimateAt=60
  activateUltimate(r,pink)
  assert.equal(q.petals,0)
  run(.2,5)
  assert.ok(inBloom(r,q)&&q.petals>.3&&q.petals<.6&&pink.petals===0)
  run(.4,5)
  assert.equal(q.petals,1)
  // It drives out of the circle, and back in before they are gone.
  run(.3,20)
  assert.ok(!inBloom(r,q)&&q.petals>.3&&q.petals<.7)
  run(.4,5)
  assert.equal(q.petals,1)
  // They wilt just as gently when the ultimate is over.
  r.time=pink.ultimateEnd-1.5/hz
  run(2/hz,5)
  assert.ok(!circleOwner(r,'bloom')&&q.petals>.8&&q.petals<1)
  run(.7,5)
  assert.equal(q.petals,0)
  assert.ok(seen.every((v,i)=>!i||Math.abs(v-seen[i-1])<=1/hz/.45+1e-9),'no jumps')
 }
 // The view is drawn by that level alone, and the names of the rivals make way.
 assert.match(html,/flowers=cam\.inspect\?0:ease\(p\.petals\)/)
 assert.match(html,/if\(flowers\)both\(\(\)=>windscreen\(g,w,h,r\.time,flowers\)\)/)
 assert.match(html,/style\.opacity=String\(1-petals\)/)
})

test('once the sword is in its roof the truck gets its own flowers, and they leave the others',()=>{
 for(const late of [true,false]){
  // It takes the sword while the flowers are out, or picks them while it has the sword.
  const it=late?duel(truck):stab(truck),{r,me,q}=it
  if(late){answer(it);me.s=q.s-6;drive(r,.6);assert.ok(me.petals===1&&!q.petals);me.s=q.s-25;plant(it);until(r,()=>r.sword.stuck)}
  else answer(it)
  assert.ok(inBloom(r,q)&&!inBloom(r,me))
  for(let i=0;i<84;i++){me.s=q.s-6;step(r,0,1/120)}
  assert.ok(q.petals===1&&me.petals===0)
  // The others get them back when the sword is gone.
  r.time=me.ultimateEnd-1/240
  if(q.ultimateEnd<r.time+1)q.ultimateEnd=r.time+5
  for(let i=0;i<84;i++){me.s=q.s-6;step(r,0,1/120)}
  assert.ok(q.petals===0&&me.petals===1)
 }
})

test('the cardboard circle takes five seconds per rival per second to extend its own ultimate',()=>{
 for(const hz of [30,120]){
  const r=traffic(),p=r.player,[front,back,miss]=r.rivals
  seat(p,box);seat(back,coupe)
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
  assert.ok(Math.abs(back.ultimateEnd-70)<1e-9&&onFire(r,back))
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

test('the colours drain away and come back gently, for those inside the brown circle only',()=>{
 for(const player of [true,false])for(const hz of [30,120]){
  const r=traffic(),[q,other]=r.rivals,[victim,brown]=player?[r.player,q]:[q,r.player]
  seat(brown,box);seat(victim,coupe);seat(other,gray)
  for(const c of r.cars)c.ultimateAt=1e9
  let away=6
  const seen=[],hold=seconds=>{for(let i=0;i<Math.round(seconds*hz);i++){
   place(brown,500,0,0);place(victim,500+away,0,0);place(other,700,0,0);step(r,0,1/hz)
   seen.push(victim.pallor);assert.ok(brown.pallor===0&&other.pallor===0)
  }}
  hold(.2)
  assert.equal(victim.pallor,0)
  brown.ultimateAt=0;activateUltimate(r,brown)
  hold(.2)
  assert.ok(victim.pallor>.3&&victim.pallor<.6)
  hold(.4)
  assert.equal(victim.pallor,1)
  away=60;hold(.3)
  assert.ok(victim.pallor>.3&&victim.pallor<.6)
  hold(.4)
  assert.equal(victim.pallor,0)
  assert.ok(seen.every((v,i)=>!i||Math.abs(v-seen[i-1])<=1/hz/.45+1e-9),'no jumps')
 }
 // Only the player's own car cuts a hole in the grey. Rivals, the sword and missiles
 // close it again where they are in front.
 assert.match(html,/layers=rivals\.map\(q=>\(\{at:q\.delta,car:q\.car,q,dull:true\}\)\)/)
 assert.match(html,/layers\.push\(\{at:0,car:player\}\)/)
 const stamp=Function(/function stamp\([\s\S]*?\n\}/.exec(html)[0].replace('sqrt','Math.sqrt')+';return stamp')(),log=[]
 const mask={save(){},restore(){}},paint=()=>log.push(mask.globalCompositeOperation,mask.globalAlpha)
 stamp(mask,1,false,paint);stamp(mask,.25,false,paint);stamp(mask,.25,true,paint)
 assert.deepEqual(log,['destination-out',1,'destination-out',.5,'source-over',1])
})

test('with the sword in it, the box car loses five seconds for every chunk it would have gained',()=>{
 for(const rivals of [1,2]){
  const it=stab(box),{r,me,q}=it,extra=solo(q.s+4).player
  if(rivals>1){seat(extra,coupe);Object.assign(extra,{ultimateAt:1e9});r.cars.push(extra);r.rivals.push(extra)}
  extra.ultimateAt=0
  answer(it)
  const start=q.ultimateEnd,mine=me.ultimateEnd,ready=extra.ultimateAt
  const hold=()=>{place(me,q.s-6,q.x,q.v);if(rivals>1)place(extra,q.s+6,q.x,q.v);step(r,0,1/120)}
  assert.ok(Math.abs(start-r.time-15)<1e-9)
  let last=start
  const drops=[]
  while(q.ultimateEnd){
   hold()
   if(q.ultimateEnd&&q.ultimateEnd!==last){drops.push(last-q.ultimateEnd);last=q.ultimateEnd}
   assert.ok(q.ultimateEnd<=start)
  }
  assert.ok(drops.length&&Math.abs(drops[0]-5*rivals)<1e-9,String(drops))
  // Nobody else loses a second.
  assert.ok(me.ultimateEnd===mine&&extra.ultimateAt===ready)
 }
})

test('a rival box catches a ready player from behind and clears the effect outside the circle',()=>{
 const {r,p,c}=rival(box,{s:5})
 p.ultimateAt=10
 step(r,0,1/120)
 c.s=p.s-9
 activateUltimate(r,c)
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
 const {r,p,c}=rival(box,{s:28})
 activateUltimate(r)
 r.time+=5
 activateUltimate(r,c)
 drive(r,1)
 assert.ok(Math.abs(p.ultimateEnd-r.time-4)<1e-9)
 assert.ok(Math.abs(c.ultimateEnd-r.time-19)<1e-9)
 drive(r,1)
 assert.ok(inDrain(r,p)&&p.ultimateEnd===70&&c.ultimateEnd===85)
 drive(r,3)
 assert.ok(!p.ultimateEnd&&Math.abs(cooldownLeft(r)-60)<1e-9)
})

test('drain requires strictly more than five seconds at the tick, active or stored',()=>{
 for(const active of [true,false])for(const amount of [4,5,5.1]){
  const {r,p,c}=rival(box,{s:26})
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
 const {r,p,c}=rival(box,{s:28})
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
 assert.equal(front.respawnAt,61)
 assert.equal(side.respawnAt,61)
 assert.ok(!miss.respawnAt&&!r.player.respawnAt)
 drive(r,.1)
 assert.ok(r.player.v>44)
 assert.equal(r.player.bump,0)
 assert.ok(!miss.respawnAt)
})

test('a rear impact during fire takes the attacker out of play for exactly one second',()=>{
 const r=traffic(10),c=r.rivals[0]
 Object.assign(c,{s:r.player.s-4.5,v:55})
 const {model,hitbox,ultimate}=c
 activateUltimate(r)
 assert.ok(!c.respawnAt)
 step(r,0,1/120)
 const {s,x}=c
 assert.equal(c.respawnAt,r.time+1)
 assert.ok(r.player.v<12&&r.player.bump===0)
 // Another rival goes straight through the empty space.
 const next=r.rivals[1]
 Object.assign(next,{s:s-5,x,v:10})
 drive(r,.5)
 assert.ok(next.s>s&&next.bump===0)
 drive(r,.5-1/120)
 assert.ok(c.respawnAt&&c.s===s&&c.x===x&&c.v===0)
 step(r,0,1/120)
 assert.ok(!c.respawnAt&&c.s===s&&c.x===x)
 assert.ok(c.model===model&&c.hitbox===hitbox&&c.ultimate===ultimate)
 drive(r,.1)
 assert.ok(c.v>0&&c.s>s)
})

test('respawning rivals get clear lanes even when the burning coupe stays put',()=>{
 const r=traffic(0)
 for(const c of r.rivals)c.s=r.player.s
 activateUltimate(r)
 drive(r,1,0,120,true)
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
 drive(r,.9)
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

test('the cloud car fades into a ghost, and is all there again at the moment it turns solid',()=>{
 for(const player of [true,false])for(const hz of [30,120]){
  const r=traffic(),c=player?r.player:r.rivals[0],seen=[]
  seat(c,cloud);c.ultimateAt=60
  const run=seconds=>{for(let i=0;i<Math.round(seconds*hz);i++){step(r,0,1/hz);seen.push(c.veil)}}
  activateUltimate(r,c)
  assert.ok(c.ghost&&c.veil===0)
  run(.2)
  assert.ok(c.veil>.3&&c.veil<.5)
  run(.4)
  assert.equal(c.veil,1)
  run(13.4)
  assert.ok(c.veil===1&&c.ghost)
  // It comes back during the last second, while it is still a ghost.
  run(.6)
  assert.ok(c.veil>.3&&c.veil<.6&&c.ghost)
  run(.4-1/hz)
  assert.ok(c.veil<.05&&c.ghost)
  run(1/hz)
  assert.ok(c.veil===0&&!c.ghost)
  assert.ok(seen.every((v,i)=>!i||Math.abs(v-seen[i-1])<=1/hz/.5+1e-9),'no jumps')
 }
 // Both renderers show the car by that level.
 const opacity=Function(/const opacity=.*/.exec(html)[0]+';return opacity')()
 assert.ok(opacity({})===1&&opacity({veil:0,ghost:true})===1&&opacity({veil:1})===.5&&opacity({veil:.5})===.75)
 assert.ok(opacity({veil:1,respawnAt:5})===0&&opacity({blink:.25})===.25&&opacity({alpha:.3,veil:1})===.3)
})

test('the brown circle cannot touch a ghost, stored charge or active time',()=>{
 for(const player of [true,false]){
  const r=traffic(),q=r.rivals[0],[ghost,brown]=player?[r.player,q]:[q,r.player]
  r.cars.length=2;r.rivals.length=1
  seat(ghost,cloud);seat(brown,box)
  ghost.ultimateAt=brown.ultimateAt=60
  activateUltimate(r,ghost)
  r.time++
  activateUltimate(r,brown)
  const hold=seconds=>{for(let i=0;i<Math.round(seconds*120);i++){place(brown,500,0,40);place(ghost,506,0,40);step(r,0,1/120)}}
  hold(3)
  assert.ok(ghost.ghost&&!inDrain(r,ghost)&&ghost.ultimateEnd===75&&brown.ultimateEnd===76)
  // It has to be solid again first.
  r.time=70;brown.ultimateEnd=90
  hold(5.5)
  assert.ok(!ghost.ghost&&inDrain(r,ghost)&&brown.ultimateEnd===90)
 }
 // A CPU box does not waste its circle on one.
 const {r,p,c}=rival(box,{s:25,v:40})
 seat(p,cloud)
 activateUltimate(r)
 step(r,0,1/120)
 assert.ok(!c.ultimateEnd)
})

test('a missile that loses the cloud car bursts, but a new one goes for the car in front of it',()=>{
 const r=hunt([60,90,-20],cloud),[ghost]=r.rivals,m=shoot(r)
 assert.equal(m.target,ghost)
 chase(r,.6)
 ghost.ultimateAt=60;activateUltimate(r,ghost)
 step(r,0,1/120)
 assert.ok(m.burst&&!m.hit&&m.target===ghost)
 chase(r,5)
 assert.ok(!r.missiles.length&&r.cars.every(c=>!c.respawnAt))
 // It locks on to whoever is in front of a ghost, if that is a ghost before the launch.
 for(const late of [false,true]){
  const early=hunt([30,60,-20],cloud),[spook,then]=early.rivals
  if(late)activateUltimate(early)
  spook.ultimateAt=60;activateUltimate(early,spook)
  if(late)assert.equal(activateUltimate(early),'missile')
  else shoot(early)
  assert.equal(early.missiles[0].target,then)
  chase(early,4,()=>early.missiles.length>0)
  assert.ok(then.respawnAt>0&&!spook.respawnAt)
 }
})

test('a ghost leaves oil and the sword where they are, but a sword that it already has vanishes at once',()=>{
 const {r,c}=spill(cloud),[q]=r.puddles
 c.ultimateAt=60
 drive(r,.3)
 activateUltimate(r,c)
 for(let i=-6;i<=6;i+=.5){place(c,q.s+i,q.x);step(r,0,1/120);assert.ok(!q.holder&&!c.slick)}
 // The sword on its way to the roof, and in it.
 for(const stuck of [false,true]){
  const it=duel(cloud);plant(it)
  until(it.r,()=>stuck?it.r.sword.stuck:it.r.sword.holder)
  const {sword}=it.r,end=(answer(it),it.q.ultimateEnd)
  assert.ok(it.q.ghost&&sword.holder===it.q)
  step(it.r,0,1/120)
  assert.equal(sword.goneAt,it.r.time)
  drive(it.r,.15)
  assert.ok(!it.r.sword&&it.q.ghost&&it.q.ultimateEnd===end&&!it.q.respawnAt)
 }
})

test('oil that a car already has comes off as it turns into a ghost or raises a shield, sword or not',()=>{
 for(const model of [cloud,turtle])for(const player of [true,false])for(const sword of [false,true]){
  const r=traffic(),q=r.rivals[0],[c,leaky]=player?[r.player,q]:[q,r.player]
  r.cars.length=2;r.rivals.length=1
  seat(c,model);seat(leaky,gray)
  // CPU drivers wait for the word.
  c.ultimateAt=1e9;leaky.ultimateAt=60
  place(leaky,300,0,40)
  activateUltimate(r,leaky)
  const [p]=r.puddles
  drive(r,.3)
  place(leaky,900,0,40);place(c,p.s,p.x,40)
  step(r,0,1/120)
  assert.ok(p.holder===c&&steered(c,1,r.time)===-1)
  if(sword){
   const by=solo(700).player
   seat(by,clock);Object.assign(by,{ultimateEnd:90})
   r.cars.push(by);r.rivals.push(by)
   r.sword={by,s:c.s,x:c.x,turn:0,born:r.time-2,holder:c,takenAt:r.time-1,stuck:true,spent:false,goneAt:0,across:0,along:0}
   assert.ok(pierced(r,c))
  }
  c.ultimateAt=0
  activateUltimate(r,c)
  assert.ok(steered(c,1,r.time)===1&&p.end===r.time)
  // It dries up under the car and never takes hold again.
  for(let i=0;i<96;i++){step(r,0,1/120);assert.equal(steered(c,1,r.time),1)}
  assert.ok(!r.puddles.includes(p)&&!r.sword&&!c.respawnAt&&(c.ghost||shielded(r,c)))
 }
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

test('a ghost turns solid on time and blows up every car it is inside, for one second',()=>{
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
  assert.equal(c.respawnAt,r.time+1)
  assert.equal(c.v,0)
 }
 drive(r,1-1/120)
 assert.ok(front.respawnAt&&side.respawnAt)
 step(r,0,1/120)
 assert.ok(!front.respawnAt&&!side.respawnAt)
 // From here on it hits other cars as usual.
 Object.assign(miss,{s:p.s+nose(cloud)+tail(miss.model)+.01,x:p.x,v:10})
 step(r,0,1/120)
 assert.ok(p.bump>0&&miss.v>20&&!miss.respawnAt)
})

test('a ghost turning solid inside the burning coupe blows up, but destroys it once the fire is out',()=>{
 for(const player of [true,false])for(const burning of [true,false]){
  const r=traffic(),q=r.rivals[0],[c,red]=player?[r.player,q]:[q,r.player]
  seat(c,cloud);seat(red,coupe)
  c.ultimateAt=red.ultimateAt=60
  activateUltimate(r,c)
  if(burning)r.time++
  activateUltimate(r,red)
  r.time=c.ultimateEnd-1.5/120
  const meet=()=>place(red,c.s+1+lapLength,c.x+.2,c.v)
  meet();step(r,0,1/120)
  assert.ok(c.ghost&&!c.respawnAt&&!red.respawnAt)
  meet();step(r,0,1/120)
  assert.ok(!c.ghost&&onFire(r,red)===burning)
  const [gone,left]=burning?[c,red]:[red,c]
  assert.ok(gone.respawnAt===r.time+1&&!left.respawnAt)
 }
})

test('a car that stops blinking inside the burning coupe blows up, unless a shield protects it',()=>{
 for(const model of [truck,turtle]){
  const r=traffic(),p=r.player,c=r.rivals[0]
  seat(c,model)
  if(model===turtle){c.ultimateAt=60;activateUltimate(r,c)}
  blinks(r,c)
  activateUltimate(r)
  r.time=c.blinkEnd-1/240
  place(c,p.s+1,p.x,p.v)
  step(r,0,1/120)
  assert.ok(!c.blinkEnd)
  assert.equal(!!c.respawnAt,model===truck)
  assert.equal(!!p.respawnAt,model===turtle)
 }
})

test('the fire flares up and dies down gradually, but burns for exactly as long as the ultimate',()=>{
 for(const hz of [30,120]){
  const r=traffic(),p=r.player,levels=[]
  const run=seconds=>{for(let i=0;i<Math.round(seconds*hz);i++){step(r,0,1/hz);levels.push(p.blaze)}}
  assert.equal(p.blaze,0)
  activateUltimate(r)
  assert.ok(onFire(r)&&p.blaze===0)
  run(.2)
  assert.ok(p.blaze>.3&&p.blaze<.6)
  run(.4)
  assert.equal(p.blaze,1)
  run(14.2)
  assert.ok(onFire(r)&&p.blaze===1)
  run(.4)
  assert.ok(!onFire(r)&&p.blaze>.6&&p.blaze<1)
  // What is left of it is harmless.
  const c=r.rivals[0]
  place(c,p.s+nose(coupe)+tail(c.model)+.005,p.x,p.v)
  run(1/hz)
  assert.ok(p.blaze>0&&!c.respawnAt)
  run(.8)
  assert.equal(p.blaze,0)
  assert.ok(levels.every((v,i)=>!i||Math.abs(v-levels[i-1])<=1/hz/.45+1e-9),'no jumps')
 }
 // Both renderers draw it by that level alone, for the player and for rivals.
 assert.match(html,/if\(p\.blaze&&!p\.respawnAt&&!cam\.inspect\)fire\(g,cam,p,r\.time,heat\(p\)\)/)
 assert.match(html,/if\(car\.blaze&&visibleRoof/)
 // It is gone with the car, and flares up again if the car comes back burning.
 const r=traffic(),p=r.player
 activateUltimate(r);drive(r,1)
 Object.assign(p,{respawnAt:r.time+1,wreckedAt:r.time})
 step(r,0,1/120)
 assert.equal(p.blaze,0)
 drive(r,1.1)
 assert.ok(!p.respawnAt&&onFire(r)&&p.blaze>0&&p.blaze<.5)
})

test('the burning coupe takes oil along, but it burns off at once and leaves the steering alone',()=>{
 for(const player of [true,false]){
  const r=traffic(),q=r.rivals[0],[red,leaky]=player?[r.player,q]:[q,r.player]
  seat(red,coupe);seat(leaky,gray)
  red.ultimateAt=leaky.ultimateAt=60
  place(leaky,300,0,40)
  activateUltimate(r,leaky)
  const [p]=r.puddles
  drive(r,.3)
  activateUltimate(r,red)
  place(red,p.s,p.x,40)
  step(r,0,1/120)
  assert.ok(p.holder===red&&p.end===r.time&&!(red.slick>r.time))
  assert.equal(steered(red,1,r.time),1)
  // It goes along with the car while it dries up.
  assert.ok(wetness(r,p)===1)
  drive(r,.3)
  assert.ok(r.puddles.includes(p)&&p.holder===red&&wetness(r,p)<.6&&Math.abs(lie(p).z-road(red.s).z)<4)
  drive(r,.4)
  assert.ok(!r.puddles.includes(p)&&onFire(r,red)&&!red.respawnAt)
 }
 // Oil that it had picked up before burns off the moment it ignites.
 const {r,p,c}=rival(gray,{s:300})
 seat(p,coupe)
 activateUltimate(r,c)
 const [q]=r.puddles
 place(p,q.s,q.x)
 step(r,0,1/120)
 assert.ok(q.holder===p&&steered(p,1,r.time)===-1)
 drive(r,.5)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(steered(p,1,r.time)===1&&q.end===r.time)
 drive(r,.7)
 assert.ok(!r.puddles.includes(q)&&steered(p,1,r.time)===1)
})

test('the black car blows up if it teleports into the burning coupe, but destroys it if it is not burning',()=>{
 for(const player of [true,false])for(const burning of [true,false])for(const lap of [0,lapLength]){
  const r=traffic(),q=r.rivals[0],[black,red]=player?[r.player,q]:[q,r.player]
  seat(black,halo);seat(red,coupe)
  black.ultimateAt=red.ultimateAt=60
  place(black,100,0,40);place(red,131+lap,.3,40)
  if(burning)activateUltimate(r,red)
  activateUltimate(r,black)
  assert.ok(!black.respawnAt)
  assert.equal(activateUltimate(r,black),'teleport')
  assert.equal(black.s,130)
  const [gone,left]=burning?[black,red]:[red,black]
  assert.ok(gone.respawnAt===r.time+1&&gone.v===0&&!left.respawnAt&&left.v>=40)
 }
 // The sword in its roof can send it back into the fire just the same.
 const it=stab(halo,{s:400}),{r,q}=it,red=solo(q.s-30,q.x,q.v).player
 seat(red,coupe);Object.assign(red,{ultimateAt:0})
 r.cars.push(red);r.rivals.push(red)
 activateUltimate(r,red)
 assert.equal(answer(it),'backfire')
 assert.ok(q.respawnAt&&!red.respawnAt)
})

// The black car, ready to teleport to S on the straight, and one other car.
function jump(model,{player=true,s=130,x=0}={}){
 const r=traffic(),c=r.rivals[0],[black,q]=player?[r.player,c]:[c,r.player]
 r.cars.length=2;r.rivals.length=1
 seat(black,halo);seat(q,model)
 black.ultimateAt=60;q.ultimateAt=1e9
 place(black,s-30,x,40)
 assert.equal(activateUltimate(r,black),'boost')
 return {r,black,q}
}

test('the black car destroys any car that it teleports into, except a shield, a fire or a ghost',()=>{
 for(const player of [true,false])garage.forEach((car,model)=>{
  if(model===halo)return
  for(const ulting of [false,true])for(const [ahead,x] of [[0,0],[3,.8],[-3,-.8]]){
   const {r,black,q}=jump(model,{player})
   if(ulting){q.ultimateAt=0;place(q,500,0,40);activateUltimate(r,q)}
   place(q,130+ahead+lapLength,x,40)
   assert.equal(activateUltimate(r,black),'teleport')
   const what=car.name+(ulting?' ulting':'')
   assert.equal(black.s,130,what)
   const backfires=ulting&&[coupe,turtle].includes(model),ghost=ulting&&model===cloud
   assert.equal(!!black.respawnAt,backfires,what+' and the black car')
   assert.equal(!!q.respawnAt,!backfires&&!ghost,what)
   if(!black.respawnAt)assert.ok(black.v>=44&&!black.bump,'it drives on')
   if(ghost){drive(r,.1);assert.ok(!black.respawnAt&&!q.respawnAt)}
  }
 })
 // A near miss is a miss, and a car that blinks can neither hurt nor be hurt.
 const miss=jump(truck)
 place(miss.q,130,wide(halo)+wide(truck)+.05,40)
 activateUltimate(miss.r)
 assert.ok(!miss.q.respawnAt&&!miss.black.respawnAt)
 for(const who of ['black','q']){
  const it=jump(truck)
  place(it.q,130,0,40);blinks(it.r,it[who])
  activateUltimate(it.r)
  assert.ok(it.black.s===130&&!it.q.respawnAt&&!it.black.respawnAt)
 }
})

test('the black car blows up if it teleports into a missile in flight, but not one still high above the road',()=>{
 for(const player of [true,false])for(const wait of [1.4,1.8,2.2]){
  const {r,black,q}=jump(hotrod,{player}),far=Object.assign(solo(900,0,40).player,{ultimateAt:1e9})
  seat(far,truck);r.cars.push(far);r.rivals.push(far)
  place(q,300,0,40);q.ultimateAt=0
  place(black,1500,0,40)
  far.s=600;black.s=100
  const m=shoot(r,q)
  assert.equal(m.target,far)
  until(r,()=>r.time-60>wait,3)
  assert.ok(m.y<3)
  // Clear of the blue car, but right on the missile.
  place(q,2000,0,40);place(black,m.s-30,m.x+.4,40)
  assert.equal(activateUltimate(r,black),'teleport')
  assert.ok(black.respawnAt===r.time+1&&!r.missiles.length&&!q.respawnAt&&!far.respawnAt)
 }
 // Right under one that has just been called in.
 const under=jump(hotrod)
 place(under.q,300,0,40);under.q.ultimateAt=0
 const above=shoot(under.r,under.q)
 place(under.black,above.s-30,0,40)
 activateUltimate(under.r)
 assert.ok(above.y>5&&!under.black.respawnAt&&under.r.missiles.includes(above))
 const near=jump(hotrod)
 place(near.q,130,0,40);near.q.ultimateAt=0
 shoot(near.r,near.q)
 activateUltimate(near.r)
 assert.ok(near.q.respawnAt&&!near.black.respawnAt&&near.r.missiles.length===1)
 // One that flies past beside the spot does nothing.
 const beside=jump(hotrod)
 place(beside.q,60,0,40);beside.q.ultimateAt=0
 const m=shoot(beside.r,beside.q)
 Object.assign(m,{y:1,s:130,x:wide(halo)+.5})
 activateUltimate(beside.r)
 assert.ok(!beside.black.respawnAt&&beside.r.missiles.includes(m))
})

test('the black car takes along the puddle or the sword that it teleports on to',()=>{
 for(const player of [true,false])for(const edge of [0,1]){
  const {r,black,q}=jump(gray,{player})
  q.ultimateAt=0;place(q,200,0,40)
  activateUltimate(r,q)
  const [p]=r.puddles
  drive(r,.3)
  // Even if only its tail is on it.
  place(black,p.s-30+edge*tail(halo),p.x,40)
  assert.equal(activateUltimate(r,black),'teleport')
  assert.ok(p.holder===black&&!black.respawnAt&&!q.respawnAt)
  assert.ok(steered(black,1,r.time)===-1&&black.slick===r.time+5)
 }
 for(const player of [true,false])for(const edge of [0,1]){
  const {r,black,q}=jump(clock,{player})
  q.ultimateAt=0;place(q,1000,0,40)
  activateUltimate(r,q);activateUltimate(r,q)
  Object.assign(r.sword,{s:400,x:.2,holder:null,spent:false,born:r.time-1})
  place(black,370+edge*(tail(halo)+.3),0,40)
  assert.equal(activateUltimate(r,black),'teleport')
  assert.ok(r.sword.holder===black&&r.sword.takenAt===r.time&&!black.respawnAt)
  // From there on it works like any other sword.
  const s=black.s
  until(r,()=>r.sword.stuck)
  assert.ok(black.s<s+15&&black.canTeleport===false&&r.sword.spent)
 }
})

test('a teleport along the barrier, even round a bend, never ends up inside it',()=>{
 for(const s of [100,330,700,1000,1250,1600])for(const side of [-1,1])for(const turn of [0,.12,-.12]){
  const r=solo(s,side*9,50),p=r.player
  seat(p,halo)
  r.time=60
  p.heading+=turn;p.course=p.heading
  drive(r,1/60)
  const {x}=p
  activateUltimate(r);
  const from=p.s
  assert.equal(activateUltimate(r),'teleport')
  assert.ok(p.s===from+30&&p.x===x&&!p.respawnAt)
  const a=p.heading-road(p.s).angle
  for(const [u,v] of p.hitbox.pieces.flat())assert.ok(Math.abs(p.x+u*Math.cos(a)+v*Math.sin(a))<=wall+1e-6)
 }
})

test('the burning coupe destroys a missile that reaches it, and drives on',()=>{
 for(const player of [false,true])for(const spot of [40,-40]){
  const r=hunt([spot,900,-900]),q=r.rivals[0],[red,blue]=player?[r.player,q]:[q,r.player]
  if(player){seat(red,coupe);seat(blue,hotrod)}
  // Only these two are left in the race.
  for(const c of r.rivals)if(c!==q)c.finishTime=59
  red.ultimateAt=blue.ultimateAt=60
  const m=shoot(r,blue)
  assert.equal(m.target,red)
  chase(r,.3)
  activateUltimate(r,red)
  chase(r,5,()=>!m.burst)
  assert.ok(m.burst&&!m.hit&&!red.respawnAt&&onFire(r,red)&&red.v>50)
  // It gets as far as the bumper.
  const reach=Math.abs(gap(red,m))
  assert.ok(reach>nose(coupe)&&reach<nose(coupe)+2)
  chase(r,1)
  assert.ok(r.missiles.length===0&&r.cars.every(c=>!c.respawnAt))
 }
})

// A rival with a charged ultimate that drives straight on. Nobody is behind the wheel.
function rival(model,spot){
 const r=traffic(),c=r.rivals[0]
 r.cars.length=2;r.rivals.length=1
 seat(r.player,truck);seat(c,model)
 Object.assign(c,{s:r.player.s-20,v:40,ultimateAt:60},spot)
 return {r,p:r.player,c}
}

test('a burning rival blows up the player, who respawns one second later',()=>{
 const {r,p,c}=rival(coupe,{})
 c.s=p.s-nose(coupe)-tail(truck)-.005
 Object.assign(p,{fuel:.2,spent:true,surge:1,ultimateAt:100})
 assert.equal(activateUltimate(r,c),'boost')
 assert.ok(onFire(r,c)&&!onFire(r))
 assert.equal(p.respawnAt,61)
 const {s,x}=p
 // Nothing the player presses does anything until then.
 drive(r,1-1/120,1,120,false,true)
 assert.ok(p.respawnAt&&p.s===s&&p.x===x&&p.v===0&&!p.boost)
 assert.equal(p.surge,0)
 assert.ok(c.s>s+40,'the coupe drives on')
 step(r,0,1/120,false,true)
 assert.ok(!p.respawnAt&&p.s===s&&p.model===truck)
 assert.ok(Math.abs(p.fuel-.2-1/refill)<.01&&p.spent&&p.ultimateAt===100,'the tank and the charge carry on')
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
 drive(r,1)
 assert.ok(!p.respawnAt&&p.ultimateEnd===75&&p.canTeleport)
 assert.equal(activateUltimate(r),'teleport')
 drive(r,14)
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
 assert.ok(p.respawnAt===r.time+1&&!c.respawnAt&&!c.ghost)
})

// Car C has just respawned where it stands.
const blinks=(r,c)=>Object.assign(c,{respawnAt:0,blinkEnd:r.time+blinkTime})

test('a car blinks for exactly three seconds after it respawns, and drives through traffic',()=>{
 assert.equal(blinkTime,3)
 for(const hz of [30,60,120]){
  const r=traffic(),p=r.player,[front,back]=r.rivals
  r.rivals.pop();r.cars.pop()
  Object.assign(p,{respawnAt:r.time+1,v:0})
  drive(r,1-1/hz,0,hz)
  assert.ok(p.respawnAt&&!p.blinkEnd)
  step(r,0,1/hz)
  assert.ok(!p.respawnAt&&Math.abs(p.blinkEnd-r.time-3)<1e-9)
  // One it runs into, and one that runs into it, each on its own side.
  Object.assign(front,{s:p.s+6,x:p.x-1.4,v:4})
  Object.assign(back,{s:p.s-12,x:p.x+1.4,v:topSpeed})
  const met=[0,0]
  for(let i=0;i<3*hz-1;i++){
   step(r,0,1/hz)
   front.v=Math.min(front.v,4)
   for(const [j,c] of [front,back].entries())met[j]+=shared(p,c)>.5
   assert.ok(p.blinkEnd&&!p.bump&&!front.respawnAt&&!back.respawnAt)
  }
  assert.ok(met.every(n=>n>2)&&p.s>front.s&&back.s>p.s&&p.v>30,'straight through both')
  Object.assign(back,{s:p.s-50})
  step(r,0,1/hz)
  assert.ok(!p.blinkEnd&&!p.respawnAt)
  // From here on it hits other cars as usual.
  Object.assign(front,{s:p.s+nose(p.model)+tail(front.model)+.01,x:p.x,v:10})
  step(r,0,1/hz)
  assert.ok(p.bump>0&&front.v>12)
 }
})

test('nothing can hurt a blinking car, but the rail still holds it',()=>{
 // Fire, on ignition and on every step after that.
 const burn=traffic(),[safe,other]=burn.rivals
 blinks(burn,safe)
 Object.assign(safe,{s:burn.player.s+1,x:burn.player.x})
 Object.assign(other,{s:burn.player.s-1,x:burn.player.x})
 activateUltimate(burn)
 assert.ok(other.respawnAt&&!safe.respawnAt)
 for(let i=0;i<60;i++){safe.s=burn.player.s+1;step(burn,0,1/120)}
 assert.ok(!safe.respawnAt&&!safe.bump)
 // A ghost turning solid on top of it.
 const haunt=traffic(),q=haunt.rivals[0]
 seat(haunt.player,cloud)
 activateUltimate(haunt)
 haunt.time=75-1/240
 blinks(haunt,q)
 Object.assign(q,{s:haunt.player.s+1,x:haunt.player.x})
 step(haunt,0,1/120)
 assert.ok(!haunt.player.ghost&&!q.respawnAt&&!haunt.player.respawnAt)
 // A missile that is on its way to it bursts, and the next one goes for another car.
 const shot=hunt([30,60,-20]),[near,far]=shot.rivals
 assert.equal(shoot(shot).target,near)
 chase(shot,.1)
 blinks(shot,near)
 chase(shot,.1)
 assert.ok(shot.missiles[0].burst&&!near.respawnAt&&!far.respawnAt)
 shot.missiles=[];shot.player.armed=true
 assert.equal(activateUltimate(shot),'missile')
 assert.equal(shot.missiles[0].target,far)
 // Oil.
 const slip=spill(),[puddle]=slip.r.puddles
 drive(slip.r,.5)
 place(slip.c,puddle.s,puddle.x)
 blinks(slip.r,slip.c)
 step(slip.r,0,1/120)
 assert.ok(!puddle.holder&&!slip.c.slick)
 slip.c.blinkEnd=0
 step(slip.r,0,1/120)
 assert.equal(puddle.holder,slip.c)
 // Flowers and the drain.
 for(const [model,felt] of [[truck,inBloom],[box,inDrain]]){
  const {r,p,c}=rival(model,{})
  seat(p,coupe)
  Object.assign(p,{ultimateAt:60})
  c.s=p.s-6
  activateUltimate(r,c)
  assert.ok(felt(r,p))
  blinks(r,p)
  assert.ok(!felt(r,p))
  for(let i=0;i<150;i++){c.s=p.s-6;step(r,0,1/120)}
  assert.ok(p.ultimateAt===60&&c.ultimateEnd===75)
 }
 // The road still ends at the rail.
 const edge=solo(20,7,40)
 blinks(edge,edge.player)
 drive(edge,1,1)
 assert.ok(edge.player.blinkEnd&&Math.abs(edge.player.x)<wall-.9)
})

test('a blinking car cannot hurt anybody either, not even as it ignites',()=>{
 const r=traffic(),p=r.player,c=r.rivals[0]
 blinks(r,p)
 Object.assign(c,{s:p.s+1,x:p.x})
 assert.equal(activateUltimate(r),'boost')
 assert.ok(onFire(r)&&!c.respawnAt)
 for(let i=0;i<120;i++){c.s=p.s+1;step(r,0,1/120)}
 assert.ok(!c.respawnAt&&!c.bump)
 // Its fire burns as soon as it is solid.
 r.time=p.blinkEnd-1/240
 Object.assign(c,{s:p.s+nose(coupe)+tail(c.model)+.005,x:p.x})
 step(r,0,1/120);step(r,0,1/120)
 assert.ok(c.respawnAt&&!p.respawnAt)
})

test('a car that stops blinking inside another destroys it and drives on',()=>{
 for(const player of [true,false]){
  const r=traffic(),[c,miss]=r.rivals,[me,it]=player?[r.player,c]:[c,r.player]
  blinks(r,me)
  r.time=me.blinkEnd-1.5/120
  Object.assign(it,{s:me.s+2+lapLength,x:me.x+.3})
  Object.assign(miss,{s:me.s,x:me.x+wide(me.model)+wide(miss.model)+.05})
  step(r,0,1/120)
  assert.ok(me.blinkEnd&&!it.respawnAt)
  step(r,0,1/120)
  assert.ok(!me.blinkEnd&&!me.respawnAt&&me.v>38&&!miss.respawnAt)
  assert.equal(it.respawnAt,r.time+1)
  // The other one gets its own three seconds.
  drive(r,1)
  assert.ok(!it.respawnAt&&Math.abs(it.blinkEnd-r.time-3)<1e-9)
 }
})

test('two cars that turn solid inside each other at the same moment both go',()=>{
 const r=traffic(),p=r.player,c=r.rivals[0]
 blinks(r,p);blinks(r,c)
 r.time=p.blinkEnd-1/240
 Object.assign(c,{s:p.s+1,x:p.x})
 step(r,0,1/120)
 assert.ok(p.respawnAt===r.time+1&&c.respawnAt===r.time+1)
 // With one still blinking nothing happens until that one is done too.
 const later=traffic(),me=later.player,q=later.rivals[0]
 blinks(later,me);blinks(later,q)
 q.blinkEnd+=.5
 later.time=me.blinkEnd-1/240
 Object.assign(q,{s:me.s+1,x:me.x})
 step(later,0,1/120)
 assert.ok(!me.blinkEnd&&!me.respawnAt&&!q.respawnAt)
 later.time=q.blinkEnd-1/240
 q.s=me.s+1
 step(later,0,1/120)
 assert.ok(me.respawnAt&&!q.respawnAt)
})

test('a green shield turns the blast back on a car that stops blinking inside it, but never on its own',()=>{
 const r=traffic(),p=r.player,c=r.rivals[0]
 seat(c,turtle)
 c.ultimateAt=60
 activateUltimate(r,c)
 blinks(r,p)
 r.time=p.blinkEnd-1/240
 Object.assign(c,{s:p.s+1,x:p.x})
 step(r,0,1/120)
 assert.ok(p.respawnAt&&!c.respawnAt&&shielded(r,c))
 const own=traffic(),me=own.player,q=own.rivals[0]
 seat(me,turtle)
 activateUltimate(own)
 blinks(own,me)
 own.time=me.blinkEnd-1/240
 Object.assign(q,{s:me.s+1,x:me.x})
 step(own,0,1/120)
 assert.ok(shielded(own,me)&&!me.respawnAt&&q.respawnAt)
})

test('a car that turns into a ghost while it blinks stays one, and the finish ends both',()=>{
 const r=traffic(),p=r.player,c=r.rivals[0]
 seat(p,cloud)
 blinks(r,p)
 activateUltimate(r)
 r.time=p.blinkEnd-1/240
 Object.assign(c,{s:p.s+1,x:p.x})
 step(r,0,1/120)
 assert.ok(p.ghost&&!p.blinkEnd&&!c.respawnAt&&!p.respawnAt)
 const last=solo(finish-.2,0,50)
 blinks(last,last.player)
 step(last,0,1/60)
 assert.ok(last.done&&!last.player.blinkEnd)
})

// The player in the blue car with three rivals at the given places on a straight, all
// driving on in their own lanes with their ultimates kept to themselves.
function hunt(spots,model=coupe,{s=1500,v=55}={}){
 const r=newRace(),p=r.player
 r.time=60
 r.rivals.length=3;r.cars.length=4
 seat(p,hotrod)
 Object.assign(p,{s,x:0,v})
 r.rivals.forEach((c,i)=>{
  seat(c,i?truck+i:model)
  Object.assign(c,{s:s+spots[i],x:[2.5,-2.5,0][i],v,ultimateAt:Infinity})
 })
 for(const c of r.cars)c.heading=c.course=c.view=road(c.s).angle
 return r
}
// The first tap starts the ultimate of the blue car, and the second launches its missile.
function shoot(r,c=r.player){
 assert.equal(activateUltimate(r,c),'boost')
 assert.ok(c.armed&&tapAgain(r,c)&&!r.missiles.length)
 assert.equal(activateUltimate(r,c),'missile')
 assert.ok(!c.armed&&!tapAgain(r,c)&&!activateUltimate(r,c)&&r.missiles.length===1)
 return r.missiles[0]
}
// Hold every car in its lane and at its speed until the time is up.
function chase(r,seconds,each=()=>{}){
 const lanes=r.cars.map(c=>[c.x,c.v])
 for(let i=0;i<Math.round(seconds*120);i++){
  r.cars.forEach((c,j)=>{
   if(c.respawnAt)return
   const angle=road(c.s).angle
   Object.assign(c,{x:lanes[j][0],v:lanes[j][1],heading:angle,course:angle})
  })
  step(r,0,1/120)
  if(each(r)===false)return
 }
}

test('the missile locks on to the next car ahead and destroys only that one',()=>{
 const r=hunt([90,40,-15]),[far,near,behind]=r.rivals,p=r.player,v=p.v
 const m=shoot(r)
 assert.equal(p.v,v*1.1)
 // It starts behind the camera, high above the car and nose down.
 assert.ok(m.target===near&&m.way===1&&gap(p,m)===8&&m.x===p.x&&m.y>7&&m.y<9&&m.pitch<0)
 let last=Infinity,top=Infinity,roof=0,at
 chase(r,5,()=>{
  if(!r.missiles.length){at=r.time;return false}
  const left=gap(near,m)
  // It only ever comes down, and passes well over the roof of the car.
  assert.ok(left<last+1e-9&&m.y<=top&&m.y>.25&&Math.abs(m.x)<wall-.4&&Math.abs(m.pitch)<.6)
  if(Math.abs(gap(m,p))<.5)roof=m.y
  last=left;top=m.y
 })
 assert.ok(roof>garage[hotrod].height+3&&roof<8)
 // It arrives at the bumper, in the lane of its target.
 assert.ok(at>61&&at<64&&near.respawnAt===near.wreckedAt+1&&near.wreckedAt===at)
 assert.ok(last>tail(coupe)&&last<tail(garage.indexOf(garage[near.model]))+2.5&&Math.abs(m.x-near.x)<.4&&top<1.1)
 assert.ok(!far.respawnAt&&!behind.respawnAt&&!p.respawnAt)
 chase(r,1.1)
 assert.ok(!near.respawnAt&&solidAgain(near)&&r.missiles.length===0)
})
const solidAgain=c=>!c.ghost&&c.finishTime===null&&c.v>0

test('with nobody in front the missile turns on the first car behind',()=>{
 const r=hunt([-70,-25,-120]),near=r.rivals[1]
 const m=shoot(r)
 assert.ok(m.target===near&&m.way===-1&&Math.cos(m.heading-road(m.s).angle)<-.99)
 chase(r,4,()=>r.missiles.length>0)
 assert.ok(near.respawnAt>0&&r.cars.every(c=>c===near||!c.respawnAt))
 // It backs away from a car that stands still, never tail first.
 for(const way of [1,-1]){
  const still=hunt([way*60,way*200,way*300]),q=still.rivals[0]
  still.player.v=0
  const m=shoot(still)
  let s=m.s
  chase(still,4,()=>{
   if(!still.missiles.length)return false
   assert.ok((m.s-s)*way>0&&Math.cos(m.heading-road(m.s).angle)*way>.8)
   s=m.s
  })
  // It is down in time, however fast they close in on each other.
  assert.ok(m.y<2.2,String(m.y))
  assert.ok(q.respawnAt>0&&still.cars.every(c=>c===q||!c.respawnAt))
 }
 // Race position decides, not who happens to drive nearby. The leader is almost
 // a lap ahead, so the short way to it is back down the road.
 const lap=hunt([lapLength-60,-20,-40]),leader=lap.rivals[0]
 shoot(lap)
 assert.ok(lap.missiles[0].target===leader&&lap.missiles[0].way===-1)
 chase(lap,6,()=>lap.missiles.length>0)
 assert.ok(leader.respawnAt>0&&lap.cars.every(c=>c===leader||!c.respawnAt))
})

test('the missile seeks heat: it follows a car that swerves, brakes or races away',()=>{
 for(const [lane,speed] of [[t=>4*Math.sin(4*t),()=>55],[()=>-4,t=>Math.max(5,55-40*t)],[t=>4-3*t,()=>66]]){
  const r=hunt([35,300,400]),q=r.rivals[0],m=shoot(r)
  for(let i=0;i<600&&!q.respawnAt;i++){
   const t=i/120,angle=road(q.s).angle
   Object.assign(q,{x:Math.max(-4,lane(t)),v:speed(t),heading:angle,course:angle})
   step(r,0,1/120)
  }
  assert.ok(q.respawnAt>0&&Math.abs(m.x-q.x)<.6)
 }
 // A car right alongside: the missile comes down on it first.
 const beside=hunt([.5,300,400]),q=beside.rivals[0]
 shoot(beside)
 chase(beside,.2)
 assert.ok(!q.respawnAt&&beside.missiles.length===1)
 let low
 chase(beside,2,()=>{low=beside.missiles[0]?.y??low;return beside.missiles.length>0})
 assert.ok(q.respawnAt>0&&!beside.player.respawnAt&&low<2)
 // From half a lap away, across the finish line and at any frame rate.
 const times=[30,60,144].map(hz=>{
  const r=hunt([1700,-1700,-1750],coupe,{s:2600}),q=r.rivals[0]
  shoot(r)
  let at=0
  for(let i=0;i<12*hz&&!at;i++){step(r,0,1/hz);if(q.respawnAt)at=q.wreckedAt}
  return at-60
 })
 assert.ok(times.every(t=>t>5&&t<12)&&Math.max(...times)-Math.min(...times)<.1,times.join())
})

test('a green shield stops the missile, and the turtle drives on',()=>{
 const r=hunt([40,120,200],turtle),shell=r.rivals[0]
 shell.ultimateAt=60;activateUltimate(r,shell)
 const m=shoot(r)
 assert.equal(m.target,shell)
 chase(r,5,()=>!m.burst)
 // It bursts on the outside of the sphere, and the blast soon clears.
 assert.ok(m.burst&&!shell.respawnAt&&shell.v>50&&gap(shell,m)>shieldRadius)
 chase(r,1)
 assert.ok(r.missiles.length===0&&r.cars.every(c=>!c.respawnAt))
})

test('the missile stays in the car until the second tap, and is gone if there is none',()=>{
 const r=hunt([60,90,-20]),p=r.player,[near]=r.rivals
 assert.equal(activateUltimate(r),'boost')
 chase(r,14.9)
 assert.ok(p.armed&&tapAgain(r,p)&&!r.missiles.length)
 chase(r,.2)
 assert.ok(!p.armed&&!p.ultimateEnd&&!tapAgain(r,p)&&!activateUltimate(r)&&!r.missiles.length)
 assert.ok(!near.respawnAt)
 // It is still there for a driver who has been blown up meanwhile.
 const hit=hunt([60,90,-20]),me=hit.player
 activateUltimate(hit)
 Object.assign(me,{respawnAt:hit.time+.5,wreckedAt:hit.time-.5})
 assert.ok(!activateUltimate(hit)&&me.armed)
 chase(hit,.6)
 assert.equal(activateUltimate(hit),'missile')
 // It goes for whoever is next at the second tap, not at the first.
 const swap=hunt([60,90,-20]),[one,two]=swap.rivals
 activateUltimate(swap)
 one.s=swap.player.s-60
 assert.equal(activateUltimate(swap),'missile')
 assert.equal(swap.missiles[0].target,two)
 // The button follows the same rule, and says so.
 assert.match(html,/ultimate\.disabled=!!p\.respawnAt\|\|!!p\.spin\|\|\(active\?!tapAgain\(race,p\):left>0\)/)
 assert.match(html,/active&&missile\?p\.armed\?'LAUNCH':'MISSILE'/)
})

test('the missile looks past ghosts, wrecks and finished cars, and bursts if it loses its target',()=>{
 const r=hunt([30,60,-20],cloud),[ghost,next]=r.rivals
 ghost.ultimateAt=60;activateUltimate(r,ghost)
 assert.equal(shoot(r).target,next)
 chase(r,4,()=>r.missiles.length>0)
 assert.ok(next.respawnAt>0&&!ghost.respawnAt)
 // Its target turns into a ghost, is blown up by somebody else or finishes in mid flight.
 // It bursts there and then, even with the others right next to it, and hurts nobody.
 for(const lose of [(r,q)=>{q.ultimateAt=60;activateUltimate(r,q)},(r,q)=>Object.assign(q,{respawnAt:r.time+1,wreckedAt:r.time}),(r,q)=>{q.finishTime=r.time}]){
  const slip=hunt([90,120,-20],cloud),[gone,then,behind]=slip.rivals,m=shoot(slip)
  assert.equal(m.target,gone)
  chase(slip,.6)
  lose(slip,gone)
  Object.assign(then,{s:m.s+5,x:m.x});Object.assign(behind,{s:m.s-5,x:m.x})
  step(slip,0,1/120)
  assert.ok(m.burst===slip.time-1/120||m.burst===slip.time)
  assert.ok(!m.hit&&m.target===gone)
  chase(slip,2)
  assert.ok(!slip.missiles.length&&!then.respawnAt&&!behind.respawnAt&&!slip.player.respawnAt)
 }
 // With nobody to hit, a tap does nothing. It works again as soon as the first who
 // comes back has stopped blinking.
 const wait=hunt([130,160,-20])
 for(const c of wait.rivals)Object.assign(c,{respawnAt:61,wreckedAt:59})
 assert.equal(activateUltimate(wait),'boost')
 assert.ok(!tapAgain(wait,wait.player)&&!activateUltimate(wait)&&wait.player.armed)
 chase(wait,.9+blinkTime)
 assert.ok(!activateUltimate(wait)&&!wait.missiles.length&&wait.rivals.every(c=>c.blinkEnd))
 chase(wait,.2)
 assert.ok(tapAgain(wait,wait.player)&&!wait.missiles.length)
 assert.equal(activateUltimate(wait),'missile')
})

test('the missile bursts 15 seconds after its launch and hurts nobody',()=>{
 for(const hz of [30,120]){
  // An autopilot that never gives in keeps it busy until then.
  const r=hunt([60,-900,-950],raider),[q]=r.rivals,m=shoot(r)
  const end=r.time+15
  let last=0
  while(!m.burst&&r.time<end+1){
   // Hold it off, right behind the car.
   Object.assign(m,{since:r.time,s:q.s-9});m.seen=q.s
   q.heading=q.course=road(q.s).angle;q.ultimateAt=1e9
   last=r.time
   step(r,0,1/hz)
  }
  assert.ok(m.burst&&!m.hit&&Math.abs(m.burst-end)<=1/hz+1e-9,String(m.burst-end))
  assert.ok(Math.abs(gap(q,m))<12)
  chase(r,2)
  assert.ok(!r.missiles.length&&r.cars.every(c=>!c.respawnAt))
 }
 // The time runs from the launch, not from the first tap, and goes on after the ultimate.
 const r=hunt([60,-900,-950]),p=r.player
 activateUltimate(r)
 chase(r,10)
 activateUltimate(r)
 const [m]=r.missiles
 assert.ok(Math.abs(m.end-r.time-15)<1e-9&&m.end>p.ultimateEnd+9)
})

test('a rival’s missile hunts the player, who sees the warning from the launch to the hit',()=>{
 const {r,p,c}=rival(hotrod,{})
 shoot(r,c)
 const start=r.time
 assert.equal(r.missiles[0].target,p)
 for(let i=0;i<4*120&&!p.respawnAt;i++)step(r,0,1/120)
 assert.ok(p.respawnAt>0&&p.wreckedAt>start+.6&&p.wreckedAt<start+3)
 // The glow asks for a missile with the player in its sights.
 assert.match(html,/r\.missiles\.find\(m=>m\.target===p&&!m\.burst\)/)
})

// A violet car with a charged ultimate among four rivals who think for themselves.
function convoy(run,spot={}){
 let seed=run*7919+17
 const random=()=>(seed=seed*16807%2147483647)/2147483647
 const r=newRace(run+1),start=random()*lapLength,others=[coupe,halo,truck,turtle,cloud].sort(()=>random()-.5)
 r.time=60
 r.splits=[2]
 r.cars.forEach((c,i)=>{
  seat(c,i?others[i-1]:raider)
  // Nobody starts within five metres of anyone else.
  const s=start+(i?[-22,16,45,70][i-1]+8*random():0),angle=road(s).angle
  Object.assign(c,{s,x:random()*8-4,v:45+random()*15,heading:angle,course:angle,view:angle,ultimateAt:i?60+random()*12:0})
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

// Steer car C along LANE without any thought for the others.
function keepTo(c,lane){
 const v=Math.max(c.v,5),t=road(c.s),k=road(c.s+.25*v).k,swing=Math.min(v/11,1.3-.66*v/60)
 const want=t.angle+Math.max(-.12,Math.min(.12,(lane-c.x)/(1.4*v))),off=want-c.course
 return Math.max(-1,Math.min(1,k*v/swing+5*Math.atan2(Math.sin(off),Math.cos(off))-.2*(c.yaw-t.k*v)))
}
// The violet car drives itself through a convoy. Returns what became of it.
function escort(r,each=()=>{}){
 const p=r.player,met=new Set(),behind=new Set(),told={met,passed:0,touched:false,scraped:false,wide:false,wrecked:false}
 activateUltimate(r)
 while(onAutopilot(p)){
  each()
  step(r,0,1/120)
  if(r.rivals.some((_,i)=>r.contacts[i+1]>0))told.touched=true
  if(p.blocked||p.bump&&!told.touched)told.scraped=true
  if(Math.abs(p.x)>=6.6)told.wide=true
  if(p.respawnAt){told.wrecked=true;break}
  r.rivals.forEach((c,i)=>{
   if(Math.abs(gap(c,p))<6&&!c.respawnAt)met.add(c.model)
   if(gap(c,p)>4.5)behind.add(i)
   else if(gap(c,p)<-4.5&&behind.delete(i))told.passed++
  })
 }
 return told
}

const convoys=[...Array(12).keys(),42,118]
test('the autopilot never touches a car that keeps its lane, nor the rail, nor leaves the road, in any part of the lap',()=>{
 // Over many more convoys than these, one in eighty ends in a light touch, when the
 // car is still sliding as the gap closes.
 const met=new Set()
 let passed=0
 for(const run of convoys){
  const r=convoy(run),p=r.player,lanes=r.rivals.map(c=>c.x)
  r.rivals.forEach(c=>{script(c);c.ultimateAt=1e9})
  const told=escort(r,()=>r.rivals.forEach((c,i)=>{c.input.turn=keepTo(c,lanes[i])}))
  assert.ok(!told.touched&&!told.scraped&&!told.wide&&!told.wrecked,`run ${run}: ${JSON.stringify(told)}`)
  // The driver gets the car back in the middle of the road, pointing along it.
  assert.ok(Math.abs(p.x)<4&&Math.abs(p.course-road(p.s).angle)<.15,`run ${run} hands over`)
  for(const model of told.met)met.add(model)
  passed+=told.passed
 }
 assert.deepEqual(met,new Set([coupe,halo,truck,turtle,cloud]))
 assert.ok(passed>14,`passed ${passed}`)
})

test('the autopilot finds its way through rivals that change their minds, and rarely brushes one',()=>{
 // It can see where they are going, but never what they are about to do. In the last
 // two, a coupe catches fire the moment the car has passed it. Somebody who changes lanes
 // next to it can push it over the edge of the road for a moment, short of the rail.
 let touched=0,scraped=0,wide=0,passed=0
 for(const run of convoys){
  const told=escort(convoy(run))
  touched+=told.touched;scraped+=told.scraped;passed+=told.passed
  if(told.wide&&!told.touched)wide++
 }
 assert.ok(touched<=2,`touched somebody in ${touched} of ${convoys.length}`)
 assert.ok(scraped<=1,`scraped along in ${scraped} of ${convoys.length}`)
 assert.ok(wide<=1,`left the road in ${wide} of ${convoys.length}`)
 assert.ok(passed>14,`passed ${passed}`)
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

test('the autopilot dodges the missile, which drops back, comes again and catches up in the end',()=>{
 // It comes from behind, at different distances, on bends and straights, whoever drives.
 const dodges=[]
 for(const [player,s] of [[true,400],[true,1500],[false,2100],[false,3000]])for(const away of [9,30,70]){
  const r=newRace(),p=r.player,[q,front,spare]=r.rivals,[violet,blue]=player?[p,q]:[q,p],what=`${player} ${s} ${away}`
  // Without bubbles the others stay out of it.
  r.time=60;r.bubbles=[]
  seat(violet,raider);seat(blue,hotrod);seat(front,truck);seat(spare,gray)
  for(const [c,at,x] of [[violet,s,1],[blue,s-away,-1],[front,s+130,-3],[spare,s-400,0]]){
   place(c,at,x,55);c.ultimateAt=1e9
  }
  violet.ultimateAt=blue.ultimateAt=0
  activateUltimate(r,violet)
  const m=shoot(r,blue)
  assert.equal(m.target,violet)
  let last={misses:0,line:null},back=0
  while(onAutopilot(violet)&&!violet.respawnAt){
   const was=gap(violet,m)
   step(r,0,1/120)
   if(violet.respawnAt)break
   assert.ok(m.target===violet&&!m.burst,what)
   // It never jumps, and it holds its line for less time after every miss.
   assert.ok(Math.abs(gap(violet,m)-was)<2.1,what)
   if(m.line!==null&&last.line===null)assert.ok(Math.abs(m.due-r.time-sidestep[Math.min(m.misses,2)])<1/60,what)
   if(m.misses>last.misses){assert.ok(clearOf(violet,last.line)>-.1,what);back=0}
   if(m.misses)back=Math.max(back,gap(violet,m))
   last={misses:m.misses,line:m.line}
  }
  assert.ok(last.misses>0&&back>6&&violet.respawnAt&&!front.respawnAt,what)
  dodges.push(last.misses)
 }
 assert.ok(dodges.filter(n=>n>1).length>=9,String(dodges))
})

test('a missile that has missed hits the car as soon as its autopilot is off',()=>{
 const r=hunt([40,-900,-950],raider),[q]=r.rivals
 Object.assign(q,{ultimateAt:0});activateUltimate(r,q)
 const m=shoot(r)
 until(r,()=>m.misses>0,10)
 assert.ok(onAutopilot(q)&&!q.respawnAt)
 q.ultimateEnd=r.time+.01
 until(r,()=>q.respawnAt>0,4)
 assert.ok(m.misses===1&&m.line===null)
})

test('the autopilot sees neither a teleport coming nor a ghost, and both can destroy it',()=>{
 // It drives just as it would if the other car were not there at all.
 const path=setup=>{
  const r=newRace(),p=r.player,[q]=r.rivals
  r.time=60;r.cars.length=2;r.rivals.length=1;script(q)
  seat(p,raider);place(p,1500,1,60);p.ultimateAt=0
  setup(r,p,q)
  activateUltimate(r)
  const seen=[]
  for(let i=0;i<70;i++){step(r,0,1/120);seen.push(p.x,p.s,p.v)}
  return {r,p,q,seen}
 }
 const alone=path((r,p,q)=>{seat(q,truck);place(q,p.s-800,0,0);q.ultimateAt=1e9}).seen
 // This one is about to land right on top of it.
 const jump=path((r,p,q)=>{
  seat(q,halo);place(q,p.s-teleportDistance,p.x,p.v)
  q.ultimateAt=0
  activateUltimate(r,q);q.ultimateStart=r.time-.4
 })
 assert.deepEqual(jump.seen,alone)
 assert.ok(jump.q.canTeleport)
 Object.assign(jump.q,{s:jump.p.s-teleportDistance,x:jump.p.x,heading:road(jump.p.s-teleportDistance).angle,course:road(jump.p.s-teleportDistance).angle})
 assert.equal(activateUltimate(jump.r,jump.q),'teleport')
 assert.ok(jump.p.respawnAt&&!jump.q.respawnAt)
 // This one is about to turn solid inside it.
 const spook=path((r,p,q)=>{
  seat(q,cloud);place(q,p.s+3,p.x,p.v)
  q.ultimateAt=0;activateUltimate(r,q);q.ultimateEnd=r.time+.7
 })
 assert.deepEqual(spook.seen,alone)
 while(spook.q.ghost){place(spook.q,spook.p.s+1,spook.p.x,spook.p.v);step(spook.r,0,1/120)}
 assert.ok(spook.p.respawnAt&&!spook.q.respawnAt)
})

test('the sword ends an autopilot whether it lands before or after it starts',()=>{
 for(const first of [true,false]){
  const it=duel(raider),{r,me,q}=it
  if(first)answer(it)
  plant(it)
  if(!first){until(r,()=>r.sword.holder);answer(it)}
  // It cannot get out of the way of this one.
  Object.assign(q,{plan:{lane:q.x,brake:0,side:0,swerve:0},think:1e9})
  assert.ok(onAutopilot(q))
  until(r,()=>r.sword.stuck)
  assert.equal(r.sword.holder,q)
  assert.ok(!onAutopilot(q)&&!q.ultimateEnd&&!q.respawnAt&&Math.abs(cooldownLeft(r,q)-60)<1e-9)
 }
})

test('the plans of the autopilot change nothing for real, not even through a sword in a roof far away',()=>{
 // The violet car has traffic to think about. A long way off, a sword is about to go
 // through the roof of the black car, the coupe, the box car, the gray car or the hot rod.
 for(const model of [halo,coupe,box,gray,hotrod]){
  const r=traffic(50),[p,near,holder,by]=r.cars
  seat(p,raider);seat(near,truck);seat(holder,model);seat(by,clock)
  for(const c of [p,holder,by])c.ultimateAt=60
  place(p,300,0,50);place(near,314,0,50);place(holder,1200,0,50);place(by,1250,0,50)
  for(const c of [p,holder,by])activateUltimate(r,c)
  r.sword={by,s:holder.s,x:holder.x,turn:0,born:r.time-1,holder,takenAt:r.time,stuck:false,spent:false,goneAt:0,across:0,along:0}
  const from=holder.s
  for(let i=0;i<120&&!holder.respawnAt;i++){
   const {s,v,ultimateEnd}=holder,struck=r.sword?.stuck
   step(r,0,1/120)
   if(!struck&&!r.sword?.stuck)assert.ok(Math.abs(holder.s-s-v/120)<.05&&holder.ultimateEnd===ultimateEnd,garage[model].name)
  }
  // The real sword does its work exactly once.
  if(model===halo)assert.ok(holder.s-from>15&&holder.s-from<45,`${holder.s-from}`)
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
 drive(r,1,1,120,false,true)
 assert.ok(!p.respawnAt&&onAutopilot(p))
 drive(r,2,1,120,false,true)
 assert.ok(!p.blocked&&p.v>25&&p.boost)
})

// The gray car leaking at 60 seconds, 100 metres down the road, and one rival out
// of the way halfway round the lap until the test puts it somewhere.
function spill(model=truck){
 const r=solo(100,0,50),c=solo(1800).player
 seat(r.player,gray);seat(c,model)
 Object.assign(c,{ultimateAt:Infinity})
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
  Object.assign(c,{x:0,input:{turn:.3},heading:road(c.s).angle,course:road(c.s).angle})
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

test('oil swaps left and right for the player, and changes nothing else about the way the car drives',()=>{
 function run(slick,turn){
  const r=solo(20,0,40),p=r.player
  r.time=60;p.slick=slick
  drive(r,.4,turn,120,true)
  // The tank has a test of its own.
  const {slick:_,oiled,fuel,spent,...rest}=p
  return rest
 }
 for(const turn of [-1,1])assert.deepEqual(run(65,turn),run(0,-turn))
 // A CPU gray car catches the player just the same.
 const {r,p,c}=rival(gray,{})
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

test('a puddle with two seconds left still works for five seconds',()=>{
 for(const left of [4,2,.1]){
  const {r,p,c}=spill(),[q]=r.puddles
  p.leaks=0
  drive(r,5-left)
  assert.ok(!q.holder&&Math.abs(q.end-r.time-left)<1e-9)
  place(c,q.s,q.x)
  step(r,0,1/120)
  assert.ok(q.holder===c&&Math.abs(c.slick-r.time-5)<1e-9&&q.end===c.slick)
  drive(r,5-1/120)
  assert.equal(steered(c,1,r.time),-1)
  step(r,0,1/120)
  assert.equal(steered(c,1,r.time),1)
 }
})

test('oil cuts the boost off and keeps the tank empty for as long as it swaps the steering',()=>{
 for(const [hz,held] of [[120,true],[120,false],[30,true]]){
  const r=solo(20,0,50),p=r.player
  r.time=60
  const go=(seconds,boost)=>{for(let i=0;i<Math.round(seconds*hz);i++)step(r,0,1/hz,false,boost)}
  go(.5,held)
  assert.ok(p.boost===held&&p.fuel>.7)
  p.slick=r.time+5
  // The boost stops at once and the meter runs down quickly rather than jumping.
  step(r,0,1/hz,false,held)
  assert.ok(!p.boost&&p.spent&&p.fuel>.6)
  go(.4,held)
  assert.equal(p.fuel,0)
  while(steered(p,1,r.time)<0){
   assert.ok(!p.boost&&p.spent&&p.fuel===0)
   // Neither holding the button nor a new press brings it back.
   step(r,0,1/hz,false,Math.floor(r.time*4)%2>0)
  }
  assert.ok(Math.abs(r.time-65.5)<1/hz+1e-9)
  // Then it refills as after any empty tank.
  go(refill-.1,false)
  assert.ok(p.spent&&p.fuel>.9)
  go(.2,false)
  assert.ok(!p.spent&&p.fuel===1)
  step(r,0,1/hz,false,true)
  assert.ok(p.boost)
 }
})

test('oil that comes off at once leaves the tank alone, and the autopilot keeps its boost',()=>{
 for(const model of [coupe,turtle]){
  const {r,p,c}=spill(model),[q]=r.puddles
  p.leaks=0
  drive(r,.5)
  c.ultimateAt=0;activateUltimate(r,c)
  place(c,q.s,q.x)
  drive(r,.2)
  assert.ok((q.holder===c||!r.puddles.includes(q))&&c.fuel===1&&!c.spent)
 }
 // Oil stays on its tyres, so the driver gets it back together with the swapped steering.
 const r=solo(300,0,55),p=r.player
 seat(p,raider)
 r.time=60;p.slick=64
 activateUltimate(r)
 p.ultimateEnd=62
 drive(r,1)
 assert.ok(p.boost&&p.fuel>.5)
 drive(r,1.5)
 assert.ok(!onAutopilot(p)&&!p.boost&&p.fuel===0&&p.spent)
 drive(r,2)
 assert.ok(p.fuel>0)
 // A gray car that slides on its own oil loses its boost as well.
 const it=stab(gray)
 it.q.leaks=0;answer(it)
 assert.ok(it.q.slick>it.r.time)
 drive(it.r,.5)
 assert.ok(it.q.fuel===0&&it.q.spent)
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
  const [side,back,front]=[c.hitbox.tread.map(p=>Math.abs(p[0])),c.hitbox.tread.map(p=>-p[1]),c.hitbox.tread.map(p=>p[1])].map(l=>Math.max(...l)+.03)
  for(let a=-side;a<side&&!found;a+=.02)for(let b=-back;b<front&&!found;b+=.02){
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
  if(car.hover)continue
  const xs=car.hitbox.tread.map(p=>p[0]),zs=car.hitbox.tread.map(p=>p[1]),tyres=car.wheels.filter(w=>!w.still)
  assert.ok(Math.max(...xs)<=car.hitbox.wide+1e-9&&Math.max(...xs)>Math.max(...tyres.map(w=>w.x)))
  // A little past the hubs, where the tyres touch the road, but short of the bumpers.
  const hubs=tyres.map(w=>w.z),ends=[Math.min(...zs)-Math.min(...hubs),Math.max(...zs)-Math.max(...hubs)]
  assert.ok(ends[0]<-.05&&ends[0]>-.2&&ends[1]>.05&&ends[1]<.2,car.name)
  for(const p of car.hitbox.tread)for(const q of car.hitbox.tread)assert.ok((q[0]-p[0])*p[2]+(q[1]-p[1])*p[3]<1e-9)
 }
})

test('the tusked truck stands on six equal wheels, steers with the front two and has no antennas',()=>{
 const car=garage[tusker],{wheels}=car,at=(meshes,axis)=>meshes.flatMap(({data})=>Array.from({length:data.length/7},(_,i)=>data[i*7+axis]))
 assert.equal(wheels.length,6)
 // Three pairs, each level and just as far out on both sides.
 const rows=[0,2,4].map(i=>wheels.slice(i,i+2))
 for(const [a,b] of rows)assert.ok(a.z===b.z&&a.x===-b.x&&a.front===b.front)
 assert.ok(rows[0][0].z>rows[1][0].z+1.9&&rows[1][0].z>rows[2][0].z)
 assert.deepEqual(rows.map(([w])=>w.front),[true,false,false])
 for(const w of wheels)assert.ok(Math.abs(at([w.mesh],1).reduce((a,b)=>Math.min(a,b)))<.03)
 // The tusks reach further ahead than the face, and nothing at the back stands above the roof.
 const reach=m=>at([m],2).reduce((a,b)=>Math.max(a,b))
 assert.ok(reach(car.shell)>reach(car.nose)&&Math.abs(nose(tusker)-reach(car.shell))<.01)
 const {data}=car.shell,rear=[...at([car.tail],1)]
 for(let i=0;i<data.length;i+=7)if(data[i+2]<-1)rear.push(data[i+1])
 assert.ok(Math.max(...rear)<car.crown[0])
})

// The tusked truck right behind a car of the given MODEL with its tusks out, or next to it.
function charge(model,{x=0,ds=null,v=50,active=true,player=true}={}){
 const r=traffic(),c=r.rivals[0],[ram,q]=player?[r.player,c]:[c,r.player]
 r.cars.length=2;r.rivals.length=1
 seat(ram,tusker);seat(q,model)
 ram.ultimateAt=60;q.ultimateAt=1e9
 place(q,300,0,40);place(ram,300-(ds??nose(tusker)+tail(model)+.3),x,v)
 if(active)assert.equal(activateUltimate(r,ram),'boost')
 return {r,ram,q}
}

test('a rival that the tusked truck hits from behind spins round once, as after a shopping cart',()=>{
 for(const player of [true,false])for(const model of garage.keys())for(const x of [0,1]){
  const {r,ram,q}=charge(model,{player,x}),what=`${garage[model].name} ${x}`
  let spins=0,was=0,back=false,front=false
  for(let i=0;i<3*120;i++){
   // It keeps pushing all the time, also while the other car is side on, and after that.
   if(q.spin)place(ram,q.s-nose(tusker)-.8,q.x,60)
   else if(spins)place(ram,q.s-nose(tusker)-tail(model)+.3,q.x,60)
   step(r,0,1/120)
   if(q.spin&&!was){spins++;assert.equal(ram.ramHitAt,r.time)}
   // Halfway through it faces the way that it came from.
   const way=Math.cos(q.heading-q.course);back||=way<-.98
   if(was&&!q.spin)front=way>.98
   was=q.spin
   assert.ok(!ram.spin,what)
  }
  assert.ok(spins===1&&back&&front,`${what} ${spins}`)
  assert.ok(!q.respawnAt&&!ram.respawnAt&&ram.ultimateEnd,what)
 }
 // As long as it takes after a cart. The next hit is a new one.
 const {r,ram,q}=charge(gray);until(r,()=>q.spin)
 assert.equal(q.spin,spinning)
 place(ram,200,0,40);until(r,()=>!q.spin);drive(r,.5)
 place(ram,q.s-nose(tusker)-tail(gray)-.3,q.x,66)
 until(r,()=>q.spin)
})

test('the tusks do nothing from the side, from the front or without the ultimate',()=>{
 // Until a moment after they touch. Later it may drop back and hit the tail after all.
 const meets=(it,each=()=>{})=>{
  let spun=false,met=0
  for(let i=0;i<120&&met<12;i++){each(it);step(it.r,0,1/120);spun||=!!(it.q.spin||it.ram.spin);if(Object.keys(it.r.contacts).length)met++}
  assert.ok(met);return spun
 }
 assert.ok(!meets(charge(gray,{active:false})))
 for(const model of garage.keys())for(const side of [-1,1]){
  // It drives into the flank of a car next to it, wherever that is.
  for(const ds of [-1.5,0,1.5]){
   const it=charge(model,{ds,x:side*(wide(tusker)+wide(model)+.3),v:40});it.ram.v=it.q.v
   assert.ok(!meets(it,({ram})=>{ram.heading=ram.course=road(ram.s).angle-side*.15}),`${garage[model].name} ${ds} ${side}`)
  }
 }
 // Somebody runs into the back of it instead.
 const back=charge(gray,{ds:-(tail(tusker)+nose(gray)+.3),v:30});back.q.v=60
 assert.ok(!meets(back))
 // After the ultimate it is an ordinary truck again.
 const late=charge(gray);late.ram.ultimateEnd=late.r.time+1/240
 assert.ok(!meets(late)&&!late.ram.tusks)
})

test('a shield, a ghost and a blinking car are safe from the tusks, and a fire destroys the truck',()=>{
 const run=it=>{let spun=false;for(let i=0;i<120;i++){step(it.r,0,1/120);spun||=!!it.q.spin}return spun}
 for(const model of [turtle,cloud]){
  const it=charge(model,{ds:9,v:60});it.q.ultimateAt=0;activateUltimate(it.r,it.q)
  assert.ok(!run(it)&&!it.ram.respawnAt,garage[model].name)
 }
 const blink=charge(gray);blink.q.blinkEnd=blink.r.time+3
 assert.ok(!run(blink))
 const hot=charge(coupe);hot.q.ultimateAt=0;activateUltimate(hot.r,hot.q)
 until(hot.r,()=>hot.ram.respawnAt)
 assert.ok(!hot.q.spin&&!hot.q.respawnAt)
})

test('the clock car flies without wheels, level with the cars around it',()=>{
 const flying=named('flying clock car'),car=garage[flying],rolling=garage.filter(c=>c!==car)
 assert.ok(rolling.every(c=>c.wheels.length>=4&&!c.hover))
 assert.equal(car.wheels.length,0)
 const bounds=(c,axis)=>{
  const all=[c.shell,c.nose,c.tail,c.hood,c.belly,...c.wheels.map(w=>w.mesh)].flatMap(({data})=>Array.from({length:data.length/7},(_,i)=>data[i*7+axis]))
  return [all.reduce((a,b)=>Math.min(a,b)),all.reduce((a,b)=>Math.max(a,b))]
 }
 // There is air under all of it, even when it dips, while every tyre is down.
 const dip=+/c\.float=.*?\?(\.\d+)\*sin/.exec(html)[1]
 assert.ok(bounds(car,1)[0]-dip>.12&&bounds(car,1)[0]<.25)
 // Its body is no higher off the road than the bodies of the others.
 const middle=c=>{const {data}=c.shell;let sum=0;for(let i=1;i<data.length;i+=7)sum+=data[i];return sum/(data.length/7)}
 assert.ok(bounds(car,1)[1]<Math.max(...rolling.map(c=>bounds(c,1)[1])))
 assert.ok(middle(car)>Math.min(...rolling.map(middle))&&middle(car)<Math.max(...rolling.map(middle)))
 // The road under its hull counts as the patch it stands on.
 const {tread,wide:side}=car.hitbox,xs=tread.map(p=>p[0]),zs=tread.map(p=>p[1])
 assert.ok(Math.max(...xs)>.6&&Math.max(...xs)<side&&Math.max(...zs)<nose(flying)&&-Math.min(...zs)<tail(flying))
 for(const p of tread)for(const q of tread)assert.ok((q[0]-p[0])*p[2]+(q[1]-p[1])*p[3]<1e-9)
 // It meets the others head on like any car, so none can slip beneath it.
 for(const i of garage.keys())assert.ok(touch(flying,i,{s:1})&&touch(i,flying,{s:1}),garage[i].name)
 // It pulls away and corners just like the rest.
 const lap=model=>{
  const r=newRace();r.rivals=[];r.cars=[r.player];seat(r.player,model);drive(r,4);drive(r,6)
  const {s,x,v}=r.player;return [s,x,v]
 }
 assert.deepEqual(lap(flying),lap(named('red coupe')))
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
 Object.assign(blaze,{ultimateEnd:90,s:spook.c.s-nose(coupe)-tail(cloud)-.005,x:spook.c.x})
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
   c.ultimateAt=0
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

// The clock car in the player's hands, 25 metres behind another car.
function duel(other,{s=20,ahead=25,v=40}={}){
 const r=solo(s,0,v),me=r.player,q=solo(s+ahead,0,v).player
 seat(me,clock);seat(q,other)
 Object.assign(q,{ultimateAt:1e9})
 r.cars.push(q);r.rivals.push(q)
 r.time=100
 return {r,me,q}
}
// Plant the sword right in front of a rival's bumper.
function plant({r,me,q}){
 assert.equal(activateUltimate(r,me),'boost')
 step(r,0,1/120)
 assert.equal(activateUltimate(r,me),'sword')
 r.sword.x=q.x;r.sword.s=q.s+nose(q.model)+.5+q.v*landing
}
function until(r,test,most=2){
 for(let i=0;!test();i++){assert.ok(i<most*240,'still waiting');step(r,0,1/240)}
}
// The rival drives into it and has it in the roof.
function stab(other,spot){
 const it=duel(other,spot);plant(it)
 until(it.r,()=>it.r.sword.stuck)
 assert.equal(it.r.sword.holder,it.q)
 return it
}
// The driver of the other car takes their ultimate now.
function answer({r,q}){q.ultimateAt=0;return activateUltimate(r,q)}

test('the sword is straight, the same on both sides, and fits every roof',()=>{
 const {data}=garage.sword.shell,points=Array.from({length:data.length/7},(_,i)=>data.slice(i*7,i*7+3))
 for(const axis of [0,2])assert.ok(Math.abs(Math.max(...points.map(p=>p[axis]))+Math.min(...points.map(p=>p[axis])))<.002)
 for(const [height,x] of [[-2.01,.05],[-1.5,.2],[-.8,.2]]){
  const cut=points.filter(p=>Math.abs(p[1]-height)<.13).map(p=>p[0])
  assert.ok(Math.abs(Math.max(...cut)+Math.min(...cut))<.002&&Math.max(...cut)<x)
 }
 // Half of it is above the road.
 const ys=points.map(p=>p[1])
 assert.ok(Math.abs(Math.max(...ys)+Math.min(...ys))<.1&&Math.max(...ys)>2)
 for(const car of garage)assert.ok(car.crown[0]>1.2&&car.crown[0]<=car.height+.03,car.name)
})

test('the yellow circle rides ahead of the next racer, and one more tap plants the sword in it',()=>{
 const {r,me,q}=duel(gray),far=solo(120,2,40).player
 seat(far,truck);Object.assign(far,{ultimateAt:1e9});r.cars.push(far);r.rivals.push(far)
 assert.equal(activateUltimate(r),'boost')
 assert.ok(me.canPlant&&!r.sword)
 drive(r,.5)
 const spot=aim(r,me)
 assert.equal(spot.car,q)
 assert.ok(spot.s>q.s+nose(gray)+2&&spot.s<q.s+25&&Math.abs(spot.x-q.x)<.1)
 // Whoever is next up the road counts, on any lap, but not a car that has finished.
 q.s+=lapLength;assert.equal(aim(r,me).car,q);q.s-=lapLength
 q.finishTime=1;assert.equal(aim(r,me).car,far);q.finishTime=null
 assert.equal(activateUltimate(r),'sword')
 assert.ok(Math.abs(r.sword.s-spot.s)<1e-6&&Math.abs(r.sword.x-spot.x)<1e-6&&!r.sword.holder&&!me.canPlant)
 assert.ok(!activateUltimate(r))
 // An unused circle is simply gone at the end.
 const idle=duel(gray);activateUltimate(idle.r);drive(idle.r,15.1)
 assert.ok(!idle.me.canPlant&&!idle.r.sword&&Math.abs(cooldownLeft(idle.r)-59.9)<.02)
})

test('with nobody in front the sword goes into its own roof and the ultimate lasts 15 seconds longer',()=>{
 const {r,me,q}=duel(gray,{ahead:-20})
 activateUltimate(r)
 assert.equal(aim(r,me).car,me)
 const end=me.ultimateEnd
 activateUltimate(r)
 assert.ok(r.sword.holder===me&&me.ultimateEnd===end+15&&reward===15)
 drive(r,plunge+.1)
 assert.ok(r.sword.stuck&&!pierced(r,me)&&!me.respawnAt&&me.ultimateEnd)
 // The sword stays in for as long, and then the charge takes its usual time.
 while(me.ultimateEnd){assert.ok(!r.sword.goneAt);step(r,0,1/120)}
 assert.ok(Math.abs(r.time-130)<.02&&Math.abs(cooldownLeft(r)-60)<.02)
 assert.ok(r.sword.goneAt)
 drive(r,vanishing+.1)
 assert.ok(!r.sword)
})

test('a rival takes the sword along and it goes through the roof a moment later',()=>{
 const it=duel(truck),{r,me,q}=it
 plant(it)
 step(r,0,landing/2)
 assert.ok(!r.sword.holder,'still coming down')
 until(r,()=>r.sword.holder)
 assert.equal(r.sword.holder,q)
 const at=r.time
 until(r,()=>pierced(r,q))
 assert.ok(Math.abs(r.time-at-pull)<.01&&!q.respawnAt&&!q.ultimateEnd)
 // It stays there until the ultimate of the clock car is over.
 while(me.ultimateEnd){assert.ok(!r.sword.goneAt);step(r,0,1/120)}
 assert.ok(r.sword.goneAt&&!pierced(r,q))
 answer(it)
 assert.ok(!inBloom(r,q),'the ultimate works again')
})

test('the clock car and a ghost drive through the sword, and a shield takes it along but it vanishes at once',()=>{
 const own=duel(gray);plant(own)
 Object.assign(own.r.sword,{s:own.me.s+8,x:0})
 drive(own.r,1)
 assert.ok(own.me.s>own.r.sword.s+5&&!own.r.sword.holder&&!own.r.sword.goneAt)
 const spook=duel(cloud);answer(spook);plant(spook)
 drive(spook.r,1)
 assert.ok(spook.q.s>spook.r.sword.s+5&&!spook.r.sword.holder&&!spook.r.sword.goneAt)
 const shell=duel(turtle);answer(shell);plant(shell)
 until(shell.r,()=>shell.r.sword.goneAt)
 const {sword}=shell.r
 assert.ok(sword.holder===shell.q&&sword.goneAt===sword.takenAt&&sword.goneAt===shell.r.time&&shielded(shell.r,shell.q))
 assert.ok(sword.along>1.5,'at the edge of the shield')
 // It is gone in a blink and never gets to the roof.
 const end=shell.q.ultimateEnd
 drive(shell.r,.15)
 assert.ok(!shell.r.sword&&!sword.stuck&&shell.q.ultimateEnd===end&&!shell.q.respawnAt)
})

test('with the sword in its roof the red coupe blows itself up, and so does the hot rod',()=>{
 const it=stab(coupe),{r,me,q}=it
 me.s=q.s-nose(clock)-tail(coupe)-.005;me.v=q.v
 assert.equal(answer(it),'backfire')
 assert.ok(q.respawnAt&&!me.respawnAt&&!q.ultimateEnd&&Math.abs(cooldownLeft(r,q)-60)<1e-9)
 assert.ok(r.sword.goneAt)
 // The same goes for one that is burning as it takes the sword.
 const hot=duel(coupe);answer(hot);plant(hot)
 until(hot.r,()=>hot.r.sword.holder)
 assert.ok(!hot.q.respawnAt)
 until(hot.r,()=>hot.q.respawnAt)
 assert.ok(!hot.q.ultimateEnd&&!onFire(hot.r,hot.q))
 // The missile goes off inside its own car, and never comes out.
 const blue=stab(hotrod)
 drive(blue.r,.5)
 assert.ok(!blue.q.respawnAt)
 assert.equal(answer(blue),'backfire')
 assert.ok(blue.q.respawnAt&&!blue.me.respawnAt&&!blue.q.ultimateEnd&&!blue.q.armed&&!blue.r.missiles.length)
 drive(blue.r,3)
 assert.ok(!blue.q.respawnAt&&!blue.r.missiles.length)
 // The same goes for one that is still in the car as the sword arrives.
 const kept=duel(hotrod);plant(kept)
 until(kept.r,()=>kept.r.sword.holder)
 assert.ok(answer(kept)==='boost'&&kept.q.armed)
 until(kept.r,()=>kept.q.respawnAt)
 assert.ok(!kept.q.armed&&!kept.q.ultimateEnd&&!kept.r.missiles.length&&!kept.me.respawnAt)
 // One that is on its way burns out before it gets there.
 const late=duel(hotrod),away=solo(late.q.s+80,0,40).player
 seat(away,truck);Object.assign(away,{ultimateAt:1e9})
 late.r.cars.push(away);late.r.rivals.push(away);plant(late)
 until(late.r,()=>late.r.sword.takenAt&&late.r.sword.holder&&late.r.time-late.r.sword.takenAt>pull-.3)
 assert.equal(answer(late),'boost')
 assert.equal(activateUltimate(late.r,late.q),'missile')
 const [m]=late.r.missiles
 assert.equal(m.target,away)
 until(late.r,()=>late.q.respawnAt)
 assert.ok(m.burst&&!m.hit&&!late.q.ultimateEnd)
 drive(late.r,1)
 assert.ok(!late.r.missiles.length&&!away.respawnAt)
})

test('the sword sends the black car backwards, once, and into whatever is there',()=>{
 const it=stab(halo,{s:400}),{r,me,q}=it,far=road(q.s).angle-q.heading,x=q.x,s=q.s
 me.s=q.s-60
 assert.equal(answer(it),'backfire')
 assert.ok(Math.abs(s-q.s-30)<1e-9&&q.x===x&&Math.abs(road(q.s).angle-q.heading-far)<1e-9)
 assert.ok(!q.canTeleport&&q.ultimateEnd&&q.warpedAt===r.time)
 assert.ok(!activateUltimate(r,q))
 const back=q.s
 drive(r,.5)
 assert.ok(q.s>back+15&&!pierced(r,q))
 const tight=stab(halo)
 tight.me.s=tight.q.s-30
 const at=tight.q.s
 answer(tight)
 assert.ok(Math.abs(at-tight.q.s-30)<1e-9&&tight.me.respawnAt&&!tight.q.respawnAt)
})

test('the sword turns flowers, oil and the drain on their owners and nobody else',()=>{
 const pink=stab(truck)
 pink.me.s=pink.q.s-6;answer(pink)
 assert.ok(inBloom(pink.r,pink.q)&&!inBloom(pink.r,pink.me))
 const oily=stab(gray),{r,q}=oily
 answer(oily)
 const end=Math.min(q.ultimateEnd,oily.me.ultimateEnd)
 assert.ok(q.slick===end&&r.puddles.length===1&&r.puddles[0].holder===q)
 assert.equal(game.steered(q,1,r.time),-1)
 while(r.time<end-.05){assert.ok(q.slick>r.time&&r.puddles.length===1);q.x=0;step(r,0,1/120)}
 drive(r,.1)
 assert.ok(!(q.slick>r.time))
 const brown=stab(box);brown.me.s=brown.q.s-6;answer(brown)
 const left=brown.q.ultimateEnd,mine=brown.me.ultimateEnd
 assert.ok(inDrain(brown.r,brown.q)&&!inDrain(brown.r,brown.me))
 drive(brown.r,1.1)
 assert.ok(Math.abs(brown.q.ultimateEnd-left+5)<1e-9&&brown.me.ultimateEnd===mine)
 // It goes down until there is nothing left.
 while(brown.q.ultimateEnd){brown.me.s=brown.q.s-6;brown.me.x=brown.q.x;step(brown.r,0,1/120)}
 assert.ok(brown.r.time<103.5+pull&&cooldownLeft(brown.r,brown.q)>59.9&&!brown.r.sword.goneAt)
 // Seconds gained before the sword came are taken off as well.
 const full=stab(box);answer(full)
 full.q.ultimateEnd+=10;step(full.r,0,1/120)
 assert.ok(Math.abs(full.q.ultimateEnd-full.q.ultimateStart-15)<1e-9)
})

test('the sword ends an autopilot, and disappears from a ghost or a shield',()=>{
 const it=stab(raider),{r,q}=it,v=q.v
 answer(it)
 assert.ok(!q.ultimateEnd&&!onAutopilot(q)&&Math.abs(cooldownLeft(r,q)-60)<1e-9&&Math.abs(q.v-v)<1e-9&&!q.respawnAt)
 for(const other of [turtle,cloud]){
  const it=stab(other)
  assert.equal(answer(it),'backfire')
  step(it.r,0,1/120)
  assert.ok(it.r.sword.goneAt&&it.q.ultimateEnd&&(it.q.ghost||shielded(it.r,it.q)))
  drive(it.r,vanishing+.1)
  assert.ok(!it.r.sword&&it.q.ultimateEnd)
 }
})

test('with the sword in its roof the tusked truck spins round itself, and rams nobody after that',()=>{
 const it=stab(tusker),{r,me,q}=it
 assert.ok(!q.spin)
 assert.equal(answer(it),'backfire')
 assert.ok(q.spin===spinning&&!me.spin&&!q.respawnAt&&!pierced(r,q))
 // It happens only once, and the extra speed is still its own.
 let spins=1,was=q.spin
 for(let i=0;i<4*120;i++){step(r,0,1/120);if(q.spin&&!was)spins++;was=q.spin}
 assert.ok(spins===1&&!q.spin&&q.ultimateEnd>r.time&&!q.tusks)
 const other=solo(q.s+nose(tusker)+tail(gray)+.3,q.x,30).player
 seat(other,gray);r.cars.push(other);r.rivals.push(other)
 for(let i=0;i<120;i++){step(r,0,1/120);assert.ok(!other.spin)}
 assert.ok(Object.keys(r.contacts).length)
 // The same goes for one that has its tusks out already as the sword arrives.
 const late=duel(tusker);answer(late);plant(late)
 until(late.r,()=>late.q.spin)
 assert.ok(late.r.sword.stuck&&!late.q.tusks&&late.q.ultimateEnd)
 // Its next ultimate is a new one.
 Object.assign(late.q,{spin:0,ultimateEnd:0,ultimateAt:0});late.r.sword=null
 assert.ok(activateUltimate(late.r,late.q)==='boost'&&late.q.tusks&&!late.q.spin)
})

test('a wreck loses the sword, and the clock car keeps its circle through one',()=>{
 const {r,q}=stab(gray)
 const blaze=solo(0,q.x,60).player
 seat(blaze,coupe)
 Object.assign(blaze,{ultimateEnd:r.time+9,s:q.s-nose(coupe)-tail(gray)-.005})
 r.cars.push(blaze);r.rivals.push(blaze)
 step(r,0,1/120)
 assert.ok(q.respawnAt&&r.sword.goneAt)
 const own=duel(gray);activateUltimate(own.r)
 Object.assign(own.me,{respawnAt:own.r.time+2,v:0})
 assert.ok(!activateUltimate(own.r))
 drive(own.r,2.1)
 assert.ok(!own.me.respawnAt&&own.me.canPlant)
 assert.equal(activateUltimate(own.r),'sword')
})

test('the violet car swerves round the sword',()=>{
 for(let i=0;i<8;i++){
  const {r,me,q}=duel(raider,{s:300+390*i,v:60})
  q.x=i%4-1.5
  for(const c of r.cars)c.heading=c.course=road(c.s).angle
  answer({r,q})
  for(let k=0;k<60;k++){step(r,0,1/60);me.s=q.s-25;me.x=0;me.heading=me.course=road(me.s).angle}
  activateUltimate(r);activateUltimate(r)
  for(let k=0;k<50;k++)step(r,0,1/60)
  assert.ok(!r.sword.holder)
 }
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

test('teleport passes traffic and always goes the whole way across the lap seam',()=>{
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
 assert.equal(p.s,lapLength+10)
 assert.equal(passed.s,lapLength-12)
 assert.equal(blocking.s,10)
 assert.ok(blocking.respawnAt===71&&!passed.respawnAt&&!otherLane.respawnAt&&!p.respawnAt)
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
    // A forced 360 turns the body, and a wreck can freeze it mid-spin.
    const direction=c.spin||c.respawnAt?c.course:c.heading
    assert.ok(Math.cos(direction-road(c.s).angle)>-.1)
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

// Puddles take their shapes from Math.random. The same seed pours the same ones,
// so a race that goes wrong goes wrong again on the next run.
function pour(seed,run){
 const {random}=Math
 Math.random=()=>{
  seed=seed+0x6d2b79f5|0
  let n=Math.imul(seed^seed>>>15,1|seed)
  n=n+Math.imul(n^n>>>7,61|n)^n
  return ((n^n>>>14)>>>0)/2**32
 }
 try{run()}finally{Math.random=random}
}

test('five-car races with every ultimate record three laps and finish with steering alone',()=>{
 const seen=new Set()
 let wrecks=0,caught=0,stabbed=0,spun=0
 // One line-up in which the burning coupe catches somebody, then every car in turn.
 const lineups=[[raider,gray,box,coupe,cloud],...garage.map((_,k)=>[k,k+1,k+2,k+3,k+4])]
 // Races with the gray car run over three sets of puddles. The last was picked for
 // a car that gets wedged between the rail and one that slid on oil.
 for(const [run,lineup] of lineups.entries())for(const puddles of lineup.some(k=>k%garage.length===gray)?[1,2,4]:[1])pour(puddles,()=>{
  const r=newRace(run+1),straight=r.cars.map(()=>0),fastest=r.cars.map(()=>0)
  brief(r,run%4)
  r.cars.forEach((c,i)=>seat(c,lineup[i]))
  for(let i=0;i<300*120&&!r.done;i++){
   const p=r.player,out=r.cars.map(c=>c.respawnAt),powered=r.cars.map(c=>!!c.ultimateEnd)
   const drift=p.x+.5*p.v*Math.sin(p.course-road(p.s).angle)
   step(r,Math.abs(drift)>1?-Math.sign(drift):0,1/120)
   r.cars.forEach((c,j)=>{
    // Boost and the ultimate stack for a rival exactly as they do for the player. The
    // speed that is left over when either ends runs off at the usual rate. An ultimate
    // that starts takes the speed the car has at that moment up with it.
    const bonus=c.ultimateEnd?1.1:1,most=onAutopilot(c)?topSpeed*1.15:(c.boost?boosted:topSpeed)*bonus
    if(c.ultimateEnd&&!powered[j])fastest[j]*=1.1
    fastest[j]=Math.max(most,fastest[j]-6*bonus/120)
    assert.ok(c.v>=0&&c.v<=fastest[j]+1e-9&&fastest[j]<=topSpeed*1.155+1e-9&&Math.abs(c.x)<wall-.9)
    // Oil sends a CPU car the wrong way, into the rail. It gets back out by itself.
    // A car that runs into another can be knocked round too, but only for a moment.
    if(c.slick>r.time)caught++
    // One that the tusks or the sword has sent round is back in line soon enough.
    const turned=c.spin?0:Math.abs(c.heading-road(c.s).angle)
    if(c.spin)spun++
    assert.ok(turned<1.6)
    if(turned<.6||c.slick&&r.time<=c.slick+3)straight[j]=r.time
    assert.ok(r.time-straight[j]<1,`${garage[c.model].name} stays turned`)
    if(c.ultimateEnd){assert.ok(c!==p&&c.ultimate&&r.time>60-1e-6);seen.add(c.model)}
    if(c.respawnAt&&!out[j])wrecks++
    if(pierced(r,c))stabbed++
    // Cars still racing never end up inside each other, however an ultimate ends.
    const solid=c=>!c.swallowed&&!c.ghost&&!c.respawnAt&&!c.blinkEnd&&c.finishTime===null
    if(solid(c))for(const q of r.cars.slice(j+1))if(solid(q))assert.ok(shared(c,q)<1e-3)
   })
  }
  assert.ok(r.done)
  assert.equal(r.splits.length,laps+1)
  assert.ok(r.splits.every((t,i)=>!i||t>r.splits[i-1]))
  assert.equal(r.clock,r.player.finishTime-r.splits[0])
  assert.ok(r.cars.every(c=>!c.ghost&&!c.blinkEnd)&&!r.sword&&!r.missiles.length)
 })
 assert.deepEqual(seen,new Set([coupe,halo,cloud,raider,gray,truck,turtle,box,hotrod,clock,tusker,gobbler]))
 assert.ok(wrecks>0&&caught>0&&stabbed>0&&spun>0)
})

test('Kumo closes at 3.6 km with a full vertical loop and separate entry and exit',()=>{
 const {loopStart,loopEnd}=game
 game.newRace({circuit:'kumo'})
 const start=road(0),a=road(loopStart),b=road(loopEnd),top=road((loopStart+loopEnd)/2)
 assert.equal(lapLength/topSpeed,60)
 let length=0
 for(let s=1;s<=lapLength;s++){
  const t=road(s),last=road(s-1),d=Math.hypot(t.x-last.x,t.z-last.z,t.h-last.h)
  assert.ok(Math.abs(1-d)<.001,'continuous at '+s)
  length+=d
 }
 assert.ok(Math.abs(lapLength-length)<.1)
 assert.ok(Math.abs(road(lapLength).angle-start.angle-2*Math.PI)<1e-8)
 assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>2*wall)
 assert.ok(top.h-a.h>100&&Math.abs(top.loop-Math.PI)<1e-8)
 for(const [part,angle] of [[.25,Math.PI/2],[.75,Math.PI*1.5],[.999,2*Math.PI]]){
  const t=road(loopStart+(loopEnd-loopStart)*part+lapLength)
  assert.ok(Math.abs(t.loop-angle)<.02)
 }
 // Returning to the other course restores its hills and direction.
 game.newRace()
 assert.equal(road(0).h,10)
 assert.equal(road(loopStart).loop,undefined)
})

test('on vertical pavement cars and their abilities stay separated along the surface',()=>{
 const r=game.newRace({circuit:'kumo'}),p=r.player,q=r.rivals[0]
 for(const c of r.cars)seat(c,coupe)
 r.time=0
 const s=game.loopStart+90
 place(p,s,0);place(q,s+16,0)
 assert.ok(Math.abs(road(p.s).z-road(q.s).z)<3)
 assert.equal(game.inCircle(r,p,q),false)
 step(r,0,1/120)
 assert.equal(Object.keys(r.contacts).length,0)
 place(q,s+3+lapLength,0)
 assert.ok(game.inCircle(r,p,q))
 step(r,0,1/120)
 assert.ok(Object.keys(r.contacts).length)
 game.newRace()
})

test('Kumo takes about a minute per clean lap and CPUs drive through the loop on all three laps',()=>{
 const r=game.newRace({circuit:'kumo',seed:1}),p=r.player
 r.cars.forEach(c=>{seat(c,coupe);c.ultimate=null})
 // Nobody can bump into the player, or its laps would not be clean.
 p.ghost=true
 // Follow the centre without boost and let the rivals choose their own lines.
 for(let i=0;i<210*120&&!r.done;i++){
  const t=road(p.s),ahead=road(p.s+.25*p.v)
  const steer=ahead.k*p.v/(1.3-.66*p.v/topSpeed)-5.5*(p.course-t.angle)-.096*p.x-.2*(p.yaw-t.k*p.v)
  step(r,Math.max(-1,Math.min(1,steer)),1/120)
  assert.ok(r.cars.every(c=>Number.isFinite(c.s)&&Math.abs(c.x)<wall))
 }
 assert.ok(r.done&&r.splits.length===laps+1)
 for(let i=1;i<=laps;i++){
  const seconds=r.splits[i]-r.splits[i-1]
  assert.ok(seconds>59&&seconds<(i===1?63:61),String(seconds))
 }
 assert.ok(r.rivals.every(c=>c.s>2*lapLength+game.loopEnd))
 game.newRace()
})

test('the countdown never triggers the respawn blink, even with reduced motion',()=>{
 const reduced={matches:false}
 const blink=Function('reduced',/function blink\(r,c\)\{[\s\S]*?\n \}/.exec(html)[0]+';return blink')(reduced)
 for(const matches of [false,true]){
  reduced.matches=matches
  for(let tick=-180;tick<=0;tick++)assert.equal(blink({time:tick/60},{blinkEnd:0}),1)
  assert.equal(blink({time:1.1},{blinkEnd:4}),matches?.5:.25)
  assert.equal(blink({time:4},{blinkEnd:4}),1)
 }
})

test('Tusker has a single left exhaust and its boost outlet clears the rear tyres',()=>{
 const {shell,pipes,pipeSides,wheels}=garage[tusker]
 assert.deepEqual(pipeSides,[-1])
 assert.equal(pipes.length,1)
 const [[offset,y,z]]=pipes
 const rear=wheels.at(-1)
 const lip=[]
 for(let i=0;i<shell.data.length;i+=7){
  const [x,h,s]=shell.data.subarray(i,i+3)
  if(s<z+.025)lip.push([x,h,s])
 }
 assert.ok(lip.length>20)
 const inside=Math.max(...Array.from({length:rear.mesh.data.length/7},(_,i)=>rear.mesh.data[i*7]))
 assert.ok(lip.every(([x,h])=>x>inside&&x<0&&Math.hypot(x+offset,h-y)<.11))
})

function hungryCar(player=true){
 const {r,ram:c,q}=charge(gray,{player,active:false,ds:nose(gobbler)+tail(gray)+.3})
 seat(c,gobbler)
 assert.equal(activateUltimate(r,c),'boost')
 return {r,c,q}
}

test('Gobbler swallows once, carries a rival through and kicks it out behind on its own lap',()=>{
 for(const player of [true,false])for(const lap of [0,lapLength]){
  const {r,c,q}=hungryCar(player)
  q.s+=lap
  until(r,()=>q.swallowed)
  assert.ok(!c.bite&&q.swallowed.by===c)
  q.ultimateAt=0;q.item='horn'
  assert.ok(!activateUltimate(r,q)&&!game.canSummon(r,q))
  drive(r,.23)
  assert.equal(q.swallowed.size,0)
  assert.ok(Math.abs(q.s-c.s-lap)<.01)
  until(r,()=>!q.swallowed)
  assert.ok(gap(c,q)>tail(gobbler)+nose(gray)&&q.v<c.v&&!q.respawnAt)
  const start=q.s,v=q.v
  drive(r,.1)
  assert.ok(q.s-start<v*.1-2)
  place(q,c.s+nose(gobbler)+tail(gray)+.2,c.x,30)
  drive(r,.1)
  assert.ok(!q.swallowed&&c.ultimateEnd&&Object.keys(r.contacts).length)
 }
})

test('rear and side contact, ghost, shield and blink do not spend the bite',()=>{
 for(const kind of ['rear','side','ghost','shield','blink']){
  const {r,c,q}=hungryCar()
  if(kind==='rear')place(q,c.s-tail(gobbler)-nose(gray)-.1,0,65)
  if(kind==='side'){
   place(q,c.s,wide(gobbler)+wide(gray)+.1,c.v)
   q.heading=q.course=road(q.s).angle-.15
  }
  if(kind==='ghost'||kind==='shield'){
   seat(q,kind==='ghost'?cloud:turtle);q.ultimateAt=0;activateUltimate(r,q)
  }
  if(kind==='blink')q.blinkEnd=r.time+1
  drive(r,.25)
  assert.ok(c.bite&&!q.swallowed,kind)
  if(kind==='rear'||kind==='side')assert.ok(Object.keys(r.contacts).length,kind)
 }
})

test('a sword before or during the bite window gives Gobbler one shopping cart spin',()=>{
 for(const late of [true,false]){
  const it=late?duel(gobbler):stab(gobbler),{r,q}=it
  answer(it)
  if(late){plant(it);until(r,()=>q.spin)}
  assert.equal(q.spin,spinning)
  assert.ok(!q.bite&&q.ultimateEnd)
  drive(r,spinning+.1)
  assert.ok(!q.spin&&!q.bite&&q.ultimateEnd)
 }
})
