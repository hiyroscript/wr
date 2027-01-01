// Run with node --test. The rules of a room, and that nobody can get round them.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const {world,visitor,guestRules,items,garage}=require('./room.cjs')

const server=name=>import('../server/'+name+'.mjs')
const wish={title:'Friday night',open:true,size:4,cpus:[],track:'city'}
// A room whose host is here already.
async function open(more={},options={}){
 const {Room,plan}=await server('room'),w=world(),told=[]
 const room=new Room('ABC234',plan({...wish,...more}),{now:w.now,timers:w.timers,announce:info=>told.push(info)})
 const host=visitor(w,room,{key:room.key,address:'1.1.1.1',...options})
 w.run(10)
 const join=more=>{const p=visitor(w,room,{address:'2.2.2.2',...more});w.run(10);return p}
 const say=(p,m)=>{p.say(m);w.run(10+2*(options.slow||0))}
 const ready=(...all)=>all.forEach(p=>say(p,{t:'ready',on:true}))
 return {w,room,host,told,join,say,ready}
}
const cars=p=>p.room.seats.map(s=>s.car),distinct=list=>assert.equal(new Set(list).size,list.length)

test('the server only opens rooms that the form can ask for',async()=>{
 const {plan}=await server('room')
 assert.deepEqual(plan(wish),{title:'Friday night',open:true,size:4,cpus:[],track:'city'})
 assert.equal(plan({...wish,title:'  '}).title,'Race room')
 assert.deepEqual(plan({...wish,name:'Ada',host:'Ada'}),plan(wish))
 assert.deepEqual(plan({...wish,size:2,cpus:[3,0]}).cpus,[3,0])
 for(const bad of [null,7,'x',[],{},{...wish,open:1},{...wish,size:1},{...wish,size:5},{...wish,size:2.5},{...wish,size:'4'},
  {...wish,track:'moon'},{...wish,track:'__proto__'},{...wish,cpus:null},{...wish,cpus:[0]},{...wish,size:3,cpus:[0,0]},{...wish,size:2,cpus:[4]},{...wish,size:2,cpus:[-1]},{...wish,size:2,cpus:['1']},{...wish,size:2,cpus:[1.5]}])assert.equal(plan(bad),null,JSON.stringify(bad))
})

test('titles are plain short text',async()=>{
 const {clean}=await server('room')
 assert.equal(clean('  Ada   Lovelace ',16),'Ada Lovelace')
 assert.equal(clean('a\u0000b\u202ec\u200bd\u2028e\n',16),'abcde')
 assert.equal(clean('\u3164\u200b\u115f',16),'')
 assert.equal(clean('x'.repeat(500),16).length,16)
 assert.equal([...clean('🏎'.repeat(40),16)].length,16)
 assert.equal([...clean('a'+'\u0301'.repeat(50),16).normalize('NFD')].length<=4,true)
 // It may look like markup, because the page only ever treats it as text.
 assert.equal(clean('<b>hi</b>',16),'<b>hi</b>')
 for(const no of [undefined,null,3,{},['a']])assert.equal(clean(no,16),'')
})

test('codes are long, easy to read and not one like the other',async()=>{
 const {newCode,isCode}=await server('room'),codes=Array.from({length:3000},newCode)
 distinct(codes)
 for(const c of codes)assert.match(c,/^[2-9A-HJKMNP-Z]{6}$/)
 assert.ok(codes.every(isCode))
 for(const bad of ['','ABC23','ABC2345','ABCDE0','abc234','ABC23\n',null,['A','B','C','2','3','4']])assert.ok(!isCode(bad))
 // Every letter turns up about as often as any other.
 const counts={};for(const c of codes.join(''))counts[c]=(counts[c]||0)+1
 assert.equal(Object.keys(counts).length,31)
 assert.ok(Math.max(...Object.values(counts))<1.35*Math.min(...Object.values(counts)))
})

