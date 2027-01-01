// The list of public rooms, and a doorman who keeps anybody from hammering on the doors. It holds
// all of this in memory only, and it forgets a room that has not said anything for a while.
// It never hears of private rooms.
const silent=45e3,most=60
// How often one address may do something, and in how many seconds. A code has 887 million
// possibilities, so with a dozen wrong ones in ten minutes nobody ever guesses one.
const limits={create:[6,60],join:[30,60],list:[90,60],miss:[12,600]}
export class Lobby{
 rooms=new Map()
 counts=new Map()
 constructor(now=Date.now){this.now=now}
 // INFO is what strangers may know about a room, or null once it is gone.
 announce(code,info){
  if(info)this.rooms.set(code,{info,at:this.now()})
  else this.rooms.delete(code)
 }
 list(){
  for(const [code,{at}] of this.rooms)if(this.now()-at>silent)this.rooms.delete(code)
  const open=({info})=>!info.racing&&info.players<info.size
  return [...this.rooms.values()].sort((a,b)=>open(b)-open(a)||b.at-a.at).slice(0,most).map(({info})=>info)
 }
 // Whether ADDRESS may still do this. Asking counts, unless it is only a PEEK.
 admit(address,what,peek=false){
  const now=this.now(),[times,seconds]=limits[what],key=what+' '+address
  if(this.counts.size>5000)for(const [k,c] of this.counts)if(c.until<=now)this.counts.delete(k)
  let c=this.counts.get(key)
  if(!c||c.until<=now)c={n:0,until:now+1000*seconds}
  if(c.n>=times)return false
  if(!peek){c.n++;this.counts.set(key,c)}
  return true
 }
}
