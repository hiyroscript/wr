// How the four levels of CPU Intelligence play. node --test leaves this alone, because it
// drives hundreds of races. Everything here is seeded, so a run repeats exactly.
//
//   node tests/balance.cjs                 all of the parts below
//   node tests/balance.cjs chances 60      the same single situations on every level
//   node tests/balance.cjs races 12        whole races against four kinds of players
//   node tests/balance.cjs chaser 24       how often the Racer Chaser catches first place
//   node tests/balance.cjs steering        steering alone, no boost and no ultimates
//   node tests/balance.cjs trace 3 7       what the rivals think in one race (level, seed)
//   node tests/balance.cjs cost            time that the simulation takes
//
// Add kumo at the end for the other track. Without it, everything is about the city.
const {fork}=require('node:child_process')
const {availableParallelism}=require('node:os')
const {garage,named,game}=require('./race.cjs')
const {step,seat,road,line,gap,mind,intelligence,isSound,luck,lapLength,finish,activateUltimate,tapAgain,summon,canSummon,chaserSpeed,mustStop,floating}=game
const names=intelligence.map(l=>l.name),models=garage.length
const circuit=process.argv.includes('kumo')?'kumo':'city',newRace=options=>game.newRace({circuit,...options})
// Whole races have all five items in the bubbles, as in the game.
const wagon=garage.fleet[0],{sign,signal,cone,cart}=garage

// ---- Players ----

// They steer with a key or a finger: left, right or not at all. A dodge takes them round
// a traffic cone or a slower car in front, if they are the kind that looks. With nothing in
// the way and no item yet, they go for the closer bubble of the next pair.
const aside=(r,p)=>{
 const b=r.cones.find(b=>gap(b,p)>-1&&gap(b,p)<60&&Math.abs(b.x-p.x)<2.6)
 if(b)return b.x+(b.x>p.x&&b.x>-3||b.x>3?-3:3)
 const q=r.rivals.find(q=>!q.respawnAt&&gap(q,p)>4&&gap(q,p)<34&&q.v<p.v+1&&Math.abs(q.x-p.x)<2.6)
 if(q)return q.x+(q.x>0?-3.4:3.4)
 const free=p.item?[]:r.bubbles.filter(b=>floating(r,b)&&gap(p,b)>0&&gap(p,b)<90)
 return free.length?free.reduce((a,b)=>Math.abs(b.x-p.x)<Math.abs(a.x-p.x)?b:a).x:0
}
const wobble=(p,lane)=>{const drift=p.x-lane+.5*p.v*Math.sin(p.course-road(p.s).angle);return Math.abs(drift)>1?-Math.sign(drift):0}
// Everybody else taps the key for longer the more they want to turn. They see where the
// car was a moment ago, and know roughly where that puts it now.
const steady=(p,lane)=>{
 const v=Math.max(p.v,5),t=road(p.s),bend=road(p.s+.3*v).k*v/(1.3-.011*v)
 const angle=t.angle+Math.max(-.2,Math.min(.2,(lane-p.x)/(.9*v)))-p.course
 return Math.max(-1,Math.min(1,bend+5*Math.atan2(Math.sin(angle),Math.cos(angle))))
}
// How often they look, how many metres they stray from where they want to be, how they
// steer, how long they hold the boost once it is full, and how many seconds they take to
// press the ultimate. They notice a full tank a little faster.
const players={
 'steering only':{steer:(r,p)=>wobble(p,0)},
 // Stays on the road apart from a few scrapes, and uses some boost.
 beginner:{look:.3,stray:1.4,steer:(r,p,off)=>steady(p,aside(r,p)+off),boost:1,tap:6},
 regular:{look:.22,stray:1.2,steer:(r,p,off)=>steady(p,(aside(r,p)||.35*line(p.s+12))+off),boost:2.4,tap:2},
 // This one taps so briskly that every press is a whole one or none.
 expert:{look:.1,stray:.2,steer:(r,p,off)=>{const w=steady(p,(aside(r,p)||.62*line(p.s+12))+off);return Math.abs(w)>.33?Math.sign(w):0},boost:3,tap:.4}
}
function drive(r,name,each=()=>{}){
 const p=r.player,{look=0,stray=0,steer,boost=0,tap}=players[name]
 let want=0,next=-9,from=0,ready=null,again=null,full=null,held=null
 while(!r.done&&r.time<300){
  if(r.time>=next){
   from=r.time;next=from+look
   want=p.blocked?-p.blocked:p.propped||steer(r,p,stray*(Math.sin(.83*from+r.seed)+Math.sin(1.37*from+2*r.seed))/1.4)
  }
  const turn=!look?want:Math.abs(want)>.12&&r.time-from<Math.abs(want)*look?Math.sign(want):0
  if(tap!==undefined&&p.ultimate&&r.time>0){
   if(!p.ultimateEnd){again=null;if(r.time>=p.ultimateAt){ready??=r.time;if(r.time-ready>=tap&&activateUltimate(r))ready=null}}
   else if(tapAgain(r,p)){again??=r.time;if(r.time-again>=1+tap){activateUltimate(r);again=null}}
  }
  // They use the item as soon as they notice that they can.
  if(tap!==undefined&&canSummon(r)){held??=r.time;if(r.time-held>=tap){summon(r);held=null}}
  // The finger goes down some time after the tank is full, and up again after a while.
  full=p.fuel>=1&&!p.boost?full??r.time:null
  const on=boost>0&&!p.spent&&(p.boost?p.fuel>1-boost/3:full!==null&&r.time>1&&r.time-full>=tap/4)
  // They count the seconds. Fast cars have to brake while the light is still green. Then they
  // let go when it starts to fade.
  const halt=boost>0&&(p.light==='green'||p.light==='yellow'?mustStop(r,p,.4+2*look):p.light==='red')
  step(r,turn,1/120,halt,on&&!halt)
  each()
 }
 return r
}
// When a car finishes, or would if it kept its speed.
const time=(r,c)=>c.finishTime??r.time+(finish-c.s)/Math.max(30,c.v)
const lineup=(r,k)=>r.cars.forEach((c,i)=>seat(c,(k*3+i*(1+k%3))%models))

