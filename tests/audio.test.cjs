// Run with node --test. Record the game's Web Audio calls without a sound device.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const audio=html.slice(html.indexOf('modules.music='),html.indexOf('modules.game='))
const control=html.slice(html.indexOf('function updateSound('),html.indexOf('function soundState('))
const garage=Array.from(html.matchAll(/return \{name:'([^']+)',(.+)\}/g),
 m=>({name:m[1],sound:m[2].match(/sound:'(\w+)'/)?.[1]}))
const halo=garage.findIndex(c=>c.name==='black hoop-wing car')

async function setup(withMusic=false){
 const started=[]
 const param=()=>({cancelScheduledValues(){},setTargetAtTime(value){this.value=value}})
 const ctx={
  currentTime:0,
  decodeAudioData:bytes=>bytes,
  createGain:()=>({gain:param(),connect(){}}),
  createBiquadFilter:()=>({frequency:param(),Q:param(),connect(){}}),
  createBufferSource:()=>({playbackRate:param(),detune:param(),connect(volume){this.level=volume.gain},
   start(t,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}})
 }
 const modules={race:{topSpeed:60}}
 Function('modules',audio)(modules)
 const mix=await modules.electric.create(ctx)
 const playMusic=withMusic?await modules.music.create(ctx):null
 const race={time:1,player:{model:halo,v:12,boost:false,ultimateEnd:0}}
 const update=Function('garage','mix','playMusic','race',`
  return ({enabled=true,musicOn=true,paused=false,draw=false,hidden=false,brake=false,warp=false}={})=>{
   const document={hidden}
   ${control}
   updateSound(warp)
  }`)(garage,mix,playMusic,race)
 return {race,started,update,ctx}
}

test('only the black hoop-wing car makes motor and road sounds, from GO until the finish',async()=>{
 const {race,started,update}=await setup()
 assert.ok(halo>=0&&garage.length>=10)
 for(const [model] of garage.entries()){
  if(model===halo)continue
  race.player.model=model
  race.player.boost=true
  update()
 }
 race.player.model=halo
 race.player.boost=false
 update({enabled:false});update({draw:true});update({paused:true});update({hidden:true})
 race.time=-1;update()
 assert.equal(started.length,0)
 race.time=0;race.player.v=0;update()
 const [motor,road]=started,rate=motor.playbackRate.value
 assert.equal(motor.level.value,0)
 assert.equal(road.level.value,0)
 race.player.v=20;update()
 const load=motor.level.value,rolling=road.level.value
 update({brake:true})
 assert.ok(motor.level.value<load&&road.level.value===rolling)
 race.player.v=55;update()
 assert.ok(motor.loop&&motor.playbackRate.value>rate)
 assert.ok(road.loop&&road.level.value>rolling)
 race.done=true;update()
 assert.ok(motor.stopped&&road.stopped)
 assert.equal(started.length,2)
})

test('boost and ultimate speed up the running motor once, leaving road noise tied to speed',async()=>{
 const {race,started,update}=await setup()
 race.player.v=60;update()
 const [motor,road]=started
 const pitch=()=>motor.playbackRate.value*2**(motor.detune.value/1200)
 const cruise=pitch(),level=motor.level.value
 const roadRate=road.playbackRate.value,roadLevel=road.level.value
 race.player.boost=true;update()
 const boosted=pitch()
 assert.ok(boosted>cruise&&motor.level.value>level)
 assert.equal(road.playbackRate.value,roadRate)
 assert.equal(road.level.value,roadLevel)
 race.player.ultimateEnd=16;update()
 assert.equal(pitch(),boosted)
 race.player.boost=false;update()
 assert.equal(pitch(),boosted)
 update({brake:true})
 assert.equal(pitch(),cruise)
 update()
 assert.equal(pitch(),boosted)
 race.player.ultimateEnd=0;update()
 assert.equal(pitch(),cruise)
 assert.equal(motor.level.value,level)
 assert.equal(started.length,2)
 assert.ok(!motor.stopped&&!road.stopped)
})