test('everybody who joins gets a car of their own, and nobody can take one from somebody else',async()=>{
 const {host,join,say}=await open(),bea=join(),cy=join()
 distinct(cars(host));assert.equal(cars(host).length,3)
 const mine=host.me().car
 say(bea,{t:'car',car:mine})
 assert.equal(host.me().car,mine);assert.notEqual(bea.me().car,mine);distinct(cars(host))
 const free=garage.findIndex((_,i)=>!cars(host).includes(i))
 say(bea,{t:'car',car:free});assert.equal(bea.me().car,free)
 // Two players who want the same one at the same moment: the first one gets it.
 const next=garage.findIndex((_,i)=>!cars(host).includes(i))
 cy.say({t:'car',car:next});say(bea,{t:'car',car:next})
 assert.equal(cy.me().car,next);assert.equal(bea.me().car,free)
 for(const car of [-1,10,1.5,'3',null,'constructor'])say(bea,{t:'car',car})
 assert.equal(bea.me().car,free)
})

test('a CPU gives its car to a player who wants it',async()=>{
 const {host,say}=await open({size:2,cpus:[1,3]}),[cpu]=host.room.cpus,was=host.me().car
 say(host,{t:'car',car:cpu.car})
 assert.equal(host.me().car,cpu.car);assert.equal(host.room.cpus[0].car,was)
 distinct([...cars(host),...host.room.cpus.map(c=>c.car)])
 assert.deepEqual(host.room.cpus.map(c=>c.level),[1,3])
})

test('players go by number, and nobody can choose another name',async()=>{
 const {w,room,host,join,say}=await open(),names=()=>host.room.seats.map(s=>s.name),b=join(),c=join()
 assert.deepEqual(names(),['Player 1','Player 2','Player 3']);assert.equal(c.me().name,'Player 3')
 // Everybody keeps their number, and a newcomer gets the one that is free.
 say(b,{t:'leave'});assert.deepEqual(names(),['Player 1','Player 3'])
 const v=visitor(w,room,{address:'5.5.5.5'});v.say({t:'name',name:'Boss'});w.run(10)
 assert.equal(v.me().name,'Player 2');assert.deepEqual(names(),['Player 1','Player 3','Player 2'])
 const sent=[],x=room.enter({send:m=>sent.push(m),close(){}},'6.6.6.6')
 room.receive(x,JSON.stringify({t:'join',v:guestRules.wire.version,name:'Boss'}))
 assert.ok(!sent.join().includes('Boss'));assert.equal(room.seats[3].name,'Player 4')
})

test('the room is full at the number of players that the host has chosen',async()=>{
 const {host,join}=await open({size:2,cpus:[0,0]}),bea=join(),cy=join()
 assert.equal(bea.bye,null);assert.equal(cy.bye,'full');assert.equal(host.room.seats.length,2)
})

test('the race starts three seconds after the last one has pressed Ready',async()=>{
 const {w,room,host,join,ready,say}=await open()
 // Nobody races alone.
 ready(host);assert.equal(room.phase,'lobby')
 const bea=join(),cy=join()
 ready(bea);assert.equal(room.phase,'lobby')
 ready(cy);assert.equal(room.phase,'countdown');assert.equal(host.room.phase,'countdown')
 // Whoever is ready keeps the car, and may think again.
 const {car}=bea.me(),free=garage.findIndex((_,i)=>!cars(host).includes(i))
 say(bea,{t:'car',car:free});assert.equal(bea.me().car,car)
 w.run(1500);say(bea,{t:'ready',on:false})
 assert.equal(room.phase,'lobby');w.run(5000);assert.equal(room.phase,'lobby')
 say(bea,{t:'car',car:free});assert.equal(bea.me().car,free)
 ready(bea);w.run(2900);assert.equal(room.phase,'countdown');w.run(200);assert.equal(room.phase,'race')
 // Everybody is on the grid with the car that they have chosen and under their name.
 for(const p of [host,bea,cy]){
  const mine=p.card.cars[p.card.you]
  assert.equal(mine.name,p.me().name);assert.equal(mine.model,p.me().car);assert.equal(p.card.cars.length,3)
 }
 distinct([host,bea,cy].map(p=>p.card.you))
})