// ---- Whole races ----

function race({level,seed,player,quiet}){
 const r=newRace({level,seed,wagon,sign,signal,cone,cart}),near={human:{pass:0,ultimate:0},cpu:{pass:0,ultimate:0}},moves={human:{pass:0,ultimate:0},cpu:{pass:0,ultimate:0}},before=new Map()
 const out={level,player,seed,place:0,rivals:[],wrecks:0,downed:0,contact:0,boost:0,stuck:0,mistakes:{},calls:0,sound:0,passes:0,ultimates:0,wasted:0,reasons:{},near,moves}
 lineup(r,seed)
 if(quiet)r.cars.forEach(c=>c.ultimate=null)
 r.log=[]
 let tick=0
 drive(r,player,()=>{
  for(const k in r.contacts)if(r.contacts[k]===.35)out.contact++
  for(const c of r.cars){
   if(c.respawnAt&&!before.get(c))c===r.player?out.downed++:out.wrecks++
   before.set(c,c.respawnAt)
  }
  for(const c of r.rivals){if(c.boost)out.boost+=1/120;if(c.v<15&&r.time>4&&!c.respawnAt)out.stuck+=1/120}
  // The chances that each rival has, ten times a second: a slower car right in front of
  // it, and anybody within reach of an ultimate that it could use.
  if(tick++%12===0&&r.time>0)for(const c of r.rivals)if(!c.respawnAt&&c.finishTime===null){
   const racing=r.cars.filter(q=>q!==c&&!q.respawnAt&&q.finishTime===null),kind=q=>near[q===r.player?'human':'cpu']
   const [next]=racing.filter(q=>gap(q,c)>4&&gap(q,c)<40).sort((a,b)=>gap(a,c)-gap(b,c))
   if(next&&c.v>next.v+.3)kind(next).pass+=.1
   if(c.ultimate&&(c.ultimateEnd||r.time>=c.ultimateAt))for(const q of racing)if(Math.abs(gap(q,c))<60)kind(q).ultimate+=.1
  }
 })
 for(const e of r.log){
  if(e.mistake)out.mistakes[e.mistake]=(out.mistakes[e.mistake]||0)+1
  const kind=e.target&&(e.target===r.player?'human':'cpu')
  if(e.action==='plan'&&['pass','switch'].includes(e.plan)&&kind)moves[kind].pass++
  if(e.action==='ultimate'||e.action==='second tap'){
   out.ultimates++;if(e.mistake)out.wasted++
   out.reasons[e.why]=(out.reasons[e.why]||0)+1
   if(kind)moves[kind].ultimate++
  }
 }
 for(const c of r.rivals)for(const [key,n] of Object.entries(c.mind.counts))for(let i=1;i<=n;i++){
  out.calls++;if(isSound(c.mind.units,Math.floor(luck(c.mind.seed,key+'#'+i)*1e5),circuit))out.sound++
 }
 out.place=r.place;out.time=time(r,r.player);out.rivals=r.rivals.map(c=>time(r,c));out.done=r.done
 return out
}

