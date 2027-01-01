// A room with its players in one process, on a clock that only moves when a test says so. The
// server code is the real one and so is the code of the page. Only the wires between them are
// made up, with as much delay as a test wants. The tests share this.
const {html,garage}=require('./race.cjs')

const cut=(from,to)=>html.slice(html.indexOf(from),html.indexOf(to))
// The guest's side of the page, on rules of its own like in a real browser.
const guestRules=Function('document','location',`const modules={samples:{}}
${cut('modules.race=','modules.frame=')}
${cut('modules.wire=','modules.online=')}
${cut('modules.online=','modules.rooms=')}
return modules`)({querySelector:()=>null},{protocol:'https:',hostname:'example.org',origin:'https://example.org'})
const {follow}=guestRules.online,{wire}=guestRules
const items={wagon:garage.fleet.find(c=>c.name==='police wagon'),sign:garage.sign,signal:garage.signal,cone:garage.cone,cart:garage.cart}

function world(){
 let now=1e6,n=0
 const queue=[]
 const add=(at,run,every=0)=>{const e={at,run,every,n:n++};queue.push(e);return e}
 const drop=e=>{const i=queue.indexOf(e);if(i>=0)queue.splice(i,1)}
 return {now:()=>now,later:(ms,run)=>add(now+ms,run),
  timers:{setInterval:(f,ms)=>add(now+ms,f,ms),clearInterval:drop,setTimeout:(f,ms)=>add(now+ms,f),clearTimeout:drop},
  run(ms,until=()=>false){
   const end=now+ms
   for(;;){
    if(until())return true
    let e
    for(const q of queue)if(q.at<=end&&(!e||q.at<e.at||q.at===e.at&&q.n<e.n))e=q
    if(!e)break
    now=Math.max(now,e.at)
    if(e.every){e.at+=e.every;e.n=n++}else drop(e)
    e.run()
   }
   now=end
   return until()
  }}
}
// Somebody at a page. SLOW is how long a message takes each way and ROUGH how much that varies.
// Messages never overtake each other, as on a real connection. DRIVES is asked for the controls
// sixty times a second.
function visitor(w,room,{name='Racer',key,address='',slow=0,rough=0,drives}={}){
 const p={heard:[],room:null,bye:null,net:null,card:null,sent:0,received:0}
 let out=0,back=0
 const wait=last=>Math.max(last,w.now()+slow+rough*Math.random())
 const hear=data=>{
  if(typeof data!=='string'){p.received+=data.byteLength;p.net?.receive(data,w.now());return}
  const m=JSON.parse(data);p.heard.push(m)
  if(m.t==='hello')Object.assign(p,{key:m.key,id:m.you})
  if(m.t==='room')p.room=m
  if(m.t==='bye')p.bye=m.why
  if(m.t==='race'){p.card=m;p.net=follow(m,{garage,items,say:p.say})}
  if(m.t==='standings'){p.standings=m;p.net?.settle(m)}
 }
 const socket={send:data=>{back=wait(back);w.later(back-w.now(),()=>hear(data))},close(){p.closed=true}}
 const v=room.enter(socket,address)
 p.visit=v
 p.say=m=>{p.sent++;out=wait(out);w.later(out-w.now(),()=>room.receive(v,m instanceof ArrayBuffer?m:typeof m==='string'?m:JSON.stringify(m)))}
 p.cut=()=>room.leave(v)
 p.me=()=>p.room?.seats.find(s=>s.id===p.id)
 const frame=()=>{
  if(!p.net||p.net.race.done)return
  const {turn=0,brake=false,boost=false,tap}=drives?.(p.net.race,p)||{}
  if(tap)p.net.tap(tap)
  p.net.advance(w.now(),turn,brake,boost)
 }
 w.timers.setInterval(frame,1000/60)
 w.timers.setInterval(()=>{if(!p.bye&&!p.silent)p.say({t:'hi'})},8000)
 p.say({t:'join',v:wire.version,name,...key&&{key}})
 return p
}
module.exports={world,visitor,guestRules,items,garage}
