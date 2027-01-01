// Run with node tests/browser.cjs [folder for pictures]. This needs Playwright and its
// Chromium, so node --test leaves it alone. It checks in a real browser what a stub page
// cannot show: layout, colours, real touches, the focus ring and the way back to Home.
const assert=require('node:assert/strict')
const {mkdirSync,readFileSync}=require('node:fs')
const {join,resolve}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

const page=pathToFileURL(join(__dirname,'../index.html')).href,script=join(__dirname,'../js/game.js'),folder=process.argv[2]
const screens={
 desktop:{width:1280,height:720},'large desktop':{width:1920,height:1080},
 portrait:{width:390,height:844,touch:true},'small portrait':{width:320,height:568,touch:true},
 landscape:{width:844,height:390,touch:true},'short landscape':{width:568,height:320,touch:true},
 tablet:{width:820,height:1180,touch:true}
}
const levels=['Easy','Medium','Hard','Brutal']
if(folder)mkdirSync(folder,{recursive:true})

async function open(browser,{width,height,touch=false},options={}){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:2,hasTouch:touch,isMobile:touch,...options})
 const p=await context.newPage(),wrong=[]
 p.on('pageerror',e=>wrong.push(e.message));p.on('console',m=>{if(m.type()==='error')wrong.push(m.text())})
 await p.goto(page)
 await p.waitForFunction(()=>!document.getElementById('modes').hidden)
 await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(450)
 return {p,wrong,close:()=>{assert.deepEqual(wrong,[]);return context.close()}}
}
// From now on page P gets a copy of the game's script that lets a check in: window.peek returns
// SHOWN. Nothing else about it differs.
const expose=(p,shown)=>p.route(pathToFileURL(script).href,route=>{
 const text=readFileSync(script,'utf8'),open=text.replace('requestAnimationFrame(frame)\n\nreturn {}',`requestAnimationFrame(frame)\nwindow.peek=()=>(${shown})\nreturn {}`)
 assert.notEqual(open,text)
 return route.fulfill({contentType:'text/javascript',body:open})
})
// A race on TRACK that a check can arrange and draw as it likes. A PLAIN browser has no WebGL.
async function staged(browser,track,{width,height,touch=false}={width:640,height:400},plain=false){
 const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),p=await context.newPage(),wrong=[]
 p.on('pageerror',e=>wrong.push(e.message))
 if(plain)await p.addInitScript(()=>{const {getContext}=HTMLCanvasElement.prototype;HTMLCanvasElement.prototype.getContext=function(type,...more){return /webgl/.test(type)?null:getContext.call(this,type,...more)}})
 await expose(p,'{race,view,garage,seat,road:modules.race.road}')
 await p.goto(page);await p.waitForFunction(()=>window.peek&&!document.getElementById('modes').hidden)
 await p.click('#classic');await p.waitForTimeout(350);await p.click('#'+track);await p.waitForTimeout(200)
 return {p,close:()=>{assert.deepEqual(wrong,[]);return context.close()}}
}
// Where everything is, and what the player reads.
const look=p=>p.evaluate(()=>{
 const box=e=>{const {left,top,right,bottom}=e.getBoundingClientRect();return {left,top,right,bottom,x:(left+right)/2,y:(top+bottom)/2}}
 const id=name=>document.getElementById(name),style=getComputedStyle
 return {online:box(id('online')),classic:box(id('classic')),tracks:!id('tracks').hidden,city:box(id('city')),kumo:box(id('kumo')),level:box(id('level')),dial:box(id('dial')),rail:box(id('rail')),tools:box(id('tools')),
  stops:[...document.querySelectorAll('.stop')].map(e=>({...box(e),colour:style(e).backgroundColor,chosen:e.classList.contains('chosen')})),
  names:[...document.querySelectorAll('#names span')].map(e=>({...box(e),text:e.textContent})),
  name:id('levelName').textContent,value:id('range').value,spoken:id('range').getAttribute('aria-valuetext'),
  focused:document.activeElement.id,ring:style(id('level')).outlineStyle,home:id('game').classList.contains('home'),
  scrolls:document.documentElement.scrollHeight>innerHeight||document.documentElement.scrollWidth>innerWidth,
  theme:document.querySelector('meta[name=theme-color]').content,drawn:id('drawn').textContent,clock:id('clock').textContent}
})
const near=(a,b,by=1)=>assert.ok(Math.abs(a-b)<=by,`${a} and ${b}`)
const apart=(a,b,by=0)=>a.right+by<=b.left||b.right+by<=a.left||a.bottom+by<=b.top||b.bottom+by<=a.top
const picture=async(p,name)=>{if(folder)await p.screenshot({path:join(resolve(folder),name.replace(/ /g,'-')+'.png')})}
// Through Classic Race and the track picker to the race, with a click or a finger.
async function start(p,press,track='city'){
 let v=await look(p)
 await press(v.classic.x,v.classic.y);await p.waitForTimeout(350)
 v=await look(p);assert.ok(v.home&&v.tracks)
 await press(v[track].x,v[track].y);await p.waitForTimeout(200)
 assert.ok(!(await look(p)).home)
}
const chose=(v,i)=>{
 assert.equal(v.name,levels[i]);assert.equal(v.spoken,levels[i]);assert.equal(v.value,String(i))
 assert.deepEqual(v.stops.map(s=>s.chosen),levels.map((_,k)=>k===i))
}

