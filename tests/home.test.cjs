// Run with node --test. Drive the game's own script on a stub page.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {html,garage:cars,game}=require('./race.cjs')

const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const script=html.slice(html.indexOf('modules.game='),html.lastIndexOf('</script>'))
const markup=html.slice(html.indexOf('<main id="game"'),html.indexOf('</main>'))
const names=/const garage=\[(.*?)\]/.exec(html)[1].match(/create\w+/g).map(create=>
 new RegExp(create+"\\(\\)\\{[^]*?return \\{name:'([^']+)'").exec(html)[1])
const cards=Array.from(markup.matchAll(/data-car="([^"]+)"/g),m=>m[1])

function load(){
 const elements=new Map(),painted=[],previews=[],races=[],sound={contexts:0,playing:false}
 let now=1000,frame
 function element(id){
  const classes=new Set(),on={},attributes={},ignore=()=>{}
  return {id,on,attributes,hidden:false,textContent:'',style:{setProperty:ignore},dataset:{},children:[],
   classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c),
    toggle:(c,want=!classes.has(c))=>want?classes.add(c):classes.delete(c)},
   addEventListener:(type,f)=>on[type]=f,setAttribute:(name,value)=>attributes[name]=value,append:ignore,blur:ignore,
   focus:()=>document.activeElement=get(id),scrollIntoView:ignore,setPointerCapture:ignore,
   getContext:()=>new Proxy({},{get:()=>ignore}),querySelectorAll:()=>[],closest:list=>list.split(',').includes('#'+id)?get(id):null}
 }
 const get=id=>elements.get(id)??elements.set(id,element(id)).get(id)
 const game=get('game'),theme={},keyboard=element('window')
 game.classList.add('home')
 get('modes').hidden=get('tracks').hidden=true
 get('home').querySelectorAll=()=>cards.map(car=>({dataset:{car}}))
 // Four circles on a rail that is 300 pixels long.
 for(const part of ['rail','names'])get(part).children=['Easy','Medium','Hard','Brutal'].map((_,i)=>element(part+i))
 get('rail').getBoundingClientRect=()=>({left:800,width:300})
 // They start the way the page is written.
 for(const part of ['rail','names'])get(part).children[0].classList.add('chosen')
 get('levelName').textContent=get('range').attributes['aria-valuetext']='Easy';get('range').value='0'
 const garage=names.map(name=>cars.find(c=>c.name===name))
 const view={draw:()=>[],preview:(canvas,name)=>previews.push(name),resize(){},portrait:(canvas,model)=>painted.push(model)}
 const document={hidden:false,fonts:{ready:{then:f=>f()}},getElementById:get,createElement:element,
  querySelector:()=>theme,addEventListener(){}}
 const modules={}
 Function('modules',physics)(modules)
 const {newRace}=modules.race
 modules.race={...modules.race,newRace:options=>{const r=newRace(options);races.push(r);return r}}
 modules.renderer={garage,horn:cars.horn,wheel:cars.wheel,makeRenderer:()=>view}
 const silent=()=>new Promise(()=>{})
 modules.music={mix:()=>({drain(){}}),createWheelAudio:silent,createTuskerAudio:silent,createHornAudio:silent,createCloudAudio:silent,createRaiderAudio:silent,createClockAudio:silent,createTurtleAudio:silent,createHotRodAudio:silent,createGraphiteAudio:silent,createBoxAudio:silent,create:async()=>on=>sound.playing=on,createBloomAudio:silent,createCoupeAudio:silent,createElectricAudio:async()=>({update(){},jump(){}})}
 keyboard.AudioContext=class{state='running';constructor(){sound.contexts++}}
 Function('modules','document','window','performance','matchMedia','requestAnimationFrame','Path2D','innerWidth','innerHeight',script)(
  modules,document,keyboard,{now:()=>now},()=>({matches:false}),f=>frame=f,class{lineTo(){}moveTo(){}closePath(){}},1280,720)
 // An event starts at ON and climbs up to the game and the window until something stops it.
 const send=(type,on,event)=>{
  let going=true
  const e={type,target:on,button:0,pointerId:1,clientX:9,clientY:9,preventDefault(){},stopPropagation:()=>going=false,...event}
  for(const part of new Set([on,game,keyboard]))if(going)part.on[type]?.(e)
 }
 const app={get,game,theme,painted,previews,races,sound,document,send,
  key:(code,target=game)=>{send('keydown',target,{code});send('keyup',target,{code})},
  press:(target=game)=>{send('pointerdown',target);send('pointerup',target)},
  run:seconds=>{for(let i=0;i<seconds*60;i++){now+=1000/60;frame()}},
  // Go through the cards on Home to the race.
  start:(track='city')=>{get('classic').on.click();get(track).on.click()},
  // A finger on the dial. It stays down until the next call of UP.
  finger:(type,clientX,pointerId=1)=>send(type,get('dial'),{clientX,pointerId}),
  tap:x=>{app.finger('pointerdown',x);app.finger('pointerup',x)},
  shown:()=>{
   const lit=part=>get(part).children.flatMap((c,i)=>c.classList.contains('chosen')?[i]:[])
   const [circle]=lit('rail')
   assert.deepEqual([lit('rail'),lit('names')],[[circle],[circle]])
   assert.equal(get('range').value,String(circle))
   assert.equal(get('range').attributes['aria-valuetext'],get('levelName').textContent)
   return get('levelName').textContent
  },
  // The race that is on, how well everybody in it thinks, and a short cut to its end.
  now:()=>races.at(-1),
  minds:()=>app.now().rivals.map(c=>c.mind.units),
  finish:()=>{
   for(let i=0;i<30&&app.now().time<1;i++)app.run(.5)
   const r=app.now()
   r.cars.forEach((c,i)=>c.s=laps*lapLength-60-20*i)
   for(let i=0;i<30&&!r.done;i++)app.run(.5)
   assert.ok(r.done&&!get('result').hidden)
   app.run(1)
  }}
 const {laps,lapLength}=modules.race
 return app
}

