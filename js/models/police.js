'use strict'
modules.police=(()=>{
const {seq,unit,lerp,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {clamp,both,left,right,once}=modules.bloom
const {rail,path}=modules.cloud
const {Raider,inset}=modules.raider

// The police wagon: a boxy black estate with white flanks, flared arches and a
// bar of red and blue lights on the roof. It is traced from side, front, rear and
// plan drawings: X from the centreline, Y above the road, S from nose to tail, all
// in pixels of the side drawing. Every tone is the drawings' own and flat.
// No racer gets to drive it, see FLEET in the renderer.
const ink=0,pitch=1,glass=2,salmon=3,coal=4,low=5,base=6,face=7,lid=8,bonnet=9,edge=10,grey=11,line=12,pale=13,streak=14,white=15,paper=16,mist=17,fog=18,cloud=19,
 slate=20,shadow=21,rubber=22,rust=23,tread=24,rim=25,alloy=26,steel=27,iron=28,amber=29,amberHi=30,amberLow=31,red=32,redHi=33,redLow=34,blue=35,blueHi=36,blueLow=37,lamp=38,lampLow=39
const paints=[
 [5,5,6],[2,2,3],[21,21,22],[172,86,72],[13,13,14],[19,19,20],[24,24,25],[29,29,30],[34,34,35],[42,42,43],[60,60,62],[88,88,90],[122,122,124],[164,164,167],[92,94,98],[253,253,253],[240,240,240],[225,225,225],[215,215,217],[190,191,195],
 [152,157,168],[163,168,177],[48,43,39],[88,64,50],[25,23,22],[172,177,185],[194,192,190],[130,130,132],[74,74,77],[214,98,8],[246,146,44],[172,70,4],[208,12,14],[244,70,60],[146,4,6],[16,86,212],[74,144,242],[8,56,160],[208,12,14],[146,4,6]
].map(c=>[...c,8])
// The same paints with the red lights on, with the blue one on and with all of them on.
// A light that is off shows a deep shade of its own colour.
const bright=[[255,46,38],[255,176,160],[255,10,22],[58,136,255],[196,226,255],[16,84,255]],dark=[[86,3,7],[112,14,18],[58,1,4],[6,28,84],[14,46,116],[3,16,54]]
const lights=Object.fromEntries([['red',[1,0]],['blue',[0,1]],['both',[1,1]]].map(([name,on])=>[name,paints.map((c,i)=>i>=red&&i<=blueLow?[...(on[+(i>=blue)]?bright:dark)[i-red],8]:c)]))
const size=.006,middle=397,axles=[158,638],hub=54
const place=([x,y,s])=>[x*size,y*size,(middle-s)*size]
// From the drawings to the car. The front and rear ones look down a little.
const nearer=rail([850.5,273],[874,251],[886,238.5],[960,168.5],[990,142.6],[1002,129],[1047,92],[1056,85.5],[1080,62],[1115,36],[1129,21.5],[1146,0]),farther=rail([850.5,273],[877,250.5],[888,241.5],[893,236],[965,172.5],[974,165.5],[1002,141],[1048,96],[1061,87],[1088,63],[1108,43],[1146,0])
const L=l=>l.map(([x,y,c])=>[x-75,778.5-y,c]),O=l=>l.map(([x,y,c])=>[1750-x,778.5-y,c]),A=l=>l.map(([x,y,c])=>[(x-281)/1.183,nearer(y),c]),R=l=>l.map(([x,y,c])=>[(x-752)/1.075,farther(y),c]),T=l=>l.map(([x,y,c])=>[(1014-y)*1.14,(x-1023)*1.0935,c])

// A wall round one end or the whole of the car, from its foot in plan: X and S.
// It stands back from there by OFF, which knows the way that the wall faces.
function wall(foot,off){
 const reach=[0];for(let i=1;i<foot.length;i++)reach.push(reach[i-1]+Math.hypot(foot[i][0]-foot[i-1][0],foot[i][1]-foot[i-1][1]))
 const curve=rail(...foot.map((p,i)=>[reach[i],...p])),whole=reach.at(-1),N=600
 const table=seq(N+1,i=>curve(whole*i/N)).map((p,i,all)=>{const a=all[max(0,i-1)],b=all[min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [...p,p[0]<.01?0:(b[1]-a[1])/l,p[0]<.01?i?1:-1:(a[0]-b[0])/l]})
 const at=u=>{const x=clamp(u/whole*N,0,N-1e-6),i=Math.floor(x),f=x-i,p=table[i],q=table[i+1];return [p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f,p[2]+(q[2]-p[2])*f,p[3]+(q[3]-p[3])*f]}
 const spot=(u,y)=>{const [x,s,a,b]=at(u),o=off(y,a,b,s);return [max(0,x-a*o),y,s-b*o]}
 // Where F, which grows along the wall, reaches V: a straight guess, then a halving.
 const seek=(f,v,a=0,b=whole)=>{
  let p=f(a)-v,q=f(b)-v
  if(p>=0)return a
  if(q<=0)return b
  for(let i=0;i<24&&b-a>2e-4;i++){const m=i%3>1?(a+b)/2:a+(b-a)*clamp(p/(p-q),.001,.999),y=f(m)-v;if(abs(y)<1e-4)return m;if(y<0){a=m;p=y}else{b=m;q=y}}
  return (a+b)/2
 }
 const facing=(x,[,y,s])=>[x,y,s]
 const abreast=s=>seek(u=>at(u)[1],s),half=seek(u=>at(u)[1],middle)
 // The wall from the side, and from the front or back.
 const level=(s,y)=>seek(u=>spot(u,y)[2],s)
 const fore=(x,y)=>seek(u=>spot(u,y)[0],abs(x),0,half),aft=(x,y)=>seek(u=>-spot(u,y)[0],-abs(x),half,whole)
 return {whole,at,spot,abreast,level,fore,aft,beside:(s,y)=>spot(level(s,y),y),ahead:(x,y)=>facing(x,spot(fore(x,y),y)),behind:(x,y)=>facing(x,spot(aft(x,y),y))}
}

// The body: how high it stands along its length, and how far the flanks, the nose
// and the tail lean in.
const rise=rail([17,141.4],[27,141],[36,139.8],[46,138.8],[60,141],[85,144.4],[125,150],[175,156],[225,160],[260,162.4],[440,164],[600,166],[785,166.5])
const lean=rail([20,8],[41,3],[51,1.8],[70,.8],[84,0],[88,-.4],[100,0],[112,.6],[125,1.8],[138,4],[150,7],[158,9.5],[163,11.5],[168,13]),slope=rail([70,-1],[90,0],[98,1],[113,3.2],[128,6],[138,8.4],[143,10.4]),stoop=rail([80,0],[98,0],[141,2],[158,4.6],[167,7])
const turnover=d=>5.5*max(0,1-d/9)**2.2
const hull=wall([[0,17],[30,17.3],[60,18.6],[90,20.9],[115,24],[133,27.8],[145,32.6],[151.5,38],[154.8,45.5],[156.5,58],[157.5,85],[159,120],[160,170],[160.5,300],[160.5,500],[160,640],[159,700],[157.5,740],[155,762],[151,773],[144,779],[130,782],[100,783.5],[60,784.6],[0,785]],
 (y,a,b,s)=>a*a*lean(y)+b*b*(b<0?slope(y):stoop(y))+turnover(rise(s)-y)*(b>0?1-.8*b*b:1))
// The arches, as pairs of S and Y on the rim of the flare and on its edge.
const flares=[
 [[85,90.5,101,90.5],[91,103,106,100],[98,115,112,107.5],[107,125.5,119,113],[119,131.5,129,116.5],[135,134.5,142,118],[155,135,160,118.5],[175,134.5,176,118],[191,132.5,188,116.5],[204,128,199,112],[214,120.5,208,104.5],[224,107,216,93],[233,89.5,223,77.5],[239.5,71,227.5,60],[243,55,230,48],[245,41.5,230.5,41.5]],
 [[549,41.5,568,41.5],[552.5,56,572.5,56],[558,72,579,75],[565.5,90,586,94],[575,106,594,106.5],[587,119.5,604,114.5],[600,128,615,117.5],[617,132.7,626,118.2],[640,134,640,118.5],[663,133.7,655,118.3],[680,130.5,669,117],[692,122.5,681,112.5],[702,107.5,691,103],[710,88,700,87],[715,64,707,62],[717,37,709.5,34]]
].map(l=>modules.mesh.spline(l,3))

// The cabin: X of its sides at the belt and the eaves, and the height of the eaves
// and of the middle of the roof.
const waist=rail([225,139],[300,142.6],[700,142.6],[750,141],[778,138.5]),eave=rail([235,107],[343,106],[400,108],[500,109.4],[620,109],[690,107],[778,104])
const gutter=rail([235,234.6],[343,234.6],[355,237],[380,238.6],[560,239],[660,238],[690,236.4],[778,236]),ridge=rail([338,236.6],[342,238.4],[348,240.8],[356,242.8],[366,244.4],[395,246.6],[425,248],[525,248],[605,245.8],[665,243],[682,241.4],[688,239.8],[691,238])
const pane=(s,y)=>{const a=rise(s),v=clamp((y-a)/(gutter(s)-a),-.2,1);return [lerp(waist(s),eave(s),v)+2.5*sin(PI*clamp(v,0,1)),y,s]}
const roof=(q,s)=>[q*eave(s),gutter(s)+(ridge(s)-gutter(s))*(1-abs(q)**6),s]
const front=q=>337+6*abs(q)**3,back=q=>690-1.4*q*q
const pillar=v=>[lerp(235,343,v),lerp(rise(235),gutter(343),v)],quarter=v=>[lerp(775,688.6,v),lerp(rise(775),gutter(688.6),v)]
function screen(q,v){const [s,y]=pillar(v),[,h,t]=roof(q,front(q)),k=abs(q);return [q*pane(s,y)[0],lerp(168.5-(168.5-rise(235))*k**4,h,v)+(1-k*k)*1.2*sin(PI*clamp(v,0,1)),lerp(221+14*k**2.6,t,v)-(1-k*k)*1.2*sin(PI*clamp(v,0,1))]}
function hatch(q,v){const [s,y]=quarter(v),[,h,t]=roof(q,back(q));return [q*pane(s,y)[0],lerp(166.5,h,v),lerp(776.4-1.4*q*q,t,v)]}
const through=(x,y)=>{const v=clamp((y-168.5)/70,-.1,1);return screen(x/pane(...pillar(v))[0],v)},astern=(x,y)=>{const v=clamp((y-166.5)/73,-.1,1);return hatch(x/pane(...quarter(v))[0],v)}
// Over the bonnet.
const crown=rail([27,140.6],[33,141.8],[38,143.4],[48,146.4],[66,150.2],[86,153.4],[106,155.9],[146,159.2],[186,162],[226,164.8],[260,166.4])
const brink=rail(...seq(24,i=>{const s=40+i*10,[x,y]=hull.beside(s,rise(s));return [s,x,y]}))
const over=(x,s)=>{const [w,y]=brink(s),k=abs(x),c=crown(s-8*(k/140)**2);return [x,c-(c-y)*min(1,k/w)**6,s]}

class Wagon extends Raider{
 constructor(at=place){super(at)}
 // Halves meet in the middle, so nothing there may lean to one side.
 // A point may ask for a THIN outline, which is as wide as its normal is long.
 add(p,n,m,s){const k=p.thin||1,q=abs(p[0])<1e-4&&abs(n[1])+abs(n[2])>.01?unit([0,n[1],n[2]]):n;return super.add(p,k<1?q.map(x=>x*k):q,m,s)}
}
// An outline with straight sides. A third number rounds its corner by that much.
const bend=(l,open=false)=>l.flatMap((p,i)=>{
 const n=l.length,a=l[(i+n-1)%n],b=l[(i+1)%n],to=(q,d)=>{const k=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return blend(p.slice(0,2),q,min(d,.5*k)/k)},r=open&&(!i||i===n-1)?0:p[2]||0
 const turn=r?seq(6,k=>{const t=k/5,u=to(a,r),v=to(b,r);return blend(blend(u,p,t),blend(p,v,t),t)}):[p.slice(0,2)]
 if(open&&i===n-1)return turn
 // Long sides follow the panel in short steps.
 const from=turn.at(-1),end=b[2]&&!(open&&i===n-2)?blend(b.slice(0,2),p,min(b[2],.5*Math.hypot(b[0]-p[0],b[1]-p[1]))/(Math.hypot(b[0]-p[0],b[1]-p[1])||1)):b,k=Math.ceil(Math.hypot(end[0]-from[0],end[1]-from[1])/9)
 return [...turn,...seq(max(0,k-1),j=>blend(from,end.slice(0,2),(j+1)/k))]
})
// Brushes for one panel, in the units of a drawing: an area and a line with straight
// sides, then the same two with smooth curves.
const brushes=(m,on,from,cell=14,step=8,sides=on.sides)=>[
 (l,mat,k=.6)=>m.art(on,bend(from(l)),mat,k,{cell,step,sides}),(l,w,mat=ink,k=1.2,o)=>m.line(on,bend(from(l),true),w,mat,{n:1,lift:k,sides,...o}),
 (l,mat,k=.6)=>m.art(on,path(from(l),3),mat,k,{cell,step,sides}),(l,w,mat=ink,k=1.2,o)=>m.line(on,from(l),w,mat,{n:3,lift:k,sides,...o})
]

// Where the black of the bonnet ends on the fenders.
const border=rail([30,128.4],[38,129.6],[85,135],[125,138.9],[175,142.9],[225,145.9],[262,147.2])
function body(m){
 // The flank ends a little short of the wheel arches, behind the flares.
 const edge=([a,b,c,d])=>[lerp(a,c,.86),lerp(b,d,.86)]
 const cols=[],put=(s,y)=>cols.push([hull.level(s,y),y]),first=hull.level(48,100),last=hull.level(763,100)
 for(let i=0;i<=16;i++)cols.push([first*i/16,80])
 for(const s of [55,66,78])put(s,80);put(88,88);put(94,90);for(const f of flares[0])put(...edge(f));for(const s of [236,244,251,257])put(s,40);for(let i=0;i<=15;i++)put(lerp(268,557,i/15),40);for(const f of flares[1])put(...edge(f));for(const s of [720,729,739,750])put(s,80)
 for(let i=0;i<=16;i++)cols.push([lerp(last,hull.whole,i/16),80])
 const tops=cols.map(([u])=>rise(hull.at(u)[1])),rows=[cols.map(([u,y])=>{const [x,,s]=hull.spot(u,y),[,,a,b]=hull.at(u);return [max(0,x-12*a),y,s-12*b]})]
 for(let j=0;j<=16;j++)rows.push(cols.map(([u,y],i)=>hull.spot(u,lerp(y,tops[i],1-(1-j/16)**1.25))))
 m.loft(rows,(j,i)=>{const [,y,s]=rows[j][i];return j<1?pitch:cols[i][0]<first-.1||cols[i][0]>last-.1||s<256&&y>border(s)||s>704&&rows[min(j+1,rows.length-1)][i][1]<121?face:paper},{out:([x,,s])=>[x,0,(s-middle)*.4]})
}

// Flares: a bevel that rises from the flank, then a flat rim round the wheel. Beside
// the doors it only swells, so that the flank runs into it. Inside, it closes into the dark.
const swell=rail([0,-.6],[.1,3.4],[.24,7],[.38,8.6],[.52,9],[1,8.8],[1.02,-56]),ramp=rail([0,-.4],[.2,1.2],[.5,3.8],[.8,6.4],[1,7.4],[1.02,-56]),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function arches(m){
 const steps=[0,.1,.24,.38,.52,.78,1,1.02]
 flares.forEach((f,q)=>{
  const n=f.length-1,rim=(i,v)=>{const x=clamp(i,0,n-1e-6),k=Math.floor(x),[a,b,c,d]=blend(f[k],f[k+1],x-k),t=x/n,s=lerp(a,c,v),y=lerp(b,d,v);return [hull.beside(s,y)[0]+lerp(swell(v),ramp(v),q?1-ease(.2,.42,t):ease(.6,.8,t)),y,s]}
  // The outline starts out thin at the foot of the slope, and stays so beside the doors.
  // At full width it would stand out as a wedge behind the arch.
  const lean=(p,i,v)=>Object.assign(p,{thin:v>1?1:min(lerp(.4,1,clamp(v/.6,0,1)),v>.9?1:lerp(.4,1,q?ease(.2,.42,i/n):1-ease(.6,.8,i/n)))})
  m.loft(steps.map(v=>f.map((_,i)=>lean(rim(i,v),i,v))),(j,i)=>{
   const t=(i+.5)/n
   const tone=j>5?pitch:q&&t>.735?j<3?lid:face:j>2?j<4&&t<.76?white:paper:q?t<.24?paper:white:t<.2?mist:t<.76?white:paper
   return tone+(j<3&&(q?t<.24:t>.76)?.5:0)
  },{out:()=>[1,0,0]})
  const on=m.panel((i,v)=>rim(i,v/16),[n/2,8],[1,0,0]),cut=(y,v)=>{let k=0;while(k<n&&lerp(f[k][1],f[k][3],v)<y)k++;const a=lerp(f[k-1][1],f[k-1][3],v),b=lerp(f[k][1],f[k][3],v);return k-1+(y-a)/(b-a)}
  // The stripe runs on over the rear flare, and light over the front one.
  if(q){m.art(on,[...seq(9,i=>[cut(100.8,i/8*.98),15.7*i/8]),...seq(9,i=>[cut(116.6,(1-i/8)*.98),15.7*(1-i/8)])],face,.7,{cell:1,step:2});m.line(on,[[n*.745,1],[n*.735,8],[n*.728,15.6]],1.4,ink,{n:3,lift:1});m.line(on,seq(14,i=>[n*(.745+.25*i/13),6.4]),1.2,grey,{n:1,lift:.8})}
  else m.line(on,seq(16,i=>[n*(.72+.28*i/15),.8]),1.5,cloud,{n:1,lift:1.1})
 })
}

// Paint on the flanks. The word reads from left to right on both of them.
const letters=[
 [[361.5,653],[403,653,7],[398.4,681.3,10],[369,681.3,4],[363.5,690.5],[350,690.5]],
 [[411.6,652,9],[455,651.5,8],[446,690.4,11],[400,690.6,8]],
 [[462.5,652],[477.5,651.6],[468.5,680],[493,679.5],[490,689],[451.5,689.5]],
 [[509,651.3],[521,651],[509.5,688.6],[495,689]],
 [[529.6,650.5,10],[570.4,650.3,5],[566.4,664.6],[552,665],[553.8,660,2],[541.6,660,5],[534.2,679.6,5],[547.4,679.4,3],[549,673],[564.5,672.8],[560,688,9],[516.4,688.5,8]],
 [[576.5,650.5],[614.5,650],[611.5,659.5],[588,660],[586.5,664],[607.5,663.8],[605,672.3],[584,672.8],[582,678.8],[605.5,678.5],[603,687.5],[565,688]]
],holes=[[[374,662],[388.4,662,4],[385.2,672.3,5],[370.5,672.3]],[[422,661,6],[439,660.5,4],[434,681.3,7],[416,681.8,5]]]
// The part of an outline above a line.
const above=(ring,h)=>ring.flatMap((p,i)=>{const q=ring[(i+1)%ring.length],a=h-p[1],b=h-q[1];return [...(a>=0?[p]:[]),...(a*b<0?[blend(p,q,a/(a-b))]:[])]})
function flanks(m){
 const on=m.panel(hull.beside,[400,100],[1,0,0]),[fill,draw,wash,sweep]=brushes(m,on,L,40,7)
 // Light on the shoulder and on the crease under the letters, shade between them and
 // a cold reflection of the road at the foot of the doors.
 fill([[111,657],[196,653],[184,664],[174,688.6],[111,688.6]],mist,.4);fill([[270,648.6],[500,643],[676,639.6],[836,637.6],[837,655],[700,655],[676,663],[660,684],[656,690],[302,692],[286,668]],mist,.4)
 fill([[302,693],[655,690],[644,734],[643,741],[307,741]],fog,.5);fill([[302,690.4],[656,687.6],[653.6,694.4],[304,697.4]],white,.7);fill([[307,727.4],[512,724.6],[646.6,722.4],[642.6,741],[307,741]],slate,.8)
 m.art(on,[...seq(12,i=>{const s=lerp(30,256,i/11);return [s,border(s)]}),...L([[334,624],[338.4,617.6]]),...seq(12,i=>{const s=lerp(262,30,i/11);return [s,rise(s)-.8]})],face,.8,{cell:12,step:5})
 sweep([[112,649],[160,643.4],[200,639.6],[250,635.6],[300,632.6],[330,631.6]],1.4)
 // The black quarter behind the rear wheel.
 fill([[760,655.6],[838.6,653.6],[838.6,690],[781,690],[772,670]],face,.8);draw([[765,655.6],[800,654.6],[838,653.8]],1.6)
 // Shadow of the mirror on the door.
 wash([[357,622],[377,620,1],[385,633],[389.4,647],[390,655,1],[380,655,1],[373,646],[364,634]],shadow,.7)
 // Shut lines.
 sweep([[340,615],[333.4,626],[330,640],[328.8,660],[328.6,690],[330,712],[333.4,739]],2);sweep([[516.6,612],[514,630],[511.6,660],[510.6,690],[510.6,712],[512.4,738]],2);sweep([[670.4,611],[675,621],[675.8,635],[676,650,1],[679.6,665]],2);sweep([[676,650],[664,656.6],[652,668],[641,687],[632,711],[624.4,738]],2)
 sweep([[837,612],[838.6,630],[839.4,655],[839.4,684]],1.8)
 // The moulding on the fender.
 fill([[131,657],[174.4,655],[170.6,660],[131.4,660.6]],ink,.9)
 for(const [x,y] of [[469.6,630],[630.4,626.6]]){
  const p=l=>bend(L(l.map(([a,b,r])=>[x+a,y+b,r])))
  m.slab(on,p([[4.4,7],[27.4,6.8],[25.8,13.4,2],[6,13.6,2]]),base,{h:1.2,rim:1.1,cell:30});m.slab(on,p([[.4,.2,2],[31,0,2],[30.6,9.2,2],[.6,9.4,2]]),lid,{h:2.2,rim:1.2,cell:30});m.line(on,p([[1.6,1.6],[29.6,1.4]]).slice(0,4),1.1,line,{n:1,lift:2.5})
 }
 for(const [side,put,stripes] of [
  [left,L,[[[288,654.6],[356.5,654],[353,664],[294,665]],[[296,668.8],[351,668],[347,682.5],[304,682.8]],[[613.5,662],[682,661.5],[664,678],[609.5,678.6]]]],
  [right,l=>O(l.map(([x,y,c])=>[x+859.5,y-2+(x-350)*.0208,c])),[[[620.5,653.8],[686,654.6],[676,665],[616.5,664]],[[615,668.6],[674,669.6],[664,683.8],[611,683]],[[353.6,664],[284,663],[302,679.6],[348.6,680]]]]
 ]){
  const o={sides:side,cell:36,step:7},lay=(ring,mat,k)=>m.art(on,put(ring),mat,k,o)
  for(const ring of stripes){lay(ring,ink,.9);lay(inset(ring,1),face,1.1)}
  for(const ring of letters.map(l=>bend(l))){lay(ring,ink,1);lay(inset(ring,1.1),low,1.25);lay(above(inset(ring,1.1),668),lid,1.45)}
  for(const ring of holes.map(l=>bend(l))){lay(inset(ring,-1.1),ink,1.7);lay(ring,mist,1.9)}
  for(const l of [[[363,655.2],[396,655]],[[417,654.2],[448,653.7]],[[464,654],[475,653.8]],[[510.6,653.2],[518,653]],[[536,652.7],[566,652.4]],[[578,652.6],[611.6,652.2]]])m.line(on,put(l),.9,grey,{n:1,lift:1.8,sides:side})
 }
}

// The bonnet.
function top(m){
 const end=hull.level(48,138),us=[0,.12,.24,.36,.48,.58,.67,.75,.82,.88,.93,.97,1].map(t=>t*end),lip=us.map(u=>hull.spot(u,rise(hull.at(u)[1]))),wide=lip.at(-1)[0],qs=lip.map(p=>p[0]/wide)
const rows=[0,.02,.045,.08,.12,.17,.24,.32,.42,.54,.68,.84,1].map(t=>lip.map((p,i)=>{if(!t)return p;const s=lerp(p[2],254,t);return over(qs[i]*brink(s)[0],s)}))
 // It turns down inside the body, which keeps its outline whole.
 const tuck=r=>[...r,[r.at(-1)[0]-4,r.at(-1)[1]-8,r.at(-1)[2]]];m.loft([tuck(lip.map(([x,y,s])=>[x,y-8,s+5])),...rows.map(tuck)],(j,i)=>!j||i>=lip.length-1?pitch:qs[i]>.93?face:bonnet)
 const on=m.panel(over,[60,150],[0,1,0]),[fill,draw,wash,sweep]=brushes(m,on,T,9,10)
 // A dark reflection in front of the windscreen, then the black cowl at its foot.
 m.art(on,[[76,228],[-62,116],[-70,108],[-128,98],[-134,150],[-136,250],[0,252],[90,250]],lid,.45,{cell:9,step:9,sides:once})
 wash([[1190,1014,1],[1189,980],[1186,945,1],[1190,939,1],[1206,914],[1238,889,1],[1262,889,1],[1262,1014,1]],face,.6);wash([[1204,1014,1],[1205,980],[1209,954],[1217,930],[1228,911],[1240,897,1],[1262,897,1],[1262,1014,1]],pitch,.8)
 // Light along the front edge, round the corner and up the fender.
 m.line(on,[...lip.slice(0,-1).map(([x,,s])=>[x*.972,s+2.4]),...[56,70,90,120,155,190,225,246].map(s=>[brink(s)[0]*.958,s])],1.9,line,{n:2,lift:1.1})
 sweep([[1060,905.4],[1100,903],[1185,900.6],[1226,899]],1.5)
 // The edges of the bulge.
 sweep([[1057,946.4],[1100,945],[1150,942.8],[1228,936]],1.8);sweep([[1066,950],[1100,948.4],[1150,946],[1226,939.4]],1.8,line,1.3,{taper:t=>min(1,4*t)})
}

function cabin(m){
 const vs=[0,.08,.2,.35,.5,.65,.8,.92,1],qs=[0,.2,.4,.55,.68,.8,.88,.94,.98,1],ps=[0,.015,.035,.06,.09,.14,.2,.28,.36,.44,.52,.6,.68,.76,.83,.89,.94,.97,1],flat=(q,v)=>{const p=screen(q,0),r=screen(q,.1);return p.map((x,i)=>x+(x-r[i])*v)}
 // Every pane turns in behind its neighbour, so that no gap opens between their outlines.
 const hide=(r,d)=>{const [x,y,s]=r.at(-1);return [...r,[x-.6,y-4,s+d]]}
 const under=(f,d)=>qs.map(q=>{const [x,y,s]=f(q,1);return [x*.99,y-3,s+d]})
 m.loft([qs.map(q=>flat(q,1.6)),...vs.map(v=>qs.map(q=>screen(q,v))),under(screen,6)].map(r=>hide(r,5)),face,{out:[0,1,-1]});m.loft([qs.map(q=>hatch(q,0)).map(([x,y,s])=>[x-1,y-8,s-6]),...vs.map(v=>qs.map(q=>hatch(q,v))),under(hatch,-6)].map(r=>hide(r,-5)),base,{out:[0,1,1]})
 const stand=(p,v)=>{const a=lerp(235,775,p),b=lerp(front(1),back(1),p),s=lerp(a,b,v),y=lerp(rise(a),gutter(b),v);return [pane(s,y)[0],y,s]}
 m.loft([ps.map(p=>stand(p,0)).map(([x,y,s])=>[x-2,y-8,s]),...vs.map(v=>ps.map(p=>stand(p,v)))].map(r=>{const [[x,y,s]]=r,[u,v,w]=r.at(-1);return [[x-5,y-3,s+3],...r,[u-5,v-3,w-3]]}),face,{out:[1,.3,0]});// The roof turns down inside the walls all round, which keeps its outline whole.
 const tuck=(r,s=0)=>[...r.map(([x,y,z])=>[x,y-(s?9:0),z+s]),[r.at(-1)[0]-3,r.at(-1)[1]-9,r.at(-1)[2]+s]],over=ps.map(t=>qs.map(q=>roof(q,lerp(front(q),back(q),t))))
 m.loft([tuck(over[0],4),...over.map(r=>tuck(r)),tuck(over.at(-1),-4)],(j,i)=>j&&j<ps.length&&i<qs.length-1?lid:pitch)
 {const on=m.panel((x,s)=>roof(x/eave(s),s),[40,500],[0,1,0]),[,draw,,sweep]=brushes(m,on,l=>l,12,20)
  sweep([[0,347],[40,347.6],[80,350],[95,352.6]],1.5,line);draw([[95,352.6],[96.6,430],[98.6,520],[98,620],[95.4,684]],1.4);draw([[0,684],[95,683]],1.5,line)}
 // Windscreen, with a reflection down one side.
 {const on=m.panel(through,[50,200],[0,1,-1]),[fill,draw]=brushes(m,on,A,16,10)
  fill([[281,885],[392.4,888.6,8],[438,962],[400,960.6],[340,959],[281,958.6]],ink,.4);fill([[281,887.6],[389.6,891.4,6],[432.4,960],[400,958.2],[340,956.4],[281,956]],glass,.7)
  m.art(on,A([[396,890.4],[386,890.4],[407,960],[436,960]].map(([x,y])=>[x-2.6,y])),streak,1,{cell:16,step:10,sides:right})
  draw([[400,886],[445,959]],1.7,line)}
 // Rear window in the hatch.
 {const on=m.panel(astern,[50,200],[0,1,1]),[fill,draw]=brushes(m,on,R,16,10)
  fill([[752,889.4],[860,891,9],[884.6,968,10],[752,968]],line,.5);fill([[752,891],[858.8,892.4,8],[882.6,966.4,9],[752,966.4]],pitch,.7);fill([[752,893.6],[856.4,895,7],[879,964,8],[752,964]],glass,.9)
  draw([[868,889],[896,972]],1.8)}
 // The sides, from the front window to the rear quarter.
 const on=m.panel(pane,[400,200],[1,.4,0]),[fill,draw,,sweep]=brushes(m,on,L,16,9)
 const windows=[[[367,613],[440,547,14],[516,545.4,2],[505.6,611]],[[536,546,2],[639,547,8],[661,608.8,3],[528,610.4,2]],[[665,547.4,3],[752,551.6,10],[809,608.6,13],[690,608.6,9]]]
 windows.forEach((w,i)=>{
  const ring=bend(L(w)),lay=(k,mat,h)=>m.art(on,k?inset(ring,-k):ring,mat,h,{cell:16,step:9})
  if(i>1)lay(3.6,line,.5);lay(i>1?2.4:2.2,pitch,.7);lay(0,glass,.9)
 })
 fill([[624,547],[632.4,547],[637,608.6],[629,609]],pitch,1.1);fill([[626.4,547],[629,547],[634,608.6],[631.4,609]],edge,1.3)
 fill([[347,613.6],[369,593],[362.4,613.4]],coal,.8);draw([[330,613.6],[428,541.6,16],[520,540.4],[640,540.6]],1.5,grey);draw([[336,614],[430,544.4,14],[517,542.6]],1.5)
 // Pillars and their shut lines.
 draw([[526.6,541],[516.6,612]],2);draw([[519.8,545],[509,610]],1.2,grey);draw([[533,545],[525,610]],1.2,grey)
 draw([[641,541],[670.6,611.6]],2);draw([[645.8,543],[668,597]],1.1,grey);draw([[660.4,545],[685,607]],1.2,grey)
 draw([[332,616.4],[440,615.2],[600,612.4],[676,611.4],[838,611.4]],2.4,ink,1)
 // Light along the gutter and down both edges of the tailgate.
 m.wire(ps.slice(1,-1).map(p=>{const [x,y,s]=stand(p,1);return [x-.6,y+.6,s]}),1,line);m.wire(vs.map(v=>{const [s,y]=quarter(v),[x]=pane(s,y);return [x+.4,y+.9,s+1]}),1.1,line)
}

// The nose, from the front: lamps, a blank grille with three slots, and amber corners.
function nose(m,w){
 const on=m.panel((x,y)=>{const [a,b,s]=hull.ahead(x,y);return [a,b,s-.5]},[60,110],[0,.2,-1]),[fill,draw]=brushes(m,on,A,9,9)
 fill([[281,1001],[455,1001],[455,1048],[281,1048]],ink,.5);draw([[377,1001],[372.4,991]],1.6);draw([[429,1001],[428,991]],1.4)
 fill([[281,1003],[377.6,1003],[377.6,1046],[281,1046]],base,.8);draw([[281,1003.6],[377.2,1003.6],[376.6,1046]],1.1,grey)
 for(const y of [1010.6,1022.6,1034.4]){fill([[281,y],[328.4,y,2],[327.4,y+7.4,3],[281,y+7.4]],pitch,1);draw([[281,y+8],[326.6,y+8,3],[329,y+2]],1.2,grey,1.3)}
 fill([[380.6,1003.4],[454,1003.4],[454,1046],[380.6,1046]],coal,.8);draw([[382,1005.4],[382,1044.4,2],[452,1044.4,2],[452,1005.4]],1,edge,1.1)
 for(const x of [434.6,400]){
  const disc=(k,n=26)=>seq(n,i=>[x+13.6*k*cos(tau*i/n),1025+15.6*k*sin(tau*i/n)]),lay=(ring,mat,h)=>m.art(on,A(ring),mat,h,{cell:9,step:9}),facet=(l,mat)=>lay(l.map(([a,b])=>[x+a,1025+b]),mat,2.2)
  lay(disc(1.13),pitch,1);m.line(on,A(seq(12,i=>[x-.4+16.6*cos(1.5+i*.17),1025+18.6*sin(1.5+i*.17)])),1,edge,{n:1,lift:1.1});lay(disc(1),mist,1.3);lay(disc(.92),rim,1.7)
  facet([[-9.4,-6],[-5,-10.4],[-3.2,-5],[-6,0],[-6,4],[-9.6,5],[-10.8,0]],mist);facet([[2.4,-11.6],[6.2,-9.6],[9,-4.4],[5.6,-4.4]],fog);facet([[6.6,-2.4],[10.4,-1.6],[9.8,4.6],[6.4,3.4]],cloud)
  facet([[-9.6,6.6],[-5.6,5.4],[-1.8,9],[-2,13],[-6.4,10.8]],paper);facet([[9.2,6.2],[5.2,5.6],[2.2,9],[2.4,12.8],[6.6,10.4]],fog)
  lay(disc(.44),slate,2.6);lay(disc(.36),fog,2.9);lay([[-4.2,1],[4.2,1],[3.2,4.4],[0,5.6],[-3.2,4.4]].map(([a,b])=>[x+a,1025+b]),paper,3.2)
 }
 // The corner lamp folds round to the flank.
 const from=hull.level(35.4,110),to=hull.level(50.5,110),fold=m.panel((u,y)=>hull.spot(u,y),[(from+to)/2,110],[1,0,-1]),lay=(a,b,c,d,mat,k)=>w.art(fold,bend([[lerp(from,to,a),c],[lerp(from,to,b),c],[lerp(from,to,b),d],[lerp(from,to,a),d]]),mat,k,{cell:3,step:12})
 lay(-.12,1.12,86,129.2,ink,1.4);lay(.03,.96,92,127.2,amber,1.8);lay(.03,.2,92,127.2,amberLow,2);lay(.4,.58,93.4,126,amberHi,2);lay(.84,.96,92,127.2,amberLow,2)
 // Light on the corner of the bonnet above it.
 lay(.12,.6,131,138.6,edge,.9);lay(.26,.48,131,138.6,line,1.2)
}

// Both bumpers: rows of height and of how far each lies behind the widest one, and an
// underside, without which the outline would break at the bottom.
const guard=rail([20,20],[21.4,11],[23.4,9.4],[35.4,8.4],[37,8.8],[56,4.6],[59,3.6],[66,1.2],[82,0],[86.6,.8],[89.6,4],[91,16])
const shield=wall([[0,3],[40,3.8],[80,6],[110,10],[132,15.4],[146,21.8],[155,29.6],[160.5,39],[164,51],[166.4,66],[167.6,82],[168.4,99]],y=>guard(y))
const dent=rail([43.4,17],[45.4,14.4],[56,9.4],[69,2.2],[75,.2],[86,0],[89,1.4],[92.6,5.4],[96,14])
const keel=wall([[168,700],[169.4,715],[170,735],[169,753],[165.6,767.6],[158.5,778.4],[146,785.4],[125,789.4],[90,791.2],[40,792],[0,792]],(y,a,b)=>dent(y)*(a*a*.7+b*b))
const cutback=([x,y,s])=>[x,y,s-13*(1-y/90)*clamp((s-45)/54,0,1)],hang=([x,y,s])=>[x,y-7*clamp((770-s)/55,0,1)*clamp((66-y)/22,0,1),s+6*clamp((90-y)/54,0,1)*clamp((740-s)/40,0,1)]
function bumper(m,tail){
 const w=tail?keel:shield,warp=tail?hang:cutback,n=34,rows=tail?[[43.4,pitch],[45.4,low],[56,coal],[62,base],[69,face],[75,face],[86,face],[88.4,lid],[92.6,lid],[96]]:[[20,pitch],[21.4,face],[23.4,face],[35.4,pitch],[37,low],[46,low],[56,coal],[59,base],[66,base],[82,base],[85.6,line],[87.6,lid],[89.6,lid],[91]]
 const us=seq(n+1,i=>w.whole*i/n),body=[us.map(u=>{const [x,y,s]=warp(w.spot(u,rows[0][0]));return [x*.86,y+7,s+(tail?-30:34)]}),...rows.map(([y])=>us.map(u=>warp(w.spot(u,y))))]
 // The end at the wheel turns in.
 const hem=body.map(r=>{const [x,y,s]=tail?r[0]:r[n];return [x-40,y,s]})
 // Its lower corner has a thin outline, or it would grow a spike.
 for(const [j,r] of body.entries())if(j<4)hem[j].thin=(tail?r[0]:r[n]).thin=.3
 m.loft(body.map((r,j)=>tail?[hem[j],...r]:[...r,hem[j]]),(j,i)=>(tail?i<1:i>=n)||!j?pitch:rows[j-1][1],{out:([x,,s])=>[x,0,s-middle]})
}
function chin(m,w){
 bumper(w)
 const on=m.panel((x,y)=>cutback(shield.ahead(x,y)),[60,50],[0,.2,-1]),[fill,draw]=brushes(m,on,A,9,8)
 // The wide mouth and a smaller one on each side.
 fill([[281,1080.6],[381,1080.6],[380,1118,7],[281,1118]],coal,.6);fill([[281,1083],[376,1083],[374,1113,4],[281,1113]],pitch,.9);draw([[281,1117.8],[379.4,1117.6,7],[380.6,1084]],1.4,grey)
 fill([[402.6,1086.6],[459,1085,3],[454,1112,5],[404,1112,2]],coal,.6);fill([[407,1090],[453,1088.6],[449.6,1107.6,3],[407,1107.6]],pitch,.9);draw([[403,1088],[404,1111.8,2],[453.4,1111.6,5],[459,1087]],1.3,grey)
 // Light on the corner, and the rim beside the wheel.
 const side=m.panel((s,y)=>cutback(shield.beside(s,y)),[60,60],[1,0,-.5]);// The crease under the widest part runs from the mouth round to the wheel.
 const fold=m.panel((u,y)=>cutback(shield.spot(u,y)),[shield.fore(140,60),60],[1,0,-1]),edgeAt=shield.fore(148,76),from=shield.fore(92,60)
 w.art(fold,[[edgeAt-2.8,84.6],[edgeAt+2.8,84.6],[edgeAt+1.5,78],[edgeAt+.6,65],[edgeAt-.6,65],[edgeAt-1.2,78]],grey,.9,{cell:4,step:8});w.art(fold,[[edgeAt-3.4,34],[edgeAt+4,34],[edgeAt+2.4,24.6],[edgeAt-1.6,24.6]],edge,.8,{cell:4,step:8})
 w.line(fold,seq(15,i=>[lerp(from,shield.whole-3,i/14),59.4]),1.3,pitch,{n:1,lift:1});w.line(side,bend([[90,86],[85,56],[78,24]],true),1.5,edge,{n:1,lift:1})
}
function tailgate(m,w){
 bumper(w,true)
 const on=m.panel(hull.behind,[60,120],[0,.2,1]),[fill,draw]=brushes(m,on,R,16,9)
 fill([[752,974.6],[896,974.6],[897,1050],[752,1050]],base,.4);draw([[752,976.8],[894.6,977]],1.8,line);draw([[752,1002],[866,1002]],1.6);draw([[896.6,972],[896.6,1002]],1.9)
 // Lamps, cut in two by the hatch: red over a pale strip, and round the corner.
 const from=hull.level(766,120),to=hull.whole-107,fold=m.panel((u,y)=>hull.spot(u,y),[(from+to)/2,120],[.4,0,1]),part=hull.whole-134.5,lay=(a,b,c,d,mat,k)=>w.art(fold,bend([[a,c],[b,c],[b,d],[a,d]]),mat,k,{cell:4,step:12})
 lay(from-1.6,to+1.6,95,142.4,ink,.7)
 for(const [a,b] of [[from,part-1.2],[part+1.2,to]]){const at=t=>lerp(a,b,t);lay(a,b,97.6,140.4,lamp,1.3);lay(a,b,134,140.4,lampLow,2.1);lay(at(.84),b,108,134,lampLow,2.1);lay(a,b,97.6,107.6,salmon,2.1)}
 w.line(fold,bend([[hull.level(773,150),143],[hull.level(774,150),164.4]],true),2.2,line,{n:1,lift:1,taper:t=>min(1,.2+1.6*t)})
 // The step where the hatch meets the bumper, and the valance below it.
 const under=m.panel((x,y)=>hang(keel.behind(x,y)),[60,60],[0,.2,1]),[paint,rule]=brushes(m,under,R,12,7)
 paint([[752,1048],[895,1048],[891,1059.6,5],[752,1059.6]],coal,.7);{const round=m.panel((u,y)=>hang(keel.spot(u,y)),[keel.aft(150,70),70],[.7,0,1]),end=keel.whole,a=keel.aft(128,88),b=keel.aft(134,91),c=keel.aft(156,74)
  w.line(round,[...seq(14,i=>[lerp(end,a,i/13),86.6]),...seq(16,i=>[lerp(b,4,i/15),90.4])],1.8,line,{n:1,lift:1});w.line(round,seq(24,i=>[lerp(end,3,i/23),67]),1.4,pitch,{n:1,lift:1})
  w.art(round,[[c-2.4,88.8],[c+2.4,88.8],[c+1.2,82],[c+.5,70],[c-.5,70],[c-1,82]],edge,.9,{cell:4,step:8})}
}

function sills(m){
 const stops=[229,234,250,300,400,500,558,566,571],k=s=>s<232||s>569?3:0
 m.prism(stops.map(s=>[[140,43,s],[161-k(s),42.6,s],[165-k(s),40,s],[166-k(s),37,s],[165-k(s),25,s],[162-k(s),21.6,s],[140,21,s]]),(j,i)=>[face,lid,face,low,pitch,pitch,pitch][i],{ends:[pitch,pitch]})
 m.wire([[166,36.6,238],[166,36.4,400],[166,36.4,560]],.9,grey);m.wire([[165.4,26,240],[165.4,26,558]],.7,edge)
}

function mirrors(m){
 const ring=(x,k,s,y,w,h)=>seq(20,i=>{const a=tau*i/20,c=cos(a),d=sin(a),r=v=>Math.sign(v)*abs(v)**.5;return [x,y+k*h*r(d),s+k*w*r(c)-3*r(d)*k]})
 const stops=[[147.6,.84,299.4,175,8,10.4],[149.4,1,299.6,175,8.4,11],[156,1,300.6,175,8.6,11.2],[166,.98,302.6,174.8,8.6,11],[172,.92,304,174.6,8.2,10.6],[174.6,.74,305,174.6,8,10]]
 m.prism(stops.map(p=>ring(...p)),(j,i)=>i<8&&i>1?j>3?edge:lid:base,{ends:[low,face]})
 // Light along the front edge of its lid, and down the outer corner.
 m.wire([[151,182.4,288],[156,182.5,288.4],[166,182.2,290.6],[170.6,181.6,292],[171.6,178.4,292.2]],.6,line);m.wire([[171.6,178.4,292.2],[171.5,174.6,293.4],[171.3,170,295]],.5,grey)
 // Its arm: a black foot on the door, at the corner of the window.
 const arm=(x,y,s,h,w)=>seq(14,i=>[x,y+h*sin(tau*i/14),s+w*cos(tau*i/14)]);m.prism([arm(138,160.6,286.4,6,10.6),arm(149,160.8,287.4,6.2,10.8),arm(154,162.6,291.6,5.8,9),arm(160,167,300,5,7)],pitch+.5,{ends:[pitch+.5,pitch+.5]})
 m.wire([[150,166.4,284],[154,167.8,288]],.7,edge)
}

// The bar of lights on its two feet: blue in the middle, then two lenses of red.
function beacon(m){
 const mid=451,ring=(x,s,h=0)=>[[272.6-h,2.6-s],[273-h,5.4-s],[273-h,s-5.4],[272.6-h,s-2.6],[269.6-h,s],[262.4+h,s],[259.4+h,s-.8],[258+h,s-2.8],[258+h,2.8-s],[259.4+h,.8-s],[262.4+h,-s],[269.6-h,-s]].map(([y,z])=>[x,y,mid+z])
 const ends=[[28,30.5],[57,30.5],[80,30.5],[88,28],[94,22,.8],[97,16,2.2]],stops=[...ends.map(([x,...r])=>[-x,...r]).reverse(),...ends]
 m.prism(stops.map(p=>ring(...p)),(j,i)=>{const [main,hi,dark]=j===5?[blue,blueHi,blueLow]:[red,redHi,redLow];return i===0||i===2?hi:i>4&&i<10?dark:main},{sides:once,ends:[red,red]})
 for(const x of [28,57])m.prism([ring(x-.7,30.9,-.4),ring(x+.7,30.9,-.4)],pitch+.5)
 // Lamps behind the lenses.
 for(const [x,c] of [[13,blueLow],[37,redLow],[46,redLow],[66,redLow],[74,redLow]])for(const k of both)m.wire([[x,269,mid+k*30.6],[x,263,mid+k*30.6]],.5,c)
 const foot=(x,y,s,w,l)=>[[x-w,y,s-l],[x+w,y,s-l],[x+w,y,s+l],[x-w,y,s+l]];m.prism([foot(79,239,mid,13,20),foot(73,259,mid,9,16)],face,{ends:[face,face]})
}

function floor(m){
 const box=(x,lo,hi,a,b)=>m.brick([-x,x],[lo,hi],[a,b],{top:pitch,wall:pitch,under:pitch},{b:.5,sides:once})
 box(104,24,130,96,232);box(140,22,130,228,570);box(104,36,130,560,712);box(112,20.6,90,40,116);box(118,38,80,688,716);box(134,54,96,706,770)
 for(const f of flares)for(const k of both){const n=[0,0,0],v=f.map(([,,s,y])=>m.add([106,y,s],n,ink,k));for(let i=2;i<v.length;i++)m.indices.push(v[0],v[i-1],v[i])}
 // Exhausts: a dull pipe that ends in a bright tip.
 const round=(s,r)=>seq(16,i=>[97+r*cos(tau*i/16),35.6+r*sin(tau*i/16),s])
 m.prism([round(705,6),round(757,6)],rubber,{ends:[ink,ink]});m.prism([round(755,7.8),round(784,8),round(787,8.2)],(j,i)=>j?pale:i>1&&i<5?paper:i<8?steel:iron,{ends:[iron,pale]})
 const mouth=m.panel((x,y)=>[x,y,787],[97,35.6],[0,0,1]);m.art(mouth,seq(16,i=>[97+6.3*cos(tau*i/16),35.6+6.3*sin(tau*i/16)]),ink,.4,{cell:20})
}

// Steel wheels with a ring of slots and a plain cap.
const spun=s=>(r,a,x)=>[x,hub+r*sin(a),s-r*cos(a)]
function wheel(side,s,detail){
 const m=new Wagon(),n=detail?48:24,sides=[side],shine=q=>a=>{const c=cos(a-q);return c>.86?white:c>.35?rim:c>-.45?cloud:steel},disc=a=>{const c=cos(a-2.3);return c>.72?paper:c>-.62?alloy:pale}
 m.turn(spun(s),[[112,2],[112,40],[115,51],[120,54],[154,54],[159.4,52.6],[162,50],[162.4,49],[162.4,41.6],[161.6,40.6],[162.6,40],[162.8,38],[161.4,36.6],[161.2,34.6],[158.4,33.6],[158.4,32.2],[159.8,31.2],[161,24],[160,18],[158,17],[157.6,14.4],[158,13.8],[158,10.6],[162.4,9.8],[163,8.6],[163,.1]],
  [ink,tread,tread,tread,rubber,rubber,rust,rubber,ink,shine(2.2),shine(2.2),steel,shine(-.9),iron,ink,ink,disc,disc,shine(-.9),ink,ink,steel,shine(2.2),paper,cloud],{n,sides,bare:()=>true})
 const plate=(x,k=0)=>m.panel((u,v)=>[x,hub+v,s-u],[0,0],[1,0,0],sides,.3),o={cell:40,sides},ring=(r,x=0,y=0,k=8)=>seq(k,i=>[x+r*cos(tau*i/k),y+r*sin(tau*i/k)]);m.art(plate(163),ring(7,0,0,14),alloy,.4,o)
 if(detail){
  for(const x of [126,137,148])m.turn(spun(s),[[x-.8,54.2],[x+.8,54.2]],[ink],{n,sides,bare:()=>true})
  for(let i=0;i<8;i++){const w=tau*i/8,at=(r,b)=>[r*cos(w+b),r*sin(w+b)];m.art(plate(160.6),[at(26.8,-.05),at(28.8,-.08),at(28.8,.08),at(26.8,.05)],ink,.7,o)}
  for(let i=0;i<5;i++){const w=tau*i/5+.3;m.art(plate(158),ring(1.5,12.3*cos(w),12.3*sin(w)),iron,.6,o)}
 }
 return m.finish()
}
// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(side,s){
 const m=new Wagon()
 m.turn(spun(s),[[112,.1],[112,40],[115,51],[120,54],[154,54],[159.4,52.6],[162.4,49.6],[162.4,.1]],seq(7,()=>rubber),{n:44,sides:[side]})
 return m.finish()
}

function createPolice(){
 const shell=new Wagon(),fore=new Wagon(),rump=new Wagon(),cover=new Wagon(),under=new Wagon(),wheels=[]
 // The bumpers and the lamps that reach round the corners belong to the shell: they are
 // wide enough to show from the far end, where the painter leaves out the nose or the tail.
 body(shell);arches(shell);flanks(shell);cabin(shell);mirrors(shell);beacon(shell);nose(fore,shell);chin(fore,shell);tailgate(rump,shell);top(cover);sills(under);floor(under)
 for(const s of axles)for(const k of both){
  const [x,y,z]=place([k*138,hub,s])
  wheels.push({x,y,z,front:s===axles[0],mesh:wheel(k,s,true),low:wheel(k,s,false),line:drum(k,s)})
 }
 return {name:'police wagon',shell:shell.finish(),nose:fore.finish(),tail:rump.finish(),hood:cover.finish(),belly:under.finish(),wheels,paints,lights,ink:[.024,.004],pipes:[[.582,.214,-2.34]],height:1.64,half:[1.03,2.39]}
}

return {createPolice}
})();