// ---- Single situations ----

const place=(c,s,x=c.x,v=c.v)=>{const a=road(s).angle;Object.assign(c,{s,x,v,heading:a,course:a,view:a,lock:0,yaw:0,slip:0})}
// Cars where the test wants them at 80 seconds. The player is the last one, far away.
function scene(level,seed,spots,time=80){
 const r=newRace({level,seed});r.time=time;r.log=[]
 r.cars.forEach((c,i)=>{
  const {model=2,s=lapLength+1800,x=0,v=55,ready,fuel=1}=spots[i]||{s:-900-60*i}
  seat(c,model);place(c,s,x,v);c.fuel=fuel;c.ultimateAt=ready?0:1e9
  if(spots[i]?.input||!spots[i])c.mind=null
  if(spots[i]?.input)c.input=spots[i].input
 })
 return r
}
const run=(r,seconds,each=()=>{})=>{for(let i=0;i<seconds*120&&each()!==false;i++)step(r,0,1/120)}
const said=(r,c,test)=>r.log.some(e=>e.car===c&&test(e))
// Index 0 is always the player, and stands somewhere at the back of the field.
const away={s:-900}
const situations={
 'gets past a slower car':(level,i)=>{
  const s=lapLength+90+57*i,r=scene(level,i,[away,{model:3,s:s+26,x:(i%5-2)*1.5,input:{}},{model:i%models,s,v:60}]),[,q,c]=r.cars
  let touched=false,at=null
  run(r,9,()=>{place(q,q.s,q.x,50);touched||=Object.values(r.contacts).includes(.35);if(at===null&&gap(c,q)>5)at=r.time-80})
  return {good:at!==null,touched,missed:said(r,c,e=>/overlook|hesitat|late|wrong/i.test(e.mistake||'')),time:at}
 },
 'keeps a faster car behind':(level,i)=>{
  const s=2*lapLength+90+23*i,r=scene(level,i,[away,{model:named('graphite sports car'),s,v:56,x:0,ready:true},{model:3,s:s-15,v:60,x:0,input:{boost:true}}],150),[,c,q]=r.cars
  let touched=false
  run(r,8,()=>{
   // It drives a simple line past.
   const lane=c.x>0?c.x-3.2:c.x+3.2;q.input={turn:Math.max(-1,Math.min(1,steady(q,Math.max(-5,Math.min(5,lane))))),boost:!q.spent&&q.fuel>0}
   touched||=Object.values(r.contacts).includes(.35)
  })
  return {good:gap(c,q)>0,touched,missed:said(r,c,e=>e.mistake)}
 },
 'gets round oil in its way':(level,i)=>{
  const s=lapLength+90+57*i,start=()=>{const r=scene(level,i,[away,{model:i%models,s,v:60,x:line(s)*.8}]);return r}
  const free=start(),at=s+104;let x=0
  run(free,2,()=>{if(free.cars[1].s<at)x=free.cars[1].x})
  const r=start(),c=r.cars[1]
  if(garage[c.model].ultimate==='fire')seat(c,2)
  r.puddles.push({s:at,x,turn:0,across:0,along:0,end:r.time+5,born:r.time-1,holder:null,reach:1.6,drops:[],outlines:[[[-1.1,-1.1],[1.1,-1.1],[1.1,1.1],[-1.1,1.1]]]})
  let hit=false;run(r,2.2,()=>{hit||=c.slick>r.time})
  return {good:!hit,touched:false,missed:said(r,c,e=>e.action==='plan'&&e.mistake)}
 },
 'gets off the rail':(level,i)=>{
  const s=lapLength+90+97*i,side=i%2?1:-1,r=scene(level,i,[away,{model:i%models,s,x:side*7.1,v:4}]),c=r.cars[1]
  c.heading=c.course=c.view=road(s).angle+side*.7
  let at=null;run(r,14,()=>{if(at===null&&c.v>50)at=r.time-80})
  return {good:at!==null,touched:false,missed:false,time:at??14}
 },
 'thirty seconds of open road':(level,i)=>{
  const s=lapLength+90+97*i,r=scene(level,i,[away,{model:i%models,s,v:58,x:line(s)*.8}]),c=r.cars[1]
  let burnt=0,full=0;run(r,30,()=>{if(c.boost)burnt+=1/120;if(c.fuel>=1)full+=1/120})
  return {good:true,touched:false,missed:said(r,c,e=>e.mistake),time:c.s-s,burnt,full}
 }
}
function chance({level,name,from,to}){
 const out={level,name,n:0,good:0,touched:0,missed:0,time:0,timed:0,burnt:0,full:0}
 for(let i=from;i<to;i++){
  const v=situations[name](level,i);out.n++
  for(const k of ['good','touched','missed'])if(v[k])out[k]++
  if(v.time!=null){out.time+=v.time;out.timed++}
  out.burnt+=v.burnt||0;out.full+=v.full||0
 }
 return out
}

