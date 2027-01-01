'use strict'
// Everything about online play that is not the race: the list of rooms, a new room, and the room
// itself, where everybody picks a car on the wheel and presses Ready. The title of a room is all that
// players can type, and it only ever goes on the page as text.
modules.rooms=(()=>{
const {address,rooms,create,connect,follow}=modules.online
const {clamp,intelligence}=modules.race
const el=id=>document.getElementById(id)
const powers={
 fire:['Fire','Burn for 15 seconds. Every rival who touches you explodes.'],
 teleport:['Warp','Tap again to jump 30 metres ahead, right into whoever is there.'],
 bloom:['Bloom','Flowers cover the view of every rival in your pink circle.'],
 shield:['Shield','A green shield that rivals bounce off. Nothing can harm you.'],
 ghost:['Ghost','Drive right through everybody. Whoever you are inside at the end explodes.'],
 autopilot:['Autopilot','The car drives itself, perfectly and up to 15% faster.'],
 oil:['Oil','Leak three puddles. They swap left and right for whoever drives on one.'],
 drain:['Drain','Steal ultimate time from every rival in your brown circle.'],
 missile:['Missile','Tap again to call in a missile on the next car ahead.'],
 sword:['Sword','Plant a sword ahead of a rival. It turns their own ultimate against them.']
}
const reasons={
 missing:'There is no room with this code.',full:'This room is full.',busy:'That was a bit much. Wait a minute and try again.',
 kicked:'The host has removed you from the room.',version:'There is a new version of the game. Reload the page to play online.',
 closed:'The room has closed because nobody did anything for five minutes.',elsewhere:'You have joined this room in another window.',
 down:'The server cannot be reached. Check your connection and try again.',origin:'This page may not use the server.',
 maintenance:'Servers are under maintenance.'
}
const why=code=>reasons[code]||'The connection to the room was lost.'
const title=name=>name.replace(/(^|[ -])\w/g,c=>c.toUpperCase())
const circuits={city:'City Grand Prix',kumo:'Kumo'}
const icons={crown:'M3 7.5 7.5 11 12 4l4.5 7L21 7.5 19 19H5z',cross:'✕'}
const make=(tag,props={},...inside)=>{const e=Object.assign(document.createElement(tag),props);e.append(...inside);return e}
const setText=(e,text)=>{if(e.textContent!==text)e.textContent=text}

// VIEW paints, and GAME takes over for the race, see js/game.js.
function open({view,garage,items,game}){
 const sheets=['rooms','founding','lobby'].map(el),n=garage.length
 const calm=matchMedia('(prefers-reduced-motion: reduce)'),upright=matchMedia('(max-aspect-ratio:1/1)')
 let screen=null,link=null,room=null,me=null,guest=null,card=null,cards=false,joining=false,attempt=0,lost=false,verdict='',leftAt=-1e9,ending=0

 function show(next){
  screen=next
  sheets.forEach(s=>s.hidden=s.id!==next)
  if(next==='rooms'){refresh();el('found').focus({preventScroll:true})}
  if(next!=='lobby')cancelAnimationFrame(drawing)
 }
 const say=(id,text='',bad=false)=>{setText(el(id),text);el(id).classList.toggle('bad',bad)}

 function enter(){say('roomsNote');show('rooms')}

 // The rooms. The list is as old as the last look at it, which is when this screen opens or when somebody
 // presses Refresh. Every look counts towards what the server may do in a day.
 let list=null,looking=false
 function refresh(){
  if(looking||screen!=='rooms')return
  looking=true;el('refresh').setAttribute('aria-disabled','true');el('refresh').classList.add('busy')
  if(!list)paintBoard()
  const rest=performance.now()+2000,done=(got,trouble)=>{
   list=got;if(screen==='rooms')paintBoard(trouble)
   el('refresh').classList.remove('busy')
   setTimeout(()=>{looking=false;el('refresh').removeAttribute('aria-disabled')},rest-performance.now())
  }
  // A room that we have just left takes a moment to go.
  setTimeout(()=>rooms().then(got=>done(got),error=>done(null,why(error.message))),performance.now()-leftAt<1000?600:0)
 }
 el('refresh').addEventListener('click',refresh)
 function paintBoard(trouble){
  const focused=document.activeElement?.dataset?.code
  el('board').replaceChildren(...(list||[]).map(r=>{
   const full=r.players>=r.size,b=make('button',{type:'button',disabled:full||joining},
    make('strong',{textContent:r.title}),make('small',{textContent:[circuits[r.track],...r.cpus?[r.cpus+(r.cpus>1?' CPUs':' CPU')]:[]].join(' · ')}),
    make('em',{textContent:r.players+'/'+r.size}),make('i',{textContent:full?'Full':r.racing?'Racing':'Join'}))
   b.dataset.code=r.code
   b.addEventListener('click',()=>join(r.code))
   return make('li',{},b)
  }))
  if(focused)[...el('board').querySelectorAll('button')].find(b=>b.dataset.code===focused)?.focus({preventScroll:true})
  say('boardNote',trouble||(list?list.length?'':'Nobody has a public room open right now. Create one, and everybody can see it here.':'Looking for rooms…'),!!trouble)
 }
 el('found').addEventListener('click',()=>{
  if(joining)return
  el('title').value='';say('foundingNote')
  if(!cards){for(const track of ['city','kumo'])view.preview(el(track+'Card'),track);cards=true}
  describe();show('founding')
 })
 // Codes are read out and typed in by hand, so be generous about spaces, dashes and small letters.
 const plainCode=text=>text.toUpperCase().replace(/[^A-Z0-9]/g,'')
 el('knock').addEventListener('submit',e=>{
  e.preventDefault()
  const code=plainCode(el('code').value)
  if(code.length!==6)return say('roomsNote','A code has six letters and digits.',true)
  join(code)
 })

 // A new room. There are four places on the grid, and CPUs can have those that are not for players.
 const chosen=group=>document.querySelector('#founding input[name='+group+']:checked').value
 const levels=[]
 function describe(){
  const size=Number(chosen('size')),free=4-size
  say('openNote',chosen('open')==='public'?'Everybody can find the room in the list.':'Only who has the code can get in. The room is not in the list.')
  const crew=el('crew')
  while(crew.children.length>free)crew.lastChild.remove()
  while(crew.children.length<free){
   const i=crew.children.length,choices=['Off',...intelligence.map(l=>l.name)]
   crew.append(make('fieldset',{},make('legend',{textContent:'CPU '+(i+1)}),make('div',{className:'segments'},...choices.map((text,k)=>{
    const input=make('input',{type:'radio',name:'cpu'+i,value:String(k-1),checked:(levels[i]??-1)===k-1})
    input.addEventListener('change',()=>levels[i]=k-1)
    return make('label',{},input,make('span',{textContent:text}))
   }))))
  }
  say('crewNote',free?'CPUs fill the places that are not for players.':'With fewer players, CPUs can join in.')
 }
 for(const group of ['open','size'])el(group).addEventListener('change',describe)
 el('founding').addEventListener('submit',e=>{
  e.preventDefault()
  if(joining)return
  const size=Number(chosen('size')),cpus=Array.from({length:4-size},(_,i)=>levels[i]??-1).filter(level=>level>=0)
  busy(true);say('foundingNote','Creating the room…')
  const mine=++attempt
  create({title:el('title').value,open:chosen('open')==='public',size,cpus,track:chosen('circuit')}).then(made=>{
   if(mine===attempt)go(made,'foundingNote')
  },error=>{if(mine===attempt){busy(false);say('foundingNote',why(error.message),true)}})
 })
 function busy(on){joining=on;el('foundOk').disabled=el('join').disabled=el('found').disabled=on}

 // In and out of a room.
 function join(code){
  if(joining)return
  busy(true);say('roomsNote','Joining…')
  go({code},'roomsNote')
 }
 function go({code,key},note){
  link=connect({code,key},m=>{
   if(m instanceof ArrayBuffer)return guest?.receive(m,performance.now())
   if(m.t==='hello')me=m.you
   else if(m.t==='room')arrive(m)
   else if(m.t==='race')start(m)
   else if(m.t==='standings'&&guest){
    guest.settle(m);paintStandings(m)
    if(guest.race.done)game.settled()
   }
   else if(m.t==='lost'){lost=true;paintNote();trouble();paintIdle()}
   else if(m.t==='bye'){
    const inside=!!room
    away()
    if(inside){show('rooms');say('roomsNote',why(m.why),true)}
    else{busy(false);say(note,why(m.why),true);if(screen==='rooms')refresh()}
   }
  })
 }
 // Forget the room, whoever has ended it.
 function away(){
  link=room=me=null;lost=false;attempt++;leftAt=performance.now();trouble();paintIdle()
  if(guest){guest=card=null;game.home()}
  busy(false)
 }
 function leave(){
  link?.leave();away()
  say('roomsNote');show('rooms')
 }
 const trouble=()=>el('trouble').hidden=!(lost&&guest)
 // Nobody has done anything for so long that the room is about to close, whether there is a race or not.
 function paintIdle(){
  clearTimeout(ending)
  const closing=room?.closing>0&&!lost
  el('idle').hidden=!closing
  if(!closing)return
  const left=Math.max(0,Math.ceil((room.closing-(performance.now()-room.at))/1000))
  setText(el('idleLeft'),Math.floor(left/60)+':'+String(left%60).padStart(2,'0'))
  ending=setTimeout(paintIdle,250)
 }
 el('awake').addEventListener('click',()=>link?.say({t:'awake'}))
 function arrive(m){
  const first=!room
  room=m;room.at=performance.now();lost=false;trouble();paintIdle()
  const mine=m.seats.find(s=>s.id===me)
  if(!mine)return
  // Back from a race.
  if(guest&&m.phase!=='race'&&m.phase!=='podium'){guest=card=null;game.home();show('lobby')}
  if(first){
   busy(false);pos=aim=mine.car;el('copyNote').textContent='CODE'
   show('lobby');el('wheel').focus({preventScroll:true,focusVisible:false})
   // Build the circuit while there is time.
   setTimeout(()=>{if(room)view.prepare(room.track)},500)
  }
  if(!guest){paintLobby();if(screen==='lobby')animate()}
 }
 function start(m){
  if(!link)return
  card=m;guest=follow(m,{garage,items,say:link.say})
  el('standings').replaceChildren();el('standings').hidden=true
  show(null)
  game.enter(guest,m.track)
 }
 const clock=secs=>{const t=Math.floor(secs*100+1e-4),pad=x=>String(x).padStart(2,'0');return pad(Math.floor(t/6000))+':'+pad(Math.floor(t/100)%60)+'.'+pad(t%100)}
 function paintStandings({list,final}){
  // They are on the page once we have finished as well.
  el('standings').hidden=!guest.race.done
  el('standings').replaceChildren(...list.map(q=>{
   const li=make('li',{className:q.car===card.you?'me':''},make('b',{textContent:q.place}),make('span',{textContent:card.cars[q.car].name}),make('time',{textContent:q.time!==null?clock(q.time):final?'—':'racing'}))
   return li
  }))
  verdict=final?'Back to the room in a moment':'Waiting for the others to finish'
 }

 // The room itself.
 const mine=()=>room?.seats.find(s=>s.id===me),everybody=()=>[...room.seats,...room.cpus.map((c,i)=>({...c,name:'CPU '+(i+1),cpu:true}))]
 const owner=car=>room.seats.find(s=>s.car===car&&s.id!==me)
 function paintLobby(){
  const s=mine()
  setText(el('lobbyTitle'),room.title);setText(el('lobbyTrack'),circuits[room.track]);setText(el('lobbyCode'),room.code)
  el('ready').setAttribute('aria-pressed',String(s.ready));setText(el('readyText'),s.ready?'Ready ✓':'Ready')
  el('ready').disabled=s.racing||room.phase==='podium'
  el('wheel').classList.toggle('locked',s.ready)
  el('wheel').setAttribute('aria-disabled',String(s.ready))
  tiles.forEach((t,i)=>{
   const o=owner(i)
   t.classList.toggle('taken',!!o);setText(t.querySelector('i'),o?o.name:'')
   t.classList.toggle('on',s.car===i);t.setAttribute('aria-selected',String(s.car===i));t.setAttribute('aria-disabled',String(!!o))
   t.setAttribute('aria-label',title(garage[i].name)+(o?', taken by '+o.name:''))
  })
  paintAbout();paintNote();paintPlates()
 }
 function paintNote(){
  if(!room||screen!=='lobby')return
  const note=el('lobbyNote'),here=room.seats.filter(s=>s.here),s=mine(),left=room.phase==='countdown'?Math.ceil((room.left-(performance.now()-room.at))/1000):0
  note.classList.toggle('soon',room.phase==='countdown'&&!lost)
  setText(note,lost?'Connection lost. Trying to get back…':room.phase==='countdown'?'Race starts in '+Math.max(1,left):room.phase!=='lobby'?'A race is on. You are in the next one.'
   :here.length<2?'Waiting for another player. Give them the code.':s.ready?'Waiting for '+waiting(here.filter(q=>!q.ready)):'Press Ready when you are set.')
 }
 const waiting=l=>l.length===1?l[0].name:l.length+' players'
 function paintAbout(){
  const i=(Math.round(aim)%n+n)%n,o=owner(i),[power,text]=powers[garage[i].ultimate]
  setText(el('aboutName'),title(garage[i].name));setText(el('aboutPower'),o?'TAKEN':power.toUpperCase());setText(el('aboutText'),o?o.name+' drives this car. Pick another one.':text)
  el('about').classList.toggle('taken',!!o);wheel.setAttribute('aria-activedescendant','car'+i)
 }

 // The wheel. POS is the car at the front of it, which can be between two of them or several turns
 // on, and AIM is where it is going. There it stops and the car is ours, if nobody else has it.
 const wheel=el('wheel'),between=17.5
 const tiles=garage.map((car,i)=>{
  const canvas=make('canvas',{width:400,height:276}),t=make('div',{className:'tile'},make('div',{},canvas),make('i'))
  t.id='car'+i;t.setAttribute('role','option')
  el('tiles').append(t)
  return t
 })
 let painted=false,pos=0,aim=0,drag=null,picked=0
 function paintWheel(){
  if(!painted){painted=true;tiles.forEach((t,i)=>view.portrait(t.querySelector('canvas'),i,{turn:Math.PI-.62,distance:8.1}))}
  const tile=tiles[0].offsetWidth,radius=tile*2.55
  tiles.forEach((t,i)=>{
   // The shorter way round from the front.
   const away=((i-pos)%n+n*1.5)%n-n/2,a=away*between*Math.PI/180,near=Math.max(0,1-Math.abs(away)),size=.8+.34*near-.03*Math.min(4,Math.abs(away))
   t.style.transform='translate('+(tile*(.8+.16*near)-radius*(1-Math.cos(a)))+'px,'+radius*Math.sin(a)+'px) rotate('+a*.55+'rad) scale('+size+')'
   t.style.zIndex=String(20-Math.round(Math.abs(away)*2));t.style.visibility=Math.abs(a)>1.5?'hidden':'visible'
  })
  wheel.style.setProperty('--turn',-pos*between+'deg')
 }
 const locked=()=>!room||mine().ready||mine().racing
 function spin(to){
  if(locked())return
  aim=to;picked=performance.now();paintAbout();animate()
 }
 function pick(){
  picked=0
  const car=(Math.round(aim)%n+n)%n
  if(!locked()&&car!==mine().car&&!owner(car))link.say({t:'car',car})
 }
 wheel.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag||locked())return
  wheel.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,y:e.clientY,from:pos,moved:false,tile:e.target.closest('.tile'),last:e.clientY,speed:0,at:e.timeStamp}
 })
 wheel.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  const step=tiles[0].offsetWidth*2.55*between*Math.PI/180,dy=e.clientY-drag.y
  if(Math.abs(dy)>6)drag.moved=true
  if(!drag.moved)return
  drag.speed=.7*drag.speed+.3*(e.clientY-drag.last)/Math.max(1,e.timeStamp-drag.at);drag.last=e.clientY;drag.at=e.timeStamp
  pos=aim=drag.from-dy/step;paintAbout();animate()
 })
 for(const type of ['pointerup','pointercancel'])wheel.addEventListener(type,e=>{
  if(drag?.id!==e.pointerId)return
  const {moved,tile,speed}=drag,step=tiles[0].offsetWidth*2.55*between*Math.PI/180
  drag=null
  if(moved)spin(Math.round(pos-clamp(speed*140/step,-3,3)))
  else if(tile&&type==='pointerup'){const i=tiles.indexOf(tile);spin(Math.round(pos)+((i-Math.round(pos))%n+n*1.5)%n-n/2)}
 })
 let rolled=0
 wheel.addEventListener('wheel',e=>{
  e.preventDefault()
  rolled+=e.deltaMode?e.deltaY*30:e.deltaY
  if(Math.abs(rolled)>=50){spin(Math.round(aim)+Math.sign(rolled));rolled=0}
 },{passive:false})

 // The cars. Ours is always near the middle and a little closer.
 const stage=el('stage'),turns=new Map()
 let drawing=0,spots=[],lastFrame=0,tags=[]
 function places(){
  const all=everybody(),self=mine(),others=all.filter(s=>s!==self),total=Math.min(4,room.size+room.cpus.length)
  const line=[...others,...Array(Math.max(0,total-1-others.length)).fill(null)]
  // Two and two on an upright screen, and side by side on all others.
  const tall=upright.matches
  const at=tall?[[-2.7,1.6],[2.7,1.6],[-4.7,-9],[4.7,-9]]:total===2?[[-2.9,.6],[2.9,-.2]]:total===3?[[0,1.2],[-5.8,-1],[5.8,-1]]:[[-2.6,1.2],[2.9,.2],[-8,-2.2],[8.3,-2.6]]
  return [self,...line].map((s,i)=>({s,x:at[i][0],z:at[i][1],tall}))
 }
 function paintStage(now){
  const w=stage.clientWidth,h=stage.clientHeight,ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(2400000/(w*h)))
  const W=Math.max(1,Math.round(w*ratio)),H=Math.max(1,Math.round(h*ratio))
  if(stage.width!==W||stage.height!==H){stage.width=W;stage.height=H}
  const cast=places(),tall=cast[0].tall
  for(const {s} of cast)if(s){
   let t=turns.get(s.id)
   if(!t||t.car!==s.car)turns.set(s.id,t={car:s.car,at:now})
   s.since=(now-t.at)/1000
  }
  tags=view.stage(stage,cast.map(({s,x,z},i)=>{
   if(!s)return {x,z,tint:'#ffffff80'}
   // A new car drops in with half a turn. After that it only sways a little.
   const k=calm.matches?1:clamp(s.since/.55,0,1),drop=(1-k)**3,own=s===mine()
   return {x,z,model:s.car,tint:s.ready||s.cpu?'#3df08a':own?'#ffe43d':'#a58cf0',turn:(x>1?-.42:.42)+(calm.matches?0:.1*Math.sin(now/1900+i*1.7))+2.6*drop,lift:1.3*drop}
  }),tall?{room:Math.max(13.4,18.5*w/h),rise:10.5,foot:.78}:{shift:Math.min(.13,tiles[0].offsetWidth*.6/w),room:Math.max([,,18,20,22.5][cast.length],11*w/h),rise:3.8,foot:.66}).map(p=>({top:[p.top[0]/ratio,p.top[1]/ratio],foot:[p.foot[0]/ratio,p.foot[1]/ratio]}))
  spots=cast
  placePlates()
 }
 const plates=Array.from({length:4},()=>{
  const p=make('div',{className:'plate',hidden:true},make('b'),make('span')),kick=make('button',{type:'button',textContent:icons.cross,hidden:true})
  kick.addEventListener('click',()=>link?.say({t:'kick',id:p.dataset.id}))
  p.append(kick);el('plates').append(p);return p
 })
 function crown(){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-label','Host');path.setAttribute('d',icons.crown);svg.append(path);return svg
 }
 function paintPlates(){
  const cast=places(),host=mine().host
  plates.forEach((p,i)=>{
   const s=cast[i]?.s,[name,state,kick]=p.children
   p.hidden=!cast[i]
   if(!cast[i])return
   p.classList.toggle('free',!s);name.hidden=!s;kick.hidden=!(s&&host&&!s.cpu&&s!==mine())
   if(!s)return setText(state,'Free place')
   const wanted=(s.host?'♛':'')+s.name
   if(name.dataset.name!==wanted){name.dataset.name=wanted;name.replaceChildren(...s.host?[crown()]:[],make('i',{textContent:s.name}))}
   p.dataset.id=s.id;kick.setAttribute('aria-label','Remove '+s.name)
   p.classList.toggle('me',s===mine());p.classList.toggle('set',!!s.ready)
   setText(state,s.cpu?intelligence[s.level].name:!s.here?'Away':s.racing?'Racing':s.ready?'Ready':'Choosing a car')
  })
 }
 function placePlates(){
  tags.forEach(({top:[x,y]},i)=>{
   // The button that removes somebody hangs on the right of the name.
   const p=plates[i],w=p.offsetWidth/2+6,end=stage.clientWidth-w-(p.lastChild.hidden?0:30)
   p.style.transform='translate('+clamp(x,w,Math.max(w,end))+'px,'+Math.max(y,p.offsetHeight+4)+'px) translate(-50%,-100%)'
  })
 }
 function animate(){
  if(drawing||screen!=='lobby')return
  drawing=requestAnimationFrame(function frame(now){
   drawing=0
   if(screen!=='lobby'||!room)return
   const dt=lastFrame?Math.min(.1,(now-lastFrame)/1000):0;lastFrame=now
   if(!drag){
    // Back to our own car when there is nothing to choose any more.
    if(locked()&&((Math.round(aim)-mine().car)%n)){aim=Math.round(aim)+((mine().car-Math.round(aim))%n+n*1.5)%n-n/2;paintAbout()}
    pos+=(aim-pos)*(calm.matches?1:1-Math.exp(-13*dt))
    if(Math.abs(aim-pos)<.002)pos=aim
    if(picked&&now-picked>160&&Math.abs(aim-pos)<.25)pick()
   }
   paintWheel();paintStage(now);paintNote()
   if(!document.hidden)drawing=requestAnimationFrame(frame)
  })
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastFrame=0;animate()}})

 function toggleReady(){
  const s=mine()
  if(!s||el('ready').disabled)return
  if(picked)pick()
  game.sound();link.say({t:'ready',on:!s.ready})
 }
 el('ready').addEventListener('click',toggleReady)
 el('copy').addEventListener('click',()=>{
  const done=ok=>{el('copyNote').textContent=ok?'COPIED':'CODE';setTimeout(()=>el('copyNote').textContent='CODE',1600)}
  if(navigator.clipboard)navigator.clipboard.writeText(room.code).then(()=>done(true),()=>done(false))
  else done(false)
 })
 function back(){
  if(screen==='rooms'){if(joining){link?.leave();away()}show(null);game.home(true)}
  else if(screen==='founding'){if(joining){link?.leave();away()}say('roomsNote');show('rooms')}
  else if(screen==='lobby')leave()
 }
 for(const s of sheets)s.querySelector('.back').addEventListener('click',back)
 // Closing the page gives the seat to somebody else at once.
 window.addEventListener('pagehide',()=>{if(link)leave()})

 return {enter,leave,verdict:()=>verdict,
  // A key that was pressed on one of these screens. Returns whether that was for us.
  key(e){
   if(!screen)return false
   if(e.code==='Escape'){if(!e.repeat)back();return true}
   if(screen==='lobby'){
    const way={ArrowUp:-1,ArrowDown:1,KeyW:-1,KeyS:1}[e.code]
    if(way){e.preventDefault();spin(Math.round(aim)+way);return true}
    if(e.code==='Enter'&&!e.target.closest?.('button')){if(!e.repeat)toggleReady();return true}
   }
   return screen!=='lobby'
  }}
}
return {available:!!address,open}
})();
