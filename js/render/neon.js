'use strict'
modules.neon=(()=>{
const {lapLength,neon:{tower,roof,edge,rise,arc,radius,divide,cross,join,junction}}=modules.race
const {random,poly}=modules.scenery
const {PI,sin,cos,min,max,abs,hypot}=Math
const tau=2*PI,sides=[-1,1]
const ink=0x090b20,steel=0x25274b,aqua=0x36faff,pink=0xff388f,red=0xff1749,gold=0xffc630
const hues=[aqua,pink,0x488aff,0xbb55ff,gold]

// One full turn of sky. The moon stays over the same end of the city.
let panorama
function nightSky(){
 const c=document.createElement('canvas'),g=c.getContext('2d'),rng=random(230)
 c.width=4096;c.height=1120
 const sky=g.createLinearGradient(0,200,0,880)
 sky.addColorStop(0,'#02041c');sky.addColorStop(.6,'#061449')
 sky.addColorStop(.86,'#143a82');sky.addColorStop(1,'#53388e')
 g.fillStyle=sky;g.fillRect(0,0,c.width,c.height)
 for(let i=0;i<1600;i++){
  const x=rng()*c.width,y=rng()*768,r=.38+rng()*.87
  g.fillStyle=i%3?'#addcff':'#fff'
  g.fillRect(x,y,r,r)
  if(i%31===0)poly(g,'#ceecff',x-5,y,x-1,y-1,x,y-7,x+1,y-1,x+5,y,x+1,y+1,x,y+7,x-1,y+1)
 }
 g.save();g.translate(2145,562)
 const halo=g.createRadialGradient(0,0,26,0,0,107)
 halo.addColorStop(0,'#7bcfffac');halo.addColorStop(.31,'#5d99ff36');halo.addColorStop(1,'#3664ff00')
 g.fillStyle=halo;g.fillRect(-110,-110,220,220)
 g.beginPath();g.arc(0,0,36,0,tau);g.fillStyle='#e1f3ff';g.fill();g.clip()
 for(let i=0;i<64;i++){
  g.beginPath();g.arc(rng()*80-40,rng()*80-40,1+rng()*8,0,tau)
  g.fillStyle='#6a98e334';g.fill()
 }
 g.restore()
 for(let i=0;i<36;i++){
  const x=rng()*c.width,y=609+rng()*180
  g.fillStyle='#504b9c54'
  g.beginPath()
  for(let j=-3;j<=3;j++){
   const r=(4-abs(j))*(4+rng()*5)
   g.ellipse(x+32*j,y,r*2,r,0,PI,tau)
  }
  g.fill()
 }
 // Distant air traffic above the skyline, lit by twin exhaust trails.
 for(const [x,y,scale] of [[2274,537,.8],[2328,588,.45],[1886,651,.68],[934,608,.63],[3135,608,1],[3210,592,.48]]){
  g.save();g.translate(x,y);g.rotate(-.15);g.scale(scale,scale)
  for(const d of sides){
   poly(g,'#33deff',-13,d*4,-64,d*3,-15,d)
   poly(g,'#fffcec',-11,d*4,-39,d*3,-12,d*2)
  }
  poly(g,'#080821',-32,1,-13,-5,-4,-12,6,-12,19,-4,39,-2,31,3,6,5,-6,11,-21,7)
  poly(g,'#524d91',-25,1,0,-5,32,-1,13,2,-9,3)
  poly(g,'#4af8ff',-10,-6,-3,-10,6,-10,12,-6)
  poly(g,'#ff516f',-26,1,-10,1,-16,4,-23,4)
  poly(g,'#fff3b0',22,0,33,-1,28,2,20,2)
  g.restore()
 }
 return c
}
function sky(g,cam){
 panorama??=nightSky()
 const {w,h,yaw,f,horizon,loop}=cam,scale=f*tau/4096
 const y=horizon-780*scale-loop*f
 g.fillStyle=loop<0?'#02041c':'#1d306b';g.fillRect(0,0,w,h)
 const width=panorama.width*scale,left=w/2-width/2-yaw*f
 for(let x=left-Math.ceil(left/width)*width;x<w;x+=width)
  g.drawImage(panorama,Math.floor(x),y,Math.ceil(width)+1,panorama.height*scale)
}

// Light from the signs runs lengthwise in the wet asphalt. Keep the
// original grid, rumble strips and paint underneath the reflected light.
function paint({tile,g,rect,grad,rng,atlas}){
 for(let i=0;i<3;i++)tile(['road','grid','magnet'][i],0,i*512,1024,512,(w,h)=>{
  if(i===2)g.drawImage(atlas,0,0,w,h,0,0,w,h)
  else{
   rect('#06062699',115,0,794,h)
   rect('#10144336',0,0,w,h)
   const sheen=g.createLinearGradient(0,0,w,0)
   for(const [at,color] of [[0,'#111225'],[.14,'#ff1e682e'],[.27,'#ff267000'],[.77,'#5165ff00'],[.86,'#1bb8ff25'],[1,'#111225']])
    sheen.addColorStop(at,color)
   rect(sheen,0,0,w,h)
   for(let j=0;j<250;j++){
    const x=rng()**2*273
    rect(j%2?'#159aff0a':'#ff127a09',j%2?w-117-x:117+x,rng()*h,2+rng()*8,rng()*320)
   }
   for(const x of [46,925])for(let j=0;j<4;j++)
    rect(j%2?'#ffdee6':'#f11540',x,128*j,53,128)
   for(const x of [105,908])rect('#ffc327',x,0,10,h)
   if(i===1)for(let j=0;j<3;j++)for(let k=0;k<24;k++)rect((j+k)%2?'#0c0d22':'#fff',116+k*33,198+j*39,33,39)
   else rect('#f3eaff',507,127,10,246)
  }
  if(i!==2)return
  rect('#081d40',100,0,824,h)
  for(let j=0;j<6;j++)rect('#143059',112+j*134,8,129,h-16)
  g.shadowBlur=22;g.shadowColor='#00eeff'
  for(const x of [132,876])rect('#28efff',x,0,16,h)
  for(const y of [48,272]){
   for(const [k,c] of [[46,'#018dbf'],[0,'#60ffff']])
    poly(g,c,293,y+94+k,512,y+k,731,y+94+k,731,y+152+k,512,y+58+k,293,y+152+k)
  }
 })
 // A plain centre for the intersection, so neither diagonal paints over the other.
 tile('crossing',0,1536,1024,512,(w,h)=>{
  g.drawImage(atlas,0,0,w,h,0,0,w,h)
  rect('#242342',501,0,22,h)
 })
 const colors=['#20eaff','#ff4aba','#438eff','#c253ff','#ffbc39']
 for(let i=0;i<8;i++)tile('glass'+i,1024+i%4*256,(i>>2)*576,256,576,(w,h)=>{
  const color=colors[i%5]
  rect(grad(i%2?'#141333':'#060d29',i%2?'#35285b':'#173477',h),0,0,w,h)
  for(let j=0;j<6;j++){
   const x=12+j*39
   rect(j%3?'#0d173c':'#070c21',x,0,35,h)
   for(let y=12;y<h;y+=31){
    const r=rng()
    rect(r<.32?color:r<.41?'#ffdb88':r<.58?'#2774ba':'#1e2555',x+4,y,27,r<.06?19:13)
    rect('#12184c66',x+4,y+9,27,4)
   }
  }
  for(const x of [4,w-10])rect(color,x,0,5,h)
  for(const y of [0,h/2,h-8])rect('#03091e',0,y,w,8)
  if(i%3===0){
   rect('#060b22',63,0,49,h)
   for(let y=28;y<h;y+=65)rect(color,73,y,28,51)
  }
  poly(g,'#9eabff16',0,218,w,113,w,159,0,264)
 })
 for(const [i,color] of ['#d90a44','#026acf'].entries())tile('ad'+i,1024+i*512,1152,512,256,(w,h)=>{
  rect(grad('#080d39',color,h),0,0,w,h)
  const light=i?'#64ffff':'#ffdfeb'
  for(let y=8;y<h;y+=9)rect('#e5faff1c',0,y,w,2)
  for(const y of [6,h-12])rect(light,0,y,w,6)
  g.lineJoin='round';g.lineCap='round';g.lineWidth=8;g.strokeStyle=light
  g.shadowBlur=17;g.shadowColor=i?'#08d8ff':'#ff2b79'
  g.beginPath();g.moveTo(57,171);g.lineTo(72,127);g.lineTo(151,112)
  g.bezierCurveTo(220,40,325,63,362,110);g.quadraticCurveTo(444,113,456,158)
  g.lineTo(424,171);g.closePath();g.stroke()
  g.beginPath();g.moveTo(150,113);g.lineTo(363,110);g.moveTo(290,77);g.lineTo(312,109);g.stroke()
  for(const x of [147,376]){
   g.beginPath();g.arc(x,167,29,0,tau);g.fillStyle=color;g.fill();g.stroke()
  }
 })
 for(const [i,n] of [50,100,150].entries())tile('floor'+i,1024,1792+i*84,192,84,(w,h)=>{
  rect('#091635',0,0,w,h)
  rect('#2bfaff',0,0,w,6)
  g.textBaseline='middle';g.textAlign='center';g.font='bold 47px Race, Arial, sans-serif'
  g.fillStyle='#9ffdff';g.fillText(n+' M',w/2,h/2+5,168)
 })
 tile('flag',1024,1408,192,384,(w,h)=>{
  rect(grad('#ff1748','#9e0039',h),0,0,w,h)
  g.transform(1,-.23,-.14,1,48,162)
  for(let j=0;j<3;j++)for(let k=0;k<3;k++)if((j+k)%2===0)rect('#fff',j*41,k*41,41,41)
 })
 tile('rail',1216,1408,832,128,(w,h)=>{
  rect(grad('#38355f','#0b0b20',h),0,0,w,h)
  rect('#0a0922',0,24,w,65);rect('#31548c',0,92,w,4)
  for(let x=0;x<w;x+=208){
   rect('#090e23',x,0,10,h)
   g.shadowColor='#08c8ff';g.shadowBlur=18
   rect('#25f7ff',x+28,46,158,14);rect('#f6ffff',x+28,46,158,5)
  }
 })
 for(const [i,name] of ['NEON SPIRE','WALL RIDE','DROP  '+rise+' M','CROSSING'].entries())
  tile('sign'+i,1216,1536+i*128,832,128,(w,h)=>{
   rect(grad('#26244a','#080a23',h),0,0,w,h)
   g.textAlign='center';g.textBaseline='middle';g.font='bold italic 81px Race, Arial, sans-serif'
   g.fillStyle=i===2?'#ffe365':'#ecffff';g.shadowBlur=18;g.shadowColor=i===2?'#ff4a2e':'#168aff'
   g.fillText(name,w/2,h/2+4,588)
   for(const x of [23,w-103])for(let j=0;j<3;j++)for(let k=0;k<3;k++)
    if((j+k)%2===0)rect(i===2?'#ff3755':'#fff',x+j*27,24+k*27,27,27)
  })
}

function build({road,station,frame,quad,tri,box,beam,panel,oval,batch,tiles,shade,rng}){
 // Raised roadway, with both branches made from the same bounds as
 // the tyres use. At the X there is one shared piece of asphalt.
 const street=road(edge),deck=street.h
 const lip=frame([street.x,deck+rise,street.z])
 for(let s=0;s<lapLength;s+=2){
  const A=station(s),B=s+2===edge?lip:station(s+2),a=junction(s),b=junction(s+2)
  const x=a?.outer??8.22,y=b?.outer??8.22,i=a?.inner||0,j=b?.inner||0
  const m=(s+6)%12
  const key=s>=tower-12&&s<roof?'magnet':a||b?'crossing':(s+6)%lapLength<12?'grid':'road'
  const [l,t,r,h]=tiles[key],v=h-(h-t)*m/12,u=v-(h-t)/6
  const asphalt=(left,right,L,R)=>quad(B(L,0),B(R,0),A(right,0),A(left,0),[l,u,r,v])
  if(i||j){
   asphalt(-x,-i,-y,-j);asphalt(i,x,j,y)
  }else asphalt(-x,x,-y,y)
  for(const d of sides){
   const railing=(from,to,side,light)=>{
    const band=(p,q,color)=>quad(A(from,p),B(to,p),B(to,q),A(from,q),color)
    const f=from+.45*side,k=to+.45*side
    band(-1.2,0,ink)
    const [a,b,c,e]=tiles.rail,base=a+(c-a)*(s%12)/12
    band(.9,0,[base,b,base+(c-a)/6,e])
    quad(A(from,.9),B(to,.9),B(k,.9),A(f,.9),light)
    quad(A(f,.9),B(k,.9),B(k,-1.18),A(f,-1.18),steel)
    quad(A(f,-1.18),B(k,-1.18),B(k,-1.4),A(f,-1.4),light)
   }
   const branchColor=(s<cross?d:-d)<0?pink:aqua
   const tint=a||b?branchColor:s>=tower&&s<roof?aqua:red
   railing(d*x,d*y,d,tint)
   if(i||j)railing(d*i,d*j,-d,tint)
   if(a&&b){
    const from=d*a.line,to=d*b.line,col=d>0?aqua:pink
    const at=(P,x,z)=>P(x,.025,z)
    if(s%8<4||abs(s-cross)<14)quad(at(A,from-.14),at(A,from+.14),at(B,to+.14),at(B,to-.14),col)
    if(s%24===6&&s>divide&&s<join&&abs(s-cross)>9){
     const mark=(x,z)=>at(A,from+x+(to-from)*z*.5,z)
     for(const side of sides)
      quad(mark(0,1.5),mark(1.35*side,.15),mark(1.35*side,-.56),mark(0,.79),col)
    }
   }
  }
  if(s%32===30||s+2===edge)batch()
 }
 batch()

 // An angular red arch with an inset illuminated sign and cyan running lights.
 function gate(s,id){
  const P=station(s)
  for(const d of sides){
   const Q=(x,y,z=0)=>P(d*x,y,z)
   const points=[[8.93,-.4],[8.93,4.45],[6.81,6.76],[0,6.76]]
   for(let i=0;i<3;i++){
    const [x,y]=points[i],[u,v]=points[i+1]
    beam(Q(x,y),Q(u,v),.91,ink)
    beam(Q(x,y,-.9),Q(u,v,-.9),.19,red)
    beam(Q(x-.24,y-.2,-.65),Q(u-.24,v-.2,-.65),.12,aqua)
   }
   box(P,d*9,0,0,1.36,1.8,1.8,steel)
   panel(P,.23,1.48,2.2,-1.02,aqua,8.55*d)
  }
  box(P,0,5.65,0,12.5,2.32,2.15,ink,ink,steel)
  panel(P,12.3,2.13,5.74,-1.09,red)
  panel(P,11.87,1.83,5.89,-1.12,'sign'+id)
  batch()
 }
 gate(0,0);gate(tower-36,1);gate(edge-32,2);gate(divide-70,3)

 // The building has a continuous glass face behind the magnetic road.
 // Round its cornice with the track and extend the roof right to the lip.
 const base=station(tower),height=rise+deck,back=street.z-road(tower).z
 const facade=(x,y,z)=>base(x,y-deck,z)
 for(const d of sides){
  for(let y=-24;y<height-radius;y+=45){
   const top=min(y+45,height-radius)
   for(let z=radius;z<back;z+=26){
    const end=min(z+26,back)
    const face=(u,v)=>facade(d*26,v,u)
    quad(face(z,top),face(end,top),face(end,y),face(z,y),'glass2')
   }
   for(const z of [radius+.14,back-.1]){
    const F=(x,h)=>facade(d*x,h,z)
    quad(F(0,top),F(26,top),F(26,y),F(0,y),'glass0')
   }
  }
  // Recess the drive between two glass lift shafts. The windows run
  // past the driver sideways as the camera pitches up the building.
  const shaft=(x,y,z)=>facade(d*x,y,radius-z)
  for(let y=-20;y<height-7;y+=32){
   const top=min(y+32,height-7)
   quad(shaft(14,top,10),shaft(24,top,10),shaft(24,y,10),shaft(14,y,10),'glass2')
   for(const x of [14,24])
    quad(shaft(x,top,0),shaft(x,top,10),shaft(x,y,10),shaft(x,y,0),'glass1')
  }
  for(const x of [14,24])beam(shaft(x,-20,10),shaft(x,height-7,10),.28,pink)
  box(shaft,19,height-7,5,10.5,1,10.5,aqua,aqua,steel)
  for(const [i,h] of [50,100,150].entries()){
   const P=station(tower+arc+h-radius)
   box(P,d*11.5,-.2,0,5,3.3,.3,ink,steel,steel)
   panel(P,4.7,2.6,.2,-.18,'floor'+i,d*11.5)
  }
  for(const x of [10,24]){
   beam(facade(d*x,-20,radius),facade(d*x,height-radius,radius),.43,x===10?aqua:pink)
  }
  for(let s=roof-arc;s<roof;s+=2){
   const A=station(s),B=station(s+2)
   quad(A(0,-.16),B(0,-.16),B(d*26,-.16),A(d*26,-.16),steel)
   quad(A(d*24,.02),B(d*24,.02),B(d*24.7,.02),A(d*24.7,.02),pink)
   const fill=P=>[P(d*26,0)[0],height-radius,P(d*26,0)[2]]
   quad(A(d*26,0),B(d*26,0),fill(B),fill(A),ink)
  }
  const roofPoint=(x,y,z)=>facade(d*x,height+y,z)
  quad(roofPoint(0,-.1,2*radius),roofPoint(26,-.1,2*radius),roofPoint(26,-.1,back),roofPoint(0,-.1,back),steel)
  quad(roofPoint(0,0,back),roofPoint(26,0,back),roofPoint(26,-radius,back),roofPoint(0,-radius,back),'glass3')
  for(let z=2*radius;z<back;z+=24){
   const stop=min(back,z+24),low=-radius
   quad(roofPoint(26,0,z),roofPoint(26,0,stop),roofPoint(26,low,stop),roofPoint(26,low,z),'glass1')
   box(roofPoint,20,0,z+5,8,2.2,8,ink,0x15152e,0x484c81)
   for(let i=0;i<6;i++)box(roofPoint,20,2.2,z+2.5+i,7,.18,.55,steel,ink,steel)
   beam(roofPoint(12,0,z),roofPoint(12,2.5,z),.16,ink)
   box(roofPoint,12,2.5,z,.42,.65,.42,red,red,0xffebb8)
  }
  beam(roofPoint(25,0,back-9),roofPoint(25,24,back-9),.45,steel)
  beam(roofPoint(25,24,back-9),roofPoint(25,26,back-9),.4,red)
 }
 batch()

 // Light strips on the roof count down to the drop. Matching arrows
 // on the street pick out the landing from high above the rooftops.
 for(const start of [edge-24,edge+24,edge+72,edge+120,edge+168,edge+216,edge+264]){
  for(const d of sides)for(let i=0;i<3;i++){
   const P=station(start+6*i),Q=(x,z)=>P(d*x,.026,z)
   quad(Q(5,-2),Q(5,-1),Q(0,1.5),Q(0,.5),start<edge?gold:aqua)
  }
 }
 // Make the two paths readable before the divider, and give the
 // crossing clear sight lines in both directions.
 for(const d of sides){
  for(const s of [divide-54,divide-30,divide-10]){
   const P=station(s),Q=(x,z)=>P(d*(3.7+x+.25*z),.03,z),col=d<0?pink:aqua
   quad(Q(-.39,-3),Q(.39,-3),Q(.39,1),Q(-.39,1),col)
   tri(Q(-1.5,1),Q(1.5,1),Q(0,4),col)
  }
  for(const s of [cross-48,cross+48]){
   const P=station(s),x=d*24
   beam(P(x,-26),P(x,15),.6,steel)
   for(const e of sides)beam(P(x+e*2,9),P(x-e*2,15),.49,d*e>0?aqua:pink)
  }
 }
 batch()
 // Luminous bands around the high-speed transit lines above the streets.
 function express(P,r){
  const at=(i,x,y)=>P((r+x)*cos(i*tau/72),y,(r+x)*sin(i*tau/72))
  for(let i=0;i<72;i++){
   for(const d of sides){
    const F=(j,y)=>at(j,d*3.7,y)
    for(const [a,b,color] of [[-1.75,-1.36,steel],[-1.36,-1.1,gold],[-1.1,-.22,ink],[-.22,0,aqua]])
     quad(F(i,a),F(i,b),F(i+1,b),F(i+1,a),color)
   }
   for(const y of [0,-1.75])quad(at(i,-3.7,y),at(i,3.7,y),at(i+1,3.7,y),at(i+1,-3.7,y),y?steel:ink)
   if(i%6===0){
    const p=at(i,0,-1.7)
    if(clear(p[0],p[2],5))beam(p,[p[0],-22,p[2]],2,steel)
    batch()
   }
  }
  batch()
 }
 // Keep towers and viaduct supports out of the landing and both branches.
 const route=[]
 for(let s=0;s<lapLength;s+=8){
  const t=road(s)
  route.push([t.x,t.z,(junction(s)?.outer||8.22)+6])
 }
 function clear(x,z,r){
  if(abs(x-street.x)<28+r&&z>road(tower).z+radius-r&&z<street.z+r)return false
  return route.every(([a,b,w])=>(a-x)**2+(b-z)**2>(w+r)**2)
 }
 for(const [x,y,z,r] of [[-32,38,147,75],[176,66,205,117],[310,50,812,96],[478,58,1104,93],[522,54,462,102],[359,49,56,92],[122,53,-131,81]])
  express(frame([x,y,z]),r)

 // The glass towers vary in height, footprint, setbacks and antenna.
 // Their emissive windows are a single texture on each side.
 function building(P,w,h,i){
  const color=hues[i%5],depth=w*.85
  for(let y=0;y<h;){
   const top=min(y+2.45*w,h)
   for(const d of sides){
    const A=(x,v)=>P(d*x,v,-d*depth/2),B=(z,v)=>P(d*w/2,v,d*z)
    quad(A(-w/2,top),A(w/2,top),A(w/2,y),A(-w/2,y),'glass'+i)
    quad(B(-depth/2,top),B(depth/2,top),B(depth/2,y),B(-depth/2,y),'glass'+((i+2)%8))
   }
   y=top
  }
  box(P,0,h-.4,0,w+.55,1.9,depth+.55,ink,steel,steel)
  box(P,0,h+.3,0,w+.64,.58,depth+.64,color,color,ink)
  if(i%2===0){
   box(P,0,h+1,0,w*.66,w*.48,depth*.7,steel,ink,0x403c78)
   box(P,0,h+w*.42,0,w*.68,1.2,depth*.73,color,color,steel)
  }
  if(i%3!==1){
   beam(P(0,h+1),P(0,h+w*1.22),w*.027,steel)
   beam(P(0,h+w*.79),P(0,h+w*1.24),w*.012,color)
  }
  batch()
 }
 for(let x=-365;x<993;x+=53)for(let z=-580;z<1610;z+=53){
  const a=x+9*rng(),b=z+9*rng(),w=14+25*rng()
  if(!clear(a,b,w*.68)||rng()<.19)continue
  let h=52+178*rng()**1.48
  // Leave a window of sky above the first right-hand turn.
  if(b>0&&b<670&&abs(a-b*.26)<b*.12+32)h=min(h,b*.204+25)
  building(frame([a,-20,b]),w,h,Math.floor(rng()*8))
 }

 // Cylindrical car ads, racing pennants and amber turn markers.
 function drum(P){
  const at=(i,y,r=5)=>P(r*sin(i*PI/12),y,-r*cos(i*PI/12))
  beam(P(0,-30),P(0,7),1.45,steel)
  const [left,v,right,h]=tiles.ad1
  for(let i=-6;i<18;i++){
   const u=left+(right-left)*((i+6)%12)/12
   quad(at(i,14),at(i+1,14),at(i+1,6),at(i,6),[u,v,u+(right-left)/12,h])
   for(const [a,b,col] of [[5,5.65,ink],[5.65,6,aqua],[14,15,steel],[15,15.5,gold],[15.5,16,steel],[16,16.5,ink]])
    quad(at(i,a,5.21),at(i,b,5.21),at(i+1,b,5.21),at(i+1,a,5.21),col)
  }
  oval(P,16.5,5.22,5.22,steel,24)
 }
 for(let s=0;s<lapLength;s+=12){
  if(s>=tower-8&&s<edge+12)continue
  const A=station(s),k=road(s+30).k,outer=junction(s)?.outer||8.22
  for(const d of sides){
   const place=(x,y=0)=>frame(A(d*(outer+x),y),road(s).angle-d*.58)
   if(s%24===0&&k*d<-.003){
    const P=place(1.65)
    box(P,0,1,0,3.6,1.68,.28,ink,steel,steel)
    beam(P(0,-1),P(0,1),.12,steel)
    for(const x of [-1,0,1])for(const e of sides){
     const Q=(a,b)=>P(x-d*a,1.82+e*b,-.17)
     quad(Q(0,0),Q(.57,0),Q(.04,.65),Q(-.52,.65),gold)
    }
   }
   if((s<86||s>3530||s%240===12)&&s%24===12){
    const P=place(1.9)
    beam(P(0,-2),P(0,6.1),.094,steel)
    box(P,0,2.64,0,1.97,3.93,.23,ink)
    panel(P,1.73,3.68,2.76,-.13,'flag')
   }
   if(s%48===24){
    const P=place(.78)
    beam(P(0,-.8),P(0,5.7),.102,steel)
    beam(P(0,5.7),P(-d*1.15,6.12),.14,steel)
    box(P,-d*1.18,5.95,0,1.02,.18,.65,0xffefbd,0xffefbd,ink)
   }
   if(s%216===(d<0?48:156)){
    const P=place(8.5)
    drum(P);batch(450)
   }
   if(s%168===(d<0?24:84)){
    const P=place(8.7)
    beam(P(0,-24),P(0,6),.56,steel)
    box(P,0,4.8,0,13,7,.67,ink,steel,ink)
    panel(P,12.4,6.4,5.08,-.35,'ad0')
    batch(370)
   }
  }
  if(s%48===36)batch(240)
 }
 // From the roof the player can see the next level of the city:
 // avenue lights, medians, zebra crossings and inset rooftop equipment.
 for(let z=0;z<480;z+=48){
  const P=frame([street.x,-18,street.z+z])
  for(const d of sides){
   const Q=(x,y,w)=>P(x*d,y,w)
   quad(Q(0,0,0),Q(32,0,0),Q(32,0,48),Q(0,0,48),0x191932)
   for(const x of [10,22]){
    quad(Q(x,.1,0),Q(x+.35,.1,0),Q(x+.35,.1,48),Q(x,.1,48),0x315281)
    for(let j=2;j<8;j++)
     quad(Q(x,j*.01+.3,6*j),Q(x+11,.4,6*j),Q(x+11,.4,6*j+2),Q(x,.4,6*j+2),0x202047)
   }
   for(let i=0;i<5;i++){
    const a=i*2
    quad(Q(10,.5,a),Q(21,.5,a),Q(21,.5,a+1),Q(10,.5,a+1),0x535778)
   }
   for(let j=0;j<4;j++){
    const x=13+rng()*6,f=12+j*9+rng()*4,col=d<0?red:0xffdba6
    box(Q,x,0,f,2,1.3,4,steel,ink,0x474872)
    box(Q,x,1.2,f+d*1.9,2,.16,.36,col,col,col)
   }
   box(Q,32,0,28,18,12,31,ink,steel,0x353558)
   for(let j=0;j<4;j++)box(Q,31,12,18+j*6,11,.5,3,ink,ink,0x141535)
   box(Q,23,12,28,.42,.34,30,aqua,aqua,aqua)
  }
  batch(365)
 }
 // A lower grid of illuminated city blocks fills the space under the viaducts.
 for(let x=-500;x<1100;x+=100)for(let z=-700;z<1700;z+=100){
  const P=frame([x,-20,z])
  quad(P(0,0),P(100,0),P(100,0,100),P(0,0,100),ink)
  quad(P(0,.05),P(1,.05),P(1,.05,100),P(0,.05,100),0x5354c2)
  quad(P(0,.08),P(100,.08),P(100,.08,1),P(0,.08,1),0x6b398b)
  batch()
 }
}
return {build,paint,sky}
})();
