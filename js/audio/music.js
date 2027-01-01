'use strict'
modules.music=(()=>{
// Waterfront Shift and Kumo Sky Remix share the 132 BPM pulse.
const {track,kumo}=modules.samples
function decode(ctx,track){
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(track):Uint8Array.from(atob(track),c=>c.charCodeAt(0))
 return ctx.decodeAudioData(bytes.buffer)
}
async function create(ctx,circuit){
 const sky=circuit==='kumo'
 const buffer=await decode(ctx,sky?kumo:track)
 // Both ends have 120 ms of wraparound audio to keep MP3 padding off the beat.
 const start=.12,duration=(sky?32:48)*4*60/132
 let source,volume,started,offset=0
 let lowered=false
 return function play(active,reset,duck=false){
  if(!source&&!active){
   if(reset)offset=0
   return
  }
  const t=ctx.currentTime,level=duck?.021:.21
  if(source&&active){
   if(duck!==lowered)volume.gain.setTargetAtTime(level,t,duck?.095:.118)
   lowered=duck
   return
  }
  lowered=duck
  if(!active){
   offset=reset?0:(offset+t-started)%duration
   volume.gain.setTargetAtTime(0,t,.012)
   source.stop(t+.075)
   source=null
   return
  }
  source=ctx.createBufferSource()
  source.buffer=buffer
  source.loop=true
  source.loopStart=start
  source.loopEnd=start+duration
  volume=ctx.createGain()
  volume.gain.value=0
  volume.gain.setTargetAtTime(level,t,.012)
  source.connect(volume)
  volume.connect(mix(ctx).input)
  const output=volume
  source.onended=()=>output.disconnect()
  started=t
  source.start(t,start+offset)
 }
}
// One offline MP3. Start and length are in 48 kHz frames. Each loop is
// surrounded by 120 ms of itself so the encoder can't smear a neighbour into it.
const {bank}=modules.samples
const clips={
 low:[5760,86150],mid:[103430,260746],high:[375696,47387],
 rub:[633323,62800],
 hit:[707643,41856],luau:[761019,349220]
}
function samplePlayer(ctx,buffer,clips,effects){
 return function play(name,level,rate=1,loop=false,pan,delay=0){
  const [first,length]=clips[name],start=first/48000,duration=length/48000
  const source=ctx.createBufferSource(),output=ctx.createGain(),t=ctx.currentTime
  source.buffer=buffer
  source.playbackRate.value=rate
  source.connect(output)
  const stereo=pan===undefined?null:ctx.createStereoPanner?.()
  if(stereo){
   stereo.pan.value=pan
   output.connect(stereo)
   stereo.connect(mix(ctx).input)
  }else output.connect(mix(ctx).input)
  output.gain.value=0
  output.gain.setTargetAtTime(level,t,name==='luau'?.052:.008)
  source.onended=()=>{output.disconnect();stereo?.disconnect();effects.delete(voice)}
  const voice={
   tune(gain,speed,side){
    if(stereo)stereo.pan.setTargetAtTime(side,ctx.currentTime,.035)
    output.gain.setTargetAtTime(gain,ctx.currentTime,.04)
    source.playbackRate.setTargetAtTime(speed,ctx.currentTime,.055)
   },
   stop(){
    output.gain.setTargetAtTime(0,ctx.currentTime,.003)
    source.stop(ctx.currentTime+.018)
    effects.delete(voice)
   }
  }
  if(loop){
   source.loop=true
   source.loopStart=start
   source.loopEnd=start+duration
   source.start(t,start)
  }else source.start(t+delay,start,duration)
  if(name!=='luau')effects.add(voice)
  return voice
 }
}
async function createBloomAudio(ctx){
 const effects=new Set(),thresholds=[23,42,59]
 const play=samplePlayer(ctx,await decode(ctx,bank),clips,effects)
 let song,engine,bump=0,gear=0,shifted=-1,lastHit=-1,previous,pitch=0
 // Monster Luau follows the actual obstruction, never the lingering petals.
 // Even when the sword reverses Bloom the truck driver hears only race music.
 function update(r,driving,musicOn,effectsOn,braking){
  const p=r.player,truck=p.ultimate==='bloom'
  const affected=driving&&musicOn&&r.time>=0&&!truck&&modules.race.inBloom(r,p)
  if(affected&&!song)song=play('luau',.345,1,true)
  if(!affected&&song){song.stop();song=null}
  const now=r.time,v=p.v,bloom=p.ultimateEnd>now&&p.ultimateEnd>0
  if(!driving||!truck||!effectsOn||p.respawnAt||p.finishTime!==null){
   for(const sound of effects)sound.stop()
   engine=previous=null
   pitch=0
   bump=p.bump
   gear=0
   shifted=lastHit=-1
   return affected
  }

  if(!engine)engine=['low','mid','high','rub'].map(name=>play(name,0,1,true))
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.44*Math.sqrt(p.bump),.91)
   lastHit=now
  }
  bump=p.bump

  // Shift by road speed, with hysteresis to keep a corner from hunting
  // between gears. Only the audio shifts. Race acceleration stays unchanged.
  const before=gear
  while(v>thresholds[gear])gear++
  while(gear&&v<thresholds[gear-1]-5)gear--
  if(gear!==before)shifted=now
  // Both speed bonuses wind up the same engine. Smooth against race time,
  // including the instant 10% speed change when Bloom starts or ends.
  const dt=previous==null?0:Math.max(0,now-previous)
  previous=now
  const power=p.boost||bloom
  pitch+=((power?1:0)-pitch)*(1-Math.exp(-dt/(power?.27:.32)))
  const load=now<0?0:braking?.23:1
  const shift=shifted>=0?Math.min(1,.68+2*(now-shifted)):1
  const motor=Math.min(1,v/9)*(.45+.55*load)*shift
  // Ease the short full-throttle sample out at cruising speed. A little
  // movement in the longer exhaust and idle layers keeps the tone alive.
  const cruise=Math.min(1,Math.max(0,(v-48)/12))
  const variation=.58*Math.sin(1.61*now)+.42*Math.sin(3.73*now+.7)
  const rpm=.38+.074*load+.0165*Math.min(v,60)-.18*gear+.175*pitch
  const [low,mid,high,rub]=engine
  low.tune(.045+.18*Math.exp(-v/17)+.026*cruise,.93+.49*load+Math.min(v,60)*.009-gear*.06+.22*pitch)
  const surge=power?4*pitch*(1-pitch):0
  const exhaust=1-.10*cruise+.06*cruise*variation+.18*pitch+.28*surge
  mid.tune(.127*motor*exhaust,1.16*rpm*(1+.012*cruise*variation))
  high.tune(.146*motor*(1-cruise),rpm)
  rub.tune(.159*p.slide*Math.min(1,v/16),.72+.003*v)
  return affected
 }
 return update
}
// The coupe has its own offline sample bank, decoded only in races with it.
// Each pair is the first frame and length at 48 kHz, after wraparound padding.
const {coupeBank}=modules.samples
const coupeClips={
 idle:[5760,201756],rasp:[219036,91330],snarl:[321886,47739],
 bark:[381145,7344],lift:[400009,38976],rub:[450505,95080],hit:[557105,41856],
 ignite:[610481,133440],burn:[755441,208800],warning:[975761,187680]
}
async function createCoupeAudio(ctx){
 const {clamp,onFire,fireHeat,fireWarning}=modules.race
 const effects=new Set()
 const play=samplePlayer(ctx,await decode(ctx,coupeBank),coupeClips,effects)
 const shifts=[17,32,46,56]
 // Pitch at the bottom of each gear and rise per metre/second.
 const base=[.45,.685,.797,.878,.92],slope=[.029,.022,.019,.017,.016]
 let engine,warning,flames,previous,gear=0,shifted=-1,pitch=0
 let braking=false,bump=0,lastHit=-1,lit=false

 function updateFire(r){
  const p=r.player,age=r.time-p.ultimateStart
  // A resume, respawn or late audio unlock mustn't replay the ignition.
  const active=onFire(r)
  if(active&&!lit&&age<.3)play('ignite',.37)
  lit=active
  if(p.blaze){
   if(!flames)flames=play('burn',0,1,true)
   const level=.13*clamp((age-.25)/.85,0,1)+.06*clamp((age-1.1)/1.4,0,1)
   flames.tune(fireHeat(p)*(active?level:.19)/.85,1)
  }else if(flames){
   flames.stop()
   flames=null
  }
 }

 function updateWarning(r){
  const glow=fireWarning(r)
  if(!glow){
   if(warning)warning.stop()
   warning=null
   return
  }
  if(!warning)warning=play('warning',0,.85,true,2*glow.side)
  warning.tune(.438*glow.strength,.85+.27*glow.strength,2*glow.side)
 }

 return function update(r,driving,effectsOn,brake){
  const p=r.player,owner=p.ultimate==='fire',now=r.time,v=p.v
  if(!driving||!effectsOn||p.respawnAt||p.finishTime!==null){
   for(const sound of effects)sound.stop()
   engine=warning=flames=previous=null
   lit=onFire(r)
   return
  }
  if(!owner){
   if(now>=0)updateWarning(r)
   return
  }
  updateFire(r)
  if(!engine){
   engine=['idle','rasp','snarl','rub'].map(name=>play(name,0,1,true))
   gear=shifts.filter(speed=>v>speed).length
   previous=now
   shifted=lastHit=-1
   pitch=p.boost||lit?1:0
   braking=brake
   bump=p.bump
  }

  const dt=Math.max(0,now-previous),power=p.boost||lit
  previous=now
  pitch+=((power?1:0)-pitch)*(1-Math.exp(-dt/(power?.24:.31)))
  const before=gear
  while(v>shifts[gear])gear++
  while(gear&&v<shifts[gear-1]-4)gear--
  if(gear!==before){
   shifted=now
   if(gear>before)play('bark',.083,1.06-.023*before)
  }
  if(brake&&!braking&&v>13)play('lift',.12)
  braking=brake
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.32*Math.sqrt(p.bump),1.25)
   lastHit=now
  }
  bump=p.bump

  // Briefly lift between gears, then back off the rasp on long straights.
  const age=now-shifted,shift=1-.42*clamp(1-age/.149,0,1)
  const attack=1-.45*clamp((.174-age)/.11,0,1)
  const load=now<0?0:brake?.22:1,vel=Math.min(60,v),cruise=clamp((v-49)/11,0,1)
  const spin=base[gear]+(vel-(shifts[gear-1]||0))*slope[gear]
  const variation=.006*Math.sin(now*2.19)+.004*Math.sin(now*4.35)
  const rpm=spin+.164*pitch+variation-.052*(1-load)
  const motor=shift*attack*(.43+.57*load)*clamp(v/6,0,1),surge=4*pitch*(1-pitch)
  const [idle,rasp,snarl,tires]=engine
  idle.tune(.044+.138*Math.exp(-v/14),.975*(.99+.34*load+vel*.011+.16*pitch))
  rasp.tune(motor*(.176-.086*cruise+.009*pitch+.047*surge),rpm)
  snarl.tune(.91*motor*(.079-.068*cruise+.047*surge+.002*pitch),rpm)
  tires.tune(.143*p.slide,.86+.0038*v)
 }
}
// Black hoop-wing car. Clip offsets and lengths are in 48 kHz frames.
const {electricBank}=modules.samples
const electricClips={
 field:[5760,263731],rotor:[281011,189293],inverter:[481824,175324],
 coil:[668668,261514],roadbed:[941702,174159],rub:[1127381,95080],
 hit:[1233981,41856],jump:[1287357,20160],reverse:[1319037,20160]
}
async function createElectricAudio(ctx){
 const {clamp,topSpeed}=modules.race
 const buffer=await decode(ctx,electricBank)
 const driving=new Set(),flashes=new Set()
 const play=samplePlayer(ctx,buffer,electricClips,driving)
 const flash=samplePlayer(ctx,buffer,electricClips,flashes)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 let motor,previous,charge,braking,bump,lastHit,jumped=-Infinity

 // Trigger once alongside the white flash. A landing can end the race or
 // wreck the car immediately, so the jump has its own short lifetime.
 function jump(way){
  jumped=ctx.currentTime
  flash(way<0?'reverse':'jump',.455)
 }
 function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v
  if(!enabled||p.ultimate!=='teleport'){
   for(const voice of flashes)voice.stop()
   jumped=-Infinity
  }
  if(!enabled||p.ultimate!=='teleport'||r.done||p.respawnAt||p.finishTime!==null){
   for(const voice of driving)voice.stop()
   motor=null
   return
  }
  const power=p.boost||p.ultimateEnd>0&&p.ultimateEnd>now
  if(!motor){
   motor=['field','rotor','inverter','roadbed','rub','coil','field'].map(name=>play(name,0,1,true))
   previous=now
   charge=power?1:0
   braking=brake?1:0
   bump=p.bump
   lastHit=-Infinity
  }
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.228*p.bump**.7,1.33)
   lastHit=now
  }
  bump=p.bump
  // Single-speed drive. Both speed bonuses wind up the same motor.
  const dt=Math.max(0,now-previous)
  previous=now
  charge+=((power?1:0)-charge)*(1-Math.exp(-dt/.155))
  braking+=((brake?1:0)-braking)*(1-Math.exp(-dt/.075))
  const surge=power?4*charge*(1-charge):0
  const road=Math.min(1,v/topSpeed),speed=road+.164*charge
  const cruise=ease((road-.73)/.27),variation=.004*Math.sin(now*1.9)+.003*Math.sin(now*3.4)
  // Make room for the jump, then bring the motor back at the same speed.
  const level=.25+.75*ease((ctx.currentTime-jumped-.078)/.134)
  const load=level*(1-.62*braking)
  const [field,rotor,inverter,tires,slide,coil,glow]=motor
  field.tune(level*(.143-.065*road+.012*charge),.66+.63*speed+variation)
  rotor.tune(load*ease(v/9)*(.073-.038*cruise+.011*charge+.029*surge),.24+1.09*speed+variation)
  inverter.tune(.023*ease((v-1)/14)*(1-.68*cruise)*load+level*(.008*charge+.026*surge+.029*braking),.36+.91*speed+variation)
  tires.tune(level*(.066*road**1.4+.06*p.rumble),.58+.55*speed)
  slide.tune(level*.124*p.slide,.91+.19*road)
  coil.tune(load*ease(v/11)*(.104-.063*cruise+.021*charge+.065*surge)+level*.028*braking,.63+1.21*speed+variation)
  glow.tune(load*ease((v-1)/14)*(.039-.025*cruise+.021*charge+.037*surge),1.32+2.42*speed+variation)
 }
 return {update,jump}
}
// All music and effects share one stereo mix, including warnings and Bloom.
// The same pallor that drains the screen controls both fades.
const buses=new WeakMap()
function mix(ctx){
 if(buses.has(ctx))return buses.get(ctx)
 const input=ctx.createGain(),dry=ctx.createGain(),wet=ctx.createGain()
 function send(from,to,level){
  const gain=ctx.createGain()
  gain.gain.value=level
  from.connect(gain)
  gain.connect(to)
 }
 function lowpass(from,hz){
  const filter=ctx.createBiquadFilter()
  filter.type='lowpass'
  filter.frequency.value=hz
  filter.Q.value=-3
  from.connect(filter)
  return filter
 }
 input.connect(dry)
 dry.connect(ctx.destination)
 wet.gain.value=0
 wet.connect(ctx.destination)
 const low=lowpass(input,510),deep=lowpass(low,350)
 send(low,wet,.65)
 send(deep,wet,.35)
 for(const [seconds,level] of [[.073,.26],[.158,.13]]){
  const echo=ctx.createDelay()
  echo.delayTime.value=seconds
  deep.connect(echo)
  send(echo,wet,level)
 }
 let previous=0
 function drain(amount){
  if(previous===amount)return
  previous=amount
  const depth=.5-.5*Math.cos(Math.PI*amount)
  dry.gain.setTargetAtTime(1-depth,ctx.currentTime,.009)
  wet.gain.setTargetAtTime(.89*depth,ctx.currentTime,.009)
 }
 const bus={input,drain}
 buses.set(ctx,bus)
 return bus
}