// ---- The Racer Chaser ----

// Five CPU drivers of the same level race each other. The player is only a stand-in far
// behind them, so that nobody leads who does not know how to get away.
function chaser({level,seed}){
 const r=newRace({level,seed,wagon,sign,signal,cone,cart}),p=r.player
 lineup(r,seed);p.mind=mind(intelligence[level].units,seed+4*7919,circuit)
 r.player={...p,s:-1e4,mind:null};r.rivals=[...r.cars]
 const out={level,seed,taken:0,calls:[],done:false}
 let holder=null,cop=null,call=null
 while(r.time<400&&r.cars.some(c=>!c.recorded)){
  const before=r.cars.map(c=>c.wreckedAt),{target}=r.chaser||{}
  step(r,0,1/120)
  const now=r.cars.find(c=>c.item==='chaser')||null
  if(now&&now!==holder)out.taken++
  holder=now
  if(r.chaser&&r.chaser!==cop){cop=r.chaser;out.calls.push(call={hits:[],others:0,rail:0,time:0})}
  if(!r.chaser){cop=call=null;continue}
  if(!cop.goneAt)call.time=r.time-cop.born
  if(cop.blocked)call.rail+=1/120
  // A wreck right next to it is its work.
  r.cars.forEach((c,i)=>{if(c.wreckedAt!==before[i]&&c!==cop.by&&Math.abs(gap(c,cop))<8&&Math.abs(c.x-cop.x)<4)c===target?call.hits.push(r.time-cop.born):call.others++})
 }
 out.done=r.cars.every(c=>c.recorded)
 return out
}

// ---- Steering alone ----

