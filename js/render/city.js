'use strict'
modules.city=(()=>{
const {routeFor,lapLength,loopStart,loopEnd}=modules.race
const {paintAsphalt,paintClouds,random}=modules.scenery

const {cos,sin,PI,abs,hypot,min,max}=Math
const tau=PI*2
const ink=0x13192e,white=0xf9f7f5,red=0xfa2541,yellow=0xffda34
const shade=(a,v)=>((a>>16)*v<<16)|(((a>>8)&255)*v<<8)|((a&255)*v|0)
const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z]
const tunnelStart=2844,tunnelEnd=3060

// Build one static scene in metres. Each batch has horizontal bounds for
// frustum culling, and a draw distance chosen for that object's scale.
function makeWorld(circuit){
 const road=routeFor(circuit),clouds=circuit==='kumo',desert=circuit==='desert',sugar=circuit==='sugar',neon=circuit==='neon'
 const rotated=clouds||neon
 const {atlas,tiles}=clouds?paintClouds():paintAsphalt(desert,(sugar||neon)&&modules[circuit].paint),rng=random(4107),batches=[]
 let data=new Float32Array(1<<21),offset=0,start=0
 function vertex(p,u,v,c){
  data[offset++]=p[0];data[offset++]=p[1];data[offset++]=p[2]
  data[offset++]=u;data[offset++]=v;data[offset++]=c
 }
 function reserve(){
  if(offset+36>=data.length){
   const next=new Float32Array(data.length*2);next.set(data);data=next
  }
 }
 function quad(a,b,c,d,paint){
  reserve()
  let u=0,v=0,r=0,t=0,col=paint
  if(typeof paint!=='number'){
   const tile=typeof paint==='string'?tiles[paint]:paint
   u=tile[0];v=tile[1];r=tile[2];t=tile[3];col=-1
  }
  vertex(a,u,v,col);vertex(b,r,v,col);vertex(c,r,t,col)
  vertex(a,u,v,col);vertex(c,r,t,col);vertex(d,u,t,col)
 }
 function tri(a,b,c,col){
  reserve();vertex(a,0,0,col);vertex(b,0,0,col);vertex(c,0,0,col)
 }
 function batch(limit=810){
  if(offset<=start)return
  let X=Infinity,Z=Infinity,U=-Infinity,V=-Infinity,Y=Infinity,H=-Infinity
  for(let i=start;i<offset;i+=6){
   if(rotated){Y=min(Y,data[i+1]);H=max(H,data[i+1])}
   X=min(X,data[i]);Z=min(Z,data[i+2]);U=max(U,data[i]);V=max(V,data[i+2])
  }
  batches.push({x:(X+U)*.5,y:rotated?(Y+H)*.5:0,z:(Z+V)*.5,radius:hypot(U-X,V-Z,rotated?H-Y:0)*.5,start:start/6,end:offset/6,limit})
  start=offset
 }
 function frame([x,y,z],a=0){
  const c=cos(a),s=sin(a)
  return (u,v,w=0)=>[x+c*u+s*w,y+v,z-s*u+c*w]
 }
 const station=s=>{
  const t=road(s)
  const P=frame([t.x,t.h,t.z],t.angle)
  return t.loop?(...args)=>modules.frame.position(t,...P(...args)):P
 }
 function box(P,x,y,z,width,height,length,color,side=shade(color,.72),roof=white){
  const l=x-width*.5,r=x+width*.5,a=z-length*.5,b=z+length*.5,t=y+height
  const p=P(l,t,a),q=P(r,t,a),u=P(r,t,b),v=P(l,t,b),i=P(l,y,a),j=P(r,y,a),k=P(r,y,b),n=P(l,y,b)
  quad(p,q,j,i,color);quad(u,v,n,k,color);quad(q,u,k,j,side);quad(v,p,i,n,side)
  quad(p,v,u,q,roof)
  if(y>0)quad(i,j,k,n,ink)
 }
 // Triangular or rectangular section beam, including inclined cables.
 function beam(a,b,w,col){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
  const d=hypot(dx,dz)||1,l=hypot(dx,dy,dz)||1
  const X=dx||dz?dz*w/d:w,Z=-dx*w/d
  const Yx=-Z*dy/l,Yz=X*dy/l,Yy=-(X*dz-Z*dx)/l
  const A=plus(a,X,0,Z),B=plus(b,X,0,Z),C=plus(a,-X,0,-Z),D=plus(b,-X,0,-Z)
  const E=plus(a,Yx,Yy,Yz),F=plus(b,Yx,Yy,Yz),G=plus(a,-Yx,-Yy,-Yz),H=plus(b,-Yx,-Yy,-Yz)
  quad(A,B,F,E,shade(col,.74));quad(C,D,F,E,shade(col,.62));quad(A,B,H,G,col);quad(C,D,H,G,shade(col,.88))
 }
 function panel(P,w,h,y,z,mat,x=0){
  quad(P(x-w/2,y+h,z),P(x+w/2,y+h,z),P(x+w/2,y,z),P(x-w/2,y,z),mat)
 }
 function oval(P,y,w,l,color,n=12){
  const center=P(0,y,0)
  for(let j=0;j<n;j++)tri(center,P(w*cos(j*tau/n),y,l*sin(j*tau/n)),P(w*cos((j+1)*tau/n),y,l*sin((j+1)*tau/n)),color)
 }
 function kumo(){
  const cream=0xfffaf6,ice=0xb6cdfc,cobalt=0x6284d0
  // Scalloped banks are made of overlapping domes with bands of blue
  // in their shade. The same shapes form the clouds below the circuit.
  function puff(P,x,y,z,w,h,d,n=8){
   const ring=(j,dy,r)=>P(x+r*w*cos(tau*j/n),y+h*dy,z+r*d*sin(tau*j/n))
   const bands=[[-.87,.5],[-.38,.91],[.16,1],[.54,.86],[.87,.53]]
   for(let j=0;j<n;j++){
    const sunny=cos(tau*(j+.5)/n)>.12
    const colors=[cobalt,0x93b1ef,sunny?0xd4dfff:ice,sunny?0xe3ebff:0xcbdafe,cream]
    let a=P(x,y-h,z),b=a
    for(let i=0;i<bands.length;i++){
     const c=ring(j+1,...bands[i]),d=ring(j,...bands[i])
     if(i===0)tri(a,c,d,colors[i])
     else quad(a,b,c,d,colors[i])
     a=d;b=c
    }
    tri(a,b,P(x,y+h,z),cream)
   }
  }
  function pennant(P,x,y,side,size=1){
   const at=(a,b,d=0)=>P(x+side*a*size,y+b*size,d)
   beam(at(0,0),at(0,4.25),.092,ink)
   beam(at(0,0,-.07),at(0,4.25,-.07),.041,white)
   tri(at(-.06,4.2),at(2.95,3.46,.35),at(-.06,2.76),ink)
   tri(at(.04,4.08,-.05),at(2.65,3.46,.27),at(.04,2.89,-.05),red)
  }
  function arch(){
   const P=station(0)
   for(const side of [-1,1]){
    const x=side*9.25
    box(P,x,0,0,2,1.36,2.55,white,ice)
    box(P,x,1.36,0,1.95,4.8,1.8,ink)
    for(let j=0;j<6;j++)for(let k=0;k<2;k++)panel(P,.8,.8,1.36+j*.8,-.94,(j+k)%2?cream:ink,x+(k-.5)*.8)
    const corner=(i,r,z)=>P(side*(7.6+cos(i*PI/16)*r),5.5+sin(i*PI/16)*r,z)
    for(let i=0;i<8;i++){
     const band=(a,b,z,c)=>quad(corner(i,a,z),corner(i,b,z),corner(i+1,b,z),corner(i+1,a,z),c)
     band(.65,3.27,-.96,ink)
     band(.8,3.10,-.99,red)
     band(2.37,2.7,-1,cream)
     for(const r of [.65,3.27])quad(corner(i,r,-.96),corner(i,r,.96),corner(i+1,r,.96),corner(i+1,r,-.96),r<1?ink:0xbd1c43)
     band(.65,3.27,.96,red)
    }
    pennant(P,x,7.85,side,1.12)
   }
   box(P,0,6.15,0,15.2,2.62,1.92,ink)
   panel(P,15.6,2.62,6.15,-1.01,ink)
   for(let j=0;j<3;j++)for(let k=0;k<20;k++)panel(P,.76,.76,6.32+j*.76,-1.03,(j+k)%2?cream:ink,(k-9.5)*.76)
   batch()
  }
  arch()
  for(let s=0;s<lapLength;s+=2){
   const A=station(s),B=station(s+2),m=(s+12)%lapLength
   const [x,y,u,v]=tiles[m<24?'grid':'road'],step=(v-y)/12,lo=v-step*(m%24)/2
   quad(B(-8.35,0),B(8.35,0),A(8.35,0),A(-8.35,0),[x,lo-step,u,lo])
   for(const side of [-1,1]){
    const edge=side*8.22,rim=side*9.14
    quad(A(edge,0),B(edge,0),B(edge,.42),A(edge,.42),ice)
    quad(A(edge,.42),B(edge,.42),B(rim,.45),A(rim,.45),cream)
    quad(A(rim,.45),B(rim,.45),B(rim,-1.6),A(rim,-1.6),ice)
    quad(A(rim,-1.6),B(rim,-1.6),B(rim,-2.3),A(rim,-2.3),cobalt)
    // A pair of chevrons on the outside gives advance warning of the bend.
    const k=road(s+33).k
    if(s%24===0&&abs(k)>.004&&side*k<0){
     const x=side*9.65
     beam(A(x,0),A(x,2.23),.087,ink)
     box(A,x,2.13,0,2.7,1.8,.18,ink)
     for(const offset of [-.55,.55])for(const dir of [-1,1]){
      const p=(a,b)=>A(x+offset+side*a,3.03+dir*b,-.102)
      quad(p(-.52,0),p(.06,0),p(.58,.68),p(0,.68),yellow)
     }
    }else if(s%36===0&&s)pennant(A,side*9.14,.65,side)
   }
   quad(A(-9.14,-2.3),B(-9.14,-2.3),B(9.14,-2.3),A(9.14,-2.3),0x89a8e9)
   if(s%24===22)batch()
  }
  for(let s=0;s<lapLength;s+=4){
   const P=station(s)
   for(const side of [-1,1]){
    puff(P,side*(11.28+rng()*.35),-.34,0,2.63+rng()*.34,1.64+rng()*1.15,2.6+rng()*.8)
    if(s%8===0)puff(P,side*9.85,.18,1.5,1.5,.65+rng()*.91,2.05)
   }
   if(s%24===20)batch(280)
  }
  // The undersides of the bridges taper down into the lower cloud layer.
  for(let s=48;s<lapLength;s+=96){
   if(s>=loopStart&&s<=loopEnd)continue
   const P=station(s),height=road(s).h+30
   for(let j=0;j<12;j++){
    const at=(i,r,d,y)=>P(r*cos(tau*i/12),y,d*sin(tau*i/12))
    let a=at(j,7,30,-2.3),b=at(j+1,7,30,-2.3)
    for(const [r,d,y] of [[5,12,-6],[3,5,-13],[2.5,3,-height]]){
     const c=at(j,r,d,y),e=at(j+1,r,d,y)
     quad(a,b,e,c,[ice,0x92b5f6,cobalt,0x92b5f6][j>>2])
     a=c;b=e
    }
   }
   puff(P,0,-height,0,22,13,25)
   batch(650)
  }
  // Breaks between the cloud tops reveal other stretches of road below.
  for(let s=0;s<lapLength;s+=48){
   if(s>loopStart-70&&s<loopEnd+20)continue
   const t=road(s)
   for(const side of [-1,1]){
    const x=side*(45+rng()*80),y=-35-rng()*18
    const P=frame([t.x+t.cos*x,y,t.z-t.sin*x],t.angle)
    for(let i=-1;i<=1;i++)puff(P,i*20,0,i*9,24+rng()*16,13+rng()*17,32,10)
    batch(630)
   }
  }
  for(let i=0;i<72;i++){
   const a=tau*i/72,r=730+rng()*105
   const P=frame([260+r*sin(a),rng()*100-48,150+r*cos(a)],a)
   for(let j=-2;j<=2;j++)puff(P,j*28,0,0,38,14+rng()*26+(2-abs(j))*13,52,10)
   batch()
  }
 }
 if(clouds){
  kumo()
  return {data:data.slice(0,offset),batches,atlas}
 }
 // Grid boxes follow the same lane spacing on the asphalt tracks.
 for(let s=-6;s>=((desert||sugar||neon)?-30:-84);s-=6){
  const P=(x,z=0)=>paint(s,x,z),x=s%12===0?1.65:-1.65
  quad(P(x-1.5),P(x+1.5),P(x+1.5,.18),P(x-1.5,.18),white)
  for(let dir of [-1,1]){
   const a=x+dir*1.5
   quad(P(a),P(a+.12),P(a+.12,-1.6),P(a,-1.6),white)
  }
 }
 batch(150)
 if(desert||sugar||neon){
  modules[circuit].build({road,station,frame,quad,tri,box,beam,panel,oval,stand,batch,tiles,shade,rng})
  return {data:data.slice(0,offset),batches,atlas}
 }
 // Tarmac, side faces, kerb strips and railings follow the same sampled
 // 3D centreline used by the tyres. Texture coordinates meet at every seam.
 for(let s=0;s<lapLength;s+=6){
  const A=station(s),B=station(s+6),t=road(s)
  const tunnel=s>=tunnelStart&&s<tunnelEnd
  let [x,y,u,v]=tiles[tunnel?'under':s===0||s===lapLength-6?'grid':'road']
  const half=(v+y)/2,second=(s%12===6)!==(s===0||s===lapLength-6)
  quad(B(-8.35,0),B(8.35,0),A(8.35,0),A(-8.35,0),[x,second?y:half,u,second?half:v])
  for(let side of [-1,1]){
   const crossing=s>=804&&s<1200,rail=crossing?.42:.86
   const edge=side*8.35
   quad(A(edge,0),B(edge,0),B(edge,-1.24),A(edge,-1.24),0x77788b)
   quad(A(edge,-1.24),B(edge,-1.24),B(edge,-1.55),A(edge,-1.55),ink)
   quad(A(edge,0),B(edge,0),B(edge,rail),A(edge,rail),tunnel?0x583640:0x6e7387)
   const inner=side*8.22
   quad(A(inner,rail),B(inner,rail),B(inner,0),A(inner,0),tunnel?0x302435:'barrier')
   quad(A(inner,rail),B(inner,rail),B(edge,rail),A(edge,rail),tunnel?0xff9c31:white)
   if(tunnel)continue
   if((s>726&&s<1248)||(s>1680&&s<1990)){
    quad(A(edge,1.04),B(edge,1.04),B(edge,.95),A(edge,.95),ink)
    quad(A(edge,1.04),B(edge,1.04),B(inner,1.04),A(inner,1.04),0xb6c8d8)
    quad(A(edge,1.04),A(edge,1.04,.13),A(edge,rail,.13),A(edge,rail),ink)
   }
   if(s%42===0){
    box(A,side*5,-t.h-.5,0,1.4,t.h-1,2.2,0xa5a4b8,0x737593)
    box(A,side*5,-2.38,0,4.5,.95,2.55,0xd0ccdb)
   }
  }
  quad(A(-8.35,-1.55),B(-8.35,-1.55),B(8.35,-1.55),A(8.35,-1.55),0x36364d)
  if(s%36===30)batch(530)
 }
 batch()
 // Sample the ribbon under each paint vertex, including the difference in
 // elevation at the two ends. The small offset keeps the paint above the mesh.
 function paint(s,x,along){return station(s+along)(x,.011)}
 // Attach outer furniture to the deck instead of hanging it beside the rail.
 function bracket(P,side,reach){
  box(P,side*(8.23+reach)/2,-.54,0,reach-8.23,.47,.67,0x74788b,0x434c64,0xb1bccc)
  beam(P(side*8.3,-1.18),P(side*(reach-.12),-.4),.15,0x606582)
 }
 for(let s=48;s<3600;s+=12){
  const P=station(s),turn=road(s+22).k
  if(abs(turn)>.00225&&s%72===0){
   for(let z of [-1.8,0])for(let i of [-1,1]){
    quad(paint(s,0,z+1.2),paint(s,1.2*i,z-.16),paint(s,1.2*i,z-1.08),paint(s,0,z+.24),yellow)
   }
  }
  if(abs(turn)>.00225&&s%24===0&&(s<tunnelStart||s>tunnelEnd)){
   const side=-Math.sign(turn),x=side*9.27
   bracket(P,side,9.58)
   box(P,x,-.1,0,.17,1.62,.19,ink)
   box(P,x,1.32,0,1.65,1.65,.15,ink)
   panel(P,1.56,1.56,1.36,-.09,turn>0?'turn1':'turn0',x)
  }
  batch(190)
 }
 // Two sweeping viaducts carry the cross streets above the racing line.
 // Separate fascia, underside, parapet and piers leave the space beneath
 // them open, including where the street crosses the track.
 for(const s of [622,2270]){
  const P=station(s),height=10.4
  const curve=u=>.29*u+u*u*.0026
  for(let x=-180;x<180;x+=12){
   const a=x,b=x+12
   const F=(u,y,z)=>P(u,height+y-Math.max(0,abs(u)-94)*.26,curve(u)+z)
   quad(F(a,-1.9,-6),F(a,-1.9,6),F(b,-1.9,6),F(b,-1.9,-6),0x333047)
   quad(F(a,0,-6),F(a,0,6),F(b,0,6),F(b,0,-6),0x505065)
   for(let z of [-6,6]){
    for(let [lo,hi,col] of [[-1.9,-1.58,ink],[-1.58,-.42,0x9999ae],[-.42,.16,0xe5e5ea],[.16,.48,red],[.48,.73,white]]){
     quad(F(a,lo,z),F(b,lo,z),F(b,hi,z),F(a,hi,z),col)
    }
   }
   if(x%36===0){
    for(let z of [-4.1,4.1]){
     const v=curve(x)+z
     if(x!==0){
      const drop=Math.max(0,abs(x)-94)*.26
      box(P,x,-22,v,2.1,30.8-drop,2.2,0xb6bed0,0x656886)
      box(P,x,6.96-drop,v,5,1.65,3.1,0x454963)
     }
    }
    batch(530)
   }
  }
  batch(530)
 }
 // Road grid over the waterfront.
 const gate=station(0)
 for(let i of [-1,1]){
  const x=i*8.98
  box(gate,x,-1.4,0,1.45,9.2,1.24,ink,0x444463)
  box(gate,x,.92,-.65,1.12,4.2,.14,0x353947)
  for(let j=0;j<5;j++)box(gate,x,1.1+j*.79,-.77,.84,.56,.1,j<2?0x36eef8:red)
  box(gate,x,5.32,0,1.48,.42,1.29,red)
 }
 box(gate,0,5.75,0,19.58,2.85,1.6,ink,0x272940,0xb9c7df)
 panel(gate,19.46,2.72,5.8,-.82,'gate')
 quad(gate(-8.2,.025,2.3),gate(8.2,.025,5.7),gate(8.2,.025,7.1),gate(-8.2,.025,3.7),0x343444)
 batch(510)
 function flag(s,side){
  const P=station(s),x=side*9.52
  bracket(P,side,10.56)
  box(P,x+side*.82,-.38,0,.13,6.93,.15,ink)
  box(P,x,2.15,0,1.75,4.4,.13,ink)
  panel(P,1.61,4.2,2.25,-.09,'banner',x)
  box(P,x,6.5,0,1.8,.11,.18,0xf8f7f3)
  batch(220)
 }
 for(let s=0;s<3600;s+=12){
  if((s>2736&&s<3080)||(s>786&&s<1190))continue
  if((s>=3480||s<=96)?s!==0&&s%24===0:s%84===0){
   // Leave the outside of each bend clear for the direction board.
   const board=s%24===0&&abs(road(s+22).k)>.00225?-Math.sign(road(s+22).k):0
   for(const side of [-1,1])if(side!==board)flag(s,side)
  }else if(s%36===0&&s!==0){
   for(let side of [-1,1]){
    const P=station(s+6)
    bracket(P,side,9.14)
    beam(P(side*8.83,-.24),P(side*8.83,6.1),.102,ink)
    beam(P(side*8.83,6.1),P(side*7.4,6.65),.107,ink)
    box(P,side*7.2,6.46,0,.94,.18,.32,0xfff5c5,ink,ink)
   }
   batch(225)
  }
 }
 function stand(s,side){
  const t=road(s),P=station(s)
  box(P,side*19,-t.h,0,14,t.h+.4,22,0x676b8a)
  const front=side*12,rear=side*26
  // Stepped tiers give the crowd real parallax when approaching from
  // either side. Keep the aisle at the joint between stands clear.
  const people=random(3507+s),shirts=[0xca3955,0xff754b,0x3574cd,0x15a3df,0xededff,0xffb939,0xee4580,0x10b6ad,0x2a4478]
  for(let row=0;row<9;row++){
   const x=12+row*14/9,next=x+14/9,y=.4+row*.95
   const Q=(u,v,z)=>P(side*u,v,z)
   quad(Q(x,y,-11),Q(x,y,11),Q(next,y,11),Q(next,y,-11),0x2b364f)
   quad(Q(next,y,-11),Q(next,y,11),Q(next,y+.95,11),Q(next,y+.95,-11),0x171f37)
   for(let pos=0;pos<27;pos++){
    if(people()<.073)continue
    const cx=x+.94+people()*.12,cz=(pos-13)*.76+(row%2)*.21
    const head=y+1.02+people()*.18
    const shirt=shirts[people()*shirts.length|0]
    const skin=[0xf0bc8a,0x9c5644,0xffceb0,0xc8835d][people()*4|0]
    // The two visible sides meet along the front shoulder.
    for(let d of [-1,1]){
     quad(Q(cx-.27,head,cz),Q(cx+.03,head-.065,cz+d*.33),
          Q(cx+.08,head-.65,cz+d*.28),Q(cx-.32,head-.59,cz),d===1?shade(shirt,.7):shirt)
     quad(Q(cx-.18,head,cz),Q(cx+.055,head,cz+d*.17),
          Q(cx+.055,head+.26,cz+d*.16),Q(cx-.18,head+.27,cz),d===1?shade(skin,.72):skin)
     tri(Q(cx-.21,head+.23,cz),Q(cx+.10,head+.21,cz+d*.21),Q(cx+.05,head+.36,cz),ink)
    }
    if(people()<.13){
     const q=Q(cx-.2,head+.49,cz-.46)
     beam(Q(cx,head-.18,cz-.26),q,.073,shirt)
    }
   }
  }
  for(let z of [-11,11]){
   tri(P(front,.41,z),P(rear,9,z),P(rear,.41,z),0x474764)
   beam(P(front,1.46,z),P(rear,9.98,z),.056,0xb3bed4)
   beam(P(rear,0,z),P(rear,11.65,z),.26,ink)
   beam(P(rear,11,z),P(side*13,12.63,z),.26,ink)
   beam(P(rear,9.4,z),P(side*18,11.93,z),.15,ink)
  }
  quad(P(rear,11.2,-11),P(rear,11.2,11),P(side*12,12.9,11),P(side*12,12.9,-11),desert?0xd92d25:0xb8c6df)
  quad(P(front,12.9,-11),P(front,12.9,11),P(front,12.45,11),P(front,12.45,-11),desert?0xff5331:white)
  quad(P(front,.35,-11),P(front,.35,11),P(front,1.43,11),P(front,1.43,-11),red)
  batch(360)
 }
 for(let s of [-7,15,37,59,81,1720,1742,1764,1786,1808])stand(s,s>1000?-1:1)

 // The two bridge pylons lean in toward the centre, with each stay
 // terminating on a separate socket along the curved deck.
 for(const s of [934,1090]){
  const P=station(s)
  for(const i of [-1,1]){
   const base=P(15.52*i,-19),top=P(1.3*i,49,4)
   beam(base,top,2.15,white)
   beam(P(i*16.34,-19,-1.08),P(i*2.15,49,2.94),.33,0xb7b2dd)
   box(P,i*12.8,-18,0,6.4,15.7,6.8,0xc2c0da,0x8686ac)
   box(P,i*12.8,-5,0,6.6,.72,6.95,0xe97bf7)
   for(let j=0;j<9;j++)for(let d of [-1,1]){
    const anchor=station(s+d*(13+j*7.55))
    const h=16+j*3.65
    beam(P(i*(15.52-(h+19)*14.22/68),h,(h+19)/17),anchor(i*10.56,1.14),.186,0xe7edff)
    box(anchor,i*9.71,-1.32,0,2.96,1.28,1.56,0x8389a4)
    box(anchor,i*10.56,-.12,0,1.18,1.46,1.32,0xabaccb)
    box(anchor,i*10.56,1.28,0,1.23,.16,1.38,0x444965)
   }
  }
  beam(P(-3.6,34,3),P(3.6,34,3),.86,white)
  batch()
 }
 // The tunnel follows the right hander rather than a straight cutout.
 const arch=(P,j,r=8.62)=>P(r*sin(j*PI/16),3.7+r*cos(j*PI/16)*.74)
 for(let s=tunnelStart;s<tunnelEnd;s+=6){
  const A=station(s),B=station(s+6),lamp=s%18===0
  for(let j=-8;j<8;j++){
   const k=abs(j+.5)
   quad(arch(A,j),arch(B,j),arch(B,j+1),arch(A,j+1),k===4.5&&lamp?'lamp':lamp?0x754331:k>5?0x57362e:0x312433)
  }
  for(let i of [-1,1]){
   quad(A(i*8.62,0),B(i*8.62,0),B(i*8.62,3.7),A(i*8.62,3.7),0x42252b)
   quad(A(i*8.54,3.48),B(i*8.54,3.48),B(i*8.54,3.74),A(i*8.54,3.74),0xffbb39)
   if(!lamp)quad(B(i*8.5,3.25),A(i*8.5,3.25),A(i*8.5,1.01),B(i*8.5,1.01),i>0?'turn1':'turn0')
   if(lamp)box(A,i*8.48,.8,0,.38,2.9,.38,0xffdc77)
  }
  if(lamp)batch(320)
 }
 for(let s of [tunnelStart,tunnelEnd]){
  const P=station(s)
  for(let j=-8;j<8;j++){
   for(const [r,u,col] of [[8.6,8.93,ink],[8.93,9.35,j%2?0xffd24a:0xfffce6],[9.35,9.8,ink],[9.8,12,0xc6c5d6]]){
    quad(arch(P,j,r),arch(P,j,u),arch(P,j+1,u),arch(P,j+1,r),col)
   }
   const a=arch(P,j,12),b=arch(P,j+1,12)
   quad(a,b,[b[0],P(0,14)[1],b[2]],[a[0],P(0,14)[1],a[2]],0x9194ac)
  }
  for(let i of [-1,1]){
   box(P,i*10.36,-1.5,0,3.37,5.22,.42,0xb1b4ca)
   box(P,i*8.89,0,-.25,.38,3.71,.22,0xffc337)
   box(P,i*14.3,-3,0,4.65,17,3.4,0x83819d)
   box(P,i*14.3,13.8,0,5,1,4,ink)
  }
  box(P,0,13.8,0,33.5,.7,2.2,ink)
  box(P,0,14.47,0,33.5,.32,2.2,white)
  batch()
 }
 // A waterfront landmark with twin rims, spokes and suspended cabins.
 function wheel(s,x,r){
  const a=road(s),P=frame(station(s)(x,-a.h+r+6),a.angle+.36)
  for(let j of [-1,1]){
   for(let k of [-1,1])beam(P(j*r*.44,-r-6,k*4),P(0,0,k*2),1.12,0xffebeb)
   for(let i=0;i<32;i++){
    const point=(i,k)=>P(k*r*cos(i*tau/32),k*r*sin(i*tau/32),j*2.2)
    beam(point(i,1),point(i+1,1),.61,0xfff7e7)
    beam(point(i,.91),point(i+1,.91),.38,0xf951a5)
    beam(P(0,0,j*2.2),point(i,.92),.22,i%2?0xf490cc:white)
    if(j===1){
     const u=r*cos(i*tau/32),v=r*sin(i*tau/32)
     box(P,u,v-2.9,0,3.56,3.25,4.75,ink)
     box(P,u,v-2.2,0,3.66,1.8,4.86,0x88dcf6)
     box(P,u,v-3.2,0,3.72,1.16,4.87,i%2?red:yellow)
    }
   }
  }
  beam(P(0,0,-4),P(0,0,4),4,red)
  batch()
 }
 wheel(205,73,49);wheel(1430,-95,51)
 // Ring sculpture above a pool of jets, beside the park.
 function fountain(s,x){
  const a=road(s),P=frame(station(s)(x,-a.h+.52),a.angle)
  oval(P,.14,21,21,white,36);oval(P,.23,19,19,0x1bbced,36)
  oval(P,.34,8,8,0x33446a,24);oval(P,.43,7,7,white,24)
  for(let j=0;j<12;j++){
   const x=14*cos(j*PI/6),z=14*sin(j*PI/6)
   beam(P(x,.25,z),P(x,j%2?4:6.8,z),.64,0xaffaff)
  }
  for(let i of [-1,1]){
   const pt=j=>P(7.1*cos(j*tau/28)+i*2.7,9+7.1*sin(j*tau/28),i*3*cos(j*tau/28))
   for(let j=0;j<28;j++)beam(pt(j),pt(j+1),1.4,0xdce8fc)
  }
  batch(470)
 }
 fountain(460,-38);fountain(1570,47);fountain(3320,38)
 // Marina hulls, cabin windows, sun decks and antennae.
 for(const [s,x] of [[848,66],[935,-79],[1030,48],[1195,-54],[1840,64],[1960,-88]]){
  const t=road(s),P=frame(station(s)(x,-t.h+.12),t.angle+1.12)
  for(let i of [-1,1]){
   quad(P(i*4.6,2.96,-12),P(i*4.6,2.96,9),P(i*3.2,0,7),P(i*3.2,0,-11),white)
   quad(P(i*4.6,2.96,9),P(0,3.47,16),P(0,0,10),P(i*3.2,0,7),0xc7dffa)
   quad(P(i*4.7,1.36,-12),P(i*4.7,1.36,9),P(i*4.7,.8,9),P(i*4.7,.8,-12),0x234477)
  }
  box(P,0,1.67,-1,8.45,1.7,21,white)
  box(P,0,3.2,0,7,2.67,13,0x13294d)
  box(P,0,5.87,-1,7.62,.74,17,white)
  box(P,0,6.4,-1,4.6,2.5,5,0xb9d2e4)
  beam(P(0,8,-2),P(0,13,-2),.17,white)
  batch(400)
 }

 // Building footprints also reserve clearance for tree crowns. Keep the
 // planting independent of tower generation, including its random sequence.
 const lots=[]
 function reserveLot(x,z,angle,w,d){
  lots.push({x,z,c:cos(angle),s:sin(angle),halfW:w*.5,halfD:d*.5})
 }
 // Stagger the skyline. Dark window mullions, reflective bands, rooftop
 // plant rooms and parapets give the towers definition even at a distance.
 function tower(x,z,w,h,angle,style,ad=false){
  const P=frame([x,.19,z],angle),d=w*(.77+rng()*.54),tiers=max(1,Math.round(h/(w*2)))
  reserveLot(x,z,angle,w+1,d+2)
  function block(y,height,wid,dep,kind){
   const a=wid*.5,b=dep*.5
   for(let j=0;j<tiers;j++){
    const lo=y+height*j/tiers,hi=y+height*(j+1)/tiers
    panel(P,wid,hi-lo,lo,-b,'glass'+kind)
    panel(P,wid,hi-lo,lo,b,'glass'+kind)
    for(let i of [-1,1])quad(P(i*a,hi,-b),P(i*a,hi,b),P(i*a,lo,b),P(i*a,lo,-b),'glass'+(kind%2?kind-1:kind+1))
   }
   box(P,0,y+height-.18,0,wid+.55,1.1,dep+.55,ink,0x2f344e,0x98aecf)
  }
  block(0,h,w,d,style)
  // A tiered quay grounds the waterfront skyline.
  if(w>21){
   box(P,0,-.3,0,w+10,1.4,d+10,0x596580,0x38425e,0xb0bfd1)
   box(P,0,1.1,0,w+6,1.7,d+6,0x234767,0x243450,0x6cae56)
  }
  if(h>46&&rng()<.72){
   box(P,0,h+.33,0,w*.68,h*.091,d*.7,0x344567,0x26304d)
   box(P,0,h+h*.09,0,w*.71,.76,d*.72,rng()<.5?0xffde95:0x76dfff)
   if(rng()<.41)beam(P(0,h,0),P(0,h*1.34,0),.55,ink)
  }
  if(ad){
   const height=min(h*.59,w*1.18),v=h*.32
   box(P,0,v-.55,-d/2-.3,w*.86,height+1.1,1.2,ink)
   panel(P,w*.8,height,v,-d/2-.96,height>w*.74?'mural':'ad')
  }
  batch()
 }
 function mall(s,side){
  const t=road(s),P=frame(station(s)(side*33,-t.h+.11),t.angle+side*PI*.5)
  const center=P(0,0)
  reserveLot(center[0],center[2],t.angle+side*PI*.5,43,32)
  // Three occupied levels per band on the low-rise facades.
  const windows=tiles.glass4.slice(),light=tiles.glass6.slice()
  windows[3]=windows[1]+94;light[3]=light[1]+94
  for(let i=0;i<3;i++){
   const y=i*10
   const width=40-i*3
   box(P,0,y+.06,0,width-.24,10,28.8,0x20528a,0x162c56)
   panel(P,width,10,y+.1,-14.58,light)
   for(let j of [-1,1])quad(P(width*.5*j,10+y,-14.5),P(width*.5*j,10+y,14.5),P(width*.5*j,y,14.5),P(width*.5*j,y,-14.5),windows)
   box(P,0,y+8.4,0,width+2.1,2,31,0xfff1de,0xbbafbb)
   box(P,0,y+8.38,0,width+2.3,.36,31.17,ink)
   box(P,0,y+9.58,0,width+2.3,.26,31.17,0xffce60)
  }
  box(P,0,10.74,-15.68,23,11.66,.52,ink)
  panel(P,22,10.68,11.2,-16,'ad')
  batch(490)
  tower(P(0,0,22)[0],P(0,0,22)[2],32,72+rng()*45,t.angle,4)
 }
 for(let [s,i] of [[12,-1],[60,-1],[352,1],[408,1],[1320,-1],[1660,1],[2170,-1],[2550,1],[2790,-1],[3140,1],[3500,-1]])mall(s,i)
 for(let s=0;s<3600;s+=54){
  const t=road(s),P=station(s)
  for(let side of [-1,1]){
   if(s>680&&s<1230||s>1680&&s<2020&&side===1||s>2760&&s<3110)continue
   if((s<135||s>3450)&&side===1||s<100&&side===-1||s>185&&s<365&&side===1||s>395&&s<515&&side===-1)continue
   if(rng()<.32)continue
   const a=P(side*(44+rng()*45),0),w=20+rng()*21
   tower(a[0],a[2],w,21+rng()*66,t.angle+side*PI*.5,Math.floor(rng()*8),rng()<.32)
  }
 }
 tower(-54,167,36,94,.1,0,true);tower(-5,320,33,108,.15,5);tower(-29,391,27,132,.06,2)
 const route=Array.from({length:180},(_,j)=>station(j*20)(0,0))
 for(let x=-470;x<=1190;x+=75)for(let z=-850;z<=1350;z+=75){
  const u=x+rng()*39,v=z+rng()*39
  if(rng()<.24||route.some(p=>(p[0]-u)**2+(p[2]-v)**2<145**2))continue
  tower(u,v,22+rng()*34,42+rng()**1.6*121,.24*(rng()-.5),rng()*8|0,rng()<.16)
 }
 // Quays and tree-lined public gardens. Exposed water runs beneath the
 // suspension bridge and down the east edge of the circuit.
 function tree(s,x,height){
  const t=road(s),pos=station(s)(x,-t.h+.33),P=frame(pos,t.angle)
  const green=[0x70bb32,0x51ae33,0x6bb235,0x398d46,0x89bd2b][rng()*5|0]
  let clearance=abs(x)-9.6
  for(const lot of lots){
   const u=pos[0]-lot.x,v=pos[2]-lot.z
   if(abs(u)>65||abs(v)>65)continue
   const dx=max(0,abs(lot.c*u-lot.s*v)-lot.halfW)
   const dz=max(0,abs(lot.s*u+lot.c*v)-lot.halfD)
   clearance=min(clearance,hypot(dx,dz))
  }
  height=min(height,clearance/.43)
  if(height<3.8)return
  const r=height*.29
  oval(P,.09,r*1.27,r,0x2d6545,7)
  beam(P(0,-.1,0),P(0,height*.69,0),height*.05,0x703e2a)
  for(const i of [-1,1])beam(P(0,height*.34,0),P(i*r*.67,height*.6,0),height*.026,0x743620)
  function crown(x,y,z,size){
   const low=P(x,y-size*.88,z),top=P(x,y+size,z)
   function ring(j,upper){
    const theta=(j+(upper?.5:0))*tau/6,d=size*(upper?.78:.96)
    return P(x+d*cos(theta),y+size*(upper?.56:-.23),z+d*sin(theta))
   }
   for(let j=0;j<6;j++){
    const a=ring(j,false),b=ring(j+1,false),c=ring(j,true),d=ring(j+1,true)
    const v=[.9,.79,.6,.7,.84,1][j]
    tri(low,a,b,shade(green,v*.56));tri(a,b,c,shade(green,v*.87))
    tri(b,c,d,shade(green,v));tri(top,c,d,shade(green,v*.64+.54))
   }
  }
  crown(-r*.58,height*.61,0,r*.8)
  crown(r*.57,height*.64,-.2*r,r*.85)
  crown(0,height*.8,.2*r,r*.97)
 }
 for(let s=0;s<3600;s+=24){
  const A=station(s),B=station(s+24),a=road(s),b=road(s+24)
  if(s>=792&&s<1200)continue
  for(let i of [-1,1]){
   const side=(l,r,y,col)=>quad(A(i*l,y-a.h),B(i*l,y-b.h),B(i*r,y-b.h),A(i*r,y-a.h),col)
   const harbour=s>=1680&&s<1992&&i===1
   side(0,harbour?15:107,.29,0x739f56)
   side(7,harbour?15:26,.34,0xd5ccd3)
   side(10.7,harbour?14:18,.39,0x72af3c)
   if(!harbour)side(26,82,.36,0x91bd57)
   batch(540)
   if(harbour||s<120&&i===1||s>1680&&s<1824&&i===-1||s>2820&&s<3070||(s>420&&s<486&&i===-1)||(s>1520&&s<1610&&i===1)||(s>3270&&s<3370&&i===1))continue
   tree(s+rng()*3,i*(15+rng()*2),10+rng()*8)
   tree(s+10+rng()*5,i*(15+rng()*3),8+rng()*8)
   tree(s+rng()*24,i*(25+rng()*10),14+rng()*10)
   batch(202)
  }
 }
 for(let x=-480;x<1280;x+=80)for(let z=-880;z<1440;z+=80){
  quad([x,0,z+80],[x+80,0,z+80],[x+80,0,z],[x,0,z],'water');batch()
 }
 batch()
 return {data:data.slice(0,offset),batches,atlas}
}

return {makeWorld,tunnelStart,tunnelEnd}
})();