test('a newcomer stops the countdown',async()=>{
 const {room,host,join,ready}=await open(),bea=join()
 ready(host,bea);assert.equal(room.phase,'countdown')
 const cy=join();assert.equal(room.phase,'lobby')
 ready(cy);assert.equal(room.phase,'countdown')
})

test('only the host can remove somebody, who then cannot come back',async()=>{
 const {host,join,say}=await open(),bea=join({address:'2.2.2.2'}),cy=join({address:'3.3.3.3'})
 say(bea,{t:'kick',id:cy.id});say(bea,{t:'kick',id:host.id});assert.equal(host.room.seats.length,3)
 say(host,{t:'kick',id:host.id});say(host,{t:'kick',id:'nobody'});assert.equal(host.room.seats.length,3)
 say(host,{t:'kick',id:bea.id})
 assert.equal(bea.bye,'kicked');assert.equal(host.room.seats.length,2)
 assert.equal(join({address:'2.2.2.2'}).bye,'kicked')
 assert.equal(join({key:bea.key,address:'2.2.2.2'}).bye,'kicked')
 assert.equal(join({address:'4.4.4.4'}).bye,null)
 // Whoever shares the address of the host does not lock the whole house out.
 const sib=join({address:'1.1.1.1'});say(host,{t:'kick',id:sib.id});assert.equal(sib.bye,'kicked');assert.equal(join({address:'1.1.1.1'}).bye,null)
})

test('when the host leaves, the next player is the host, and the last one turns off the light',async()=>{
 const {room,host,join,say,told}=await open(),bea=join()
 say(host,{t:'leave'})
 assert.equal(host.bye,'left');assert.ok(bea.me().host)
 say(bea,{t:'leave'})
 assert.ok(room.over);assert.equal(told.at(-1),null)
})

test('a seat waits for a player whose connection has dropped, and only for the one with the key',async()=>{
 const {w,host,join}=await open({size:2}),bea=join(),{key,id}=bea,{car}=bea.me()
 bea.cut();w.run(10)
 assert.equal(host.room.seats[1].here,false)
 assert.equal(join({key:'0'.repeat(32)}).bye,'full')
 const again=join({key})
 assert.equal(again.id,id);assert.deepEqual(again.me(),{...host.room.seats[1]});assert.equal(again.me().car,car);assert.equal(again.me().name,'Player 2')
 // A second window takes the seat over from the first.
 const other=join({key});assert.equal(again.bye,'elsewhere');assert.equal(other.id,id)
 other.cut();w.run(160e3)
 assert.equal(host.room.seats.length,1)
})

test('nobody waits for a player who is not there',async()=>{
 const {w,room,host,join,ready}=await open(),bea=join(),cy=join()
 ready(host,bea);assert.equal(room.phase,'lobby')
 cy.cut();w.run(10);assert.equal(room.phase,'countdown')
})

test('what makes no sense ends the connection, and never the room',async()=>{
 const bad=['{','null','7','"x"','[]','x'.repeat(513),new ArrayBuffer(4),new ArrayBuffer(6),new ArrayBuffer(0)]
 for(const m of bad){
  const {w,room,host,join}=await open(),eve=join()
  eve.say(m);w.run(10)
  if(m==='[]')assert.equal(eve.bye,null)
  else assert.ok(['nonsense','flood'].includes(eve.bye),String(m))
  assert.ok(!room.over&&host.me())
 }
 const {w,host,join}=await open(),eve=join()
 for(let i=0;i<500;i++)eve.say({t:'hi'})
 w.run(10);assert.equal(eve.bye,'flood');assert.equal(host.bye,null)
 // Nothing that comes before joining does anything.
 const {room}=await open(),sent=[],v=room.enter({send:m=>sent.push(m),close(){}},'9.9.9.9')
 for(const m of [{t:'ready',on:true},{t:'kick',id:room.seats[0].id},{t:'car',car:1},{t:'leave'}])room.receive(v,JSON.stringify(m))
 assert.deepEqual(sent,[]);assert.equal(room.seats.length,1)
 room.receive(v,JSON.stringify({t:'join',v:999}));assert.match(sent[0],/version/)
})

