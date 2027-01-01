// Run with node --test. Record the game's Web Audio calls without a sound device.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html}=require('./page.cjs')

const audio=html.slice(html.indexOf('modules.samples.'),html.indexOf('modules.game='))
const controls=html.slice(html.indexOf('let context,playMusic,'),html.indexOf('function setText('))
const garage=Array.from(html.matchAll(/return \{name:'([^']+)',/g),m=>m[1])
const halo=garage.indexOf('black hoop-wing car')

const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
// Only the full soundtrack loops for longer than 50 seconds.
const soundtrack=started=>started.find(s=>s.loopEnd>50)
const settle=()=>new Promise(resolve=>setImmediate(resolve))
const advance=html.slice(html.indexOf('function advance(now,tap)'),html.indexOf('function frame(){',html.indexOf('function advance(now,tap)')))
// Engine tests start on the countdown. Music tests can also start on the draw.
const setup=(...cars)=>setupRace('kumo',false,...cars)
async function setupRace(circuit,initialDraw,truck,coupe,electric=false,box=false,graphite,hotRod,turtle=false,clock,raider=false,cloud=false){
 const started=[],decoded=[],panners=[]
 const outputs=[],filters=[]
 const ctx={
  destination:{},outputs,filters,
  createBiquadFilter(){
   const node={frequency:{},Q:{},connect(){}}
   filters.push(node)
   return node
  },
  createDelay:()=>({delayTime:{},connect(){}}),
  state:'running',currentTime:0,
  createStereoPanner(){
   const pan={setTargetAtTime(value){this.value=value}}
   panners.push(pan)
   return {pan,connect(){}}
  },
  decodeAudioData(bytes){decoded.push(bytes);return bytes},
  createGain:()=>({gain:{value:1,setTargetAtTime(value){this.value=value}},
   connect(to){if(to===ctx.destination)outputs.push(this.gain)}}),
  createBufferSource:()=>({playbackRate:{setTargetAtTime(value){this.value=value}},connect(volume){this.level=volume.gain},
   start(t,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}})
 }
 const modules={samples:{}}
 Function('modules',physics+audio)(modules)
 const window={AudioContext:class{constructor(){return ctx}}}
 const music={setAttribute(name,value){this[name]=value}}
 const race=modules.race.newRace({circuit})
 race.time=initialDraw?-3:-1
 if(electric){
  race.player.model=halo
  race.player.ultimate='teleport'
  race.rivals.length=0
  race.cars.length=1
 }
 if(cloud)race.player.ultimate='ghost'
 if(raider)race.player.ultimate='autopilot'
 if(clock)clock(race).ultimate='sword'
 if(turtle)race.player.ultimate='shield'
 if(hotRod)hotRod(race).ultimate='missile'
 if(graphite)graphite(race).ultimate='oil'
 if(box)race.player.ultimate='drain'
 if(truck)truck(race).ultimate='bloom'
 if(coupe)coupe(race).ultimate='fire'
 const ui=Function('modules','window','music','race','effects',`
  const document={hidden:false}
  let paused=false,draw=${initialDraw},brake=false
  ${controls}
  const render=()=>{},clamp=modules.race.clamp
  let last=0,flashedAt
  ${advance}
  return {resetMusic,tap(){advance(0,modules.race.activateUltimate)},unlockAudio,toggleMusic,toggleEffects,update({paused:p=false,draw:d=false,hidden=false,braking=false}={}){
   paused=p;draw=d;brake=braking;document.hidden=hidden;updateMusic()
  }}
 `)(modules,window,music,race,{setAttribute(){}})
 ui.unlockAudio()
 await settle()
 return {race,started,decoded,ctx,music,panners,...ui}
}

test('electric drive follows speed and boost without shifts or a separate blast',async()=>{
 const {race,started,decoded,update,toggleMusic,toggleEffects}=await setup(null,null,true)
 assert.ok(halo>=0)
 const p=race.player,[field,rotor]=started,idle=field.playbackRate.value
 assert.equal(decoded.length,2)
 assert.equal(started.length,8)
 race.time=0;update()
 const song=started.at(-1)
 race.time=5;p.v=60;update()
 const speed=rotor.playbackRate.value
 assert.ok(field.playbackRate.value>idle)
 p.boost=true;race.time=5.5;update()
 assert.ok(rotor.playbackRate.value>speed)
 assert.equal(started.length,8)
 toggleMusic()
 assert.ok(song.stopped&&!rotor.stopped)
 p.slide=1;p.bump=.8;update({braking:true})
 assert.ok(started[4].level.value>0&&!started.at(-1).loop)
 toggleEffects()
 assert.ok(started.every(s=>s.stopped))
})

test('only the jump fires a cue, and the sword selects the reverse sound',async()=>{
 async function check(reverse){
  const {race,started,update,tap,toggleEffects}=await setup(null,null,true)
  const p=race.player,from=p.s
  race.time=60;update()
  const count=started.length
  if(reverse)race.sword={holder:p,stuck:true}
  tap()
  if(!reverse){
   assert.ok(p.canTeleport)
   assert.equal(started.length,count)
   race.time=62;tap()
  }
  assert.equal(p.s-from,reverse?-30:30)
  const flash=started.at(-1)
  assert.ok(!flash.loop)
  tap();update()
  assert.equal(started.length,count+1)
  update({paused:true});assert.ok(flash.stopped)
  update()
  assert.equal(started.filter(s=>!s.loop).length,1)
  toggleEffects()
  assert.ok(started.every(s=>s.loop||s.stopped))
  return flash.offset
 }
 assert.notEqual(await check(false),await check(true))
})

test('a muted jump and a respawn never trigger a delayed teleport',async()=>{
 const {race,started,update,tap,toggleEffects}=await setup(null,null,true)
 race.time=60;update()
 toggleEffects();tap();tap();toggleEffects()
 race.player.respawnAt=61;update()
 race.player.respawnAt=0;race.player.warpedAt=-9;update()
 assert.ok(started.every(s=>s.loop))
 race.done=true;update()
 assert.ok(started.every(s=>s.stopped))
})

for(const circuit of ['city','kumo'])test(circuit+' starts music at the draw and continues through the countdown and GO',async()=>{
 const {race,started,ctx,update,toggleMusic}=await setupRace(circuit,true)
 assert.equal(started.length,1)
 const song=started[0]
 assert.equal(song.loopEnd-song.loopStart,(circuit==='kumo'?32:48)*4*60/132)
 assert.equal(song.offset,song.loopStart)
 ctx.currentTime=1
 update({draw:true})
 update()
 race.time=-1;update()
 race.time=0;update()
 assert.equal(started.length,1)
 assert.ok(!song.stopped)
 toggleMusic()
 assert.ok(song.stopped)
 toggleMusic()
 assert.equal(started.at(-1).offset,song.loopStart+1)
 race.done=true;update()
 assert.ok(started.at(-1).stopped)
})

test('City Grand Prix preserves the music position when interrupted during the draw',async()=>{
 const {started,ctx,update}=await setupRace('city',true)
 ctx.currentTime=.5
 update({draw:true,paused:true})
 assert.ok(started[0].stopped)
 ctx.currentTime=4
 update({draw:true,hidden:true})
 assert.equal(started.length,1)
 update({draw:true})
 assert.equal(started[1].offset,started[0].loopStart+.5)
})

test('Kumo music loops for every car without restarting at GO',async()=>{
 const {race,started,update}=await setup()
 assert.ok(garage.length>=11)
 update()
 race.time=0;update()
 assert.equal(started.length,1)
 for(const [model] of garage.entries()){
  race.player.model=model
  update()
 }
 assert.equal(started.length,1)
 const [song]=started
 assert.ok(song.loop&&song.loopEnd>song.loopStart)
 assert.equal(song.offset,song.loopStart)
 assert.ok(song.level.value>0&&song.level.value<1)
})

test('pause, hiding and mute preserve the loop position, a fresh race restarts it',async()=>{
 const {race,started,ctx,update,toggleMusic,resetMusic,unlockAudio}=await setup()
 race.time=1
 update()
 const {loopStart,loopEnd}=started[0]
 ctx.currentTime=loopEnd-loopStart+2
 for(const state of [{paused:true},{hidden:true},{musicOn:false}]){
  const last=started.at(-1)
  if(state.musicOn===false)toggleMusic()
  else update(state)
  assert.ok(last.stopped)
  ctx.currentTime+=5
  if(state.musicOn===false)toggleMusic()
  else update()
  assert.ok(Math.abs(started.at(-1).offset-loopStart-2)<1e-6)
 }
 race.done=true;update()
 assert.ok(started.at(-1).stopped)
 race.done=false;update({draw:true});update()
 assert.equal(started.at(-1).offset,loopStart)
 ctx.currentTime+=3
 resetMusic();update({draw:true});unlockAudio();update()
 assert.equal(started.at(-1).offset,loopStart)
})

test('muting during music decode stays muted and unmuting reuses the track',async()=>{
 const music={setAttribute(name,value){this[name]=value}},race={time:1,player:{model:halo},cars:[]}
 const window={AudioContext:class{state='running'}}
 let loads=0,playing,finish
 const modules={music:{mix:()=>({drain(){}}),create(){loads++;return new Promise(resolve=>{finish=resolve})}}}
 const ui=Function('modules','window','music','race','effects',`
  const document={hidden:false},paused=false,draw=false,brake=false
  ${controls}
  return {toggleMusic,unlockAudio}
 `)(modules,window,music,race,{setAttribute(){}})
 ui.unlockAudio()
 ui.unlockAudio()
 ui.toggleMusic()
 finish(on=>{playing=on})
 await settle()
 assert.equal(playing,false)
 assert.equal(music['aria-pressed'],'false')
 ui.toggleMusic()
 assert.ok(playing)
 assert.equal(music['aria-label'],'Mute music')
 assert.equal(loads,1)
})

test('the truck revs, slides and hits the rail without playing music for its own Bloom',async()=>{
 const {race,started,update,toggleEffects,toggleMusic}=await setup(r=>r.player)
 const p=race.player
 assert.equal(started.length,5)
 const [idle,mid,high,tires]=started
 const idleSpeed=idle.playbackRate.value
 assert.ok(started.every(sound=>sound.loop))
 assert.equal(tires.level.value,0)
 race.time=1;p.v=18;update()
 const song=started.at(-1)
 assert.ok(idle.playbackRate.value>idleSpeed)
 assert.ok(mid.level.value&&high.level.value)
 p.slide=1;p.bump=.7;update()
 assert.ok(tires.level.value>0)
 const hit=started.at(-1)
 p.bump=.6;update()
 assert.equal(started.at(-1),hit)
 race.time=p.ultimateStart=60;p.ultimateEnd=75;update()
 assert.equal(started.at(-1),hit)
 race.sword={holder:p,stuck:true};update()
 assert.equal(song.level.value,.21)
 assert.equal(started.filter(s=>s.loop).length,5)
 toggleMusic()
 assert.ok(song.stopped&&!idle.stopped)
 toggleEffects()
 assert.ok(started.every(s=>s.stopped))
 toggleEffects()
 assert.equal(started.filter(s=>!s.stopped).length,4)
 p.respawnAt=61;update()
 assert.ok(started.every(s=>s.stopped))
})

test('Monster Luau ducks the same song only while the local rival is affected',async()=>{
 const {race,started,update,toggleEffects,toggleMusic}=await setup(r=>r.rivals[0])
 const p=race.player,truck=race.rivals[0]
 race.time=60;update()
 const [main]=started
 assert.equal(started.length,1)
 truck.ultimateEnd=75;update()
 const theme=started.at(-1)
 assert.ok(theme!==main&&theme.loop)
 assert.ok(main.level.value<.04)
 toggleEffects();update()
 assert.equal(started.length,2)
 p.petals=1
 truck.s=p.s+20;update()
 assert.ok(theme.stopped&&!main.stopped)
 assert.equal(main.level.value,.21)
 truck.s=p.s;update()
 assert.equal(started.length,3)
 toggleMusic()
 assert.ok(started.every(s=>s.stopped))
 toggleMusic()
 assert.equal(started.filter(s=>!s.stopped).length,2)
 for(const state of [{paused:true},{hidden:true},{draw:true}]){
  update(state)
  assert.equal(started.filter(s=>!s.stopped).length,state.draw?1:0)
  update()
  assert.equal(started.filter(s=>!s.stopped).length,2)
 }
 race.time=75;update()
 assert.equal(started.filter(s=>!s.stopped).length,1)
 race.done=true;update()
 assert.ok(started.every(s=>s.stopped))
})

test('Bloom immunity, a reversed ult and a wreck keep the regular mix',async()=>{
 const {race,started,update}=await setup(r=>r.rivals[0])
 const p=race.player,truck=race.rivals[0]
 race.time=60;truck.ultimateEnd=75
 for(const state of [{ghost:true},{blinkEnd:61},{respawnAt:61},{ultimate:'shield',ultimateEnd:74},{ultimate:'autopilot',ultimateEnd:74}]){
  const before={...p}
  Object.assign(p,state);update()
  Object.assign(p,before)
 }
 race.sword={holder:truck,stuck:true};update()
 race.sword=null;truck.respawnAt=61;update()
 assert.equal(started.length,1)
 assert.equal(started[0].level.value,.21)
})

test('full speed eases out the short rev loop and keeps a changing exhaust note',async()=>{
 const {race,started,update}=await setup(r=>r.player)
 const [,mid,high]=started
 race.time=8;race.player.v=48;update()
 const accelerating=mid.level.value
 assert.ok(high.level.value>0)
 race.time=10;race.player.v=60;update()
 assert.equal(high.level.value,0)
 assert.ok(mid.level.value>0&&mid.level.value<accelerating)
 const cruising=mid.playbackRate.value
 race.time+=.5;update()
 assert.notEqual(cruising,mid.playbackRate.value)
 assert.equal(started.length,5)
})

test('boost and Bloom ramp the same motor up and down without a separate sound',async()=>{
 async function rates(boost,bloom){
  const {race,started,update}=await setup(r=>r.player)
  const p=race.player
  race.time=60;p.v=60;update()
  const values=[]
  for(let i=0;i<=120;i++){
   race.time=60+i/60
   p.boost=boost&&i<60
   p.ultimateEnd=bloom&&i<60?61:0
   p.v=p.ultimateEnd?66:p.boost?63:60
   update()
   values.push(started[1].playbackRate.value)
   assert.equal(started[2].level.value,0)
  }
  assert.equal(started.length,5)
  return values
 }
 const v=await rates(true,false)
 assert.deepEqual(v,await rates(false,true))
 assert.deepEqual(v,await rates(true,true))
 assert.ok(v[0]<v[10]&&v[10]<v[55]&&v[55]>v[70]&&v[70]>v[120])
 assert.ok(Math.abs(v[120]-v[0])<.04)
})

test('a Red Light makes no sound, from the moment it appears until it is gone',async()=>{
 const {race,started,update}=await setup()
 const p=race.player,[by]=race.rivals
 race.time=5;update()
 const before=started.length
 race.light={by,born:5}
 for(const light of ['green','yellow','red','over']){
  p.light=light;update();race.time+=3
  assert.equal(started.length,before);assert.ok(!started[0].stopped)
 }
 race.light=p.light=null;update();assert.equal(started.length,before)
})

test('a traffic cone makes no sound of its own, from the moment it appears until it is gone',async()=>{
 const {race,started,update}=await setup()
 race.time=5;update()
 const before=started.length
 for(const by of race.cars)race.cones.push({by,s:race.player.s+30,x:0,heading:0,hitbox:null,born:5,end:20,firm:true})
 for(let i=0;i<6;i++){update();race.time+=3;assert.equal(started.length,before);assert.ok(!started[0].stopped)}
 race.cones=[];update();assert.equal(started.length,before)
})

test('coupe shifts, burbles on braking and uses pitch alone for boost',async()=>{
 const {race,started,update,toggleEffects}=await setup(null,r=>r.player)
 const p=race.player
 assert.equal(started.length,5)
 const [idle,rasp,snarl,tires]=started
 const idleSpeed=idle.playbackRate.value
 race.time=1;p.v=14;update()
 const track=started.at(-1)
 assert.ok(idle.playbackRate.value>idleSpeed&&snarl.level.value>0)
 p.v=18;race.time=2;update()
 const bark=started.at(-1)
 assert.ok(!bark.loop)
 update()
 assert.equal(started.at(-1),bark)
 const rpm=rasp.playbackRate.value
 p.boost=true;race.time=2.7;update()
 assert.equal(started.at(-1),bark)
 assert.ok(rasp.playbackRate.value>rpm)
 p.boost=false;race.time=3.5;update()
 assert.ok(rasp.playbackRate.value<rpm+.04)
 p.slide=.8;update({braking:true})
 const lift=started.at(-1)
 assert.ok(tires.level.value>0&&lift!==bark&&!lift.loop)
 update({braking:true})
 assert.equal(started.at(-1),lift)
 p.bump=.9;update()
 assert.notEqual(started.at(-1),lift)
 toggleEffects()
 assert.ok(!track.stopped&&started.every(s=>s===track||s.stopped))
})

test('coupe ignition plays once, flames follow the blaze, and the main track stays up',async()=>{
 const {race,started,panners,update,toggleMusic}=await setup(null,r=>r.player)
 const p=race.player
 p.v=60;race.time=59;update()
 const track=soundtrack(started),count=started.length
 race.time=p.ultimateStart=60;p.ultimateEnd=75;update()
 const ignition=started.at(-1)
 assert.equal(started.length,count+1)
 assert.ok(!ignition.loop)
 p.blaze=1;race.time=61;update()
 const fire=started.at(-1)
 assert.ok(fire.loop&&fire.level.value>0)
 update()
 assert.equal(started.at(-1),fire)
 assert.equal(track.level.value,.21)
 toggleMusic()
 assert.ok(track.stopped&&!fire.stopped)
 update({paused:true})
 assert.ok(fire.stopped)
 update()
 assert.equal(started.filter(s=>s.offset===ignition.offset).length,1)
 const resumed=started.find(s=>s.offset===fire.offset&&!s.stopped)
 assert.ok(resumed&&resumed.level.value>0)
 race.time=75;p.ultimateEnd=0;p.blaze=.4;update()
 assert.ok(resumed.level.value>0&&resumed.level.value<.1)
 p.blaze=0;update()
 assert.ok(resumed.stopped)
 assert.equal(panners.length,0)
 race.done=true;update()
 assert.ok(started.every(s=>s.stopped))
})

test('rear fire only sounds inside the glow, panning with the coupe across the lap seam',async()=>{
 const {race,started,update,panners}=await setup(null,r=>r.rivals[0])
 const p=race.player,q=race.rivals[0]
 race.time=63;p.s=3601;p.x=0;q.x=-4;q.blaze=1
 for(const gap of [-10,0,2,45,60]){
  q.s=1-gap;update()
 }
 assert.equal(started.length,1)
 q.s=1-43;update()
 const warning=started.at(-1),far=warning.level.value
 assert.ok(warning.loop&&far>0&&panners[0].value<0)
 q.s=1-6;q.x=4;update()
 assert.ok(warning.level.value>far&&panners[0].value>0)
 assert.equal(started.length,2)
 q.s=1-2;update()
 assert.ok(warning.stopped)
 q.s=1-12;update()
 const second=started.at(-1)
 assert.equal(second.offset,warning.offset)
 q.blaze=0;update()
 assert.ok(second.stopped)
})

test('a red warning can play over the truck and stops on mute, hiding, wreck or finish',async()=>{
 const {race,started,update,toggleEffects,toggleMusic}=await setup(r=>r.player,r=>r.rivals[0])
 const p=race.player,q=race.rivals[0]
 race.time=63;update()
 q.blaze=1;q.s=p.s-10;update()
 const warning=started.at(-1)
 const alive=()=>started.filter(s=>s.offset===warning.offset&&!s.stopped).length
 assert.ok(warning.loop&&started[0].buffer!==warning.buffer)
 toggleMusic()
 assert.equal(alive(),1)
 toggleEffects()
 assert.equal(alive(),0)
 toggleEffects()
 for(const state of [{paused:true},{hidden:true},{draw:true}]){
  assert.equal(alive(),1)
  update(state);assert.equal(alive(),0)
  update()
 }
 for(const c of [p,q]){
  c.respawnAt=64;update();assert.equal(alive(),0)
  c.respawnAt=0;update();assert.equal(alive(),1)
 }
 q.finishTime=63;update();assert.equal(alive(),0)
 q.finishTime=null;update();assert.equal(alive(),1)
 race.done=true;update();assert.equal(alive(),0)
})

test('cardboard flaps settle at speed, boost and Drain each trigger once, and mute stops all scraps',async()=>{
 const {race,started,update,toggleEffects,ctx}=await setup(null,null,false,true)
 const p=race.player,flutter=started[0]
 assert.equal(started.filter(s=>s.loop).length,6)
 race.time=2;p.v=20;update()
 const track=soundtrack(started),gain=flutter.level.value,rate=flutter.playbackRate.value
 race.time=5;p.v=60;update()
 const fast=flutter.playbackRate.value
 assert.ok(fast>rate&&flutter.level.value<gain)
 let count=started.length
 p.boost=true;race.time=6;update();update()
 assert.equal(started.length,count+2)
 assert.ok(flutter.playbackRate.value>fast)
 p.boost=false;race.time=7;update()
 count=started.length
 race.time=60;p.ultimateEnd=75;update();update()
 assert.equal(started.length,count+3)
 assert.equal(ctx.outputs[1].value,0)
 p.bump=.9;update();update()
 assert.equal(started.length,count+5)
 toggleEffects()
 assert.ok(started.every(s=>s===track||s.stopped))
 toggleEffects()
 assert.equal(started.length,count+10)
 update({paused:true})
 assert.ok(started.every(s=>s.stopped))
})

test('Drain crossfades the shared music and effects outputs with player pallor without restarting audio',async()=>{
 const {race,started,ctx,update}=await setup(null,r=>r.player)
 race.time=63;update()
 const count=started.length
 assert.equal(ctx.outputs.length,2)
 assert.deepEqual(ctx.filters.map(f=>f.frequency.value),[510,350])
 const [dry,wet]=ctx.outputs
 race.rivals[0].pallor=1;update()
 assert.equal(dry.value,1)
 race.player.pallor=.5;update()
 assert.ok(Math.abs(dry.value-.5)<1e-6&&wet.value>0)
 race.player.pallor=1;update()
 assert.equal(dry.value,0)
 assert.equal(wet.value,.89)
 race.player.pallor=0;update()
 assert.equal(dry.value,1)
 assert.equal(wet.value,0)
 assert.equal(started.length,count)
 assert.ok(started.every(s=>!s.stopped))
})

test('graphite shifts and boosts but all three oil releases stay silent',async()=>{
 const {race,started,update,toggleEffects}=await setup(null,null,false,false,r=>r.player)
 const p=race.player
 assert.equal(started.length,6)
 const low=started[1]
 race.time=1;p.v=18;update()
 const track=soundtrack(started)
 race.time=2;p.v=21;update()
 assert.ok(!started.at(-1).loop)
 race.time=5;p.v=60;update()
 const speed=low.playbackRate.value
 p.boost=true;race.time=6;update()
 assert.ok(low.playbackRate.value>speed)
 p.boost=false;race.time=7;update()
 const count=started.length
 p.ultimateEnd=75
 for(const time of [60,65,70]){
  race.time=p.leakedAt=time
  race.puddles.push({born:time,holder:null})
  update()
  assert.equal(started.length,count)
 }
 assert.ok(low.playbackRate.value>speed)
 toggleEffects()
 assert.ok(started.every(s=>s===track||s.stopped))
})

test('only the local pickup splashes, with tyre slip until dry and no replay on resume',async()=>{
 const {race,started,update,toggleEffects}=await setup(null,null,false,false,r=>r.rivals[0])
 const p=race.player
 race.time=61;race.rivals[1].slick=66;update()
 assert.equal(started.length,1)
 p.slick=race.time;update()
 assert.equal(started.length,1)
 p.slick=66;update();update()
 const [song,splash,slide]=started
 assert.equal(started.length,3)
 assert.ok(!splash.loop&&slide.loop&&slide.level.value>0)
 toggleEffects()
 assert.ok(splash.stopped&&slide.stopped&&!song.stopped)
 toggleEffects()
 assert.equal(started.length,4)
 const resumed=started.at(-1)
 assert.ok(resumed.loop)
 race.time=63;p.slick=68;update();update()
 assert.equal(started.length,5)
 assert.equal(started.at(-1).offset,splash.offset)
 race.time=68;update()
 assert.ok(resumed.stopped)
})

const hotRod=select=>setup(null,null,false,false,null,select)

test('hot rod shifts, winds up for boost, and launches only on a successful second tap',async()=>{
 const {race,started,update,tap,toggleEffects}=await hotRod(r=>r.player)
 const p=race.player
 assert.equal(started.filter(s=>s.loop).length,6)
 race.time=5;p.v=56;update()
 const growl=started[1],fast=growl.playbackRate.value,song=soundtrack(started)
 p.boost=true;race.time=6;update()
 assert.ok(growl.playbackRate.value>fast)
 p.boost=false;race.time=59;update()
 const count=started.length
 race.time=60;tap();update()
 assert.ok(p.armed)
 for(const q of race.rivals)q.ghost=true
 tap();update()
 assert.equal(started.length,count)
 race.rivals[0].ghost=false
 tap();update();update()
 const launch=started.at(-1)
 assert.equal(started.length,count+1)
 assert.ok(!launch.loop)
 race.missiles[0].hit=true;race.missiles=[]
 update();update()
 assert.ok(launch.stopped)
 assert.equal(started.length,count+2)
 toggleEffects()
 assert.ok(started.every(s=>s===song||s.stopped))
})

test('incoming rocket follows the local warning, dives again after a miss and hits once through respawn',async()=>{
 const {race,started,update,panners,toggleEffects}=await hotRod(r=>r.rivals[0])
 const p=race.player,owner=race.rivals[0]
 race.time=61;p.s=3601;p.x=0
 const m={owner,target:race.rivals[1],since:60,misses:0,x:-2,s:-100}
 race.missiles=[m];update()
 assert.equal(started.length,1)
 m.target=p;update()
 const warning=started.at(-1)
 assert.ok(warning.loop&&panners[0].value<0)
 m.s=-10;m.x=2;update()
 const dive=started.at(-1)
 assert.ok(!dive.loop&&dive.level.value>0&&panners[0].value>0)
 m.misses++;m.since=race.time;update()
 assert.ok(dive.stopped)
 race.time+=.7;update()
 const again=started.at(-1)
 assert.notEqual(again,dive)
 assert.equal(again.offset,dive.offset)
 m.hit=true;race.missiles=[];p.respawnAt=race.time+1
 update();update()
 assert.ok(warning.stopped&&again.stopped)
 const boom=started.at(-1)
 assert.ok(!boom.stopped&&!boom.loop&&boom.level.value>.4)
 toggleEffects()
 assert.ok(boom.stopped)
})

test('a paused missile resumes without another launch, a burst ends the warning and mute stays silent',async()=>{
 const {race,started,update,toggleEffects}=await hotRod(r=>r.player)
 const p=race.player,q=race.rivals[0]
 race.time=61;update()
 const m={owner:p,target:q,called:true,since:61,misses:0,s:p.s-8,x:0}
 race.missiles=[m];update()
 const launch=started.at(-1)
 update({paused:true});update()
 assert.ok(launch.stopped)
 assert.equal(started.filter(s=>s.offset===launch.offset).length,1)
 m.burst=61.2;race.time=61.2;update()
 const burst=started.at(-1)
 assert.ok(!burst.loop&&burst.level.value<.4)
 toggleEffects()
 const count=started.length
 race.missiles=[];update()
 assert.ok(burst.stopped)
 assert.equal(started.length,count)
})

const turtleAudio=()=>setup(null,null,false,false,null,null,true)

test('turtle winds up under boost, warns faster near expiry and pops once',async()=>{
 const {race,started,update,tap,toggleEffects}=await turtleAudio()
 const p=race.player,roll=started[0]
 race.time=1;update()
 const song=soundtrack(started)
 p.v=60;race.time=4;update()
 const rate=roll.playbackRate.value
 p.boost=true;race.time=5;update()
 assert.ok(roll.playbackRate.value>rate)
 p.boost=false;race.time=60;update()
 const before=started.length
 tap();update();update()
 assert.equal(started.length,before+2)
 const since=started.length
 for(let i=1;i<1800;i++){
  race.time=60+i/120
  update()
 }
 const warnings=started.slice(since)
 assert.equal(warnings.filter(s=>s.level.value===.148).length,6)
 assert.equal(warnings.filter(s=>s.level.value===.119).length,6)
 assert.equal(warnings.filter(s=>s.level.value===.103).length,1)
 race.time=75;p.ultimateEnd=0;update();update()
 assert.equal(started.filter(s=>s.level.value===.298).length,1)
 toggleEffects()
 assert.ok(started.every(s=>s===song||s.stopped))
})

test('shield contacts share three pitches, never repeat in a row and do not replay after mute',async()=>{
 const {race,started,update,tap,toggleEffects}=await turtleAudio()
 const p=race.player
 race.time=60;tap();update()
 let last
 for(let i=1;i<=12;i++){
  const before=started.length
  race.time=p.shieldHitAt=60+i/2
  p.bump=i/12
  update();update()
  assert.equal(started.length,before+1)
  const hit=started.at(-1)
  assert.ok([1,1.035/.83,.691/.83].includes(hit.playbackRate.value))
  if(last){
   assert.equal(hit.offset,last.offset)
   assert.notEqual(hit.playbackRate.value,last.playbackRate.value)
  }
  last=hit
 }
 toggleEffects()
 assert.ok(last.stopped)
 race.time=p.shieldHitAt=67;update()
 const count=started.length
 toggleEffects()
 assert.equal(started.length,count+4)
})

const clockAudio=(select,turtle=false)=>setup(null,null,false,false,null,null,turtle,select)

test('clock car flies continuously, boosts and brakes, with separate plant, pull and strike sounds',async()=>{
 const {race,started,update,tap,toggleEffects}=await clockAudio(r=>r.player)
 const p=race.player,[core,,,jet]=started,idle=core.playbackRate.value
 assert.equal(started.length,5)
 race.time=5;p.v=60;update()
 const fast=core.playbackRate.value,song=soundtrack(started)
 assert.ok(fast>idle)
 race.time=6;p.boost=true;update()
 assert.ok(core.playbackRate.value>fast)
 const level=jet.level.value
 race.time=7;p.boost=false;p.slide=.8;update({braking:true})
 assert.ok(jet.level.value>level)
 assert.equal(started.length,5)
 p.bump=.6;update();update()
 assert.equal(started.length,6)
 race.time=60;tap();update();update()
 assert.equal(started.length,7)
 race.time=62;tap();update();update()
 assert.equal(started.length,8)
 const b=race.sword
 assert.equal(b.holder,null)
 race.time=b.takenAt=62.3;b.holder=race.rivals[0];update();update()
 assert.equal(started.at(-1).level.value,.27)
 race.time=63.15;b.stuck=true;update();update()
 assert.equal(started.at(-1).level.value,.25)
 assert.equal(new Set(started.slice(6).map(s=>s.offset)).size,4)
 assert.equal(started.length,10)
 toggleEffects()
 assert.ok(started.every(s=>s===song||s.stopped))
})

test('a leader hears the bonus only once the sword sticks, with no replay after pause',async()=>{
 const {race,started,update,tap}=await clockAudio(r=>r.player)
 race.player.s=100
 race.time=60;tap();update()
 race.time=62;tap();update()
 assert.equal(race.sword.holder,race.player)
 const count=started.length
 race.time=62.45;race.sword.stuck=true;update();update()
 assert.equal(started.length,count+1)
 assert.notEqual(started.at(-1).offset,started.at(-2).offset)
 update({paused:true});update()
 assert.equal(started.length,count+1+5)
})

test('only a nearby rival hears planting, only the holder hears the pull and a wreck preserves the strike',async()=>{
 const {race,started,update,toggleEffects}=await clockAudio(r=>r.rivals[0])
 const p=race.player,by=race.rivals[0]
 race.time=62;by.ultimateEnd=75
 race.sword={by,born:62,s:p.s+100,holder:null,stuck:false}
 update()
 assert.equal(started.length,1)
 race.sword.holder=race.rivals[1];update()
 assert.equal(started.length,1)
 const b=race.sword={by,born:62,s:p.s+16,holder:null,stuck:false}
 update();update()
 assert.equal(started.at(-1).level.value,.385)
 race.time=62.28;b.holder=p;update();update()
 assert.equal(started.length,3)
 race.time=b.goneAt=63.13;b.stuck=true;p.respawnAt=64.13;update();update()
 assert.equal(started.length,4)
 const strike=started.at(-1)
 assert.ok(!strike.stopped&&strike.level.value===.5)
 toggleEffects();toggleEffects()
 assert.ok(strike.stopped)
 assert.equal(started.length,4)
})

test('blocking a sword with the turtle shield plays one bounce without a pull or pierce',async()=>{
 const {race,started,update}=await clockAudio(r=>r.rivals[0],true)
 const p=race.player,by=race.rivals[0]
 race.time=p.ultimateStart=60;p.ultimateEnd=75;update()
 const b=race.sword={by,born:60,s:p.s+16,holder:null,stuck:false}
 update()
 const count=started.length
 b.holder=p;race.time=p.shieldHitAt=b.goneAt=60.25;update();update()
 assert.equal(started.length,count+1)
 race.sword=null;update()
 assert.equal(started.length,count+1)
})

const raiderAudio=()=>setup(null,null,false,false,null,null,false,null,true)

test('RC drive eases at cruise and follows boost, applied braking, sliding and hits',async()=>{
 const {race,started,decoded,update,toggleEffects}=await raiderAudio()
 const p=race.player,[pinion,,,,rub,regen]=started
 assert.equal(decoded.length,2)
 assert.equal(started.filter(s=>s.loop).length,7)
 assert.equal(pinion.level.value,0)
 race.time=1;p.v=30;update()
 const song=soundtrack(started),mid=pinion.level.value
 race.time=4;p.v=60;update()
 const fast=pinion.playbackRate.value
 assert.ok(pinion.level.value<mid)
 p.boost=true;race.time=5;update()
 assert.ok(pinion.playbackRate.value>fast)
 p.boost=false;race.playerBraking=true;p.slide=.6;race.time=6;update()
 assert.ok(pinion.playbackRate.value<fast&&rub.level.value>0&&regen.level.value>0)
 assert.equal(started.at(-1),song)
 p.bump=.8;update();update()
 assert.equal(started.length,10)
 toggleEffects()
 assert.ok(started.every(s=>s===song||s.stopped))
})

test('RC steering check runs once and only substantial steering movements pan the servo',async()=>{
 const {race,started,panners,update}=await raiderAudio()
 assert.deepEqual(panners.map(p=>p.value),[-.33,.33])
 update({paused:true});update()
 assert.equal(panners.length,2)
 race.time=1;race.player.lock=.3;update()
 assert.equal(panners.length,2)
 race.player.lock=.75;update();update()
 assert.equal(panners.at(-1).value,.33)
 race.time=1.2;race.player.lock=-.8;update()
 assert.equal(panners.length,3)
 race.time=1.6;update()
 assert.equal(panners.at(-1).value,-.33)
 race.player.respawnAt=2;update()
 assert.ok(started.filter(s=>s.buffer===started[0].buffer).every(s=>s.stopped))
})

test('RC control cues follow real autopilot transitions once and never replay on resume',async()=>{
 const {race,started,tap,update,toggleEffects}=await raiderAudio()
 const p=race.player
 race.time=60;update()
 const count=started.length
 tap();update();update()
 const engage=started.at(-1)
 assert.equal(started.length,count+1)
 assert.ok(!engage.loop)
 update({hidden:true});update()
 assert.equal(started.filter(s=>s.offset===engage.offset).length,1)
 p.lock=-.9;race.time=61;update()
 const servo=started.at(-1)
 assert.equal(servo.offset,started[6].offset)
 p.ultimateEnd=0;race.time=75;update();update()
 const release=started.at(-1)
 assert.ok(!release.loop&&release!==servo&&release.offset!==engage.offset)
 toggleEffects()
 p.ultimateEnd=95;race.time=80;update()
 toggleEffects()
 assert.equal(started.filter(s=>s.offset===engage.offset).length,1)
})

const cloudAudio=()=>setup(null,null,false,false,null,null,false,null,false,true)

test('Cloud Car fades all driving out, plays each ghost cue once and returns only when solid',async()=>{
 const {race,started,update,tap}=await cloudAudio()
 const p=race.player
 p.v=35;p.slide=.8;race.time=59;update()
 race.time=60;update()
 const motor=started[0],level=motor.level.value,song=started.at(-1)
 tap();update()
 const enter=started.at(-1)
 assert.ok(p.ghost&&!enter.loop&&enter!==song)
 race.time=60.25;update()
 assert.ok(Math.abs(motor.level.value-level/2)<1e-6)
 race.time=60.5;update()
 assert.ok(started.slice(0,6).every(s=>s.stopped))
 const count=started.length
 p.bump=.9;p.boost=true;race.time=67;update({braking:true})
 assert.equal(started.length,count)
 race.time=74;update();update()
 const exit=started.at(-1)
 assert.equal(started.length,count+1)
 assert.ok(!exit.loop&&exit.offset!==enter.offset)
 race.time=75;p.ghost=false;p.ultimateEnd=0;update()
 const idle=started[count+1]
 assert.equal(idle.level.value,0)
 race.time=75.45;update()
 const halfway=idle.level.value
 race.time=75.9;update()
 assert.ok(halfway>0&&Math.abs(idle.level.value-2*halfway)<1e-6)
 assert.equal(started.length,count+7)
 assert.ok(!song.stopped)
})

test('Cloud Car boost changes pitch and resuming in ghost mode never restarts driving or entry',async()=>{
 const {race,started,update,tap,toggleEffects}=await cloudAudio()
 const p=race.player,motor=started[2]
 race.time=59;p.v=32;update()
 const rate=motor.playbackRate.value
 p.boost=true;race.time=60;update()
 assert.ok(motor.playbackRate.value>rate)
 tap();race.time=63;update()
 toggleEffects();toggleEffects()
 update({paused:true});update()
 assert.ok(started.filter(s=>s.buffer===motor.buffer).every(s=>s.stopped))
})

test('horn plays once for each nearby wave and respects effects mute',async()=>{
 const {race,started,update,toggleEffects}=await setup()
 race.horn=true;race.time=1;update();await settle()
 const wave=by=>race.waves.push({by,born:race.time})
 const count=started.length
 wave(race.player);update();update()
 assert.equal(started.length,count+1)
 const own=started.at(-1)
 wave(race.rivals[0]);update()
 assert.ok(started.at(-1).level.value<own.level.value)
 wave({s:race.player.s+100,x:0});update()
 assert.equal(started.length,count+2)
 toggleEffects()
 assert.ok(own.stopped)
 wave(race.player);update();toggleEffects()
 assert.equal(started.length,count+2)
})

test('late decoding cannot replace the chosen track and each song loads once',async()=>{
 const pending={},events=[],loads=[]
 const modules={music:{mix:()=>({drain(){}}),create(ctx,circuit){
  loads.push(circuit)
  return new Promise(resolve=>pending[circuit]=()=>resolve(on=>{if(on)events.push(circuit)}))
 }}}
 const race={circuit:'city',player:{},cars:[],time:-3}
 const window={AudioContext:class{state='running'}}
 const ui=Function('modules','window','race',`
  const document={hidden:false},paused=false,draw=true,brake=false
  ${controls}
  return {unlockAudio,resetMusic}
 `)(modules,window,race)
 ui.unlockAudio()
 ui.resetMusic();race.circuit='kumo';ui.unlockAudio()
 pending.kumo();await settle()
 pending.city();await settle()
 assert.deepEqual(events,['kumo'])
 ui.resetMusic();race.circuit='city';ui.unlockAudio()
 assert.deepEqual(events,['kumo','city'])
 assert.deepEqual(loads,['city','kumo'])
})

test('wheel change plays once per activation and respects distance and effects mute',async()=>{
 const {race,started,update,toggleEffects}=await setup()
 race.wheel=true;race.time=1;update();await settle()
 const count=started.length
 race.player.wheelEnd=16
 update();update()
 assert.equal(started.length,count+1)
 const own=started.at(-1)
 race.rivals[0].wheelEnd=16
 update()
 assert.equal(started.length,count+2)
 assert.ok(started.at(-1).level.value<own.level.value)
 race.rivals[1].s=race.player.s+100
 race.rivals[1].wheelEnd=16
 update()
 assert.equal(started.length,count+2)
 toggleEffects()
 assert.ok(own.stopped)
 race.rivals[2].wheelEnd=16
 update();toggleEffects()
 assert.equal(started.length,count+2)
})

test('Tusker follows speed, boost and braking and roars once on a successful ultimate',async()=>{
 const {race,update,started,tap,toggleEffects}=await setup()
 const p=race.player
 p.ultimate='ram';race.time=61
 update();await settle()
 const loops=started.filter(s=>s.loop&&s.loopEnd<12)
 assert.equal(loops.length,3)
 const rate=loops[1].playbackRate.value
 p.v=42;update()
 assert.ok(loops[1].playbackRate.value>rate)
 const n=started.length
 p.boost=true;update();update()
 assert.equal(started.length,n+1)
 p.boost=false;update({braking:true});update({braking:true})
 assert.equal(started.length,n+2)
 tap();update();update()
 assert.equal(started.length,n+3)
 assert.equal(started.at(-1).offset,414282/48000)
 toggleEffects()
 assert.ok(loops.every(s=>s.stopped))
 toggleEffects();update()
 assert.equal(started.length,n+6)
 p.respawnAt=62;update()
 assert.ok(started.slice(-3).every(s=>s.stopped))
})

test('nearby CPU Tusker roars and lands hits without replaying muted or distant cues',async()=>{
 const {race,started,update,toggleEffects}=await setup()
 const c=race.rivals[0]
 c.ultimate='ram';race.time=65
 update();await settle()
 const n=started.length
 Object.assign(c,{tusks:true,ultimateStart:65,ultimateEnd:80})
 update();update()
 assert.equal(started.length,n+1)
 const roar=started.at(-1)
 assert.ok(!roar.loop&&roar.level.value<.57)
 c.ramHitAt=65;update();update()
 assert.equal(started.length,n+2)
 assert.equal(started.at(-1).offset,527384/48000)
 toggleEffects()
 race.time=66;c.ramHitAt=66;update();toggleEffects()
 c.s=race.player.s+75;race.time=67;c.ramHitAt=67;update()
 c.s=race.player.s;update()
 assert.equal(started.length,n+2)
})
