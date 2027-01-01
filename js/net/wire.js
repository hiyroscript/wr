'use strict'
// What the server and the players of a room say to each other during a race. Everything else,
// from the list of rooms to the results, goes as plain JSON, see server/room.js.
//
// A player only ever sends which buttons are down, and the server drives all the cars. It sends
// back a picture of the race that holds what this player can see. It leaves out what the others
// have up their sleeves, such as their items, their tanks and their charge. So there is nothing
// to find in it that the screen does not show, and nothing to gain from sending anything else.
modules.wire=(()=>{
const {splash,refilling}=modules.race
// Both sides have to speak the same language. Raise this with every change to it.
const version=2
// The race runs at TICKS steps a second on the server and on every screen.
const ticks=60,tick=1/ticks
const buttons={left:1,right:2,brake:4,boost:8,ultimate:16,item:32},held=15
const items=[null,'sign','chaser','light','cone','cart'],tones=[null,'green','yellow','red','over']
// How each kind of value is written. D has all its digits, F half of them, Q is for small
// numbers that only need about four, and N may be empty. CAR is one of the racers, or nobody.
const nothing=255
const kinds={
 d:[8,(v,o,x)=>v.setFloat64(o,x),(v,o)=>v.getFloat64(o)],
 f:[4,(v,o,x)=>v.setFloat32(o,x),(v,o)=>v.getFloat32(o)],
 n:[8,(v,o,x)=>v.setFloat64(o,x??NaN),(v,o)=>{const x=v.getFloat64(o);return Number.isNaN(x)?null:x}],
 q:[2,(v,o,x)=>v.setInt16(o,Math.max(-32767,Math.min(32767,Math.round(x*4096)))),(v,o)=>v.getInt16(o)/4096],
 u:[4,(v,o,x)=>v.setUint32(o,x),(v,o)=>v.getUint32(o)],
 i:[1,(v,o,x)=>v.setInt8(o,x),(v,o)=>v.getInt8(o)],
 b:[1,(v,o,x)=>v.setUint8(o,x?1:0),(v,o)=>v.getUint8(o)===1],
 item:[1,(v,o,x)=>v.setUint8(o,Math.max(0,items.indexOf(x))),(v,o)=>items[v.getUint8(o)]??null],
 tone:[1,(v,o,x)=>v.setUint8(o,Math.max(0,tones.indexOf(x))),(v,o)=>tones[v.getUint8(o)]??null],
 car:[1,(v,o,x,r)=>v.setUint8(o,x?r.cars.indexOf(x):nothing),(v,o,r)=>r.cars[v.getUint8(o)]??null]
}
const fields=text=>text.trim().split(/\s+/).flatMap(part=>{const [kind,names]=part.split(':');return names.split(',').map(name=>[name,kind])})
// What everybody can see of a car, and then what only its driver knows.
const body=fields(`d:s f:x,v,heading,course,view,yaw,shove,spin,rate,travel q:lock,slide,slip,steer,rumble,bump,roll,sway,pitch,dive,flame,surge,blaze,petals,pallor,shell,veil
 i:blocked,propped,spinWay d:slick,ultimateStart,ultimateEnd,respawnAt,blinkEnd f:struckAt,warpedAt,wreckedAt,leakedAt,blastSpeed i:warpDirection n:finishTime b:boost,oiled,ghost,canPlant,recorded tone:light`)
const secrets=fields('f:fuel,itemAt b:spent,boostHeld,canTeleport,armed item:item d:ultimateAt n:rungAt')
const unknown={fuel:1,itemAt:-9,spent:false,boostHeld:false,canTeleport:false,armed:false,item:null,ultimateAt:Infinity}
const hands=fields('q:turn b:brake,boost')
const things={
 puddles:fields('u:grain d:s f:x,turn d:born,end car:holder f:across,along b:own'),
 signs:fields('car:by d:s f:x,heading d:born,end f:struckAt i:way'),
 cones:fields('car:by d:s f:x,heading d:born,end b:firm'),
 carts:fields('car:by d:s f:x,heading,course,v,travel d:born,goneAt i:way'),
 missiles:fields('car:owner,target i:way d:seen,s,home f:x,y,v,heading,pitch,flown d:since,end,burst,due n:line i:misses b:called f:kick,blastSpeed')
}
const sword=fields('car:by,holder d:s f:x,turn,across,along,fade d:born,takenAt,goneAt b:stuck,spent')
const light=fields('car:by d:born')
const cop=[...body,...fields('car:by,target d:born,goneAt')]

const room=new DataView(new ArrayBuffer(8192))
function writer(r){
 let at=0
 const put=(kind,x)=>{const [size,write]=kinds[kind];write(room,at,x,r);at+=size}
 return {put,all:(list,from)=>{for(const [name,kind] of list)put(kind,from[name]??(kind==='n'?null:0))},end:()=>room.buffer.slice(0,at)}
}
function reader(r,buffer){
 const view=new DataView(buffer)
 let at=0
 const get=kind=>{const [size,,read]=kinds[kind],x=read(view,at,r);at+=size;return x}
 return {get,all:(list,to={})=>{for(const [name,kind] of list)to[name]=get(kind);return to}}
}
// Race R at tick AT as the driver of car ME gets to see it. SPARE is how many milliseconds
// before its time the last message of that driver came in, see js/net/online.js.
function picture(r,me,at,spare){
 const {put,all,end}=writer(r),name=e=>put('u',e.id??=r.ids=(r.ids||0)+1)
 put('u',at);put('d',r.time);put('f',spare)
 for(const c of r.cars){
  const does=c.hands||c.input
  // Whether somebody else holds the button of an empty tank is their own business.
  all(body,c);all(hands,c===me?does:{...does,boost:c.boost})
  if(c===me)all(secrets,{...c,rungAt:c.shieldHitAt})
 }
 put('i',me.splits.length);for(const t of me.splits)put('d',t)
 for(const b of r.bubbles){put('car',b.by);if(b.by){put('d',b.takenAt);put('f',b.ahead)}}
 for(const [kind,list] of Object.entries(things)){
  put('i',r[kind].length)
  for(const e of r[kind]){name(e);all(list,e)}
 }
 for(const [one,list] of [[r.sword,sword],[r.light,light],[r.chaser,cop]]){
  put('b',!!one)
  if(one){name(one);all(list,one)}
 }
 if(r.chaser)all(hands,r.chaser.input||{})
 return end()
}
// Turn race R, the guest's copy of it, back or on to what the server has sent. Everything keeps its
// identity, so that whoever draws or plays it can tell what is new. Returns the tick.
function develop(r,buffer){
 const {get,all}=reader(r,buffer),at=get('u'),{player:me}=r
 r.time=get('d')
 const spare=get('f')
 for(const c of r.cars){
  all(body,c);all(hands,c.input)
  if(c===me){
   // We may have heard this hit on our shield already.
   const {rungAt,...mine}=all(secrets)
   Object.assign(c,mine)
   if(rungAt!==null&&!(rungAt-c.shieldHitAt<.3))c.shieldHitAt=rungAt
  }else Object.assign(c,unknown)
 }
 const splits=Array.from({length:get('i')},()=>get('d'))
 r.splits.splice(0,Infinity,...splits)
 for(const b of r.bubbles){
  b.by=get('car')
  if(b.by){b.takenAt=get('d');b.ahead=get('f');b.backAt=b.takenAt+refilling}
  else b.takenAt=b.backAt=-refilling
 }
 const same=(old,id)=>old?.id===id?old:{id}
 for(const [kind,list] of Object.entries(things)){
  const old=r[kind]
  r[kind]=Array.from({length:get('i')},()=>{
   const id=get('u'),e=all(list,old.find(e=>e.id===id)||{id})
   if(kind==='puddles'&&!e.outlines)Object.assign(e,splash(e.grain))
   if(kind==='signs')e.hitbox=r.placard
   if(kind==='cones')e.hitbox=r.pylon
   if(kind==='carts')e.hitbox=r.trolley
   // The smoke that it has left behind by then. It leaves the rest again on the way back.
   if(kind==='missiles')e.trail=(e.trail||[]).filter(p=>p.time<=r.time)
   return e
  })
  // One that is gone without a burst has hit its target.
  if(kind==='missiles')for(const m of old)if(!m.burst&&m.target?.respawnAt&&!r.missiles.includes(m))m.hit=true
 }
 r.sword=get('b')?all(sword,same(r.sword,get('u'))):null
 r.light=get('b')?all(light,same(r.light,get('u'))):null
 r.chaser=get('b')?all(cop,same(r.chaser,get('u'))):null
 if(r.chaser)Object.assign(r.chaser,{hitbox:r.wagon,input:all(hands)})
 return {at,spare}
}
// What a driver does from tick AT on. The last two bits are taps and count once.
function press(at,bits){
 const view=new DataView(new ArrayBuffer(5))
 view.setUint32(0,at);view.setUint8(4,bits)
 return view.buffer
}
// Anything that is not exactly one of those comes back as null.
function pressed(buffer){
 if(!(buffer instanceof ArrayBuffer)||buffer.byteLength!==5)return null
 const view=new DataView(buffer),bits=view.getUint8(4)
 return bits>63?null:{at:view.getUint32(0),bits}
}
const controls=bits=>({turn:(bits&buttons.right?1:0)-(bits&buttons.left?1:0),brake:!!(bits&buttons.brake),boost:!!(bits&buttons.boost)})

return {version,ticks,tick,buttons,held,picture,develop,press,pressed,controls}
})();