// The comparison grid: the first five cars of the garage, no ultimates, 120 steps a second.
// It ran over eight phases of the old drivers. These eight seeds take their place.
const grids=[11,22,33,44,55,66,77,88]
function steering({level,seed}){
 const r=newRace({level,seed}),p=r.player
 r.bubbles=[]
 r.cars.forEach((c,i)=>{seat(c,i);c.ultimate=null})
 while(!r.done&&r.time<300)step(r,wobble(p,0),1/120)
 return {level,seed,place:r.place,time:r.clock,gaps:r.rivals.map(c=>time(r,p)-time(r,c))}
}
function cost({level,seats}){
 const r=newRace({level,seed:5,wagon,sign,signal,cone,cart}),p=r.player;r.cars.forEach((c,i)=>seat(c,seats[i]))
 let worst=0;const all=performance.now()
 while(!r.done&&r.time<200){const at=performance.now();step(r,wobble(p,0),1/120);worst=Math.max(worst,performance.now()-at);if(p.ultimate&&r.time>=p.ultimateAt&&r.time>0&&!p.ultimateEnd)activateUltimate(r)}
 return {level,seats,ms:(performance.now()-all)/r.time,worst}
}

// ---- Work for every core ----

const work={race,chance,chaser,steering,cost}
if(process.send)process.on('message',([kind,job])=>process.send(work[kind](job)))
else main()
function spread(kind,jobs,cores=Math.max(1,Math.min(availableParallelism(),jobs.length))){
 return new Promise((done,fail)=>{
  const results=[];let next=0,left=jobs.length
  for(let k=0;k<cores;k++){
   const child=fork(__filename,[circuit]);let mine=-1
   const give=()=>{if(next<jobs.length){mine=next++;child.send([kind,jobs[mine]])}else child.kill()}
   child.on('message',v=>{results[mine]=v;left--;give();if(!left)done(results)})
   child.on('error',fail);child.on('exit',code=>{if(code)fail(new Error('A worker stopped'))})
   give()
  }
 })
}
const sum=(list,f)=>list.reduce((t,v)=>t+f(v),0),mean=(list,f)=>sum(list,f)/list.length
const share=(n,of)=>of?(100*n/of).toFixed(1)+'%':'–'
const table=rows=>{const wide=rows[0].map((_,i)=>Math.max(...rows.map(r=>String(r[i]).length)));for(const r of rows)console.log(r.map((v,i)=>i?String(v).padStart(wide[i]):String(v).padEnd(wide[i])).join('  '))}

