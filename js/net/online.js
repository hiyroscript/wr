'use strict'
// The line to the server, and the race as it looks from one of its cars.
modules.online=(()=>{
const {newMeet,enter,step,activateUltimate,summon,conclude,gap}=modules.race
const {version,ticks,tick,buttons,develop,press,controls}=modules.wire
// The server hands out this page as well, so it is where the page came from. Another address can
// stand in the head of the page. GitHub only keeps the files and cannot run a race, and neither
// can a folder.
const address=(()=>{
 const given=document.querySelector('meta[name=game-server]')?.content
 if(given)return given.replace(/\/+$/,'')
 return /^https?:$/.test(location.protocol)&&!/\.github\.io$/.test(location.hostname)?location.origin:null
})()

const reach=(path,more)=>fetch(address+path,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(9000),...more})
// Ask the server for something. What goes wrong is an Error whose message is the reason.
async function ask(path,body){
 let answer,said
 try{answer=await reach(path,body&&{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
 catch{
  // A page from another address does not get to see what Cloudflare says once the free plan has used
  // up its day. But files are always free. So if those are there, it is not the connection.
  throw Error(navigator.onLine!==false&&await reach('/css/online.css',{mode:'no-cors'}).then(()=>true,()=>false)?'maintenance':'down')
 }
 // Anything that is not from our own server is Cloudflare telling us that it does not run.
 try{said=await answer.json()}catch{throw Error('maintenance')}
 if(!answer.ok)throw Error(said.why)
 return said
}
const rooms=async()=>(await ask('/api/rooms')).rooms,create=wish=>ask('/api/rooms',wish)

// Go to room CODE, or with the KEY to a seat that is there already. HEAR gets everything that
// the server says, and {t:'lost'} or {t:'bye'} once the connection is gone, for now or for good. If it
// drops, this tries to get back to the same seat for as long as that is likely to be there.
const patience=45e3,brief=8e3
function connect({code,key=null},hear){
 let socket,closed=false,seat=key,lostAt=0,again,reason='down'
 const over=why=>{if(closed)return;closed=true;clearInterval(beat);clearTimeout(again);hear({t:'bye',why})}
 const say=message=>{if(socket?.readyState===1)socket.send(message instanceof ArrayBuffer?message:JSON.stringify(message))}
 function open(){
  let mine,opened=false
  try{mine=socket=new WebSocket(address.replace(/^http/,'ws')+'/api/rooms/'+code)}catch{return over('down')}
  socket.binaryType='arraybuffer'
  socket.onopen=()=>{opened=true;say({t:'join',v:version,...seat&&{key:seat}})}
  socket.onmessage=({data})=>{
   if(closed||mine!==socket)return
   if(typeof data!=='string')return hear(data)
   const m=JSON.parse(data)
   if(m.t==='bye'){
    // That can be over in a moment. The server hangs up now, and we try again.
    if(m.why==='maintenance'&&seat){reason=m.why;return}
    return over(m.why)
   }
   if(m.t==='hello'){seat=m.key;lostAt=0;reason='down'}
   hear(m)
  }
  socket.onclose=()=>{
   if(closed||mine!==socket)return
   // The browser does not tell why there is no connection, but it does for the list.
   const why=opened?Promise.resolve('down'):rooms().then(()=>'down',error=>error.message)
   if(!seat)return why.then(over)
   if(!opened)why.then(w=>{reason=w==='maintenance'?w:'down'})
   const now=Date.now()
   if(!lostAt){lostAt=now;hear({t:'lost'})}
   if(now-lostAt>(reason==='maintenance'?brief:patience))return over(reason)
   again=setTimeout(open,Math.min(4000,400+(now-lostAt)/4))
  }
 }
 const beat=setInterval(()=>say({t:'hi'}),5000)
 open()
 return {say,leave(){
  if(closed)return
  say({t:'leave'});closed=true
  clearInterval(beat);clearTimeout(again)
  socket.onclose=null;socket.close()
 }}
}

// The race from one seat. The server is always a little ahead of what it has told us, and what we
// do takes a while to get there. So this copy of the race runs ahead of the server by just as
// much as our buttons need: when the server comes to a tick, it has them already. Every picture
// from the server shows the past. We go back to it and drive the time since then again with the
// buttons that we have pressed, while everybody else is taken to keep on doing what they did.
// So our own car answers at once, whatever the distance, and it is never where the server would
// not have it.
// Smallest time in milliseconds that our buttons should be there early, and how far that may go up.
const early=14,loose=34
// How fast the picture makes up for a guess that was wrong, per second.
const mending=9
const poses={s:0,x:0,heading:0,course:0,view:0,travel:0,y:0,pitch:0},mended=['s','x','heading','view']
function follow(card,{garage,items,say}){
 const race=newMeet({circuit:card.track,seed:0,guest:true,time:card.time,...items,drivers:card.cars.map(({model})=>({model,hitbox:garage[model].hitbox,ultimate:garage[model].ultimate}))})
 const me=race.cars[card.you]
 race.player=me;race.rivals=race.cars.filter(c=>c!==me)
 race.names=race.rivals.map(c=>card.cars[race.cars.indexOf(c)].name)
 const history=new Uint8Array(512)
 const off=new Map(race.cars.map(c=>[c,{s:0,x:0,heading:0,view:0}]))
 // AT is the tick that the copy has got to and NOW the exact time, in ticks.
 let at=card.at,now=at,last=0,heard=null,bits=0,taps=0,sent=-1,sentAt=-1e9,samples=[],deaf=0,was=new Map(),shown=null
 const moving=()=>[...race.cars,...race.chaser?[race.chaser]:[],...race.carts,...race.missiles]
 function drive(does){
  was=new Map(moving().map(e=>[e,Object.fromEntries(Object.keys(poses).map(k=>[k,e[k]]))]))
  enter(race)
  if(race.time>0){
   if(does&buttons.ultimate)activateUltimate(race,me)
   if(does&buttons.item)summon(race,me)
  }
  const {turn,brake,boost}=controls(does)
  step(race,turn,tick,brake,boost)
 }
 function tell(time,extra=0){
  say(press(at,bits|extra));sent=bits;sentAt=time
 }
 // Keep the clock as far ahead of the server as it has to be.
 function regulate(time,spare){
  if(Number.isNaN(spare)||time<deaf)return
  samples.push([time,spare]);samples=samples.filter(([t])=>time-t<1500)
  const least=Math.min(...samples.map(q=>q[1])),wrong=least<early?early+8-least:least>loose?loose-8-least:0
  // Nobody can tell before the start, and if it is far out there is no point in being gentle.
  if(Math.abs(wrong)>(race.time<-.6?6:400)){now+=wrong*ticks/1000;samples=[];deaf=time+600;rate=1}
  else rate=1+(wrong>0?Math.min(.08,wrong/1300):Math.max(-.02,wrong/5000))
 }
 let rate=1
 return {
  race,
  // What the server has sent.
  receive(buffer,time){
   if(race.done)return
   const before=race.cars.map(c=>({s:c.s,x:c.x,heading:c.heading,view:c.view,out:!!c.respawnAt,warpedAt:c.warpedAt}))
   const news=develop(race,buffer),first=heard===null
   heard=news.at
   if(first||heard>at||at-heard>2*ticks){at=heard+(first?6:0);now=Math.max(now,at);if(at-heard>2*ticks||now-at>2*ticks)now=at=heard}
   const to=at
   for(at=heard;at<to;at++)drive(history[at%512])
   race.cars.forEach((c,i)=>{
    const b=before[i],o=off.get(c)
    for(const k of mended)o[k]+=b[k]-c[k]
    // A jump is a jump, and so is a wreck that comes back.
    if(first||Math.abs(o.s)>9||Math.abs(o.x)>5||b.out!==!!c.respawnAt||Math.abs(b.warpedAt-c.warpedAt)>.1)for(const k of mended)o[k]=0
   })
   regulate(time,news.spare)
  },
  // Bring the race up to TIME with these controls.
  advance(time,steer,brake,boost){
   const dt=last?Math.min(1000,time-last):0
   last=time
   if(race.done||heard===null)return
   bits=(steer<0?buttons.left:steer>0?buttons.right:0)|(brake?buttons.brake:0)|(boost?buttons.boost:0)
   if(taps||bits!==sent||time-sentAt>(race.time<0?120:250))tell(time,taps)
   now+=dt/1000*ticks*rate
   for(const end=Math.floor(now);at<end&&!race.done;at++){
    const does=history[at%512]=bits|taps
    taps=0
    drive(does)
   }
   const fade=Math.exp(-mending*dt/1000)
   for(const o of off.values())for(const k of mended)o[k]*=fade
  },
  tap(what){taps|=buttons[what]},
  // Move everything to where it is at this very moment, between two ticks, for as long as PAINT
  // takes.
  show(paint){
   const part=Math.max(0,Math.min(1,now-at)),{time}=race,all=moving()
   shown=all.map(e=>{
    const real={},b=was.get(e),o=off.get(e),smooth=b&&!race.done&&Math.abs(e.s-b.s)<5
    for(const k in poses){
     if(e[k]===undefined)continue
     real[k]=e[k]
     if(smooth&&b[k]!==undefined)e[k]=b[k]+(e[k]-b[k])*part
     if(o&&o[k])e[k]+=o[k]
    }
    return real
   })
   if(!race.done)race.time-=(1-part)*tick
   try{return paint()}
   finally{race.time=time;all.forEach((e,i)=>Object.assign(e,shown[i]))}
  },
  // The server says how the race stands. Ours is over once we are in the results.
  settle({list,final}){
   const mine=list.find(q=>q.car===card.you)
   if(race.done||mine.time===null&&!final)return
   if(mine.time!==null&&me.finishTime===null)me.finishTime=race.time
   conclude(race)
   race.place=mine.place;race.won=mine.place===1
   if(mine.time!==null)race.clock=mine.time
   race.retired=mine.time===null
  },
  // For the tests.
  get state(){return {at,heard,rate,lead:at-heard,samples,off}}
 }
}

return {address,rooms,create,connect,follow}
})();
