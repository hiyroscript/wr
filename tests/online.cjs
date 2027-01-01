// Run with node tests/online.cjs [address] [folder for pictures]. It opens a room in real browsers and goes
// from the list to the race and back. Without an address it starts the server itself. ONLY=words runs only
// the checks with those words in their name. This needs
// Playwright and its Chromium, so node --test leaves it alone.
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const {mkdirSync}=require('node:fs')
const {join}=require('node:path')
const {chromium}=require('playwright')

const given=process.argv.slice(2).find(a=>/^http/.test(a)),folder=process.argv.slice(2).find(a=>!/^http/.test(a))
if(folder)mkdirSync(folder,{recursive:true})
const picture=async(p,name)=>{if(folder)await p.screenshot({path:join(folder,name+'.png')})}
async function serve(){
 if(given)return {address:given,stop(){}}
 const port=8799,address='http://127.0.0.1:'+port
 const child=spawn('npx',['wrangler','dev','--ip','127.0.0.1','--port',String(port)],{cwd:join(__dirname,'..'),stdio:'ignore',detached:true})
 const stop=()=>{try{process.kill(-child.pid)}catch{}}
 for(let i=0;i<60;i++){
  await new Promise(r=>setTimeout(r,500))
  if(await fetch(address+'/api/rooms').then(r=>r.ok,()=>false))return {address,stop}
 }
 stop();throw Error('The server does not start. Try npm start.')
}
async function visit(browser,address,options={}){
 const context=await browser.newContext({viewport:{width:960,height:540},...options}),p=await context.newPage(),wrong=[]
 p.on('pageerror',e=>wrong.push(e.message));p.on('console',m=>{if(m.type()==='error')wrong.push(m.text())})
 // So that a check can cut the line and see what goes over it.
 await p.addInitScript(()=>{
  const Real=WebSocket;window.said=[]
  window.WebSocket=class extends Real{
   constructor(...all){super(...all);window.line=this;this.addEventListener('message',e=>{if(/"t":"room"/.test(e.data))window.room=JSON.parse(e.data)})}
   send(m){if(typeof m==='string')window.said.push(m);super.send(m)}
  }
 })
 await p.goto(address);await p.waitForFunction(()=>!document.getElementById('modes').hidden)
 await p.click('#online');await p.waitForSelector('#rooms:not([hidden])')
 return Object.assign(p,{wrong})
}
const inside=p=>p.waitForSelector('#lobby:not([hidden])')
const text=(p,id)=>p.textContent('#'+id)
const until=(p,id,wanted)=>p.waitForFunction(([id,wanted])=>new RegExp(wanted).test(document.getElementById(id).textContent),[id,wanted.source])