test('teleport adds just one hit and resuming the ultimate restarts only the driving loops',async()=>{
 const {race,started,update}=await setup()
 race.player.ultimateEnd=16;update()
 const [motor,road]=started
 update({warp:true});update()
 assert.equal(started.length,3)
 assert.ok(!started[2].loop)
 update({paused:true})
 assert.ok(started.every(s=>s.stopped))
 update()
 assert.equal(started.length,5)
 const [newMotor,newRoad]=started.slice(3)
 assert.equal(newMotor.buffer,motor.buffer)
 assert.equal(newMotor.detune.value,motor.detune.value)
 assert.equal(newRoad.buffer,road.buffer)
 update({enabled:false})
 assert.ok(started.every(s=>s.stopped))
})

test('music loops for every car, independent of engine and teleport effects',async()=>{
 const {race,started,update}=await setup(true)
 race.time=-1;update()
 race.time=0;update({draw:true});update({hidden:true});update({paused:true})
 assert.equal(started.length,0)
 for(const [model] of garage.entries()){
  race.player.model=model
  update({enabled:false})
 }
 assert.equal(started.length,1)
 const [song]=started
 assert.ok(song.loop&&song.loopEnd>song.loopStart)
 assert.equal(song.offset,song.loopStart)
 assert.ok(song.level.value>0&&song.level.value<1)
 race.player.model=halo
 update()
 const [,motor,road]=started
 update({musicOn:false,warp:true})
 assert.ok(song.stopped&&!motor.stopped&&!road.stopped)
 assert.equal(started.length,4)
 update({enabled:false})
 assert.ok(motor.stopped&&road.stopped)
 assert.equal(started.length,5)
 assert.equal(started[4].buffer,song.buffer)
})

test('pause, hiding and mute preserve the loop position, a fresh race restarts it',async()=>{
 const {race,started,ctx,update}=await setup(true)
 race.player.model=garage.findIndex(car=>!car.sound)
 update()
 const {loopStart,loopEnd}=started[0]
 ctx.currentTime=loopEnd-loopStart+2
 for(const state of [{paused:true},{hidden:true},{musicOn:false}]){
  const last=started.at(-1)
  update(state)
  assert.ok(last.stopped)
  ctx.currentTime+=5
  update()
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

test('muting during music decode stays muted and never reloads the effects',async()=>{
 const buttons=()=>({setAttribute(name,value){this[name]=value}})
 const music=buttons(),sound=buttons(),race={time:1,player:{model:halo}}
 const window={AudioContext:class{state='running'}}
 let loads=0,effects=0,playing,audible,finish
 const modules={
  music:{create(){loads++;return new Promise(resolve=>{finish=resolve})}},
  electric:{async create(){effects++;return (r,braking,on)=>{audible=on}}}
 }
 const controls=html.slice(html.indexOf('let context,mix,'),html.indexOf('function setText('))
 const ui=Function('modules','window','music','sound','race','garage',`
  const document={hidden:false},paused=false,draw=false,brake=false
  ${controls}
  return {toggleMusic,toggleSound,unlockAudio}
 `)(modules,window,music,sound,race,garage)
 ui.unlockAudio()
 ui.unlockAudio()
 assert.equal(effects,0)
 ui.toggleMusic()
 ui.toggleSound()
 finish(on=>{playing=on})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(playing,false)
 assert.equal(audible,true)
 assert.equal(music['aria-pressed'],'false')
 assert.equal(sound['aria-pressed'],'true')
 ui.toggleMusic()
 assert.ok(playing&&audible)
 ui.toggleSound()
 assert.ok(playing&&!audible)
 assert.equal(music['aria-label'],'Mute music')
 assert.equal(loads,1)
 assert.equal(effects,1)
})
