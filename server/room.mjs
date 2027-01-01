// One room: who is in it, which cars they drive, and the race itself. The players only send which
// buttons they hold down. Everything that matters happens here, by the same rules as in a race
// against the computer, so a changed page gets nobody any further. This file knows nothing
// about the machine that it runs on, see worker.mjs for that.
import {race,wire} from './rules.mjs'
import {cars as garage,things} from './garage.mjs'

const {newMeet,brain,enter,step,activateUltimate,summon,rank,intelligence}=race
const {version,ticks,tick,held,buttons,pressed,controls,picture}=wire
export const tracks=['city','kumo']
export const places=4,fewest=2,longestTitle=30
// Without letters and digits that look alike.
const letters='23456789ABCDEFGHJKMNPQRSTUVWXYZ',codeLength=6
export const isCode=text=>typeof text==='string'&&text.length===codeLength&&[...text].every(c=>letters.includes(c))
// A number below N from the machine's own dice, which nobody can predict.
function draw(n){
 const box=new Uint32Array(1),fair=Math.floor(2**32/n)*n
 do crypto.getRandomValues(box);while(box[0]>=fair)
 return box[0]%n
}
export const newCode=()=>Array.from({length:codeLength},()=>letters[draw(letters.length)]).join('')
const newKey=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
function shuffle(list){
 for(let i=list.length-1;i>0;i--){const j=draw(i+1);[list[i],list[j]]=[list[j],list[i]]}
 return list
}
// Titles are for reading: no control characters, no letters that turn the line round or
// cannot be seen, and no towers of accents.
export function clean(text,most){
 if(typeof text!=='string')return ''
 const plain=text.slice(0,200).normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}\u115f\u1160\u3164\uffa0]/gu,'').replace(/(\p{M}{2})\p{M}+/gu,'$1').replace(/\s+/g,' ').trim()
 return [...plain].slice(0,most).join('').trim()
}
// The room that somebody asks for, or null if there is no such thing.
export function plan(wish){
 if(!wish||typeof wish!=='object')return null
 const {title,open,size,cpus,track}=wish
 if(typeof open!=='boolean'||!Number.isInteger(size)||size<fewest||size>places||!tracks.includes(track))return null
 if(!Array.isArray(cpus)||cpus.length>places-size||!cpus.every(level=>Number.isInteger(level)&&level>=0&&level<intelligence.length))return null
 return {title:clean(title,longestTitle)||'Race room',open,size,cpus:[...cpus],track}
}

// All of these are milliseconds. Phones put a page to sleep when somebody goes to another app to
// pass on the code. So a seat waits for MISSED after the connection has dropped, and a connection
// may be QUIET for a while. Nobody has to wait for a player who has not been heard for AWAY.
// Nor does anybody wait longer than LAGGARD for the last ones once the first player has finished.
// A room where nobody has touched anything for IDLE closes, in a race as well. Everybody can see that
// coming for the last WARNING of it.
const countdown=3000,beat=50,away=20e3,quiet={lobby:150e3,race:12e3},missed={lobby:150e3,race:30e3},laggard=30e3,podium=9e3,idle=5*60e3,warning=60e3,longest=10*60e3
// A race starts this many seconds before GO. That leaves time to get ready behind the last screen.
const ahead=5
const bodies=512

export class Room{
 seats=[]
 cpus=[]
 phase='lobby'
 banned=new Set()
 visitors=new Set()
 // ANNOUNCE gets what strangers may know about the room whenever that changes, and null in the end.
 constructor(code,wish,{now=Date.now,announce=()=>{},timers=globalThis}={}){
  const {title,open,size,cpus,track}=wish
  Object.assign(this,{code,title,open,size,track,now,announce,timers,stirred:now(),warned:false})
  const first=this.seat()
  this.key=first.key
  for(const level of cpus)this.cpus.push({id:'cpu'+this.cpus.length,level,car:this.spare()})
  this.clock=timers.setInterval(()=>this.tidy(),2500)
  this.tell()
 }
 here(s){return !!s.socket&&this.now()-s.heard<away}
 // A new player gets the first number that is free, and a car at random that nobody has. The number stays
 // the same for as long as they are in the room, whoever else comes and goes.
 seat(){
  let n=1
  while(this.seats.some(s=>s.name==='Player '+n))n++
  const s={id:newKey().slice(0,8),key:newKey(),name:'Player '+n,car:this.spare(),ready:false,socket:null,left:this.now(),heard:this.now()}
  this.seats.push(s)
  return s
 }
 spare(){
  const taken=[...this.seats,...this.cpus].map(s=>s.car),free=garage.map((_,i)=>i).filter(i=>!taken.includes(i))
  return free[draw(free.length)]
 }
 get info(){
  const {code,title,track,size}=this
  return {code,title,track,size,players:this.seats.length,cpus:this.cpus.length,racing:this.phase==='race'||this.phase==='podium'}
 }
 tell(){
  this.told=this.now()
  if(this.open)this.announce(this.seats.length?this.info:null)
 }