const checks={
 async 'layout, colours and names on every screen'(browser){
  for(const [name,screen] of Object.entries(screens)){
   const {p,close}=await open(browser,screen),v=await look(p)
   chose(v,0)
   // The cards keep their size and their tops. The selector follows the right one.
   near(v.online.top,v.classic.top);near(v.online.bottom,v.classic.bottom);near(v.online.right-v.online.left,v.classic.right-v.classic.left)
   near(v.level.left,v.classic.left);near(v.level.right,v.classic.right);assert.ok(v.level.top>v.classic.bottom)
   near(v.rail.x,v.classic.x)
   v.stops.forEach((s,i)=>{near(s.x,v.rail.left+(v.rail.right-v.rail.left)*i/3,.6);near(s.y,v.rail.y,.6);near(v.names[i].x,s.x,.6)})
   assert.equal(v.stops[3].colour,'rgb(0, 0, 0)')
   // Everything is on the screen, clear of the sound buttons and of each other.
   for(const b of [v.online,v.classic,v.level,...v.names])assert.ok(b.left>=0&&b.top>=0&&b.right<=screen.width&&b.bottom<=screen.height,name)
   for(const b of [v.classic,v.level])assert.ok(apart(b,v.tools,4),name)
   v.names.forEach((n,i)=>i&&assert.ok(n.left-v.names[i-1].right>=3,`${name}: ${n.text}`))
   assert.ok(!v.scrolls&&v.dial.bottom-v.dial.top>=44,name)
   await picture(p,`home ${name}`)
   await close()
  }
 },
 async 'mouse, dragging and the way it lights up'(browser){
  const {p,close}=await open(browser,screens.desktop);let v=await look(p)
  for(const i of [3,1,2,0]){await p.mouse.click(v.stops[i].x,v.stops[i].y);chose(await look(p),i)}
  // Anywhere on the rail, and on a name.
  await p.mouse.click(v.stops[1].x+40,v.rail.y);chose(await look(p),1)
  await p.mouse.click(v.names[3].x,v.names[3].y);chose(await look(p),3)
  v=await look(p);assert.ok(v.focused==='range'&&v.ring==='none','a click shows no focus ring')
  await p.mouse.move(v.stops[3].x,v.rail.y);await p.mouse.down()
  for(const [x,y,i] of [[v.stops[2].x+9,300,2],[v.stops[1].x-9,700,1],[5,10,0],[1275,5,3],[v.stops[2].x,v.rail.y,2]]){await p.mouse.move(x,y,{steps:4});chose(await look(p),i)}
  await p.mouse.up();await p.mouse.move(v.stops[0].x,v.rail.y);v=await look(p);chose(v,2)
  assert.ok(v.home&&v.drawn===''&&v.clock==='00:00.00')
  await picture(p,'home hard')
  await close()
 },
 async 'the keyboard'(browser){
  const {p,close}=await open(browser,screens.desktop);let v=await look(p)
  while(v.focused!=='range'){await p.keyboard.press('Tab');v=await look(p)}
  assert.equal(v.ring,'solid')
  await picture(p,'home focus')
  for(const [k,i] of [['ArrowRight',1],['ArrowRight',2],['ArrowUp',3],['ArrowRight',3],['ArrowLeft',2],['ArrowDown',1],['Home',0],['ArrowLeft',0],['End',3]]){await p.keyboard.press(k);chose(await look(p),i)}
  for(const k of ['Enter','Space','Escape','KeyR','KeyP'])await p.keyboard.press(k)
  await p.waitForTimeout(300);v=await look(p)
  assert.ok(v.home&&v.drawn==='');chose(v,3)
  const tree=await p.getByRole('slider',{name:'CPU Intelligence'}).getAttribute('aria-valuetext')
  assert.equal(tree,'Brutal')
  await p.keyboard.press('Shift+Tab');await p.keyboard.press('Enter')
  await p.waitForTimeout(300);v=await look(p);assert.ok(v.home&&v.tracks&&v.focused==='city')
  await p.keyboard.press('Enter')
  await p.waitForTimeout(200);assert.ok(!(await look(p)).home)
  assert.equal(await p.getByRole('slider').count(),0)
  await close()
 },
 async 'fingers'(browser){
  for(const name of ['portrait','short landscape']){
   const {p,close}=await open(browser,screens[name]);let v=await look(p)
   for(const i of [2,3,0,1]){await p.touchscreen.tap(v.stops[i].x,v.stops[i].y+12);chose(await look(p),i)}
   const cdp=await p.context().newCDPSession(p),touch=(type,...at)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:at.map(([x,y],id)=>({x,y,id}))})
   await touch('touchStart',[v.stops[1].x,v.rail.y])
   for(const [x,y,i] of [[v.stops[2].x,v.rail.y+60,2],[screens[name].width-2,20,3],[2,screens[name].height-2,0],[v.stops[3].x-6,v.rail.y,3]]){await touch('touchMove',[x,y]);await p.waitForTimeout(40);chose(await look(p),i)}
   await touch('touchEnd');await p.waitForTimeout(120);chose(await look(p),3)
   await touch('touchStart',[v.stops[0].x,v.rail.y]);await touch('touchCancel');await p.waitForTimeout(120);chose(await look(p),0)
   await p.touchscreen.tap(v.stops[2].x,v.stops[2].y);chose(await look(p),2)
   v=await look(p);assert.ok(v.home&&!v.scrolls)
   await start(p,(x,y)=>p.touchscreen.tap(x,y))
   await close()
  }
 },
 async 'race, result, both ways back from it and race again'(browser){
  const {p,close}=await open(browser,screens.portrait,{serviceWorkers:'block'})
  await expose(p,'race')
  await p.goto(page);await p.waitForFunction(()=>window.peek&&!document.getElementById('modes').hidden)
  await p.waitForTimeout(450)
  const minds=()=>p.evaluate(()=>window.peek().rivals.map(c=>c.mind.units)),tap=(x,y)=>p.touchscreen.tap(x,y),circuit=()=>p.evaluate(()=>window.peek().circuit)
  let v=await look(p)
  await p.touchscreen.tap(v.stops[3].x,v.stops[3].y);await start(p,tap,'kumo')
  await p.waitForFunction(()=>window.peek().time>.5,null,{timeout:60000})
  assert.deepEqual(await minds(),[1331,1331,1331])
  assert.equal(await circuit(),'kumo')
  await picture(p,'race brutal')
  const end=async()=>{
   await p.evaluate(()=>window.peek().cars.forEach((c,i)=>c.s=3*3600-60-15*i))
   await p.waitForFunction(()=>window.peek().done,null,{timeout:60000});await p.waitForTimeout(600)
  }
  await end();await picture(p,'result')
  const change=p.getByRole('button',{name:'Change difficulty'})
  const other=p.getByRole('button',{name:'Change track'})
  for(const [width,height] of [[844,390],[320,568],[390,844]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(100)
   const [b,q]=[await change.boundingBox(),await other.boundingBox()]
   for(const v of [b,q])assert.ok(v.height>=44&&v.x>=0&&v.y>=0&&v.x+v.width<=width&&v.y+v.height<=height,`${width}`)
   assert.ok(b.x+b.width<q.x&&Math.abs(b.y-q.y)<1)
  }
  await change.tap();await p.waitForTimeout(200)
  v=await look(p);chose(v,3)
  assert.ok(v.home&&!v.tracks&&v.theme==='#5a37b6'&&v.focused==='range')
  await picture(p,'home again')
  await p.touchscreen.tap(v.stops[0].x,v.stops[0].y);await start(p,tap)
  await p.waitForFunction(()=>window.peek().time>.5,null,{timeout:60000})
  assert.deepEqual(await minds(),[1000,1000,1000])
  // A tap anywhere else on the result still starts the next race on the same level.
  await end();await p.touchscreen.tap(195,700);await p.waitForTimeout(200)
  v=await look(p);assert.ok(!v.home&&!await p.evaluate(()=>window.peek().done));assert.deepEqual(await minds(),[1000,1000,1000])
  // The other button keeps the level too.
  await p.waitForFunction(()=>window.peek().time>.5,null,{timeout:60000});await end();await other.tap();await p.waitForTimeout(350)
  v=await look(p);assert.ok(v.home&&v.tracks);await tap(v.kumo.x,v.kumo.y);await p.waitForTimeout(200)
  assert.ok(!(await look(p)).home&&await circuit()==='kumo');assert.deepEqual(await minds(),[1000,1000,1000])
  await close()
 },
 async 'the circle for the item sits next to the ultimate, and a tap on it never steers'(browser){
  await Promise.all(Object.entries(screens).map(async([name,size])=>{
   const {p,close}=await staged(browser,name==='desktop'?'kumo':'city',size)
   // The player holds ITEM, with one racer ahead or with everybody behind.
   const setUp=async(item,ahead)=>{await p.evaluate(([item,ahead])=>{
    const {race:r,road}=window.peek(),place=(c,s,x)=>{const {angle}=road(s);Object.assign(c,{s,x,v:50,lock:0,heading:angle,course:angle,view:angle,item:null,respawnAt:0})}
    r.time=Math.max(r.time,1);r.chaser=null
    place(r.player,60,0);r.rivals.forEach((c,i)=>place(c,i||!ahead?-300-40*i:140,3))
    Object.assign(r.player,{item,itemAt:r.time})
    window.pushed=[];r.light=null;r.signs=[];r.cones=[];r.carts=[];for(const c of r.cars)c.spin=0
   },[item,ahead]);await drawn()}
   // Wait until the page has drawn what is there now, however busy the machine is.
   const drawn=()=>p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))))
   const state=()=>p.evaluate(()=>{
    const {race:r}=window.peek(),e=document.getElementById('item'),box=id=>{const {left,top,right,bottom}=document.getElementById(id).getBoundingClientRect();return {left,top,right,bottom,x:(left+right)/2,y:(top+bottom)/2}}
    return {item:box('item'),others:['ultimate','brakeLeft','brakeRight','boost','speed','map'].filter(id=>document.getElementById(id)).map(id=>({id,...box(id)})),off:e.disabled,hidden:e.hidden,shown:[...e.children].filter(c=>getComputedStyle(c).display!=='none').map(c=>c.id).join(),
     label:e.getAttribute('aria-label'),prize:document.getElementById('prize').textContent,lock:r.player.lock,age:r.time-r.player.itemAt,has:r.player.item,out:!!r.chaser,mine:r.chaser?.by===r.player,signs:r.signs.map(b=>b.by===r.player),cones:r.cones.map(b=>b.by===r.player),carts:window.pushed||[]}
   })
   const what=v=>`${name} ${JSON.stringify(v)}`
   // A shopping cart can be gone again before a busy machine looks, so the page remembers it.
   await p.evaluate(()=>{const watch=()=>{const {race:r}=window.peek();if(r.carts.length)window.pushed=r.carts.map(b=>b.by===r.player);requestAnimationFrame(watch)};watch()})
   // Once the ultimates are drawn, the circle is there.
   assert.ok((await state()).hidden,name)
   await p.waitForFunction(()=>!document.getElementById('ultimate').hidden,null,{timeout:60000})
   const hand=size.touch&&await p.context().newCDPSession(p),{x,y}=(await state()).item
   const down=()=>hand?hand.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}):p.mouse.move(x,y).then(()=>p.mouse.down())
   const up=()=>hand?hand.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):p.mouse.up()
   // Press for a while, as a finger does that wants to steer.
   const press=async()=>{await down();await p.waitForTimeout(200);await drawn();const v=await state();await up();assert.equal(v.lock,0,name);return v}
   await setUp(null,true)
   let v=await press()
   assert.ok(!v.hidden&&v.off&&!v.shown&&!v.out&&/^Item\. Empty/.test(v.label),what(v))
   const u=v.others[0]
   assert.ok(v.item.left>=0&&v.item.right<=u.left&&u.left-v.item.right<30&&v.item.right-v.item.left>=44,what(v))
   for(const q of v.others)assert.ok(apart(v.item,q),`${name} ${q.id}`)
   await picture(p,`item empty ${name}`)
   // Where it is matters on every screen, and three are enough for what it does.
   if(!['desktop','portrait','landscape'].includes(name))return close()
   await setUp('chaser',false)
   v=await press();assert.ok(v.off&&v.shown==='badge'&&v.has&&!v.out&&/first place/.test(v.label),what(v))
   await picture(p,`item held ${name}`)
   await setUp('chaser',true)
   v=await state();assert.ok(!v.off&&v.shown==='badge'&&v.prize===(v.age<1.5?'Racer Chaser':''),what(v))
   await picture(p,`item ready ${name}`)
   v=await press();assert.ok(!v.has&&v.mine&&v.off,what(v))
   // A stop sign has a picture of its own, and first place can use it as well.
   for(const ahead of [true,false]){
    await setUp('sign',ahead)
    v=await state();assert.ok(!v.off&&v.shown==='placard'&&v.prize===(v.age<1.5?'Stop sign':'')&&/^Stop sign/.test(v.label),what(v))
    if(ahead)await picture(p,`item sign ${name}`)
    v=await press();assert.ok(!v.has&&!v.out&&v.off&&v.signs.join()==='true',what(v))
   }
   // So has a traffic cone.
   for(const ahead of [true,false]){
    await setUp('cone',ahead)
    v=await state();assert.ok(!v.off&&v.shown==='pylon'&&v.prize===(v.age<1.5?'Traffic Cone':'')&&/^Traffic Cone\. .*15 seconds/.test(v.label),what(v))
    if(ahead)await picture(p,`item cone ${name}`)
    v=await press();assert.ok(!v.has&&!v.out&&!v.signs.length&&v.off&&v.cones.join()==='true',what(v))
   }
   // And a shopping cart, which can wait, but not be used in a spin.
   for(const ahead of [true,false]){
    await setUp('cart',ahead)
    v=await state();assert.ok(!v.off&&v.shown==='trolley'&&v.prize===(v.age<1.5?'Shopping Cart':'')&&/^Shopping Cart\. .*straight ahead/.test(v.label),what(v))
    if(ahead)await picture(p,`item cart ${name}`)
    // It goes on spinning for as many frames as the page needs to show it.
    const held=await p.evaluate(()=>new Promise(done=>{
     let n=0;const e=id=>document.getElementById(id)
     const turn=()=>{if(n++<4){Object.assign(window.peek().race.player,{spin:1.2,ultimateAt:0});return requestAnimationFrame(turn)}done({item:e('item').disabled,label:e('item').getAttribute('aria-label'),ultimate:e('ultimate').disabled})}
     turn()
    }))
    assert.ok(held.item&&held.ultimate&&/stopped spinning/.test(held.label),JSON.stringify(held))
    await setUp('cart',ahead)
    v=await press();assert.ok(!v.has&&!v.out&&!v.signs.length&&!v.cones.length&&v.off&&v.carts.join()==='true',what(v))
   }
   // The keyboard does the same: Q from anywhere, and Enter or Space on the circle.
   for(const key of ['q','Enter','Space']){
    await setUp('chaser',true)
    if(key!=='q')await p.focus('#item')
    await p.keyboard.press(key);await drawn()
    v=await state();assert.ok(!v.has&&v.mine,key+' '+what(v))
   }
   await p.evaluate(()=>document.activeElement.blur())
   // It goes away with the ultimate.
   await p.keyboard.press('p');await drawn();assert.ok((await state()).hidden,name)
   await close()
  }))
 },
 async 'a stop sign fades in, in the middle of a circle as red as itself, on both tracks'(browser){
  await Promise.all(['city','kumo'].flatMap(track=>[false,true].map(async plain=>{
   const {p,close}=await staged(browser,track,{width:640,height:400},plain)
   for(const s of [300,900,1700])for(const x of [-2,2]){
    const f=await p.evaluate(([s,x])=>{
     const {race:r,view,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
     const place=(c,s)=>{const {angle}=road(s);Object.assign(c,{s,x:0,v:60,heading:angle,course:angle,view:angle,flame:0,ultimateEnd:0})}
     seat(r.player,3);place(r.player,s);r.rivals.forEach((c,k)=>place(c,s-600-40*k));r.time=50;r.bubbles=[]
     const shot=()=>{
      view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     // How many pixels a sign of this AGE changes, how much in all, and how red they are.
     r.signs=[];const off=shot(),look=(born,end,ds=14)=>{
      r.signs=[{by:r.rivals[0],s:s+ds,x,heading:road(s+ds).angle,hitbox:r.placard,born:50+born,end:50+end,struckAt:-9,way:1}]
      const on=shot();let n=0,much=0,red=0
      for(let k=0;k<on.length;k+=4){
       const d=Math.abs(on[k]-off[k])+Math.abs(on[k+1]-off[k+1])+Math.abs(on[k+2]-off[k+2])
       if(d<12)continue
       n++;much+=d
       if(on[k]>130&&on[k]>1.8*on[k+1]&&on[k]>1.8*on[k+2]&&Math.abs(on[k+1]-on[k+2])<45)red++
      }
      return {n,much,red}
     }
     return {new:look(0,15),half:look(-.2,14.8),all:look(-5,10),going:look(-15.4,-.4),gone:look(-16,-1),far:look(-5,10,60),away:look(-5,10,400)}
    },[s,x])
    const what=`${track} ${plain} ${s} ${x} ${JSON.stringify(f)}`
    assert.ok(f.new.n===0&&f.gone.n===0&&f.away.n===0,what)
    assert.ok(f.all.n>3000&&f.all.red>.7*f.all.n,what)
    assert.ok(f.half.much>.2*f.all.much&&f.half.much<.8*f.all.much&&f.going.much>.2*f.all.much&&f.going.much<.8*f.all.much,what)
    assert.ok(f.far.n<.5*f.all.n,what)
    if(s===300&&x>0)await picture(p,`stop sign ${track}${plain?' plain':''}`)
   }
   await close()
  })))
 },
 async 'a shopping cart fades in and away on the road and on the map, and glows white from behind, on both tracks'(browser){
  await Promise.all(['city','kumo'].flatMap(track=>[false,true].map(async plain=>{
   const {p,close}=await staged(browser,track,{width:640,height:400},plain)
   for(const s of [300,900,1700])for(const x of [-4,4]){
    const f=await p.evaluate(([s,x])=>{
     const {race:r,view,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
     const place=(c,s)=>{const {angle}=road(s);Object.assign(c,{s,x:0,v:60,heading:angle,course:angle,view:angle,flame:0,ultimateEnd:0,respawnAt:0})}
     seat(r.player,3);place(r.player,s);r.rivals.forEach((c,k)=>place(c,s-600-40*k));r.time=50;r.bubbles=[];r.signs=[];r.cones=[]
     const shot=()=>{
      view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     // How many pixels a cart of this AGE changes, and how much in all. OVER seconds ago it hit something.
     r.carts=[];const off=shot(),look=(age,over,ds=14,across=x)=>{
      const {angle}=road(s+ds);r.carts=[{by:r.rivals[0],s:s+ds,x:across,heading:angle,course:angle,hitbox:r.trolley,v:90,travel:3,born:50-age,goneAt:over?50-over:0,way:1}]
      const on=shot();let n=0,much=0,low=0,grey=0
      for(let k=0;k<on.length;k+=4){
       const d=Math.abs(on[k]-off[k])+Math.abs(on[k+1]-off[k+1])+Math.abs(on[k+2]-off[k+2])
       if(d<12)continue
       n++;much+=d;if(k>.8*on.length)low++
       if(Math.max(on[k],on[k+1],on[k+2])-Math.min(on[k],on[k+1],on[k+2])<60)grey++
      }
      return {n,much,low,grey}
     }
     return {new:look(0,0),half:look(.175,0),all:look(2,0),going:look(2,.35),gone:look(2,.699),far:look(2,0,40),away:look(2,0,400),behind:look(2,0,-25,0),other:look(2,0,-25,7),shown:look(2,0)}
    },[s,x])
    const what=`${track} ${plain} ${s} ${x} ${JSON.stringify(f)}`
    assert.ok(f.new.n===0&&f.gone.much<.02*f.all.much&&f.away.n===0,what)
    // Steel wire, which shows the road through it.
    assert.ok(f.all.n>500&&f.all.grey>.6*f.all.n,what)
    assert.ok(f.half.much>.2*f.all.much&&f.half.much<.8*f.all.much&&f.going.much>.15*f.all.much&&f.going.much<.95*f.all.much,what)
    assert.ok(f.far.n>0&&f.far.n<.5*f.all.n,what)
    // One that comes up from behind is out of sight, but its glow is not, unless it passes well clear.
    assert.ok(f.behind.low>3000&&f.behind.n<2*f.behind.low&&f.other.n===0,what)
    if(s===300&&x>0)await picture(p,`shopping cart ${track}${plain?' plain':''}`)
   }
   // A white square with a dark edge on the map.
   const marks=await p.evaluate(()=>new Promise(done=>{
    const {race:r,road}=window.peek(),map=document.getElementById('map'),g=map.getContext('2d')
    r.cars.forEach((c,i)=>Object.assign(c,{s:-400-40*i,v:0,mind:null,input:{}}));r.cones=[];r.signs=[]
    const count=carts=>new Promise(next=>{r.carts=carts;requestAnimationFrame(()=>requestAnimationFrame(()=>{const {data}=g.getImageData(0,0,map.width,map.height);let n=0;for(let k=0;k<data.length;k+=4)if(data[k]===22&&data[k+1]===21&&data[k+2]===51&&data[k+3]===255)n++;next(n)}))})
    const cart=()=>({by:r.player,s:1900,x:0,heading:road(1900).angle,course:road(1900).angle,hitbox:r.trolley,v:0,travel:0,born:r.time-1,goneAt:0,way:1})
    count([]).then(none=>count([cart()]).then(one=>done({none,one})))
   }))
   assert.ok(marks.one>marks.none+20,`${track} ${plain} ${JSON.stringify(marks)}`)
   await close()
  })))
 },
 async 'a traffic cone fades in and away on the road and on the map, and the arrows point the way off it, on both tracks'(browser){
  await Promise.all(['city','kumo'].flatMap(track=>[false,true].map(async plain=>{
   const {p,close}=await staged(browser,track,{width:640,height:400},plain)
   // Next to the car, which would hide it otherwise.
   for(const s of [300,900,1700])for(const x of [-4,4]){
    const f=await p.evaluate(([s,x])=>{
     const {race:r,view,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
     const place=(c,s)=>{const {angle}=road(s);Object.assign(c,{s,x:0,v:60,heading:angle,course:angle,view:angle,flame:0,ultimateEnd:0,respawnAt:0})}
     seat(r.player,3);place(r.player,s);r.rivals.forEach((c,k)=>place(c,s-600-40*k));r.time=50;r.bubbles=[];r.signs=[]
     const shot=()=>{
      view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     // How many pixels a cone of this AGE changes, how much in all, and how many of them are yellow.
     r.cones=[];const off=shot(),look=(born,end,ds=14)=>{
      r.cones=[{by:r.rivals[0],s:s+ds,x,heading:road(s+ds).angle,hitbox:r.pylon,born:50+born,end:50+end,firm:true}]
      const on=shot();let n=0,much=0,yellow=0
      for(let k=0;k<on.length;k+=4){
       const d=Math.abs(on[k]-off[k])+Math.abs(on[k+1]-off[k+1])+Math.abs(on[k+2]-off[k+2])
       if(d<12)continue
       n++;much+=d
       if(on[k]>140&&on[k+1]>.5*on[k]&&on[k+1]<on[k]&&on[k+2]<.45*on[k])yellow++
      }
      return {n,much,yellow}
     }
     return {new:look(0,15),half:look(-.2,14.8),all:look(-5,10),going:look(-15.4,-.4),gone:look(-16,-1),far:look(-5,10,40),away:look(-5,10,400)}
    },[s,x])
    const what=`${track} ${plain} ${s} ${x} ${JSON.stringify(f)}`
    assert.ok(f.new.n===0&&f.gone.n===0&&f.away.n===0,what)
    // Most of it is yellow. The rest is its dark outline and its shadow.
    assert.ok(f.all.n>200&&f.all.yellow>.5*f.all.n,what)
    assert.ok(f.half.much>.2*f.all.much&&f.half.much<.8*f.all.much&&f.going.much>.2*f.all.much&&f.going.much<.8*f.all.much,what)
    assert.ok(f.far.n>0&&f.far.n<.5*f.all.n,what)
    if(s===300&&x>0)await picture(p,`traffic cone ${track}${plain?' plain':''}`)
   }
   // The player stands in front of one. Only the arrow for the shorter way round lights up.
   for(const side of [-1,1]){
    await p.evaluate(side=>{
     const {race:r,road}=window.peek(),c=r.player,{angle}=road(95)
     r.time=Math.max(r.time,1);r.rivals.forEach((c,i)=>Object.assign(c,{s:-400-40*i,x:0,v:0,mind:null,input:{}}))
     Object.assign(c,{s:96.6,x:.5*side,v:0,lock:0,propped:0,heading:angle,course:angle,view:angle,mind:null,respawnAt:0})
     // The dot of the player covers this one on the map, but not the one on the other side.
     r.cones=[100,1900].map(s=>({by:c,s,x:0,heading:road(s).angle,hitbox:r.pylon,born:r.time-1,end:r.time+14,firm:true}))
    },side)
    await p.waitForFunction(()=>window.peek().race.player.propped,null,{timeout:60000})
    const mark=()=>p.evaluate(()=>{const c=document.getElementById('map'),g=c.getContext('2d'),{data}=g.getImageData(0,0,c.width,c.height);let n=0;for(let i=0;i<data.length;i+=4)if(data[i]===255&&data[i+1]===196&&data[i+2]===0)n++;return n})
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done)))))
    const v=await p.evaluate(()=>({way:window.peek().race.player.propped,left:hintLeft.classList.contains('recover'),right:hintRight.classList.contains('recover')}))
    assert.ok(v.way===side&&v[side<0?'left':'right']&&!v[side<0?'right':'left']&&await mark()>20,`${track} ${plain} ${side} ${JSON.stringify(v)} ${await mark()}`)
   }
   await close()
  })))
 },
 async 'a Red Light hangs a traffic light in front of everybody but its user, and flowers cover it, on both tracks'(browser){
  await Promise.all(['city','kumo'].flatMap(track=>[false,true].map(async plain=>{
   const {p,close}=await staged(browser,track,{width:640,height:400},plain)
   for(const s of [300,1700]){
    const f=await p.evaluate(s=>{
     const {race:r,view,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),p=r.player
     const place=(c,s,x=0)=>{const {angle}=road(s);Object.assign(c,{s,x,v:0,heading:angle,course:angle,view:angle,flame:0,ultimateEnd:0,petals:0,pallor:0,light:null,respawnAt:0})}
     seat(p,6);place(p,s);r.rivals.forEach((c,k)=>place(c,k?s-600-40*k:s+12,k?0:-3));r.time=50;r.bubbles=[];r.signs=[]
     const shot=()=>{
      view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     // How many pixels the lights change that are SINCE seconds old, how much in all, and how
     // many of them are red, yellow or green. WHO has one in front of the car.
     const look=(since,tone,who,petals=0)=>{
      p.petals=petals;r.light=null;r.cars.forEach(c=>c.light=null);const off=shot()
      r.light={by:r.rivals[2],born:50-since};for(const c of who)c.light=tone
      const on=shot(),out={n:0,much:0,red:0,yellow:0,green:0}
      for(let k=0;k<on.length;k+=4){
       const [a,b,c]=[on[k],on[k+1],on[k+2]],d=Math.abs(a-off[k])+Math.abs(b-off[k+1])+Math.abs(c-off[k+2])
       if(d<12)continue
       out.n++;out.much+=d
       if(a>200&&b<150&&c<150)out.red++
       if(a>200&&b>170&&c<120)out.yellow++
       if(b>180&&a<160&&c<140)out.green++
      }
      return out
     }
     const [q]=r.rivals
     return {new:look(0,'green',[p]),half:look(.25,'green',[p]),green:look(2,'green',[p]),yellow:look(5,'yellow',[p]),red:look(8,'red',[p]),going:look(9.4,'over',[p]),gone:look(9.8,'over',[p]),
      mine:look(8,'red',[]),rival:look(8,'red',[q]),covered:look(8,'red',[p],1)}
    },s)
    const what=`${track} ${plain} ${s} ${JSON.stringify(f)}`
    assert.ok(f.new.n===0&&f.gone.n===0&&f.mine.n===0,what)
    for(const tone of ['red','yellow','green'])assert.ok(f[tone].n>900&&f[tone][tone]>60&&['red','yellow','green'].every(t=>t===tone||f[tone][t]<.3*f[tone][tone]),tone+' '+what)
    assert.ok(f.half.much>.2*f.green.much&&f.half.much<.8*f.green.much&&f.going.much>.1*f.red.much&&f.going.much<.8*f.red.much,what)
    assert.ok(f.rival.n>150&&f.rival.red>8&&f.rival.n<f.red.n,what)
    assert.ok(f.covered.much<.12*f.red.much,what)
    if(s===300){
     await p.evaluate(()=>{const {race:r,view}=window.peek();r.player.petals=0;r.light={by:r.rivals[2],born:42};for(const c of r.cars)if(c!==r.rivals[2])c.light='red';view.draw(r,null)})
     await picture(p,`red light ${track}${plain?' plain':''}`)
    }
   }
   await close()
  })))
 },
 async 'the red trail of the plane fades in and out while it is high, and is gone on the ground, on both tracks'(browser){
  await Promise.all([['city'],['kumo'],['city',true]].map(async([track,plain])=>{
   const {p,close}=await staged(browser,track,undefined,plain)
   for(const s of [60,1230,2500]){
    // How much red the trail adds to the picture, all of it and in the top and bottom halves of
    // where it shows. Without any climb there is no trail, but everything else stays the same.
    const f=await p.evaluate(s=>{
     const {race:r,view,garage,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true}),c=r.player
     seat(c,garage.findIndex(q=>q.name==='red jet plane'));r.time=50;r.bubbles=[]
     for(const q of r.cars){const {angle}=road(s);Object.assign(q,{s:q===c?s:s-900,x:0,v:60,heading:angle,course:angle,view:angle})}
     const shot=state=>{
      Object.assign(c,{ultimateStart:40,ultimateEnd:0,climb:0,lift:0,heave:0},state);view.draw(r,null)
      copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     const trail=(state,none={})=>{
      const on=shot(state),off=shot({...state,climb:0,...none});let red=0,rows=new Set()
      for(let k=0;k<on.length;k+=4){
       const more=(on[k]-on[k+1])-(off[k]-off[k+1])
       if(more>12){red+=more;rows.add(Math.floor(k/4/canvas.width))}
      }
      return {red,tall:rows.size/canvas.height}
     }
     const high=left=>({climb:1,lift:3.3,ultimateEnd:50+left})
     return {bright:trail(high(9)),faint:trail(high(7.5)),again:trail(high(6)),early:trail({climb:.4,lift:1.2,ultimateEnd:64.7}),warning:trail(high(1.5)),warned:trail(high(1.125)),ground:trail({ultimateEnd:0,climb:1}),finished:(()=>{r.done=true;const t=trail(high(9));r.done=false;return t})()}
    },s)
    const what=`${track}${plain?' plain':''} ${s} ${JSON.stringify(f)}`
    assert.ok(f.bright.red>60000&&f.bright.tall>.35,what)
    assert.ok(f.faint.red>.05*f.bright.red&&f.faint.red<.4*f.bright.red,what)
    near(f.again.red,f.bright.red,.03*f.bright.red)
    assert.ok(f.early.red>0&&f.early.red<.85*f.bright.red,what)
    assert.ok(f.warned.red<.4*f.warning.red,what)
    assert.equal(f.ground.red,0);assert.equal(f.finished.red,0)
   }
   await close()
  }))
 },
 async 'boost lights up every car, the rivals as well, on both tracks'(browser){
  await Promise.all(['city','kumo'].map(async track=>{
   const {p,close}=await staged(browser,track)
   // Every car once as the player and once as a rival ahead, first without and then with boost.
   const found=await p.evaluate(()=>{
    const {race:r,view,garage,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
    const shot=()=>{
     view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
     return copy.getImageData(0,0,canvas.width,canvas.height).data
    }
    r.time=5
    return garage.flatMap((car,i)=>['player','rival'].map(who=>{
     const place=(c,s,x,model)=>{seat(c,model);const angle=road(s).angle;Object.assign(c,{s,x,heading:angle,course:angle,view:angle,flame:0,v:60})}
     place(r.player,120,0,who==='player'?i:(i+1)%garage.length);r.rivals.forEach((c,k)=>place(c,k?2000+50*k:130,3,i))
     const c=who==='player'?r.player:r.rivals[0],off=shot();c.flame=1
     const on=shot(),tone=car.glow||(car.jet||['#ff4f1c'])[0],[red,green,blue]=[1,3,5].map(k=>parseInt(tone.slice(k,k+2),16))
     const near=(d,k)=>Math.hypot(d[k]-red,d[k+1]-green,d[k+2]-blue)<70
     let changed=0,matching=0
     for(let k=0;k<on.length;k+=4)if(Math.abs(on[k]-off[k])+Math.abs(on[k+1]-off[k+1])+Math.abs(on[k+2]-off[k+2])>40){changed++;if(near(on,k)&&!near(off,k))matching++}
     c.flame=0
     return {name:car.name,who,changed,matching}
    }))
   })
   assert.equal(found.length,22)
   for(const f of found)assert.ok(f.changed>20&&f.matching>f.changed*.12,`${track} ${JSON.stringify(f)}`)
   await close()
  }))
 },
 async 'two bubbles hang side by side, and only the one that is taken goes away, on both tracks'(browser){
  await Promise.all(['city','kumo'].map(async track=>{
   const {p,close}=await staged(browser,track)
   for(const row of [450,1350,2250,3150]){
    // How much purple and yellow the bubbles add to the picture, each alone and both together.
    const f=await p.evaluate(row=>{
     const {race:r,view,seat,road}=window.peek(),canvas=document.getElementById('world'),copy=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
     const place=(c,s)=>{const {angle}=road(s);Object.assign(c,{s,x:0,v:60,heading:angle,course:angle,view:angle,flame:0})}
     seat(r.player,6);place(r.player,row-12);r.rivals.forEach((c,k)=>place(c,row-600-40*k));r.time=50
     const shot=()=>{
      view.draw(r,null);copy.canvas.width=canvas.width;copy.canvas.height=canvas.height;copy.drawImage(canvas,0,0)
      return copy.getImageData(0,0,canvas.width,canvas.height).data
     }
     const {bubbles}=r,right=bubbles.find(b=>b.s===row&&b.x>0);r.bubbles=[]
     const off=shot(),count=(shown=bubbles)=>{
      r.bubbles=shown
      const on=shot(),found={purple:0,yellow:0}
      for(let k=0;k<on.length;k+=4){
       const [a,b,c]=[on[k],on[k+1],on[k+2]]
       if(Math.abs(a-off[k])+Math.abs(b-off[k+1])+Math.abs(c-off[k+2])<30)continue
       if(c>120&&c>1.6*b&&a>1.2*b)found.purple++
       if(a>200&&b>150&&c<90)found.yellow++
      }
      return found
     }
     const alone=bubbles.filter(b=>b.s===row).map(b=>count([b])),all=count()
     Object.assign(right,{by:r.rivals[0],takenAt:45,backAt:55});const one=count(),gone=count([right])
     // Right after the player has taken it there is still something to see.
     Object.assign(right,{by:r.player,takenAt:49.9,backAt:59.9,ahead:3});const burst=count([right])
     Object.assign(right,{by:r.rivals[0],takenAt:39,backAt:49});const back=count()
     return {alone,all,one,gone,burst,back}
    },row)
    const what=`${track} ${row} ${JSON.stringify(f)}`,sum=(list,tone)=>list.reduce((n,q)=>n+q[tone],0)
    assert.equal(f.alone.length,2)
    for(const tone of ['purple','yellow']){
     for(const q of f.alone)assert.ok(q[tone]>50,what)
     near(f.all[tone],sum(f.alone,tone),.05*f.all[tone]);assert.equal(f.back[tone],f.all[tone])
     near(f.one[tone],f.alone[0][tone],.05*f.all[tone]);assert.equal(f.gone[tone],0)
     assert.ok(f.burst[tone]>20,what)
    }
   }
   await close()
  }))
 }
}
;(async()=>{
 const browser=await chromium.launch();let bad=0
 const run=async([name,check])=>{
  try{await check(browser);console.log('ok   ',name)}catch(error){bad++;console.log('FAIL ',name,'\n',error.stack)}
 }
 // The last eight keep the machine so busy that they would slow the gestures in the others.
 const all=Object.entries(checks),busy=all.splice(-8)
 await Promise.all(all.map(run))
 for(const check of busy)await run(check)
 await browser.close();process.exitCode=bad?1:0
})()