test('the page opens on Home with Online Play on the left and Classic Race on the right',()=>{
 assert.match(markup,/^<main id="game" class="home"/)
 const buttons=Array.from(markup.matchAll(/<button class="mode" id="(\w+)"( disabled)?>[^]*?<strong>(.*?)<\/strong>/g),m=>m.slice(1))
 assert.deepEqual(buttons,[['online',' disabled','Online Play'],['classic',undefined,'Classic Race']])
})

test('the cards show cars from the garage and appear once they can be pressed',()=>{
 const {get,painted}=load()
 assert.equal(cards.length,3)
 assert.ok(cards.every(car=>names.includes(car)))
 // The draw box paints its own cars first.
 assert.deepEqual(painted.slice(-3),cards.map(car=>names.indexOf(car)))
 assert.equal(get('modes').hidden,false)
})

test('the race waits behind Home whatever the player presses',()=>{
 const {get,game,key,press,run}=load(),still=get('reel').style.transform
 run(5);press()
 for(const code of ['Space','Enter','KeyR','KeyP','Escape','KeyE','ArrowUp','KeyA'])key(code)
 run(5)
 assert.ok(game.classList.contains('home'))
 assert.equal(get('reel').style.transform,still)
 assert.equal(get('drawn').textContent,'')
 assert.notEqual(get('outcome').textContent,'PAUSED')
})

test('Classic Race waits for a track, supports Back and Escape, and only paints each preview once',()=>{
 const {get,game,key,press,run,previews,races}=load()
 assert.ok(get('tracks').hidden)
 get('classic').on.click()
 assert.ok(game.classList.contains('home'))
 assert.ok(get('modes').hidden)
 assert.ok(!get('tracks').hidden)
 assert.deepEqual(previews,['city','kumo','desert','sugar','neon'])
 for(const code of ['KeyR','Space','KeyE','KeyP'])key(code)
 run(10);press()
 assert.equal(races.length,0)
 key('Escape')
 assert.ok(get('tracks').hidden&&!get('modes').hidden)
 get('classic').on.click()
 get('back').on.click()
 assert.ok(get('tracks').hidden&&!get('modes').hidden)
 assert.equal(races.length,0)
 assert.deepEqual(previews,['city','kumo','desert','sugar','neon'])
})