const {boxBank}=modules.samples
const boxClips={
 flutter:[5760, 189600],
 body:[206880, 189600],
 scrap:[408000, 262100],
 road:[681620, 171759],
 rub:[864899, 96480],
 flex:[972899, 54240],
 impact:[1038659, 46560],
 spill:[1096739, 52800],
 zip:[1161059, 32160],
 rip:[1204739, 56160],
 snap:[1272419, 29280]
}
async function createBoxAudio(ctx){
 const {clamp,topSpeed}=modules.race
 const voices=new Set()
 const play=samplePlayer(ctx,await decode(ctx,boxBank),boxClips,voices)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 let loops,previous,charge,bump,lastHit,lastFlex,boost,active,braking,moving,fast
 return function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v
  if(!enabled||p.ultimate!=='drain'||p.respawnAt||p.finishTime!==null){
   for(const voice of voices)voice.stop()
   loops=null
   return
  }
  const draining=p.ultimateEnd>0&&p.ultimateEnd>now
  const power=p.boost||draining
  if(!loops){
   loops=['flutter','body','scrap','road','rub'].map(name=>play(name,0,1,true))
   previous=now
   charge=power?1:0
   bump=p.bump
   lastHit=lastFlex=-Infinity
   boost=p.boost;active=draining;braking=brake;moving=v>0;fast=v>=35
   if(now<0)play('flex',.096,.87,false,-.13)
  }
  if(p.bump>bump&&now-lastHit>.16){
   play('impact',.336*p.bump**.7,1.08)
   play('spill',.168*p.bump**.7,.88,false,.2)
   lastHit=now
  }
  if(draining&&!active){
   play('flex',.128,1.27,false,-.1)
   play('rip',.184,.89)
   play('snap',.233,.85,false,undefined,.37)
  }else if(p.boost&&!boost){
   play('flex',.112,1.28,false,.12)
   play('zip',.104,1.32)
  }else if(now-lastFlex>.45){
   if(!moving&&v>0)play('flex',.136,1.13,false,.1)
   else if(brake&&!braking&&v>5)play('flex',.112,.95,false,.15)
   else if(boost&&!p.boost)play('flex',.072,.93,false,-.08)
   else if(!fast&&v>=35)play('flex',.056,.91,false,-.12)
  }
  if((!moving&&v>0)||(brake&&!braking)||boost!==p.boost||(!fast&&v>=35))lastFlex=now
  bump=p.bump;boost=p.boost;active=draining;braking=brake;moving=v>0;fast=v>=35
  // Flaps speed up under load but settle into the road noise at cruise.
  charge+=((power?1:0)-charge)*(1-Math.exp(-Math.max(0,now-previous)/.16))
  previous=now
  const speed=Math.min(1,v/topSpeed),run=ease(v/8),cruise=ease((speed-.65)/.35)
  const rate=.31+.82*speed+.22*charge+.018*Math.sin(now*5)+.009*Math.sin(now*12)
  const load=run*(brake?.45:1)
  const [flutter,body,scrap,road,rub]=loops
  flutter.tune(load*(.152-.072*cruise+.04*charge),rate)
  body.tune(load*(.104-.04*cruise+.024*charge),rate*.705)
  scrap.tune(.024+.016*run+.04*p.rumble+.024*charge+.048*p.slide,.52+.41*speed+.17*charge)
  road.tune(.097*speed+.062*p.rumble,.48+.7*speed)
  rub.tune(.11*p.slide,.84+.15*speed)
 }
}
// Graphite roadster and oil on the local player's tyres. Offsets are 48 kHz frames.
const {graphiteBank}=modules.samples
const graphiteClips={
 idle:[5760,112800],low:[130080,55680],high:[197280,78873],
 road:[287673,174159],rub:[473352,96480],vent:[581352,65760],
 shift:[658632,23520],hit:[693672,41856],wet:[747048,96480]
}
async function createGraphiteAudio(ctx){
 const {clamp,topSpeed,steered}=modules.race
 const voices=new Set()
 const play=samplePlayer(ctx,await decode(ctx,graphiteBank),graphiteClips,voices)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 const shifts=[20,36,50]
 let engine,previous,gear,shifted,charge,boost,braking,bump,lastHit
 let slide,slick=0,pickedUp
 function updateOil(p,now){
  // Only contact counts. Neither a leak nor a puddle on another car makes sound.
  if(now>=0&&steered(p,1,now)<0){
   if(p.slick>slick){
    play('wet',.38,1.07)
    pickedUp=now
   }
   if(!slide)slide=play('rub',0,1,true)
   const age=now-pickedUp
   const level=.062+.105*Math.sin(age*3)**2+.12*(1-ease(age/.85))
   slide.tune(level*ease((p.slick-now)/.24),.89+.17*Math.cos(age*6.3))
  }else if(slide){
   slide.stop()
   slide=null
  }
  slick=p.slick
 }
 return function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v
  if(!enabled||p.respawnAt||p.finishTime!==null){
   for(const voice of voices)voice.stop()
   engine=slide=null
   if(p.slick!==slick)pickedUp=now
   slick=p.slick
   return
  }
  updateOil(p,now)
  if(p.ultimate!=='oil')return
  const power=p.boost||p.ultimateEnd>0&&p.ultimateEnd>now
  if(!engine){
   engine=['idle','low','high','road','rub'].map(name=>play(name,0,1,true))
   previous=now
   gear=shifts.filter(limit=>v>limit).length
   shifted=lastHit=-Infinity
   charge=power?1:0
   boost=p.boost
   braking=brake
   bump=p.bump
  }
  const dt=Math.max(0,now-previous)
  previous=now
  charge+=((power?1:0)-charge)*(1-Math.exp(-dt/.17))
  const before=gear
  while(v>shifts[gear])gear++
  while(gear&&v<shifts[gear-1]-4)gear--
  if(gear>before){
   shifted=now
   play('shift',.033,1.74+.01*shifts[before])
  }
  if(boost&&!p.boost)play('vent',.061,1.46)
  else if(brake&&!braking&&v>13)play('vent',.039,1.23)
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.29*p.bump**.7,1.09)
   lastHit=now
  }
  bump=p.bump
  boost=p.boost
  braking=brake
  const speed=Math.min(1,v/topSpeed),run=ease(v/9),cruise=ease((v-51)/9)
  // Exhaust pitch in Hz, with a small extra rise above normal top speed.
  const note=gear===0?Math.min(52+12*v,112+(v-5)*104/15):
   gear===1?145+(v-20)*75/16:
   gear===2?154+(v-36)*61/14:
   v<=topSpeed?155+(v-50)*2.8:183+(v-topSpeed)*1.67
  const rpm=note+22*charge-(brake?29:0)+1.3*Math.sin(now*2.7)+.65*Math.sin(now*5.6)
  const push=ease((rpm-89)/70),lift=1-.37*clamp(1-(now-shifted)/.144,0,1)
  const load=lift*((1-.42*cruise)*(brake?.57:1)+.1*charge)
  const [idle,low,high,road,rub]=engine
  idle.tune(.119-.097*run,.8+.37*run)
  low.tune((.145-.093*push)*load,rpm/85)
  high.tune(.196*push*load,rpm/168)
  road.tune(.072*speed+.065*p.rumble,.48+.72*speed)
  rub.tune(.12*p.slide,.86+.21*speed)
 }
}
// Blue hot rod. Sample offsets and lengths are in 48 kHz frames.
const {hotRodBank}=modules.samples
const hotRodClips={
 idle:[5760,144480],growl:[161760,112799],bark:[286079,14211],
 air:[311810,174159],rub:[497489,96480],starter:[605489,35040],
 gear:[652049,29040],boom:[692609,73680],hit:[777809,41856],
 launch:[831185,120960],far:[963665,73680],jet:[1048865,83760],dive:[1144145,73440]
}
async function createHotRodAudio(ctx){
 const {clamp,topSpeed,gap}=modules.race
 const driving=new Set(),rockets=new Set()
 const buffer=await decode(ctx,hotRodBank)
 const play=samplePlayer(ctx,buffer,hotRodClips,driving)
 const rocket=samplePlayer(ctx,buffer,hotRodClips,rockets)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 const shifts=[23,40,55]
 let engine,previous,gear,shifted,charge,boost,braking,bump,lastHit,started
 let shot,launch,warning,dive,passes,announced

 // Only a successful second tap creates a missile. Keep its reference through
 // the hit frame, when fly() removes it from the race and the target wrecks.
 function updateRocket(r,p){
  const active=r.missiles.find(m=>!m.burst&&(m.owner===p||m.target===p))
  if(shot!==active){
   launch?.stop()
   warning?.stop()
   dive?.stop()
   launch=warning=dive=null
   if(shot&&(shot.hit||shot.burst)){
    const distance=Math.abs(gap(shot,p))
    if(shot.target===p&&shot.hit)rocket('boom',.493)
    else if(distance<240&&!(shot.target===p&&shot.burst===p.shieldHitAt))rocket('far',.23-.17*distance/240,.86)
   }
   shot=active
  }
  if(!shot)return
  if(shot.owner===p){
   if(announced!==shot&&shot.called&&r.time-shot.since<.25)launch=rocket('launch',1/1.8)
   announced=shot
   return
  }
  // Match the rear glow, including its lateral position and 70 m approach.
  const distance=Math.abs(gap(shot,p)),near=ease(1-distance/70)
  const side=clamp((shot.x-p.x)*.15,-.5,.5),age=r.time-shot.since
  if(!warning)warning=rocket('jet',0,1,true,side)
  if(passes!==shot.misses){
   dive?.stop()
   dive=null
   passes=shot.misses
  }
  const returning=shot.misses>0&&age<.6
  if(!returning&&!dive&&distance<78)dive=rocket('dive',0,1,false,side)
  const gain=(.126+.186*near)*ease(age*6)
  const approach=dive?ease((78-distance)/22):0
  warning.tune(gain*(1-.85*approach),.98+.28*near,side)
  dive?.tune(gain*approach,1+.22*near,side)
 }

 return function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v
  if(!enabled){
   for(const voice of rockets)voice.stop()
   shot=launch=warning=dive=null
   announced=r.missiles.find(m=>m.owner===p&&!m.burst)
  }else updateRocket(r,p)
  if(!enabled||p.ultimate!=='missile'||p.respawnAt||p.finishTime!==null){
   for(const voice of driving)voice.stop()
   engine=null
   return
  }
  const power=p.boost||p.ultimateEnd>0&&p.ultimateEnd>now
  if(!engine){
   engine=['idle','growl','bark','air','rub'].map(name=>play(name,0,1,true))
   if(now<0&&started!==p)play('starter',.143,.91)
   started=p
   previous=now
   gear=shifts.filter(limit=>v>limit).length
   shifted=lastHit=-Infinity
   charge=power?1:0
   boost=p.boost
   braking=brake
   bump=p.bump
  }
  charge+=((power?1:0)-charge)*(1-Math.exp(-Math.max(0,now-previous)/.18))
  previous=now
  const before=gear
  while(v>shifts[gear])gear++
  while(gear&&v<shifts[gear-1]-4)gear--
  if(gear>before){
   shifted=now
   play('gear',.119,1.78+.008*shifts[before])
  }
  if(boost&&!p.boost)play('gear',.11,1.35)
  else if(brake&&!braking&&v>13)play('gear',.112,1.16)
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.31*Math.sqrt(p.bump),.88)
   lastHit=now
  }
  bump=p.bump
  boost=p.boost
  braking=brake
  const speed=Math.min(1,v/topSpeed),run=ease(v/11),cruise=ease((v-51)/9)
  const note=gear===0?Math.min(48+53*v/6,101+(v-6)*99/17):
   gear===1?123+(v-23)*82/17:
   gear===2?127+(v-40)*5:147+(v-55)*1.8
  const rpm=note+20*charge-(brake?18:0)+1.4*Math.sin(now*2.4)+.93*Math.sin(now*6.2)
  const lift=1-.41*clamp(1-(now-shifted)/.16,0,1)
  const load=lift*((1-.49*cruise)*(brake?.47:1)+.105*charge)
  const [idle,growl,bark,air,rub]=engine
  idle.tune(.14-.086*run-.02*cruise,.87+.006*rpm)
  growl.tune((.108+.056*run)*load,rpm/134)
  bark.tune((.042+.081*ease((rpm-90)/100))*run*load,rpm/178)
  air.tune(.079*speed+.068*p.rumble,.48+.72*speed)
  rub.tune(.132*p.slide,.89+.19*speed)
 }
}
// Turtle car and shield. Sample offsets and lengths are in 48 kHz frames.
const {turtleBank}=modules.samples
const turtleClips={
 roll:[5760,89280],churn:[106560,85440],air:[203520,174159],rub:[389199,96480],
 tok:[497199,13440],tik:[522159,14400],swell:[548079,58560],pop:[618159,23040],
 hit:[652719,41856],shield:[706095,44160],down:[761775,58560],
 pulse:[831855,6240],fast:[849615,6240]
}
async function createTurtleAudio(ctx){
 const {clamp,topSpeed,shielded}=modules.race
 const effects=new Set()
 const play=samplePlayer(ctx,await decode(ctx,turtleBank),turtleClips,effects)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 const variants=[1,1.035/.83,.691/.83]
 let engine,started,gear,boost,braking,bump,charge,previous,shifted,lastHit
 let active,contact,variant=-1
 function clack(rate){
  play('tik',.094,rate)
  play('tok',.055,rate*.9,false,undefined,.067)
 }
 function updateShield(p,now,up){
  if(up&&!active&&now-p.ultimateStart<.25){
   play('swell',.363,.9)
   play('swell',.118,.61,false,undefined,.037)
  }
  if(up){
   // Follow the shield's three blinks per second, then six in the final second.
   // Only play the latest beat if a frame takes longer than a blink.
   const left=p.ultimateEnd-now,fast=left<=1
   const beat=fast?6:3
   if(left<=3&&Math.ceil(left*beat)<Math.ceil((p.ultimateEnd-previous)*beat)){
    play(fast?'fast':'pulse',fast?.119:.148)
   }
   if(left<=.81&&p.ultimateEnd-previous>.81)play('down',.103,1.34)
  }else if(active)play('pop',.298,.76)
  active=up
  if(contact!==p.shieldHitAt){
   contact=p.shieldHitAt
   // All impacts share the same three pitches. Exclude the last one.
   variant=variant<0?Math.floor(Math.random()*3):(variant+1+Math.floor(Math.random()*2))%3
   play('shield',.5,variants[variant])
   lastHit=now
  }
 }
 return function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v,up=shielded(r)
  if(!enabled||p.ultimate!=='shield'||p.respawnAt||p.finishTime!==null){
   for(const voice of effects)voice.stop()
   engine=null
   active=up
   contact=p.shieldHitAt
   return
  }
  const power=p.boost||up
  if(!engine){
   engine=['roll','churn','air','rub'].map(name=>play(name,0,1,true))
   if(now<0&&started!==p)clack(.75)
   started=p
   previous=now
   shifted=lastHit=-Infinity
   gear=v>46?2:v>26?1:0
   boost=p.boost
   braking=brake
   bump=p.bump
   charge=power?1:0
  }
  updateShield(p,now,up)
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.21*p.bump**.7,1.19)
   play('tok',.125*p.bump**.7,.54,false,undefined,.026)
   lastHit=now
  }
  bump=p.bump
  if(previous<0&&now>=0)clack(.84)
  else if(boost!==p.boost)clack(p.boost?.92:.79)
  else if(brake&&!braking&&v>5)clack(.72)
  boost=p.boost
  braking=brake
  charge+=((power?1:0)-charge)*(1-Math.exp(-Math.max(0,now-previous)/.175))
  previous=now
  const before=gear
  if(v>46)gear=2
  else if(v<22)gear=0
  else if(v>26&&v<42)gear=1
  if(gear>before){
   shifted=now
   play('tok',.084,gear===1?.754:.834)
  }
  const note=gear===0?Math.min(.61+v*.32/6,.93+(v-6)*.51/20):
   gear===1?1.08+(v-26)*.51/20:1.29+(v-46)*.24/14
  const rate=note+.23*charge-(brake?.15:0)+.009*Math.sin(now*4.1)+.005*Math.sin(now*8.5)
  const speed=Math.min(1,v/topSpeed),run=ease(v/11),cruise=ease((v-49)/11)
  const lift=1-.35*clamp(1-(now-shifted)/.14,0,1)
  const load=lift*((1-.45*cruise)*(brake?.51:1)+.12*charge)
  const [roll,churn,air,rub]=engine
  roll.tune((.118+.055*run)*load,rate)
  churn.tune((.076+.042*run)*load*(1-.24*cruise),rate*.942)
  air.tune(.09*speed+.06*p.rumble,.5+.655*speed)
  rub.tune(.113*p.slide,.79+.22*speed)
 }
}
// Flying clock car. Offsets and lengths are in 48 kHz frames.
const {clockBank}=modules.samples
const clockClips={
 core:[5760,178080],whirl:[195360,161760],air:[368640,208320],jet:[588480,212160],
 hit:[812160,102720],windup:[926400,103200],plant:[1041120,36960],
 pull:[1089600,70560],pierce:[1171680,119616],fall:[1302816,54720],bonus:[1369056,59520]
}
async function createClockAudio(ctx){
 const {clamp,gap,topSpeed}=modules.race
 const buffer=await decode(ctx,clockBank)
 const flight=new Set(),steel=new Set()
 const play=samplePlayer(ctx,buffer,clockClips,flight)
 const sword=samplePlayer(ctx,buffer,clockClips,steel)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 let engine,previous,charge,braking,bump,lastHit
 let active=false,blade,holder,stuck,pull

 function updateSword(r,enabled,powered){
  const p=r.player,b=r.sword,up=p.ultimate==='sword'&&powered
  if(!enabled){
   for(const voice of steel)voice.stop()
   pull=null
  }
  if(enabled&&up&&!active&&r.time-p.ultimateStart<.25)sword('windup',.5)
  active=up
  const fresh=b!==blade
  if(fresh){
   blade=b
   holder=null
   stuck=false
  }
  // A shield, ghost or wreck can interrupt the lift before the blade lands.
  if(pull&&(fresh||b.goneAt&&!b.stuck)){
   pull.stop()
   pull=null
  }
  if(!b)return
  const owner=b.by===p,victim=b.holder===p,self=b.by===b.holder
  if(enabled&&fresh&&!b.goneAt&&r.time-b.born<.25){
   if(self){
    if(owner)sword('fall',.5)
   }else if(owner)sword('plant',.5)
   else if(!p.respawnAt&&p.finishTime===null&&!p.ghost&&Math.abs(gap(b,p))<45)sword('plant',.385)
  }
  if(enabled&&(owner||victim)){
   if(!self&&b.holder&&!holder&&!b.goneAt&&!b.stuck)pull=sword('pull',owner?.27:.5)
   // The strike can wreck its holder in this very step. Let the ring finish.
   if(b.stuck&&!stuck){
    sword(self?'bonus':'pierce',victim?.5:.25)
    pull=null
   }
  }
  holder=b.holder
  stuck=b.stuck
 }
 return function update(r,enabled,brake){
  const p=r.player,now=r.time,v=p.v
  const powered=p.ultimateEnd>0&&p.ultimateEnd>now
  updateSword(r,enabled,powered)
  if(!enabled||p.ultimate!=='sword'||p.respawnAt||p.finishTime!==null){
   for(const voice of flight)voice.stop()
   engine=null
   return
  }
  // No wheels or gears. Air rushing over the hull takes the place of tyre slip.
  const power=p.boost||powered
  if(!engine){
   engine=['core','whirl','air','jet'].map(name=>play(name,0,1,true))
   previous=now
   charge=power?1:0
   braking=brake?1:0
   bump=p.bump
   lastHit=-Infinity
  }
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.5*p.bump**.7)
   lastHit=now
  }
  bump=p.bump
  const dt=Math.max(0,now-previous)
  previous=now
  charge+=((power?1:0)-charge)*(1-Math.exp(-dt/.185))
  braking+=((brake?1:0)-braking)*(1-Math.exp(-dt/.094))
  const road=Math.min(1,v/topSpeed),speed=road+.20*charge-.12*braking
  const wave=.008*Math.sin(3.6*now)+.006*Math.sin(1.71*now)
  const surge=power?4*charge*(1-charge):0,cruise=ease((v-48)/12),run=ease(v/12)
  const [core,whirl,air,jet]=engine
  core.tune(.138-.043*cruise+.012*charge,.66+.72*speed+wave)
  whirl.tune(.048+.063*run-.052*cruise+.033*surge,.96+.98*speed-wave)
  air.tune(.021+.067*run-.028*cruise+.025*charge+.069*surge+.04*braking,.43+.74*speed+wave)
  jet.tune(.008+.052*road+.043*surge+.083*p.slide+.052*braking,.64+.59*speed+.24*braking)
 }
}
// Purple RC car. Sample offsets and lengths are in 48 kHz frames.
const {raiderBank}=modules.samples
const raiderClips={
 pinion:[5760,253920],gear:[271200,186720],rotor:[469440,221760],
 air:[702720,174159],rub:[888399,96480],servo:[996399,19200],
 right:[1027119,21600],engage:[1060239,47520],release:[1119279,47520],hit:[1178319,43680]
}
async function createRaiderAudio(ctx){
 const {clamp,topSpeed,onAutopilot}=modules.race
 const effects=new Set()
 const play=samplePlayer(ctx,await decode(ctx,raiderBank),raiderClips,effects)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 let engine,started,previous,automatic,boost,auto,brake,lock,lastTurn,bump,lastHit
 return function update(r,enabled){
  const p=r.player,now=r.time,v=p.v
  if(!enabled||p.ultimate!=='autopilot'||p.respawnAt||p.finishTime!==null){
   for(const voice of effects)voice.stop()
   engine=null
   return
  }
  const controlled=onAutopilot(p)
  if(!engine){
   engine=['pinion','gear','rotor','air','rub','pinion'].map(name=>play(name,0,1,true))
   // The steering check runs once on the grid, never on resume or respawn.
   if(now<0&&started!==p){
    play('servo',.131,1.26,false,-.33,.09)
    play('right',.122,1.34,false,.33,.44)
   }
   started=p
   previous=now
   automatic=controlled
   boost=p.boost?1:0
   auto=controlled?1:0
   brake=r.playerBraking?1:0
   lock=p.lock
   bump=p.bump
   lastTurn=lastHit=-Infinity
  }
  if(controlled!==automatic){
   play(controlled?'engage':'release',.5)
   automatic=controlled
  }
  // Respond to wheel travel, including automatic turns. Ignore tiny corrections.
  const delta=p.lock-lock,travel=Math.abs(delta)
  if(travel>.57&&now-lastTurn>.54){
   play(delta<0?'servo':'right',.056+.018*travel,1.15+.14*travel,false,.33*Math.sign(delta))
   lastTurn=now
   lock=p.lock
  }
  if(p.bump>bump&&now-lastHit>.16){
   play('hit',.5*p.bump**.7)
   lastHit=now
  }
  bump=p.bump
  const dt=Math.max(0,now-previous)
  previous=now
  boost+=((p.boost?1:0)-boost)*(1-Math.exp(-dt/.148))
  auto+=((controlled?1:0)-auto)*(1-Math.exp(-dt/.144))
  brake+=((r.playerBraking?1:0)-brake)*(1-Math.exp(-dt/.065))
  const road=Math.min(1,v/topSpeed),speed=road+.134*boost+.12*auto-.135*brake
  const wave=.007*Math.sin(now*3.6)+.004*Math.sin(now*1.71)
  const cruise=ease((v-44)/16),run=ease(v/6),load=run*(1-.52*brake)
  const surge=p.boost?4*boost*(1-boost):0
  const [pinion,gear,rotor,air,rub,regen]=engine
  pinion.tune((.104-.082*cruise+.015*boost+.025*surge+.008*auto)*load,.27+.83*speed+wave)
  gear.tune((.121-.068*cruise+.02*boost+.044*surge)*load,.19+.52*speed+.5*wave)
  rotor.tune((.126-.052*cruise+.023*boost)*load,.31+.56*speed-.54*wave)
  air.tune(.091*road+.058*p.rumble,.55+.67*road)
  rub.tune(.122*p.slide,.95+.22*road)
  regen.tune(.038*brake*run,.79+.41*speed)
 }
}
// Cloud Car. Offsets and lengths are in 48 kHz frames.
const cloudClips={
 idle:[5760,214560],hush:[231840,184800],purr:[428160,245760],
 top:[685440,211200],air:[908160,174159],rub:[1093839,96480],
 hit:[1201839,41856],enter:[1255215,182400],leave:[1449135,147360]
}
async function createCloudAudio(ctx){
 const {clamp,topSpeed,fading,returning}=modules.race
 const buffer=await decode(ctx,modules.samples.cloudBank)
 const driving=new Set(),cues=new Set()
 const play=samplePlayer(ctx,buffer,cloudClips,driving)
 const cue=samplePlayer(ctx,buffer,cloudClips,cues)
 const ease=x=>.5-.5*Math.cos(Math.PI*clamp(x,0,1))
 let engine,player,previous,ghost,leaving,solidAt,bump,lastHit,boost,brake,speed,shift
 return function update(r,enabled){
  const p=r.player,now=r.time,v=p.v
  const active=enabled&&p.ultimate==='ghost'&&!p.respawnAt&&p.finishTime===null
  if(!active||player!==p||previous===null){
   if(player!==p)solidAt=-Infinity
   for(const voice of driving)voice.stop()
   for(const voice of cues)voice.stop()
   engine=null
   player=p
   if(!active){
    previous=null
    return
   }
   ghost=p.ghost
   leaving=ghost&&p.ultimateEnd-now<=1.47
   previous=now
   speed=v
   boost=p.boost?1:0
   brake=r.playerBraking?1:0
   bump=p.bump
   shift=lastHit=-Infinity
  }
  if(p.ghost&&!ghost){
   cue('enter',.5)
   leaving=false
  }
  // The reverse swell starts before solidity. The motor waits for solidity.
  if(!leaving&&(p.ghost&&p.ultimateEnd-now<=1.47||ghost&&!p.ghost)){
   cue('leave',.5)
   leaving=true
  }
  if(ghost&&!p.ghost)solidAt=now
  ghost=p.ghost
  const volume=ghost?1-ease((now-p.ultimateStart)/fading):ease((now-solidAt)/returning)
  const dt=Math.max(0,now-previous)
  previous=now
  boost+=((p.boost?1:0)-boost)*(1-Math.exp(-dt/.184))
  brake+=((r.playerBraking?1:0)-brake)*(1-Math.exp(-dt/.092))
  if(!ghost&&p.bump>bump&&now-lastHit>.16){
   play('hit',volume*.26*p.bump**.7,1.04)
   lastHit=now
  }
  bump=p.bump
  if(speed<24&&v>=24||speed<45&&v>=45)shift=now
  speed=v
  if(ghost&&!volume){
   for(const voice of driving)voice.stop()
   engine=null
   return
  }
  if(!engine)engine=['idle','hush','purr','top','air','rub'].map(name=>play(name,0,1,true))
  const [idle,hush,purr,top,air,rub]=engine
  const road=Math.min(v/topSpeed,1),run=ease(v/9),cruise=ease((v-46)/14)
  const wave=.006*Math.sin(now*2.5)+.004*Math.sin(now*1.71)
  const gear=v<7?.39+.32*v/7:v<24?.71+.60*(v-7)/17:v<45?.87+.5*(v-24)/21:
   v<60?.90+.235*(v-45)/15:1.135+.085*clamp((v-60)/9,0,1)
  const rpm=gear+.185*boost-.125*brake+wave
  const surge=p.boost?4*boost*(1-boost):0
  const load=(1-.48*cruise)*(1-.41*brake)+.082*boost+.13*surge
  const gain=volume*(.69+.31*ease((now-shift-.04)/.16))
  idle.tune(gain*(.134-.088*run),.94+.48*run+.46*road+.086*boost)
  hush.tune(gain*(.067-.04*run),1.05+.71*road+wave)
  purr.tune(gain*load*(.044+.125*run),rpm)
  top.tune(gain*load*run*(.074+.041*boost),rpm*.998)
  air.tune(gain*(.083*road+.068*p.rumble),.48+.64*road)
  rub.tune(gain*.122*p.slide,.85+.19*road)
 }
}
// Tusker. The first three clips loop. All offsets are in 48 kHz frames.
const tuskerClips={
 idle:[5760,72000],drive:[89280,65280],high:[166080,59520],
 boost:[237120,96522],brake:[345162,57600],roar:[414282,101582],ram:[527384,53558]
}
async function createTuskerAudio(ctx){
 const {clamp,gap,topSpeed}=modules.race,effects=new Set()
 const play=samplePlayer(ctx,await decode(ctx,modules.samples.tuskerBank),tuskerClips,effects)
 const heard=new WeakMap()
 let race,engine,boost,braking,lastBrake
 function stop(){
  for(const voice of effects)voice.stop()
  engine=null
 }
 return (r,enabled,brake)=>{
  const p=r.player,now=r.time
  if(race!==r){stop();race=r;lastBrake=-Infinity}
  if(!enabled||r.done)stop()
  // Remember events even while muted. A fresh race has fresh car objects.
  for(const c of r.cars){
   if(c.ultimate!=='ram')continue
   let events=heard.get(c)
   if(!events){events={};heard.set(c,events)}
   const cue=(name,at,level)=>{
    if(at==null||events[name]===at)return
    events[name]=at
    if(!enabled||r.done||now-at>.25||now<at||c.respawnAt)return
    const dx=c.x-p.x,d=Math.hypot(dx,gap(c,p))
    if(d<48)play(name,level*(c===p?1:.68*(1-d/48)**2),1,false,clamp(dx/12,-.85,.85))
   }
   if(c.tusks&&c.ultimateEnd>now)cue('roar',c.ultimateStart,.57)
   cue('ram',c.ramHitAt,.65)
  }
  if(!enabled||r.done||p.ultimate!=='ram')return
  if(p.respawnAt||p.finishTime!==null){stop();return}
  const slowing=now>=0&&brake&&p.v>5
  if(!engine){
   engine=['idle','drive','high'].map(name=>play(name,0,1,true))
   boost=p.boost
   braking=slowing
  }
  if(p.boost&&!boost)play('boost',.32)
  if(slowing&&!braking&&now-lastBrake>.45){
   play('brake',.24*clamp(p.v/30,.3,1),.85+.2*p.v/topSpeed)
   lastBrake=now
  }
  boost=p.boost
  braking=slowing
  const speed=clamp(p.v/topSpeed,0,1.2),run=clamp(speed*4,0,1),high=clamp((speed-.56)*3,0,1)
  const charging=p.tusks&&p.ultimateEnd>now
  const rev=(boost?.11:0)+(charging?.08:0)-(slowing?.12:0)
  // Leave space for the growl on activation.
  const load=(slowing?.55:1)*(charging?.45+.55*clamp((now-p.ultimateStart-1.35)/.65,0,1):1)
  engine[0].tune(.15*(1-.83*run)*load,.94+.42*run)
  engine[1].tune(.19*run*(1-high)*load,.67+.7*speed+rev)
  engine[2].tune(.16*high*load,.42+.65*speed+rev)
 }
}
async function createWheelAudio(ctx){
 const {gap,clamp,wheelDuration}=modules.race,effects=new Set(),heard=new WeakMap()
 const buffer=await decode(ctx,modules.samples.wheelBank)
 const play=samplePlayer(ctx,buffer,{wheel:[0,72000]},effects)
 return (r,enabled)=>{
  if(!enabled)for(const voice of effects)voice.stop()
  for(const c of r.cars){
   if(!c.wheelEnd||heard.get(c)===c.wheelEnd)continue
   heard.set(c,c.wheelEnd)
   if(!enabled||r.time-c.wheelEnd+wheelDuration>.25)continue
   const dx=c.x-r.player.x,d=Math.hypot(dx,gap(c,r.player))
   if(d<35)play('wheel',c===r.player?.72:.24*(1-d/35),1,false,clamp(dx/12,-.8,.8))
  }
 }
}
async function createHornAudio(ctx){
 const {clamp,gap}=modules.race,effects=new Set(),heard=new WeakSet()
 const buffer=await decode(ctx,modules.samples.hornBank)
 const play=samplePlayer(ctx,buffer,{horn:[0,79200]},effects)
 return (r,enabled)=>{
  if(!enabled)for(const voice of effects)voice.stop()
  for(const wave of r.waves){
   if(heard.has(wave))continue
   heard.add(wave)
   if(!enabled||r.time-wave.born>.25)continue
   const dx=wave.by.x-r.player.x,d=Math.hypot(dx,gap(wave.by,r.player))
   if(d<48)play('horn',.39*(1-d/48)**2,1,false,clamp(dx/12,-.8,.8))
  }
 }
}
return {create,mix,createTuskerAudio,createWheelAudio,createHornAudio,createCloudAudio,createRaiderAudio,createClockAudio,createTurtleAudio,createHotRodAudio,createGraphiteAudio,createBoxAudio,createBloomAudio,createCoupeAudio,createElectricAudio}
})();
