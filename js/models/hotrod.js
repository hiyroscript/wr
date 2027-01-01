'use strict'

modules.hotrod=(()=>{
const {seq,diff,scale,cross,unit,lerp,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {run,along,clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {Raider,inset}=modules.raider

// The blue hot rod: open fenders, a bonnet that ends in a grille, a turret of an
// engine with three pipes on each side, and a teardrop cabin between broad
// haunches. It is traced from side, front, rear and plan drawings: X from the
// centreline, Y above the road, S from nose to tail, all in pixels of the side
// drawing. Every tone is the drawings' own and flat.
const ink=0,ice=1,sky=2,azure=3,bright=4,blue=5,royal=6,deep=7,shade=8,navy=9,night=10,white=11,pearl=12,silver=13,steel=14,alloy=15,iron=16,slate=17,coal=18,
 pitch=19,soot=20,glass=21,pane=22,sheen=23,mist=24,yellow=25,lemon=26,amber=27,gold=28,lamp=29,red=30,coral=31,wine=32,flame=33,straw=34,tar=35
const paints=[
 [5,5,7],[172,224,251],[84,186,250],[34,150,248],[6,122,242],[2,102,230],[2,86,210],[1,69,182],[1,56,156],[3,42,118],[2,26,76],[242,244,246],[220,221,222],[176,176,177],[140,140,141],[114,114,115],[90,90,91],[70,70,71],[53,53,55],
 [39,39,40],[25,25,27],[15,19,26],[32,41,54],[62,75,92],[112,127,146],[253,205,6],[254,230,74],[222,156,6],[200,152,96],[255,255,255],[208,20,12],[252,160,140],[112,10,8],[222,72,16],[250,232,150],[9,9,11]
].map(c=>[...c,8])
const size=.0066,axles=[203,624],hubs=[66,72],radii=[65.5,71.5],arches=[72,78]
const place=([x,y,s])=>[x*size,y*size,(380-s)*size]
// From the drawings to the car. The front and rear ones look down a little.
const nearer=rail([700,215],[711,209],[766,154],[793,127],[863,66],[897,37],[909,26],[927,12.5],[940,0]),farther=rail([700,229],[712,217],[766,160],[798,130],[898,37],[921,15],[938,0])
const L=l=>l.map(([s,y,c])=>[s,620-y,c]),A=l=>l.map(([x,y,c])=>[(235.5-x)/1.095,nearer(y),c]),R=l=>l.map(([x,y,c])=>[(629-x)/1.05,farther(y),c])
const rad=PI/180,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}

// Look at a surface F(U,V) the way a drawing does, and find the spot that it
// shows at [A,B]. VIEW is one of these or a pair of its own. A table gives the first guess and a few steps settle it.
const views={side:[p=>[p[2],p[1]],[1,0,0]],front:[p=>[p[0],p[1]],[0,0,-1]],rear:[p=>[p[0],p[1]],[0,0,1]],plan:[p=>[p[0],p[2]],[0,1,0]]}
function look(f,[u0,u1,nu],[v0,v1,nv],view,{sides=both,turn=0}={}){
 const [pick,out]=views[view]||view,eu=(u1-u0)/1500,ev=(v1-v0)/1500
 const slopes=(u,v)=>{const a=clamp(u,u0+eu,u1-eu),b=clamp(v,v0+ev,v1-ev);return [scale(diff(f(a+eu,b),f(a-eu,b)),.5/eu),scale(diff(f(a,b+ev),f(a,b-ev)),.5/ev)]}
 const facing=(a,b)=>{const n=cross(a,b);return n[0]*out[0]+n[1]*out[1]+n[2]*out[2]}
 const all=seq(nu+1,i=>seq(nv+1,j=>{const u=lerp(u0,u1,i/nu),v=lerp(v0,v1,j/nv);return [...pick(f(u,v)),u,v,facing(...slopes(u,v))]})).flat()
 if(!turn)turn=all.reduce((t,p)=>t+p[4],0)<0?-1:1
 const seen=all.filter(p=>p[4]*turn>0)
 const at=(a,b,lift=0)=>{
  let best=seen[0],d=1e9;for(const p of seen){const q=(p[0]-a)**2+(p[1]-b)**2;if(q<d){d=q;best=p}}
  let u=best[2],v=best[3]
  for(let k=0;k<5;k++){
   const [x,y]=pick(f(u,v)),[p,q]=slopes(u,v),[pa,pb]=pick(p),[qa,qb]=pick(q),det=pa*qb-pb*qa
   if(abs(det)<1e-7)break
   const du=((a-x)*qb-(b-y)*qa)/det,dv=((b-y)*pa-(a-x)*pb)/det,m=min(1,1.2*(u1-u0)/nu/max(abs(du),1e-9),1.2*(v1-v0)/nv/max(abs(dv),1e-9))
   u=clamp(u+du*m,u0,u1);v=clamp(v+dv*m,v0,v1);if(abs(du)*nu/(u1-u0)+abs(dv)*nv/(v1-v0)<1e-3)break
  }
  const n=scale(unit(cross(...slopes(u,v))),turn);return [along(f(u,v),n,lift),n]
 }
 return {sides,at,f:(a,b)=>at(a,b)[0]}
}
// A surface F(U,V) drawn on in its own two directions, KU and KV pixels to one.
function skin(f,ku,kv,[u0,u1],out,sides=both){
 const at=(a,b,lift=0)=>{
  const e=(u1-u0)/2e3,g=5e-4,u=clamp(a/ku,u0+e,u1-e),v=clamp(b/kv,g,1-g),p=f(u,v),n=unit(cross(diff(f(u+e,v),f(u-e,v)),diff(f(u,v+g),f(u,v-g)))),o=out(p)
  return [along(p,n,n[0]*o[0]+n[1]*o[1]+n[2]*o[2]<0?-lift:lift),n[0]*o[0]+n[1]*o[1]+n[2]*o[2]<0?scale(n,-1):n]
 }
 return {sides,at,f:(a,b)=>at(a,b)[0]}
}
// A stroke with round ends, as an outline.
const pill=(points,w,tip=1)=>{
 const l=path(points,4),n=l.length-1,way=i=>{const a=l[max(0,i-1)],b=l[min(n,i+1)],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d]}
 const side=k=>l.map(([x,y],i)=>{const [u,v]=way(i);return [x-v*w*k,y+u*w*k]}),cap=(i,k)=>{const [u,v]=way(i),[x,y]=l[i];return seq(7,j=>{const a=PI*(j+1)/8,c=cos(a)*k,s=sin(a)*k*(k<0?tip:1);return [x+w*(-v*c+u*s),y+w*(u*c+v*s)]})}
 return [...side(1),...cap(n,1),...side(-1).reverse(),...cap(0,-1)]
}

class Rod extends Raider{
 constructor(at=place){super(at)}
 // Halves meet in the middle, so nothing there may lean to one side.
 add(p,n,m,s){return super.add(p,abs(p[0])<1e-4&&abs(n[1])+abs(n[2])>.01?unit([0,n[1],n[2]]):n,m,s)}
 fill(on,l,mat,lift=.6,o){this.art(on,l,mat,lift,{cell:9,...o})}
 stroke(on,l,w,mat=ink,lift=1,o){this.line(on,l,w,mat,{n:3,lift,...o})}
}
const tips=t=>min(1,5*t,5*(1-t))

// The top and the foot of the valance, and how far forward each of them lies.
const edges=[[35,60.6,53.2,84.4,77],[46,62.4,55,84.8,77.4],[64,62.4,55.4,85.2,78],[80,61.6,55.2,86,78.8],[92,58.6,54,87,80],[101,53.6,50.6,88.6,81.6],[110,48,44,93.6,85.4],[119,42.6,36.4,99.6,89.4],[127,39.4,29.6,105,94],[134,37.4,25.8,112,99.6],[141,36.4,24.6,124,114],[147,35.6,24,136,135],[149.4,34.4,24,137.6,136.8]]
// The front fenders, wound round the wheel from the bumper to the sill: how far
// the crown stands from the hub at each angle, then how far out the lip, the
// crown and the inner wall lie and how close that wall comes to the hub.
const crown=rail([-24,76.5],[-17.6,89],[-6,108.5],[0,117.6],[7,116.8],[14.4,116.7],[21,115.9],[28,114.5],[35.5,111.8],[44,108.2],[52.5,103.4],[61,98.5],[69.4,94],[78.5,90.3],[88,87],[98,84.9],[109,84],[120,84.7],[128,85.4],[136,85.6],[158,85.2],[188,84.7])
const girth=rail([-24,146,103,57,72],[0,146,103,57,72],[30,144.5,103,57,66],[60,139,103,57,52],[90,135,104,58,46],[120,136,107,66,52],[140,138,112,82,64],[160,140,118,98,71],[188,140,124,109,72])
const hem=rail([56,0],[64,0],[83,-1],[96,-3],[110,-7.7],[124,-14],[142,-22],[147,-24])
function fender(a,t){
 const w=PI*t,c=cos(w),q=sin(w),[lip,top,inn,low]=girth(a),x=c>0?top+(lip-top)*c**1.48:top+(top-inn)*c
 const b=a+hem(x)*max(0,1-a/60),R=crown(b),r=c>0?arches[0]+(R-arches[0])*q**1.48:low+(R-low)*q
 return [x,hubs[0]+r*sin(b*rad),axles[0]-r*cos(b*rad)]
}
function fenders(m){
 const stops=[...seq(29,i=>i*4.5),...seq(11,i=>132+i*5.6)],cuts=[0,.06,.12,.18,.24,.3,.36,.42,.47,.52,.58,.64,.7,.76,.82,.88,.94,1]
 const wrap=(a,x,r)=>[x,hubs[0]+r*sin(a*rad),axles[0]-r*cos(a*rad)]
 m.prism(stops.map(a=>{const [lip,,inn,low]=girth(a),b=a+hem(lip)*max(0,1-a/60);return [...cuts.map(t=>fender(a,t)),wrap(a,inn+4,low-2),wrap(a,(inn+lip)/2,70.4),wrap(b,lip-3,70.4)]}),(j,i)=>{
  const a=stops[j];return i>=cuts.length-1?tar:i>9?(a<34?royal:a<80?i>12?deep:royal:deep):i<3?(a<30?deep:royal):a<24?royal:blue
 },{ends:[tar,royal]})
 const own=skin(fender,1.9,110,[0,188],([x,y,s])=>[x-90,y-hubs[0],s-axles[0]]),mark=l=>l.map(([a,t,q])=>[1.9*a,110*t,q]),fill=(l,mat,k,o)=>m.fill(own,mark(path(l,3)),mat,k,{cell:8,...o}),trail=(l,w,mat,k=1.9,o)=>m.stroke(own,mark(l),w,mat,k,{taper:tips,...o})
 // Light over the crown, a streak of it above the wheel and a darker foot.
 fill([[44,.42],[60,.38],[90,.37],[128,.37,1],[112,.48],[92,.55],[72,.6],[54,.6],[42,.54]],bright,.7);fill([[50,.48],[62,.44],[80,.43],[98,.42,1],[86,.5],[70,.55],[56,.56]],azure,1.1)
 fill([[142,.3,1],[120,.23],[95,.2],[70,.18],[45,.17],[24,.2,1],[44,.26],[66,.32],[90,.35],[118,.36]],azure,1.1);fill([[134,.31,1],[108,.26],[82,.24],[52,.21,1],[80,.29],[106,.32]],sky,1.5)
 fill([[0,.02,1],[0,.34,1],[10,.3],[20,.22],[28,.12],[32,.02,1]],deep,.7);fill([[0,.02,1],[0,.2,1],[8,.16],[14,.09],[17,.02,1]],shade,1.1)
 fill([[14,.66],[26,.6],[42,.6],[56,.66],[62,.76],[58,.88],[42,.96],[22,.95],[12,.86],[10,.75]],deep,.7);fill([[156,.02,1],[162,.3],[170,.42],[188,.46,1],[188,.02,1]],royal,.7);fill([[172,.02,1],[176,.26],[188,.36,1],[188,.02,1]],deep,1.1)
 trail([[6,.1],[24,.075],[48,.07],[90,.07],[130,.07],[172,.08]],2.2,sky);trail([[52,.62],[38,.63],[24,.635],[10,.62]],2.2,azure)
 const front=look(fender,[0,92,26],[0,1,26],'front')
 // Headlamps: a white tube in gold, let into the shoulder.
 const tube=[[103.4,798],[102,812],[102.6,828],[105,844],[108.6,859.4]],housing=[[103.8,796],...tube.slice(1)]
 for(const [w,mat,k] of [[9.2,sky,.9],[7.9,ink,1.2],[5.3,slate,1.4],[4.9,gold,1.7],[3.6,lamp,2]])m.fill(front,A(pill(w>5?housing:tube,w,w>5?1.5:1)),mat,k+.6,{cell:5})
}

// The hollows between the bonnet and the fenders.
const hollow=rail([90,63],[92,70],[97,80],[104,88],[114,95],[130,101],[155,107],[200,112],[250,115],[292,115])
const dale=(x,s)=>[x,hollow(s)+6*((x-60)/20)**2-2,s+5*(1-((x-60)/30)**2)]
function valley(m){
 const xs=[38.5,42,45,49,54,60,66,72,78,86],ss=[90,92,95,99,104,110,118,128,142,160,180,205,230,248]
 m.loft([xs.map(x=>{const [,y,s]=dale(x,90);return [x,y-1,s+12]}),...ss.map(s=>xs.map(x=>dale(x,s)))],(j,i)=>j<1?tar:ss[j]<106?blue:i<3?deep:i<6?royal:blue,{out:[0,1,-.4]})
 const on=m.panel(dale,[60,140],[0,1,-.5])
 m.fill(on,path([[74,92.4,1],[62,92.6],[50,93.4],[44,97],[42.8,108],[43,126],[45,150],[49,176],[55,206,1],[56.6,180],[55.6,154],[54.6,132],[56.6,114],[63,102]],3),azure,.8,{cell:5});m.stroke(on,[[70,96.6],[62,102],[56.4,113],[54.6,130],[55.4,154],[56.6,180],[55.6,204]],2.4,sky,1.3,{taper:tips})
}

// Where the paint of the nose ends and the top of the valance begins.
const foot=rail(...seq(10,i=>dale(38+i*4.6,90.6)).map(([x,,s])=>[x,64.4,s]),...seq(14,i=>fender(0,lerp(.605,0,i/13))))

// The bonnet, swept back from the outline of the grille.
const shield=[[0,111],[14,110.6],[26,108.5],[35,104],[40,96],[40.5,88],[38,76],[34,62],[28,48],[21,36],[12,28],[0,25]],rake=rail([25,73],[40,78],[60,83.5],[85,89],[104,97],[111,100])
const spread=rail([0,40.5,111],[5,45,115.5],[14,50,119.5],[30,54,123.5],[60,58,129],[110,60,135.4],[150,59,138.4],[175,56,138],[196,50,134.6])
function hood(d,t){const [x,y]=run(shield,t),[w,h]=spread(d);return [t<=0||t>=1?0:x*w/40.5,h-(111-y),rake(y)+d]}
function bonnet(m,front){
 const ds=[0,2.5,5,9,14,20,30,44,60,80,100,120,140,158,172,184,196],ts=[0,.04,.09,.14,.19,.24,.29,.34,.39,.45,.52,.6,.7,.8,.9,1]
 m.loft([ts.map(t=>{const [x,y,s]=hood(0,t);return [x*.86,25+(y-25)*.93,s+9]}),...ds.map(d=>ts.map(t=>hood(d,t)))],(j,i)=>j<1||i>13||(i>11&&j>4)?tar:i<4?bright:i<7||j<4?blue:i<9?royal:deep,{out:([x,y])=>[x,y-90,-20]})
 const plan=look(hood,[0,196,26],[0,.5,16],'plan'),fill=(l,mat,k,o)=>m.fill(plan,l,mat,k,{step:12,...o})
 fill(path([[12,104],[24,107],[34,113,1],[36,130],[37,160],[36,200],[32,250,1],[27,200],[21,150]],3),azure,.6)
 fill(path([[50,118],[56,150],[58,190],[57,240],[50,286,1],[45,250],[46,200],[43,150]],3),royal,.6)
 m.stroke(plan,[[41,112],[48,132],[52.6,160],[54,190],[53.6,224],[50,256]],3.2,sky,1,{taper:tips})
 // Two white bands with a dark seam between them.
 fill([[1.4,101.6],[8.4,102],[9,150],[9,244],[1.4,244]],white,1.1);fill([[1.4,101.6],[3.4,101.6],[3.6,244],[1.4,244]],silver,1.3)
 m.stroke(plan,[[9.8,101.6],[10.2,150],[10,246]],1.6,navy,2,{n:2});fill([[0,101],[1.4,101],[1.4,246],[0,246]],ink,1.3)
 // Light on the lip over the grille and down its sides.
 m.wire(seq(15,i=>{const [x,y,s]=hood(2.2,.03+i*.027);return [x,y+.5,s-.6]}),1.8,sky);m.wire(seq(14,i=>{const [x,y,s]=hood(1.8,min(.9,.4+i*.0388));return [x+.3,y,s-.5]}),1.3,bright)
 // The grille: a dark mouth and five slats that swell towards the front.
 const mouth=ts.map(t=>{const [x,y,s]=hood(0,t);return [x*.97,111-(111-y)*.98,s+1]})
 front.loft([0,.35,.7,.9,1].map(k=>mouth.map(([x,y,s])=>[x*k,lerp(70,y,.25+.75*k),s+5-9*(1-k*k)*.3])),ink,{out:[0,0,-1]})
 for(const [xs,w] of [[[0,0,0,0,0],4],[[14,14.4,13,10.4,7.4],3.8],[[27.6,28,25,20.4,16],3.6]]){
  const pts=[[107.8,99.6],[90,89],[68,82],[48,77],[31,73]].map(([y,s],i)=>[xs[i],y+(xs[0]>20?[-3,-1,0,2,8][i]:0),s-1.6+xs[i]*xs[i]*.005]),turnTo=(t,a)=>{const u=Math.round(((a+.75)%1-.5)*12);return (u?u===-1?silver:u===1?steel:abs(u)<3?coal:tar:pearl)+.5}
  front.tube(pts.map((p,i)=>[...p,w*[.7,1,1,.86,.6][i]]),turnTo,{n:12,k:4,sides:xs[0]?both:once,axis:[1,0,0]})
 }
}

// The valance: a blue lip that runs out from the grille and drops to the road,
// the splitter below it and two fins between them.
function valance(m){
 const stops=edges
 m.prism(stops.map(([x,hi,lo,sa,sb])=>{const [y,s]=foot(x);return [[x,y+1.6,s+3],[x,hi,sa],[x+.6,(hi+lo)/2+.6,(sa+sb)/2-1],[x+.4,lo,sb],[x-3,lo-1.4,min(s+3,sb+3)],[x-6,lo-.6,min(s+4,sb+16)]]}),(j,i)=>i<1?blue:i<2?bright:i<3?blue:tar,{ends:[tar,blue]})
 m.wire(seq(30,i=>{const x=34+i*4,[y,s]=foot(x);return [x,y+1.8,s-1.6]}),2)
 m.wire(stops.map(([x,,lo,,s])=>[x+.6,lo+1.4,s-.8]),1.7,sky);m.wire(stops.slice(0,6).map(([x,hi,,s])=>[x,hi+.4,s-.6]),.8,azure)
 const plan=rail([0,47],[20,47.2],[37,49.5],[59,54],[79,62],[99,74],[112,85],[125,99],[137,116],[146,131],[150,142]),xs=[0,14,28,42,56,70,84,96,107,117,126,134,141,146,150],up=x=>3.4*smooth(100,150,x)
 const blade=x=>{const s=plan(x),k=up(x),b=d=>min(150,s+d+(d>9?14*(1-x/150):0));return [[x*.84,22+k,b(34)],[x*.97,18.4+k,b(4)],[x,16.8+k,s],[x,13.6+k,s],[x*.96,12,b(5)],[x*.84,12,b(34)]]}
 m.prism([...xs.slice(1).reverse().map(x=>blade(x).map(([x,...p])=>[-x,...p])),...xs.map(blade)],(j,i)=>[alloy,silver,pearl,slate,tar,tar][i],{sides:once,ends:[slate,slate]})
 m.wire(xs.map(x=>[x,16.6+up(x),plan(x)-.5]),1.5,pearl)
 // The fins, bright along their leading edge, in front of a dark gap.
 m.prism([53.6,61.4].map(x=>[[x,18,57],[x,47,80],[x,50,92],[x,18,92]]),(j,i)=>i===0?silver:i===1?iron:soot,{ends:[soot,coal]});m.wire([[61.6,19,58.4],[61.6,46,79.4]],1.1,alloy)
 m.prism([[0,58,54,90,84],...stops].map(([x,,lo,,s])=>[[x,lo-1,min(139,s+13)],[x,lo-1,140],[x,14,140],[x,14,min(139,s+13)]]),()=>ink,{ends:[ink,ink]})
 m.prism([[[53.6,18,60],[40,19,78],[53.6,19,96]],[[53.6,46,80],[44,40,90],[53.6,46,96]]],()=>pitch+.5,{ends:[pitch,pitch]})
}

// The turret: a round body with a blue cap, a yellow visor, a dial on each side
// and a jaw below. Angles run from the front over the top.
const dome=rail([-6,56],[8,58.5],[24,62],[36,65],[47,67],[58,66],[67,64],[80,60.8],[95,59],[110,58.5],[136,58],[150,57.8],[162,57.9],[172,56.6],[180,53],[190,45])
const cap=rail([54,0],[57,39],[66,41.3],[77,41.6],[97,44],[113,49.4],[130,54],[141,51.4],[148,44],[152,28],[154.5,0])
const turret=(a,q)=>{const r=(dome(a)-9*(1-smooth(46,58,a)))*cos(q*rad);return [35*sin(q*rad),150+r*sin(a*rad),330-r*cos(a*rad)]}
function pod(m){
 const angles=[-6,2,10,18,26,34,42,48,54,57,61,66,72,78,85,92,99,106,113,120,127,134,141,146,150,152.4,154.5,160,166,173,180,190]
 m.loft(angles.map(a=>{const c=a>54&&a<154.4?max(8,cap(a)):8;return [...seq(7,i=>turret(a,c*i/6)),...seq(9,i=>turret(a,lerp(c,90,(i+1)/9)))]}),(j,i)=>{
  const a=angles[j];return i<6&&a>53&&a<154?(i<3?blue:i<5?bright:blue):a<56?(i<8?soot:coal)+(i<10?.5:0):a>146?(i>9?pitch:soot):i>11?slate:iron
 },{out:([x,y,s])=>[x,y-150,s-330]})
 const side=look(turret,[-6,190,36],[0,90,16],'side'),fill=(l,mat,k,o)=>m.fill(side,L(path(l,3)),mat,k,{cell:7,...o})
 fill([[312,415],[320,413],[335,414],[349,418],[361,425],[371,434],[378,444,1],[370,440],[361,434],[352,428],[340,424],[324,422],[308,425,1]],bright,.6);fill([[309,418],[322,414.6],[337,416],[350,420.6],[360,427.4,1],[346,424],[334,421],[320,420]],azure,.9)
 m.stroke(side,L([[304,428],[312,425.4],[322,425],[334,427.4],[344,434],[351,442],[357,445.6],[365,447],[372,446.4],[378,444.6]]),2,sky,1.2,{taper:tips})
 m.stroke(side,L([[302,431.4],[311,429],[322,428.4],[333,431],[342,437.4],[349,445.6],[356,449.6],[366,450.6],[374,449.6],[381,447.4]]),3,ink,1.1)
 m.stroke(side,L([[310,413],[320,412],[334,412.8],[348,416.6],[360,423],[370,432],[376,440]]),2.2,sky,1.2,{taper:tips})
 fill([[322,432],[332,434],[342,441],[350,449.6],[358,454,1],[346,453],[330,452,1],[326,440]],alloy,.7);fill([[368,453],[384,448.6,1],[385,462],[380,472,1],[366,474,1],[370,464]],soot,.8)
 // The visor stands proud of the front.
 m.prism(seq(15,i=>{const a=lerp(9,63,i/14),r=dome(a)+2.2,e=i>12?[.8,.45][i-13]:1,k=i>13?1.4:0,at=(x,d)=>[x*e,150+(r-d)*sin(a*rad),330-(r-d)*cos(a*rad)];return [at(-12,18),at(-12,1.6+k),at(-9.6,k),at(0,k-.6),at(9.6,k),at(12,1.6+k),at(12,18)]}),(j,i)=>i===6?ink:i<1||i>4?(j<9?yellow:lemon):j<8?yellow:j<11?yellow:lemon,{sides:once,ends:[amber,lemon]})
 for(const k of both)m.wire(seq(12,i=>{const a=lerp(12,58,i/11),r=dome(a);return [k*11.6,150+(r-.4)*sin(a*rad),330-(r-.4)*cos(a*rad)]}),1.1,lemon,{sides:once})
 m.wire([...seq(13,i=>[13,lerp(9,62,i/12)]),[12,64.4],[8,65.6],[0,65.8]].map(([x,a])=>{const r=(dome(a)-9*(1-smooth(46,58,a)))*(1-(x/35)**2)**.5+.8;return [x,150+r*sin(a*rad),330-r*cos(a*rad)]}),1.5)
 // Dials, turned a little towards the front.
 const c=[25.5,178,309],[n,u]=[[.8,0,-.6],[.6,0,.8]],spot=(r,a,x)=>[c[0]+n[0]*x+u[0]*r*cos(a),c[1]+r*sin(a),c[2]+n[2]*x+u[2]*r*cos(a)]
 m.turn(spot,[[-14,15],[2,15],[4.4,12.6],[4.6,11],[8,10.6],[8.4,7.6],[6.6,6.6],[6.6,.1]],[soot,coal,tar,iron,a=>cos(a-2.1)>.2?silver:steel,tar,slate],{n:22})
 const dial=m.panel((a,b)=>spot(Math.hypot(a,b),Math.atan2(b,a),6.8),[2,2],n,both,.2);m.art(dial,[[-1.4,-5.6],[1.4,-5.6],[1.4,5.6],[-1.4,5.6]],ink,.3,{cell:20})
 // The jaw: a block on each side with a yellow mark, forks and a roller ahead.
 m.brick([26,53],[137,160],[298,353],{top:steel,wall:iron,edge:silver,front:iron,back:slate,under:tar},{b:3.8})
 const cheek=m.panel((s,y)=>[53,y,s],[320,145],[1,0,0]);m.fill(cheek,L([[303,482],[303,468],[309,463.4],[343,463.4],[349,468],[349,482]]),slate,.4,{cell:30});m.stroke(cheek,L([[302,479.6],[302,468,1],[308,462.4,1],[344,462.4,1],[350,468,1],[350,479.6]]),1.6,silver,.7,{n:1})
 m.fill(cheek,L([[316,482.6],[316,472],[318.6,469.6],[338.6,469.6],[341,472],[341,482.6]]),ink,.7,{cell:30});m.fill(cheek,L([[321,482],[321,474],[336,474],[336,482]]),yellow,1,{cell:30});m.stroke(cheek,L([[321,474.8],[336,474.8]]),1.6,lemon,1.2,{n:1})
 m.brick([12.6,23],[138,161],[250.4,265.4],{top:iron,wall:slate,edge:alloy,front:coal,back:slate,under:tar},{b:2.6});m.tube([[-13,147,274,7],[13,147,274,7]],(t,a)=>a<.22||a>.8?alloy:coal,{n:12,k:0,sides:once,axis:[0,1,0]})
 m.brick([-26,26],[132,150],[280,372],{top:soot,wall:soot},{b:2,sides:once})
 // The dark tray that it turns on.
 const tray=[[0,246],[18,247.4],[33,252],[45,261],[53,274],[57,292],[57,330],[50,372],[0,384]],whole=[...tray,...tray.slice(1,-1).reverse().map(([x,s])=>[-x,s])]
 m.prism([[118,0],[139,0],[141.4,-2]].map(([y,d])=>whole.map(([x,s])=>[x+Math.sign(x)*d,y,s])),j=>j?coal:soot,{sides:once,ends:[ink,soot]})
}

// The engine: a bank of cylinders on each side, a yellow rail and hot pipes.
function engine(m){
 const cut=(s,k)=>[[62,133-4*k],[67,133.6-6*k],[91-8*k,115.4-1*k],[94-9*k,102],[90-9*k,97],[62,97]].map(([x,y])=>[x,y,s])
 m.prism([cut(288.6,1),cut(300,.35),cut(309,0),cut(408,0),cut(415,.2),cut(421.6,.8)],(j,i)=>[steel,j<2?iron:alloy,j<2?slate:coal,pitch,tar,tar][i],{ends:[slate,coal]})
 const bank=(s,y)=>[y>115.4?lerp(91,67,(y-115.4)/18.2):lerp(94,91,(y-102)/13.4),y,s],top=m.panel(bank,[350,124],[1,1,0]),wall=m.panel(bank,[350,108],[1,0,0])
 m.wire([[62,133,300],[67,133.4,301],[67.4,133.2,360],[67,133.4,408]],1,silver);m.wire([[84.4,115,291.4],[91.2,115.6,309],[91.4,115.6,360],[91,115.6,408],[88,115.4,419]],1.4,pearl)
 m.wire([[62.4,129,289],[82.6,115,289.6],[84,102,289.6]],1,silver)
 m.stroke(top,L([[313,490.4],[330,490.4,1],[331.4,488.6,1],[376,488.6,1],[378,491,1],[382,501.4,1],[332,501.4,1],[330,499.6,1],[318,499.6,1],[313,490.4]]),1.6,ink,.5,{n:1});m.fill(top,L([[316,492],[375,491],[380,499.6],[333,500],[320,498]]),steel,.4,{cell:20})
 m.stroke(top,L([[383,491],[394,491,1],[399,500.6,1],[387,500.6,1],[383,491]]),1.6,ink,.5,{n:1})
 for(const s of [335,383]){m.stroke(wall,L([[s-2.4,513],[s+.6,522.6]]),5.6,ink,.5,{n:1});m.stroke(wall,L([[s-2,514],[s+.4,521.4]]),2.6,iron,.8,{n:1})}
 // The lower half, round at both ends.
 const low=(s,k)=>[[62,100-k*6],[93-7*k,100-k*6],[99-8*k,94-k*7],[100-8*k,72+k*4],[92-6*k,60+k*4],[62,60+k*4]].map(([x,y])=>[x,y,s])
 m.prism([low(304,1),low(309,.5),low(318,0),low(408,0),low(418,.4),low(425,1)],(j,i)=>[alloy,alloy,j<2||j>3?slate:pitch,soot,tar,tar][i],{ends:[coal,coal]});m.wire([[92,96.6,309],[94,100,319],[94,100,360],[94,100,408],[90,97.4,418]],1.2,steel)
 m.tube([[96,71,324,3],[103,73,320,3.3],[105,79,318.6,3.5],[105,83.4,322.6,3.5],[105,84.6,329,3.5],[105,84.6,365,3.5],[105,84.6,399,3.5],[105,83,406,3.5],[104,77.4,409.4,3.4],[97,73,408,3]],(t,a)=>{return a<.17||a>.9?lemon:a<.5?yellow:amber},{n:10,k:3,axis:[0,1,0]})
 for(let i=0;i<3;i++){
  const a=[94,73,329+i*32.4],b=[132,43.6,339.6+i*32.4]
  const n=unit(diff(b,a)),u=unit(cross(n,[0,1,0])),v=cross(u,n),mouth=k=>seq(16,j=>along(along(along(b,n,.5),u,k*cos(tau*j/16)),v,k*sin(tau*j/16)))
  // Bare metal at the root, then gold, red and blue where the heat has been.
  const lit=(edge,shine,body,low)=>q=>q>PI||q<.35?low:q>2.4||q<.8?edge:q>1.8?shine:body
  m.turn((r,q,x)=>along(along(along(a,n,x),u,r*cos(q)),v,r*sin(q)),[[-6,10.4],[3.4,10.4],[4.4,8],[11,8],[23,8],[25,8.05],[27.6,8.1],[34,8.2],[45,8.4],[45.6,9],[49.4,9.1],[49.6,6.6]],
   [lit(coal,alloy,slate,soot),coal,lit(soot,alloy,slate,pitch),lit(amber,straw,yellow,pitch),lit(wine,lemon,amber,wine),lit(wine,flame,red,wine),lit(night,azure,blue,night),lit(navy,sky,blue,night),azure,lit(azure,ice,sky,blue),sky],{n:18})
  m.prism([mouth(6.8),mouth(6.6).map(p=>along(p,n,.3))],()=>ink+.5,{ends:[ink+.5,ink+.5]})
 }
 // The coupling between the engine and the bonnet.
 m.tube([[73,121,262,7.4],[74,122,284,7.4]],(t,a)=>a<.2||a>.82?silver:a<.4||a>.62?iron:pitch,{n:12,k:0,axis:[0,1,0]});m.tube([[74,122,283,10],[74,122,294,10]],(t,a)=>a<.2||a>.82?alloy:coal,{n:12,k:0,axis:[0,1,0]})
}

// The pod behind the engine, with an arrow on it, and the blade along the sill.
function sills(m){
 m.brick([60,99],[54,97],[420,520],{top:slate,wall:soot,edge:iron,under:tar},{b:3});m.brick([60,104],[52,60],[424,540],{top:coal,wall:pitch,edge:iron,under:tar},{b:1.6})
 const on=m.panel((s,y)=>[101+(97-y)*.1,y,s],[470,78],[1,0,0]),face=L([[434,526],[484,526],[493,535],[508,558],[443,558],[439,550]])
 m.slab(on,face,coal,{h:4,bevel:2,edge:(x,y)=>y>.3||x<-.5?iron:soot,rim:2,cell:16})
 const arrow=L([[454,539],[469.6,539],[469.6,532.6],[485,543],[469.6,553],[469.6,547.4],[454,547.4]].map(p=>[...p,1]));m.fill(on,inset(arrow,-2),ink,4.4,{cell:30});m.fill(on,arrow,yellow,4.8,{cell:30});m.stroke(on,L([[455,540.2],[471,540.2,1],[471,535.4,1],[482,542.6]]),1.2,lemon,5.1,{n:1})
 const top=rail([266,45],[275,45.6],[301,46],[309,41],[320,32],[330,24.6],[338,21.6],[450,21.6],[462,24.4],[478,37],[489,46],[497,49],[544,50.4]),slant=(s,y)=>s-(46-y)*(.36*(1-smooth(275,300,s))-.24*smooth(520,545,s))
 const stops=[275,288,300,305,309,315,320,325,330,334,338,352,380,410,436,450,456,462,470,478,484,489,493,497,512,528,545],ring=s=>{const t=top(s),low=t<34?lerp(27,t,smooth(24,34,t)):t;return [[98,low,t],[129,t+.8,t],[133.6,t-1,t],[136,17,17],[133,14.6,17],[98,14.6,17]].map(([x,y,k])=>[x,y,slant(s,k)])}
 m.prism(stops.map(ring),(j,i)=>i<1?(top(stops[j])<30?alloy:slate)+.5:i<2?pearl:i<3?pitch:i<4?slate:tar,{ends:[slate,slate]})
 m.wire(stops.map(s=>{const t=top(s);return [132.6,t+.2,slant(s,t)]}),1.7,pearl);m.wire(stops.map(s=>[136,17.4,slant(s,17)]),1,iron)
 m.wire([[133.8,44,275.4],[135,31,270.6],[136,18,265.4]],1,iron);m.wire([[133.8,48,545.8],[135,33,548.6],[136,18,552]],1,iron)
}

// The cabin: five lines round a teardrop, from the edge of the glass to the foot.
const loop=points=>{const d=[0];points.slice(1).forEach((p,i)=>d.push(d[i]+Math.hypot(p[0]-points[i][0],p[2]-points[i][2])));return rail(...points.map((p,i)=>[d[i]/d.at(-1),...p]))}
const loops=[
 [[0,163,408],[15,162.5,410],[32,160.5,417],[51,157.5,434],[62,156.5,452],[71.6,157,474],[75.4,160.5,497],[75.4,167,519],[72,177.6,541],[66.4,187,559],[58.6,194,577],[52,197.6,590],[49,198,600],[45.4,194.4,621],[38,189.8,640],[24,185.7,656],[11,183.8,663],[0,183.4,664.6]],
 [[0,160,402],[18,159.4,404],[36,157,412],[55,154,432],[66,152.8,452],[75.6,153.4,474],[79.4,156.5,497],[79.4,163,519],[76,173,541],[70.4,181.4,559],[63,188.4,577],[57.2,191.8,590],[54.4,192.4,602],[50.4,189,623],[42.8,184.2,644],[28,180,664.6],[13,177.8,673],[0,177.4,675]],
 [[0,159,393.5],[16,157,394.5],[30,152,399],[48,147,410],[70,144,433],[81,143.5,452],[89,144.5,474],[93.5,148,497],[95,153,515],[94,160,541],[88,165,565],[79,168,585],[71,168.4,603],[64,167.6,621],[58,166.6,640],[52,165,657],[45,163.5,669],[34,161,679],[18,159.5,686],[8,159.1,687.4],[0,159,687.6]],
 [[0,153,389.5],[18,150,391],[35,143,398],[55,137.5,411],[77.5,134.5,434],[88,134,452],[96,134.5,474],[100,137,497],[101.6,142,515],[99.6,150.5,541],[93.6,157,565],[84,161,585],[76,161.4,603],[68.6,160,621],[62,158,640],[55.6,155.6,657],[48,153.4,670],[37,151,680.5],[19,149.4,688],[8,149.1,689.4],[0,149,689.6]],
 [[0,148,391.5],[18,146,393],[34,139.6,400],[54,133.4,413],[76,130.6,435],[86,130.4,452],[94,130.8,474],[98,133,497],[99.6,138,515],[97,146,541],[91,152,565],[81.6,156,585],[73.6,155.6,603],[66.6,153,621],[59.6,149.6,640],[53.6,146,657],[46,142.4,669],[35,139,679],[18,137.4,685.5],[0,137,687.5]]
].map(loop)
const cabin=(u,v)=>run(loops.map(f=>f(u)),v)
const edge=rail(...[[408,0,163],[410,15,162.5],[417,32,160.5],[434,51,157.5],[452,62,156.5],[474,71.6,157],[497,75.4,160.5],[519,75.4,167],[541,72,177.6],[559,66.4,187],[577,58.6,194],[590,52,197.6],[600,49,198]])
const ridge=rail([408,164],[412,168],[418,174],[425,180],[440,189],[460,197],[480,203],[500,206],[520,207.4],[540,207.4],[560,206],[580,202.4],[600,198])
const canopy=(k,s)=>{const [x,y]=edge(s);return [x*k,y+(ridge(s)-y)*(1-abs(k)**2.5)**.52,s]}
function teardrop(m){
 const us=[...seq(9,i=>i*.012),...seq(27,i=>.12+i*.03),...seq(9,i=>.916+i*.0105)],vs=[0,.12,.25,.33,.42,.5,.58,.667,.75,.875,1],wide=us.map(u=>loops[2](u))
 m.loft([us.map(u=>{const [x,y,s]=loops[0](u);return [x*.94,y-6,s>600?s-5:s]}),...vs.map(v=>us.map(u=>cabin(u,v))),us.map(u=>{const [x,y,s]=loops[4](u);return [x*.84,y-3,lerp(s,540,.06)]}),us.map(u=>{const [,y,s]=loops[4](u);return [0,min(y,140)-6,lerp(s,540,.1)]})],(j,i)=>{
  const back=wide[i][2]>655,k=j-1;return k<0?tar+(wide[i][2]<440?.5:0):k<3?bright:k<5?blue:k<7?white:k<8?(back?royal:blue):k<9?(back?navy:deep):back?night:tar
 },{out:([x,y,s])=>[x,(y-150)*.6,(s-540)*.3]})
 const band=(v,w,mat,a=0,b=1,o)=>m.line({sides:both,at:(u,v,k)=>{const e=1e-3,p=clamp(u,e,1-e),n=unit(cross(diff(cabin(p+e,v),cabin(p-e,v)),diff(cabin(p,min(1,v+e)),cabin(p,max(0,v-e)))));return [along(cabin(u,v),n[1]*(v<.8?1:0)+n[0]*1<0?scale(n,-1):n,k),n[1]*(v<.8?1:0)+n[0]<0?scale(n,-1):n]}},seq(33,i=>[lerp(a,b,i/32),v]),w,mat,{n:1,lift:.8,...o})
 const near=seq(200,i=>i/200).find(u=>loops[0](u)[2]>556);band(.27,1.6,ink,near+.02,.93,{lift:1.5,taper:tips});
 // The edge of the glass catches light all round, and turns white behind.
 const rim=skin((u,v)=>{const [x,y,s]=cabin(min(u,2-u),v);return [u>1?-x:x,y,s]},340,36,[0,1.01],([x,y,s])=>[x,(y-150)*.6,(s-540)*.3]),strip=(a,b,lo,hi,mat,k)=>m.fill(rim,[...seq(41,i=>{const u=lerp(a,b,i/40);return [u*340,hi(u)*36]}),...seq(41,i=>{const u=lerp(b,a,i/40);return [u*340,lo(u)*36]})],mat,k,{cell:7})
 strip(0,1.003,()=>0,u=>lerp(.23,.1,smooth(near-.12,near+.04,u)),sky,.7);strip(near-.02,1.003,()=>.01,u=>.01+.17*smooth(near-.02,near+.13,u),white,1.1);strip(near+.05,.96,u=>.165-.03*smooth(.8,.96,u),u=>.19+.045*smooth(near+.05,near+.14,u)-.09*smooth(.78,.96,u),silver,1.1)
band(.65,2.6,silver,.06,.7,{lift:1,taper:tips})
 band(.02,3,ink,.055,.62,{taper:t=>min(1,8*(1-t))});band(.74,2,steel,.1,.46,{taper:tips});band(.49,1.4,sky,.52,.98,{taper:tips})
 // Its outline goes on below the tail, where it rests on the deck.
 const low=seq(200,i=>i/200).find(u=>loops[4](u)[2]>644);m.wire(seq(13,i=>{const [x,y,s]=cabin(lerp(low,1,i/12),1);return [x*1.03,y-.4,s+1.6]}),2.2)
 // The glass, and the dark well behind it.
 const ss=[408,409,410.5,413,417,422,428,436,446,458,470,484,498,512,526,540,554,566,577,588,594.6],ks=[0,.12,.24,.36,.48,.6,.7,.8,.88,.95,1]
 m.loft(ss.map(s=>ks.map(k=>canopy(k,s))),(j,i)=>(ss[j]>=577?blue:glass)+(ss[j]<424||ss[j]>=577&&ks[i]<.8?.5:0),{out:[0,1,0]})
 m.loft([[588,53,199],[600,49,197],[621,45,192],[640,37,187.4],[657,21,183],[664,0,181.4]].map(([s,x,y])=>seq(5,i=>[x*i/4,y,s])),ink,{out:[0,1,0]})
 const pane0=look(canopy,[0,1,20],[408,596,26],'side'),lay=(l,mat,k,o)=>m.fill(pane0,L(path(l,3)),mat,k,o)
 lay([[414,458],[424,449],[438,440],[458,430.6],[478,424],[498,419.6],[516,418],[540,419],[562,422.6],[578,427],[560,431.6],[542,439],[526,447],[510,455],[494,459.6],[474,461.6],[452,462],[430,461.6]],pane,1.4)
 lay([[430,461.6,1],[440,451],[456,441],[474,432],[494,425],[514,420.4],[534,419.6,1],[540,424,1],[516,428],[494,435],[476,444],[462,453],[452,462,1]],sheen,1.8)
 lay([[430,461.6,1],[440,451],[456,441],[474,432],[494,425],[514,420.4],[530,419.4,1],[512,423.4],[492,429],[474,437],[458,446.6],[444,457],[439,462,1]],mist,2.1)
 lay([[498,459],[520,449.6],[540,440],[560,431.6],[578,427.4,1],[556,427],[530,430],[506,438],[488,449],[478,461,1]],glass,1.8)
 // A spine over the glass opens into the white ring round the intake.
 const back=rail([400,17,159],[404,17,161.6],[408,16.6,165.4],[414,16,172],[428,13,184],[450,10,195.4],[480,8.4,205.4],[510,7.6,209.6],[540,8,210.4],[560,10,208.6],[580,13,204.6]),spine=[400,404,408,412,417,428,440,452,466,480,496,512,528,544,556,566].map(s=>{const [w,y]=back(s),low=s<409?157:canopy(min(1,w/max(2,edge(s)[0])),s)[1]-2;return [[-w-1,low,s],[-w*.8,y-1.4,s],[0,y,s],[w*.8,y-1.4,s],[w+1,low,s]]})
 m.prism(spine,(j,i)=>i>3?ink:i%3?(j<3?bright:blue):sky,{sides:once,ends:[sky,blue]})
 for(const k of both)m.wire(spine.slice(3,-4).map(r=>along(r[k>0?3:1],[0,1,0],.5)),.9,ice,{sides:once})
 const plan=look(canopy,[0,1,20],[408,600,26],'plan');m.fill(plan,path([[0,508,1],[8,509],[19,536],[31,554],[44,569],[53,576,1],[45,584],[35,598,1],[0,598,1]],3),blue,2,{step:7});m.stroke(plan,[[7.6,511],[18,535],[30,553],[43,568],[51,577]],2.2,sky,2.3,{taper:t=>min(1,8*t,5*(1-t))})
 m.stroke(plan,[[9.4,505],[20,531],[32,549],[45,564],[53,573]],2.6,ink,2.3,{taper:t=>min(1,8*t,5*(1-t))});m.fill(plan,path([[36,596,1],[41,589],[48.6,581],[57,575,1],[53,588],[51,596,1]],3),ink,1.6,{step:5})
}
// The intake behind the cabin: a hood with its mouth to the rear.
function intake(m){
 const top=rail([562,198,6],[566,203,14],[571,207.6,22],[576,211.6,29],[582,215,35],[590,217.2,40],[602,217.6,42.4],[615,215,41.6],[628,211,38.4],[640,205,33],[650,197.6,27],[658,190,20]),ss=[562,566,571,576,582,589,596,604,612,621,631,640,647,653,658]
 const arc=(s,k=1)=>{const [y,w]=top(s);return seq(17,i=>{const a=PI*i/16;return [w*k*cos(a),183+(y-183)*k*sin(a),s]})}
 m.loft([arc(562,.02),...ss.map(s=>arc(s)),arc(657.4,.84),arc(650,.78),arc(638,.02)],(j,i)=>{const k=abs(i-7.5);return j<4?slate:j<6?(k<4?alloy:iron):j<8?(k<5.5?steel:alloy):j<10?(k<4?iron:slate):j<13?(k<4?slate:coal):j<14?coal:j<16?pitch:tar},{sides:once,out:([x,y,s])=>[x,y-183,(s-610)*.6]})
 // A drawn line where it comes out of the blue.
 m.wire(seq(16,i=>{
  const a=PI*(.5-i/36);let s=562,p
  for(;s<600;s+=.5){const [y,w]=top(s);p=[w*cos(a),183+(y-183)*sin(a),s];const [x0]=edge(s);if(p[1]>canopy(min(1,p[0]/x0),s)[1])break}
  return along(p,[0,1,0],1)
 }).filter(p=>p[2]<600),1.7)
}

// The tail and haunches in one skin. Each row runs from the lower edge up over
// the shoulder and in below the cabin.
const quarter=[
 [[84,131,409],[83,131.6,409],[80,132,409],[75,132.6,409],[66,133,410]],[[88,127,420],[87,128.4,420],[84,130,420],[79,131.6,420],[70,133,420]],[[95,111,433],[94.6,116,432.6],[92,122,432],[86,128,430],[75,133,428]],[[100,103,443],[100,109,442.4],[97.6,117,441],[91,126,438],[78,133,436]],
 [[105,101.6,464],[104.6,108,462],[101,117,459],[94,126.6,455],[81,133,450]],[[109,101,486],[108.6,107.6,483],[104.6,117,479],[96,127,473],[82,133.6,464]],[[113,93,497],[112,102,494],[107.6,114,489],[98,126.4,482],[82,134,472]],[[120,73,515],[119.4,87,511],[114.6,106,505],[102,124,496],[83,135,484]],
 [[126,65,526],[126,81,521],[121,103,514],[106,123.6,504],[84,136.6,492]],[[132,63.6,538],[132,80,533],[127,103,524.6],[111,124.6,513],[85,138,500]],[[136,64,545.4],[136,80,541],[131,104,532],[114,126,520],[86,139.6,506]],[[138,92,548.6],[137.4,103,545],[131,118,539],[113,132.6,529],[87,142,516]],
 [[138,111,556.5],[136.6,120,552],[129,131,547],[109,140.6,539],[86,144.6,529]],[[138,127.2,569],[135.6,136.4,563],[125,146,558],[104,149,553],[84,148.6,549]],[[138,139.5,585],[134.6,147.6,580.6],[119,154.6,577.4],[94,154.6,575],[75,150,574]],[[137.6,147.3,603.8],[133.4,153.6,602],[114.6,158.8,600.4],[85,154.8,599],[61,144,598]],
 [[137.4,150,624],[133,155.4,624],[112,159.8,624],[80,153.6,624],[50,138.6,624]],[[138.4,147.3,644],[133.6,153,646],[112,157.6,647],[78,151,649],[48,137.4,650]],[[140,139.5,663],[135.6,146.4,668],[114,152,671],[78,146.4,675],[45,136,678]],[[142,130,676],[138.4,137,682],[118.6,143.4,686],[80,141,690.6],[50,134.4,696]],
 [[143.4,119,686],[140.6,125.6,692],[128,132,696.6],[108,134.4,699],[88,132.4,700]],[[144,108.6,693],[142.8,113.4,699],[136.4,119.6,704],[127.4,124,705.6],[116,128,703.6]],[[146.5,94.8,698.6],[146.4,97.4,705],[143,101.6,710],[137,106.4,711.6],[131,112,708.6]],[[148,78.8,701.7],[148.4,80,708],[144.6,82,712],[137,85.6,712.6],[129.6,91,709.4]],
 [[148,64,701.6],[148.2,63.6,707],[143.6,63,710.6],[134,63.6,711.4],[122.6,67,708.6]],[[146.6,51,699],[146.6,50,704],[142,48.6,706.8],[133.4,48.6,707],[123.6,51,705]],[[143,41.4,697],[142,41,700.6],[138.6,40.6,703],[133,40.6,703.4],[127.4,42,702]]
],keys=quarter.length-1,ribs=seq(5,k=>rail(...quarter.map((r,i)=>[i,...r[k]])))
const haunch=(c,t)=>run(ribs.map(f=>f(c)),t)
function quarters(m){
 const cs=seq(keys*3+1,i=>i/3),ts=[0,.08,.17,.25,.34,.42,.5,.6,.7,.8,.9,1]
 const rows=[cs.map(c=>{const [x,y,s]=haunch(c,0);return [x-15,y,s]}),...ts.map(t=>cs.map(c=>haunch(c,t))),cs.map(c=>{const [x,y,s]=haunch(c,1),k=smooth(15.4,18.4,c);return [x-2,y-9*(1-k),s-14*k]})].map(l=>[...l,(([x,y,s])=>[135+(x-135)*.5,y+3,s-9])(l.at(-1))])
 m.loft(rows,(j,i)=>{
  const c=cs[i];return c===keys?tar:j>9&&c>15.5&&c<21?(c<20?navy:shade)+(j>11?.5:0):j<1||j>11?tar:c<10?(j<7?blue:j<9?royal:navy):c<18?(j<3?royal:j<10?blue:navy):c<21?(j<3?royal:j<11?blue:royal):c<23?(j<4?royal:blue):deep
 },{out:([x,y,s])=>[x,(y-90)*.8,max(0,s-640)*1.6]})
 const own=skin(haunch,15,70,[0,keys],([x,y,s])=>[x,(y-90)*.8,max(0,s-640)*1.6]),mark=l=>l.map(([c,t,q])=>[c*15,t*70,q]),wide=(l,mat,k=.7,o)=>m.fill(own,mark(path(l,3)),mat,k,{cell:7.5,...o}),trail=(l,w,mat,k=1.1,o)=>m.stroke(own,mark(l),w,mat,k,o)
 const side=look(haunch,[0,keys,52],[0,1,16],'side'),fill=(l,mat,k,o)=>m.fill(side,L(path(l,3)),mat,k,o)
 fill([[414,489.6,1],[440,492],[470,492.6],[500,490.6],[530,484],[560,474.6,1],[546,487],[528,497.6],[506,503],[484,505],[460,503],[440,499.6],[424,494,1]],shade,.9)
 fill([[498,527,1],[512,522],[524,512],[534,498],[545,488,1],[556,480,1],[548,500],[543.6,524],[543,554,1],[526,554],[516,546]],royal,.9);fill([[506,536,1],[520,530],[532,518],[541,506,1],[541.6,530],[543,554,1],[526,554],[516,546]],deep,1.2)
 wide([[9.6,.3],[10.6,.26],[11.6,.2],[12.8,.17],[14,.17],[15.2,.19,1],[14.8,.3],[14,.4],[13,.44],[11.8,.46],[10.6,.44]],azure,1.5)
 m.stroke(side,L([[424,496],[430,504],[435,511],[441,515.4],[450,516.6],[468,516.8],[482,517.2],[490,520.4],[498,528],[508,540],[517,550],[525,553.8],[535,555],[545,555]]),2.6,sky,1.6,{taper:t=>min(1,4*t)})
 trail([[10.2,.2],[11.2,.15],[12.4,.13],[14,.12],[16,.12],[18,.12],[19.6,.14],[20.6,.2],[21.4,.27],[22.4,.32],[24,.32],[25.4,.3]],2.4,sky,1.9,{taper:tips});trail([[12.4,.46],[13.6,.45],[15,.44],[16.4,.44],[17.4,.43]],3,sky,1.9,{taper:tips})
 // From behind: broad light on the haunches and a bright line round the lamps.
 wide([[17.1,.9,1],[17.5,.78],[18.3,.68],[19.4,.61],[20.5,.55],[21.8,.48,1],[21.2,.66],[20.3,.8],[19.3,.88],[18.2,.91],[17.1,.9,1]],azure,.8);wide([[10.6,.6,1],[11.6,.62],[13,.64],[15,.65],[17,.62],[18.6,.54],[20,.42,1],[18.2,.44],[16,.45],[13.4,.47],[11.6,.52]],bright,.6);wide([[23.4,.04,1],[23.3,.3],[23.2,.55],[23.4,.8],[23.8,.96,1],[24.6,.97],[25.6,.97,1],[25.7,.5],[25.6,.04,1]],shade,.7)
 trail([[17.8,.97],[18.8,.95],[19.6,.93],[20.4,.92],[21.2,.92],[22,.93],[22.8,.93],[23.6,.93],[24.4,.93],[25,.94]],3.6,sky,1.3,{taper:t=>min(1,8*t,4*(1-t))})
 // The deck below the tail, down to the black panel.
 m.loft([600,640,670,690,697,700.6].map((s,j)=>[0,14,28,42,56,74,90].map(x=>[x,[136,136,136,136,135.4,128.6][j]-x*x*.0011,s-x*x*.0004])),(j,i)=>j<2?night:j<4?navy:i<4?shade:tar,{out:[0,1,.3]})
}

// The rear: a black panel with glowing hooks, then pipes in a bright frame.
function stern(m){
 const back=y=>706-max(0,64-y)*.46,on=m.panel((x,y)=>[x,y,back(y)],[60,100],[0,0,1])
 const shape=R([[629,797],[518,797],[500,802],[493,812],[492,826],[497,842],[506,856],[509,880],[507,922],[629,922]]),around=[...shape,...shape.slice(1,-1).reverse().map(([x,y])=>[-x,y])]
 m.prism([-18,-1].map(d=>around.map(([x,y])=>[x,d<-9?min(y,118):y,back(y)+d])),()=>tar,{sides:once,ends:[tar,tar]})
 const fill=(l,mat,k=.6,o)=>m.fill(on,R(path(l,3)),mat,k,{cell:22,...o}),draw=(l,w,mat,k=1,o)=>m.stroke(on,R(l),w,mat,k,{n:1,...o}),hard=l=>l.map(p=>[...p,1])
 fill([[629,801,1],[560,801,1],[530,802],[512,806],[504,812,1],[530,807.6],[560,806,1],[629,806,1]],slate,.6);draw([[629,802],[560,802],[530,803.4],[511,807.6]],1.6,iron,1);fill(hard([[629,806],[586,806],[590,812],[580,828],[570,832],[508,832],[518,850],[572,850],[588,843],[629,843]]),soot,.5)
 fill(hard([[629,812],[599,812],[594,819],[599,824],[629,824]]),ink,.8);draw([[629,818.6],[597,818.6]],2.4,pitch,1.1);fill(hard([[629,826],[590,826],[570,844],[578,848],[590,842],[629,842]]),pitch,.8)
 fill([[629,830,1],[601,830],[598.6,832],[598.6,837.6],[601,839.4,1],[629,839.4,1]],ink,1.1);fill(hard([[629,831.4],[601,831.4],[600,837.6],[629,837.6]]),coal,1.4)
 fill(hard([[514,834],[572,834],[582,828],[566,848],[520,848]]),ink,.8);draw([[516,840.6],[574,840.6]],1.8,pitch,1);draw([[509,834],[516,851.6],[572,851.6],[588,844.6],[629,844.6]],2.6,slate,1.3)
 // Lamps: a tube of light bent into a hook, in a red glow.
 const hook=[[579.6,814.4],[550,814.4],[519,814.4],[511,815.6],[507.6,819.8],[511,824],[519,825],[550,825],[574,825]]
 fill([[512,808.8,1],[588,808.8,1],[575.6,830.4,1],[512,830.4,1],[504,827.6],[500.4,819.6],[504,811.6]],wine,1.2,{cell:9});fill([[512,810,1],[585.6,810,1],[574.8,829.2,1],[512,829.2,1],[505,826.8],[501.8,819.6],[505,812.4]],red,1.5,{cell:9})
 m.stroke(on,R(hook),3.6,coral,1.9,{n:4});fill([[516,817.4,1],[580,817.4,1],[577.4,822,1],[516,822,1],[512.6,819.7]],wine,2.1,{cell:9});draw([[517,819.7],[578,819.7]],1.7,ink,2.4)
 // The frame, its fins and three pipes.
 fill(hard([[629,864],[592,864],[580,870],[540,870],[534,873],[508,908],[514,922],[629,922]]),ink,.9);fill(hard([[566,880],[540,874],[516,908],[520,918],[560,916]]),soot,1.1);fill(hard([[629,872],[588,872],[580,898],[586,908],[629,908]]),soot,1.1);draw([[588,908],[629,908]],2,pitch,1.4)
 const frame=[[496,918],[531,869],[538,866.4],[578,866.4],[590,860.4],[629,860.4]];m.tube(R(frame).map(([x,y],i)=>[x,y,back(y)+[2,5,6,6.4,7,7][i],2.9]),(t,a)=>a<.16||a>.76?pearl:a>.5?silver:slate,{n:10,k:0,axis:[0,1,0]})
 m.prism([R([[565.6,874.6],[572.6,874.6],[568.4,919],[560.6,919]]),R([[566,874.6],[572.2,874.6],[567.8,919],[561.2,919]])].map((l,k)=>l.map(([x,y])=>[x,y,back(y)+(k?6:-2)])),()=>slate,{ends:[slate,alloy]})
 m.prism([128,146].map(x=>[[x,58,668],[x,58,697],[x,44,692],[x,32,684],[x,22,674],[x,18,664]]),()=>tar,{ends:[tar,tar]})
 for(const x of [0,26.2]){const f=(r,a,s)=>[x+r*cos(a),48.4+r*sin(a),s],o={n:22,sides:x?both:once,bare:j=>j>2};m.turn(f,[[692,11],[706,11.4],[708.2,10.6],[708.4,9],[706.6,8],[699.4,7.6],[699.4,.1]],[iron,silver,pearl,silver,soot,ink],o)}
}

// The dark body between the wheels, and the wells round them.
function floor(m){
 const box=(x,lo,hi,a,b)=>m.brick([-x,x],[lo,hi],[a,b],{top:ink,wall:ink},{b:.5,sides:once})
 box(88,18,96,132,292);box(98,20,100,252,300);box(74,18,120,270,440);box(92,16,64,290,430);box(84,18,128,420,560);box(96,20,64,546,674);box(96,64,120,546,690);box(68,96,137,372,414);box(66,90,109,232,300);box(66,100,118,254,300)
 axles.forEach((c,q)=>{for(const k of both){const n=[0,0,0],r=arches[q]+1,v=seq(28,i=>m.add([98,max(16,hubs[q]+r*sin(tau*i/28)),c+r*cos(tau*i/28)],n,ink,k));for(let i=2;i<28;i++)m.indices.push(v[0],v[i-1],v[i])}})
}

// Wheels: six flat spokes, deep in a bright rim. SPAN is the outside of the tyre.
const span=[160,163],spun=(q,s)=>(r,a,x)=>[span[q]-160+x,hubs[q]+r*sin(a),s-r*cos(a)]
function wheel(side,q,detail){
 const m=new Rod(),R=radii[q],n=detail?48:24,sides=[side],P=spun(q,axles[q]),E=R-14.4,gleam=a=>{const c=cos(a-1.9);return c>.45?white:c>-.5?pearl:silver}
 m.turn(P,[[101,3],[101,R-14],[104,R-5],[111,R-.6],[128,R],[144,R-1.2],[152,R-4],[157.4,R-8.4],[160,R-12.8],[159,R-13.6],[160.4,E],[160.4,E-4.6],[158.6,E-6.4],[152,E-7.2],[150,E-9],[148,E-11.6],[134,E-12.4],[134,3]],
  [ink,pitch,pitch,soot,soot,pitch,coal,a=>cos(a-1.9)>.1?slate:coal,coal,ink,gleam,steel,ink,alloy,slate,iron,ink],{n,sides,bare:()=>true})
 const dish=m.panel((u,v)=>{const r=Math.hypot(u,v);return [span[q]-17+7*min(1,r/E)**1.5,hubs[q]+v,axles[q]-u]},[0,0],[1,0,0],sides,.3),o={sides,cell:detail?18:80,step:80},end=E-6.6
 for(let i=0;i<6;i++){
  const a=tau*(i/6+.25),turn=(r,d)=>[r*cos(a)-d*sin(a),r*sin(a)+d*cos(a)],bar=(w0,w1,a0=8,a1=end)=>[turn(a0,-w0),turn(a1,-w1),turn(a1,w1),turn(a0,w0)]
  if(detail){m.slab(dish,bar(4.6,6.8),steel,{h:3.4,rim:0,wall:pitch+.5,...o});m.art(dish,[turn(14,2.4),turn(end-.4,4.4),turn(end-.4,6.7),turn(14,4.5)],silver,3.7,o);m.art(dish,[turn(14,-3.4),turn(end-.4,-5.2),turn(end-.4,-6.7),turn(14,-4.5)],iron,3.7,o)}else m.art(dish,bar(4.6,6.8),steel,3,o)
 }
 const f=(r,a,x)=>[span[q]-160+x,hubs[q]+r*sin(a),axles[q]-r*cos(a)];m.turn(f,[[141,17],[148,17],[150,15.6],[150.4,12.6],[150,10.4],[153,10],[153.6,7.4],[152.6,6.8],[152.6,.1]],[slate,alloy,iron,ink,slate,silver,steel,alloy],{n:detail?26:12,sides,bare:()=>true})
 return m.finish()
}
// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(side,q){
 const m=new Rod(),R=radii[q]
 m.turn(spun(q,axles[q]),[[101,.1],[101,R-14],[104,R-5],[111,R-.6],[128,R],[144,R-1.2],[152,R-4],[157.4,R-8.4],[160,R-12.8],[160,.1]],seq(9,()=>pitch),{n:44,sides:[side]})
 return m.finish()
}

function createHotrod(){
 const shell=new Rod(),nose=new Rod(),rump=new Rod(),lid=new Rod(),under=new Rod(),wheels=[]
 fenders(shell);valley(shell);engine(shell);sills(shell);teardrop(shell);intake(shell);quarters(shell);bonnet(lid,nose);pod(lid);valance(nose);stern(rump);floor(under)
 for(const q of [0,1])for(const k of both){
  const [x,y,z]=place([k*130,hubs[q],axles[q]])
  wheels.push({x,y,z,front:!q,mesh:wheel(k,q,true),low:wheel(k,q,false),line:drum(k,q)})
 }
 return {name:'blue hot rod',ultimate:'missile',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:lid.finish(),belly:under.finish(),wheels,paints,ink:[.03,.004],pipes:[[0,.32,-2.2],[.173,.32,-2.2]],height:1.45,half:[1.08,2.2],saddle:-.75,streaks:['#1482ff','#ffd21e']}
}

return {createHotrod,Rod,look,tips,pill}
})();
