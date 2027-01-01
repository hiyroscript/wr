'use strict'

modules.tusker=(()=>{
const {seq,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {along,clamp,both,left:exhaustSide,once}=modules.bloom
const {rail}=modules.cloud
const {Raider}=modules.raider

// The tusked six-wheeler: a green pickup in flat facets on six tall tyres, with purple
// arches, a bed full of purple boxes, two lamps on a rack and a pair of steel tusks. It is
// traced from one large drawing and five small ones: X from the centreline, Y above the
// road, S from nose to tail, all in pixels of the side drawing. That one squeezes the
// truck a little, which shows in its oval wheels, so S makes up for it. Where the drawings
// disagree, most of them count: one alone has mirrors, and one exhaust exits at the left rear.
// Every tone is the drawings' own and flat.
const ink=0,lemon=1,lime=2,bright=3,leaf=4,grass=5,green=6,fern=7,pine=8,moss=9,orchid=10,lilac=11,violet=12,grape=13,plum=14,dusk=15,night=16,slate=17,
 glass=18,sheen=19,pane=20,coal=21,iron=22,bar=23,steel=24,white=25,frost=26,mist=27,amber=28,red=29,rose=30,dust=31,ivory=32,horn=33,shade=34,
 rubber=35,lug=36,tread=37,rim=38,neon=39
const paints=[
 [5,7,6],[190,236,44],[126,200,2],[108,194,3],[91,175,3],[48,148,10],[20,127,10],[3,104,20],[2,80,26],[2,43,15],[206,142,246],[146,64,192],[114,47,168],[87,31,141],[60,21,107],[38,14,76],[24,9,47],[36,32,56],
 [22,25,28],[40,44,50],[66,67,79],[19,20,21],[31,32,32],[66,64,65],[130,130,134],[250,252,254],[192,223,241],[138,178,212],[240,122,10],[246,30,22],[255,98,86],[106,97,90],[192,192,198],[124,129,139],[88,92,102],
 [54,49,46],[74,67,62],[29,26,25],[126,122,164],[240,164,255]
].map(c=>[...c,8])
const size=.0057,mid=394
const place=([x,y,s])=>[x*size,y*size,(mid-s)*size]
// From the drawings to the truck. Each also needs what its drawing cannot show: how far a
// point lies from the centreline, or where it is along the side drawing.
const station=x=>(1900-x)*1.07
const V=(x,y,c)=>[c,534-y,station(x)],F=(x,y,at)=>[(216-x)/1.03,(533-y)/1.03,station(at)]
const rise=rail([700,314],[720,296],[795,231],[820,209],[829,201],[865,172],[883,153],[890,146],[910,130],[957,88],[985,62],[1044,0]),B=(x,y,at)=>[(1522-x)/1.166,rise(y),station(at)]
const down=rail([152,769],[178,742],[427,492],[612,316],[704,232],[880,56],[892,46])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mean=r=>scale(r.reduce((a,b)=>a.map((x,i)=>x+b[i])),1/r.length)
const left=p=>[-p[0],p[1],p[2]]
// The area of a ring in space, as a vector that stands on it.
const facing=ring=>ring.reduce((t,p,i)=>along(t,cross(p,ring[(i+1)%ring.length]),.5),[0,0,0])

// How each drawing looks at the truck: a spot of it on the two axes that it shows, the
// axis that it looks along and which end of that is nearer.
const views={side:[(x,y)=>[534-y,station(x)],[1,2],0,1],front:[(x,y)=>[(216-x)/1.03,(533-y)/1.03],[0,1],2,-1],rear:[(x,y)=>[(1522-x)/1.166,rise(y)],[0,1],2,1],plan:[(x,y)=>[(852.5-y)/1.02,down(x)],[0,2],1,1]}

class Hauler extends Raider{
 constructor(){super(place)}
 // Halves meet in the middle, so nothing there may lean to one side.
 add(p,n,m,s){return super.add(p,abs(p[0])<1e-4&&abs(n[1])+abs(n[2])>.01?unit([0,n[1],n[2]]):n,m,s)}
 // Flat faces: a tone, then the corners. Faces that meet share their normals, so the outline
 // stays closed round every edge. A narrow border keeps that to the edges: the rest of a face
 // has its own normal. OUT says which way is out at a point.
 facets(list,{sides=both,out=([x,y,s])=>[x,y-120,s-clamp(s,110,660)],border=2}={}){
  const key=p=>p.map(v=>Math.round(v*8)).join(),shared=new Map()
  const faces=list.map(([mat,...ring])=>{
   const v=facing(ring),o=typeof out==='function'?out(mean(ring)):out,n=unit(dot(v,o)<0?scale(v,-1):v)
   for(const p of ring)shared.set(key(p),along(shared.get(key(p))||[0,0,0],n,1))
   return {mat,ring,n}
  })
  for(const {mat,ring,n} of faces){
   if(mat===undefined)continue
   const q=ring.map(p=>{const v=shared.get(key(p));return Math.hypot(...v)>.2?unit(v):n}),tone=mat===ink?.5:mat,cut=ears(ring,n)
   const inner=border&&q.some(v=>dot(v,n)<.9)&&shrink(ring,n,border)
   for(const s of sides){
    const edge=ring.map((p,i)=>this.add(p,tone%1?n:q[i],tone,s)),id=inner?inner.map(p=>this.add(p,n,tone,s)):edge
    for(const t of cut)this.indices.push(...t.map(i=>id[i]))
    if(inner)ring.forEach((p,i)=>{const j=(i+1)%ring.length;this.indices.push(edge[i],edge[j],id[j],edge[i],id[j],id[i])})
   }
  }
  return Object.assign(faces,{sides})
 }
 // Draw on faces in the pixels of a drawing that shows them.
 look(faces,view,sides=faces.sides){
  const [to,[u,v],w,near]=views[view],seen=faces.flatMap(f=>ears(f.ring,f.n).map(l=>{const ring=l.map(i=>f.ring[i]);return {ring,n:unit(scale(facing(ring),dot(facing(ring),f.n)<0?-1:1))}})).filter(f=>f.n[w]*near>.02)
  const onto=(f,[a,b])=>{const o=f.ring[0],p=[];p[u]=a;p[v]=b;p[w]=o[w]-((a-o[u])*f.n[u]+(b-o[v])*f.n[v])/f.n[w];return p}
  const at=(a,b,lift=0)=>{
   const q=to(a,b);let best,low=Infinity
   for(const f of seen){
    // How far outside the face the spot is, then how near the face is there.
    const turns=f.ring.map((p,i)=>{const r=f.ring[(i+1)%3];return (r[u]-p[u])*(q[1]-p[v])-(r[v]-p[v])*(q[0]-p[u])}),inside=min(...turns)>=0||max(...turns)<=0
    const gone=inside?0:min(...f.ring.map((p,i)=>{const r=f.ring[(i+1)%3],x=r[u]-p[u],y=r[v]-p[v],k=clamp(((q[0]-p[u])*x+(q[1]-p[v])*y)/(x*x+y*y||1),0,1);return Math.hypot(q[0]-p[u]-x*k,q[1]-p[v]-y*k)}))
    const p=onto(f,q),cost=(gone>.3?1e4*gone:0)-near*p[w]
    if(cost<low){low=cost;best=[p,f.n]}
   }
   return [along(best[0],best[1],lift),best[1]]
  }
  return {sides,at,seen,to,onto,u,v}
 }
 // Fill a shape in the pixels of a drawing. It is cut along the edges of the faces that it
 // crosses, so that it lies flat on each of them.
 fill({sides:all,seen,to,onto,u,v},shape,mat,lift=.4,{sides=all}={}){
  const flat=shape.map(([a,b])=>to(a,b)),parts=[]
  for(const f of seen){
   const c=f.ring.map(p=>[p[u],p[v]]),way=(c[1][0]-c[0][0])*(c[2][1]-c[0][1])-(c[1][1]-c[0][1])*(c[2][0]-c[0][0])<0?-1:1
   let l=flat
   for(let i=0;i<3&&l.length;i++){
    const [x,y]=c[i],[x1,y1]=c[(i+1)%3],side=([a,b])=>way*((x1-x)*(b-y)-(y1-y)*(a-x))
    l=l.flatMap((p,j)=>{const q=l[(j+1)%l.length],d=side(p),e=side(q);return [...(d>=0?[p]:[]),...(d<0!==e<0?[blend(p,q,d/(d-e))]:[])]})
   }
   l=l.filter((p,j)=>{const q=l[(j+1)%l.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>.02})
   if(l.length<3)continue
   const ring=l.map(p=>onto(f,p)),size=Math.hypot(...facing(ring));if(size>.05)parts.push({ring,n:f.n,size})
  }
  // All pieces rise the same way, so that no gap opens between them.
  const up=unit(parts.reduce((t,{n,size})=>along(t,n,size),[0,0,0]))
  for(const {ring,n} of parts){
   const cut=ears(ring,n),way=dot(up,n)<.6?n:up
   for(const s of sides){const id=ring.map(p=>this.add(along(p,way,lift),n,mat===ink?.5:mat+.5,s));for(const k of cut)this.indices.push(...k.map(i=>id[i]))}
  }
 }
 // A line on them. One that crosses from face to face is cut like a shape.
 stroke(on,points,w=1.5,mat=ink,lift=.7,o){
  const spots=points.slice(1).flatMap((p,i)=>[0,.25,.5,.75,1].map(k=>on.at(...blend(points[i],p,k))))
  if(spots.every(([p,n])=>dot(n,spots[0][1])>.999&&abs(dot(diff(p,spots[0][0]),n))<.1))return this.line(on,points,w,mat,{n:1,lift,...o})
  points.slice(1).forEach(([x1,y1],i)=>{const [x,y]=points[i],l=Math.hypot(x1-x,y1-y)||1,a=(x1-x)/l*w/2,b=(y1-y)/l*w/2;this.fill(on,[[x-a*.6-b,y-b*.6+a],[x1+a*.6-b,y1+b*.6+a],[x1+a*.6+b,y1+b*.6-a],[x-a*.6+b,y-b*.6-a]],mat,lift,o)})
 }
 // A line along an edge.
 edge(mat,r,...points){this.wire(points,r,mat)}
 // A solid between two rings of corners, each side in its own tone.
 block(a,b,tones,{sides=both,ends=[tones[0],tones[0]]}={}){
  const c=mean([...a,...b])
  return this.facets([[ends[0],...a],[ends[1],...b],...a.map((p,i)=>{const j=(i+1)%a.length;return [tones[i%tones.length],p,a[j],b[j],b[i]]})],{sides,out:p=>diff(p,c)})
 }
}
// A ring with its sides moved in by D, or less if it is narrow.
function shrink(ring,n,d){
 const side=ring.map((p,i)=>diff(ring[(i+1)%ring.length],p)),long=side.map(v=>Math.hypot(...v)),way=dot(facing(ring),n)<0?-1:1,inn=side.map(v=>scale(unit(cross(n,v)),way))
 const k=min(d,.3*Math.hypot(...facing(ring))*2/max(...long),.3*min(...long))
 return ring.map((p,i)=>{const a=inn[(i+ring.length-1)%ring.length],b=inn[i];return along(p,along(a,b,1),k/max(.5,1+dot(a,b)))})
}
// Cut a flat ring into triangles.
function ears(ring,n){
 const left=seq(ring.length,i=>i),list=[],turn=(a,b,c)=>dot(cross(diff(ring[b],ring[a]),diff(ring[c],ring[a])),n),way=dot(facing(ring),n)<0?-1:1
 while(left.length>3){
  const i=left.findIndex((b,i)=>{
   const a=left[(i+left.length-1)%left.length],c=left[(i+1)%left.length]
   return turn(a,b,c)*way>1e-6&&left.every(p=>p===a||p===b||p===c||min(turn(a,b,p)*way,turn(b,c,p)*way,turn(c,a,p)*way)<-1e-6)
  }),k=max(0,i)
  list.push([left[(k+left.length-1)%left.length],left[k],left[(k+1)%left.length]]);left.splice(k,1)
 }
 return [...list,left]
}

// The outside of the bed: a rail that slopes out to a crease, the wall below it with room for
// the wheels, and a blade in front that stands out from the cab. Then the tailgate.
function bed(m){
 const i0=V(1196,303,121),i1=V(1476,303,121),t0=V(1196,303,136),t1=V(1474,303,136),c0=V(1190,325,150),c1=V(1470,326,150),u0=V(1191,331,147),w0=V(1450,331,147.6)
 const g=[[1228,342],[1297,341],[1328,378],[1333,378],[1361,342],[1440,344]].map(([x,y])=>V(x,y,148)),foot=V(1483,413,144),q1=V(1490,402,147),q2=V(1480,402,147),e1=V(1499,402,150),e2=V(1504,413,146)
 const r1=V(1203,374,148),r2=V(1206,400,145),r3=V(1199,404,143),r4=V(1191,388,148),mark=x=>V(x,330.6,147.3)
 const side=m.facets([
  [lime,i0,i1,t1,t0],[bright,t0,t1,c1,c0],[fern,c0,c1,w0,mark(1361),mark(1297),mark(1228),u0],
  [green,u0,mark(1228),g[0],r1,r4],[fern,r4,r1,r2,r3],[green,mark(1228),mark(1297),g[1],g[0]],[green,mark(1297),mark(1361),g[4],g[3],g[2],g[1]],[green,mark(1361),w0,g[5],g[4]],
  [green,g[5],w0,q1,q2],[bright,w0,c1,e1,q1],[pine,q2,q1,e1,e2,foot],
  [moss,t1,c1,V(1477,324,142),V(1481,303,127)],[moss,c1,e1,V(1502,402,145),V(1494,380,139),V(1477,324,142)],[moss,e1,e2,V(1511,413,142),V(1502,402,145)]
 ])
 const on=m.look(side,'side'),over=m.look(side,'plan')
 m.fill(on,[[1198,304.6],[1230,304.6],[1222,319.8],[1189.6,319.8]],lime);m.fill(on,[[1437,304.6],[1473,304.6],[1468.6,321],[1425,321]],lemon)
 m.fill(on,[[1189.6,320],[1468.8,321],[1468,325.4],[1190.6,324.4]],lemon);m.stroke(on,[[1222,319.6],[1425,320.4]],.9,green)
 m.stroke(on,[[1206,305],[1473.6,305]],1.3,lemon,.9);m.stroke(over,[[172,729.4],[440,729.4]],2.2,lemon)
 m.fill(on,[[1228,332],[1297,332],[1297,340],[1228,341]],grass,.3);m.fill(on,[[1361,332],[1449,332.4],[1440,343],[1361,341]],grass,.3);m.fill(on,[[1297,332],[1343,332],[1361,340],[1333,376],[1329,376],[1297,339.6]],green,.3)
 m.edge(ink,.7,c0,c1);m.edge(ink,.55,u0,w0);m.edge(lemon,.95,c1,e1);m.edge(ink,1,V(1477,324,142),V(1494,380,139),V(1502,402,145));m.edge(ink,.6,w0,q1);m.edge(ink,.7,w0,g[5])
 m.edge(lemon,.6,q2,q1,e1);m.edge(ink,1,t1,c1)
 m.fill(on,[[1452.4,334],[1468,329.6],[1496.6,397],[1490,400]],lime,.4)

 // The tailgate, in pixels of the rear drawing.
 const K=[V(1194,303,130),V(1182,325,131),V(1184,333,131),V(1184,388,131),V(1193,404,131)],Z=K.map(([,y,s])=>[0,y,s+1])
 const gate=m.facets([[bright,K[0],K[1],Z[1],Z[0]],[fern,K[1],K[2],Z[2],Z[1]],[leaf,K[2],K[3],Z[3],Z[2]],[fern,K[3],K[4],Z[4],Z[3]],
  [bright,t0,c0,K[1],K[0]],[fern,c0,u0,K[2],K[1]],[grass,u0,r4,K[3],K[2]],[fern,r4,r3,K[4],K[3]],[lime,i0,t0,K[0],Z[0],[0,231,station(1204)],[121,231,station(1204)]]],{out:[.1,.2,1]})
 const back=m.look(gate,'rear'),half=l=>[...l,...l.map(([,y])=>[1522,y]).reverse()]
 m.fill(back,half([[1371,796],[1368.6,818.6]]),lime,.3);m.stroke(back,half([[1364,797.2]]),2.6,lemon,.6)
 m.stroke(back,half([[1368,829.6]]),1.4,lemon,.6);m.fill(back,half([[1369,883.4],[1369,890]]),grass,.3)
 m.fill(back,[[1369.4,831],[1404,831],[1371,865.6]],grass,.4);m.fill(back,[[1369.4,867.4],[1395.6,890.6],[1371.6,909],[1369.4,900]],grass,.5);m.fill(back,[[1369.4,890.6],[1395.6,890.6],[1371.6,909]],green,.6)
 m.stroke(back,[[1403,831],[1370.6,866.6]],.9,lime,.7);m.stroke(back,[[1369,866.6],[1395.6,890.6],[1371,909.6]],1,ink,.9);m.stroke(back,half([[1395.6,890.6]]),.9,ink,.9)
 m.stroke(back,[[1371.6,796],[1368,819],[1368,866],[1370.4,909.6]],1.6);m.stroke(back,[[1346.6,866.6],[1367,866.6]],1.6,lemon)
 m.fill(back,[[1349,868],[1366,868],[1366,889],[1351,889]],grass,.4);m.edge(lemon,.8,t0,c0);m.edge(ink,.7,c0,K[1],Z[1]);m.edge(ink,.6,r4,K[3])
 // Lamps that reach round the corner.
 const lamp=[[1344.6,830.6],[1366.6,830.6],[1366.6,863.6],[1346,863.6]]
 m.fill(back,[[1342.6,829],[1368,829],[1368,865.6],[1344,865.6]],ink,.5);m.fill(back,lamp,red,.8);m.fill(back,[[1351,833.6],[1364,833.6],[1364,857],[1351,859]],rose,1);
 const flash=[[1190,333],[1222,332.6],[1214,343],[1204,350.6],[1191,354.6]]
 m.fill(on,[[1188,331.4],[1225,331.2],[1216,344.6],[1205,352.8],[1188,357]],ink,.5);m.fill(on,flash,red,.8);m.fill(on,[[1191,334.4],[1211,334],[1202,342],[1191,344]],rose,1)
}

// Doors and the front of the cab below the windows, creased like folded paper.
function doors(m){
 const a=V(1481,303,127),b=V(1650,304,128),c=V(1638,360,150),d=V(1528,327,146.6),e=V(1477,324,142),f=V(1494,380,139),g=V(1618,403,147),h=V(1502,402,145),k=V(1511,413,142),l=V(1631,413,144),n=V(1636,391,149),p=V(1666,304,131),q=V(1680,325,150)
 const wall=m.facets([[bright,a,b,c,d,e],[fern,e,d,c,n,g],[pine,e,g,f],[lime,f,g,h],[pine,h,g,l,k],[fern,g,n,l],[bright,b,p,q,c],[fern,c,q,V(1652,364,149),n]])
 const on=m.look(wall,'side')
 m.fill(on,[[1484,305],[1648,306],[1647,309.6],[1483,308]],lemon,.5);m.fill(on,[[1652,306],[1666,312],[1648,336],[1645,340]],lemon,.5);m.fill(on,[[1481,308],[1489,308],[1489,321],[1479,321]],lime,.4)
 m.fill(on,[[1497,382],[1516,386],[1542,401],[1503,401]],lemon,.4);m.stroke(on,[[1502,401.4],[1617,402.4]],1.5,lemon,.8)
 m.edge(lemon,.9,d,c);m.edge(ink,1.5,e,g);m.stroke(on,[[1496,333.6],[1612,397.4]],.9,grass,1.1);m.edge(lemon,.7,f,g);m.edge(ink,.8,g,l);m.edge(leaf,.7,g,n);m.stroke(on,[[1607,387],[1637,361.4]],.9,leaf,.7)
 m.stroke(on,[[1493,304],[1490.6,322],[1491,333],[1498,356],[1514.6,413]],1.5);m.edge(ink,.7,b,c,n);m.stroke(on,[[1660,308],[1686,324]],1,green)
 // The handle: a violet plate over a dark one.
 m.fill(on,[[1503,317.6],[1525,317.6],[1529.6,324],[1526,330.4],[1508,330.4],[1502,324]],ink,.7)
 m.block([[1504.6,319],[1524,319],[1527.4,323.6],[1526,326],[1504.6,326]].map(([x,y])=>on.at(x,y,.4)[0]),[[1505.6,320],[1523.4,320],[1526,323.6],[1525,325.4],[1505.6,325.4]].map(([x,y])=>on.at(x,y,4)[0]),[lilac,violet,plum,plum,violet],{ends:[violet,violet]})
 m.fill(on,[[1506,326.6],[1525.6,326.6],[1523,329.4],[1509,329.4]],plum,1)
}

// Greenhouse: side windows, windscreen, roof and the wall behind the seats.
const arc=(q,top)=>top?1619-8*q*q:1683-22*q*q
function cabin(m){
 const a=V(1466,250,100),b=V(1612,250,100),c=V(1664,303,128),d=V(1438,303,127),e=V(1472,240,95),f=V(1601,240,95),cols=[0,.25,.5,.75,1]
 const high=q=>V(arc(q,true),247+3*q*q,97*q),low=q=>V(arc(q,false),301+2*q*q,114*q),front=q=>V(1609-8*q*q,237.4+2.6*q*q,95*q),rear=q=>V(1472,237+3*q*q,95*q)
 const shell=m.facets([[bright,a,b,c,d],[bright,e,f,b,a],[bright,high(1),b,c,low(1)],[bright,f,b,high(1)],
  ...cols.slice(1).flatMap((q,i)=>{const p=cols[i];return [[glass,high(p),high(q),low(q),low(p)],[bright,front(p),front(q),high(q),high(p)],[lime,rear(p),rear(q),front(q),front(p)],[bright,rear(p),rear(q),V(1467,250,100*q),V(1467,250,100*p)]]}),
  [coal,V(1467,250,0),a,d,V(1460,303,90),V(1460,303,0)]
 ])
 const on=m.look(shell,'side'),pillar=[[1517,249.4],[1593,249.4],[1645,302.6],[1506.6,302.6]]
 m.fill(on,[[1493,250.4],[1501,250.4],[1484.6,302.6],[1476,302.6]],moss);m.fill(on,[[1501.4,250.4],[1505,250.4],[1490,302.6],[1485,302.6]],leaf);m.fill(on,[[1470.6,241.6],[1475,241.6],[1442.6,301],[1440,301]],lemon,.5)
 m.fill(on,pillar,ink,.4);m.fill(on,[[1518.6,251.6],[1592,251.6],[1641.6,300.6],[1508.6,300.6]],glass,.7);m.fill(on,[[1518.6,251.6],[1592,251.6],[1619,278],[1620.6,291.6],[1513,278]],sheen,.9);m.stroke(on,[[1619,277],[1621.6,292],[1622,300.6]],1,pane,1.1)
 m.stroke(on,[[1514.6,250.4],[1504.4,302]],1.4,lemon);m.stroke(on,[[1508,250.4],[1492.6,302.6]],1.5);m.stroke(on,[[1600.6,250.4],[1651.6,302.6]],1.2);m.stroke(on,[[1605,250.4],[1656.6,302.6]],.9,green)
 m.edge(ink,.6,a,b);m.edge(lemon,.9,high(1),low(1));m.edge(lemon,.8,d,a,e);m.edge(ink,.9,d,c);m.edge(lemon,.8,...cols.map(q=>high(q)).map(([x,y,s])=>[x,y+.9,s-.2]))
 m.edge(ink,.9,...cols.map(high));m.edge(ink,1,...cols.map(low));m.edge(lemon,.8,...cols.map(rear));m.edge(ink,1,...cols.map(q=>V(1467,250,100*q)))
 // Light falls across the windscreen in slanted bands.
 const half=shell.filter(f=>f.mat===glass),pan=m.look([...half,...half.map(({ring,n})=>({ring:ring.map(left),n:left(n)}))],'front',once),band=(u,v,mat,lift=.6)=>{const edge=(k,y)=>k-(y-241)*2;m.fill(pan,[[edge(u,238),238],[edge(v,238),238],[edge(v,306),306],[edge(u,306),306]],mat,lift)}
 band(190,214,sheen);band(232,276,sheen)
 m.fill(pan,[[288,236],[332,236],[352,306],[316,306]],pane,.8)
 const top=m.look(shell,'plan')
 m.stroke(top,[[431,753],[431,852.5]],3,lemon,.5);m.stroke(top,[[431,754.6],[596,754.6]],1.5,lemon,.5)
}

// The bonnet: a broad middle, a dark fold on each side of it, and the fenders. Each row holds
// the middle, the two edges of the fold and the crest of the fender.
const crest=rail([1655,231,130],[1664,231,131],[1705,230.5,134],[1740,225,135.4],[1775,216,136],[1812,203,137])
const folds=[
 [[1683,234,0],[1671,233.4,117],[1660,231,123]],[[1705,232.4,0],[1705,230.6,108],[1705,226.4,118.6]],[[1738,228.6,0],[1738,226.4,98],[1738,221.4,111]],[[1775,221.4,0],[1775,218.6,87.4],[1775,212.4,101.6]],[[1812,210,0],[1812,206.4,79],[1812,201.2,90]],[[1853,187,0],[1848,187,74],[1848,187,74]]
].map(r=>r.map(([x,y,c])=>[c,y,station(x)]))
const ridge=folds.map(([,,e],i)=>{const x=[1658,1705,1738,1775,1812][i];if(!x)return e;const [y,c]=crest(x);return [c,y,station(x)]})
function bonnet(m){
 const faces=[]
 for(let i=1;i<folds.length;i++){
  const [a,b]=[folds[i-1],folds[i]]
  faces.push([lime,a[0],a[1],b[1],b[0]],i<5?[grass,a[1],a[2],b[2],b[1]]:[grass,a[1],a[2],b[1]],i<5?[lime,a[2],ridge[i-1],ridge[i],b[2]]:[lime,a[2],ridge[i-1],b[1]])
 }
 m.facets(faces,{out:[0,1,-.2]})
 m.edge(lemon,1,...folds.map(r=>r[1]));m.edge(ink,.6,...folds.map(([,a,b])=>blend(a,b,.55)));m.edge(ink,.7,...folds.map(r=>r[2]))
 m.edge(lemon,.9,...ridge);m.edge(lemon,1.1,folds[5][0],folds[5][1])
}
// The scoop on it, with its vents.
function scoop(m){
 const up=(x,c)=>{let i=1;while(i<5&&station(x)<folds[i][0][2])i++;const [a,b]=[folds[i-1],folds[i]],k=(a[0][2]-station(x))/(a[0][2]-b[0][2]),p=blend(a[0],b[0],k),q=blend(a[1],b[1],k);return lerp(p[1],q[1],c/q[0])}
 const S=[V(1702,289.4,35),V(1785,304,35),V(1832,0,34)];S[2][1]=up(1832,34)+.8
 const foot=rail([1703,62],[1712,64],[1786,61],[1812,47],[1832,34]),brim=x=>{const i=x<1785?0:1,[a,b]=[S[i],S[i+1]];return blend(a,b,(a[2]-station(x))/(a[2]-b[2]))},rim0=[48,up(1686,48)+.6,station(1686)],back=[0,up(1686,0)+.6,station(1686)]
 const rows=[1703,1720,1738,1757,1775,1785,1800,1812,1832].map(x=>[[foot(x),up(x,foot(x))+.8,station(x)],brim(x)]),peak=[0,up(1832,0)+1.6,station(1832)]
 const bulge=m.facets([[grass,back,rim0,S[0],[0,S[0][1],S[0][2]]],[green,rim0,rows[0][0],S[0]],...rows.slice(1).map(([p,q],i)=>[i>5?grass:green,rows[i][0],p,...(i===7?[]:[q]),rows[i][1]])],{out:[.3,1,0]})
 // A narrow shoulder catches light along the crown of the intake.
 const ridge=S.map(([x,y,z],i)=>[x-4,y+(i===2?.3:1.6),z])
 const centre=ridge.map(([,y,z])=>[0,y,z])
 centre[2]=peak
 m.facets([0,1].flatMap(i=>[
  [(i?lime:lemon)+.5,S[i],S[i+1],ridge[i+1],ridge[i]],
  [(i?leaf:lime)+.5,ridge[i],ridge[i+1],centre[i+1],centre[i]]
 ]).concat([[grass+.5,S[0],ridge[0],centre[0],[0,S[0][1],S[0][2]]]]),{out:[0,1,0]})
 m.edge(lemon,.7,ridge[0],centre[0]);m.edge(lemon,.6,ridge[1],centre[1]);m.edge(ink,.7,S[2],peak);m.edge(ink,.8,rim0,...rows.map(r=>r[0]))
 const on=m.look(bulge,'plan'),vent=[[722,803],[734,794.4],[812,795],[836,811.4],[733,811.6]]
 m.fill(on,vent,ink,.5);m.stroke(on,[...vent,vent[0]].map(([x,y])=>[778+(x-778)*.955,803.4+(y-803.4)*.78]),.9,bar,.9)
 for(let i=0;i<9;i++)m.fill(on,[[733+i*9.6,797.4],[737+i*9.6,797.4],[742.4+i*9.6,809.4],[738.4+i*9.6,809.4]],i%2?bar:iron,.8)
}

// The front fenders round the wheels.
function fenders(m){
 const low=[[1680,325,150],[1707,322.6,151],[1740,326,152],[1781,336.6,152]].map(p=>V(...p)),arch=[[1680,329,150],[1702,327.6,150],[1740,331,150],[1772,339.6,150],[1781,345,150],[1800,366,150],[1815,396,149]].map(p=>V(...p)),c2=low[3]
 const high=[V(1666,304,131),ridge[1],ridge[2],ridge[3],ridge[4]]
 const side=m.facets([[bright,high[0],high[1],low[1],low[0]],[bright,high[1],high[2],low[2],low[1]],[bright,high[2],high[3],c2,low[2]],[bright,high[3],high[4],c2],
  [green,low[0],low[1],arch[1],arch[0]],[green,low[1],low[2],arch[2],arch[1]],[green,low[2],c2,arch[4],arch[3],arch[2]],[green,V(1652,364,149),low[0],arch[0]]])
 m.edge(ink,.55,...low)
 const on=m.look(side,'side');m.fill(on,[[1664,306],[1700,306],[1690,320],[1684,322]],lime,.4)
}

// The face: a brow, a green frame that runs down to the jaw on each side, lamps and purple
// blades between them, and the mouth.
function face(m){
 const b0=folds[5][0],b1=folds[5][1],h=ridge[4],c2=V(1781,336.6,152),c0=F(216,347,1857),c1=F(143,347,1853)
 const a1=V(1804,342,141),e1=V(1849,355.4,84),e2=F(97,387,1833),j1=F(99,394,1838),j2=F(107,397,1833),j3=F(102,401,1833),k0=F(74,381,1820),k1=F(72.6,386,1821),k2=F(73,392,1817),o0=V(1822,366,140),o1=V(1818,393,141)
 // The glass of the lamp lies in one plane.
 const lens=(x,y)=>{const [a,b]=F(x,y,0);return [a,b,102.7+.7466*(a-141)+.414*(b-192)]}
 const r1=V(1812,360,139.6),r2=lens(99,361),r3=F(88,382,1827),r4=F(76,381,1816),p1=lens(119,346),p2=lens(130.6,347),p3=F(118,360,1844),p4=lens(109,357)
 const nose=m.facets([
  [fern,b0,b1,c1,c0],[grass,h,b1,e1,a1],[grass,h,a1,c2],[bright,b1,e1,p2,p3,e2,j1],[fern,b1,j1,j2,c1],[lime,j1,e2,k0,k1],[fern,j1,k1,k2,j3],[fern,j1,j3,j2],
  [grass,o0,r1,r4,k0,k1,o1],[fern,k1,k2,o1],[leaf,c2,o0,o1,V(1815,396,149),V(1800,366,150),V(1781,345,150)],[fern,o1,k2,V(1815,396,149)],
  [ink,c2,a1,r1],[ink,c2,r1,o0],[ink,a1,e1,p2,p1,p4,r2,r1],[fern,r1,r2,r3,r4],[lilac,p1,p2,p3,p4],[violet,p4,p3,e2,r3],[plum,r2,p4,r3],[plum,r4,r3,e2,k0]
 ],{out:[.5,.1,-1]})
 m.edge(ink,.7,h,b1);m.edge(ink,.9,c2,a1,e1);m.edge(lemon,.9,b1,j1,k1);m.edge(ink,.8,e1,p3,e2,k0);m.edge(lemon,1,c2,o0);m.edge(leaf,.8,o0,o1);m.edge(orchid,.8,p4,p3);m.edge(ink,.7,r1,r2,p4);m.edge(ink,.6,r2,r3)
 const on=m.look(nose,'front'),side=m.look(nose,'side')
 // A lamp: amber round the corner, a white tube like an L and a lit block inside it.
 m.fill(side,[[1789,341],[1803.4,344],[1810,356.6]],amber,.7)
 m.fill(on,[[73.4,334],[110,344.4],[116,350],[108,355.6],[94,353],[77.6,350]],glass,.5)
 m.fill(on,[[73.4,334],[77.6,335.2],[81.6,347.2],[93,350],[94,353],[77.6,349.6]],white,.9);m.fill(on,[[80,336],[104.6,343],[105.6,345],[81,338.4]],white,.9)
 m.fill(on,[[83,340.6],[108,346.4],[109.6,349.4],[99,350],[95,347.4],[85,346.4]],frost,.8);m.fill(on,[[86,342.4],[95,344.4],[95,346.6],[87,345.4]],white,1);m.fill(on,[[98,345.4],[107.6,347.4],[108,349],[99,348.6]],white,1)

 // The mouth: mesh, a bar of purple light and the lip below.
 const q0=F(216,386,1839),q1=F(143,386,1836),q2=F(122.6,402,1831),v2=F(216,391,1847),v1=F(145,391,1844),v0=F(126,405,1838),w0=F(216,397.4,1845),w1=F(148,397.4,1842),w2=F(130,409,1837)
 const pit=[[216,349],[141,349],[109,395],[123,403],[143,388],[216,388]].map(([x,y])=>F(x,y,1838-(y-349)*.33))
 const maw=m.facets([[coal,...pit],[plum,c1,j2,pit[2],pit[1]],[ink,c0,c1,pit[1],pit[0]]],{out:[0,0,-1]})
 m.facets([[leaf,q0,q1,v1,v2],[leaf,q1,q2,v0,v1],[fern,v2,v1,w1,w0],[fern,v1,v0,w2,w1],[pine,j2,j3,w2,v0],[grape,j2,v0,q2,F(112,394,1832)],[ink,pit[4],pit[5],q0,q1],[ink,pit[3],pit[4],q1,q2],[coal,w0,w1,F(148,402,1828),F(216,402,1828)],[coal,w1,w2,F(130,412,1822),F(148,402,1828)],[coal,j3,w2,F(130,412,1822),F(102,404,1818)]],{out:([x,y,s])=>[0,y<132?-.4:.3,-1]})
 m.edge(lemon,1,v2,v1,v0)
 const net=m.look(maw.slice(0,1),'front',both)
 for(let j=0;j<8;j++)for(let i=0;i<22;i++){
  const y=351+j*4.6,x=113+i*4.9+(j%2)*2.4;if(x>215||y>358.6&&y<371)continue
  m.fill(net,[[x-1.7,y],[x,y-1],[x+1.7,y],[x,y+1]],j%3?bar:iron,.5)
 }
 const glow=[[F(216,360,1846),F(151,360,1843),F(147,365,1842),F(151,370,1841),F(216,370,1844)],[F(216,360,1838),F(151,360,1835),F(147,365,1834),F(151,370,1833),F(216,370,1836)]]
 const tube=m.facets([[grape,...glow[0]],...glow[0].slice(1).map((p,i)=>[plum,glow[0][i],p,glow[1][i+1],glow[1][i]])],{out:([x,y,s])=>[0,(y-163)*.3,-1]}),lit=m.look(tube,'front')
 m.fill(lit,[[154,362.4],[216,362.4],[216,368.4],[154,368.4]],lilac,.5);m.fill(lit,[[156,364],[216,364],[216,367],[156,367]],neon,.8)
}

// The bumper below the face: a faceted corner with a dark panel, the sockets of the tusks, and
// a guard of two blades with bars and a slatted plate between them.
function bumper(m){
 const u1=V(1810,399,147),u2=V(1821,400,139),u3=V(1844,411,100),u4=V(1845,412,72),l1=V(1816,434,141),l2=V(1823,431,135),l3=V(1834,439,100),l4=V(1834,441,72),d1=V(1818,456,131),d2=V(1830,457,100),d3=V(1830,457,72)
 const far=x=>p=>[p[0]-4,p[1],station(x)],back=far(1815)
 const corner=m.facets([[violet,u1,u2,l2,l1],[grape,u2,u3,l3,l2],[grape,u3,u4,l4,l3],[plum,l1,l2,d1],[plum,l2,l3,d2,d1],[dusk,l3,l4,d3,d2],[violet,u1,u2,V(1813,397,139)],[night,u2,u3,u4,V(1819,400,72),V(1813,397,139)],[night,u1,l1,d1,back(d1),back(u1)],[night,d1,d2,d3,back(d3),back(d1)]],{out:([x,y,s])=>[x-90,y-106,s-station(1808)]})
 m.edge(orchid,.8,u1,u2,u3);m.edge(violet,.9,u2,l2,l3);m.edge(violet,.7,l1,l2);m.edge(violet,.7,l2,d1)
 const on=m.look(corner,'front');m.fill(on,[[79,404.6],[111,414],[111,431],[104,433],[84,428]],slate,.4);m.stroke(on,[[79,404.6],[84,428],[104,433]],.8,lilac,.6);m.stroke(on,[[79,404.6],[111,414]],1,ink,.6)
 // The socket.
 const ring=(at,k)=>[[-19,-20],[9,-23],[20,-14],[22,8],[12,22],[-15,24],[-21,12]].map(([x,y])=>[94+x*k,99-y*k,station(at)+x*.5])
 m.block(ring(1838,.92),ring(1819,1.1),[lilac,violet,violet,grape,plum,dusk,grape],{ends:[dusk,night]});m.edge(orchid,.6,...[0,1,2,3].map(i=>ring(1838,.93)[i]))

 // The guard. Each row: along the side drawing, then the inner and outer edge.
 const rows=[[1846,401,53,69],[1858,411.6,53,69],[1854,436,51.6,67],[1841,457,50,64],[1803,488.6,45,58]],line=rows.map(([x,y,a,b])=>[V(x,y,a),V(x,y,b)]),deep=line.map(([a,b],i)=>[a,b].map(p=>[p[0],p[1]+(i>2?10:0),p[2]+(i>2?8:13)]))
 m.facets([...line.slice(1).flatMap(([a,b],i)=>{const [c,d]=line[i],[e,f]=deep[i],[g,h]=deep[i+1];return [[i?i<3?plum:dusk:lilac,a,b,d,c],[i?grape:violet,b,d,f,h],[night,a,c,e,g]]}),[plum,...line[4],...[...deep[4]].reverse()],[violet,...line[0],...[...deep[0]].reverse()]],{out:([x,y,s])=>[(x-58)*3,(y-90)*.1,-10]})
 m.edge(orchid,.8,line[1][0],line[1][1]);m.edge(violet,.9,...line.slice(1).map(l=>l[1]));m.edge(grape,.7,...line.slice(1).map(l=>l[0]))
 const spot=(y,out=0)=>{const l=[[402,1846],[411.6,1854],[436,1850],[457,1837],[488.6,1799]];let i=1;while(i<4&&l[i][0]<y)i++;return lerp(l[i-1][1],l[i][1],(y-l[i-1][0])/(l[i][0]-l[i-1][0]))+out},wide=y=>lerp(53.6,45,clamp((y-412)/76,0,1))
 const level=(y,o)=>[V(spot(y,o),y,0),V(spot(y,o),y,wide(y))],rungs=[[404,-8],[406,0],[411,4],[421.6,2],[424,-7],[442,-7],[444,1],[449.6,3],[456,1],[459,-4],[489,-4]].map(([y,o])=>level(y,o)),tones=[iron,bar,iron,coal,coal,iron,bar,iron,coal,coal]
 const plate=m.facets([...rungs.slice(1).map(([a,b],i)=>[tones[i],a,b,rungs[i][1],rungs[i][0]]),[coal,...rungs[10],V(1776,488,45),V(1776,488,0)]],{out:[0,.1,-1]})
 m.edge(steel,.6,...rungs[2]);m.edge(steel,.5,...rungs[7])
 const mesh=m.look(plate,'front');for(const x of [176,190,204])m.stroke(mesh,[[x,426],[x-2,443]],1,ink,.5);m.stroke(mesh,[[168,434],[216,434]],.8,ink,.5)
 for(const x of [172,192,212])m.fill(mesh,[[x,461],[x+9,461],[x+8.6,487],[x+.6,487]],ink,.5);m.stroke(mesh,[[183,461],[183,487]],.9,bar,.5);m.stroke(mesh,[[203,461],[203,487]],.9,bar,.5)
 // Keep the chassis rail inside the tyre's swept path.
 m.block([V(1822,452,42),V(1822,452,52),V(1818,478,52),V(1800,487,42)],[V(1776,452,42),V(1776,452,52),V(1776,478,52),V(1776,487,42)],[coal,iron,coal,coal])
}

// Tusks: a light inner face and a dark outer one that meet in a ridge. Each curls out of its
// socket, forward and up, and ends in a point that leans back in.
const curl=rail([0,96,99,82,15.8],[1,109,94.6,53,16.7],[2,124,101,25,17.4],[3,137,118,4,16.7],[4,144,142,-5,14.8],[5,143.5,166,-1,11.6],[6,139,188,13,7.8],[7,132,203,30,3.7],[8,124,213.5,47,.3])
function tusks(m){
 const n=32,core=[126,160,66],rows=seq(n+1,i=>{
  const t=i/n*8,[x,y,s,r]=curl(t),a=curl(max(0,t-.02)),b=curl(min(8,t+.02)),way=unit(diff(b,a).slice(0,3)),c=[x,y,s],to=diff(core,c),inn=unit(along(to,way,-dot(to,way))),out=cross(way,inn)
  // Inner edge, the ridge in front, outer edge and the ridge behind.
  return [[1,0],[.5,.48],[-.38,.66],[-.78,.42],[-1,0],[-.78,-.42],[-.38,-.66],[.5,-.48]].map(([u,v])=>along(along(c,inn,u*r),out,v*r))
 })
 const tone=(j,i)=>{const k=min(i,7-i);return k<2?j<1?horn:ivory:k===2?horn:shade}
 m.loft(rows,tone,{loop:true});m.facets([[horn,...rows[0]]],{out:[-1,0,.6]})
 const trace=(i,mat,w,from=1,to=n-1)=>m.edge(mat,w,...rows.slice(from,to).map(r=>r[i]))
 trace(0,white,.75);trace(4,steel,.5);trace(2,frost,.45);trace(6,frost,.45)
}

// Purple arches: a bevel that leans out to a bright ridge, and a lip under it.
function arches(m){
 const sets=[
  [[1630,416],[1636,390],[1653,362],[1680,329],[1702,327.6],[1740,331],[1772,339.6],[1800,366],[1816,396]],
  [[1636,417],[1645,388],[1664,362],[1688,338.4],[1703,336.6],[1740,339.6],[1768,348.6],[1793,372],[1809,396]],
  [[1639,417.6],[1649,392],[1671,364],[1692,345],[1705,343],[1739,346],[1763,354],[1786,376],[1802,397]]
 ],rear=[
  [[1206,398],[1203,374],[1228,342],[1297,341],[1328,378],[1333,378],[1361,342],[1440,344],[1483,414]],
  [[1212,396],[1210,378],[1231,351],[1295,350.6],[1321,381],[1338,381],[1364,350.6],[1437,353],[1476,414]],
  [[1216,397],[1215.6,382],[1234,357],[1291,357.6],[1316,387],[1343,387],[1367,357],[1432,359.6],[1468,413]]
 ]
 for(const [lines,low,tones] of [[sets,[149,167,164],i=>i>6||i<1?[grape,plum]:[lilac,grape]],[rear,[147,166,163],i=>i===4?[grape,plum]:i<1?[plum,dusk]:[lilac,grape]]]){
  const [a,b,c]=lines.map((l,j)=>l.map(([x,y],i)=>V(x,y,low[j]-(i===0||i===l.length-1?3:0)))),d=c.map(([x,y,s])=>[x-44,y+1,s])
  m.facets(a.slice(1).flatMap((p,i)=>{const [t,u]=tones(i);return [[t,a[i],p,b[i+1],b[i]],[u,b[i],b[i+1],c[i+1],c[i]],[ink,c[i],c[i+1],d[i+1],d[i]]]}).concat([[plum,a[0],b[0],c[0],d[0]],[plum,a.at(-1),b.at(-1),c.at(-1),d.at(-1)]]),{out:([x,y,s])=>x<150?[0,-1,0]:[1,.2,0]})
  m.edge(orchid,.8,...b.slice(1,-1));for(const i of lines===sets?[3,6]:[2,3,6,7])m.edge(orchid,.6,a[i],b[i])
 }
}

// Side steps.
function steps(m){
 m.facets([[grape,V(1476,413,145),V(1640,415,147),V(1640,421,153),V(1474,421,153)],
  [violet,V(1474,421,153),V(1517,421,153),V(1497,445,158),V(1480,446,156)],[plum,V(1517,421,153),V(1600,421,153),V(1590,428,154),V(1516,428,154)],
  [violet,V(1600,421,153),V(1640,421,153),V(1637,452,156),V(1630,450,157)],[coal,V(1516,428,149),V(1592,428,149),V(1600,440,149),V(1584,446,149),V(1514,446,149),V(1504,440,149)],
  [night,V(1480,446,156),V(1497,445,158),V(1497,449,110),V(1480,449,110)],[night,V(1630,450,157),V(1637,452,156),V(1637,452,110),V(1620,449,110)]],{out:([x,y])=>[1,y<90?-3:y>115?.4:0,0]})
 m.edge(orchid,.6,V(1474,421,153),V(1517,421,153),V(1497,445,158));m.edge(orchid,.6,V(1600,421,153),V(1630,450,157))
 // The tread hangs in a frame that stands out.
 const ring=[[1498,440],[1516,447],[1585,447],[1598,434],[1608,441],[1594,455],[1512,455],[1496,448]]
 m.block(ring.map(([x,y],i)=>V(x,y,i===3||i===0?160:168)),ring.map(([x,y])=>V(x,y,146)),[violet,violet,violet,violet,plum,plum,plum,grape],{ends:[grape,night]})
 m.edge(orchid,.6,...[0,1,2,3].map(i=>V(...ring[i],i===3||i===0?160.4:168.4)))
 m.facets([[iron,V(1512,445.4,149),V(1589,445.4,149),V(1585,446.4,167),V(1516,446.4,167)]],{out:[0,1,0]})
 const on=m.look(m.facets([[undefined,V(1512,445.2,149),V(1589,445.2,149),V(1585,446.2,167),V(1516,446.2,167)]],{out:[0,1,0]}),'plan')
 for(let i=0;i<9;i++)for(let j=0;j<2;j++)m.fill(on,[[531+i*7.6,685+j*6],[535+i*7.6,685+j*6],[535+i*7.6,688.6+j*6],[531+i*7.6,688.6+j*6]],j?bar:ink,.5)
}

// Inside the bed: the floor with its ribs, a purple box along each side with blocks on it, a
// toothed bar across the back, and two braces that climb to the roof in two steps.
function cargo(m){
 const s=station,floor=172
 const well=m.facets([[coal,[0,floor,s(1440)],[77,floor,s(1440)],[77,floor,s(1262)],[0,floor,s(1262)]],[grape,[0,floor+14,s(1262)],[77,floor+14,s(1262)],[77,floor+4,s(1204)],[0,floor+4,s(1204)]],[plum,[0,floor,s(1262)],[77,floor,s(1262)],[77,floor+14,s(1262)],[0,floor+14,s(1262)]],
  [dusk,[0,231,s(1204)],[121,231,s(1204)],[121,floor+4,s(1208)],[0,floor+4,s(1208)]],[dusk,[0,floor,s(1440)],[77,floor,s(1440)],[90,231,s(1452)],[0,231,s(1452)]]],{out:[0,1,0]})
 const on=m.look(well,'plan')
 m.fill(on,[[250,774],[404,774],[404,852.6],[250,852.6]],bar,.3);m.fill(on,[[404,774],[424,774],[424,852.6],[404,852.6]],iron,.3);m.fill(on,[[250,774],[424,774],[404,786],[250,780]],iron,.5)
 for(const y of [804,822.6,840])m.stroke(on,[[404,y+2.4],[262,y+2.4],[262,y-2.4],[404,y-2.4]],1,ink,.6);for(const y of [800.4,819,836.6])m.stroke(on,[[266,y],[400,y]],.9,steel,.8)
 // The boxes along the sides, and the rail over them.
 const pod=m.facets([[plum,[121,206,s(1204)],[121,206,s(1462)],[121,231,s(1462)],[121,231,s(1204)]],[violet,[77,206,s(1210)],[77,206,s(1462)],[121,206,s(1462)],[121,206,s(1210)]],[plum,[77,floor,s(1210)],[77,floor,s(1462)],[77,206,s(1462)],[77,206,s(1210)]],[dusk,[77,floor,s(1210)],[121,floor,s(1210)],[121,206,s(1210)],[77,206,s(1210)]]],{out:([x,y])=>[y>205?0:-1,y>205?1:0,0]})
 const shelf=m.look(pod,'plan');m.fill(shelf,[[270,759],[324,759],[324,773.6],[270,773.6]],lilac,.4);m.stroke(shelf,[[262,729],[262,774]],1,ink,.6);m.stroke(shelf,[[268,746],[336,746]],1.2,plum,.5)
 // Each block: its foot and its top along the side drawing, and how wide it is.
 const wedge=(l,c0,c1,tones,ends=[grape,violet])=>m.block(l.map(([x,y])=>V(x,y,c0)),l.map(([x,y])=>V(x,y,c1)),tones,{ends})
 wedge([[1206,306],[1213,293],[1241,293],[1246,306]],82,123,[violet,lilac,grape,plum])
 wedge([[1319,306],[1329,290],[1388,290],[1388,306]],106,123,[grape,lilac,grape,plum],[plum,violet]);m.edge(orchid,.6,V(1319,304,123.3),V(1329,290,123.3),V(1388,290,123.3))
 wedge([[1288,306],[1298,291],[1322,291],[1316,306]],100,123,[grape,lilac,grape,plum],[plum,violet]);m.edge(orchid,.6,V(1289,304,123.3),V(1298,291,123.3),V(1322,291,123.3))
 const tri=wedge([[1240,306],[1255,280.6],[1269,280.6],[1291,306]],88,120,[violet,lilac,violet,plum],[grape,violet]);m.edge(orchid,.8,V(1241,304,120.4),V(1255,280.6,120.4),V(1269,280.6,120.4),V(1290,304,120.4))
 const gap=m.look(tri,'side');m.fill(gap,[[1259,286],[1274,301],[1246,301]],ink,.4);m.fill(gap,[[1259.4,289],[1269,299],[1250,299.6]],plum,.6)
 wedge([[1268,306],[1275,281],[1291,281],[1302,295],[1302,306]],62,96,[grape,lilac,violet,grape,plum],[plum,grape]);wedge([[1296,306],[1299,284],[1305,282],[1314,282],[1328,295],[1328,306]],72,98,[grape,lilac,lilac,violet,grape,plum],[plum,grape])
 for(const [x0,x1,y,c0,c1] of [[1277,1289,281,66,92],[1306,1313,282,76,94],[1257,1267,280.6,92,116]])m.facets([[grape,V(x0,y-.5,c0+4),V(x1,y-.5,c0+4),V(x1,y-.5,c1-4),V(x0,y-.5,c1-4)]].map(([,...r])=>[grape+.5,...r]),{out:[0,1,0]})
 // The bar across the back: a slope with teeth of uneven width over a plain foot.
 m.facets([[violet,[0,258,s(1265)],[79,258,s(1265)],[79,258,s(1270)],[0,258,s(1270)]],[grape,[0,258,s(1265)],[79,258,s(1265)],[79,241,s(1236)],[0,241,s(1236)]],[violet,[0,241,s(1236)],[79,241,s(1236)],[79,236,s(1232)],[0,236,s(1232)]],[plum,[0,236,s(1232)],[79,236,s(1232)],[79,190,s(1229)],[0,190,s(1229)]],[plum,[0,258,s(1270)],[79,258,s(1270)],[79,172,s(1276)],[0,172,s(1276)]]],{out:([x,y,z])=>[0,.5,z-s(1262)]})
 const tooth=(a,b,own)=>{
  const at=(x,k,h)=>[x,lerp(257,242,k)+h*.84,lerp(s(1263.6),s(1238),k)+h*.5]
  m.block([at(a,0,0),at(b,0,0),at(b,1,0),at(a,1,0)],[at(a+1.2,.04,3),at(b-1.2,.04,3),at(b-1.2,.97,3),at(a+1.2,.97,3)],[lilac,plum,violet,plum],{...own,ends:[grape,violet]})
 }
 m.edge(orchid,.8,[0,258,s(1265)],[79,258,s(1265)]);m.edge(orchid,.8,[0,241,s(1236)],[79,241,s(1236)])
 tooth(-7,7,{sides:once});for(const [a,b] of [[9,17],[20,30],[32,38],[41,53],[56,60],[63,74]])tooth(a,b)

 // The braces: one piece on each side that climbs in two steps and leans in with the cab.
 // Both steps are frames round dark slats.
 const outer=y=>lerp(97,124,(y-250)/53),inner=y=>lerp(77,89,(y-243)/60),climb=[[1380,303],[1404,269.5],[1424,250],[1468,241.5],[1468,303]]
 const brace=m.facets([[violet,...climb.map(([x,y])=>V(x,y,outer(y)))],[plum,...climb.map(([x,y])=>V(x,y,inner(y)))],...climb.slice(1,4).map(([x,y],i)=>{const [a,b]=climb[i];return [i>1?lilac:violet,V(a,b,inner(b)),V(a,b,outer(b)),V(x,y,outer(y)),V(x,y,inner(y))]})],{out:([x,y,z])=>[(x-lerp(106,87,(y-231)/61))*2,y-240,z-s(1440)]})
 const flank=m.look(brace.slice(0,1),'side',both)
 m.fill(flank,[[1404,269.6],[1462,267],[1461,270],[1403,272.6]],lilac);m.stroke(flank,[[1404,270],[1462,267.4]],1.2,orchid);m.stroke(flank,[[1403,273],[1461,270.4]],1,ink)
 m.fill(flank,[[1410,277],[1458,275],[1454,283],[1405,283.6]],night,.6);m.fill(flank,[[1409,279.4],[1456,277.6],[1455,280],[1407,281]],plum,.8);m.stroke(flank,[[1405,284],[1453,283]],1.2,orchid,.9);m.fill(flank,[[1402,290.6],[1449,290.6],[1443,302],[1396,302]],grape,.6);m.stroke(flank,[[1402,290.4],[1449,290.4]],1.2,orchid,.9)
 m.fill(flank,[[1430,262],[1438,256.4],[1462,253],[1457,265],[1424,267.4]],night,.6);m.fill(flank,[[1434,264],[1444,258],[1459,256.6],[1456,263]],coal,.8);m.stroke(flank,[[1428,266],[1437,257],[1461,253.6]],1,orchid,.9)
 for(const [x0,y0,x1,y1] of [[1380,303,1404,269.5],[1404,269.5,1424,250]]){
  const spot=(u,v,h)=>{const x=lerp(x0,x1,v),y=lerp(y0,y1,v),n=unit([0,(x1-x0)*1.07,y0-y1]);return along(V(x,y,lerp(inner(y),outer(y),u)),n,h)}
  const on={sides:both,at:(u,v,h=0)=>[spot(u,v,h),unit([0,(x1-x0)*1.07,y0-y1])]}
  m.art(on,[[.18,.14],[.84,.14],[.84,.88],[.18,.88]],night,.5,{cell:9});for(const k of [.2,.43,.66])m.art(on,[[.18,k],[.84,k],[.84,k+.13],[.18,k+.13]],grape,.9,{cell:9})
  m.edge(orchid,.6,spot(0,1,0),spot(1,1,0))
 }
 for(const f of [outer,inner])m.edge(orchid,.7,...climb.slice(0,4).map(([x,y])=>V(x,y,f(y))))
}

// The rear bumper, in pixels of the rear drawing: a dark middle and a purple frame on each
// side with a grille in it. Below it the pipes, the axle and the hook.
function stern(m){
 const at=1183,out=1176,inside=1185,lay=(l,x)=>l.map(([u,v])=>B(u,v,x)),frame=(l,tones,o)=>m.block(lay(l,out),lay(l,inside),tones,o)
 m.facets([[coal,...lay([[1434,911],[1522,911],[1522,950],[1454,950]],at-2)],[ink,...lay([[1352,911],[1440,911],[1456,951],[1384,954],[1366,940]],at+2)],[ink,...lay([[1434,911],[1522,911]],at-2),...lay([[1522,911],[1434,911]],inside)]],{out:([x,y])=>[0,y>128?1:0,1]})
 frame([[1348,914.6],[1362,916.6],[1362,924],[1346,920]],[lilac,violet,violet,violet],{ends:[violet,night]})
 frame([[1362,916.6],[1436,917],[1438.6,925],[1362,924]],[lilac,lilac,violet,grape],{ends:[violet,night]})
 frame([[1346,920],[1362,924],[1377,950],[1368,947],[1354,938]],[violet,grape,plum,plum,plum],{ends:[dusk,night]})
 frame([[1431,925],[1439.6,923],[1455,949.6],[1452,957.6]],[violet,lilac,plum,plum],{ends:[grape,night]})
 m.block(lay([[1452,951],[1522,951],[1522,957.6],[1452,957.6]],out),lay([[1452,951],[1522,951],[1522,957.6],[1452,957.6]],inside),[violet,plum,plum,plum],{ends:[grape,night]})
 const line=(mat,r,...l)=>m.edge(mat,r,...lay(l,out).map(([x,y,s])=>[x,y,s+.6]));line(orchid,.8,[1348,915],[1362,917],[1436,917.4],[1455,949.6]);line(orchid,.8,[1452,951.4],[1522,951.4]);line(orchid,.6,[1362,924],[1377,949]);line(orchid,.6,[1362,924],[1431,925])
 const grille=m.look(m.facets([[undefined,...lay([[1352,911],[1440,911],[1456,951],[1384,954],[1366,940]],at+1)]],{out:[0,0,1]}),'rear')
 for(const [y,a,b] of [[929,1368,1430],[934,1371,1433],[939,1374,1436],[944,1377,1439]])m.fill(grille,[[a,y],[b,y],[b+1,y+2.4],[a+1,y+2.4]],iron,.6);m.stroke(grille,[[1380,949],[1444,951]],1.4,bar,.7)
 // The sides of it.
 m.facets([[slate,V(1185,399,141),V(1195,399,145),V(1187,424,134),V(1187,424,132)],[plum,V(1182,399,139),V(1186,399,142),V(1187,424,133),V(1184,420,134)]],{out:[1,0,0]})
}
// The same outlet locates the metal lip and the boost flame.
const outlet=[61,45.6,788]
function pipe(m){
 // It points out and down a little. Light runs along it.
 const a=[43,64,700],b=outlet,way=unit(diff(b,a)),u=unit(cross(way,[0,1,0])),v=cross(u,way),ring=(k,r)=>seq(18,i=>{const w=tau*i/18;return along(along(blend(a,b,k),u,r*cos(w)),v,r*sin(w))})
 const tone=i=>{const h=sin(tau*(i+.5)/18);return h>.86?ivory:h>.5?white:h>.1?ivory:h>-.3?horn:shade}
 m.loft([ring(0,13),ring(.97,16.4),ring(1,16)],(j,i)=>tone(i),{loop:true,sides:exhaustSide});m.loft([ring(1,16),ring(1,13.4)],()=>steel+.5,{loop:true,sides:exhaustSide});m.loft([ring(1,13.4),ring(.7,12.6),ring(.7,.1)],()=>ink,{loop:true,sides:exhaustSide})
 m.wire([...ring(1.002,15.8),ring(1.002,15.8)[0]],.7,white,{sides:exhaustSide})
}

// Frame, axles and the dark above the wheels.
function floor(m){
 const box=(x0,x1,y0,y1,c,tones=[coal])=>m.facets([[tones[0],V(x0,y0,c),V(x1,y0,c),V(x1,y1,c-4),V(x0,y1,c-4)],[ink,V(x0,y1,c-4),V(x1,y1,c-4),V(x1,y1,0),V(x0,y1,0)],[coal,V(x0,y0,0),V(x0,y0,c),V(x0,y1,c-4),V(x0,y1,0)],[coal,V(x1,y0,0),V(x1,y0,c),V(x1,y1,c-4),V(x1,y1,0)]],{out:([x,y,s])=>[x*.3,y-130,(s-station((x0+x1)/2))*.6]})
 box(1200,1630,360,446,74);box(1630,1812,360,446,36);box(1477,1630,440,463,112);box(1500,1620,440,470,84,[iron]);box(1196,1300,446,468,68,[iron]);box(1194,1210,440,478,15)
 // The front liners leave room for the tread at full steering lock.
 const well=(back,front,top,inner,outer,upper=back)=>{
  const a=V(upper,top,inner),b=V(front,top,inner),c=V(front,450,inner),d=V(back,450,inner)
  const e=V(upper,top,outer),f=V(front,top,outer)
  m.facets([[ink,a,b,c,d]],{out:[1,0,0]})
  m.facets([[ink,a,b,f,e],[ink,a,e,V(back,450,outer),d],[ink,b,f,V(front,450,outer),c]],{out:[0,-1,0],border:0})
 }
 well(1630,1816,348,36,136)
 well(1185,1476,350,74,140,1204)
}

// The rack: a hoop across the roof in front and behind, a bar along each side, and two lamps.
function rack(m){
 const tube=(l,r=5.2)=>{
  m.tube(l.map(p=>[...p,r]),(u,a)=>{const h=cos(tau*(a+.06));return h>.9?steel:h>.5?bar:h>-.2?iron:coal},{n:10,k:0,sides:both})
 }
 const bend=(a,b,c,n=5,k=.5)=>seq(n,i=>{const t=i/(n-1),p=blend(a,b,1-k),q=blend(b,c,k);return blend(blend(p,b,t),blend(b,q,t),t)})
 const hoop=(x,foot,y=219)=>{const a=V(foot,241,92),b=V(x,y+1,82),c=V(x,y,0);tube([a,...bend(a,b,[62,b[1],b[2]]),c])}
 hoop(1585,1585,220);hoop(1502,1487,219)
 const a=V(1476,240,73),b=V(1502,219,73),c=V(1594,220.6,73);tube([a,...bend(a,b,[73,b[1],station(1524)]),c])
 // A lamp: a dark bowl, a purple ring and a bright glass with a cross.
 const C=[58,317.6,0],at=(r,w,x)=>[C[0]-r*.92*cos(w),C[1]+r*.92*sin(w),station(x)]
 const bowl=[[1584,.1],[1585,8],[1588,13],[1593,17.4],[1600,20.4],[1608,22],[1611,22.4]],up=w=>sin(w)
 m.turn(at,[...bowl,[1617,22.4],[1619,20.6],[1619,17],[1617.6,16.6]],[iron,iron,iron,iron,iron,w=>up(w)>.55?bar:up(w)>-.2?iron:coal,w=>up(w)>.5?lilac:up(w)>-.3?violet:grape,w=>up(w)>0?orchid:violet,grape,ink],{n:28})
 m.turn(at,[[1618,16.8],[1621,12],[1622.4,.1]],[frost,frost],{n:20,bare:()=>true})
 const lens=m.panel((a,b)=>[C[0]-a,C[1]+b,station(1622.6-4.4*min(1,(a*a+b*b)/282))],[1,1],[0,0,-1]),disc=(r,n=20)=>seq(n,i=>[r*.92*cos(tau*i/n),r*.92*sin(tau*i/n)]),o={cell:6}
 m.art(lens,disc(16.4),mist,.3,o);m.art(lens,disc(14.4),frost,.5,o)
 const turned=(l,w)=>l.map(([a,b])=>[.92*(a*cos(w)-b*sin(w)),.92*(a*sin(w)+b*cos(w))])
 for(const w of [0,1,2,3].map(i=>PI/2*i))m.art(lens,turned([[3,-3],[11.6,-6],[13.6,0],[11.6,6],[3,3]],w),white,.7,o)
 for(const w of [.72,PI-.72,PI+.72,-.72]){m.art(lens,turned([[3,-1.7],[14.6,-1.7],[14.6,1.7],[3,1.7]],w),horn,.9,o);m.art(lens,turned([[3,-.8],[14.2,-.8],[14.2,.8],[3,.8]],w),mist,1.1,o)}
 m.art(lens,[[-5,-3],[5,-3],[5,3],[-5,3]],mist,1.3,o);m.art(lens,[[-3.8,-2],[3.8,-2],[3.8,2],[-3.8,2]],white,1.5,o)
 tube([V(1600,238,58),V(1600,241,58)],4)
}

// A wheel: a tall tyre with three rows of blocks, and a deep rim with six spokes.
const axles=[[1723,79],[1401,75],[1259.5,75]].map(([x,r])=>({s:station(x),r,k:r/79}))
function wheel(side,{s,r,k},detail){
 const m=new Hauler(),sides=[side],P=(q,a,x)=>[x,r+k*q*sin(a),s-k*q*cos(a)],n=detail?36:18
 // How much light falls on a spot that faces the angle A, from above and behind.
 const lit=(a,from,mats)=>{const c=cos(a-2.1);return c>from?mats[0]:mats[1]}
 m.turn(P,[[80,.1],[80,56],[84,63],[93,68.6],[170,68.6],[178.6,65]],[ink,tread,tread,tread,tread],{n,sides,bare:()=>true})
 m.turn(P,[[178.6,65],[180.6,63.8],[181.2,62.6],[182.4,58.6],[182,52.6],[179,46.6],[179.6,46.2],[181.2,45.4],[181,43.6],[176,42.4],[161,40.4],[160,38.6]],[a=>lit(a,.1,[steel,lug]),a=>lit(a,-.3,[dust,lug]),lug,a=>lit(a,.5,[rubber,lug]),a=>lit(a,-.1,[tread,rubber]),ink,a=>lit(a,.1,[steel,rim]),a=>lit(a,-.2,[rim,lilac]),a=>lit(a,.1,[dusk,grape]),a=>lit(a,-.3,[night,plum]),ink],{n,sides,bare:()=>true})
 m.turn(P,[[160,38.8],[158,.1]],[ink],{n,sides})
 // Blocks, lower in the gaps of the outer row. Each row lies half a step from the next.
 const count=18,step=tau/count
 const block=(row,a,w,low,lean,mats,light)=>{
  const top=row.map(([x,q],c)=>[P(q,a-w+lean*c,x),P(q,a+w+lean*c,x)]),foot=row.map(([x],c)=>{const g=low[c],e=w*1.1+.012;return [P(g,a-e+lean*c,x),P(g,a+e+lean*c,x)]}),last=row.length-1,mid=P(60,a,row[0][0]/2+row[last][0]/2)
  m.facets([...top.slice(1).map(([p,q],c)=>[mats[c],p,q,top[c][1],top[c][0]]),...top.slice(1).flatMap(([p,q],c)=>[[tread,p,top[c][0],foot[c][0],foot[c+1][0]],[tread,q,top[c][1],foot[c][1],foot[c+1][1]]]),[tread,...top[0],foot[0][1],foot[0][0]],[tread,...top[last],foot[last][1],foot[last][0]]],{sides,out:p=>diff(p,mid),border:detail?2:0})
  if(light)m.wire([top[1][0],top[1][1],top[2][1]],.32,dust,{sides})
 }
 for(let i=0;i<count;i++){
  const a=step*i,w=step*(.3+.02*(i%3))
  block([[152,78.4],[178,78.8],[184.4,66]],a,w,[67,67,63],.035,[lug,i%2?rubber:lug],detail)
  block([[80,70],[84,78],[110,78.6]],a+.04,w*1.06,[62,66,67],-.02,[rubber,lug])
  if(!detail)continue
  block([[115,78.8],[146,78.8]],a+step/2,w*1.1,[67,67],.03,[lug]);block([[156,73.6],[177,73.6],[181.6,65]],a+step/2,step*.14,[67,67,63],0,[rubber,rubber])
 }
 // Six spokes bow out to the rim: grey on top, purple down both sides, with a bright foot.
 const shape=[[12,163,8,5],[32.5,169,8.6,5.8],[41.8,177,10.6,7.4]]
 for(let i=0;i<6;i++){
  const w=PI/2+tau*i/6,under=sin(w)<.1,ray=(q,b,x)=>[x,r+k*(q*sin(w)+b*cos(w)),s-k*(q*cos(w)-b*sin(w))],top=shape.map(([q,x,,b])=>[ray(q,-b,x+2.4),ray(q,b,x+2.4)]),foot=shape.map(([q,x,b])=>[ray(q,-b,x-1),ray(q,b,x-1)])
  m.facets([0,1].flatMap(j=>[[j?under?rim:slate:under?lug:rubber,...top[j],top[j+1][1],top[j+1][0]],...[0,1].map(e=>[under?grape:plum,top[j][e],top[j+1][e],foot[j+1][e],foot[j][e]])]).concat([[plum,...top[2],foot[2][1],foot[2][0]]]),{sides,out:([x,y,z])=>{const o=ray(25,0,160);return [(x-o[0])*.3+1,(y-o[1])*.2,(z-o[2])*.2]}})
  if(detail){for(const e of [0,1])m.wire(top.map(p=>p[e]),.5,lilac,{sides});m.wire(top[1],.45,ink,{sides})}
 }
 const nut=detail?24:12
 m.turn(P,[[164,18],[169,17.4],[170,16],[170,11]],[ink,a=>lit(a,.3,[rim,slate]),a=>lit(a,-.4,[slate,night])],{n:nut,sides});m.turn(P,[[169,11.6],[177,10.8],[178.4,9.4],[178.2,8],[178.8,.1]],[a=>lit(a,.4,[bar,iron]),a=>lit(a,.2,[steel,bar]),coal,bar],{n:nut,sides,bare:i=>i>1})
 return m.finish()
}
// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(side,{s,r,k}){
 const m=new Hauler()
 m.turn((q,a,x)=>[x,r+k*q*sin(a),s-k*q*cos(a)],[[80,.1],[80,66],[84,76],[176,77],[182,66],[182,.1]],seq(5,()=>rubber),{n:40,sides:[side]})
 return m.finish()
}

function createTusker(){
 const shell=new Hauler(),nose=new Hauler(),rump=new Hauler(),roof=new Hauler(),under=new Hauler(),wheels=[]
 bed(shell);doors(shell);cabin(shell);bonnet(shell);fenders(shell);arches(shell);steps(shell);cargo(shell);scoop(roof);face(nose);bumper(nose);tusks(shell);stern(rump);pipe(shell);rack(shell);floor(under)
 for(const a of axles)for(const k of both){
  const [x,y,z]=place([k*133,a.r,a.s])
  wheels.push({x,y,z,front:a===axles[0],mesh:wheel(k,a,true),low:wheel(k,a,false),line:drum(k,a)})
 }
 return {name:'tusked six-wheeler',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:roof.finish(),belly:under.finish(),wheels,paints,ink:[.018,.004],pipes:[place(outlet)],pipeSides:exhaustSide,height:341*size,half:[186*size,2.2],streaks:['#6cc203','#d4a2ff'],ultimate:'ram'}
}

return {createTusker}
})();
