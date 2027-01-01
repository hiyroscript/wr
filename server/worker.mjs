// The server on Cloudflare. It hands out the page itself as well, see wrangler.jsonc. Every room is
// a Durable Object, which is a tiny machine of its own that only runs while somebody is in the room, and
// one more holds the list of public rooms. That list is all that is ever written to a disk.
import {DurableObject} from 'cloudflare:workers'
import {Room,plan,newCode,isCode} from './room.mjs'
import {Lobby} from './lobby.mjs'

export class LobbyObject extends DurableObject{
 constructor(ctx,env){
  super(ctx,env)
  const {kv}=ctx.storage
  this.lobby=new Lobby(Date.now,{entries:()=>kv.list(),set:(code,entry)=>kv.put(code,entry),delete:code=>kv.delete(code)})
 }
 announce(code,info){this.lobby.announce(code,info)}
 list(address){return this.lobby.admit(address,'list')?this.lobby.list():null}
 admit(address,what,peek){return this.lobby.admit(address,what,peek)}
}
const lobbyOf=env=>env.LOBBY.get(env.LOBBY.idFromName('lobby'))

export class RoomObject extends DurableObject{
 room=null
 // Returns the key of the host's seat, or null if there is a room with this code already.
 create(code,wish){
  if(this.room&&!this.room.over)return null
  this.room=new Room(code,wish,{announce:info=>this.ctx.waitUntil(lobbyOf(this.env).announce(code,info).catch(()=>{}))})
  return this.room.key
 }
 fetch(request){
  const {room}=this
  if(!room||room.over)return new Response('no such room',{status:404})
  const [client,server]=Object.values(new WebSocketPair())
  server.accept();server.binaryType='arraybuffer'
  const v=room.enter(server,request.headers.get('x-address')||'')
  if(!v)farewell(server,'full')
  else{
   server.addEventListener('message',e=>room.receive(v,e.data))
   server.addEventListener('close',()=>{try{server.close()}catch{}room.leave(v)})
   server.addEventListener('error',()=>room.leave(v))
  }
  return new Response(null,{status:101,webSocket:client})
 }
}
function farewell(socket,why){
 socket.send(JSON.stringify({t:'bye',why}));socket.close(1000,why)
}
// A page cannot see why a connection was refused. So take it, say why and hang up.
function refuse(why){
 const [client,server]=Object.values(new WebSocketPair())
 server.accept();farewell(server,why)
 return new Response(null,{status:101,webSocket:client})
}

// Only our own pages may talk to the server. Others could make their visitors do so without
// them knowing.
function welcome(request,env,url){
 const origin=request.headers.get('Origin')
 if(!origin)return request.method==='GET'&&!request.headers.get('Upgrade')
 return origin===url.origin||(env.ORIGINS||'').split(/[\s,]+/).includes(origin)
}
// Where somebody comes from, which only ever serves to count. A whole house shares one IPv6 prefix.
function addressOf(request){
 const ip=request.headers.get('CF-Connecting-IP')||'local'
 return ip.includes(':')?ip.split(':').slice(0,4).join(':'):ip
}
export default {
 async fetch(request,env){
  const url=new URL(request.url),{pathname}=url
  if(!pathname.startsWith('/api/'))return env.ASSETS.fetch(request)
  const origin=request.headers.get('Origin'),headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',Vary:'Origin'}
  const answer=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json'}})
  // Whoever is turned away may at least read why.
  if(origin)headers['Access-Control-Allow-Origin']=origin
  if(!welcome(request,env,url))return answer(403,{why:'origin'})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'86400'}})
  // Once the free plan has used up its day, every room and the list throw.
  try{return await serve(request,env,pathname,answer)}
  catch(error){
   console.error(error)
   return wantsLine(request)?refuse('maintenance'):answer(503,{why:'maintenance'})
  }
 }
}
const wantsLine=request=>request.headers.get('Upgrade')?.toLowerCase()==='websocket'
async function serve(request,env,pathname,answer){
 const address=addressOf(request),lobby=lobbyOf(env)
 if(pathname==='/api/rooms'&&request.method==='GET'){
  const rooms=await lobby.list(address)
  return rooms?answer(200,{rooms}):answer(429,{why:'busy'})
 }
 if(pathname==='/api/rooms'&&request.method==='POST'){
  if(!/^application\/json\b/.test(request.headers.get('Content-Type')||''))return answer(415,{why:'nonsense'})
  if(!(Number(request.headers.get('Content-Length'))<=1024))return answer(413,{why:'nonsense'})
  let wish
  try{wish=plan(JSON.parse((await request.text()).slice(0,1024)))}catch{}
  if(!wish)return answer(400,{why:'nonsense'})
  if(!await lobby.admit(address,'create'))return answer(429,{why:'busy'})
  for(let i=0;i<5;i++){
   const code=newCode(),key=await env.ROOM.get(env.ROOM.idFromName(code)).create(code,wish)
   if(key)return answer(201,{code,key})
  }
  return answer(503,{why:'busy'})
 }
 const [,code]=/^\/api\/rooms\/([^/]+)$/.exec(pathname)||[]
 if(code&&wantsLine(request)){
  if(!isCode(code))return refuse('missing')
  if(!await lobby.admit(address,'miss',true)||!await lobby.admit(address,'join'))return refuse('busy')
  const response=await env.ROOM.get(env.ROOM.idFromName(code)).fetch(new Request('https://room/',{headers:{Upgrade:'websocket','x-address':address}}))
  if(response.status===101)return response
  await lobby.admit(address,'miss')
  return refuse('missing')
 }
 return answer(404,{why:'missing'})
}