test('choosing City Grand Prix leaves Home and draws a car',()=>{
 const {get,game,theme,key,run}=load()
 run(5)
 get('classic').on.click()
 run(5)
 get('city').on.click()
 const still=get('reel').style.transform
 assert.ok(!game.classList.contains('home'))
 assert.equal(theme.content,'#226dda')
 // The wait on Home does not count towards the draw.
 run(.1)
 assert.notEqual(get('reel').style.transform,still)
 assert.equal(get('drawn').textContent,'')
 run(2.9)
 assert.match(get('drawn').textContent,/^Your car is the /)
 key('KeyP')
 assert.equal(get('outcome').textContent,'PAUSED')
})

// ---- CPU Intelligence ----

const stops=[800,900,1000,1100],levels=['Easy','Medium','Hard','Brutal'],smart=[1000,1100,1210,1331]

test('the selector sits under Classic Race, shows four circles on a white rail and starts on Easy',()=>{
 const nav=markup.slice(markup.indexOf('<nav id="modes"'),markup.indexOf('</nav>')),card=nav.indexOf('id="classic"')
 assert.ok(nav.indexOf('</button>',card)<nav.indexOf('<div id="level">'))
 assert.match(nav,/<span id="levelTitle">CPU Intelligence<\/span><b id="levelName"[^>]*>Easy</)
 const circles=Array.from(nav.matchAll(/<i class="stop([^"]*)" style="--n:(\d);--fill:(#\w+)"/g),m=>m.slice(1))
 assert.deepEqual(circles.map(c=>c[1]),['0','1','2','3'])
 assert.deepEqual(circles.map(c=>c[0]),[' chosen','','',' black'])
 const colours=circles.map(c=>Array.from((c[2].length===4?c[2].replace(/\w/g,'$&$&'):c[2]).match(/\w\w/g),v=>parseInt(v,16)))
 const [[r0,g0,b0],[r1,g1,b1],[r2,g2,b2],black]=colours
 assert.ok(g0>150&&r0<80&&b0<120&&r1>230&&g1>190&&b1<90&&r2>200&&g2<70&&b2<80)
 assert.deepEqual(black,[0,0,0])
 assert.deepEqual(Array.from(/<div id="names"[^]*?<\/div>/.exec(nav)[0].matchAll(/>(\w+)<\/span>/g),m=>m[1]),levels)
 // One native slider with four positions stands for all of it.
 const range=/<input id="range"[^>]*>/.exec(nav)[0]
 for(const part of ['type="range"','min="0"','max="3"','step="1"','value="0"','aria-labelledby="levelTitle"','aria-valuetext="Easy"'])assert.ok(range.includes(part),part)
 assert.equal((nav.match(/<input|<select/g)||[]).length,1)
})

test('a press picks the nearest circle, and a finger may slide on past the ends',()=>{
 const {tap,finger,shown}=load()
 stops.forEach((x,i)=>{tap(x);assert.equal(shown(),levels[i])})
 for(const [x,i] of [[851,1],[849,0],[1049,2],[1051,3],[801,0],[949,1]]){tap(x);assert.equal(shown(),levels[i],String(x))}
 finger('pointerdown',800)
 for(const [x,i] of [[870,1],[960,2],[1060,3],[5000,3],[940,1],[-400,0],[1000,2]]){finger('pointermove',x);assert.equal(shown(),levels[i],String(x))}
 // A second finger has no say.
 finger('pointerdown',1100,2);finger('pointermove',1100,2);finger('pointerup',1100,2)
 assert.equal(shown(),'Hard')
 finger('pointermove',900);assert.equal(shown(),'Medium')
 // Once the finger is gone, or the browser takes it away, it moves nothing.
 for(const end of ['pointerup','pointercancel','lostpointercapture']){
  finger('pointerdown',900);finger(end,900);finger('pointermove',1100)
  assert.equal(shown(),'Medium')
 }
 finger('pointerdown',1000);assert.equal(shown(),'Hard')
})

test('the right mouse button does nothing and the keyboard goes through the native slider',()=>{
 const {get,send,shown,document}=load()
 send('pointerdown',get('dial'),{button:2,clientX:1100})
 assert.equal(shown(),'Easy')
 for(const [value,name] of [['1','Medium'],['3','Brutal'],['0','Easy'],['2','Hard']]){
  get('range').value=value;send('input',get('range'))
  assert.equal(shown(),name)
 }
 send('pointerdown',get('dial'),{clientX:900})
 assert.equal(document.activeElement,get('range'))
})

test('choosing a level starts nothing, draws nothing and makes no sound',()=>{
 const {get,game,races,sound,tap,key,run}=load(),{random}=Math
 run(1)
 // Not a single number is drawn for it.
 Math.random=()=>assert.fail('nothing is drawn')
 try{
  for(const x of [1100,800,1000,900])tap(x)
  for(const code of ['ArrowLeft','ArrowRight','Home','End','Space','Enter'])key(code,get('range'))
  run(3)
 }finally{Math.random=random}
 assert.ok(game.classList.contains('home')&&!get('modes').hidden&&races.length===0&&sound.contexts===0)
})

test('the very first race runs on the level that was chosen, on every track, for the cars that were drawn',()=>{
 for(const track of ['city','kumo','desert','sugar','neon']){
  const {races,tap,run,now,minds,start}=load()
  tap(1100);start(track)
  assert.equal(races.length,1)
  const r=now()
  assert.equal(r.circuit,track)
  assert.deepEqual(minds(),[1331,1331,1331,1331])
  run(9)
  // The box has reseated them many times since. Everybody drives what it sits in now.
  assert.ok(r===now()&&r.time>1&&new Set(r.cars.map(c=>c.model)).size===5)
  for(const c of r.rivals){
   assert.ok(c.mind.model===c.model&&c.mind.hitbox===c.hitbox&&c.v>5)
   assert.equal(c.mind.units,1331)
  }
 }
})

test('the result names every place from first to fifth',()=>{
 for(const place of [1,2,3,4,5]){
  const {get,start,run,now}=load()
  start();run(8)
  const r=now(),{finish}=game
  // So many of the others cross the line before the player, and the rest stay far behind.
  Object.assign(r.player,{s:finish-60,x:0})
  r.rivals.forEach((c,i)=>Object.assign(c,i<place-1?{s:finish-1,x:0,v:50}:{s:900+60*i}))
  for(let i=0;i<30&&!r.done;i++)run(.5)
  assert.ok(r.done&&r.place===place)
  assert.equal(get('outcome').textContent,['YOU WIN!','2ND PLACE','3RD PLACE','4TH PLACE','5TH PLACE'][place-1])
 }
})

test('the page counts five racers wherever it counts them',()=>{
 const {cars,rivals}=game.newRace()
 assert.match(markup,new RegExp(`<strong id="place">${cars.length}</strong><span>/</span>${cars.length}</div>`))
 assert.match(markup,new RegExp(`3 laps · ${cars.length} racers`));assert.match(markup,/Three laps\. Five racers\./)
 // Every rival has a name, and a colour of its own on the map and its name tag.
 const tints=/const tints=\[(.*?)\]/.exec(script)[1].match(/#\w{6}/g)
 assert.equal(tints.length,rivals.length);assert.equal(new Set([...tints,'#ffe336']).size,cars.length)
 rivals.forEach((_,i)=>assert.ok(markup.includes('CPU '+(i+1))));assert.ok(!markup.includes('CPU '+(rivals.length+1)))
 // The road has room for the shadows of all of them, the Racer Chaser and two shopping carts.
 const slots=cars.length+3
 assert.ok(html.includes(`uniform vec4 cars[${slots}];`)&&html.includes(`uniform vec3 girth[${slots}],deck[${slots}];`)&&html.includes(`for(int i=0;i<${slots};i++)lit=`))
 assert.ok(html.includes(`const shade=[${[...Array(slots).keys()]}].map(`))
})

test('the level is fixed during a race, and every restart keeps it with a fresh head',()=>{
 const app=load(),{get,races,tap,key,press,run,now,minds,finish,start}=app
 tap(1000);start('kumo');run(8)
 const first=now(),heads=first.rivals.map(c=>c.mind)
 tap(800);get('range').value='0';get('range').on.input()
 assert.equal(get('levelName').textContent,'Hard')
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 key('KeyR')
 assert.equal(races.length,2)
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 assert.ok(now().rivals.every((c,i)=>c.mind!==heads[i]&&!c.mind.plan&&!c.mind.sights.length&&!c.mind.calls.size))
 assert.notEqual(now().seed,first.seed)
 finish();press()
 assert.equal(races.length,3)
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 // The same after a pause.
 run(6);key('KeyP');key('KeyR')
 assert.equal(races.length,4)
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 assert.deepEqual(races.map(r=>r.circuit),['kumo','kumo','kumo','kumo'])
})

test('Change difficulty goes from the result back to the selector, and from there to a new race',async()=>{
 const {get,game,theme,races,sound,document,tap,key,press,run,now,minds,finish,shown,start}=load()
 tap(1100);start('kumo')
 run(8)
 // The music has loaded by now.
 await new Promise(setImmediate)
 run(.1);assert.ok(sound.playing)
 key('KeyP')
 assert.ok(!get('result').hidden&&get('change').hidden,'a pause does not offer it')
 key('KeyP');finish()
 assert.ok(!get('change').hidden)
 // Pressing it neither restarts the race first nor counts as a tap on the result.
 press(get('options'))
 for(const code of ['Space','Enter'])key(code,get('options'))
 assert.equal(races.length,1)
 get('change').on.click()
 assert.ok(game.classList.contains('home')&&!get('modes').hidden&&get('tracks').hidden&&!sound.playing)
 assert.equal(theme.content,'#5a37b6')
 assert.equal(document.activeElement,get('range'))
 assert.equal(shown(),'Brutal')
 // Nothing starts until a track is picked again.
 run(5);press();for(const code of ['Space','Enter','KeyR','KeyP'])key(code)
 assert.equal(races.length,1)
 tap(800);start('kumo')
 assert.equal(races.length,2)
 assert.deepEqual(minds(),[1000,1000,1000,1000])
 assert.equal(theme.content,'#226dda')
 assert.ok(get('result').hidden)
 run(3);assert.match(get('drawn').textContent,/^Your car is the /)
 run(6);assert.ok(now().time>1&&now().rivals.every(c=>c.v>5)&&sound.playing)
})

test('Change track keeps the level, and going back from there lets the player change it as well',()=>{
 const {get,races,tap,key,run,now,minds,start,shown}=load()
 tap(1000);start('city');run(6)
 key('KeyP');get('changeTrack').on.click();get('kumo').on.click()
 assert.equal(now().circuit,'kumo')
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 run(6)
 key('KeyP');get('changeTrack').on.click();key('Escape')
 assert.ok(!get('modes').hidden)
 tap(900);assert.equal(shown(),'Medium')
 // The race that was left behind keeps the minds it had.
 assert.deepEqual(minds(),[1210,1210,1210,1210])
 start('kumo')
 assert.equal(races.length,3)
 assert.deepEqual(minds(),[1100,1100,1100,1100])
})

test('a tap that was meant for the last corner does not leave the result',()=>{
 const {get,game,now,run,key,start}=load()
 start();run(9)
 now().player.s=3*3600-1
 for(let i=0;i<20&&!now().done;i++)run(1/60)
 assert.ok(now().done)
 get('change').on.click()
 assert.ok(!game.classList.contains('home'))
 run(1);get('change').on.click()
 assert.ok(game.classList.contains('home'))
})

test('the rivals think only while the race runs',()=>{
 const {document,key,run,now,tap,start}=load()
 tap(1100);start();run(.1)
 const heads=()=>now().rivals.map(c=>[c.mind.next,c.mind.sights.length,c.mind.calls.size,c.mind.plan?.kind,c.mind.look].join())
 const waiting=heads()
 run(3)
 assert.deepEqual(heads().map(h=>h.split(',').slice(1).join()),waiting.map(h=>h.split(',').slice(1).join()))
 run(6)
 const driving=heads()
 assert.notDeepEqual(driving,waiting)
 key('KeyP');run(5)
 assert.deepEqual(heads(),driving)
 key('KeyP');const {time}=now()
 document.hidden=true;run(5)
 assert.equal(now().time,time)
 document.hidden=false;run(1)
 assert.notDeepEqual(heads(),driving)
})

test('the desert card starts Red Mesa and keeps it on restart',()=>{
 const {document,key,start,run,races}=load()
 assert.match(markup,/id="desert"[^]*?id="desertPreview"[^]*?<strong>Red Mesa<\/strong>/)
 start('desert')
 assert.equal(document.title,'Red Mesa · World Racers')
 run(4)
 key('KeyR')
 assert.deepEqual(races.map(r=>r.circuit),['desert','desert'])
})

test('Neon Spire starts, restarts, and is selected when the driver returns to the list',()=>{
 const {document,get,key,start,run,races}=load()
 assert.match(markup,/id="neon"[^]*?id="neonPreview"[^]*?<strong>Neon Spire<\/strong>/)
 start('neon')
 assert.equal(document.title,'Neon Spire · World Racers')
 run(4)
 key('KeyR')
 assert.deepEqual(races.map(r=>r.circuit),['neon','neon'])
 let scrolled
 get('neon').scrollIntoView=options=>scrolled=options.block
 key('KeyP');get('changeTrack').on.click()
 assert.equal(document.activeElement,get('neon'))
 assert.equal(scrolled,'nearest')
})

test('the sugar card starts Sugar Swell and keeps it on restart',()=>{
 const {document,key,start,run,races}=load()
 assert.match(markup,/id="sugar"[^]*?id="sugarPreview"[^]*?<strong>Sugar Swell<\/strong>/)
 start('sugar')
 assert.equal(document.title,'Sugar Swell · World Racers')
 run(4)
 key('KeyR')
 assert.deepEqual(races.map(r=>r.circuit),['sugar','sugar'])
})

test('Kumo survives restart and the pause menu lets the player switch back to the city',()=>{
 const {get,game,key,run,races}=load()
 assert.match(markup,/id="kumo"[^]*?<strong>Kumo<\/strong>/)
 get('classic').on.click()
 get('kumo').on.click()
 assert.equal(races[0].circuit,'kumo')
 assert.equal(races[0].time,-3)
 run(4)
 key('KeyR')
 assert.equal(races[1].circuit,'kumo')
 assert.equal(races[1].time,-3)
 key('KeyP')
 get('changeTrack').on.click()
 run(2)
 assert.ok(game.classList.contains('home')&&!get('tracks').hidden)
 get('city').on.click()
 assert.equal(races[2].circuit,'city')
 assert.ok(!game.classList.contains('home'))
 assert.ok(get('result').hidden)
 run(4)
 assert.ok(races[2].time>-3)
})

test('the Horn inventory button and Q each use exactly one equipped horn',()=>{
 const {start,run,races,get,press,key}=load()
 start();run(6)
 const r=races[0],button=get('item')
 assert.ok(r.horn)
 for(const use of [()=>press(button),()=>key('KeyQ')]){
  r.player.item='horn';r.player.itemAt=r.time
  run(.05)
  assert.ok(button.classList.contains('horn')&&!button.disabled)
  assert.match(button.title,/Horn.*10 metres/)
  use();use()
  assert.equal(r.player.item,null)
  assert.equal(r.waves.length,1)
  run(1)
  assert.ok(button.disabled&&!button.classList.contains('horn'))
 }
})

test('the Wheel button and Q each fit one wheel',()=>{
 for(const keyOnly of [false,true]){
  const {start,run,races,get,press,key}=load()
  start();run(6)
  const r=races[0],button=get('item')
  assert.ok(r.wheel)
  r.player.item='wheel';r.player.itemAt=r.time
  run(.05)
  assert.ok(button.classList.contains('wheel')&&!button.disabled)
  assert.match(button.title,/Wheel.*15 seconds/)
  if(keyOnly)key('KeyQ')
  else press(button)
  assert.equal(r.player.item,null)
  assert.equal(r.player.wheelEnd,r.time+15)
 }
})
