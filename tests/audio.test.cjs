// Run with node --test. Record the game's Web Audio calls without a sound device.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const audio=html.slice(html.indexOf('modules.music='),html.indexOf('modules.game='))
const controls=html.slice(html.indexOf('let context,playMusic,'),html.indexOf('function setText('))
const garage=Array.from(html.matchAll(/return \{name:'([^']+)',/g),m=>m[1])
const halo=garage.indexOf('black hoop-wing car')

const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const settle=()=>new Promise(resolve=>setImmediate(resolve))
async function setup(truck){
 const started=[],decoded=[]
 const ctx={
  state:'running',currentTime:0,
  decodeAudioData(bytes){decoded.push(bytes);return bytes},
  createGain:()=>({gain:{setTargetAtTime(value){this.value=value}},connect(){}}),
  createBufferSource:()=>({playbackRate:{setTargetAtTime(value){this.value=value}},connect(volume){this.level=volume.gain},
   start(t,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}})
 }
 const modules={}
 Function('modules',physics+audio)(modules)
 const window={AudioContext:class{constructor(){return ctx}}}
 const music={setAttribute(name,value){this[name]=value}}
 const race=modules.race.newRace()
 race.time=-1
 race.player.model=halo
 if(truck)truck(race).ultimate='bloom'
 const ui=Function('modules','window','music','race','effects',`
  const document={hidden:false}
  let paused=false,draw=false,brake=false
  ${controls}
  return {unlockAudio,toggleMusic,toggleEffects,update({paused:p=false,draw:d=false,hidden=false}={}){
   paused=p;draw=d;document.hidden=hidden;updateMusic()
  }}
 `)(modules,window,music,race,{setAttribute(){}})
 ui.unlockAudio()
 await settle()
 return {race,started,decoded,ctx,music,...ui}
}

test('the black car drives, boosts and teleports with only the music playing',async()=>{
 const {race,started,decoded,update,toggleMusic}=await setup()
 assert.ok(halo>=0)
 race.time=0;update()
 race.player.v=40;update()
 race.player.boost=true;update()
 race.player.ultimateEnd=16;update()
 race.player.warpedAt=1;update()
 assert.equal(decoded.length,1)
 assert.equal(started.length,1)
 assert.equal(started[0].buffer,decoded[0])
 toggleMusic()
 race.player.warpedAt=2;update()
 assert.ok(started[0].stopped)
 assert.equal(started.length,1)
})

test('music loops for every car and starts only when racing',async()=>{
 const {race,started,update}=await setup()
 assert.ok(garage.length>=10)
 update()
 race.time=0;update({draw:true});update({hidden:true});update({paused:true})
 assert.equal(started.length,0)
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
 const {race,started,ctx,update,toggleMusic}=await setup()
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
 update({draw:true});update()
 assert.equal(started.at(-1).offset,loopStart)
})

test('muting during music decode stays muted and unmuting reuses the track',async()=>{
 const music={setAttribute(name,value){this[name]=value}},race={time:1,player:{model:halo},cars:[]}
 const window={AudioContext:class{state='running'}}
 let loads=0,playing,finish
 const modules={music:{create(){loads++;return new Promise(resolve=>{finish=resolve})}}}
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
 assert.equal(started.length,4)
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
  assert.ok(started.every(s=>s.stopped))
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