test('nobody learns the keys, the addresses or the race of the others',async()=>{
 const {w,room,host,join,ready}=await open(),bea=join({address:'2.2.2.2'})
 ready(host,bea);w.run(6000)
 const heard=JSON.stringify(bea.heard)
 assert.ok(room.race)
 for(const secret of [host.key,room.key,'1.1.1.1','2.2.2.2'])assert.ok(!heard.includes(secret))
 assert.equal(heard.split(bea.key).length,2)
 assert.ok(!/seed|mind|units/.test(heard))
})

test('strangers only hear of public rooms, and only what they may know',async()=>{
 const {told,join,say}=await open()
 assert.deepEqual(Object.keys(told[0]).sort(),['code','cpus','players','racing','size','title','track'])
 assert.equal(told.at(-1).players,1)
 const bea=join();assert.equal(told.at(-1).players,2)
 say(bea,{t:'leave'});assert.equal(told.at(-1).players,1)
 const secret=await open({open:false})
 secret.join();secret.w.run(60e3)
 assert.ok(secret.told.length===0)
})

test('an empty room closes',async()=>{
 const {Room,plan}=await server('room'),w=world()
 const empty=new Room('ABC234',plan(wish),{now:w.now,timers:w.timers})
 w.run(160e3);assert.ok(empty.over)
})

test('a room where nobody does anything says so after four minutes and closes after five',async()=>{
 const {w,room,host,join,say}=await open(),bea=join()
 w.run(235e3);assert.equal(host.room.closing,0)
 w.run(10e3);assert.ok(host.room.closing>50e3&&host.room.closing<=60e3);assert.equal(bea.room.closing>0,true)
 // One of them is still there. It starts again from the beginning.
 say(bea,{t:'awake'});assert.equal(host.room.closing,0)
 w.run(235e3);assert.equal(host.room.closing,0);assert.ok(!room.over)
 w.run(10e3);say(host,{t:'car',car:garage.findIndex((_,i)=>!cars(host).includes(i))});assert.equal(bea.room.closing,0)
 w.run(299e3);assert.ok(!room.over);w.run(4e3)
 assert.ok(room.over);assert.equal(host.bye,'closed');assert.equal(bea.bye,'closed')
})

// Two players and two CPUs who are on their way.
async function racing(more={},options={}){
 const o=await open({size:2,cpus:[1,1],...more},options),bea=o.join(options)
 o.w.run(600)
 o.ready(o.host,bea);o.w.run(9000);assert.equal(o.room.phase,'race');assert.ok(o.room.race.time>.5)
 return {...o,bea,driver:p=>o.room.driver(o.room.seats.find(s=>s.id===p.id))}
}

test('a picture of the race keeps the secrets of the others to itself',async()=>{
 const {wire,race:{newMeet}}=guestRules,drivers=[0,3,5].map(i=>({model:i,hitbox:garage[i].hitbox,ultimate:garage[i].ultimate}))
 const r=newMeet({circuit:'city',seed:7,time:4,...items,drivers}),copy=newMeet({circuit:'city',seed:0,guest:true,time:0,...items,drivers})
 const [a,b,c]=r.cars;copy.player=copy.cars[0]
 Object.assign(a,{item:'sign',fuel:.5,ultimateAt:20,s:100.123456789,canTeleport:false})
 Object.assign(b,{item:'chaser',fuel:.25,ultimateAt:30,canTeleport:true,armed:true,itemAt:3});b.hands={turn:1,brake:false,boost:true};c.hands={turn:-1,brake:true,boost:false}
 const sent=wire.picture(r,a,99,12.5),{at,spare}=wire.develop(copy,sent)
 assert.equal(at,99);assert.equal(spare,12.5)
 assert.equal(copy.cars[0].s,a.s);assert.equal(copy.cars[0].item,'sign');assert.equal(copy.cars[0].fuel,.5)
 // The very same bytes, whatever the others have up their sleeves.
 Object.assign(b,{item:null,fuel:1,ultimateAt:60,canTeleport:false,armed:false,itemAt:-9,spent:true});b.hands.boost=false
 assert.deepEqual(new Uint8Array(wire.picture(r,a,99,12.5)),new Uint8Array(sent))
 assert.equal(copy.cars[1].item,null);assert.equal(copy.cars[1].fuel,1);assert.ok(!copy.cars[1].canTeleport&&!copy.cars[1].armed)
})