async function main(){
 const [part='all',a,b]=process.argv.slice(2).filter(word=>word!=='kumo'),wants=name=>part===name||part==='all'
 if(wants('chances')){
  const n=Number(a)||60,jobs=[]
  for(const name in situations)for(let level=0;level<4;level++)jobs.push({level,name,from:0,to:n})
  const all=await spread('chance',jobs)
  console.log(`\nSingle situations, ${n} of each on every level with the same seeds`)
  for(const name in situations){
   const rows=all.filter(v=>v.name===name)
   console.log('\n'+name)
   table([['',...names],
    ...(name.startsWith('thirty')?[['metres',...rows.map(v=>(v.time/v.n).toFixed(1))],['seconds of boost',...rows.map(v=>(v.burnt/v.n).toFixed(1))],['seconds on a full tank',...rows.map(v=>(v.full/v.n).toFixed(1))]]
     :[['managed',...rows.map(v=>share(v.good,v.n))]]),
    ...(rows.some(v=>v.touched)?[['touched somebody',...rows.map(v=>share(v.touched,v.n))]]:[]),
    ...(rows.some(v=>v.missed)?[['made a mistake',...rows.map(v=>share(v.missed,v.n))]]:[]),
    ...(rows[0].timed&&!name.startsWith('thirty')?[['seconds, if managed',...rows.map(v=>v.timed?(v.time/v.timed).toFixed(2):'–')]]:[])])
  }
 }
 if(wants('races')){
  const n=Number(a)||12,jobs=[]
  for(let i=0;i<n;i++)for(let level=0;level<4;level++)for(const player in players)if(player!=='steering only')jobs.push({level,player,seed:101+i})
  const all=await spread('race',jobs)
  console.log(`\nWhole races with every ultimate, ${n} for each pair of level and player`)
  table([['places 1/2/3/4/5 of the player',...names],...Object.keys(players).filter(p=>p!=='steering only').map(p=>[p,...names.map((_,l)=>{const v=all.filter(x=>x.player===p&&x.level===l);return [1,2,3,4,5].map(k=>v.filter(x=>x.place===k).length).join('/')})])])
  table([['mean time of the player',...names],...Object.keys(players).filter(p=>p!=='steering only').map(p=>[p,...names.map((_,l)=>mean(all.filter(x=>x.player===p&&x.level===l),x=>x.time).toFixed(1))])])
  console.log()
  const by=names.map((_,l)=>all.filter(v=>v.level===l)),cars=l=>by[l].reduce((n,x)=>n+x.rivals.length,0)
  const kind=(v,who,what)=>sum(v,x=>x.moves[who][what])/sum(v,x=>x.near[who][what])*60
  table([['for each rival in a race',...names],
   ['finish time in s',...by.map(v=>mean(v,x=>mean(x.rivals,t=>t)).toFixed(2))],
   ['fastest, slowest',...by.map(v=>Math.min(...v.flatMap(x=>x.rivals)).toFixed(1)+' '+Math.max(...v.flatMap(x=>x.rivals)).toFixed(1))],
   ['decisions',...by.map((v,l)=>(sum(v,x=>x.calls)/cars(l)).toFixed(0))],
   ['sound ones',...by.map(v=>share(sum(v,x=>x.sound),sum(v,x=>x.calls)))],
   ['mistakes carried out',...by.map((v,l)=>(sum(v,x=>sum(Object.values(x.mistakes),n=>n))/cars(l)).toFixed(1))],
   ['seconds of boost',...by.map((v,l)=>(sum(v,x=>x.boost)/cars(l)).toFixed(1))],
   ['taps on the ultimate',...by.map((v,l)=>(sum(v,x=>x.ultimates)/cars(l)).toFixed(2))],
   ['wasted taps',...by.map(v=>share(sum(v,x=>x.wasted),sum(v,x=>x.ultimates)))],
   ['blown up',...by.map((v,l)=>(sum(v,x=>x.wrecks)/cars(l)).toFixed(2))],
   ['seconds nearly stopped',...by.map((v,l)=>(sum(v,x=>x.stuck)/cars(l)).toFixed(2))],
   ['player blown up',...by.map(v=>mean(v,x=>x.downed).toFixed(2))],
   ['passes tried on the player*',...by.map(v=>kind(v,'human','pass').toFixed(2))],
   ['passes tried on a CPU*',...by.map(v=>kind(v,'cpu','pass').toFixed(2))],
   ['ultimates against the player*',...by.map(v=>kind(v,'human','ultimate').toFixed(2))],
   ['ultimates against a CPU*',...by.map(v=>kind(v,'cpu','ultimate').toFixed(2))]])
  console.log('* for every minute with a chance: a slower car in front, or somebody within 60 metres of a ready ultimate')
  console.log('All races finished:',all.every(v=>v.done))
 }
 if(wants('chaser')){
  const n=Number(a)||24,all=await spread('chaser',Array.from({length:4*n},(_,i)=>({level:i%4,seed:1+Math.floor(i/4)})))
  const by=names.map((_,l)=>all.filter(v=>v.level===l)),calls=by.map(v=>v.flatMap(x=>x.calls)),caught=calls.map(v=>v.filter(c=>c.hits.length))
  const middle=list=>list.length?list.sort((x,y)=>x-y)[Math.floor(list.length/2)].toFixed(1):'–'
  console.log(`\nThe Racer Chaser at ${(3.6*chaserSpeed).toFixed(1)} km/h ${circuit==='kumo'?'on Kumo':'in the city'}, ${n} races of five CPU drivers on every level`)
  table([['',...names],
   ['summoned in a race',...calls.map(v=>(v.length/n).toFixed(1))],
   ['caught first place',...calls.map((v,l)=>`${caught[l].length} of ${v.length}`)],
   ['share',...calls.map((v,l)=>share(caught[l].length,v.length))],
   ['seconds until then, median',...caught.map(v=>middle(v.map(c=>c.hits[0])))],
   ['first places caught in a race',...caught.map(v=>(sum(v,c=>c.hits.length)/n).toFixed(1))],
   ['others hit in a race',...calls.map(v=>(sum(v,c=>c.others)/n).toFixed(2))],
   ['seconds on the road',...calls.map(v=>mean(v,c=>c.time).toFixed(1))],
   ['seconds along the rail in a race',...calls.map(v=>(sum(v,c=>c.rail)/n).toFixed(2))]])
  console.log('All races finished:',all.every(v=>v.done))
 }
 if(wants('steering')){
  const all=await spread('steering',names.flatMap((_,level)=>grids.map(seed=>({level,seed}))))
  console.log('\nSteering alone against the first five cars without ultimates, seeds '+grids.join(', '))
  table([['',...names],['place',...names.map((_,l)=>all.filter(v=>v.level===l).map(v=>v.place).join(' '))],
   ['seconds behind the next, the last',...names.map((_,l)=>{const v=all.filter(x=>x.level===l),s=v.map(x=>[...x.gaps].sort((a,b)=>a-b));return mean(s,g=>g[0]).toFixed(1)+' '+mean(s,g=>g.at(-1)).toFixed(1)})]])
  console.log('time of the player',mean(all,v=>v.time).toFixed(2))
 }
 if(part==='trace'){
  const level=Number(a)||0,seed=Number(b)||7,r=newRace({level,seed,wagon,sign,signal,cone,cart});lineup(r,seed);r.log=[]
  const name=c=>c?c===r.player?'the player':'CPU '+(r.rivals.indexOf(c)+1):''
  r.rivals.forEach(c=>console.log(name(c),'drives the',garage[c.model].name));console.log('the player drives the',garage[r.player.model].name)
  drive(r,'regular')
  for(const e of r.log){
   if(e.action==='plan'&&['line','hold'].includes(e.plan)&&!e.mistake)continue
   console.log(e.time.toFixed(2).padStart(7),e.level,name(e.car),`P${e.rank} lap ${e.lap}`,e.action,[e.plan,e.side?(e.side<0?'left':'right'):'',e.target&&'on '+name(e.target),e.why,e.worth!==undefined&&e.worth!==null?`worth ${e.worth.toFixed(1)} of ${e.ask?.toFixed(1)}`:'',e.alternative&&`rather than ${e.alternative.plan}`,e.threat&&`threat: ${e.threat.kind} ${name(e.threat.car)}`,e.mistake&&'MISTAKE: '+e.mistake,e.abort&&'gave up: '+e.abort].filter(Boolean).join(', '))
  }
  console.log('places',r.cars.slice().sort((x,y)=>(x.finishTime??999)-(y.finishTime??999)||y.s-x.s).map(name).join(', '))
 }
 if(wants('cost')){
  // One at a time, so that nothing else gets in the way.
  const grid=[['without an autopilot',[0,1,2,3,4]],['with an autopilot',[0,5,6,8,1]],['player on autopilot',[5,2,7,9,1]]]
  const all=await spread('cost',grid.flatMap(([,seats])=>[{level:3,seats},...names.map((_,level)=>({level,seats}))]),1)
  console.log('\nMilliseconds for a second of the race (longest single step)')
  table([['',...names],...grid.map(([name],i)=>[name,...names.map((_,l)=>{const v=all[i*5+1+l];return `${v.ms.toFixed(2)} (${v.worst.toFixed(1)})`})])])
 }
}
