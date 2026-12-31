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

async function setup(){
 const started=[],decoded=[]
 const ctx={
  state:'running',currentTime:0,
  decodeAudioData(bytes){decoded.push(bytes);return bytes},
  createGain:()=>({gain:{setTargetAtTime(value){this.value=value}},connect(){}}),
  createBufferSource:()=>({connect(volume){this.level=volume.gain},
   start(t,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}})
 }
 const modules={}
 Function('modules',audio)(modules)
 const window={AudioContext:class{constructor(){return ctx}}}
 const music={setAttribute(name,value){this[name]=value}}
 const race={time:-1,player:{model:halo,v:0}}
 const ui=Function('modules','window','music','race',`
  const document={hidden:false}
  let paused=false,draw=false
  ${controls}
  return {unlockAudio,toggleMusic,update({paused:p=false,draw:d=false,hidden=false}={}){
   paused=p;draw=d;document.hidden=hidden;updateMusic()
  }}
 `)(modules,window,music,race)
 ui.unlockAudio()
 await new Promise(resolve=>setImmediate(resolve))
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
 const music={setAttribute(name,value){this[name]=value}},race={time:1,player:{model:halo}}
 const window={AudioContext:class{state='running'}}
 let loads=0,playing,finish
 const modules={music:{create(){loads++;return new Promise(resolve=>{finish=resolve})}}}
 const ui=Function('modules','window','music','race',`
  const document={hidden:false},paused=false,draw=false
  ${controls}
  return {toggleMusic,unlockAudio}
 `)(modules,window,music,race)
 ui.unlockAudio()
 ui.unlockAudio()
 ui.toggleMusic()
 finish(on=>{playing=on})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(playing,false)
 assert.equal(music['aria-pressed'],'false')
 ui.toggleMusic()
 assert.ok(playing)
 assert.equal(music['aria-label'],'Mute music')
 assert.equal(loads,1)
})
