'use strict'

modules.graphite=(()=>{
const {seq,unit,lerp,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {Raider,inset}=modules.raider

// The graphite sports car: a long bonnet, a black folding roof and wide
// haunches over red brakes. It is traced from side, front, rear and plan
// drawings: X from the centreline, Y above the road, S from nose to tail, all
// in pixels of the side drawing. Every tone is the drawings' own and flat.
const ink=0,pearl=1,hi=2,light=3,silver=4,soft=5,mid=6,base=7,dusk=8,dark=9,deep=10,roof=11,roofLow=12,band=13,glass=14,pane=15,sheen=16,coal=17,slat=18,
 white=19,ice=20,red=21,redHi=22,wine=23,blood=24,rubber=25,tread=26,wall=27,rim=28,alloy=29,alloyLow=30,barrel=31,discs=32,crimson=33,trim=34,gloss=35
const paints=[
 [5,5,6],[203,203,206],[186,186,189],[174,173,176],[158,157,160],[142,141,144],[123,122,126],[109,108,111],[92,91,94],[78,78,80],[68,68,70],[46,46,47],[38,38,39],[60,60,61],[20,20,21],[28,28,29],[43,43,44],[13,13,14],[36,36,37],
 [248,250,250],[214,228,226],[226,30,24],[250,98,94],[116,8,10],[62,12,14],[27,27,28],[34,34,35],[46,46,47],[208,208,210],[156,156,158],[106,106,108],[50,50,52],[30,30,31],[172,12,10],[96,96,98],[218,218,220]
].map(c=>[...c,8])
const size=.0065,axles=[210,618.5],hubs=[60.5,63.5],arches=[66,70]
const place=([x,y,s])=>[x*size,y*size,(386-s)*size]

// The shoulder line, from the middle of the nose round the flank to the lip of
// the tail: X, S and Y, then how far the body swells out below it, the height
// where it is widest and how far it tucks in again at the road.
const line=[
 [0,41,75,0,75,3],[20,42,75.4,0,75.4,3],[38,45,76.4,0,76.4,3],[56,50,78.2,0,78.2,3],[75,58.5,81,0,81,3],[91,68,84.5,0,84.5,3],[105,79,88.5,.3,86,3],[122,94,95,1,89,4],[134.5,111,103,2,92,5],[142,129,112,3.2,95,5],[145.5,145,120,4.6,98,5],
 [147,162,129,6,100,5],[147.4,180,134.5,7.2,102,5],[147.4,197,136.5,7.8,104,5],[147,214,136.5,7.8,105,5],[145.6,249,133.5,6.4,107,6],[144.4,284,129.5,5,110,8],[143.4,319,126.5,4.6,112,9],[143,360,125,4.2,112,10],[142.8,405,125,4.2,112,10],[142.8,458,127,4.6,112,10],
 [143.4,492,130,5,112,9],[144.6,510,133,5.6,112,8],[146.2,527,137,6.4,112,7],[147.6,544,141.5,7.4,112,7],[147.8,562,145,9.4,111,7],[147.6,579,147.4,10.6,110,7],[147.4,597,148.6,11,110,8],[147,614,149,11.2,110,9],[145.6,631,149,11.6,110,10],[143,649,149,12,110,11],
 [142,665,149.6,13,110,11],[136,681,151,14,110,9],[121,694.6,152.6,14.4,110,7],[92,703,154,14,110,5],[50,708.8,155,13,110,3],[0,711.5,155.4,12.4,110,2]
]
const reach=[0];for(let i=1;i<line.length;i++)reach.push(reach[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]))
const curve=rail(...line.map((r,i)=>[reach[i],...r])),N=900,whole=reach.at(-1)
const table=seq(N+1,i=>curve(whole*i/N)).map((r,i,all)=>{const a=all[max(0,i-1)],b=all[min(N,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [...r,i?(b[1]-a[1])/l:0,i?i===N?0:(a[0]-b[0])/l:-1]})
table[N][6]=0;table[N][7]=1
const at=u=>{const x=clamp(u/whole*N,0,N-1e-6),i=Math.floor(x),a=table[i],b=table[i+1],f=x-i;return a.map((v,k)=>v+(b[k]-v)*f)}
// Where a rising column of the table meets a value, between two rows.
const seek=(f,v,lo=0,hi=N)=>{while(hi-lo>1){const m=(lo+hi)>>1;if(f(table[m])<v)lo=m;else hi=m}const a=f(table[lo]),b=f(table[hi]);return whole/N*(lo+clamp((v-a)/(b-a||1),0,1))}
const abreast=s=>seek(r=>r[1],s)
// Under the shoulder line: the chin at the front, the flank, and at the back
// the hollow below the lip and the bumper behind it.
const chin=rail([0,0],[6,-2],[13,-5],[24,-7],[45,-8],[75,-8]),stern=rail([0,0],[2,-.5],[6,-.8],[12,-.2],[19,2.4],[27,7],[36,11],[46,12.4],[60,12.6],[72,13],[100,13.6],[116,12],[130,6]),ease=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function low(u,y){
 const [x,s,top,swell,wide,tuck,nx,ns]=at(u)
 let o=y>wide?swell*(1-((y-wide)/max(.5,top-wide))**2):swell-tuck*((wide-y)/wide)**1.6
 const n=1-ease(48,112,s),t=ease(664,702,s)
 if(n)o=lerp(o,chin(top-y),n)
 if(t)o=lerp(o,stern(top-y)*swell/12.4,t)
 return [x+nx*o,y,s+ns*o]
}
// Over it: the crest of the fenders and haunches, and the middle of the car.
const crest=rail([41,0,75],[43.5,16,77],[50,30,84],[60,45,91.6],[73,59,99],[86,73,108],[101,86,117],[116,97,125],[132,107,131.8],[145,112,136.5],[162,115,141.2],[180,116,145],[200,115.5,147.6],[214,115,148.4],[240,115,148.8],[270,116,148.6],[300,117,148.6],[340,118,148.6],[400,118.5,149],[450,118.5,151.5],[490,117.5,154.6],[521,115.5,158],[549,113,162],[576,110,166],[600,107,167.4],[621,104,167.6],[640,99,166],[655,93,163],[670,84,160],[684,73,157.8],[694,61,156.8],[702,45,156.2],[708,26,155.8],[711.5,0,155.4])
const middle=rail([41,75],[43.5,79],[46,83],[54,90],[62,96],[70,102],[78,107],[86,112],[94,117],[102,121.5],[110,125],[118,128.4],[126,131.4],[134,134],[150,138.4],[166,141.6],[190,145.4],[214,147.4],[254,148.6],[340,148.6],[600,164],[636,164],[655,161.5],[672,158.6],[690,156],[700,155.4],[711.5,155.4])
const dip=rail([41,0],[90,0],[130,1.5],[180,3],[240,2.4],[300,0],[600,0],[640,2],[690,.6],[711.5,0])
function shoulder(s){
 const [xc,yc]=crest(s),[x,,y,swell,wide]=at(abreast(s)),L=max(.01,x-xc)*1.25,M=max(.01,yc-y)*1.35,k=2*swell/max(4,y-wide)
 return t=>{const u=t*t,w=u*t,p=1-3*u+2*w,q=1-p,a=t-2*u+w,b=w-u;return [xc*p+x*q+L*a+k*M*b,yc*p+y*q-L*.06*a-M*b,s]}
}
const find=(f,v)=>{let a=0,b=1;for(let i=0;i<16;i++){const m=(a+b)/2;if(f(m)<v)a=m;else b=m}return (a+b)/2}
// Height of the bonnet, the shoulders and the deck, seen from above.
function over(x,s){
 const k=abs(x),[xc,yc]=crest(s)
 if(k<=xc){const c=middle(s),q=k/max(.01,xc);return [x,c+(yc-c)*q*q*(3-2*q)-dip(s)*sin(PI*q)**2,s]}
 const f=shoulder(s),p=f(find(t=>f(t)[0],k));return [x,p[1],s]
}
const upon=(s,y)=>{const f=shoulder(s);return f(find(t=>-f(t)[1],-y))}
// The body from the side, the front and the back.
const level=(s,y)=>{let a=s;for(let i=0;i<8;i++)a+=.8*(s-low(abreast(a),y)[2]);return abreast(a)}
const beside=(s,y)=>y>at(abreast(s))[2]?upon(s,y):low(level(s,y),y)
const fore=seek(r=>r[1],205),aft=seek(r=>r[1],590)
const ahead=(x,y)=>{
 const k=abs(x);let lo=0,hi=1
 const u=seek(r=>r[0],k,0,Math.round(fore/whole*N)),r=at(u)
 if(y>r[2]){const p=over(k,41+find(t=>over(k,max(r[1],41+t*230))[1],y)*230);return [x,p[1],p[2]]}
 const f=t=>low(t*fore,y)[0],p=low(find(f,k)*fore,y);return [x,y,p[2]]
}
const behind=(x,y)=>{
 const k=abs(x),f=t=>-low(lerp(aft,whole,t),y)[0],p=low(lerp(aft,whole,find(f,-k)),min(y,155.4));return [x,y,p[2]]
}

// The cabin. Its widest line over the windows, its foot on the body, and the
// middle of the windscreen, roof and rear window.
const eave=rail([296,0,149],[296.3,10,149],[297.2,20,149],[299,31,149],[303,48,149],[311,70,149.2],[325,93,149.6],[337,105,150.6],[345,102,157],[360,95.5,167.6],[375,88.6,177.4],[390,82.4,186],[402,78.6,190],[415,78.4,191],[440,79.4,190.6],[480,81.6,187],[512,83,181.6],[540,84,175.4],[565,84.6,170.6],[580,84.4,168.4],[600,83.4,166.8],[621,79.4,165.6],[627.4,64,164.8],[632.8,40,164.3],[635.2,20,164],[635.8,10,164],[636,0,164])
const foot=rail([296,0,148.6],[296.3,10,148.6],[297.2,20,148.6],[299,31,148.6],[303,48,148.6],[311,70,148.6],[325,93,148.6],[337,106,148.6],[350,111.6,148.6],[400,113,149],[450,113,151.4],[490,112,154.6],[521,109.6,157.8],[549,103,162.2],[576,95,166],[600,87,167],[621,79.6,165.4],[627.4,64,164.6],[632.8,40,164.2],[635.2,20,164],[635.8,10,164],[636,0,164])
const ridge=rail([296,149],[302,152.4],[310,157],[318,161.8],[326,166.2],[342,175],[358,183.6],[374,191],[390,198],[406,203],[422,206],[438,207.2],[462,207.6],[478,205.6],[494,203],[510,199.6],[526,195.4],[542,189.4],[558,182.4],[574,174.8],[590,168],[600,166.4],[620,165],[636,164])
const vault=(x,s)=>{const [w,y]=eave(s),k=min(1,abs(x)/max(.01,w));return [x,y+(ridge(s)-y)*(1-k**3.1),s]}
const window=(s,y)=>{const [a,b]=foot(s),[c,d]=eave(s),k=clamp((y-b)/max(1,d-b),-.1,1);return y>d?[c*(1-clamp((y-d)/max(.5,ridge(s)-d),0,1))**(1/3.1),y,s]:[lerp(a,c,k)+4*sin(PI*clamp(k,0,1)),y,s]}

// Both halves meet in the middle, so nothing there may lean to one side. The
// skin comes to a point at the nose and tail, which face up and outward.
class Coupe extends Raider{
 constructor(){super(place)}
 add(p,n,m,s){return super.add(p,abs(p[0])>1e-4?n:m%1||abs(n[1])+abs(n[2])>.01?unit([0,n[1],n[2]]):p[2]<386?[0,.53,-.85]:[0,1,0],m,s)}
}

// Where the light upper half of the flanks and bumpers meets the dark lower one.
const shade=rail([41,73],[58,74.5],[75,76],[95,80],[115,86],[132,92],[150,98],[210,100],[276,92],[322,99],[332,95],[400,100.5],[460,104],[520,107.5],[560,117],[620,116],[690,104],[705,107],[711.5,110])
function body(m){
 // One skin from the sills to the middle of the car, so that its outline is
 // closed. The wheels cut their arches out of its lower edge.
 const cols=[],put=(s,y)=>cols.push([level(s,y),()=>y]),front=abreast(143.8)
 for(let i=0;i<=30;i++)cols.push([front*i/30,()=>24])
 const round=k=>{const c=axles[k],r=arches[k],n=26;for(let i=0;i<=n;i++){const a=PI*i/n;put(c-r*cos(a),max(k?26:16,hubs[k]+r*sin(a)))}}
 round(0);for(let i=0;i<=22;i++)put(lerp(276.4,548,i/22),20);round(1);for(let i=0;i<=14;i++)cols.push([lerp(level(689,26),whole,i/14),()=>lerp(24,36,i/14)])
 // The first row is a hem behind the lower edge, which closes the outline there.
 const rows=[cols.map(([u,b])=>{const [x,y,s]=low(u,b()),r=at(u);return [max(0,x-12*r[6]),y,s-12*r[7]]})]
 for(let j=0;j<=14;j++)rows.push(cols.map(([u,b])=>{const [,s,top]=at(u),y=b(),mid=clamp(shade(s),y,top);return low(u,j<=6?lerp(y,mid,j/6):lerp(mid,top-(j===14?0:.01),(j-6)/8))}))
 for(let j=1;j<=10;j++)rows.push(cols.map(([u],i)=>{const [,s,y]=at(u);return i&&i<cols.length-1?shoulder(s)(1-j/10):[0,y,s]}))
 for(let j=1;j<=14;j++)rows.push(cols.map(([u])=>{
  const [,s]=at(u),[xc,yc]=crest(s),inside=s>296&&s<636?max(0,foot(s)[0]-3):0,x=lerp(xc,min(xc,inside),j/14)
  return inside?[x,lerp(yc,min(yc,foot(s)[1]+.4),j/14),s]:over(x,s)
 }))
 m.loft(rows,(j,i)=>j<1?coal:j<7?dark:j<15&&at(cols[i][0])[1]<150&&rows[j+1][i][1]<109?dusk:base,{out:([x,y,s])=>[x,(y-90)*1.2,(s-386)*.4]})
 // The arches close into the dark.
 for(const k of [0,1]){
  const e=seq(33,i=>{const a=PI*i/32;return beside(axles[k]-arches[k]*cos(a),max(k?26:16,hubs[k]+arches[k]*sin(a)))})
  for(const side of both)m.stitch(e.map(([x,y,s])=>[[x-11.6,y,s],[x-52,y,s]].map(p=>m.add(p,[0,0,0],ink,side))))
 }
}

// Paint on the flanks, all of it from the side drawing.
function flanks(m){
 const on=m.panel(beside,[400,100],[1,0,0]),fill=(l,mat,k=.9,o)=>m.art(on,path(l,3),mat,k,{cell:8,step:5,...o}),draw=(l,w,mat,o)=>m.line(on,l,w,mat,{n:3,lift:1.4,...o})
 const arc=(q,r,a,b,n=20)=>seq(n+1,i=>{const w=lerp(a,b,i/n)*PI/180;return [axles[q]-r*cos(w),hubs[q]+r*sin(w)]}),fade=t=>min(1,5*t,5*(1-t))
 // The fender: light on its shoulder, running out along the crease in the door.
 fill([[150,109.6],[158,116],[166,122.5],[180,130.5],[195,136],[215,139.6],[235,139.8],[260,137],[290,132.6],[320,127],[345,123.6],[380,121.4],[405,121.8],[425,123],[450,125],[470,126.4,1],[450,124.4],[400,120.4],[330,114.4],[276,110.4,1],...arc(0,71,136,44,18).map(p=>[...p,1]),[158,109.6,1]],silver)
 fill([[184,133.2,1],[195,136],[206,138.8],[215,139.6],[235,139.8],[260,137],[290,132.6],[320,127],[345,123.6],[380,121.4],[405,121.8],[425,123],[450,125],[470,126.4,1],[450,124.4],[400,120.4],[330,114.4],[291,112,1],[263,121],[249,121.6,1],[236,127.4],[222,131],[206,131.2],[194,131.4]],light,1.15)
 fill([[249,121.6],[263,121],[291,112,1],[276,110.4,1],[262.4,110.6,1],[256.4,116,1]],mid,1.4)
 fill([[255,144],[290,142.6],[326,139.6],[330,134],[326,127.6,1],[312,130.4],[290,135.6]],dusk,.6)
 // The door: a shadow under the crease and a second light along its foot.
 fill([[329,113.6],[400,119.4],[450,124],[470,126.2,1],[440,120.4],[400,114.8],[360,109.4],[331,104.8,1]],barrel,.6)
 draw([[329,113.4],[370,117],[410,120.2],[445,123.4],[468,126]],2.4,ink,{taper:t=>1-t})
 draw([[277,111],[300,112.6],[330,115.2],[370,118.6],[410,121.6],[440,124.2],[462,126.2]],1.7,pearl,{taper:t=>min(1,2.4*(1-t))})
 fill([[329,49.6],[331,56.4],[345,60],[380,66.5],[420,72.5],[460,78],[490,81],[512,81.6,1],[516,77.4,1],[505,75.4],[470,71],[430,65.5],[390,59.5],[350,53]],silver)
 draw([[329,50],[350,53.4],[390,59.8],[430,65.8],[470,71.4],[503,75.6]],1.5,pearl)
 fill([[341,148],[341,143],[362,141.6],[400,142],[450,143],[500,143.6],[513,142],[523,140],[526,139],[522,147],[514,154.8,1],[490,153.4],[450,150.4],[400,148]],light,.6)
 fill([[362,139.6],[384,139.6],[394,135],[398,131.4],[394,128.4],[380,127],[366,130.4]],dusk,.6)
 // The haunch: three bands of light over the rear wheel, and one behind it.
 fill([[516,153],[540,154.4],[570,155.6],[600,156],[625,155],[645,152.4],[667,147],[690,139],[702,131,1],[708,119],[700,115.6],[686,116.6],[676,118.8,1],...arc(1,77,130,96,12).map(p=>[...p,1]),[600,146],[570,144],[530,143.6]],silver,.5)
 fill([[508,143.4],[530,144],[555,145],[580,147],[600,147.6],[612,146.6],[622,141.4,1],...arc(1,77,88,62,6).map(p=>[...p,1]),[566,134],[550,133.6],[538,136],[528,139.4]],hi,1.2)
 fill([[528,151],[560,157.4],[600,160.6],[640,158],[668,152.6],[690,146],[690,139],[667,147],[645,152.4],[625,155],[600,156],[570,155.6],[540,154.4]],mid,1.05)
 // Lips of the wheel arches.
 for(const [q,a,b,r] of [[0,18,166,5],[1,14,166,7]])m.art(on,[...arc(q,arches[q]+.4,a,b,26),...seq(27,i=>arc(q,arches[q]+.4+r*min(1,i/7,(26-i)/7),lerp(b,a,i/26),0,1)[0])],deep,1.1,{cell:7,step:7})
 draw(arc(0,71.2,34,142,20),2,pearl,{n:1,lift:1.3,taper:fade});draw(arc(1,77.2,32,142,22),2.2,pearl,{n:1,lift:1.3,taper:fade})
 // Shut lines, the gill behind the front wheel and the scoop ahead of the rear.
 draw([[112,108],[131,108.4],[148,109],[160,108.7]],1.3);draw([[551,107.4],[536,105.4],[522,101.6]],1.3)
 fill([[277,110],[300,112],[328,114.2,1],[328.6,106,1],[322,107.4],[319,103],[313,101.8],[288,101.4],[281,103.2]],ink,1)
 fill([[281,105.4],[300,106.2],[319.4,108,1],[319.6,105.2],[300,103.6],[287,103]],hi,1.3);draw([[284,105.6],[300,106.4],[318,107.8]],1.2,white,{lift:1.6})
 draw([[341,148.4],[340.6,143.6],[333,136],[328,128],[329,116]],1.5);draw([[327.4,113],[326.8,90],[326.6,54]],3.4,ink,{lift:1.4});draw([[327.6,58],[329.6,48],[334,43],[342,41.6],[360,43.4],[400,49],[420,52],[450,56.8],[470,60.2],[484,63],[492,66],[499,72],[505,80],[518,99],[526,113],[529,126],[528,138],[522,148],[513.6,155.4]],1.5)
 draw([[278,33],[300,40],[318,48],[326,52.6]],1.6);draw([[277,33],[300,35.4],[350,40.2],[400,46.4],[450,54],[490,60.6],[503,63.4],[513,67.4],[522,74.6],[530,84.4],[537,95],[543,104]],2,hi)
 fill([[519.6,99.4],[530,101.6],[542.4,104.4,1],[536,95],[529,84.8],[521,75.2],[512,68.4],[502,63.8],[490,62.4,1],[499,70],[505,75.8],[516,77.4,1],[512,82,1]],ink,.8);fill([[521,97.6],[526.6,98.4],[518,83.6],[514,82.4]],slat,1.1);fill([[494,64.4],[503,66.4],[511,71.6],[505,74.6]],pane,1.1)
 fill([[284,20],[300,25],[318,31],[350,34.4],[400,38.4],[450,42.4],[480,44],[500,43],[520,38.4],[540,32.8],[548,31.6,1],[548,20.6,1]],ink,.8)
 draw([[668,133],[680,138.4],[694,143.6]],1.4,dark)
 // The spine of light where fenders, doors and haunches turn over.
 const top=m.panel(over,[60,200],[0,1,0])
 m.art(top,path([[92,116],[110,140],[127,172],[139,200,1],[141,225],[139,255],[133,285],[122,316,1],[126,285],[128,255],[127,225],[122,196],[108,158]],3),silver,1.2,{cell:8,step:8});m.art(top,path([[127,512],[133,545],[139,580],[140,612],[136,640],[126,664],[113,682],[97,698,1],[107,680],[116,662],[123,640],[127,615],[127,585],[125,550]],3),light,1.3,{cell:8,step:9})
}

// Bonnet, cowl and deck, from the plan.
function lids(m,back){
 const on=m.panel(over,[60,200],[0,1,0]),fill=(l,mat,k=.5,o)=>m.art(on,path(l,3),mat,k,{cell:8,step:9,...o}),draw=(l,w,mat,o)=>m.line(on,l,w,mat,{n:3,lift:1.1,...o})
 // Two beams on each side of the bonnet, with a vent between them.
 fill([[20.6,98],[22.4,130],[24,170],[25.4,220],[27,280.6,1],[40,283,1],[36.4,226],[33,180],[29,140]],light,.7);draw([[36.6,228],[39.8,282.4]],1.5,ink,{taper:t=>min(1,2*t)})
 fill([[26,99],[36,120],[48,146],[59,170],[70,200],[81,232],[93,266],[104,298],[108,310,1],[111,310,1],[108,282],[102,250],[95,220],[86,190],[74,160],[61,133],[46,112],[31,99,1]],light,.7)
 draw([[27,101],[36,120],[48,146],[59,170],[70,200],[81,232],[93,266],[104,298]],1.4,pearl,{taper:t=>min(1,4*t,3*(1-t))})
 fill([[67,239],[76,232],[95,280],[103,302,1],[88,280]],dusk,.6)
 const vent=[[29,137],[36,143],[44,152],[51,163],[58,178],[63.4,198],[66,220],[66,234],[63,238.4],[50,230],[36,224.4],[33,182],[29,142]]
 fill(vent,ink,1);for(const [a,b,c,d] of [[33,152,43,159],[34,166,51,176],[35,180,56,191],[36,195,60,207],[38,210,62,224]])draw([[a,b],[c,d]],2,slat,{lift:1.3,n:1})
 draw([[0,92.4],[12,92.6],[21,93.8],[30,97],[40,101],[50,107],[60,115],[70,126],[80,140],[88,155],[95,172],[101,190],[105,208],[108,225],[110,250],[111,280],[113,318]],1.3,barrel,{taper:t=>min(1,4*(1-t)+.4)})
 // The black cowl at the foot of the windscreen.
 fill([[0,277],[45,280.6],[72,287.6],[100,302],[113,320],[115,338,1],[104,338],[93,326],[70,312],[48,304],[20,298.4],[0,297.6,1]],ink,1);draw([[0,289.6],[44,292.6],[70,299.6],[92,314],[104,328]],2.6,band,{lift:1.3})
 // The deck behind the cabin falls to a vent, in a ring of light.
 const deck=back.panel(over,[60,650],[0,1,0]),lay=(l,mat,k,o)=>back.art(deck,path(l,3),mat,k,{cell:8,step:8,...o}),edge=[[81,621],[73,645],[63,668],[51,685],[41,691],[30,694],[14,695.4],[0,695.6]]
 lay([...edge.map((p,i)=>i===6?[...p,1]:p),[0,628,1]],dusk,.5)
 lay([[107,556],[102.6,580],[98,602],[92,624],[84,645],[74,664],[63,682],[51,694],[36,701.4],[0,704,1],...[...edge].reverse(),[88.6,602],[95,578]],light,.6)
 lay([[0,670],[36,669],[60,667,1],[62,669.4],[50.6,684],[41,689.6],[30,692.4],[0,694,1]],ink,.8);lay([[0,675],[34,674.4],[50,673],[44,684],[32,688.4],[0,690,1]],coal,1)
 back.line(deck,edge,2.2,ink,{n:3,lift:1.2});back.line(deck,edge.map(([x,s],i)=>[x+(i<6?2.4:0),s+(i<3?1:2.2)]),1.6,pearl,{n:3,lift:1.1})
}

// The nose, from the front. Its drawing sits lower on the road than the side.
const lower=rail([0,8],[5,15],[13,21.5],[20,28],[30,36.5],[57,61.5],[74.5,77],[92,93.5],[133,134.5],[150,149.5]),A=l=>l.map(([x,y,c])=>[x-max(0,x-112)*.12*clamp((66-y)/20,0,1),lower(y),c])
function face(m){
 const on=m.panel(ahead,[60,60],[0,.2,-1]),fill=(l,mat,k=.5,o)=>m.art(on,A(path(l,3)),mat,k,{cell:7,step:7,...o}),draw=(l,w,mat,o)=>m.line(on,A(l),w,mat,{n:3,lift:1.2,...o})
 const crease=[[149.4,111],[148,104],[146,99],[143,95],[138,91.5],[130,89],[120,87],[105,84.6],[90,82.4],[75,80.3],[60,78.2],[45,76.6],[30,75.5],[15,74.9],[0,74.7]]
 fill([[149.4,108,1],...crease.slice(1,11),[54,78.4,1],[62,83],[70,88],[76,91,1],[90,92.4],[100,94],[115,97],[126,100],[131,104],[133,108,1]],silver,.8)
 fill([[149.4,108,1],[148,104],[146,99],[143,95],[138,91.5],[130,89],[120,87],[107,85,1],[118,93],[127,100.4,1],[131,104],[133,108,1]],light,1)
 draw(crease,1.4,pearl,{taper:t=>min(1,7*t)})
 // The slot in the middle and the bright keel below it.
 fill([[0,100],[11,100],[10.4,90],[9.8,80],[11,75,1],[0,74.6,1]],light,.6);fill([[0,101],[11.6,101],[10,94.4,1],[0,94.4,1]],soft,.8);fill([[16,109.4],[10.6,101],[9.8,91.6],[12.6,97]],dusk,.9)
 fill([[0,111.4,1],[15,111.4,1],[16.6,110],[15.8,106.4],[14,103.4],[12,102.2,1],[0,102.2,1]],ink,1)
 draw([[0,112.4],[10,112.4],[15.4,112.2],[17.6,109.6],[14.8,101],[11.4,91],[10.2,82],[11.6,75.6]],1.5,hi,{taper:t=>min(1,3.4*(1-t))})
 // Headlamps.
 const lamp=[[133.5,120],[133.7,110],[131,103.5],[125,100.5],[115,98],[100,95.2],[85,92.3],[77,91.3],[75,92.5],[76,95],[82,101],[90,109],[100,118.5],[108,125],[118,130.6],[125,133.6],[130,134.6],[133,132.4],[134,127]]
 const shell=path(lamp,3);m.art(on,A(shell),ink,.9,{cell:6,step:6});m.art(on,A(inset(shell,2.4)),pane,1.1,{cell:6,step:6});fill([[129,104.6],[118,101.4],[100,97.8],[84,94.6],[86,96.8],[102,100],[120,104.4]],sheen,1.3)
 fill([[127.2,126.5],[124.5,127.4],[122.5,126],[123,121],[122,114],[119.5,108.5],[115.5,105.6],[113,104],[115,103.2],[119,104],[123.5,106.5],[126.5,111],[127.8,118]],white,1.5,{cell:5})
 const bulb=(l,mat,k)=>fill(l,mat,k,{cell:20,step:20});bulb([[120,118],[118.4,121],[116.4,120],[115,116],[116,112.6],[118.6,113.4]],hi,1.5);bulb([[117.6,117],[116.6,117.6],[116,114.8],[117.2,114]],slat,1.7)
 bulb([[112,111.6],[110,115.6],[105,115.2],[102.5,111.5],[102.3,107],[105,105.2],[109,106],[111.6,108.6]],white,1.5);bulb([[110,111],[108.4,113.6],[105.6,113.2],[104.2,110.6],[104.2,107.8],[106,106.8],[108.6,107.6]],ice,1.7);bulb([[98.6,107.4],[96.5,109.4],[92,106.2],[88,101.8],[89.4,100.6],[93,101.2],[97,103]],white,1.5);bulb([[96.6,106],[95.4,107],[92,104.2],[90.6,102.4],[93.4,102.8],[95.8,104]],ice,1.7)
 draw([[108,126.8],[100,120],[90,110.6],[80,101],[72,94],[64,87.4],[56,81]],1.5,hi,{taper:t=>min(1,6*t,2*(1-t))})
 // One dark opening from side to side. Body coloured struts cut it in three.
 fill([[0,57],[48,57.6],[60,59.6],[80,64],[100,67.6],[118,70.6],[126,70.6],[131,69],[135,65],[138,57],[141,45],[142.6,34],[142,30.5],[139.5,28.6],[125,27],[110,25.6],[100,24],[90,19],[80,17],[66,16],[0,15.4,1]],ink,.8)
 fill([[80,31],[67,41],[52,24],[78,25]],coal,1);for(const [a,b,c] of [[60,46,44.6],[60,38,36.8],[55,31,29.6],[62,23.4,21.6]])draw([[a,b],[a*.5,(b+c)/2-.2],[0,c]],1.5,slat,{lift:1.1})
 for(const [a,b,c,d] of [[126,51,99,47.5],[127,44.5,103,41],[129,38,108,35]])draw(seq(5,i=>[lerp(a,c,i/4),lerp(b,d,i/4)]),1.5,slat,{lift:1.6,n:1})
 draw([[126,58.6],[131,50],[136.6,33]],2.2,band,{lift:1.2});draw([[130.6,59.4],[136,50],[140.4,33.6]],1.4,slat,{lift:1.2})
 const strut=path([[60,53.6,1],[70,56],[90,59.6],[110,63.6],[122,65.5],[127,65],[130.4,62,1],[122,60.8],[106,57.8],[88,53,1],[87,52,1],[100,36.4],[108,27.6],[110,25.8,1],[125,27.2],[139.5,28.8],[142.6,33],[148,31],[151.4,29,1],[151,27.2],[140,24],[125,22],[110,20.3],[100,19.8],[94,21],[86,25,1],[80,32.6],[70,44]],3)
 m.slab(on,A(strut),base,{h:3,rim:0,cell:7})
 fill([[60,53.6,1],[70,56],[90,59.6],[110,63.6],[122,65.5],[127,65],[130.4,62,1],[122,60.8],[106,57.8],[88,53,1],[72,53,1]],barrel,3.2);draw([[124,63.4],[106,60],[88,56.8],[70,53.8]],2.2,pearl,{lift:3.5,taper:t=>min(1,8*t,5*(1-t))})
 fill([[151.4,29],[148,31],[142.6,33,1],[139.5,28.8],[125,27.2],[110,25.8],[100,25],[91,22.6,1],[94,21],[100,19.8],[110,20.3],[125,22],[140,24],[151,27.2]],silver,3.2);draw([[151,27.6],[140,24.4],[125,22.4],[110,20.7],[100,20.2],[94,21.4],[86,25.4],[80,33],[70,44.4],[61,53]],1.6,pearl,{lift:3.4,taper:t=>min(1,8*(1-t)+.3)})
 fill([[148,26],[140,23.4],[110,19.8],[97,19.2],[92,20],[89,18],[100,16.8],[120,17.6],[138,18.4],[143,21]],dark,1)
 m.slab(on,A([[97,18.5],[90,21.5],[82.5,25.2],[66.5,17],[70,16],[80,12.2]]),soft,{h:5,rim:1.6,cell:7});draw([[89,22],[82.5,25],[67.4,17.2]],1.5,pearl,{lift:5.3,n:1})
 // The chin and the splitter follow the nose round.
 const sweep=(row,tones,xs)=>m.prism([...xs.slice(1).reverse().map(x=>row(x).map(([x,...p])=>[-x,...p])),...xs.map(row)],(j,i)=>tones[i],{sides:once,ends:[dark,dark]})
 const plan=rail([0,39.5],[30,41],[56,45.6],[78,54.6],[96,66],[112,80.6],[126,95.6],[136,111],[143,128],[146.4,142],[147.4,147])
 sweep(x=>{const s=ahead(x,30)[2]-2;return [[x*.9,33,s+12],[x*.98,32.6,s+2],[x,30.4,s-.6],[x,28,s],[x*.94,26.4,s+9]]},[soft,hi,band,coal,coal],[0,16,32,48,60,70,77])
 const lift=x=>8*clamp((x-128)/14,0,1)**1.4
 sweep(x=>{const s=plan(x),k=lift(x),b=d=>min(148,s+d);return [[x*.9,23,b(14)],[x*.985,20+k,b(4)],[x,17.6+k*.3,s],[x,14.8+k*.2,b(.4)],[x*.97,12,b(5)],[x*.85,12,b(18)]]},[coal,dark,barrel,coal,coal,coal],[0,20,40,56,70,84,98,110,121,130,137,143,147.4])
 m.wire([0,20,40,56,70,84,98,110,121,130,137,143,147.4].map(x=>[x,17.8+lift(x)*.3,plan(x)-.7]),1,silver)
 m.prism([[[137,18,112],[144.6,18,130],[148,18,148],[142,18,148]],[[142.4,27,123],[145.6,27.6,134],[148,27.6,147],[144,27,147]]],()=>deep,{ends:[deep,deep]});m.wire([[137.6,18.6,111],[142.6,27.4,122.4],[145.8,28,134],[148,28,147]],1,soft)
}

// The tail. The lamps sit in the hollow under the lip, everything black below.
const sink=rail([0,0],[60,60],[90,91],[104,110],[111,117],[121,126.6],[135,135.6],[149.6,146.4],[153,150.6],[156,156]),R=l=>l.map(([x,y,c])=>[x-max(0,x-95)*.085*clamp((115-y)/40,0,1),sink(y),c])
function rear(m){
 const on=m.panel(behind,[60,100],[0,.2,1]),fill=(l,mat,k=.5,o)=>m.art(on,R(path(l,3)),mat,k,{cell:8,step:5,...o}),draw=(l,w,mat,o)=>m.line(on,R(l),w,mat,{n:3,lift:1.2,...o})
 fill([[0,152.6],[60,152.4],[100,151],[116,149.6,1],[56,147,1],[52,141,1],[0,141,1]],dark,.6);fill([[0,141],[53,141,1],[61,133],[67,127,1],[0,127,1]],mid,.6)
 fill([[0,127],[66,127,1],[74,126],[84,124],[130,124],[137,127],[140,136],[143,140,1],[142.6,126],[140,117],[135,113],[128,111.6],[100,111],[0,111,1]],silver,.6);fill([[0,127],[66,127,1],[74,126],[80,124,1],[92,111,1],[0,111,1]],light,.8)
 draw([[142.4,132],[141.4,122],[138.4,115],[132,112],[120,111.4],[100,111.2],[50,111.2],[0,111.2]],1.8,pearl,{taper:t=>min(1,5*t)});draw([[53,144.6],[26,144.6],[0,144.6]],2.6)
 fill([[0,109.6,1],[126,109.6,1],[146,106],[148,98],[126,97],[0,98,1]],dusk,1)
 // Lamps: a glowing hook in dark red glass.
 const lamp=path([[139.5,139],[138.5,131],[135,124.5],[129,121.5],[115,121],[85,121],[74,125],[63,134],[52.6,144.8,1],[70,148],[90,149.4],[115,149.8],[128,148.5],[136,146],[139,143]],3)
 m.slab(on,R(lamp),ink,{h:1.6,rim:0,cell:6});const glow=(l,mat,k)=>m.art(on,path(l,3),mat,k,{cell:6,step:3})
 glow([[137.3,141.6],[130.4,141.6],[128,135.8],[124,131.8],[118,130.6,1],[84,130.6,1],[100,129],[120,128.8],[130,130],[135.4,133.6]],blood,2.3);glow([[121,141.8,1],[118,138.8],[112,137.8,1],[73,138,1],[63,142.4,1],[90,143,1]],wine,2.8)
 glow([[130.4,141.8],[128,136],[124,132],[118,130.8,1],[85,131,1],[74,134],[60,141],[57,142.6,1],[65,142.2],[73,138,1],[112,138.2,1],[117,139],[120.4,142,1]],red,3.3);glow([[128.4,141.6],[126,136.4],[122.6,133.8],[117,133,1],[87,133.4,1],[77,135.6],[65,141,1],[74,137.4,1],[112,137,1],[118.4,137.9],[122.6,141.7,1]],redHi,3.8)
 // The corner of the bumper, folded round its vent.
 fill([[126,90.6],[60,90.4],[92,87],[108,84],[114,86],[119,89]],deep,.6);fill([[133,87],[128,88.6],[118,87.6],[112.4,85.6,1],[121,71],[127,61],[132.6,53.6],[138,51.2],[140.6,53],[140.6,62],[138.6,75],[135.6,83]],ink,1)
 fill([[149,47],[142,49.4],[139,49.6],[133,47.6],[125,48.6],[130,45.8],[139,45]],soft,.8);draw([[98,91.6],[118,92.6],[130,91],[136,86],[139.6,78],[141.8,65],[142,54],[139.4,49.4],[133,47.4],[125,48.4]],2.6,soft,{taper:t=>min(1,4*t,5*(1-t))})
 // Black lower bumper with the plate, reflectors, trims, pipes and fins.
 const half=path([[0,88.5,1],[36,88.5,1],[43,87],[48,81],[54,75],[57,73.4],[80,72.8],[96,71.6],[103,68],[112,59],[120,49],[128,37],[133,33.4],[147,31,1],[148,27],[142,23],[132,21.4],[0,21,1]],3)
 const ring=R(half);m.slab(on,ring,pane,{h:5,rim:0,cell:9,wall:ink});m.line(on,ring.slice(0,-1).slice(0,30),2.4,ink,{n:1,lift:5.2})
 const put=(l,mat,k=5.4,o)=>fill(l,mat,k,{cell:12,step:9,...o}),rule=(l,w,mat,k=5.7,o)=>draw(l,w,mat,{lift:k,...o})
 put([[0,45],[40,45],[50,44.8],[58,42],[66,33],[72,24],[74,21.4,1],[0,21.4,1]],coal);put([[0,85.6],[36.4,85.6,1],[37,84.4,1],[37,61.4,1],[36.4,60.2,1],[0,60.2,1]],ink);put([[0,84],[34.6,84,1],[35.6,83,1],[35.6,62.8,1],[34.6,61.8,1],[0,61.8,1]],glass,5.7)
 put([[101,63.6],[95,67.2],[62.5,68.6],[67,64.2]].map(p=>[...p,1]),crimson,5.7)
 rule([[130,33],[124,41],[116,51],[110,56],[104,58.6],[96,59.6],[72,60],[62,59.2],[57,56],[50,54.6],[40,54.6],[0,54.6]],3,trim);rule([[122,29],[118,25.6],[76,25],[70,28],[64,36],[58,43],[50,45.8],[40,46],[0,46]],2.4,band)
 const pipe=path([[117.4,31.4],[115,29.7,1],[79,29.7,1],[74.4,32],[72,35.4,1],[67.6,44,1],[67,47.6],[69,50.4],[73,51.4,1],[97,50.8,1],[101,49.8],[104.4,47,1],[116.6,33.4,1]],3)
 const mouth=R(pipe),back=x=>730-(abs(x)-67)*.23,flat=m.panel((x,y)=>[x,y,back(x)],[80,40],[0,0,1]),tip=(k,s)=>inset(mouth,k).map(([x,y])=>[x,y,back(x)-s])
 m.prism([tip(-.6,22),tip(-.6,1.6),tip(0,0)],j=>j?alloy:barrel,{ends:[ink,alloy]});m.art(flat,inset(mouth,2.3),ink,.3,{cell:12});m.line(flat,[...inset(mouth,1),inset(mouth,1)[0]],.9,gloss,{n:1,lift:.4})
 for(const x of [33])m.slab(on,[[x-2.6,43],[x+2.6,43],[x+2.6,20],[x-2.6,20]],band,{h:9,rim:0,cell:10})
 // Lines that run up the haunch, and light along the lip.
 const top=m.panel(over,[60,690],[0,1,0]);m.line(top,[[129,604],[128.6,630],[125,654],[119,677],[110,699]],1.2,barrel,{lift:2,n:5,taper:t=>min(1,3*t)})
 m.wire(seq(30,i=>{const [x,s,y]=at(lerp(abreast(684),whole,i/29));return [x,y+.3,s+.4]}),1,pearl)
}

// Roof, glass and pillars.
function cabin(m){
 const stops=[296,296.3,297.2,299,301,303,307,311,318,325,331,337,345,353,361,370,380,390,398,406,415,428,440,455,470,484,498,512,526,540,552,565,576,588,600,611,621,624.5,627.4,630.4,632.8,635.2,635.8,636]
 m.loft(stops.map(s=>[...seq(9,j=>vault(eave(s)[0]*sin(j/8*PI/2),s)),...seq(5,j=>window(s,lerp(eave(s)[1],foot(s)[1]-1,(j+1)/5)))]),(j,i)=>stops[j]<370&&i<8?glass:i>8&&stops[j]<590?roofLow:roof,{out:([x,y])=>[x,y-140,0]})
 const on=m.panel(vault,[30,450],[0,1,0]),fill=(l,mat,k=.4,o)=>m.art(on,path(l,3),mat,k,{cell:9,step:12,...o}),draw=(l,w,mat,o)=>m.line(on,l,w,mat,{n:3,lift:.9,...o})
 // Windscreen, with the light falling across it, and its header.
 fill([[0,369],[90,369,1],[80,392],[76,398,1],[60,391.6],[30,388],[0,387,1]],glass,.3)
 fill([[27,302],[42,316],[54,336],[64,364],[71,391,1],[76,397,1],[81,381],[84,360],[86,326,1],[72,314],[50,304,1]],barrel,.6);fill([[86,326],[84,360],[80,384,1],[88,366],[96,350],[101,338,1],[94,331]],trim,.6)
 draw([[104,338],[95,355],[87,371],[80,386],[76,398]],4.6,ink,{lift:.8});draw([[0,388.6],[30,389.6],[56,392.6],[76,399.6]],3.4)
  // Light along the shoulders of the roof, the seams of its folds, and the
 // rear window in its frame.
 const arch=(a,b,k,n=18)=>seq(n+1,i=>{const s=lerp(a,b,i/n);return [eave(s)[0]*(typeof k==='function'?k(i/n):k),s]})
 fill([...arch(396,618,t=>.93-.03*t),...arch(396,618,t=>t<.15?.86-.8*t:.74+max(0,t-.9)).reverse()].map(p=>[...p,1]),trim,.5,{step:8});fill([[0,391],[40,392.4],[62,396],[74,401,1],[69,409],[62,413],[55,409],[48,404],[0,401,1]],band,.7)
 draw(arch(401,612,.735),1.4,ink,{n:1});draw(seq(9,i=>[57*i/8,508]),1.6,ink,{n:1});fill([[0,534],[61,534,1],[61.6,600],[58,620],[52,629],[30,633],[0,634.4,1]],ink,.7);fill([[0,541],[53,541],[55,544],[55,600],[51,614],[45,622],[28,626],[0,627,1]],glass,1)
 // From the side: the windows and the pillar between them.
 const by=m.panel(window,[450,170],[1,0,0]),lay=(l,mat,k=.4,o)=>m.art(by,path(l,3),mat,k,{cell:10,step:7,...o}),rule=(l,w,mat,o)=>m.line(by,l,w,mat,{n:3,lift:1,...o})
 const view=[[352,149.4],[372,161],[390,173],[405,184.4],[414,190.6],[425,191.4],[445,191],[470,188.6],[490,185.6],[511,181.4],[530,176.6],[548,171.6],[562,167.6,1],[540,161.6],[510,157],[450,151.8],[400,149.4]]
 lay(inset(path(view,3),-1.4),ink,.35);lay(view,glass,.7);lay([[366,157],[420,160],[470,163.6],[508,167,1],[507.4,157,1],[450,151.8],[400,149.4],[352,149.4,1]],pane,.9);lay([[514,180.8],[530,176.6],[548,171.6],[562,167.6,1],[540,161.8],[511,157.4,1]],pane,.9);lay([[528,177],[548,171.6],[562,167.6,1],[550,166.6],[538,170]],slat,1.1);rule([[511.6,182],[512.4,174],[509.6,165],[508,156.6]],2.2,ink,{lift:1.3})
 m.line(on,seq(18,i=>{const s=lerp(333,412,i/17);return [eave(s)[0]*.975,s]}),2.8,hi,{n:1,lift:1.1,taper:t=>min(1,4*(1-t))});m.wire([...seq(26,i=>lerp(341,620,i/25)),624,627.4,630.4,632.8,634.4,635.2,635.8,636].map(s=>{const [x,y]=foot(s);return [x+.8*min(1,x/40),y+.5,s+.6]}),1.5)
}

// Mirrors on black stalks.
function mirrors(m){
 const ring=(x,k,s,y)=>seq(18,i=>{const a=tau*i/18,c=cos(a),d=sin(a);return [x,y+k*d*(d>0?9.4:6.6),s+18.6*k*(c>0?c:c*.96)]})
 const stops=[[113.6,.5,380,158.6],[115.4,.8,381,158.4],[119.6,1,382.4,158.2],[126,1.02,384.2,158],[133,.95,386.4,158],[139.6,.82,388.6,158.2],[144.6,.64,390.6,158.4],[147.6,.44,392,158.6],[149.2,.22,393,158.8],[149.6,.06,393.4,158.8]]
 m.prism(stops.map(p=>ring(...p)),(j,i)=>i<9?j<1?mid:i<2||i>6?soft:silver:i<10||i>16?dusk:dark,{ends:[dark,silver]})
 const edge=(l,w,mat,h,d)=>m.wire(l.map(([x,k,s,y])=>[x,y+h*k,s-d*k]),w,mat)
 edge(stops.slice(0,-2),.8,pearl,.4,18);edge(stops.slice(1,-3),.7,hi,8.4,8.4)
 const stalk=(x,y,s,a,b)=>seq(10,i=>[x+a*cos(tau*i/10),y,s+b*sin(tau*i/10)])
 m.prism([stalk(140.4,132,355,5,8.4),stalk(139.6,136,357.4,6,9.4),stalk(135,142.6,367,6,9.6),stalk(128,151,379,7,11)],(j,i)=>(i<1||i>8?sheen:coal)+.5,{ends:[coal+.5,coal+.5]})
}

// Blades along the sills.
function skirts(m){
 const stops=[279,300,330,370,420,470,500,530,546],top=rail([277,17.6],[300,20],[330,23.6],[400,27.6],[460,31.6],[490,32.6],[520,31.4],[550,27]),lip=rail([277,17],[330,19.4],[400,22],[470,24],[550,25.6]),out=s=>147+3.4*clamp((s-277)/40,0,1)+max(0,s-500)*.06
 m.prism(stops.map(s=>{const k=clamp((s-277)/40,0,1),x=out(s);return [[132,top(s)+1,s],[x-9*k-2,top(s)+.6,s],[x,lip(s)+.4,s],[x,lip(s)-4.6,s],[x-5,lip(s)-6,s],[126,lip(s)-6,s]]}),(j,i)=>[coal,mid,deep,coal,coal,coal][i],{ends:[deep,deep]})
 m.wire(stops.map(s=>[out(s)+.2,lip(s)+.6,s]),1.1,pearl)
}

function floor(m){
 const box=(x,lo,hi,a,b)=>m.brick([-x,x],[lo,hi],[a,b],{top:ink,wall:ink},{b:.5,sides:once})
 box(98,18,120,146,290);box(118,18,130,284,540);box(96,24,140,530,684);box(100,30,118,660,700);box(72,16,60,68,146);box(60,14,30,60,90)
 axles.forEach((c,q)=>{for(const k of both){const n=[0,0,0],v=seq(28,i=>m.add([102,max(16,hubs[q]+(arches[q]+1)*sin(tau*i/28)),c+(arches[q]+1)*cos(tau*i/28)],n,ink,k));for(let i=2;i<28;i++)m.indices.push(v[0],v[i-1],v[i])}})
}

// Wheels: five pairs of slim spokes. FACE is the outside of the tyre. The discs
// stop short of the axle, as needles that meet there would draw specks.
const face0=[151,151.6]
const spun=(q,s)=>(r,a,x)=>[face0[q]-150+x,hubs[q]+r*sin(a),s-r*cos(a)]
function wheel(side,q,detail){
 const m=new Coupe(),R=hubs[q],n=detail?48:24,sides=[side],P=spun(q,axles[q]),gleam=a=>{const c=cos(a-2.1);return c>.7?gloss:c>-.5?rim:alloy}
 m.turn(P,[[106,3],[106,R-16],[109,R-3],[114,R],[143,R],[147.6,R-1.6],[150,R-4.4],[150,R-7.2],[149,R-8.2],[151,R-8.4],[151,R-10.6],[149.6,R-12.8],[146,R-13.4],[145,R-16.4],[131,R-17],[131,3]],
  [ink,rubber,rubber,tread,rubber,rubber,wall,rubber,ink,gleam,alloy,ink,barrel,ink,ink],{n,sides,bare:()=>true})
 if(detail)for(const x of [116,125,134])m.turn(P,[[x-.8,R+.2],[x+.8,R+.2]],[ink],{n,sides,bare:()=>true})
 const dish=m.panel((u,v)=>{const r=Math.hypot(u,v);return [face0[q]-150+143.4+3.4*min(1,r/(R-12))**2,hubs[q]+v,axles[q]-u]},[0,0],[1,0,0],sides,.3),o={sides,cell:detail?16:80,step:80},end=R-11.8
 const disc=(r,x=0,y=0,k=detail?20:12)=>seq(k,i=>[x+r*cos(tau*i/k),y+r*sin(tau*i/k)])
 for(let i=0;i<5;i++){
  const a=tau*i/5+1.69,turn=(r,d)=>[r*cos(a)-d*sin(a),r*sin(a)+d*cos(a)]
  if(detail){m.art(dish,[turn(9,-4),turn(23,-4.6),turn(23,4.6),turn(9,4)],alloyLow,.2,o);m.art(dish,[turn(end-5,-5),turn(end-.4,-5),turn(end-.4,5),turn(end-5,5)],barrel,.2,o)}
  for(const k of both){
   const bar=(from,to,p,w)=>[turn(from,k*(p[0]-w[0])),turn(to,k*(p[1]-w[1])),turn(to,k*(p[1]+w[1])),turn(from,k*(p[0]+w[0]))]
   if(detail)m.slab(dish,bar(7,end,[6,5.4],[2.7,2]),rim,{h:2.6,rim:0,wall:barrel+.5,...o});else m.art(dish,bar(7,end,[6,5.4],[2.7,2]),rim,2.6,o)
   if(detail)m.art(dish,bar(8,end-1,[6.6,6],[1.5,.8]),alloy,2.9,o)
  }
 }
 if(detail)for(let i=0;i<5;i++){const a=tau*i/5+1.69,x=12.4*cos(a),y=12.4*sin(a);m.art(dish,disc(3.2,x,y,12),ink,3.2,o);m.art(dish,disc(2.2,x,y,10),gloss,3.5,o)}
 m.art(dish,disc(8.9),ink,3.8,o);m.art(dish,disc(7.4),silver,4.2,o);if(detail)m.art(dish,[...seq(11,i=>[7.2*cos(PI*(i/10)+.5),7.2*sin(PI*(i/10)+.5)])],hi,4.5,o)
 return m.finish()
}
// Disc and caliper steer with the wheel but never spin.
function brake(side,q){
 const m=new Coupe(),R=hubs[q],sides=[side],o={sides,cell:80},on=m.panel((u,v)=>[face0[q]-150+134,hubs[q]+v,axles[q]-u],[0,0],[1,0,0],sides,.3),disc=(r,n=28)=>seq(n,i=>[r*cos(tau*i/n),r*sin(tau*i/n)]),k=q?1:-1
 m.art(on,disc(R-25),discs,0,o);m.art(on,disc(19),barrel,.4,o);m.art(on,disc(17),discs,.8,o)
 const cast=l=>l.map(([u,v,c])=>[k*u,v,c])
 m.slab(on,path(cast([[20.8,31,1],[28.3,23.7],[32,16.2],[35.3,9.5],[36,2.8],[35.7,-5.5],[32.5,-15.5],[27,-25.5,1],[25.3,-23],[24.2,-15.5],[23.7,-8.8],[24.7,1.2],[23.3,11.2],[19.2,21.2]]),2),red,{h:6,rim:1.2,wall:wine,cell:80,sides});m.art(on,cast([[35.4,-4],[32,-15.4],[27,-24],[27.4,-17],[31.6,-9],[33,-3]]),crimson,6.3,o)
 return m.finish()
}
// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(side,q){
 const m=new Coupe(),R=hubs[q]
 m.turn(spun(q,axles[q]),[[106,.1],[106,R-16],[109,R-3],[114,R],[143,R],[147.6,R-1.6],[150,R-4.4],[150,.1]],seq(7,()=>rubber),{n:44,sides:[side]})
 return m.finish()
}

function createGraphite(){
 const shell=new Coupe(),nose=new Coupe(),rump=new Coupe(),lid=new Coupe(),under=new Coupe(),wheels=[]
 body(shell);flanks(shell);cabin(shell);mirrors(shell);skirts(shell);lids(lid,rump);face(nose);rear(rump);floor(under)
 for(const q of [0,1])for(const k of both){
  const [x,y,z]=place([k*130,hubs[q],axles[q]]),hub={x,y,z,front:!q},still=brake(k,q)
  wheels.push({...hub,mesh:wheel(k,q,true),low:wheel(k,q,false),line:drum(k,q)},{...hub,still:true,mesh:still,low:still})
 }
 return {name:'graphite sports car',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:lid.finish(),belly:under.finish(),wheels,paints,ink:[.024,.004],pipes:[[.585,.263,-2.25]],height:1.36,half:[1.03,2.25],ultimate:'oil',streaks:['#aeb2bd','#ffffff']}
}

return {createGraphite}
})();
