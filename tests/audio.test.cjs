// Run with node --test. Record the game's Web Audio calls without a sound device.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const electric=html.slice(html.indexOf('modules.electric='),html.indexOf('modules.game='))
const control=html.slice(html.indexOf('function updateSound('),html.indexOf('function soundState('))
const garage=Array.from(html.matchAll(/return \{name:'([^']+)',(.+)\}/g),
 m=>({name:m[1],sound:m[2].match(/sound:'(\w+)'/)?.[1]}))
const halo=garage.findIndex(c=>c.name==='black hoop-wing car')

async function setup(){
 const started=[]
 const param=()=>({cancelScheduledValues(){},setTargetAtTime(value){this.value=value}})
 const ctx={
  currentTime:0,
  decodeAudioData:bytes=>bytes,
  createGain:()=>({gain:param(),connect(){}}),
  createBiquadFilter:()=>({frequency:param(),Q:param(),connect(){}}),
  createBufferSource:()=>({playbackRate:param(),connect(){},
   start(t,offset){this.offset=offset;started.push(this)},stop(){this.stopped=true}})
 }
 const modules={race:{topSpeed:60}}
 Function('modules',electric)(modules)
 const mix=await modules.electric.create(ctx)
 const race={time:1,player:{model:halo,v:12,boost:false},ultimateEnd:0}
 const update=Function('garage','mix','race',`
  return ({enabled=true,paused=false,draw=false,hidden=false,brake=false,warp=false}={})=>{
   const document={hidden}
   ${control}
   updateSound(warp)
  }`)(garage,mix,race)
 return {race,started,update}
}

test('only the black hoop-wing car makes sound, from GO until the finish',async()=>{
 const {race,started,update}=await setup()
 assert.ok(halo>=0&&garage.length>=6)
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
 race.time=0;update()
 const [motor]=started,rate=motor.playbackRate.value
 race.player.v=55;update()
 assert.ok(motor.loop&&motor.playbackRate.value>rate)
 race.done=true;update()
 assert.ok(motor.stopped)
 assert.equal(started.length,1)
})

test('boost and ultimate share a jet, and teleport plays a single separate hit',async()=>{
 const {race,started,update}=await setup()
 update()
 race.player.boost=true;update()
 race.ultimateEnd=16;update()
 race.player.boost=false;update()
 assert.equal(started.length,2)
 const [motor,jet]=started
 assert.ok(jet.loop&&!jet.stopped)
 update({warp:true});update()
 assert.equal(started.length,3)
 assert.ok(!started[2].loop)
 update({paused:true})
 assert.ok(started.every(s=>s.stopped))
 update()
 const resumed=started[4]
 assert.equal(resumed.buffer,jet.buffer)
 assert.equal(resumed.offset,jet.loopStart,'skip the initial rush on resume')
 race.ultimateEnd=0;update()
 assert.ok(resumed.stopped&&!started[3].stopped)
 assert.equal(started[3].buffer,motor.buffer)
 update({enabled:false})
 assert.ok(started.every(s=>s.stopped))
})