const checks={
 async 'the list of rooms only changes when somebody asks, and the server does not forget it'(browser,address){
  const [p,host]=await Promise.all([visit(browser,address),visit(browser,address)]),title='List '+Math.random().toString(36).slice(2,8)
  let asked=0;p.on('request',r=>{if(r.url().endsWith('/api/rooms'))asked++})
  const row=p.locator('#board button',{hasText:title}),rested=()=>p.waitForSelector('#refresh:not([aria-disabled])')
  await host.click('#found');await host.fill('#title',title);await host.click('#foundOk');await inside(host)
  // Long enough for the machine that keeps the list to fall asleep.
  await p.waitForTimeout(13e3);assert.equal(asked,0);assert.equal(await row.count(),0)
  // Nobody can hammer on it.
  await rested();await p.evaluate(()=>{for(let i=0;i<9;i++)document.getElementById('refresh').click()})
  await row.waitFor();assert.equal(asked,1);assert.match(await row.textContent(),/1\/4Join$/)
  await host.click('#lobby .back');await rested();await p.click('#refresh');await row.waitFor({state:'detached'});assert.equal(asked,2)
  await p.keyboard.press('Escape');assert.ok(await p.isVisible('#modes'))
  return [p,host]
 },
 async 'the page says so when the server has used up its day, and when it is the connection'(browser,address){
  const p=await visit(browser,address),rested=()=>p.waitForSelector('#refresh:not([aria-disabled])'),closed='Servers are under maintenance.'
  const look=async(answer,wanted)=>{
   await p.unrouteAll();await p.route('**/api/rooms',answer);await rested();await p.click('#refresh')
   await p.waitForFunction(text=>document.getElementById('boardNote').textContent===text,wanted)
  }
  const nobody='The server cannot be reached. Check your connection and try again.'
  await look(r=>r.fulfill({status:503,contentType:'application/json',body:'{"why":"maintenance"}'}),closed)
  await look(r=>r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'}),'Nobody has a public room open right now. Create one, and everybody can see it here.')
  await look(r=>r.fulfill({status:429,contentType:'text/html',body:'<h1>Error 1027</h1>'}),closed)
  await picture(p,'maintenance')
  await p.click('#found');await p.click('#foundOk');await until(p,'foundingNote',/^Servers are under maintenance\.$/);await p.keyboard.press('Escape')
  // What a page from another address sees of that: nothing but that it has failed.
  await look(r=>r.abort(),closed)
  await p.unrouteAll();await p.route('**/*',r=>r.abort());await rested();await p.click('#refresh');await until(p,'boardNote',new RegExp(nobody))
  // In a room, it tries for a moment to get back.
  let spent=false;await p.unrouteAll()
  await p.routeWebSocket(/api\/rooms/,line=>{if(spent)line.onMessage(()=>{line.send('{"t":"bye","why":"maintenance"}');line.close()});else line.connectToServer()})
  await p.reload();await p.click('#online');await p.click('#found');await p.click('#foundOk');await inside(p)
  spent=true;await p.evaluate(()=>line.close());await until(p,'lobbyNote',/Trying to get back/)
  await p.waitForSelector('#rooms:not([hidden])',{timeout:20000});await until(p,'roomsNote',/^Servers are under maintenance\.$/)
  p.wrong.length=0
  return [p]
 },
 async 'a room where nobody does anything warns before it closes'(browser,address){
  const p=await visit(browser,address);await p.click('#found');await p.click('#foundOk');await inside(p)
  const warn=closing=>p.evaluate(closing=>line.onmessage({data:JSON.stringify({...room,closing})}),closing)
  await p.waitForFunction(()=>window.room);assert.ok(await p.isHidden('#idle'))
  await warn(45e3);assert.ok(await p.isVisible('#idle'));assert.match(await text(p,'idleLeft'),/^0:4[45]$/)
  await picture(p,'idle');await p.waitForTimeout(2200);assert.match(await text(p,'idleLeft'),/^0:4[23]$/)
  await p.click('#awake');assert.equal(await p.evaluate(()=>said.at(-1)),'{"t":"awake"}')
  await warn(0);assert.ok(await p.isHidden('#idle'))
  return [p]
 },
 async 'the form for a new room starts out the way most people want it'(browser,address){
  const p=await visit(browser,address),picked=()=>p.evaluate(()=>[...document.querySelectorAll('#founding input:checked')].map(i=>i.name+' '+i.value))
  await p.click('#found');assert.deepEqual(await picked(),['open public','size 4','circuit city'])
  await p.click('#size label:nth-child(2)');assert.deepEqual(await picked(),['open public','size 3','cpu0 -1','circuit city'])
  await p.click('#crew fieldset:nth-child(1) label:nth-child(4)');await p.click('#size label:nth-child(1)')
  assert.deepEqual(await picked(),['open public','size 2','cpu0 2','cpu1 -1','circuit city'])
  await p.click('#size label:nth-child(3)');assert.deepEqual(await picked(),['open public','size 4','circuit city'])
  return [p]
 },
 async 'from a public room to the race and back'(browser,address){
  const [host,guest]=await Promise.all([visit(browser,address),visit(browser,address,{viewport:{width:390,height:760},isMobile:true,hasTouch:true})])
  const title='<b onclick=1>'+Math.random().toString(36).slice(2,8)
  await host.click('#found');await host.fill('#title',title);await host.click('#size label:nth-child(1)');await host.click('#crew fieldset:nth-child(1) label:nth-child(2)')
  await host.click('#foundOk');await inside(host)
  await until(host,'lobbyNote',/Waiting for another player/)
  await guest.waitForSelector('#refresh:not([aria-disabled])');await guest.tap('#refresh')
  await guest.locator('#board button',{hasText:title}).tap();await inside(guest)
  assert.equal(await text(guest,'lobbyTitle'),title);assert.equal(await text(guest,'lobbyCode'),await text(host,'lobbyCode'))
  // What somebody types in is text, whatever it looks like.
  await until(host,'plates',/Player 1.*Player 2/);assert.equal(await host.evaluate(()=>document.querySelectorAll('[onclick]').length),0)
  // The car of the other one is on the wheel, but not to be had.
  const taken=host.locator('.tile.taken');assert.equal(await taken.count(),1);assert.equal(await taken.textContent(),'Player 2')
  const mine=()=>host.evaluate(()=>[...document.querySelectorAll('.tile')].findIndex(t=>t.classList.contains('on')))
  const before=await mine(),n=10,theirs=await host.evaluate(()=>[...document.querySelectorAll('.tile')].findIndex(t=>t.classList.contains('taken')))
  await host.focus('#wheel')
  for(let i=before;i!==theirs;i=(i+1)%n)await host.keyboard.press('ArrowDown')
  await host.waitForTimeout(900);assert.equal(await text(host,'aboutPower'),'TAKEN');assert.notEqual(await mine(),theirs)
  await host.keyboard.press('ArrowDown');await host.waitForFunction(want=>document.querySelectorAll('.tile')[want].classList.contains('on'),(theirs+1)%n)
  await picture(host,'room');await picture(guest,'room-phone')
  await host.click('#ready');await until(host,'lobbyNote',/Waiting for Player 2/)
  await guest.tap('#ready');await until(guest,'lobbyNote',/Race starts in/)
  for(const p of [host,guest])await p.waitForFunction(()=>!document.getElementById('game').classList.contains('home'),null,{timeout:15000})
  assert.equal(await text(host,'field'),'3');assert.match(await text(host,'rivals'),/Player 2/);assert.match(await text(guest,'rivals'),/Player 1/)
  await host.keyboard.down('ArrowUp');await host.waitForFunction(()=>Number(document.getElementById('speed').textContent)>60,null,{timeout:30000});await host.keyboard.up('ArrowUp')
  await picture(host,'race');await picture(guest,'race-phone')
  // There is no pause. The race goes on behind the question.
  const clock=await text(host,'clock')
  await host.keyboard.press('KeyP');await until(host,'outcome',/LEAVE/);await host.waitForTimeout(400)
  assert.notEqual(await text(host,'clock'),clock)
  await host.click('#stay');assert.ok(await host.isHidden('#result'))
  await host.keyboard.press('Escape');await host.click('#leaveRoom');assert.ok(await host.isVisible('#rooms'))
  // The game against the computer is the way it was.
  await host.keyboard.press('Escape')
  await host.click('#classic');await host.click('#city');await host.waitForTimeout(300)
  assert.equal(await text(host,'field'),'4');assert.equal(await text(host,'rivals'),'CPU 1CPU 2CPU 3')
  return [host,guest]
 },
 async 'whoever loses the connection comes back to the same seat, in the room and in the race'(browser,address){
  const [host,guest]=await Promise.all([visit(browser,address),visit(browser,address)])
  await host.click('#found');await host.click('#open label:nth-child(2)');await host.click('#size label:nth-child(1)');await host.click('#foundOk');await inside(host)
  await guest.fill('#code',await text(host,'lobbyCode'));await guest.click('#join');await inside(guest)
  const car=p=>p.evaluate(()=>document.querySelector('.tile.on').id),mine=await car(guest)
  await guest.evaluate(()=>line.close());await until(guest,'lobbyNote',/Connection lost/);await until(host,'plates',/Away/)
  await until(guest,'lobbyNote',/Press Ready/);await until(host,'plates',/Player 2Choosing/);assert.equal(await car(guest),mine)
  await host.click('#ready');await guest.click('#ready')
  await guest.waitForFunction(()=>Number(document.getElementById('speed').textContent)>30,null,{timeout:30000})
  await guest.evaluate(()=>line.close());await guest.waitForSelector('#trouble:not([hidden])');await guest.waitForSelector('#trouble',{state:'hidden'})
  assert.ok(await guest.evaluate(()=>!document.getElementById('game').classList.contains('home')))
  assert.match(await text(guest,'rivals'),/^Player 1/)
  const clock=await text(guest,'clock');await guest.waitForTimeout(500);assert.notEqual(await text(guest,'clock'),clock)
  // The host goes. The race does not.
  await host.close();await guest.waitForTimeout(500);assert.ok(await guest.isHidden('#trouble'))
  return [guest]
 },
 async 'a private room takes a code, and its host can remove somebody'(browser,address){
  const [host,guest]=await Promise.all([visit(browser,address),visit(browser,address)])
  await host.click('#found');await host.click('#open label:nth-child(2)');await host.click('#size label:nth-child(1)');await host.click('.circuit:nth-of-type(2)');await host.click('#foundOk');await inside(host)
  assert.equal(await text(host,'lobbyTitle'),'Race room');assert.equal(await text(host,'lobbyTrack'),'Kumo')
  const code=await text(host,'lobbyCode'),listed=await guest.evaluate(()=>fetch('/api/rooms').then(r=>r.json()))
  assert.ok(!JSON.stringify(listed).includes(code))
  await guest.fill('#code','abc');await guest.click('#join');await until(guest,'roomsNote',/six/)
  await guest.fill('#code','ZZZZZZ');await guest.click('#join');await until(guest,'roomsNote',/no room/)
  await guest.fill('#code',code.slice(0,3).toLowerCase()+'-'+code.slice(3));await guest.click('#join');await inside(guest)
  await host.click('.plate button:visible');await guest.waitForSelector('#rooms:not([hidden])');await until(guest,'roomsNote',/removed/)
  await host.click('#lobby .back');assert.ok(await host.isVisible('#rooms'))
  return [host,guest]
 }
}
;(async()=>{
 const server=await serve(),browser=await chromium.launch()
 let failed=0
 try{
  for(const [name,check] of Object.entries(checks).filter(([name])=>name.includes(process.env.ONLY||'')))try{
   for(const p of await check(browser,server.address)){assert.deepEqual(p.wrong,[]);await p.context().close()}
   console.log('ok   '+name)
  }catch(error){failed++;console.log('FAIL '+name+'\n'+error.stack)}
 }finally{await browser.close();server.stop()}
 process.exitCode=failed?1:0
})()