test('a hit on the shield reaches its driver once, and a missile that hits is not lost',async()=>{
 const {wire,race:{newMeet}}=guestRules,drivers=[2,6].map(i=>({model:i,hitbox:garage[i].hitbox,ultimate:garage[i].ultimate}))
 const r=newMeet({circuit:'city',seed:7,time:4,...items,drivers}),copy=newMeet({circuit:'city',seed:0,guest:true,time:0,...items,drivers}),[a,b]=r.cars
 copy.player=copy.cars[0]
 const mine=copy.player,hear=()=>wire.develop(copy,wire.picture(r,a,1,0))
 hear();assert.equal(mine.shieldHitAt,undefined)
 a.shieldHitAt=3.5;hear();assert.equal(mine.shieldHitAt,3.5)
 // We have seen the next one come before the server tells us about it, a little earlier than it was.
 mine.shieldHitAt=5;hear();assert.equal(mine.shieldHitAt,5)
 a.shieldHitAt=5.05;hear();assert.equal(mine.shieldHitAt,5)
 a.shieldHitAt=6;hear();assert.equal(mine.shieldHitAt,6)
 b.shieldHitAt=6.5;hear();assert.ok(!('shieldHitAt' in copy.cars[1]))
 const missile={owner:b,target:a,way:1,seen:4,s:10,home:10,x:0,y:2,v:50,heading:0,pitch:0,flown:0,since:4,end:0,burst:0,due:0,line:null,misses:0,called:true,kick:0,blastSpeed:0}
 r.missiles=[missile];hear();const [shot]=copy.missiles;assert.ok(!shot.hit)
 r.missiles=[];a.respawnAt=9;hear();assert.ok(shot.hit);assert.equal(copy.missiles.length,0)
})

test('the page’s copy of the race stays with the one on the server in spite of the distance',async()=>{
 const {road}=guestRules.race
 const drives=r=>{const c=r.player,t=road(c.s),off=c.x+.5*c.v*Math.sin(c.course-t.angle);return {turn:Math.abs(off)>1?-Math.sign(off):0,boost:r.time>1&&!c.spent}}
 const {w,room,host,driver}=await racing({},{slow:60,rough:10,drives}),wrong=[],late=[],{receive}=host.net
 host.net.receive=(b,t)=>{const c=host.net.race.player,{off}=host.net.state,s=c.s+off.get(c).s,x=c.x+off.get(c).x;receive(b,t);wrong.push(Math.hypot(c.s-s,c.x-x))}
 const {press}=room;room.press=(v,d)=>{press.call(room,v,d);if(v===host.visit)late.push(driver(host).spare)}
 w.run(15e3)
 assert.ok(wrong.length>200);assert.ok(driver(host).car.s>300)
 wrong.sort((a,b)=>a-b);assert.ok(wrong[Math.floor(.95*wrong.length)]<.05,'95% of the corrections are below 5 cm, not '+wrong[Math.floor(.95*wrong.length)])
 assert.ok(late.filter(s=>s<0).length<=.02*late.length,'the buttons are there in time')
})

