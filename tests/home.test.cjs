// Run with node --test. Drive the game's own script on a stub page.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const script=html.slice(html.indexOf('modules.game='),html.lastIndexOf('</script>'))
const markup=html.slice(html.indexOf('<main id="game"'),html.indexOf('</main>'))
const names=/const garage=\[(.*?)\]/.exec(html)[1].match(/create\w+/g).map(create=>
 new RegExp(create+"\\(\\)\\{[^]*?return \\{name:'([^']+)'").exec(html)[1])
const cards=Array.from(markup.matchAll(/data-car="([^"]+)"/g),m=>m[1])

function load(){
 const elements=new Map(),painted=[],previews=[],races=[]
 let now=1000,frame
 function element(id){
  const classes=new Set(),on={},ignore=()=>{}
  return {id,on,hidden:false,textContent:'',style:{setProperty:ignore},dataset:{},
   classList:{add:c=>classes.add(c),remove:c=>classes.delete(c),contains:c=>classes.has(c),
    toggle:(c,want=!classes.has(c))=>want?classes.add(c):classes.delete(c)},
   addEventListener:(type,f)=>on[type]=f,setAttribute:ignore,append:ignore,focus:ignore,blur:ignore,setPointerCapture:ignore,
   getContext:()=>new Proxy({},{get:()=>ignore}),querySelectorAll:()=>[],closest:()=>null}
 }
 const get=id=>elements.get(id)??elements.set(id,element(id)).get(id)
 const game=get('game'),theme={},keyboard=element('window')
 game.classList.add('home')
 get('modes').hidden=get('tracks').hidden=true
 get('home').querySelectorAll=()=>cards.map(car=>({dataset:{car}}))
 const garage=names.map(name=>({name,ultimate:'warp'}))
 const view={draw:r=>{if(r!==races.at(-1))races.push(r);return []},preview:(canvas,name)=>previews.push(name),resize(){},portrait:(canvas,model)=>painted.push(model)}
 const document={hidden:false,fonts:{ready:{then:f=>f()}},getElementById:get,createElement:element,
  querySelector:()=>theme,addEventListener(){}}
 const modules={}
 Function('modules',physics)(modules)
 modules.renderer={garage,makeRenderer:()=>view}
 const silent=()=>new Promise(()=>{})
 modules.music={create:silent,createBloomAudio:silent,createCoupeAudio:silent}
 keyboard.AudioContext=class{state='running'}
 Function('modules','document','window','performance','matchMedia','requestAnimationFrame','Path2D','innerWidth','innerHeight',script)(
  modules,document,keyboard,{now:()=>now},()=>({matches:false}),f=>frame=f,class{lineTo(){}closePath(){}},1280,720)
 return {get,game,theme,painted,previews,races,
  key:code=>{keyboard.on.keydown({code,target:game,preventDefault(){}});keyboard.on.keyup({code})},
  press:()=>{game.on.pointerdown({target:game,button:0,pointerId:1,clientX:9,clientY:9,preventDefault(){}});game.on.pointerup({pointerId:1})},
  run:seconds=>{for(let i=0;i<seconds*60;i++){now+=1000/60;frame()}}}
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
 assert.deepEqual(previews,['city','kumo'])
 for(const code of ['KeyR','Space','KeyE','KeyP'])key(code)
 run(10);press()
 assert.equal(races.length,0)
 key('Escape')
 assert.ok(get('tracks').hidden&&!get('modes').hidden)
 get('classic').on.click()
 get('back').on.click()
 assert.ok(get('tracks').hidden&&!get('modes').hidden)
 assert.equal(races.length,0)
 assert.deepEqual(previews,['city','kumo'])
})

test('choosing City Grand Prix leaves Home and draws a car',()=>{
 const {get,game,theme,key,run}=load(),still=get('reel').style.transform
 run(5)
 get('classic').on.click()
 run(5)
 get('city').on.click()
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
