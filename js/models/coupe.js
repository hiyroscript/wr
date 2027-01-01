'use strict'
modules.coupe=(()=>{
const {Mesh,seq,curve,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI,metric}=modules.mesh

// Diffuse colour, then finish: 0 satin, 1 lacquer, 2 tinted glass,
// 3 machined alloy, 4 light source, 5 rubber.
const red=0,yellow=1,glass=2,seal=3,under=4,carbon=5,vanes=6,chrome=7,steel=8,rubber=9,
 brake=10,led=11,white=12,amber=13,lens=14,wine=15,hot=16,hub=17,black=18,mirror=19,
 deep=20,lipRed=21,inner=22,accent=23,reflector=24,polished=25
const paints=[
 [198,2,12,1],[255,202,3,1],[10,9,10,2],[11,9,11,0],[10,8,11,0],
 [31,28,31,0],[47,43,45,0],[215,211,201,3],[150,146,141,3],[23,22,23,5],
 [181,20,12,0],[255,42,56,4],[248,248,248,4],[156,74,20,4],[72,2,8,0],
 [77,1,6,0],[255,146,131,4],[66,63,61,3],[6,5,7,0],[25,22,24,2],
 [148,0,6,1],[231,14,23,1],[19,17,18,0],[255,53,66,1],[35,32,32,0],[183,179,171,3]
]
const axles=[204,609]
const arch=68,centre=63
const stations=[52,57,64,72,81,92,105,119,130,136]
function archStations(s){
 for(let i=1;i<=22;i++)stations.push(s-arch*cos(i*PI/22))
}
archStations(204)
stations.push(281,292,309,323,337,345,352,362,380,403,423,440,451,458,466,476,487,499,511,522,533,541)
archStations(609)
stations.push(683,691,699,705,710)
const width=t=>curve(t,52,157,95,161,136,165,190,167,236,166,287,160,344,157,419,156,470,157,530,163,576,167,620,168,677,166,710,162)
const crown=t=>curve(t,52,80,57,87,72,99,92,111,119,123,151,134,190,140,234,143,254,144,287,146,370,146,480,151,554,155,597,155,648,153,691,150,705,149,710,147)
const hip=t=>curve(t,52,93,72,105,92,117,130,132,166,145,204,148,233,147,281,143,322,142,419,147,487,152,541,159,574,162,609,162,641,160,677,154,699,151,710,146)
const roof=t=>curve(t,231,0,243,5,288,32,323,51,337,56,352,60,380,63.5,403,64,423,63.5,440,62,458,59,480,54,510,44,541,31,574,16,603,5,624,0)
const warp=(x,t)=>t+curve(t,52,28,72,18,92,10,112,4,136,0,641,0,677,0,691,-1.2,710,-8)*(x/162)**3
const band=i=>i===1?yellow:red

// Transverse sections sweep continuously over the hood, A-pillars, roof,
// rear glass and tail. The last column is shared with the outer quarter panel.
function section(t){
 const w=width(t),m=crown(t),rise=roof(t),z=m+rise,h=hip(t)
 const active=min(1,rise/16)
 const g=curve(t,52,82,165,89,229,115,272,106,337,92,380,86,440,84,458,78,466,84,476,86,533,85,574,81,593,73,609,71,710,84)
 const u=curve(t,52,103,229,122,272,116,317,106,345,99,380,96,440,95,476,98,511,107,533,116,541,122,570,125,635,120,710,107)
 const b=curve(t,52,126,220,132,325,128,420,127,540,130,630,132,710,128)
 const high=curve(t,52,3,115,5,230,3,272,17,281,17,292,14,323,10,346,9,458,9,510,12,540,15,595,4,710,2)
 const low=lerp(m,h,.49)-2+curve(t,52,4,180,-1,264,-3,350,-3,441,-2,491,2,522,5,541,8,578,1,710,1)
 const cabin=lerp(lerp(m,h,.27),z-high,active)
 const sweep=curve(t,52,0,112,1,204,10,240,23,266,19,337,11,381,0,448,-3,479,-4,570,-11,610,-8,653,0)
 const point=(x,y,shift=0)=>[x,y,warp(x,t)+sweep*shift]
 const screen=x=>point(x,z-(1.4+4.3*active)*(x/g)**2+(h-m)*.18*(x/g)**3*(1-active), (x/g)**2)
 const a=point(u,cabin,1.01),d=point(b,low,.88)
 const side=f=>{
  const p=blend(a,d,f)
  p[0]+=sin(PI*f)*1.95*active
  const end=curve(t,255,0,272,1,292,.38,324,0,486,0,511,.18,533,1,541,.9,574,0)
  p[2]+=end*(t<360?16*(1-f)**2:-12*(f-.5)**2+8*sin(PI*f))
  return p
 }
 const ridge=lerp(h,low,.20)
 const pts=[0,3.45,27.15,g*.54,g*.805,g-2.25,g].map(screen).concat([
   blend(screen(g),a,.64),a,side(.09),side(.18),side(.54),side(.90),side(.97),d,
   point(b+(w-b)*.29,ridge,.52),point(w-16,h,.23),point(w-10,h-1,.12),
   point(w-5,h-4,.04),point(w-1.5,h-8.5),point(w,h-14)
 ])
 // Hood creases and a rolled edge at the headlamp recess.
 const hood=curve(t,52,0,72,.25,108,1,181,1,218,.6,235,0)
 if(hood)for(const [i,d] of [[3,1.1],[4,-4.4],[5,-3.4],[6,-1.7],[7,1.2],[8,1.8],[15,1.2],[16,1.8]])pts[i][1]+=hood*d
 if(t<136){
  const q=curve(t,52,0,71,1,94,1,121,.65,136,0)
  for(let j=14;j<20;j++)pts[j][1]-=[1.5,4,5,6,6,4][j-14]*q
 }
 if(t>470&&t<=604){
  const strength=curve(t,470,0,510,.8,541,1,574,.78,604,0)
  for(let i=6;i<=9;i++)pts[i][1]+=strength*[1,3,3,1][i-6]
 }
 return pts
}
function topPaint(t,i){
 if(t>=230&&t<337||t>=458&&t<598){
  if(i<=5)return (i===5||t<235||t>=592||t>=458&&t<466)?seal:glass
 }
 if(i>=9&&i<=12&&t>=272&&t<541){
  if(t<281&&i<10)return red
  return i===12||i===9||t<281||t>533||t>=466&&t<476?seal:glass
 }
 return band(i)
}
const sill=t=>curve(t,52,17,136,17,272,17,541,17,677,28,710,29)
const belt=t=>curve(t,52,58,136,98,272,104,366,107,493,123,541,126,677,112,710,103)
const fold=t=>curve(t,272,35,304,46,359,52,441,56,476,58,515,62,541,68)
function sideAt(t,y){
 const w=width(t),top=hip(t)-14
 const depth=curve(t,52,0,272,0,308,7,399,9,468,10,510,5,541,0)
 const mid=belt(t),low=fold(t)
 const waist=curve(y,0,6,24,5,low-6,4.5+depth*.51,low,5+depth*.7,low+4,5+depth,
                     mid-12,2+depth*.55,mid-3,2+depth*.36,mid,0,top,0)
 const nearArch=curve(t,52,0,116,0,136,1,272,1,302,0,521,0,541,1,677,1,690,0)
 const inset=t<136||t>677?(top-y)*.042:waist
 return [w-inset*(1-nearArch),y,warp(w,t)]
}
function surfaceAt(t,x){
 const pts=section(t)
 for(let i=1;i<pts.length;i++)if(pts[i][0]>=x)return blend(pts[i-1],pts[i],(x-pts[i-1][0])/(pts[i][0]-pts[i-1][0]))
 return pts.at(-1)
}
const mirrorX=(s,[x,y,t])=>[s*x,y,t]
const shift=([x,y,t],a,b,c)=>[x+a,y+b,t+c]
function flank(mesh,s){
 const side=(t,y)=>mirrorX(s,sideAt(t,y))
 const cut=t=>{
  const d=min(...axles.map(a=>abs(t-a)))
  return d<=arch?centre+sqrt(max(0,arch*arch-d*d)):sill(t)
 }
 // Wheel wells are open arches with a rolled lip, barrel and inner lining.
 for(const [a,b,wheel] of [[52,136],[136,272,204],[272,541],[541,677,609],[677,710]]){
  const ts=stations.filter(t=>t>=a&&t<=b)
  if(wheel){
   const lip=ts.map(t=>{
    const y=cut(t),q=section(t).at(-1),v=max(q[1],y+1)
    return [mirrorX(s,q),side(t,lerp(v,y,.41)),[s*(width(t)+.9),lerp(v,y,.83),warp(width(t),t)],[s*(width(t)+.7),y,warp(width(t),t)]]
   })
   // Pin each end of the wheel lip to its matching flat quarter panel.
   for(const index of [0,ts.length-1]){
    const t=ts[index]
    lip[index]=lip[index].map(p=>[s*width(t),p[1],t])
   }
   mesh.patch(lip,red)
   const flare=lip.map((row,i)=>{
    const t=ts[i],p=row.at(-1),u=sin(PI*i/(ts.length-1))
    return [shift(p,s*.62,1.5,0),shift(p,s*.82,1.5+u*3.4,0)]
   })
   mesh.patch(flare,lipRed)
   const row=lip.map(r=>r.at(-1)),inner=row.map((p,i)=>[s*89,p[1],p[2]])
   mesh.patch([row,inner],under)
   const bottom=t=>[s*89,sill(t),t]
   mesh.cap([bottom(a),...inner,bottom(b)],black)
  }else{
   const door=a===272
   const rows=ts.map(t=>{
    const from=hip(t)-14,to=sill(t),crease=min(from-3,belt(t)),l=fold(t)
    const ys=door?[from,crease+2,crease,crease-3,crease-12,l+5,l,l-3,l-7,to]
                 :[from,crease+2,crease,crease-5,lerp(crease,to,.55),to]
    return ys.map(y=>side(t,y))
   })
   mesh.patch(rows,(j,i)=>{
    if(!door||i<2)return red
    if(i===5||i===6)return ts[j]>492?red:i===5?lipRed:red
    return deep
   })
   for(const t of [a,b])if(t!==52&&t!==710){
    const wall=[sill(t),34,48,63].map(y=>side(t,y))
    mesh.patch([wall,wall.map(p=>[s*88,p[1],p[2]])],under)
   }
  }
 }
 // Continue the rear lens around the corner and into the fender.
 const tailEdge=[[666,138,137],[675,138,131],[687,138,122],[696,138,120],[703,136,123],[708,134,127]]
 const wrap=(t,y,k)=>shift(side(t,y),s*k,0,0)
 mesh.patch(tailEdge.map(([t,a,b])=>[wrap(t,a,.5),wrap(t,lerp(a,b,.76),1.2),wrap(t,b,.5)]),(j,i)=>i?lens:seal)
 // Wrap the smoked cover into the outermost edge of the rear lens.
 const bridge=[[163,703,136,123],[161,705,136,120],[157,706,137,118],[150,707,138,117]]
 mesh.patch(bridge.map(([x,t,a,b])=>[[s*x,a,t],[s*x,b,t]]),lens)
 mesh.pipe([[678,133],[689,125],[695,124],[703,127],[706,129]].map(([t,y])=>wrap(t,y,1.28)),1.5,lipRed,6)
 // Flowing rocker and the contrasting blade below the doors.
 const skirt=[273,296,434,474,528,540].map(t=>{
  const x=width(t)
  return [[x-12,31],[x,curve(t,273,21,474,33,540,21)],[x+1,21],[x+3,19],[x+3,16],[x-18,16]].map(([u,y])=>[s*u,y,t])
 })
 mesh.patch(skirt,(j,i)=>i<2||i===4?under:i===2?lipRed:red)
 const flankPt=(t,y,k=1.5)=>{
  const border=hip(t)-14
  let p=sideAt(t,y)
  if(y>border){
   const q=section(t)
   for(let i=20;i>=16;i--){
    if(q[i-1][1]>=y){
     p=blend(q[i],q[i-1],(y-q[i][1])/(q[i-1][1]-q[i][1]))
     break
    }
   }
  }
  return shift(mirrorX(s,p),s*k,0,0)
 }
 const stripe=(pts,r,m)=>mesh.pipe(pts.map(p=>flankPt(...p)),r,m,6)
 stripe([[299,141],[295,139],[290,135],[286,129],[283,118],[283,105],[283,100],[285,79],[287,57],
         [289,43],[291,38],[295,35],[305,34],[348,36],[413,39],[438,41],[447,42],[452,46],
         [456,54],[459,61],[464,73],[471,90],[476,103],[482,115],[486,122],[486,128],[484,135],[480,143],[475,147]],.88,lens)
 const crease=[290,304,333,372,413,442,466,479,487]
 mesh.patch(crease.map(t=>[flankPt(t,fold(t)-.6),flankPt(t,fold(t)+2.4*sin(PI*(t-288)/201))]),lipRed)
 const vent=[[471,66],[471,72],[477,87],[487,111],[492,120],[498,124],[520,126],[526,125],[527,121],[522,107],[511,85],[501,70],[493,64],[485,61],[476,61]]
 const ring=(inset,k)=>vent.map(([t,y])=>flankPt(lerp(t,499,inset),lerp(y,94,inset),k))
 mesh.patch([ring(-.095,1.2),ring(0,6.7),ring(.06,6.4)],(j,i)=>i>=8?lipRed:deep,true)
 mesh.patch([ring(.02,6.9),ring(.105,6.3),ring(.17,4.4)],(j,i)=>j===0?seal:black,true)
 mesh.cap(ring(.17,4.4),black)
 for(let j=0;j<5;j++)stripe([[495-j*4.5,114-j*9,6.9],[517-j*5,116-j*9,6.9]],1,inner)
 stripe([[444,130.5,2],[466,133,2]],3.55,lens)
 stripe([[445,131,4],[466,133.5,4]],1.85,red)
 stripe([[445,132,5],[465,134.5,5]],.75,lipRed)
 // Two-piece mirror on a swept mounting arm.
 mesh.pipe([[s*127,141,294],[s*139,151,300],[s*153,161,309]],4.7,seal,8)
 mesh.pipe([[s*130,144,291],[s*141,153,298],[s*151,161,303]],1.7,deep,6)
 const pod=(t,r)=>seq(20,j=>{
  const a=tau*j/20,u=cos(a),v=sin(a)
  const l=21.4*Math.sign(u)*abs(u)**.8*r
  return [s*(157+l),165+(v>0?14.6:10.3)*Math.sign(v)*abs(v)**.79*r-.155*l,t+l*.25]
 })
 const shells=[pod(271,.18),pod(274,.54),pod(281,.84),pod(293,1),pod(299,.99),pod(305,.92),pod(307,.77),pod(305,.71)]
 mesh.patch(shells,(j,i)=>j>=5||i>10||i===10&&j>2?seal:i===10?lipRed:red,true)
 mesh.cap(shells[0],red);mesh.cap(shells.at(-1),mirror)
}

// Each end cap wraps around the corners and shares the deck edge.
// The central valance and outer ducts follow different depth profiles.
function endPoint(rear,x,y,d=0){
 const t=rear?710:52,w=width(t)
 const edge=sideAt(t,y)[0],f=(x/w)**3
 const offset=rear?curve(y,0,-10,35,-6,60,2,73,5,81,2,96,-5,114,-9,120,-6,130,-1,139,0,145,0)
                     :curve(y,0,-3,18,-1,27,2,55,1,68,-4,78,-6,87,0)
 return [x+(edge-w)*f,y,warp(x,t)+(1-f)*offset+(rear?d:-d)]
}
function ends(mesh,rear,s){
 const t=rear?710:52,r=section(t)
 const E=(x,y,d=0)=>mirrorX(s,endPoint(rear,x,y,d))
 const levels=rear?[127,121,116,112,97,87,80,76,73,69,63,56,42,29]:[69,63,61,57,54,51,46,39,31,26,23,20,18,17]
 const panel=[r.map(p=>mirrorX(s,p)),...levels.map(y=>r.map(([x])=>E(x,y)))]
 mesh.patch(panel,(j,i)=>{
  if(rear){if(j>=11&&i<13)return under;return j>8?red:band(i)}
  if(j>=3&&j<=9&&i<=3)return under
  return band(i)
 })
 // Beveled sockets: cross sections run from the inside to the outer
 // corner. Division at each crease preserves the curvature of the bumper.
 function socket(xs,k,mat,lip=seal,edge=wine){
  const inner=xs.map(([x,a,b])=>[x,(a+b)*.5])
  const ring=(f,d)=>xs.map(([x,a,b],i)=>[E(x,lerp(a,inner[i][1],f),d),E(x,lerp(b,inner[i][1],f),d)])
  const p=ring(0,k*.3),q=ring(.11,k),back=ring(.24,k*.8)
  const loop=ps=>ps.map(l=>l[0]).concat(ps.map(l=>l[1]).reverse())
  mesh.patch([loop(p),loop(q)],edge,true)
  mesh.patch([loop(q),loop(back)],lip,true)
  mesh.patch(back,mat)
 }
 function line(points,r,material,d){
  mesh.pipe(points.map(([x,y])=>E(x,y,d)),r,material,7)
 }
 if(rear){
  const ridge=[[0,118],[3.45,118],[27.15,118],[53,118],[59,117],[63,114],[70,105],[80,93],[86,89]]
  mesh.patch(ridge.map(([x,y],i)=>[E(x,y+2,2),E(x,y,3.5),E(x+Math.max(0,i-4),y-4,2)]),
   (j,i)=>j===1?yellow:i===1?deep:red)
  line(ridge,1.02,wine,4.1)
  line([[0,145],[45,145],[79,145],[117,145],[135,144],[151,140]],.78,wine,1.4)
  socket([[64,129,126],[71,133,120],[81,135,114],[89,136,112],[114,138,112],[133,140,112],[146,140,113],[151,139,118],[154,136,131]],6,seal,lens,wine)
  const lenses=[[78,128,126],[83,131,124],[99,132,124],[105,133,125],[122,134,125],[134,135,125],[139,134,132]]
  mesh.patch(lenses.map(([x,a,b])=>[E(x,a,6),E(x,b,6)]),(j,i)=>j===2||j===4?seal:inner)
  line([[0,78],[27,78],[68,78],[85,77],[98,74],[125,74],[147,74],[155,76]],1.12,lipRed,2)
  const hook=[[72,126],[80,120],[85,119],[104,119],[127,119],[141,119.5],[145,122],[148,130],[149,135]]
  line(hook,4.25,lens,7)
  line(hook,3.15,led,8.65);line(hook,.85,hot,11.33)
  socket([[89,108,106],[99,109,93],[106,110,85],[119,110,83],[140,110,83],[149,109,85],[152,103,91]],7,black,seal,wine)
  for(let j=0;j<3;j++)line([[102+j*3,102-j*6],[119,102-j*6],[132,102-j*6],[146,102-j*6]],1.21,carbon,6.6)
  // Lower carbon apron, recessed exhaust surrounds and four metal tips.
  const rail=(data,d)=>data.map(([x,y])=>E(x,y,d))
  const rim=[[0,76],[42,76],[60,76],[70,74],[78,70],[105,70],[125,69],[136,67],[142,62],[148,49],[154,32],[160,29]]
  const border=[[0,63],[42,63],[57,63],[63,64],[78,64.5],[105,64.5],[122,64],[130,62],[135,57],[140,44],[146,28],[157,26]]
  const base=border.map(([x])=>[x,23+3*(x/157)**2])
  const arc=border.map((v,i)=>blend(v,rim[i],.37))
  mesh.patch([rail(rim,-4),rail(rim,3),rail(arc,6),rail(border,9)],j=>j===2?carbon:under)
  mesh.patch([rail(border,9),rail(base,10)],under)
  mesh.patch([rail(base,10),rail(base,-22)],carbon)
  line(border,2.18,vanes,10.4)
  line([[0,60],[33,60],[52,60],[57,59],[62,55],[74,29],[78,26],[105,26],[144,26],[157,27]],3.1,carbon,12)
  line([[0,62],[32,62],[52,62],[59,60],[65,49],[75,28]],.81,hub,14.5)
  for(const x of [91,117]){
   const [cx,cy,cz]=E(x,42,13.2)
   const loop=(r,d)=>seq(24,i=>[cx+r*cos(i*tau/24),cy+r*sin(i*tau/24),cz+d])
   const pipe=[loop(12,-9),loop(11.45,-2),loop(11.06,.14),loop(10.02,.62),loop(9.13,-1),loop(8.7,-6)]
   mesh.patch(pipe,j=>[carbon,hub,steel,hub,black][j],true)
   mesh.cap(pipe.at(-1),black)
  }
  const tunnel=[[0,54],[28,54],[45,54],[50,53],[54,49],[60,28],[61,20]]
  mesh.patch(tunnel.map(([x,y])=>[E(x,y,12),E(x*.93,lerp(y,36,.21),15),E(x*.91,lerp(y,36,.32),12)]),j=>j?inner:carbon)
  const trough=[[0,23],[18,23],[37,23],[51,23]]
  mesh.patch([rail(trough,10),rail(trough,17)],carbon)
  for(const x of [17,42]){
   const fin=[[x-3,48,722],[x+4,19,726],[x+3,16,661],[x-4,43,664]].map(p=>mirrorX(s,p))
   mesh.solid(fin,fin.map(p=>shift(p,s*3.6,0,0)),inner,carbon)
  }
  line([[0,45],[27,45]],2.3,reflector,14)
  line([[0,45],[25,45]],1.31,lens,16)
  const corner=[[139,57,23],[146,46,23],[154,31,23],[160,26,24]]
  mesh.patch(corner.map(([x,a,b])=>[E(x,a,4),E(x,b,12),E(x,b,-17)]),under)
 }else{
  // The red outer duct is beveled inward around a recessed grille.
  const mouth=[[77,60],[79,63],[89,65],[113,70],[134,74],[143,74],[147,70],[151,51],[155,28],[151,23],[143,21],[106,21],[99,23],[93,31],[85,46]]
  const throat=[[94,56],[97,58],[101,59],[117,62],[133,65],[140,66],[141,62],[144,51],[147,32],[145,30],[140,29],[116,29],[111,30],[107,34],[100,45]]
  const edge=(ps,d)=>ps.map(([x,y])=>E(x,y,d))
  const middle=mouth.map((p,i)=>blend(p,throat[i],.22))
  mesh.patch([edge(mouth,-1),edge(mouth,3.5),edge(middle,6)],(j,i)=>!j||i<6?seal:i>10?deep:red,true)
  mesh.patch([edge(middle,6),edge(throat,7)],(j,i)=>i<5?lipRed:i>10?red:deep,true)
  const inside=throat.map(([x,y])=>[lerp(x,123,.1),lerp(y,47,.14)])
  mesh.patch([edge(throat,7),edge(inside,5)],seal,true)
  mesh.cap(edge(inside,5),black)
  for(let j=0;j<4;j++)line([[102+j*3.7,52-j*6],[118+j*2,54-j*6],[132,56-j*6],[141,57-j*6]],1.24,inner,6.5)
  line([[80,59],[94,62],[109,65],[125,68.5],[140,71]],1.08,accent,7.75)
  line([[98,24],[102,22],[116,22],[141,22],[150,24]],1.25,lipRed,6.8)
  socket([[0,62,24],[27,62,24],[54,62,24],[64,62,23],[70,60,22],[76,54,21],[88,29,21],[92,22,20]],5,black,under,seal)
  for(let j=0;j<3;j++)line([[0,34+7*j],[27,34+7*j],[49,34+7*j],[64,34+7*j]],1.05,carbon,6)
  for(const x of [17,42])line([[x,30],[x,55]],1.1,inner,6.4)
  mesh.patch([[75,57,3],[66,52,5],[59,44,7],[51,27,9]].map(([x,y,w])=>[E(x-w*.5,y,6),E(x,y,13),E(x+w,y,7)]),(j,i)=>i?inner:carbon)
  line([[71,56],[65,51],[58,42],[50,27]],1.1,vanes,13)
  mesh.pipe(r.slice(0,15).map(p=>shift(mirrorX(s,p),0,.32,-.32)),.84,lipRed,5)
  // Stepped splitter with a red return and a separate black lower blade.
  const xs=[0,3.45,27.15,54,65,72,83,91,113,139,152,157,161]
  const skirt=xs.map(x=>{
   const z=curve(x,0,16,65,16,72,15,83,10.8,139,11,161,14)
   const d=warp(x,52)-curve(x,0,0,91,0,161,-2)
   return [[x,z+12,d+15],[x,z+8,d-5],[x,z+6,d-12],[x,z+4,d-13],
    [x,z+1,d-13],[x,z-1,d-14],[x,z-3,d-13],[x,z-3,d+43]].map(p=>mirrorX(s,p))
  })
  mesh.patch(skirt,(j,i)=>i<3?j===1?yellow:i===2?accent:red:i===3?deep:under)
  mesh.cap(skirt.at(-1),deep)
  const ends=[[64,15,16],[77,13,20],[92,13,22],[101,13,23],[116,13,28],[132,13,29],[137,13,29]].map(([t,b,h],i)=>{
   const w=s*(160+i)
   return [[w-s*12,h-2,t],[w-s*2,h,t],[w,h-1,t],[w,b+4,t],[w,b,t],[w,b-3,t],[w-s*23,b-3,t]]
  })
  mesh.patch(ends,(j,i)=>i===1||i===3?lipRed:i>=4?under:red)
  mesh.cap(ends.at(-1),deep)
 }
}

function bonnet(mesh,s){
 const point=(x,t,y=0)=>shift(mirrorX(s,surfaceAt(t,x)),0,y,0)
 const line=(ps,r,m,y)=>mesh.pipe(ps.map(([x,t])=>point(x,t,y)),r,m,6)
 // Follow the fender's surface so no red paint breaks through the lenses.
 const lamp=[[58,74,76],[60,75,94],[63,78,112],[67,82,130],[72,87,141],[78,94,145],
  [83,101,148],[91,108,150],[98,115,152],[105,122,154],[113,127,155],[121,133,156],
  [127,139,156],[130,143,155],[131,147,154],[131.5,150,152]]
 const lensPoint=(x,t,h)=>{
  const q=curve(x,0,0,142,0,155,.54,162,.93)
  return shift(point(x,t),s*q*h,h*(1-.56*q),-h*.43)
 }
 const glassRows=lamp.map(([t,a,b])=>[0,.055,.24,.49,.72,.87,.955,1].map(u=>lensPoint(lerp(a,b,u),t,u===0||u===1?.55:1.68)))
 mesh.patch(glassRows,(j,i)=>!i||i===6||j===0||j===14?black:i===1?reflector:inner)
 for(const i of [0,7])mesh.pipe(glassRows.map(row=>row[i]),1.04,black,5)
 const ledPath=[[82,61.6,0],[88,63,1.25],[96,64.5,2.9],[110,67.1,3.25],[123,70,3.4],[130,72,3.4],
   [134,75,3.4],[136,80,3.3],[137.5,91,3.35],[139,102,3.35],[141,114,3.15],[143.5,124,2.25]]
 mesh.patch(ledPath.map(([x,t,r],i)=>{
  const f=curve(i,0,0,4,.1,5,.42,6,.8,7,.96,11,1)
  return [-1,1].map(k=>lensPoint(x+k*r*f,t-k*r*(1-f)*1.35,2.74))
 }),white)
 mesh.patch([[147,88],[150,101],[152,111],[154,121],[154,126]].map(([x,t])=>[lensPoint(x-5,t,2.1),lensPoint(x,t,2.3)]),amber)
 for(let j=0;j<3;j++){
  const t=97+j*9,x=146+j*1.65
  mesh.pipe([lensPoint(x,t,2.52),lensPoint(x+4,t,2.55)],.58,reflector,4)
 }
 const barrel=(r,h)=>seq(16,i=>lensPoint(119+r*cos(tau*i/16),86+r*1.34*sin(tau*i/16),h))
 mesh.patch([barrel(7.7,2.15),barrel(7.1,2.77),barrel(5.6,2.84),barrel(4,3),barrel(.15,3.25)],j=>[seal,vanes,black,reflector][j],true)
 const scoop=[[118,48,51],[123,50,60],[132,53,68],[146,56,77],[157,59,83],[168,62,89],
  [180,68,94],[189,75,96],[193,84,95],[194,90,94]]
 const slots=scoop.map(([t,l,r])=>[0,.06,.27,.48,.67,.95,1].map(u=>point(lerp(l,r,u),t,!u||u===1?.6:1.65)))
 mesh.patch(slots,(j,i)=>i===0||i===5?wine:i===1?inner:black)
 for(let j=0;j<4;j++){
  const [t,l,r]=scoop[j+3]
  line([[l+3,t-3],[lerp(l,r,.54),t],[r-2,t+3]],1,inner,2.2)
 }
 line([[43,110],[48,121],[53,141],[61,163],[70,180],[78,189]],.84,deep,.7)
 line([[0,94],[27,94],[46,94],[57,94],[62,95],[67,98],[73,105],[80,116],[92,139],[104,167],[116,202],[122,232]],.69,wine,1.08)
 mesh.patch([[68,97],[77,108],[88,129],[102,156],[119,190],[128,210],[132,228]].map(([x,t],i)=>
  [point(x,t,1.16),point(x+[.15,1,2,3,2.7,1.3,.1][i],t,1.17)]),lipRed)
}
function wing(mesh){
 // The inverted aerofoil is a swept, tapered solid with two separate uprights.
 const span=[-145,-142,-118,-90,-55,0,55,90,118,142,145]
 const ribs=span.map(x=>{
  const q=(x/148)**2
  return [[178,653],[182,648],[185,653],[188,681],[189,706],[190,720],[188,723],[181,722],[177,718],[175,690],[175,667]]
   .map(([y,t])=>[x,y+2-2*q,702+(t-705)*.83+q*(710-t)*.20])
 })
 mesh.patch(ribs,(j,i)=>i>=8?wine:i===7?deep:i===5?lipRed:red,true)
 mesh.cap(ribs[0],wine);mesh.cap(ribs.at(-1),wine)
 for(const s of [-1,1]){
  const plate=[[167,665],[187,650],[191,656],[196,722],[194,731],[171,722],[167,715]].map(([y,t])=>[s*(142+(y-169)*.18),y+1,705+(t-705)*.82])
  mesh.solid(plate,plate.map(p=>shift(p,7*s,0,0)),red,wine,.1)
  mesh.pipe([...plate,plate[0]],1.4,seal,5)
  mesh.pipe(plate.slice(1,5).map(p=>shift(p,7*s,0,0)),1.12,lipRed,5)
  const upright=[[146,652],[149,667],[172,685],[185,694],[184,676]].map(([y,t])=>[63*s,y,t])
  mesh.solid(upright,upright.map(p=>shift(p,s*8,0,0)),carbon,seal,.13)
  mesh.pipe([[s*67,150,647],[s*67,151,671]],6,seal,7)
 }
}

function wheel(detail,s,t){
 const m=new Mesh(),n=detail?44:24
 const ring=(x,r,k=n)=>seq(k,i=>[s*x,centre+r*cos(tau*i/k),t+r*sin(tau*i/k)])
 const lathe=(profile,materials)=>m.patch(profile.map(p=>ring(...p)),j=>materials[j],true)
 // Rounded sidewall and four continuous grooves in the tread.
 const profile=[[111,46],[111,56],[115,61],[120,63]]
 if(detail)for(let x=124;x<156;x+=10)profile.push([x,63],[x+.6,61.5],[x+1.6,61.5],[x+2.2,63])
 profile.push([157,63],[161,61],[163,58],[163.6,55],[163,52],[162.5,50])
 lathe(profile,profile.map((p,i)=>p[1]===61.5&&profile[i+1][1]===61.5?black:rubber))
 m.cap(ring(111,46),under)
 lathe([[162.5,51.5],[163,50.2],[163.4,48.8],[163.2,47],[162,45.2],[157,44.5],[145,44.4]],
   [seal,chrome,polished,chrome,steel,inner])
 m.cap(ring(145,45),black)
 m.cap(ring(148,35),carbon)
 if(detail)lathe([[148,34.5],[148,29],[148,19]],[reflector,inner])
 // Ten spokes with a flared root and a swept profile at the rim.
 for(let j=0;j<10;j++){
  const phi=tau*j/10
  const pt=(r,a,x)=>[s*x,centre+r*cos(phi+a),t+r*sin(phi+a)]
  const web=[[10,-.32,.32,157.1],[15,-.314,.29,157.65],[20,-.146,.175,159.2],[28,-.053,.134,160.9],[39,.012,.124,162],[46,.014,.141,162.3]]
  const faces=web.map(([r,l,u,x])=>[pt(r,l,x-.65),pt(r,l+(u-l)*.23,x+.42),pt(r,u,x-.19)])
  m.patch(faces,(j,i)=>i===0?chrome:polished)
  if(detail)for(const i of [0,2]){
   const edge=faces.map(row=>row[i])
   m.patch([edge,edge.map(p=>shift(p,-4*s,0,0))],i?hub:inner)
  }
 }
 lathe([[156,14.5],[158.3,12],[159,7],[160,6.5],[161,5.5]],[steel,polished,black,chrome])
 m.cap(ring(161,5.6),polished)
 if(detail)for(let i=0;i<5;i++){
  const a=tau*i/5
  const bolt=(x,r)=>ring(x,r,8).map(p=>shift(p,0,9.35*sin(a),9.35*cos(a)))
  m.cap(bolt(159.3,2.45),black);m.cap(bolt(159.6,1.36),hub)
 }
 return m.finish()
}
function createCoupe(){
 const body=new Mesh(),nose=new Mesh(),tail=new Mesh(),hood=new Mesh(),belly=new Mesh(),wheels=[]
 for(const s of [-1,1]){
  const rings=stations.map(t=>section(t).map(p=>mirrorX(s,p)))
  body.patch(rings,(j,i)=>topPaint((stations[j]+stations[j+1])*.5,i))
  flank(body,s)
  ends(nose,false,s);ends(tail,true,s)
  bonnet(hood,s)
  for(const t of axles){
   const [x,y,z]=metric([s*137,centre,t])
   wheels.push({x,y,z,front:t<400,mesh:wheel(true,s,t),low:wheel(false,s,t)})
  }
 }
 wing(body)
 // Undertray is narrower at the axles to leave room for the steering knuckles.
 for(const [a,b,x] of [[86,685,94],[273,540,150],[93,136,144],[678,695,138]]){
  belly.solid([[-x,19,a],[x,19,a],[x,19,b],[-x,19,b]],[[-x,29,a],[x,29,a],[x,29,b],[-x,29,b]],under)
 }
 return {name:'red coupe',shell:body.finish(),nose:nose.finish(),tail:tail.finish(),hood:hood.finish(),belly:belly.finish(),wheels,paints,pipes:[[.593,.29,-2.12],[.763,.29,-2.12]],height:1.43,half:[1.09,2.19],ultimate:'fire',streaks:['#ff1a2b','#ffd9d2']}
}

return {createCoupe}
})();