test('no message makes a car faster, moves it or changes the race of somebody else',async()=>{
 const {w,room,host,bea,driver}=await racing(),{topSpeed}=guestRules.race,{press,buttons}=guestRules.wire,mine=driver(bea),theirs=driver(host)
 const before=theirs.car.s
 // Orders for a car that the server does not know of.
 for(const m of [{t:'race',s:9999},{t:'move',s:9999,x:0},{t:'finish',time:1},{t:'car',car:4},{t:'ready',on:true},{t:'item',item:'chaser'},{t:'state',fuel:1}]){bea.say(m);w.run(20)}
 assert.ok(mine.car.s<200);assert.equal(bea.bye,null);assert.ok(theirs.car.s>=before)
 // Ticks far in the future or the past change nothing either: they count from now on.
 for(const at of [0,2**32-1]){bea.say(press(at,buttons.boost));w.run(50)}
 w.run(3000);assert.ok(mine.queue.length<4);assert.ok(mine.car.v<=topSpeed*1.11)
 // The ultimate is not charged and there is no item, however often they press.
 const {ultimateStart}=mine.car
 for(let i=0;i<20;i++){bea.say(press(room.tick,buttons.ultimate|buttons.item));w.run(50)}
 assert.equal(mine.car.ultimateStart,ultimateStart);assert.ok(!room.race.chaser||room.race.chaser.by!==mine.car)
 // Too many at once, or one with unknown buttons, is the end of it.
 bea.say(press(room.tick,64));w.run(20)
 assert.equal(bea.bye,'nonsense');assert.equal(host.bye,null)
})

test('a CPU takes over for a player who drops out and hands the car back',async()=>{
 const {w,room,host,bea,driver}=await racing(),d=driver(bea)
 assert.ok(!d.car.mind)
 bea.cut();w.run(100);assert.ok(d.car.mind);const at=d.car.s
 w.run(3000);assert.ok(d.car.s>at)
 const again=visitor(w,room,{key:bea.key,address:'2.2.2.2'});w.run(200)
 assert.equal(again.card.you,bea.card.you);assert.ok(!d.car.mind);assert.equal(room.phase,'race')
 // Somebody who leaves for good leaves the car to the computer.
 again.say({t:'leave'});w.run(100);assert.ok(d.car.mind);assert.equal(host.room.seats.length,1);assert.equal(room.phase,'race')
})

test('a race that nobody drives closes as well',async()=>{
 let hands=0
 const {w,room,host,bea}=await racing({},{drives:()=>({turn:hands})})
 // The race is over before that on its own if somebody gets round, so keep them from it.
 const back=w.timers.setInterval(()=>{for(const d of room.drivers||[])d.car.s=Math.min(d.car.s,900)},1000)
 w.run(225e3);assert.equal(room.phase,'race');assert.equal(host.room.closing,0)
 w.run(12e3);assert.ok(host.room.closing>0&&bea.room.closing>0);assert.equal(host.bye,null)
 hands=1;w.run(200);assert.equal(host.room.closing,0)
 w.run(290e3);assert.ok(!room.over&&host.room.closing>0);w.run(15e3)
 assert.ok(room.over);assert.equal(host.bye,'closed');w.timers.clearInterval(back)
})

test('whoever joins during a race is in the next one',async()=>{
 const {w,room,host,join,ready}=await open({size:3}),bea=join()
 ready(host,bea);w.run(6000)
 const cy=join();assert.equal(cy.card,null);assert.equal(cy.me().racing,false);assert.equal(host.me().racing,true)
 // They may already choose, and their Ready does not disturb anybody.
 cy.say({t:'ready',on:true});w.run(20);assert.equal(cy.me().ready,true);assert.equal(room.phase,'race')
})