 // A connection. SOCKET can send and close. ADDRESS is where it comes from. Nobody else gets
 // to know that, and it is only there to keep out whoever the host has thrown out.
 enter(socket,address=''){
  // More than that are not here to play.
  if(this.visitors.size>=16)return null
  const v={socket,address,seat:null,since:this.now(),tokens:80,at:this.now()}
  this.visitors.add(v)
  return v
 }
 dismiss(v,why){
  this.visitors.delete(v)
  try{v.socket.send(JSON.stringify({t:'bye',why}))}catch{}
  try{v.socket.close(1000,why)}catch{}
 }
 // Everybody has the same number of messages to spend, which is far more than any hand needs.
 spend(v){
  const now=this.now()
  v.tokens=Math.min(80,v.tokens+40*(now-v.at)/1000)-1;v.at=now
  return v.tokens>=0
 }
 receive(v,data){
  if(!this.visitors.has(v))return
  if(!this.spend(v))return this.drop(v,'flood')
  if(v.seat)v.seat.heard=this.now()
  if(typeof data!=='string')return this.press(v,data)
  if(data.length>bodies)return this.drop(v,'flood')
  let m
  try{m=JSON.parse(data)}catch{return this.drop(v,'nonsense')}
  if(!m||typeof m!=='object')return this.drop(v,'nonsense')
  if(!v.seat)return m.t==='join'?this.join(v,m):undefined
  const s=v.seat,mine=this.phase==='lobby'||this.phase==='countdown'||!this.driver(s)
  if(m.t==='hi')return
  this.stir()
  if(m.t==='leave'){this.part(s);return this.dismiss(v,'left')}
  if(m.t==='car'&&mine&&!s.ready&&Number.isInteger(m.car)&&garage[m.car])this.choose(s,m.car)
  else if(m.t==='ready'&&mine&&typeof m.on==='boolean'&&s.ready!==m.on){s.ready=m.on;this.settle()}
  else if(m.t==='kick'&&s===this.seats[0]){
   const q=this.seats.find(q=>q.id===m.id)
   if(!q||q===s)return
   const w=this.visitor(q)
   this.part(q)
   if(!w)return
   // Somebody in the same house as the host can come back, or the host could not either.
   if(w.address!==v.address)this.banned.add(w.address)
   this.dismiss(w,'kicked')
  }
 }
 // Somebody is there and has done something.
 stir(){
  this.stirred=this.now()
  if(this.warned){this.warned=false;this.show()}
 }
 visitor(s){for(const v of this.visitors)if(v.seat===s)return v}
 join(v,m){
  if(m.v!==version)return this.dismiss(v,'version')
  const back=typeof m.key==='string'&&this.seats.find(s=>s.key===m.key)
  if(!back){
   if(this.banned.has(v.address))return this.dismiss(v,'kicked')
   if(this.seats.length>=this.size)return this.dismiss(v,'full')
   v.seat=this.seat()
  }else{
   const old=this.visitor(back)
   if(old){old.seat=null;this.dismiss(old,'elsewhere')}
   v.seat=back
  }
  const s=v.seat
  s.socket=v.socket;s.heard=this.now();s.left=0
  this.stir()
  this.send(s,{t:'hello',key:s.key,you:s.id})
  this.settle()
  const d=this.driver(s)
  if(d&&this.phase==='race'){this.takeOver(d);this.send(s,this.card(d))}
  if(d&&this.standings)this.send(s,this.standings)
 }
 // A connection that is gone, for whatever reason. The seat waits for a moment.
 leave(v){
  this.visitors.delete(v)
  const s=v.seat
  if(!s||s.socket!==v.socket)return
  Object.assign(s,{socket:null,left:this.now(),ready:false})
  const d=this.driver(s)
  if(d)this.hand(d)
  this.settle()
 }
 drop(v,why){this.leave(v);this.dismiss(v,why)}
 // Somebody has left for good.
 part(s){
  const d=this.driver(s)
  if(d){this.hand(d);d.seat=null}
  this.seats=this.seats.filter(q=>q!==s)
  if(!this.seats.length)return this.end()
  this.settle()
 }
 end(){
  this.timers.clearInterval(this.clock);this.timers.clearInterval(this.engine);this.timers.clearTimeout(this.fuse)
  for(const v of [...this.visitors])this.dismiss(v,'closed')
  this.seats=[];this.race=null;this.over=true
  this.tell()
 }
 // Nobody can take a car from another player, but a CPU gives its own away.
 choose(s,car){
  if(s.car===car||this.seats.some(q=>q!==s&&q.car===car))return this.show()
  const was=s.car,cpu=this.cpus.find(c=>c.car===car)
  s.car=car
  if(cpu)cpu.car=was
  this.show()
 }
 // Go as soon as everybody who is here is ready, and there are two at least.
 settle(){
  const present=this.seats.filter(s=>this.here(s)),go=present.length>=fewest&&present.every(s=>s.ready)
  this.present=present.length
  if(this.phase==='lobby'&&go){
   this.phase='countdown';this.due=this.now()+countdown
   this.fuse=this.timers.setTimeout(()=>this.start(),countdown)
  }else if(this.phase==='countdown'&&!go){
   this.phase='lobby';this.timers.clearTimeout(this.fuse)
  }
  this.show();this.tell()
 }
 send(s,message){
  try{s.socket?.send(typeof message==='object'&&!(message instanceof ArrayBuffer)?JSON.stringify(message):message)}catch{}
 }
 show(){
  const {code,title,open,track,size,phase,cpus}=this
  const room={t:'room',code,title,open,track,size,phase,left:phase==='countdown'?Math.max(0,this.due-this.now()):0,
   closing:this.warned?Math.max(1,idle-(this.now()-this.stirred)):0,
   seats:this.seats.map((s,i)=>({id:s.id,name:s.name,car:s.car,ready:s.ready,host:!i,here:this.here(s),racing:!!this.driver(s)})),
   cpus:cpus.map(({id,level,car})=>({id,level,car}))}
  for(const s of this.seats)this.send(s,room)
 }

