'use strict'
modules.sugar=(()=>{
const {lapLength,clamp,sugar:{split,merge,ramp,lip,shore,sea,fork,verge}}=modules.race
const {PI,sin,cos,abs,min,max}=Math
const tau=2*PI,sides=[-1,1]
const cream=0xfff6dc,berry=0xf81946,cocoa=0x541e32,lemon=0xffda32,pink=0xff79ac
const sweets=[berry,0xffaf10,0xa647ff,0x62d915,0xff4eac,0x21d8e1]

// The asphalt occupies the left half of the shared atlas. The extra
// tiles live on the right, including the icing on the exposed cliff.
function paint({tile,g,rect,grad,rng,atlas}){
 tile('swell',1024,0,1024,200,(w,h)=>{
  rect(grad('#b34f2f','#461425',h),0,0,w,h)
  for(const y of [0,h-14])rect('#ffb457',0,y,w,14)
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
  g.font='1000 132px Race, Arial, sans-serif'
  const name='SUGAR SWELL'
  g.strokeStyle='#34101c';g.lineWidth=24
  g.strokeText(name,w/2,109,796)
  g.lineWidth=9;g.strokeText(name,w/2,101,796)
  g.fillStyle='#e46515';g.fillText(name,w/2,107,796)
  g.fillStyle=grad('#fffbd3','#ffd125',123);g.fillText(name,w/2,99,796)
 })
 for(const [i,col] of ['#f60d40','#ae20f3','#ff9006','#f5208a'].entries()){
  tile('swirl'+i,1024+(i%2)*512,208+(i>>1)*512,512,512,()=>{
   g.translate(256,256)
   rect(col,-256,-256,512,512)
   g.strokeStyle='#fff7ed';g.lineWidth=47;g.lineCap='round';g.beginPath()
   for(let j=0;j<235;j++){
    const a=j*.08,r=2+1.26*j
    g.lineTo(r*cos(a),r*sin(a))
   }
   g.stroke()
   const glaze=g.createRadialGradient(-33,-30,88,0,0,257)
   glaze.addColorStop(0,'#ffffff00');glaze.addColorStop(.74,'#77002323')
   glaze.addColorStop(.95,'#4e0e40a8');glaze.addColorStop(1,'#6d1632')
   rect(glaze,-256,-256,512,512)
   g.beginPath();g.ellipse(-94,-152,85,28,-.51,0,tau);g.fillStyle='#ffffffac';g.fill()
  })
 }
 tile('sea',1024,1240,1024,512,(w,h)=>{
  rect('#ff68ad',0,0,w,h)
  for(let j=0;j<155;j++){
   const x=rng()*w,y=rng()*h,a=rng()*90+12,b=2+rng()*9
   g.fillStyle=['#ff93c9','#f84291','#ffadd4','#ff80b8'][j%4]
   g.beginPath();g.moveTo(x-a,y);g.quadraticCurveTo(x,y-b*2,x+a,y)
   g.quadraticCurveTo(x,y-b*.4,x-a,y);g.fill()
   if(j%3===0)rect('#ffe2ef',x-a*.4,y-b,8+a*.41,2.4)
   if(j%9===0)modules.scenery.poly(g,'#fff7df',x-9,y,x-2,y-2,x,y-10,x+2,y-2,x+9,y,x+2,y+2,x,y+10,x-2,y+2)
  }
 })
 tile('cake',1024,1760,1024,288,(w,h)=>{
  rect('#ffc575',0,0,w,h)
  for(const [y,col] of [[92,'#ff6091'],[127,'#fff4c9'],[207,'#ff6091'],[242,'#fff4c9']])rect(col,0,y,w,35)
  for(let i=0;i<450;i++)rect('#b63c472f',rng()*w,rng()*h,2+rng()*6,4)
  for(let i=0;i<2;i++){
   g.fillStyle=i?'#722731':'#421732'
   g.beginPath();g.moveTo(0,0);g.lineTo(0,37)
   for(let j=0;j<16;j++)g.bezierCurveTo(64*j+18,35+(j%3)*49,64*j+48,35+(j%3)*49,64*j+64,37)
   g.lineTo(w,0);g.fill()
   g.translate(0,-7)
  }
 })
 tile('takeoff',0,1536,1024,512,(w,h)=>{
  g.drawImage(atlas,0,0,w,h,0,0,w,h)
  rect(grad('#fe375f','#ac1957',h),115,0,794,h)
  for(const y of [24,280])for(const [offset,color] of [[18,'#8c2155'],[0,'#ffe31f'],[-6,'#fff9cd']]){
   const t=y+offset
   modules.scenery.poly(g,color,155,t+123,512,t,869,t+123,869,t+222,512,t+99,155,t+222)
  }
 })
}

function build({road,station,frame,quad,tri,box,beam,panel,oval,batch,tiles,shade,rng}){
 // Solids of revolution with a fixed sun. Each row is the height,
 // radius, colour and optional depth of a scalloped icing edge.
 function tiers(P,rows,n=12){
  const vertex=(j,[y,r,,drip=0])=>P(r*cos(j*tau/n),y-drip*(j%2),r*sin(j*tau/n))
  for(let j=0;j<n;j++){
   const light=.84+.16*cos(tau*(j+.5)/n+1.92)
   let a=vertex(j,rows[0]),b=vertex(j+1,rows[0])
   for(let i=1;i<rows.length;i++){
    const c=vertex(j+1,rows[i]),d=vertex(j,rows[i]),color=shade(rows[i][2],light)
    if(!rows[i][1])tri(a,b,c,color)
    else quad(a,b,c,d,color)
    a=d;b=c
   }
  }
 }
 function gum(P,r,col,n=9){
  tiers(P,[[-.18*r,r],[.38*r,.97*r,shade(col,.79)],[.82*r,.77*r,col],[1.02*r,.42*r,col],[1.08*r,0,cream]],n)
 }
 function cherry(P,r){
  tiers(P,[[-.5*r,.4*r],[0,r,0xc61138],[.64*r,.89*r,berry],[.98*r,0,0xff634f]])
  beam(P(0,.8*r),P(.38*r,1.7*r),r*.085,cocoa)
  beam(P(.38*r,1.7*r),P(.97*r,1.96*r),r*.085,cocoa)
 }
 function cupcake(P,r,icing){
  const Q=(x,y,z=0)=>P(r*x,r*y,r*z)
  for(let j=0;j<20;j++){
   const at=(i,h,w)=>Q(cos(tau*i/20)*w,h,sin(tau*i/20)*w)
   quad(at(j,-.2,.64),at(j+1,-.2,.64),at(j+1,1,.93),at(j,1,.93),j%2?0xc76729:0xff9946)
  }
  tiers(Q,[[.84,.93],[1.07,1,cocoa],[1.19,.89,0x9b4025],[1.34,1,icing],[1.49,.93,icing],[1.54,.64,cream],[1.68,.74,icing],[1.87,.6,icing],[1.94,.37,cream],[2.09,.41,icing],[2.24,.22,icing],[2.28,0,cream]],14)
  cherry((x,y,z=0)=>Q(x,y+2.34,z),.23)
  for(let j=0;j<19;j++){
   const a=tau*j/19,r=.97-(j%2)*.26,y=1.44+(j%2)*.33
   beam(Q(r*cos(a),y-.048,r*sin(a)),Q(r*cos(a+.12),y+.048,r*sin(a+.12)),.035,sweets[j%6])
  }
 }
 function lolly(P,r,i){
  // Slice the spiral into chords so its outline stays round in both
  // renderers. A thick rim keeps the sweets solid when seen side-on.
  beam(P(0,-.5),P(0,3*r),r*.106,cream)
  const [u,v,w,h]=tiles['swirl'+i],at=(x,y,z)=>P(x*r,(3+y)*r,z*r)
  for(let j=0;j<24;j++){
   const a=PI*j/24,b=PI*(j+1)/24,x=cos(a),y=sin(a),X=cos(b),Y=sin(b)
   // Texture rows have their own extent near the curved ends.
   const row=(x,y)=>[mixUV(u,w,x),mixUV(v,h,-y)]
   function mixUV(a,b,x){return (a+b+(b-a)*x)*.5}
   for(const side of sides){
    const l=side*y,k=side*Y
    quad(at(l,x,-.16),at(k,X,-.16),at(k,X,.16),at(l,x,.16),side<0?0xa52153:0xff9aad)
   }
   const e=max(.001,(y+Y)/2)
   for(const z of [-.16,.16])quad(at(-y,x,z),at(y,x,z),at(Y,X,z),at(-Y,X,z),[...row(-e,x),...row(e,X)])
  }
 }
 // A striped tube, bent through a half turn at the top.
 function cane(P,r,side){
  const ring=(x,y,a)=>Array.from({length:8},(_,j)=>{
   const k=r*cos(tau*j/8)
   return P(side*(x+k*cos(a)),y-k*sin(a),r*sin(tau*j/8))
  })
  let prev=ring(0,-r,0)
  for(let i=1;i<=23;i++){
   const a=max(0,i-11)*PI/12,row=ring(r*3*(1-cos(a)),r*(min(11,i)+3*sin(a)),a)
   for(let j=0;j<8;j++){
    const k=(j+1)%8
    quad(prev[j],prev[k],row[k],row[j],shade(i%2?berry:cream,[.87,.76,.71,.81,.89,.98,1,.94][j]))
   }
   prev=row
  }
  const end=P(side*6*r,11*r)
  for(let j=0;j<8;j++)tri(end,prev[j],prev[(j+1)%8],shade(berry,.72))
 }
 function cottage(P){
  box(P,0,-2,0,13,11,11,0xcf6833,0x99492c,0xe49547)
  for(const z of [-5.5,5.5])tri(P(-6.5,9,z),P(0,15,z),P(6.5,9,z),0xd47832)
  for(const d of sides){
   const roof=(x,z)=>P(d*x,15.8-x*.94,z)
   quad(roof(0,-6.8),roof(8,-6.8),roof(8,6.8),roof(0,6.8),cocoa)
   for(let i=-3;i<=3;i++){
    beam(roof(0,i*2),roof(8,i*2),.19,0xab452a)
    for(let x=2;x<8;x+=2)gum(frame(roof(x,i*2)),.55,sweets[(i+x+6)%6],7)
   }
   beam(roof(0,-6.8),roof(8,-6.8),.68,cream)
   beam(roof(8,-6.8),roof(8,6.8),.53,cream)
   for(let j=0;j<9;j++)box(P,d*6.37,j,-5.5,.68,1,.6,j%2?cream:berry)
  }
  for(const x of [-4.2,0,4.2]){
   const y=x?3:9.7
   panel(P,3,3.5,y,-5.6,cocoa,x)
   for(const d of sides)for(const e of sides)panel(P,1.13,1.42,y+1.05+e*.79,-5.67,lemon,x+d*.65)
  }
  panel(P,4.3,6.2,0,-5.67,cream)
  panel(P,3.3,5.7,0,-5.73,berry)
  panel(P,.51,.51,2.6,-5.8,lemon,1)
 }
 // The pink sea is continuous below both cliffs. A repeating tile
 // keeps highlights small enough to reveal the speed of a crossing.
 const water=frame([460,sea,-71],road(lip).angle)
 for(let z=-1200;z<1200;z+=48){
  for(let x=-1344;x<1344;x+=96)
   quad(water(x,0,z+48),water(x+96,0,z+48),water(x+96,0,z),water(x,0,z),'sea')
  batch()
 }
 // The bank recedes on the launch and receiving decks, leaving the
 // gap open all the way to the sea. The outer rail flares before the fork.
 const cottages=[[35,1],[178,-1],[548,1],[1370,-1],[1760,1],[2055,-1],[2312,1],[3020,-1],[3380,1]]
 function bank(s,side){
  const d=max(ramp-s,s-shore-102)
  let width=14+2.5*sin(tau*s/144)+cos(tau*s/72)
  // Leave enough grass beneath the corners of each gingerbread house.
  for(const [at,dir] of cottages)if(dir===side)width=max(width,21-.52*max(0,abs(s-at)-11))
  return verge(s)+.5+clamp(d/24,0,1)*width
 }
 for(let s=0;s<lapLength;s+=3){
  if(s>=lip&&s<shore)continue
  const A=station(s),B=station(s+3),m=(s+6)%lapLength
  const [u,v,w,h]=tiles[m<12?'grid':s>=ramp&&s<lip?'takeoff':'road']
  const step=(h-v)/4,lo=h-step*(m%12)/3
  const surface=(l,r,L,R,left=u,right=w)=>quad(B(L,0),B(R,0),A(r,0),A(l,0),[left,lo-step,right,lo])
  const a=verge(s),b=verge(s+3),two=s>=split&&s<merge
  const i=fork(s)?.inner||0,j=fork(s+3)?.inner||0
  if(two){
   surface(-a,-i,-b,-j)
   surface(i,a,j,b)
   quad(A(-i,-.07),B(-j,-.07),B(j,-.07),A(i,-.07),0xacea2a)
  }else if(a!==b){
   // Pin the dash to the centre of a taper. A single textured
   // trapezoid would pull it sideways along its diagonal.
   surface(-a,0,-b,0,u,(u+w)/2)
   surface(0,a,0,b,(u+w)/2,w)
  }else surface(-a,a,-b,b)
  for(const d of sides){
   const rail=(x,y,sign)=>{
    const col=s%6?cream:berry
    quad(A(x,0),B(y,0),B(y,.38),A(x,.38),shade(col,.76))
    quad(A(x,.38),B(y,.38),B(y+sign*.4,.38),A(x+sign*.4,.38),col)
    quad(A(x+sign*.4,.38),B(y+sign*.4,.38),B(y+sign*.4,-.2),A(x+sign*.4,-.2),col)
    if(s%12===0&&s!==split){
     box(A,x+sign*.22,0,0,.46,.86,.58,0xcf5a24,0x9e3629,lemon)
     panel(A,.36,.23,.56,-.305,lemon,x+sign*.22)
    }
   }
   rail(d*a,d*b,d)
   if(two)rail(d*i,d*j,-d)
   const x=d*bank(s,d),y=d*bank(s+3,d)
   quad(A(d*a,-.06),B(d*b,-.06),B(y,-.06),A(x,-.06),0xaee534)
   quad(A(d*(a+.35),-.05),B(d*(b+.35),-.05),B(d*min(b+.96,abs(y)),-.05),A(d*min(a+.96,abs(x)),-.05),0x79c72d)
   const side=(l,r,color)=>quad(A(x,l),B(y,l),B(y,r),A(x,r),color)
   side(-.06,-.52,0x6cb826)
   side(-.52,-1.1,cocoa)
   const [left,top,right,bottom]=tiles.cake,from=left+(right-left)*(s%36)/36
   quad(A(x,-1.1),B(y,-1.1),B(y,-road(s+3).h-.1),A(x,-road(s).h-.1),[from,top,from+(right-left)/12,bottom])
  }
  if(s%36===33)batch()
 }
 for(const s of [lip,shore]){
  const P=station(s),w=bank(s)
  quad(P(-w,0),P(w,0),P(w,-road(s).h),P(-w,-road(s).h),'cake')
  for(let j=0;j<14;j++)panel(P,w/7,.55,-.55,s===shore?-.02:.02,j%2?cream:berry,(j-6.5)*w/7)
 }
 batch()

 // Arched chocolate sign with peppermint medallions and chequered flags.
 const gate=station(0)
 for(const d of sides){
  for(let j=0;j<8;j++)box(gate,d*9.32,j-.1,0,1.75,1,1.92,j%2?cream:berry)
  lolly(frame(gate(d*9.32,3.26,-1.15)),1.43,0)
  beam(gate(d*9.32,7.7),gate(d*10,12),.11,cocoa)
  const flag=(j,k)=>gate(d*(10+j*.82-k*.11),12-.74*k+.24*sin(j*1.9),.39*sin(j*1.4))
  for(let j=0;j<5;j++)for(let k=0;k<3;k++)
   quad(flag(j,k),flag(j+1,k),flag(j+1,k+1),flag(j,k+1),(j+k)%2?lemon:berry)
 }
 const [left,top,right,bottom]=tiles.swell
 const arch=(j,y,z)=>gate(j,7.25-1.75*(j/9)**2+y,z)
 for(let j=-9;j<9;j++){
  const band=(a,b,z,col)=>quad(arch(j,a,z),arch(j+1,a,z),arch(j+1,b,z),arch(j,b,z),col)
  const u=left+(j+9)*(right-left)/18
  band(3.58,-.56,-.91,cocoa)
  band(3.35,-.18,-.94,[u,top,u+(right-left)/18,bottom])
  band(-.21,-.46,-.95,pink)
  band(3.58,-.56,.91,cocoa)
  for(const y of [3.58,-.56])quad(arch(j,y,-.91),arch(j+1,y,-.91),arch(j+1,y,.91),arch(j,y,.91),y>0?0xbb5731:cocoa)
 }
 batch()
 // Double arrows point around the island. A three-tier chocolate
 // fountain and a ring of bonbons occupy its widest part.
 for(const s of [split-54,split-24])for(const d of sides){
  const A=station(s)
  const mark=(x,z)=>A(d*(4+x+.24*z),.025,z)
  quad(mark(-.47,-4),mark(.47,-4),mark(.47,.6),mark(-.47,.6),cream)
  tri(mark(-1.76,.6),mark(1.76,.6),mark(0,4.5),cream)
 }
 const forkSign=station(split+24)
 for(const d of sides){
  beam(forkSign(d*.5,0),forkSign(d*.5,6),.09,cocoa)
  box(forkSign,d*1.6,3.4,0,3.2,2.5,.35,cocoa)
  for(const e of sides){
   const P=(x,y)=>forkSign(d*(1.5+x),4.65+e*y,-.19)
   quad(P(.25,0),P(1.13,0),P(.07,.97),P(-.84,.97),lemon)
  }
 }
 const island=station((split+merge)/2)
 tiers(island,[[0,16],[1.1,16,berry],[1.34,15,cream],[1.34,0,0x7d3327]],32)
 for(const [i,r] of [11,8,5].entries()){
  const y=i*6+1
  tiers(island,[[y,r-.7],[y+1,r,cocoa],[y+5,r-.3,0x883327,2],[y+6,r,0x5c1a29],[y+6.6,r-.65,0xb45729],[y+7,0,0x793023]],32)
  for(let j=0;j<10;j++){
   const a=j*tau/10
   beam(island(r*cos(a),y+5.9,r*sin(a)),island((r+.5)*cos(a),y,(r+.5)*sin(a)),.56,0xa04522)
  }
 }
 cherry(frame(island(0,20)),3.28)
 for(let j=0;j<20;j++)gum(frame(island(14*cos(j*tau/20),1.3,14*sin(j*tau/20))),1.53,sweets[j%6])
 batch()
 for(const s of [split+60,split+96,merge-96,merge-60]){
  lolly(station(s),s%24?2.5:3.35,s%5?1:3)
  batch(400)
 }

 // Clusters of sweets sit on the lime-green shelves along the course.
 for(let s=0;s<lapLength;s+=12){
  if(s>=ramp-24&&s<shore+120)continue
  for(const d of sides){
   const edge=verge(s),P=station(s)
   const at=(x,y=0,z=0)=>frame(P(d*(edge+x),y,z),road(s).angle-d*.34)
   const k=road(s+30).k
   if(k*d<-.003&&s%24===0){
    const Q=at(1.7)
    beam(Q(0,-.32),Q(0,2.66),.12,cocoa)
    box(Q,0,1.36,0,3.16,1.92,.18,cocoa)
    for(const x of [-.64,.64])for(const a of sides){
     const arrow=(u,v)=>Q(x+d*u,2.32+a*v,-.104)
     quad(arrow(-.58,0),arrow(.09,0),arrow(.68,.76),arrow(.02,.76),lemon)
    }
   }
   const radius=.62+rng()*.91,Q=station(s+2),grade=road(s+2).grade
   const patch=(x,y,z=0)=>Q(d*(verge(s+2)+2.86)+x,y+grade*z-.04,z)
   gum(patch,radius,sweets[Math.floor(rng()*6)],7)
   oval(patch,0,radius*1.25,radius,0x7ec327,8)
   const group=(s/12+(d===1?3:0))%10
   if(group===1||group===7)lolly(at(s===12?10:5.8),2.1+rng()*1.65,(s/12+(d>0?1:0))%4)
   if(group===4)cane(at(4.5),.9+rng()*.67,d)
   if(group===5&&s!==24)cupcake(at(7.1,-.26),3.2+rng()*1.96,s%72?pink:cream)
  }
  if(s%48===36)batch(320)
 }
 for(const [s,d] of cottages){
  const P=station(s)
  cottage(frame(P(d*(verge(s)+10),-.8),road(s).angle-d*.71))
  batch(505)
 }
 // Mark both ends of the jump without putting any geometry in the way.
 for(const d of sides){
  for(const s of [ramp-24,lip-6,shore+6,shore+66]){
   const P=station(s),x=d*(verge(s)+1.6)
   beam(P(x,-road(s).h),P(x,0),1.26,cocoa)
   cane(frame(P(x,0),road(s).angle),s===shore+6?1.55:1.14,d)
  }
  for(let j=0;j<5;j++){
   const P=station(lip-4+j*22),x=d*(39+12*sin(j*3.5))
   const Q=frame(P(x,-road(lip-4+j*22).h),road(lip).angle-d*.42)
   tiers(Q,[[-1,12],[4,11,0xffa659],[6,11,cocoa],[6,0,0xff9fba]])
   if(j%2)cupcake(frame(Q(0,6)),7,cream)
   else lolly(frame(Q(0,6),road(lip).angle-d*.5),6,j%4)
  }
  batch(600)
 }
 // Frosted hills, with different profiles on the two shores. Keep
 // their bases clear of all other stretches of pavement.
 for(let s=0;s<lapLength;s+=84)for(const d of sides){
  const [x,,z]=station(s)(d*(95+100*rng()),0),P=frame([x,sea,z])
  const radius=38+32*rng(),h=34+67*rng()
  let clear=true
  for(let k=0;k<lapLength;k+=24){
   const t=road(k)
   if(Math.hypot(x-t.x,z-t.z)<radius+verge(k)+23){clear=false;break}
  }
  if(!clear)continue
  const R=(a,b,c)=>P(a*radius,b*h,c*radius)
  if(s%252===0){
   tiers(R,[[-.1,1],[.21,.97,0xffb149],[.32,.96,cream],[.47,.95,pink],[.63,.95,0xffb149,.21],[.72,1,cocoa],[.74,0,0x94412a]],24)
   cupcake(frame(P(0,h*.74)),radius*.43,s%504?cream:pink)
  }else{
   tiers(R,[[-.1,1.1],[.36,.85,0xaa4e51],[.53,.77,0xf77d9e,.08],[.69,.62,0x8c3844,.09],[.83,.49,0xff8abe,.09],[.97,.27,cream],[1,0,cream]],20)
   cherry(frame(P(0,h*1.03)),radius*.15)
  }
  batch()
 }
}
return {build,paint}
})();