test('the results are the same for everybody, and then it is back to the room',async()=>{
 const {w,room,host,bea}=await racing(),{laps,lapLength}=guestRules.race,r=room.race
 const place=(p,left)=>room.driver(room.seats.find(s=>s.id===p.id)).car.s=laps*lapLength-left
 place(bea,40);place(host,120)
 assert.ok(w.run(20e3,()=>bea.standings?.list.some(q=>q.time!==null)))
 w.run(100)
 assert.ok(bea.net.race.done&&bea.net.race.won);assert.equal(bea.net.race.place,1)
 assert.ok(w.run(40e3,()=>room.phase==='podium'));w.run(100)
 assert.deepEqual(host.standings,bea.standings);assert.ok(host.standings.final)
 distinct(host.standings.list.map(q=>q.place))
 const mine=host.standings.list.find(q=>q.car===host.card.you)
 assert.ok(host.net.race.done);assert.equal(host.net.race.place,mine.place);assert.ok(mine.time>0)
 // The clock on the page and the one in the list agree.
 assert.equal(host.net.race.clock,mine.time)
 w.run(10e3)
 assert.equal(room.phase,'lobby');assert.equal(host.room.phase,'lobby');assert.ok(host.room.seats.every(s=>!s.ready&&!s.racing))
 assert.notEqual(room.race,r)
})

test('the last one has half a minute once the first player is home',async()=>{
 const {w,room,host,bea}=await racing(),{laps,lapLength}=guestRules.race
 room.driver(room.seats.find(s=>s.id===bea.id)).car.s=laps*lapLength-40
 assert.ok(w.run(20e3,()=>room.first>0));w.run(29e3);assert.equal(room.phase,'race')
 w.run(1500);assert.equal(room.phase,'podium');w.run(50)
 assert.equal(host.standings.list.find(q=>q.car===host.card.you).time,null)
 assert.ok(host.net.race.done&&host.net.race.retired)
})

test('two rooms in one machine do not mix up their circuits',async()=>{
 const one=await racing({track:'city',cpus:[3,3]}),two=await racing({track:'kumo',cpus:[3,3]})
 for(let i=0;i<40;i++){one.w.run(250);two.w.run(250)}
 const alone=await racing({track:'city',cpus:[3,3]})
 alone.w.run(10e3)
 const best=o=>Math.max(...o.room.drivers.filter(d=>d.cpu).map(d=>d.car.s))
 assert.ok(Math.abs(best(one)-best(alone))<40);assert.ok(best(one)>250&&best(two)>250)
})

test('the list forgets silent rooms, and counts how often an address knocks',async()=>{
 const {Lobby}=await server('lobby')
 let now=0
 const lobby=new Lobby(()=>now),info=n=>({code:n,players:1,size:4,racing:false})
 lobby.announce('A',info('A'));now=30e3;lobby.announce('B',info('B'));assert.deepEqual(lobby.list().map(r=>r.code),['B','A'])
 now=50e3;assert.deepEqual(lobby.list().map(r=>r.code),['B']);lobby.announce('B',null);assert.deepEqual(lobby.list(),[])
 // Rooms with a place come first.
 lobby.announce('F',{...info('F'),players:4});lobby.announce('G',info('G'));lobby.announce('R',{...info('R'),racing:true});assert.equal(lobby.list()[0].code,'G')
 const times=(address,what)=>{let n=0;while(n<500&&lobby.admit(address,what))n++;return n}
 assert.equal(times('1.1.1.1','create'),6);assert.equal(times('2.2.2.2','create'),6)
 assert.equal(times('1.1.1.1','miss'),12);assert.ok(!lobby.admit('1.1.1.1','miss',true));assert.ok(lobby.admit('2.2.2.2','miss',true))
 now+=61e3;assert.ok(lobby.admit('1.1.1.1','create'));assert.ok(!lobby.admit('1.1.1.1','miss',true));now+=600e3;assert.ok(lobby.admit('1.1.1.1','miss',true))
})