 start(){
  if(this.phase!=='countdown')return
  this.phase='race';this.standings=null
  const line=shuffle([...this.seats.filter(s=>s.ready).map(s=>({seat:s,name:s.name,model:s.car})),...this.cpus.map((c,i)=>({seat:null,cpu:true,name:'CPU '+(i+1),model:c.car,level:c.level}))])
  this.race=newMeet({circuit:this.track,seed:draw(2**31),time:-ahead,...things,drivers:line.map(({model,level})=>({model,hitbox:garage[model].hitbox,ultimate:garage[model].ultimate,level}))})
  this.drivers=line.map((d,i)=>({...d,car:this.race.cars[i],queue:[],bits:0,spare:NaN}))
  this.tick=0;this.origin=this.now();this.first=0
  for(const s of this.seats)s.ready=false
  this.show();this.tell()
  for(const d of this.drivers)if(d.seat)this.send(d.seat,this.card(d))
  this.engine=this.timers.setInterval(()=>this.run(),beat)
 }
 driver(s){return this.race&&this.drivers.find(d=>d.seat===s)}
 card(d){
  return {t:'race',track:this.track,you:this.drivers.indexOf(d),at:this.tick,time:this.race.time,cars:this.drivers.map(({name,model,cpu})=>({name,model,cpu:!!cpu}))}
 }
 // A CPU drives on for whoever is not there, and hands the wheel back.
 hand(d){
  d.car.mind=brain(this.race,this.drivers.indexOf(d),1)
  Object.assign(d,{queue:[],bits:0,spare:NaN})
 }
 takeOver(d){
  Object.assign(d,{queue:[],bits:0,spare:NaN})
  d.car.mind=null;d.car.input=controls(0)
 }
 press(v,data){
  const m=pressed(data),d=v.seat&&this.driver(v.seat)
  if(!m)return this.drop(v,'nonsense')
  if(!d||this.phase!=='race'||d.car.mind)return
  // Every message says from which tick on it counts. That can neither be before the last one nor
  // in the past, where nothing changes any more.
  const due=(this.now()-this.origin)/1000*ticks,spare=(m.at-due)*1000*tick
  d.spare=Number.isNaN(d.spare)?spare:Math.min(d.spare,spare)
  const at=Math.min(Math.max(m.at,d.queue.at(-1)?.at??0),this.tick+2*ticks)
  if(d.queue.length>=2*ticks)return this.drop(v,'flood')
  d.queue.push({at,bits:m.bits})
  // The page repeats itself all the time, which does not mean that anybody is there.
  if(m.bits!==d.last){d.last=m.bits;this.stir()}
 }
 // Bring the race up to now.
 run(){
  const r=this.race
  if(this.phase!=='race'||!r)return
  const due=()=>Math.floor((this.now()-this.origin)/1000*ticks)
  // If the machine has slept, the race has slept as well.
  if(due()-this.tick>ticks)this.origin+=(due()-this.tick-3)*1000*tick
  const until=due(),done=this.drivers.filter(d=>d.car.recorded).length
  for(;this.tick<until;this.tick++){
   enter(r)
   for(const d of this.drivers){
    if(!d.seat||d.car.mind)continue
    let taps=0
    while(d.queue.length&&d.queue[0].at<=this.tick){const {bits}=d.queue.shift();d.bits=bits&held;taps|=bits}
    d.car.input=controls(d.bits)
    if(r.time<=0)continue
    if(taps&buttons.ultimate)activateUltimate(r,d.car)
    if(taps&buttons.item)summon(r,d.car)
   }
   step(r,0,tick)
  }
  for(const d of this.drivers)if(d.seat?.socket){this.send(d.seat,picture(r,d.car,this.tick,d.spare));d.spare=NaN}
  this.judge(done)
 }
 // The race is over once every player who is still here has finished.
 judge(done){
  const now=this.now(),players=this.drivers.filter(d=>d.seat),finished=this.drivers.filter(d=>d.car.recorded)
  if(!this.first&&finished.some(d=>!d.cpu))this.first=now
  const over=players.every(d=>d.car.recorded)||this.first&&now-this.first>laggard||now-this.origin>longest
  if(!over&&finished.length===done)return
  const r=this.race
  this.standings={t:'standings',final:!!over,left:over||!this.first?0:laggard-(now-this.first),
   list:this.drivers.map((d,i)=>({car:i,place:rank(r,d.car),time:d.car.recorded?d.car.finishTime:null})).sort((a,b)=>a.place-b.place)}
  for(const d of players)this.send(d.seat,this.standings)
  if(!over)return
  this.timers.clearInterval(this.engine)
  this.phase='podium';this.stirred=now
  this.fuse=this.timers.setTimeout(()=>{
   this.race=this.standings=null;this.phase='lobby'
   this.settle()
  },players.length?podium:0)
  this.show();this.tell()
 }

 // Now and then, see who has gone without saying so.
 tidy(){
  const now=this.now(),on=this.phase==='race'?'race':'lobby',grace=missed[on]
  for(const v of [...this.visitors])if(v.seat?now-v.seat.heard>quiet[this.driver(v.seat)?on:'lobby']:now-v.since>8000)this.drop(v,'silent')
  for(const s of [...this.seats])if(!s.socket&&now-s.left>grace)this.part(s)
  if(this.over)return
  if(this.seats.filter(s=>this.here(s)).length!==this.present)this.settle()
  if(this.phase==='lobby'||this.phase==='race'){
   const still=now-this.stirred
   if(still>=idle)return this.end()
   if(still>=idle-warning&&!this.warned){this.warned=true;this.show()}
  }
  if(now-this.told>20e3)this.tell()
 }
}
