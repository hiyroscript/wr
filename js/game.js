'use strict'
modules.game=(()=>{
const {clamp,newRace,intelligence,step,activateUltimate,tapAgain,summon,canSummon,presence,erected,flash,beacon,onAutopilot,pierced,reward,ultimateDuration,cooldown,cooldownLeft,steered,topSpeed,lapLength,laps,road,wilting,fading,solidity}=modules.race
const {makeRenderer,garage,wagon,patrol,sign,placard,signal,lantern,cone,pylon,cart,trolley,horn,honker}=modules.renderer
const el=id=>document.getElementById(id)
// The orbiting bubbles share the inventory portraits, even for CPU cars.
const icons={wheel:el('wheel'),horn:el('honker'),cart:el('trolley'),cone:el('pylon'),sign:el('placard'),light:el('lantern'),chaser:el('badge')}
const view=makeRenderer(el('world'),icons)
const game=el('game'),pause=el('pause'),music=el('music'),effects=el('effects'),result=el('result'),callout=el('callout')
const ultimate=el('ultimate'),item=el('item')
const pointer=new Map(),keys=new Set()
let inspection=0,drag=null,flashedAt=-Infinity
let race,draw,home=true,paused=false,last=0,finishDelay=0,steer=0,brake=false,boost=false
// The box runs through every car, slows down and lands on the player's. The
// cars on the grid change with it. The rivals draw from the others at random, so
// one race never has the same car twice.
const reel=el('reel'),box=el('draw')
const calm=matchMedia('(prefers-reduced-motion: reduce)'),spinTime=calm.matches?.8:2.7,holdTime=1.15
for(let i=0;i<=garage.length;i++){
 const c=document.createElement('canvas')
 c.width=640;c.height=400;view.portrait(c,i%garage.length);reel.append(c)
}
view.portrait(el('badge'),patrol)
view.portrait(el('placard'),placard,{turn:-.3,distance:2.9,near:0,foot:1.45})
view.portrait(el('lantern'),lantern,{turn:Math.PI-.3,distance:2.2,near:0,foot:.9})
view.portrait(el('pylon'),pylon,{turn:0,distance:3.7,near:0,foot:.74,shadow:false})
view.portrait(icons.wheel,modules.renderer.wheelIndex,{turn:-1.15,distance:2.25,near:0,foot:.72,shadow:false})
view.portrait(icons.horn,honker,{turn:2.08,distance:3.1,near:0,foot:.5,shadow:false})
view.portrait(el('trolley'),trolley,{turn:.3-Math.PI/2,distance:6.3,near:0,foot:.84})
// The cards on Home show cars from the garage. They wait for this script, so that
// a card on screen always answers a tap.
for(const c of el('home').querySelectorAll('canvas[data-car]'))view.portrait(c,garage.findIndex(car=>car.name===c.dataset.car))
const modes=el('modes'),tracks=el('tracks')
const trackNames={city:'City Grand Prix',kumo:'Kumo',desert:'Red Mesa',sugar:'Sugar Swell',neon:'Neon Spire'}
let selected='city',previews=false
modes.hidden=false
// How well the rivals think. The choice lasts as long as the page does. It can only
// change on Home, and the race that starts from there takes it along.
const dial=el('dial'),range=el('range'),marks=[...el('rail').children].map((stop,i)=>[stop,el('names').children[i]])
let level=0,sliding=null
function setLevel(n){
 if(!home)return
 level=n;range.value=String(n)
 const {name}=intelligence[n]
 range.setAttribute('aria-valuetext',name);setText(el('levelName'),name)
 marks.forEach((pair,i)=>pair.forEach(part=>part.classList.toggle('chosen',i===n)))
}
function shuffle(a){
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
function seat(car,i){
 car.model=i%garage.length
 car.hitbox=garage[car.model].hitbox
 car.ultimate=garage[car.model].ultimate
}
function grid(){
 // A new grid starts a fresh song, even when restarting mid-draw.
 resetMusic()
 const n=garage.length,pick=Math.floor(Math.random()*n)
 flashedAt=-Infinity
 race=newRace({circuit:selected,level,wagon,sign,signal,cone,cart,horn,wheel:modules.renderer.wheel});draw={t:0,stop:(spinTime>1?5:1)*n+pick,leads:shuffle(garage.slice(1).map((_,i)=>i+1)),at:-1}
 el('drawn').textContent=''
 spin(0)
}
function spin(dt){
 const n=garage.length,{stop,leads}=draw
 draw.t+=dt
 const f=clamp(draw.t/spinTime,0,1),place=stop*(1-(1-f)**3),at=Math.round(place),done=f===1
 if(at!==draw.at){
  draw.at=at;seat(race.player,at);race.rivals.forEach((c,i)=>seat(c,at+leads[i]))
 }
 reel.style.transform='translateY('+-((spinTime>1?place:at)%n)*100/(n+1)+'%)'
 if(done&&!draw.done){
  draw.done=true
  el('drawn').textContent='Your car is the '+garage[race.player.model].name
 }
 box.classList.toggle('won',done)
 // Whatever time is left over belongs to the countdown.
 const over=draw.t-spinTime-holdTime
 if(over<0)return 0
 draw=null;return over
}
// One name tag for each rival, in the colour of its dot on the map.
const tints=['#27ecff','#ff6bd0','#ff7a35','#4dff7c']
const labels=tints.map((tint,i)=>{
 const b=document.createElement('div'),name=document.createElement('span')
 b.className='rival';b.hidden=true;b.style.setProperty('--tint',tint);name.textContent='CPU '+(i+1)
 b.append(name);el('rivals').append(b);return b
})
const revs=Array.from({length:20},(_,i)=>{
 const b=document.createElement('i')
 if(i>=17)b.className='hot'
 el('revs').append(b);return b
})
const timeFormat=secs=>{
 const hundredths=Math.max(0,Math.floor(secs*100+.0001))
 const pad=n=>String(n).padStart(2,'0')
 return pad(Math.floor(hundredths/6000))+':'+pad(Math.floor(hundredths/100)%60)+'.'+pad(hundredths%100)
}
let context,playMusic,playBloom,playCoupe,electric,playBox,playGraphite,playHotRod,playTurtle,playClock,playRaider,playCloud,playHorn,playWheel,playTusker,musicOn=true,effectsOn=true
const songs=new Map()
function resetMusic(){
 playMusic?.(false,true)
 playMusic=null
}
function updateMusic(){
 if(!race)return
 const active=!paused&&!document.hidden&&!race.done
 const driving=active&&!draw
 if(context)modules.music.mix(context).drain(driving?race.player.pallor:0)
 if(context&&!playHorn&&race.horn){
  playHorn=()=>{}
  modules.music.createHornAudio(context).then(ready=>{playHorn=ready;updateMusic()}).catch(error=>{
   console.warn('Horn audio unavailable',error)
  })
 }
 playHorn?.(race,driving&&effectsOn)
 if(context&&!playWheel&&race.wheel){
  playWheel=()=>{}
  modules.music.createWheelAudio(context).then(ready=>{playWheel=ready;updateMusic()}).catch(error=>{
   console.warn('Wheel audio unavailable',error)
  })
 }
 playWheel?.(race,driving&&effectsOn)
 if(context&&!draw&&!playTusker&&race.cars.some(c=>c.ultimate==='ram')){
  playTusker=()=>{}
  modules.music.createTuskerAudio(context).then(ready=>{playTusker=ready;updateMusic()}).catch(error=>{
   console.warn('Tusker audio unavailable',error)
  })
 }
 playTusker?.(race,driving&&effectsOn,brake)
 // Load each bank once after a draw that includes its car.
 if(context&&!draw&&!playCloud&&race.player.ultimate==='ghost'){
  playCloud=()=>{}
  modules.music.createCloudAudio(context).then(ready=>{playCloud=ready;updateMusic()}).catch(error=>{
   console.warn('Cloud audio unavailable',error)
  })
 }
 playCloud?.(race,driving&&effectsOn)
 if(context&&!draw&&!playRaider&&race.player.ultimate==='autopilot'){
  playRaider=()=>{}
  modules.music.createRaiderAudio(context).then(ready=>{playRaider=ready;updateMusic()}).catch(error=>{
   console.warn('RC audio unavailable',error)
  })
 }
 playRaider?.(race,driving&&effectsOn)
 if(context&&!draw&&!playClock&&race.cars.some(c=>c.ultimate==='sword')){
  playClock=()=>{}
  modules.music.createClockAudio(context).then(ready=>{playClock=ready;updateMusic()}).catch(error=>{
   console.warn('Clock car audio unavailable',error)
  })
 }
 playClock?.(race,driving&&effectsOn,brake)
 if(context&&!draw&&!playTurtle&&race.player.ultimate==='shield'){
  playTurtle=()=>{}
  modules.music.createTurtleAudio(context).then(ready=>{playTurtle=ready;updateMusic()}).catch(error=>{
   console.warn('Turtle audio unavailable',error)
  })
 }
 playTurtle?.(race,driving&&effectsOn,brake)
 if(context&&!draw&&!playHotRod&&race.cars.some(c=>c.ultimate==='missile')){
  playHotRod=()=>{}
  modules.music.createHotRodAudio(context).then(ready=>{playHotRod=ready;updateMusic()}).catch(error=>{
   console.warn('Hot rod audio unavailable',error)
  })
 }
 playHotRod?.(race,driving&&effectsOn,brake)
 if(context&&!draw&&!playGraphite&&race.cars.some(c=>c.ultimate==='oil')){
  playGraphite=()=>{}
  modules.music.createGraphiteAudio(context).then(ready=>{playGraphite=ready;updateMusic()}).catch(error=>{
   console.warn('Graphite audio unavailable',error)
  })
 }
 playGraphite?.(race,driving&&effectsOn,brake)
 if(context&&!draw&&!playBox&&race.player.ultimate==='drain'){
  playBox=()=>{}
  modules.music.createBoxAudio(context).then(ready=>{playBox=ready;updateMusic()}).catch(error=>{
   console.warn('Box audio unavailable',error)
  })
 }
 playBox?.(race,driving&&effectsOn,brake)
 if(context&&!draw&&!electric&&race.player.ultimate==='teleport'){
  electric={}
  modules.music.createElectricAudio(context).then(ready=>{electric=ready;updateMusic()}).catch(error=>{
   console.warn('Electric audio unavailable',error)
  })
 }
 electric?.update?.(race,effectsOn&&!paused&&!draw&&!document.hidden,brake)
 if(context&&!draw&&!playCoupe&&race.cars.some(c=>c.ultimate==='fire')){
  playCoupe=()=>{}
  modules.music.createCoupeAudio(context).then(ready=>{playCoupe=ready;updateMusic()}).catch(error=>{
   console.warn('Coupe audio unavailable',error)
  })
 }
 playCoupe?.(race,driving,effectsOn,brake)
 if(context&&!draw&&!playBloom&&race.cars.some(c=>c.ultimate==='bloom')){
  playBloom=()=>false
  modules.music.createBloomAudio(context).then(ready=>{playBloom=ready;updateMusic()}).catch(error=>{
   console.warn('Truck audio unavailable',error)
  })
 }
 const duck=playBloom?.(race,driving,musicOn,effectsOn,brake)
 // Start during the draw. Only the car effects wait for the grid.
 playMusic?.(musicOn&&active,race.done,duck)
}
function effectsState(on){
 effectsOn=on
 effects.setAttribute('aria-pressed',String(on))
 effects.setAttribute('aria-label',on?'Mute effects':'Unmute effects')
 updateMusic()
}
function toggleEffects(){
 if(effects.disabled)return
 effectsState(!effectsOn)
 if(effectsOn)unlockAudio()
}
function musicState(on){
 musicOn=on
 music.setAttribute('aria-pressed',String(on))
 music.setAttribute('aria-label',on?'Mute music':'Unmute music')
 updateMusic()
}
// Unlock Web Audio on a gesture. Load the track only once.
function unlockAudio(){
 if(!musicOn&&!effectsOn)return
 if(!context){
  const AC=window.AudioContext||window.webkitAudioContext
  try{context=new AC()}catch(error){
   console.warn('Web Audio unavailable',error)
   musicState(false);effectsState(false)
   music.disabled=effects.disabled=true
   return
  }
 }
 if(context.state!=='running')context.resume().catch(()=>{
  musicState(false);effectsState(false)
 })
 updateMusic()
 if(!musicOn||!race||playMusic)return
 const circuit=race.circuit
 if(!songs.has(circuit)){
  songs.set(circuit,null)
  modules.music.create(context,circuit).then(ready=>{
   songs.set(circuit,ready)
   // An earlier selection may finish decoding after a track change.
   if(race.circuit===circuit){playMusic=ready;updateMusic()}
  }).catch(error=>{
   songs.delete(circuit)
   console.warn('Music unavailable',error)
   if(race.circuit===circuit)musicState(false)
  })
 }else if(songs.get(circuit)){
  playMusic=songs.get(circuit)
  updateMusic()
 }
}
function toggleMusic(){
 if(music.disabled)return
 musicState(!musicOn)
 if(musicOn)unlockAudio()
}
function setText(element,text){if(element.textContent!==text)element.textContent=text}
const map=el('map').getContext('2d')
let outline
function point(s,lane=0){
 const {x,z,h,loop,cos,sin}=road(s)
 if(selected==='neon'){
  const offset=modules.race.neon.junction((s+lapLength)%lapLength)?lane*3.2:0
  return [150+.35*(x+cos*offset-291),170-.207*(z-sin*offset-490)]
 }
 if(selected==='sugar'){
  // Exaggerate the fork slightly to keep both ways legible on a phone.
  const offset=modules.race.sugar.fork((s+lapLength)%lapLength)?lane*1.85:0
  return [150+.233*(x+cos*offset-463),170-.233*(z-sin*offset+71)]
 }
 if(selected==='kumo')return [150+.23*(x-260)+(loop?(h-18)*.35:0),170-.23*(z-148)]
 if(selected==='desert')return [150+.223*(x-316),170-.223*(z-215)]
 const u=x-358,v=z-269
 return [150+.19*(u*.91-v*.415),170-.19*(v*.91+u*.415)]
}
function mapTrack(){
 outline=new Path2D()
 if(selected==='neon'){
  const {divide,join,junction}=modules.race.neon
  for(let s=0;s<=lapLength;s+=2)outline.lineTo(...point(s,junction(s)?.line))
  outline.moveTo(...point(divide-48))
  for(let s=divide-48;s<=join+48;s+=2)outline.lineTo(...point(s,-(junction(s)?.line||0)))
  return
 }
 if(selected==='sugar'){
  const {lip,shore,split,merge,fork}=modules.race.sugar
  // Leave the leap open. The two paths share their endpoints.
  for(let s=0;s<=lapLength;s+=2){
   if(s>lip&&s<shore)continue
   if(s===shore)outline.moveTo(...point(s))
   else outline.lineTo(...point(s,fork(s)?.center))
  }
  outline.moveTo(...point(split-48))
  for(let s=split-48;s<=merge+48;s+=2)outline.lineTo(...point(s,-(fork(s)?.center||0)))
  return
 }
 for(let s=0;s<=lapLength;s+=4)outline.lineTo(...point(s))
 outline.closePath()
}
function drawMap(p,rivals,cop){
 map.clearRect(0,0,300,340)
 for(let [col,w] of [['#10152bbd',22],['#fffffff7',10]]){
  map.strokeStyle=col;map.lineWidth=w;map.stroke(outline)
 }
 const [x,y]=point(0)
 map.save();map.translate(x,y);map.rotate(selected==='city'?-.43:0);map.fillStyle='#11162a';map.fillRect(-17,-5,34,10);map.restore()
 // Stop signs lie under everything that moves.
 for(const b of race.signs){
  const [x,y]=point(b.s,b.x)
  map.save();map.globalAlpha=erected(race,b);map.lineJoin='round'
  for(const [tone,r] of [['#161533',11],['#fff',8.5],['#eb0707',6.5]]){
   map.beginPath();for(let i=0;i<8;i++)map.lineTo(x+r*Math.cos((i+.5)*Math.PI/4),y+r*Math.sin((i+.5)*Math.PI/4))
   map.fillStyle=tone;map.fill()
  }
  map.restore()
 }
 // So do traffic cones.
 for(const b of race.cones){
  const [x,y]=point(b.s,b.x)
  map.save();map.globalAlpha=erected(race,b);map.lineJoin='round'
  map.beginPath();for(const [u,v] of [[0,-8],[7.5,6],[-7.5,6]])map.lineTo(x+u,y+v);map.closePath()
  for(const [tone,w] of [['#161533',8],['#fff',3.5]]){map.strokeStyle=tone;map.lineWidth=w;map.stroke()}
  map.fillStyle='#ffc400';map.fill();map.restore()
 }
 // And shopping carts.
 for(const b of race.carts){
  const [x,y]=point(b.s,b.x)
  map.save();map.globalAlpha=solidity(race,b)
  for(const [tone,r] of [['#161533',9.5],['#fff',6.5]]){map.fillStyle=tone;map.fillRect(x-r,y-r,2*r,2*r)}
  map.restore()
 }
 // The Racer Chaser lies under the racers, in step with its light bar.
 if(cop){
  const [x,y]=point(cop.s,cop.x),r=9
  map.save();map.globalAlpha=presence(race)
  map.beginPath();map.arc(x,y,r+2,0,Math.PI*2);map.fillStyle='#161533';map.fill()
  for(const [tone,from] of [['red',.5],['blue',1.5]])if(calm.matches||beacon(race)===tone){
   map.beginPath();map.arc(x,y,r,from*Math.PI,(from+(calm.matches?1:2))*Math.PI);map.fillStyle=tone==='red'?'#ff2b3a':'#2f7bff';map.fill()
  }
  map.restore()
 }
 for(let [car,col,r] of [...rivals.map((c,i)=>[c,tints[i],12]).reverse(),[p,'#ffe336',15]]){
  if(car.respawnAt&&car!==p)continue
  const [x,y]=point(car.s,car.x)
  map.beginPath();map.arc(x,y,r,0,Math.PI*2);map.fillStyle=col;map.strokeStyle='#161533';map.lineWidth=5
  map.fill();map.stroke()
 }
}
function showHUD(){
 const p=race.player,auto=onAutopilot(p)&&!race.done
 // Point the way off the barrier or the cone when the car is stuck on it. With oil on the
 // tyres, that is the other button.
 const pinned=p.v<22&&!paused&&!race.done&&!auto?steered(p,p.blocked||-p.propped,race.time):0
 el('hintLeft').classList.toggle('recover',pinned>0)
 el('hintRight').classList.toggle('recover',pinned<0)
 el('fuel').style.transform='scaleX('+p.fuel.toFixed(3)+')'
 el('gauge').setAttribute('aria-valuenow',String(Math.round(p.fuel*10)*10))
 for(const name of ['tank','boost'])el(name).classList.toggle('spent',p.spent)
 el('boost').classList.toggle('held',p.boost&&!paused&&!race.done)
 game.classList.toggle('autopilot',auto)
 const grey=paused?0:p.pallor*p.pallor*(3-2*p.pallor)
 game.classList.toggle('drained',grey>0)
 if(grey)game.style.setProperty('--drained',grey.toFixed(3))
 for(const name of ['brakeLeft','brakeRight'])el(name).classList.toggle('held',brake&&!auto&&!p.spin)
 ultimate.hidden=!!draw||paused||race.done||!p.ultimate
 const active=!!p.ultimateEnd
 el('meter').classList.toggle('active',active&&!ultimate.hidden)
 el('meter').classList.toggle('stacked',auto&&p.boost)
 if(!ultimate.hidden){
  const left=active?p.ultimateEnd-race.time:cooldownLeft(race)
  ultimate.disabled=!!p.respawnAt||!!p.spin||(active?!tapAgain(race,p):left>0)
  const fire=p.ultimate==='fire',ghost=p.ultimate==='ghost',oil=p.ultimate==='oil',bloom=p.ultimate==='bloom',shield=p.ultimate==='shield',drain=p.ultimate==='drain',sword=p.ultimate==='sword',missile=p.ultimate==='missile',ram=p.ultimate==='ram',turned=pierced(race,p)
  ultimate.classList.toggle('active',active)
  ultimate.classList.toggle('long',active&&(ghost||bloom||shield||drain||sword||missile))
  ultimate.classList.toggle('shield',active&&shield)
  ultimate.classList.toggle('drain',active&&drain)
  ultimate.classList.toggle('missile',active&&missile)
  const gained=active&&(drain||sword)?Math.round(p.ultimateEnd-p.ultimateStart-ultimateDuration):0
  setText(el('stolen'),gained?(gained>0?'+':'−')+Math.abs(gained)+'s':'')
  const label=(turned?'A sword in your roof reverses your ultimate. ':'')+(fire?(active?'Fire active':'Ignite the car and gain 10% speed for 15 seconds. Unshielded rivals explode on contact, missiles burst and oil burns off.')
   :ghost?(active?'Ghost active':'Turn into a ghost and gain 10% speed for 15 seconds. Flowers, the drain, oil and missiles cannot touch you. Cars you overlap at the end explode. Inside a green shield or the burning coupe you explode instead.')
   :shield?(active?'Shield active':'Raise a green shield and gain 10% speed for 15 seconds. Rivals bounce off it. Fire, flowers, drain, oil, missiles and swords cannot harm you. It blinks for its last three seconds. A ghost that turns solid or a black car that teleports inside your shield explodes.')
   :p.ultimate==='autopilot'?(active?'Autopilot active':'Hand the car to a perfect autopilot for 15 seconds. It gains 10% speed, or 15% while it boosts, and avoids every car, barrier, puddle and sword. It dodges missiles too, but they come back and can catch up with it. Flowers cannot block your view. It cannot see a ghost, or a black car that is about to teleport into it.')
   :bloom?(active?'Bloom active':'Gain 10% speed for 15 seconds. Pink flowers block the view of rivals inside the circle around you. They do nothing to a green shield, a ghost or an autopilot.')
   :drain?(active?'Drain active. '+(gained<0?-gained+' seconds lost.':gained+' seconds added.'):'Gain 10% speed for 15 seconds. Rivals in your brown circle see everything but their own car in grayscale. Every second, steal 5 seconds from each rival with more than 5 seconds of active time or stored charge to extend your ultimate.')
   :oil?(active?'Leaking oil':'Gain 10% speed for 15 seconds and leak a puddle of oil behind you, then another every 5 seconds. Rivals that drive on one steer the wrong way round and have no boost for 5 seconds.')
   :ram?(active?p.tusks?'Tusks active. Hit rivals from behind':'Speed bonus active':'Gain 10% speed for 15 seconds. Every rival that you hit from behind spins round once. A green shield, a ghost and a blinking car are safe.')
   :missile?(active?p.armed?ultimate.disabled?'Missile ready. Waiting for a target.':'Call in the missile':'Missile launched':'Gain 10% speed for 15 seconds. Tap again to call in a missile. It flies in over your roof, locks on to the next car ahead and blows it up, or the first car behind if nobody is ahead. If it loses that car, or after 15 seconds, it explodes without hurting anyone. A green shield or the burning coupe stops it. An autopilot tries to dodge it, but it keeps coming back.')
   :sword?(p.canPlant?'Plant the sword in the yellow circle':active?'Sword active':'Gain 10% speed for 15 seconds. A yellow circle marks the road ahead of the next racer. Tap again to plant a sword there. It pierces the roof of the first rival that drives through it and turns that ultimate against its driver. With nobody in front, it pierces your own roof and your ultimate lasts '+reward+' seconds longer.')
   :p.canTeleport?'Teleport forward. A car that you land in explodes.':active?'Ultimate active':'Ultimate ability. Gain 10% speed for 15 seconds')
  ultimate.setAttribute('aria-label',label)
  ultimate.title=label+(ultimate.disabled?'':' (E)')
  setText(el('ultLabel'),p.canTeleport?'WARP':active&&sword?'SWORD':active&&fire?'FIRE':active&&ghost?'GHOST':active&&shield?'SHIELD':active&&bloom?'BLOOM':active&&drain?'DRAIN':active&&oil?'OIL':active&&ram&&p.tusks?'RAM':active&&missile?p.armed?'LAUNCH':'MISSILE':auto?'AUTO':'ULT')
  setText(el('cooldown'),left?String(Math.ceil(left-1e-9)):'')
  el('charge').style.strokeDashoffset=(active?1-left/(ultimateDuration+gained):left/cooldown).toFixed(4)
 }
 // Its picture shows which item the player holds, if any, and its ring whether it is of any
 // use right now.
 item.hidden=ultimate.hidden
 item.disabled=!canSummon(race,p)
 const cop=p.item==='chaser',halt=p.item==='light',block=p.item==='cone',shove=p.item==='cart',name=p.item==='wheel'?'Wheel':p.item==='horn'?'Horn':cop?'Racer Chaser':halt?'Red Light':block?'Traffic Cone':shove?'Shopping Cart':'Stop sign'
 for(const kind of Object.keys(icons))item.classList.toggle(kind,p.item===kind)
 item.classList.toggle('steady',cop&&!item.disabled&&calm.matches)
 item.classList.toggle('blue',cop&&flash(race.time)==='blue')
 const about=!p.item?'Item. Empty. Take a mystery bubble to get one.':name+'. '+(p.respawnAt?'You can use it once you are back on the road.':p.spin?'You can use it once your car has stopped spinning.':p.item==='wheel'?'Get 10× quicker steering and grip recovery and 3× braking force for 15 seconds.':p.item==='horn'?'Push every solid rival within 10 metres away.':shove?'Push it off straight ahead, the way that your car points. The first rival that it hits spins round once and has no control of the car until then.':halt?race.light?'There is a Red Light on the road already. Wait until it is gone.':item.disabled?'There is nobody left to stop.':'A traffic light appears in front of everybody else. Six seconds later it turns red for three seconds, and whoever still moves then explodes.':block?'Drop it on the road behind you. It is a barrier for 15 seconds, and nobody can drive through it.':!cop?'Put it up on the road behind you. Everybody else drives 20% slower inside the red circle around it.':race.place===1?'You cannot summon it in first place.':item.disabled?'There is nobody left ahead of you to hunt.':'Summon a police car without a driver that hunts whoever is in first place.')
 item.setAttribute('aria-label',about)
 item.title=about+(item.disabled?'':' (Q)')
 setText(el('prize'),!item.hidden&&p.item&&race.time-p.itemAt<1.5?name:'')
 // What the light in front of the player asks for, for those who cannot see it.
 setText(el('signal'),!p.light||race.done?'':({green:'A traffic light is in front of you. It is green. If you are fast, brake before it turns yellow.',yellow:'Yellow light. Brake until you stand still.',red:'Red light. Stay where you are.',over:'The light is gone. Drive on.'})[p.light])
 setText(el('speed'),String(Math.round(p.v*3.6)))
 setText(el('clock'),timeFormat(race.clock))
 const n=race.splits.length
 setText(el('lapNow'),String(clamp(n,1,laps)))
 drawMap(p,race.rivals,race.chaser)
 const banner=el('split')
 banner.hidden=n<2||paused||race.done||race.time-race.splits[n-1]>2.65
 if(!banner.hidden)setText(banner,'LAP '+(n-1)+'  ·  '+timeFormat(race.splits[n-1]-race.splits[n-2]))
 setText(el('place'),String(race.place))
 revs.forEach((b,i)=>b.classList.toggle('lit',i<Math.round(p.v/topSpeed*20)))
 box.hidden=paused||!draw
 const t=race.time,num=draw?'':t<0?String(Math.ceil(-t)):t<.78?'GO!':''
 setText(callout,num)
 const frac=t<0?t-Math.floor(t):t/.78
 callout.style.opacity=String(clamp((1-frac)*5,0,1))
 callout.style.transform='translate(-50%,-50%) skew(-11deg) scale('+(1+.26*Math.exp(-frac*13))+')'
 callout.hidden=paused||!num
 result.hidden=!paused&&!race.done
 if(!result.hidden){
  setText(el('outcome'),paused?'PAUSED':race.won?'YOU WIN!':['','2ND','3RD','4TH','5TH'][race.place-1]+' PLACE')
  el('change').hidden=!race.done
  setText(el('message'),paused?'Drag to rotate car · Tap to resume':timeFormat(race.clock)+'  ·  Tap to race again')
 }
 pause.hidden=race.done
}
// How much of a teleport's flash is left after AGE seconds. It is at its brightest at
// once and most of it is over within a tenth of a second.
const flashTime=.42,flare=age=>age>=0&&age<flashTime?(1-age/flashTime)**3:0
function render(){
 if(home)return
 // The player's goes by the clock on the wall, so that it still fades if the
 // teleport ended the race.
 race.player.flare=flare((performance.now()-flashedAt)/1000)
 for(const c of race.rivals)c.flare=race.done?0:flare(race.time-c.warpedAt)
 // The paint comes back as the light goes.
 for(const c of race.cars)c.flash=Math.min(1,1.6*c.flare)
 const tags=view.draw(race,paused?inspection:null),placed=[],{petals}=race.player
 labels.forEach(b=>b.hidden=true)
 if(!paused&&!race.done&&petals<1)tags.map((tag,i)=>({tag,i})).filter(q=>q.tag).sort((a,b)=>a.tag[2]-b.tag[2]).forEach(({tag:[x,y],i})=>{
  // The nearest name keeps its spot. Names behind it move up out of the way.
  const b=labels[i];b.hidden=false;b.style.opacity=String(1-petals)
  const w=b.offsetWidth,h=b.offsetHeight
  for(const q of placed)if(Math.abs(x-q[0])<w&&Math.abs(y-q[1])<h)y=q[1]-h
  placed.push([x,y])
  b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%)'
 })
 showHUD()
}
// Whether time passes in the race. It stands still behind Home.
const running=()=>!home&&!paused&&!race.done&&!document.hidden
function input(){
 // Integrate up to each input change so even a tap between frames turns
 // the car, and the previous input never carries over after release.
 if(running())advance(performance.now())
 const left=keys.has('ArrowLeft')||keys.has('KeyA'),right=keys.has('ArrowRight')||keys.has('KeyD')
 // Each finger steers left (-1), steers right (1), brakes or boosts.
 const fingers=Array.from(pointer.values())
 steer=fingers.findLast(v=>typeof v==='number')??Number(right)-Number(left)
 brake=fingers.includes('brake')||keys.has('ArrowDown')||keys.has('KeyS')
 boost=fingers.includes('boost')||keys.has('ArrowUp')||keys.has('KeyW')
 // Remember releases even if the next press arrives before a physics tick.
 // The autopilot has its own finger on the button.
 if(!home&&!boost&&!onAutopilot(race.player))race.player.boost=race.player.boostHeld=false
}
function clear(){drag=null;keys.clear();pointer.clear();input()}
function togglePause(){
 if(home||race.done)return
 // Clearing input can advance the race. Drop paused time before it does.
 paused=!paused;inspection=0;last=performance.now();clear()
 pause.setAttribute('aria-pressed',String(paused));pause.setAttribute('aria-label',paused?'Resume race':'Pause race')
 updateMusic();render()
}
function restart(){
 if(performance.now()-finishDelay<400)return
 clear();grid();paused=false;last=0;updateMusic();render()
}
// Leave the race, if there is one, for the first screen.
function goHome(){
 home=true
 clear()
 game.classList.add('home')
 game.classList.remove('drained')
 game.classList.remove('autopilot')
 document.querySelector('meta[name=theme-color]').content='#5a37b6'
 document.title='World Racers'
}
// Keep the track picker behind the same input gate as the mode cards.
function trackPicker(){
 goHome()
 modes.hidden=true;tracks.hidden=false
 if(!previews){
  for(const name of Object.keys(trackNames))view.preview(el(name+'Preview'),name)
  previews=true
 }
 el(selected).focus({preventScroll:true})
 el(selected).scrollIntoView({block:'nearest'})
}
function back(){
 tracks.hidden=true;modes.hidden=false
 el('classic').focus({preventScroll:true})
}
function selectTrack(name){
 if(!home||tracks.hidden)return
 selected=name
 grid();mapTrack()
 paused=false;inspection=0;last=0
 pause.setAttribute('aria-pressed','false');pause.setAttribute('aria-label','Pause race')
 home=false;game.classList.remove('home')
 document.querySelector('meta[name=theme-color]').content=name==='neon'?'#060e32':'#226dda'
 document.title=trackNames[name]+' · World Racers'
 unlockAudio();render()
}
// Return from a finished race to the selector. A tap that was meant for the race does
// not count.
function changeDifficulty(){
 if(home||!race.done||performance.now()-finishDelay<400)return
 goHome()
 tracks.hidden=true;modes.hidden=false
 range.focus({preventScroll:true})
}
function side(e){return e.clientX<innerWidth*.5?-1:1}
function useUltimate(){
 if(!ultimate.hidden&&!ultimate.disabled&&!document.hidden)advance(performance.now(),activateUltimate)
}
function useItem(){
 if(!item.hidden&&!item.disabled&&!document.hidden)advance(performance.now(),summon)
}
game.addEventListener('pointerdown',e=>{
 if(home||e.target.closest('#tools,#options')||e.button!==0)return
 unlockAudio()
 e.preventDefault()
 if(paused){
  if(drag)return
  game.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:inspection,moved:false}
  return
 }
 if(race.done){restart();return}
 game.setPointerCapture(e.pointerId)
 // A tap fires once, independently of any fingers still steering or boosting.
 if(e.target.closest('#ultimate')){useUltimate();return}
 if(e.target.closest('#item')){useItem();return}
 pointer.set(e.pointerId,e.target.closest('.pad')?'brake':e.target.closest('#boost')?'boost':side(e));input()
})
game.addEventListener('pointermove',e=>{
 if(!home&&paused&&drag?.id===e.pointerId){
  const delta=e.clientX-drag.x
  if(Math.hypot(delta,e.clientY-drag.y)>5)drag.moved=true
  if(drag.moved){
   inspection=drag.start-delta*2*Math.PI/Math.min(innerWidth*.82,innerHeight)
   render()
  }
  return
 }
 // A finger that began on a pedal or the boost stays on it.
 if(pointer.get(e.pointerId)===-side(e)){
  pointer.set(e.pointerId,side(e));input()
 }
})
for(let name of ['pointerup','pointercancel','lostpointercapture'])game.addEventListener(name,e=>{
 // Touch browsers can require the release gesture before audio can resume.
 if(name==='pointerup'&&context?.state==='suspended')unlockAudio()
 if(drag?.id===e.pointerId){
  if(!drag.moved&&name==='pointerup')togglePause()
  drag=null
 }
 pointer.delete(e.pointerId);input()
})
// A press goes to the nearest circle, and the finger may slide on from there, also past
// the ends. Nothing of it reaches the race or its sounds.
const nearest=e=>{
 const {left,width}=el('rail').getBoundingClientRect()
 return Math.round(clamp((e.clientX-left)/width,0,1)*(intelligence.length-1))
}
dial.addEventListener('pointerdown',e=>{
 e.stopPropagation()
 if(!home||e.button!==0||sliding!==null)return
 sliding=e.pointerId;dial.setPointerCapture(sliding)
 range.focus({preventScroll:true,focusVisible:false});setLevel(nearest(e))
})
dial.addEventListener('pointermove',e=>{e.stopPropagation();if(sliding===e.pointerId)setLevel(nearest(e))})
for(const name of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(name,e=>{
 e.stopPropagation()
 if(sliding===e.pointerId)sliding=null
})
// Otherwise the press takes the focus away again.
dial.addEventListener('mousedown',e=>e.preventDefault())
range.addEventListener('input',()=>setLevel(Number(range.value)))
el('change').addEventListener('click',changeDifficulty)
el('classic').addEventListener('click',trackPicker)
el('changeTrack').addEventListener('click',trackPicker)
el('back').addEventListener('click',back)
for(const name of Object.keys(trackNames))el(name).addEventListener('click',()=>selectTrack(name))
pause.addEventListener('click',()=>{togglePause();pause.blur()})
effects.addEventListener('click',()=>{toggleEffects();effects.blur()})
music.addEventListener('click',()=>{toggleMusic();music.blur()})
// Pointers fire on press. Only keyboard and accessibility clicks need dispatch here.
ultimate.addEventListener('click',e=>{if(e.detail===0)useUltimate()})
item.addEventListener('click',e=>{if(e.detail===0)useItem()})
game.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return
 if(e.target.closest?.('#tools,#ultimate,#item,#options')&&['Space','Enter'].includes(e.code))return
 if(e.code==='KeyM'){toggleEffects();return}
 if(e.code==='KeyN'){toggleMusic();return}
 if(home){
  if(!tracks.hidden&&e.code==='Escape')back()
  return
 }
 if(e.code==='KeyE'){unlockAudio();useUltimate();return}
 if(e.code==='KeyQ'){unlockAudio();useItem();return}
 if(e.code==='KeyR'&&!race.done){if(paused)togglePause();restart();return}
 if(race.done){if(['Space','Enter','KeyR'].includes(e.code))restart();return}
 if(['Space','KeyP','Escape'].includes(e.code)){e.preventDefault();togglePause();return}
 if(!paused&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS'].includes(e.code)){e.preventDefault();unlockAudio();keys.add(e.code);input()}
})
window.addEventListener('keyup',e=>{keys.delete(e.code);input()})
window.addEventListener('blur',clear)
document.addEventListener('visibilitychange',()=>{last=0;clear();updateMusic()})
window.addEventListener('resize',()=>{view.resize();render()})
// Bring the race up to NOW, and then carry out the TAP on the ultimate or the item.
function advance(now,tap){
 let dt=last?clamp((now-last)/1000,0,1):0
 last=now
 if(draw)dt=spin(dt)
 const {warpedAt}=race.player
 while(dt>0&&!race.done){
  const slice=Math.min(dt,1/120)
  step(race,steer,slice,brake,boost);dt-=slice
 }
 const action=tap?.(race)
 // A jump either way, by the driver or by a sword in the roof.
 const jumped=race.player.warpedAt>=0&&race.player.warpedAt!==warpedAt
 if(jumped){
  flashedAt=now
  if(effectsOn&&!paused&&!draw&&!document.hidden)electric?.jump?.(race.player.warpDirection)
 }
 if(action==='horn'||action==='wheel')updateMusic()
 if(tap&&(action||jumped)&&!race.done)render()
 if(race.done){
  finishDelay=now;clear()
  updateMusic();render()
 }
}
function frame(){
 if(running()){
  advance(performance.now())
  if(!race.done){
   updateMusic()
   render()
  }
 }else if(!home&&(race.player.flare||race.done&&(race.player.petals||race.player.pallor||race.player.veil))&&!document.hidden){
  // Flowers that still covered the view at the finish clear away behind the result,
  // the colours come back and a ghost fades back in.
  if(race.done){
   const now=performance.now(),dt=(now-last)/1000,p=race.player
   p.petals=Math.max(0,p.petals-dt/wilting);p.pallor=Math.max(0,p.pallor-dt/wilting);p.veil=Math.max(0,p.veil-dt/fading);last=now
  }
  render()
 }
 requestAnimationFrame(frame)
}
document.fonts.ready.then(()=>render())
requestAnimationFrame(frame)

return {}
})();