test('the list of rooms outlives the sleep of its machine, and addresses are never stored',async()=>{
 const {Lobby}=await server('lobby'),saved=new Map()
 let now=0
 const info=n=>({code:n,players:1,size:4,racing:false}),wake=()=>new Lobby(()=>now,saved)
 const first=wake();first.announce('A',info('A'));first.announce('B',info('B'));first.announce('B',null);first.admit('1.1.1.1','miss')
 assert.ok(!JSON.stringify([...saved]).includes('1.1.1.1'))
 now=15e3;assert.deepEqual(wake().list(),[info('A')])
 // What went away in the meantime does not stay on the disk.
 now=60e3;assert.deepEqual(wake().list(),[]);assert.equal(saved.size,0)
})

// The part that runs on Cloudflare, with stand-ins for what only exists there.
async function worker(){
 const {registerHooks}=require('node:module')
 const hooks=registerHooks({resolve:(name,context,next)=>name==='cloudflare:workers'?{url:'data:text/javascript,export class DurableObject{}',shortCircuit:true}:next(name,context)})
 try{return (await server('worker')).default}finally{hooks.deregister()}
}
test('once the free plan has used up its day, the server says that it is under maintenance',async t=>{
 const {fetch}=await worker(),page='https://example.org',spent=()=>{throw Error('Exceeded allowed duration in Durable Objects free tier.')}
 t.mock.method(console,'error',()=>{})
 const fine={list:async()=>[],admit:async()=>true},env=(lobby,room)=>({LOBBY:{idFromName:n=>n,get:()=>lobby},ROOM:{idFromName:n=>n,get:()=>room},ORIGINS:''})
 const call=(path,more,e)=>fetch(new Request(page+path,{...more,headers:{Origin:page,...more.headers}}),e)
 const post={method:'POST',body:JSON.stringify(wish),headers:{'Content-Type':'application/json','Content-Length':'90'}}
 for(const [path,more,e] of [['/api/rooms',{},env({list:spent,admit:spent})],['/api/rooms',post,env({...fine,admit:spent})],['/api/rooms',post,env(fine,{create:spent})]]){
  const answer=await call(path,more,e)
  assert.equal(answer.status,503);assert.deepEqual(await answer.json(),{why:'maintenance'});assert.equal(answer.headers.get('Access-Control-Allow-Origin'),page)
 }
 assert.deepEqual(await (await call('/api/rooms',{},env(fine))).json(),{rooms:[]})
 // The same on the line to a room, where the reason comes as a message.
 const said=[],{Response:Real}=globalThis
 globalThis.WebSocketPair=function(){return [{},{accept(){},send:m=>said.push(JSON.parse(m)),close(){}}]}
 globalThis.Response=function(body,options){return options.status===101?options:new Real(body,options)}
 try{
  const line=new Request(page+'/api/rooms/ABC234',{headers:{Origin:page}}),headers=new Map([['Origin',page],['Upgrade','websocket']])
  const answer=await fetch({url:line.url,method:'GET',headers},env(fine,{fetch:spent}))
  assert.equal(answer.status,101);assert.deepEqual(said,[{t:'bye',why:'maintenance'}])
 }finally{globalThis.Response=Real;delete globalThis.WebSocketPair}
 // Somebody else's page is turned away and can read why.
 const other=await fetch(new Request(page+'/api/rooms',{headers:{Origin:'https://evil.example'}}),env(fine))
 assert.equal(other.status,403);assert.deepEqual(await other.json(),{why:'origin'})
})

test('the server knows the same cars as the page',async()=>{
 const {cars,things}=await server('garage'),measured=require('../server/measure.cjs')
 assert.deepEqual(JSON.parse(JSON.stringify(measured)),{cars,things},'run node server/measure.cjs')
 assert.deepEqual(Object.keys(things).sort(),Object.keys(items).sort())
})

test('only the page itself is public, not the server or its tools',()=>{
 const text=readFileSync(join(__dirname,'../.assetsignore'),'utf8').split('\n').filter(l=>l&&!l.startsWith('#'))
 assert.deepEqual(text,['*','!/index.html','!/css','!/css/**','!/js','!/js/**'])
})
