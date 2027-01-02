'use strict'
modules.desert=(()=>{
const {lapLength,clamp}=modules.race
const {abs,sin,cos,PI,min,max}=Math
const tunnelStart=2664,tunnelEnd=2868
const bridges=[[528,864],[2340,2640]]
const crossing=s=>bridges.some(([a,b])=>s>=a&&s<b)
function panorama(s){
 const span=bridges.find(([a,b])=>s>a-90&&s<b+90)
 if(!span)return .2
 return .2+.8*clamp(min(s-span[0]+90,span[1]+90-s)/140,0,1)
}

function build({road,station,frame,quad,tri,box,beam,panel,oval,stand,batch,tiles,shade,rng}){
 const ink=0x201b2a,cream=0xfff5e6,sun=0xffd322,scarlet=0xf52921
 const sides=[-1,1],tau=2*PI
 // Quarter tiles follow the grades closely, with the two halves of the
 // chequered stripe meeting at the lap seam.
 for(let s=0;s<lapLength;s+=3){
  const A=station(s),B=station(s+3),bridge=crossing(s),inside=s>=tunnelStart&&s<tunnelEnd
  const m=(s+6)%lapLength
  const [x,y,u,v]=tiles[m<12?'grid':inside?'under':s>=90&&s<102?'arch':'road']
  const step=(v-y)/4,lo=v-step*(m%12)/3
  quad(B(-8.35,0),B(8.35,0),A(8.35,0),A(-8.35,0),[x,lo-step,u,lo])
  for(const side of sides){
   const edge=side*8.22,rim=side*8.55
   // The kerb ends at a low steel rail. Leave a gap to see the drop.
   const strip=(a,b,c)=>quad(A(edge,a),B(edge,a),B(edge,b),A(edge,b),c)
   strip(0,.19,ink)
   strip(.48,.69,inside?0x633e3e:0x656278)
   strip(.39,.48,ink)
   quad(A(edge,.69),B(edge,.69),B(rim,.69),A(rim,.69),inside?sun:cream)
   quad(A(rim,.69),B(rim,.69),B(rim,.38),A(rim,.38),ink)
   if(s%6===0)box(A,side*8.4,-.17,0,.33,.9,.19,ink,ink,0xdbd6d9)
   if(bridge){
    // Reflectors on the deck posts give the driver a sense of speed
    // along the exposed stretches without hiding the water.
    if(s%12===0){
     box(A,side*8.5,-.5,0,.51,1.54,.54,ink,0x65546a,cream)
     panel(A,.36,.19,.78,-.28,sun,side*8.5)
    }
    quad(A(rim,0),B(rim,0),B(rim,-1.65),A(rim,-1.65),0xc8ad99)
    quad(A(rim,0),B(rim,0),B(edge,0),A(edge,0),ink)
    quad(A(rim,-1.65),B(rim,-1.65),B(rim,-2),A(rim,-2),ink)
   }
  }
  if(bridge)quad(A(-8.55,-2),B(-8.55,-2),B(8.55,-2),A(8.55,-2),0x513d46)
  if(s%36===33)batch(670)
 }
 for(const [a,b] of bridges)for(let s=a+18;s<b;s+=42){
  const P=station(s),h=road(s).h
  for(const side of sides){
   box(P,side*4.9,-h,0,2.6,h-3.5,3.2,0xcaa995,0x80646a)
   box(P,side*4.9,-h,0,4.9,3.2,5.6,0x836065,0x513846,0xd89866)
   for(const d of sides)beam(P(side*4.9,-7),P(side*4.9+d*2.7,-2.6),1.1,0xb5978d)
  }
  box(P,0,-3.8,0,16.1,1.98,3.8,0xe1c1a9,0x86696a)
  batch(595)
 }

 // A sun and silhouetted mesas on the start gantry. All direction
 // boards, pennants and gate markings are made from coloured faces.
 const gate=station(0)
 for(const side of sides){
  const x=side*9.2
  box(gate,x,-1,0,1.75,8.9,1.5,ink,0x493443)
  box(gate,x,.7,-.81,.42,5.2,.12,0xaaa5b0)
  box(gate,x,1,0,1.95,.55,1.72,scarlet,0x98272f,sun)
 }
 box(gate,0,6.1,0,20.2,3,1.7,ink,0x733135,cream)
 panel(gate,19.7,2.54,6.33,-.88,0xb62128)
 const disc=(P,x,y,z,r,c)=>{
  const at=j=>P(x+r*cos(j*tau/20),y+r*sin(j*tau/20),z)
  for(let j=0;j<20;j++)tri(P(x,y,z),at(j),at(j+1),c)
 }
 disc(gate,0,7.57,-.93,1.17,sun)
 for(const side of sides){
  const p=(x,y,z=-.98)=>gate(x*side,y,z)
  quad(p(0,6.34),p(2.55,7.74),p(3.75,7.74),p(5.36,6.34),0x651832)
  tri(p(-1.3,6.34,-1.03),p(1.3,7.28,-1.03),p(3.8,6.34,-1.03),ink)
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)
   panel(gate,.84,.84,6.34+.84*j,-.93,(i+j)%2?cream:ink,side*(5.14+.84*i+.24*j))
 }
 box(gate,0,5.12,0,6.25,1.03,1.5,ink)
 for(let i=-2;i<=2;i++){
  disc(gate,i*1.19,5.62,-.79,.42,0x365041)
  disc(gate,i*1.19,5.62,-.82,.32,0x3aff83)
 }
 batch(490)
 for(const s of [-4,18,40])stand(s,1)
 const tower=station(60)
 box(tower,18,-5,0,8,18,10,0xfee3bf,0xb68e82,ink)
 box(tower,18,12.8,0,11,1,13,ink)
 box(tower,18,13.8,0,10,4,12,0x275174,0x33779a)
 box(tower,18,17.8,0,12,1,14,scarlet,0xbd2c23,cream)
 for(let i=0;i<3;i++){
  panel(tower,6.4,1.48,2.1+3.6*i,-5.04,ink,18)
  for(let j=-1;j<=1;j++)panel(tower,1.82,1.13,2.25+3.6*i,-5.09,0x30617c,18+2.05*j)
 }
 for(const d of sides){
  beam(tower(18+d*3.6,18,0),tower(18+d*3.6,24+d,0),.12,ink)
  for(let i=-1;i<=1;i++)beam(tower(18+4*i,13.7,6*d),tower(18+4*i,18,6*d),.17,ink)
 }
 batch(440)
 for(let s=12;s<lapLength;s+=12){
  if(s>=tunnelStart&&s<tunnelEnd)continue
  const k=road(s+28).k,P=station(s)
  for(const side of sides){
   const sign=side*k<-.003&&s%24===0
   if(!sign&&s%((s<96||s>3490)?24:84))continue
   const x=side*10.1
   if(crossing(s))beam(P(side*8,-.9),P(x,-.1),.25,0x69565a)
   beam(P(x,-.22),P(x,sign?2.4:5.4),.09,ink)
   if(sign){
    box(P,x,1.65,0,3.34,1.87,.19,ink)
    for(const i of sides)for(const d of sides){
     const p=(u,v)=>P(x+side*(i*.69+u),2.58+v*d,-.115)
     quad(p(-.67,0),p(.11,0),p(.7,.74),p(-.08,.74),sun)
    }
   }else{
    const p=(u,v)=>P(x+u*side,v,.22*u)
    quad(p(0,1.2),p(1.48,3.8),p(1.48,5.78),p(0,3.3),scarlet)
    tri(p(0,3.3),p(1.48,5.78),p(0,5.36),sun)
    tri(p(0,1.2),p(1.48,1.46),p(1.48,3.8),0xb2152b)
   }
  }
  batch(245)
 }

 // A sunset over the next bend marks the halfway straight. Keep the
 // picture readable at speed with a single cactus in silhouette.
 function billboard(s){
  const P=frame(station(s)(22,0),road(s).angle+.19)
  for(const d of sides){
   box(P,d*5,-12,0,.88,20,1.1,ink)
   box(P,d*5,-1,0,2.1,2.4,2.2,0xa06242,0x783733,0xe48f4e)
   beam(P(d*5,1),P(-d*5,7),.27,ink)
  }
  box(P,0,6.9,0,20,10.2,1.2,ink,0x523844,cream)
  panel(P,19.15,9.32,7.34,-.66,0xebb462)
  panel(P,18.65,8.82,7.59,-.74,0xc63126)
  disc(P,-1,11.92,-.84,3.95,sun)
  const ridge=(points,z,color)=>{
   const foot=7.6
   for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],[u,v]=points[i]
    quad(P(x,foot,z),P(u,foot,z),P(u,v,z),P(x,y,z),color)
   }
  }
  ridge([[-9.32,8.5],[-5,11.6],[-2,9.8],[3.4,13.1],[5.2,13.1],[9.32,9.2]],-.95,0x982035)
  ridge([[-9.32,9.7],[-6.2,10.4],[-2,8.3],[2,10.6],[4.7,9],[7,10.5],[9.32,9.6]],-1.06,ink)
  const stem=(x,y,w,h)=>panel(P,w,h,y,-1.17,ink,x)
  stem(-2,8.2,.74,6.1)
  disc(P,-2,14.3,-1.17,.37,ink)
  for(const d of sides){
   const y=11.38+d*.42
   stem(-2+d*.9,y,1.4,.64)
   stem(-2+d*1.55,y,.62,1.75)
   disc(P,-2+d*1.55,y+1.75,-1.17,.31,ink)
  }
  for(const x of [-6,0,6]){
   beam(P(x,17),P(x,18,-1.35),.15,ink)
   box(P,x,17.82,-1.38,1.44,.5,.79,ink,ink,0x888495)
  }
  batch(520)
 }
 billboard(1944)

 // The same uneven outline runs through each layer of sandstone. A
 // narrow pale cap and recessed red seams break up the tall cliff faces.
 const strata=[[0,1,0xaa4731],[.19,.8,0xd45a31],[.28,.69,0xff9b4c],
  [.31,.55,0xffb35d],[.37,.51,0x9a3930],[.69,.46,0xd75a31],
  [.74,.43,0xff984a],[.79,.36,0xbc4329],[.97,.32,0xf68038],[1,.29,0xffbb61]]
 const stone=[[0,1,0x9d3f29],[.68,.83,0xd65c31],[1,.57,0xffad52]]
 function rock(P,w,h,d,large=false){
  const n=large?11:6,bands=large?strata:stone
  const rim=Array.from({length:n},(_,i)=>{
   const a=(i+.3*rng())*tau/n,r=.83+.22*rng()
   return [w*cos(a)*r,d*sin(a)*r,.96+.07*rng(),.72+.28*cos(a+1.9)]
  })
  const lean=(rng()-.5)*.26*w
  const flat=large?.25*(1+sin(w*2.7)):0
  function ring(j,i){
   const [x,z,m]=rim[j%n],[v,r]=bands[i]
   const width=r+flat*v
   return P(width*x+lean*v,h*v*m,width*z)
  }
  for(let j=0;j<n;j++){
   const light=rim[j][3]
   let a=ring(j,0),b=ring(j+1,0)
   for(let i=1;i<bands.length;i++){
    const c=ring(j+1,i),e=ring(j,i)
    quad(a,b,c,e,shade(bands[i][2],min(1,light+(i===bands.length-1?.22:0))))
    a=e;b=c
   }
   tri(a,b,P(lean,h,0),large?0xffbd67:0xffaf56)
  }
 }
 // Each shoulder falls away into a tiered escarpment. Adjacent slices
 // share the same rim even across the finish line.
 function bank(s,side){
  const P=station(s),height=road(s).h
  const w=23+3*sin(s*PI/60+side)+2*cos(s*PI/18)
  return [[8.25,-.09],[17,-.14],[w,-.55],[w+1,-2],[w+2,-height*.39],
   [w+6,-height*.45],[w+8,-height*.53],[w+11,-height*.83],[w+19,-height-.5]].map(([x,y])=>P(side*x,y))
 }
 for(let s=0;s<lapLength;s+=6){
  if(crossing(s))continue
  for(const side of sides){
   const a=bank(s,side),b=bank(s+6,side)
   const tones=[0xfbb460,0xffbf69,0xe97b42,0xbc4b2b,0xf58b43,0xe06833,0x993e31,0xe47b43]
   const light=.77+.21*cos(s*.057+side)
   for(let j=0;j<tones.length;j++)quad(a[j],a[j+1],b[j+1],b[j],j<2?tones[j]:shade(tones[j],light))
   if(!crossing(s-6)&&!crossing(s+6))continue
   const end=crossing(s-6)?s:s+6,rim=end===s?a:b
   const base=station(end)(0,-road(end).h)
   tri(base,station(end)(0,0),rim[0],0x9a3d31)
   for(let i=1;i<rim.length;i++)tri(base,rim[i-1],rim[i],0xab482a)
  }
  if(s%36===30||crossing(s+6))batch(630)
 }
 // A continuous river winds beneath both viaducts.
 const river=z=>316-.83*(z-215)+54*sin((z-215)*PI/310)+18*sin((z-215)*PI/115)
 function water(z,u,h=0){return [river(z)+u*(34+6*cos(z*.06)),1+h,z]}
 for(let z=-960;z<1400;z+=12){
  for(const side of sides){
   const stripe=(u,v,y,h,c)=>quad(water(z,u*side,y),water(z,v*side,h),water(z+12,v*side,h),water(z+12,u*side,y),c)
   stripe(0,.7,0,0,0x038acf)
   stripe(.7,.95,0,0,0x16bfec)
   stripe(.95,1,0,0,0xacfaff)
   stripe(1,1.36,0,3,0xffc26d)
   stripe(1.36,1.56,3,-1,0xda7339)
   if(rng()<.45)rock(frame(water(z,side*1.32,-1)),8,5+rng()*8,7)
  }
  for(let i=0;i<4;i++){
   const u=rng()*1.8-.9
   tri(water(z,u,.05),water(z,u+.04,.05),water(z+7,u+.12,.05),0x95eaff)
  }
  batch(610)
 }
 for(let x=-900;x<1600;x+=100)for(let z=-1300;z<1800;z+=100){
  quad([x,0,z],[x+100,0,z],[x+100,0,z+100],[x,0,z+100],0xf39d52)
  batch()
 }

 // Leave room around the whole course, including the opposite side of
 // a switchback. The smaller buttes stand nearer to the road.
 const route=Array.from({length:lapLength/12},(_,j)=>road(j*12))
 function butte(x,z,w,h){
  if(abs(x-river(z))<w+32||route.some(p=>(p.x-x)**2+(p.z-z)**2<(w+21)**2))return
  // Keep a patch of open sky behind the arch, seen from the grid.
  if(z>100&&z<500&&abs(x)<w*.6)h=min(h,58)
  rock(frame([x,-1,z]),w,min(h,w*1.85),w*.88,true)
  batch()
 }
 for(let x=-615;x<1350;x+=145)for(let z=-930;z<1400;z+=145){
  const w=60+rng()*95
  butte(x+rng()*96,z+rng()*96,w,64+rng()*111)
 }
 for(let s=0;s<lapLength;s+=48){
  const P=station(s)
  for(const side of sides){
   if(rng()<.38)continue
   const w=24+27*rng(),[x,,z]=P(side*(w+23+rng()*36),0)
   butte(x,z,w,road(s).h+14+rng()*54)
  }
 }
 // Saguaros with two upturned arms. The round caps and the brighter
 // ribs on the lit side follow the same six-sided cross section.
 function cactus(P,h){
  const colors=[0x669320,0x315727,0x204522,0x376320,0x91be21,0xc3db34]
  function arm(x,y,top,r){
   const point=(i,v,k)=>P(h*(x+r*k*cos(tau*i/6)),v*h,h*r*k*sin(tau*i/6))
   for(let j=0;j<6;j++){
    const a=point(j,top-r,1),b=point(j+1,top-r,1)
    quad(point(j,y,1),point(j+1,y,1),b,a,colors[j])
    const c=point(j+1,top-r*.24,.65),d=point(j,top-r*.24,.65)
    quad(a,b,c,d,colors[j])
    tri(c,d,P(h*x,h*top),0xaac32a)
   }
  }
  arm(0,-.07,1,.079)
  for(const side of sides){
   const v=.3+.24*rng(),u=side*(.2+.075*rng())
   beam(P(0,h*v),P(h*u,h*(v+.075)),.067*h,0x75a51b)
   arm(u,v+.048,v+.29+.12*rng(),.055)
  }
 }
 function saguaro(s,x,h){
  const P=station(s),t=road(s)
  const shadow=(u,y,z=0)=>P(x+u,y+t.grade*z,z)
  oval(shadow,-.078,h*.27,h*.14,0xb35a30,8)
  cactus(frame(P(x,-.19),t.angle+.44*(rng()-.5)),h)
 }
 // Flags and chevrons stand on 12-metre marks. Put the bigger rocks
 // and cacti between them, and leave the start area to the pit crew.
 for(let s=108;s<lapLength-24;s+=12){
  if(crossing(s)||s>=tunnelStart&&s<tunnelEnd)continue
  for(const side of sides){
   const at=s+4.8+rng()*2.4,P=station(at),x=side*(11.5+4.2*rng())
   if(rng()<.42){
    saguaro(at,x,2.6+rng()*4.9)
   }else{
    const w=1+rng()*min(3.7,abs(x)-10.4)
    rock(frame(P(x,-.57),road(at).angle),w,w*(.65+rng()),w*.87)
   }
   if(rng()<.68)rock(frame(station(s+2)(side*10.5,-.43)),1.3,.61+rng(),.86)
  }
  if(s%36===24||crossing(s+12)||s+12===tunnelStart)batch(245)
 }
 batch(245)

 // An eroded arch spans the first straight. Each block has a shaded
 // soffit, a cut face, and a sunlit bevel across the crown.
 function arch(P){
  const n=18
  function section(i){
   const a=PI*i/n,rough=sin(7*a)+.54*cos(12*a)
   const point=(r,z)=>P(r*cos(a),-2+(r+3.4)*sin(a),z)
   const r=16+rough*.64,w=26+rough+7*abs(cos(a))**5
   return [point(r,-3.6),point(r+1.6,-6.2),point(w-2,-6.4),point(w,-4),
    point(w,5),point(w-2,7),point(r+1.8,6.8),point(r,4.2)]
  }
  const colors=[0x973f29,0xe36930,0xffab50,0xffbe5d,0xf07a38,0xb64e2a,0x86352b,0x672c2c]
  for(let i=0;i<n;i++){
   const a=section(i),b=section(i+1)
   for(let j=0;j<8;j++){
    const k=(j+1)%8
    quad(a[j],a[k],b[k],b[j],shade(colors[j],.92+.08*sin(i*4.6)))
   }
  }
  for(const side of sides)rock(frame(P(26*side,-12)),15,23,12)
  batch()
 }
 arch(station(96))
 // Keep the cacti beside the grid clear of the rocks and banner poles.
 for(const [s,x,h] of [[-13,-15.6,5.6],[-1,-16.3,7.8],[10,-14.8,4.6],
  [31,-11.9,6.7],[56,-15.4,4.8],[68,-16.8,5.6],[76,12.5,6.3]])saguaro(s,x,h)
 for(const [s,x,w] of [[-18,-11.8,1.8],[-7,-13.6,1.5],[6,-11.5,1.4],[18,-16.5,3.3],
  [29,-14.7,1.4],[41,-12.6,2.5],[62,-12.2,1.7],[74,-14,2.4],[80,16.1,1.9]]){
  rock(frame(station(s)(x,-.47)),w,w*.96,w*.9)
 }
 batch(305)

 // The rock cut continues over the roof. Its glowing ribs and edge
 // markers lead the eye through the last part of the bend.
 function vault(P,j,r=9.2){
  return P(r*sin(j*PI/16),3.2+r*.78*cos(j*PI/16))
 }
 for(let s=tunnelStart;s<tunnelEnd;s+=6){
  const A=station(s),B=station(s+6),rib=(s-tunnelStart)%18===0
  for(let j=-8;j<8;j++){
   const k=abs(j+.5)
   const color=rib&&k===4.5?0xffec88:rib?0x6a3e37:k<4?0x302234:0x462d38
   quad(vault(A,j),vault(A,j+1),vault(B,j+1),vault(B,j),color)
  }
  for(const side of sides){
   const x=side*9.2
   quad(A(x,-.3),A(x,3.2),B(x,3.2),B(x,-.3),0x55323a)
   quad(A(x*.99,2.1),A(x*.99,2.34),B(x*.99,2.34),B(x*.99,2.1),0xffb127)
   if(rib)box(A,side*8.95,0,0,.34,3.6,.5,0xffdf5d,0xffb63d)
   const rim=(P,y,w)=>P(side*w,y)
   quad(rim(A,-1,28),rim(A,16,20),rim(B,16,20),rim(B,-1,28),0xa4442b)
   quad(rim(A,16,20),A(0,19),B(0,19),rim(B,16,20),0xffa351)
  }
  if(rib)batch(410)
 }
 for(const s of [tunnelStart,tunnelEnd]){
  const P=station(s)
  for(let j=-8;j<8;j++){
   const a=r=>vault(P,j,r),b=r=>vault(P,j+1,r)
   quad(a(9.2),b(9.2),b(10),a(10),ink)
   quad(a(10),b(10),b(13),a(13),j%3?0xbf512c:0xe66c32)
   const top=i=>P(13*sin(i*PI/16),19-1.8*abs(sin(i*PI/16)))
   quad(a(13),b(13),top(j+1),top(j),0xdc6331)
  }
  for(const side of sides){
   box(P,side*11.1,-.3,0,3.8,3.5,.2,0x9f3f2b)
   rock(frame(P(side*29,-8)),19,34,19,true)
   rock(frame(P(side*18,-4)),8,16,10)
  }
  batch(610)
 }
 for(let s=tunnelStart+18;s<tunnelEnd-15;s+=30){
  const P=station(s)
  rock(frame(P(0,15)),19,15+rng()*17,16,true)
  for(const side of sides)rock(frame(P(side*34,-8)),22,28+rng()*16,20,true)
  batch(620)
 }
}
return {build,panorama,tunnelStart,tunnelEnd}
})();
