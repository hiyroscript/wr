'use strict'
modules.gobbler=(()=>{
const {Mesh,seq,spline,sin,cos,abs,max,min,tau,PI}=modules.mesh
const {both}=modules.bloom
// Stations in the side drawing, measured from the upper lip. Keep the single
// tailpipe on the right as seen from behind and the gap in the big grin.
const size=.0059,place=([x,y,s])=>[x*size,y*size,(295-s)*size]
const ink=0,lime=1,apple=2,lemon=3,glass=4,glint=5,mouth=6,ivory=7,red=8,rose=9,wine=10,rubber=11,rim=12,steel=13,white=14
const paints=[
 [6,6,7,4],[190,224,0,7],[142,197,0,7],[221,241,28,7],[24,24,27,7],[47,47,51,7],
 [5,21,3,4],[255,250,238,7],[230,18,27,7],[255,57,73,7],[147,7,21,7],
 [30,29,30,7],[55,54,57,6],[158,159,165,6],[255,249,175,4]
]
const round=(v,k)=>Math.sign(v)*abs(v)**k
function oval(m,[x,y,s],[a,b,c],paint,k=1,n=20){
 m.patch(seq(13,j=>{
  const t=(6-j)*1.569/6,r=round(cos(t),k)
  return seq(n,i=>[x+a*r*round(cos(i*tau/n),k),y+b*round(sin(t),k),s+c*r*round(sin(i*tau/n),k)])
 }),paint,true)
}
function body(m,tail,belly){
 // Horizontal sections bow out over the wheels. Inset the lower side panels
 // inside each tyre and roll a bright arch around the opening.
 const axles=[154,490]
 oval(tail,[0,105,554],[164,70,60],apple,.64,48)
 oval(tail,[0,157,536],[127,50,67],lime,.67,40)
 const arch=s=>min(...axles.map(z=>abs(s-z)))
 const rows=spline([[31,142,33,573],[43,165,11,600],[83,171,7,610],[142,171,5,601],[182,165,18,580],[211,135,100,527],[218,87,158,464],[219,1,289,291]],4)
 m.patch(rows.map(([y,w,f,b])=>seq(128,i=>{
  const a=-i*tau/128,s=(f+b+(b-f)*round(sin(a),.57))/2,d=arch(s)
  const cut=min(1,max(0,(86-Math.hypot(d,max(0,y-74)))/7))
  return [round(cos(a),.57)*(w-39*cut),y,s]
 })),j=>j<10?apple:lime,true)
 oval(belly,[0,40,304],[145,14,270],ink,.45)
 for(const side of both){
  for(const z of axles){
   const arc=(r,x)=>seq(37,i=>{
    const a=PI*i/36
    return [side*x,74+r*sin(a),z+r*cos(a)]
   })
   m.patch([[81,138],[81,171],[84,176],[89,177],[99,170],[106,155]].map(([r,x])=>{
    const strip=arc(r,x)
    return [[side*(x-12),42,z+r-4],...strip,[side*(x-12),42,z-r+4]]
   }),j=>[ink,ink,apple,lime,lime][j])
  }
  m.pipe([[side*161,48,240],[side*165,46,307],[side*161,48,407]],5,lime)
  for(const z of [206,228])oval(m,[side*169,164,z],[5,13,8],ink)
  m.pipe([[side*135,190,252],[side*193,218,248]],7,apple)
  oval(m,[side*190,220,248],[24,21,23],lime)
  oval(tail,[side*133,135,579],[24,28,25],ink)
  oval(tail,[side*134,135,583],[22,26,25],red)
  oval(tail,[side*137,145,604],[7,8,5],rose)
  oval(tail,[side*138,147,608],[4,4,2],ivory)
  // The hatch seam wraps around the curved rear panel.
  const hatch=spline([[0,125],[62,126],[89,132],[103,150],[111,167],[117,186]],6)
  tail.pipe(hatch.map(([x,y])=>{
   const rear=(w,h,cy,z,r,k)=>z+r*max(0,1-(x/w)**(2/k)-(abs(y-cy)/h)**(2/k))**(k/2)
   return [side*x,y,max(rear(164,70,105,554,60,.64),rear(127,50,157,536,67,.67))+1]
  }),1.7,apple)
 }
 // Continuous roof and glass with narrow pillars at all four corners.
 const cab=spline([[187,148,136,569],[213,146,151,542],[256,137,188,501],[289,120,225,463],[314,85,270,420],[322,38,312,384],[323,1,345,347]],5)
 const pane=([y,w,f,b],i)=>{
  const a=-tau*i/96
  return [w*round(cos(a),.59),y+9*sin((y-242)*.04)*abs(sin(a))**5,(b+f+(b-f)*round(sin(a),.59))/2]
 }
 const roof=cab.map(p=>seq(96,i=>pane(p,i)))
 m.cap(roof.at(-1),lime)
 m.patch(roof,(j,i)=>{
  const d=abs(i%48-23.5)+.5
  if(d===13||d===14||j<5||j>14||(d===12||d===15)&&(j===14||j===5))return lime
  if(j===5||j===14||d===12||d===15||i===46||i===1)return ink
  return d===11||d===16?glint:glass
 },true)
 for(const side of both){
  m.pipe(spline([[side*161,196,252],[side*172,154,249],[side*172,70,250],[side*171,62,263],[side*172,59,325],[side*171,62,380],[side*172,74,394],[side*173,147,395],[side*161,196,399]],4),1.3,ink)
 }
 tail.patch([[555,18],[610,19],[618,17],[619,14],[580,13]].map(([s,r])=>seq(24,i=>[126+r*cos(tau*i/24),36+r*sin(tau*i/24),s])),j=>j<3?steel:ink,true)
 oval(tail,[126,36,600],[14,14,2],ink)
}
function face(m,hood){
 // Sweep the smile around the front corners, with an upturned upper lip.
 const depth=x=>-11+29*(abs(x)/141)**3
 const smile=spline([[0,137],[77,141],[136,151],[141,134],[132,94],[98,59],[54,46],[0,43]],5)
 for(const side of both){
  m.patch([[.01,-1],[.96,-1],[1,0],[1.035,1],[1.1,12],[1.14,32]].map(([k,z])=>smile.map(([x,y])=>[side*k*x,100+k*(y-100),depth(k*x)+z])),j=>[mouth,ink,lime,lemon,lime][j])
  for(let i=0;i<4;i++){
   if(side===-1&&i===2)continue
   const x=side*(side===-1&&i===3?92:[17,50,82,111][i]),y=129+10*(i/3)**2,w=[17,17,16,15][i]
   oval(m,[x,y,depth(x)-1],[w,15-i,10],ink,.36)
   oval(m,[x,y,depth(x)-3],[w-1,13-i,10],ivory,.38)
  }
  oval(m,[side*63,184,41],[43,40,46],lime)
  oval(m,[side*63,177,-2],[25,21,14],apple)
  oval(m,[side*63,176,-4],[22,18,13],ink,.89)
 }
 oval(hood,[0,202,34],[55,54,60],lime,1,32)
 hood.pipe(spline([[-36,230,4],[-28,241,6],[-16,247,7]],4),2,white)
 oval(m,[0,96,-11],[74,28,18],wine)
 // Cross sections follow the curl. A groove runs down the top of the tongue.
 const tongue=spline([[91,-13,64,15],[97,-41,63,20],[79,-73,58,19],[51,-101,51,16],[39,-125,44,15],[44,-141,33,14],[52,-150,44,12],[58,-155,42,8],[61,-158,40,3],[61,-159,38,.2]],5)
 const skin=tongue.map(([y,s,w,h],j)=>{
  const [a,b]=tongue[max(0,j-1)],[c,d]=tongue[min(j+1,tongue.length-1)],len=Math.hypot(c-a,d-b)
  return seq(40,i=>{
   const t=i*tau/40,x=cos(t),l=h*(sin(t)-max(0,1-abs(x)*6)*max(0,sin(t))*.27*(1-j/(tongue.length-1)))
   return [w*x,y+l*(b-d)/len,max(-156,s+l*(c-a)/len)]
  })
 })
 m.cap(skin.at(-1),rose)
 m.patch(skin,(j,i)=>j>=26?j>30?rose:red:i>=20?i<23||i>36?red:wine:i>=9&&i<=10&&j<20?red:rose,true)
}
function wheel(side,s,detail){
 const m=new Mesh(place),n=detail?36:18
 const at=(x,r,t)=>[side*x,74+r*sin(t),s+r*cos(t)]
 m.patch([[115,1],[115,65],[123,73],[167,74],[175,69],[178,61],[178,54],[179,51],[178,48],[168,44],[168,1]].map(([x,r])=>seq(n,i=>at(x,r,i*tau/n))),j=>[ink,ink,ink,rubber,rubber,ink,steel,rim,rim,ink][j],true)
 for(let i=0;i<5;i++){
  const t=i*tau/5+PI/2
  m.patch([[10,.56],[23,.23],[39,.18],[47,.22]].map(([r,w])=>[at(167,r,t-w),at(177,r,t-w),at(180,r,t),at(177,r,t+w),at(167,r,t+w)]),(_,k)=>[ink,rim,detail?steel:rim,ink][k])
 }
 oval(m,at(179,0,0),[5,13,13],rim,1,12)
 return m.finish()
}
function createGobbler(){
 const [shell,hood,nose,tail,belly]=seq(5,()=>new Mesh(place)),wheels=[]
 body(shell,tail,belly);face(nose,hood)
 for(const s of [154,490])for(const side of both){
  const [x,y,z]=place([side*148,74,s])
  wheels.push({x,y,z,front:s===154,mesh:wheel(side,s,true),low:wheel(side,s,false)})
 }
 return {name:'Gobbler',ultimate:'gulp',shell:shell.finish(),hood:hood.finish(),nose:nose.finish(),tail:tail.finish(),belly:belly.finish(),wheels,paints,ink:[.014,.003],height:323*size,half:[1.05,1.85],pipes:[place([126,36,619])],pipeSides:[1],streaks:['#c4e400','#ff3949']}
}
return {createGobbler}
})();
