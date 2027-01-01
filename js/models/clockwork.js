'use strict'
modules.clockwork=(()=>{
const {seq,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {run,along,clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {inset}=modules.raider
const {Rod,look,tips}=modules.hotrod

// The flying clock car. It has no wheels: a dark hull hangs above the road, and
// a yellow fastback sits on it with a clock for a grille, a reactor behind the
// rear window and an hourglass in a ring of numerals on the roof. It is traced
// from side, front, rear and plan drawings: X from the centreline, Y above the
// road, S from nose to tail, all in pixels of the side drawing. Every tone is
// the drawings' own and flat.
const ink=0,pale=1,yellow=2,honey=3,amber=4,rust=5,line=6,gilt=7,brass=8,bronze=9,copper=10,umber=11,earth=12,pitch=13,tar=14,soot=15,iron=16,steel=17,
 glass=18,pane=19,sheen=20,mist=21,white=22,lamp=23,flame=24,ember=25,burnt=26,red=27,cherry=28,ice=29,cyan=30,azure=31,teal=32,abyss=33,cream=34,sand=35,taupe=36,aqua=37
const paints=[
 [6,4,2],[255,226,98],[254,197,2],[246,176,3],[237,158,1],[209,124,0],[92,44,6],[250,206,98],[236,159,30],[196,112,7],[158,85,6],[122,60,5],[70,36,9],[15,10,5],[28,23,17],[43,37,30],[62,55,47],[98,88,76],
 [17,21,24],[30,36,44],[58,74,90],[104,126,148],[255,255,255],[255,250,212],[255,186,12],[240,126,4],[112,52,4],[246,98,6],[150,44,4],[214,253,255],[8,222,246],[4,150,190],[4,104,130],[6,44,56],[253,233,186],[222,190,136],[152,109,54],[128,196,214]
].map(c=>[...c,8])
const size=.0069,place=([x,y,s])=>[x*size,y*size,(407-s)*size],rad=PI/180
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
// From the drawings to the car.
const L=l=>l.map(([s,y,c])=>[s,657-y,c]),A=l=>l.map(([x,y,c])=>[(228-x)/1.2,270-(y-677)/1.159,c]),R=l=>l.map(([x,y,c])=>[(x-609.5)/1.2,270-(y-677)/1.151,c])
const hard=l=>l.map(([x,y])=>[x,y,1]),mirror=l=>[...l,...l.slice().reverse().map(([x,...p])=>[-x,...p])]
const ellipse=(x,y,a,b=a,n=24)=>seq(n,i=>[x+a*cos(tau*i/n),y+b*sin(tau*i/n)])
// Turned metal is bright on top and dark below, in flat facets.
const metal=a=>{const h=sin(a);return h>.93?gilt:h>.55?brass:h>.2?honey:h>-.3?bronze:h>-.72?copper:umber},gun=a=>{const h=sin(a);return h>.8?steel:h>.45?iron:h>-.4?soot:tar}
// A tube with light along its top. Its ring starts at the axis given to it.
const tubed=(top=gilt,mid=honey,low=bronze,foot=copper)=>(t,a)=>{const u=abs((a+.5)%1-.5);return u<.06?top:u<.26?mid:u<.4?low:foot}

// A toothed wheel as an outline.
const cog=(x,y,r,n,deep=.17,turn=0)=>seq(n*4,i=>{const a=tau*(i+(i%4<2?.12:-.12)*(i%2?-1:1))/(n*4)+turn,k=i%4<2?r:r*(1-deep);return [x+k*cos(a),y+k*sin(a)]})
// Keep the part of an outline above or below a level.
const crop=(ring,level,way=1)=>ring.flatMap((p,i)=>{const q=ring[(i+1)%ring.length],a=(p[1]-level)*way,b=(q[1]-level)*way;return [...(a>=0?[p]:[]),...(a*b<0?[blend(p,q,a/(a-b))]:[])]})

class Clockwork extends Rod{
 constructor(){super(place)}
 // A gear with spokes over a dark opening, raised off the panel.
 gear(on,[x,y],r,n,{lift=1.4,tone=bronze,cut=l=>l,turn=0,sides=on.sides,spokes=4,hole=.62,cell=60}={}){
  const o={cell,sides},put=(l,mat,k)=>this.art(on,cut(l),mat,k,o)
  put(cog(x,y,r+1.3,n,.17,turn),ink,lift-.4);put(cog(x,y,r,n,.17,turn),tone,lift);put(ellipse(x,y,r*hole),tar,lift+.3)
  for(let i=0;i<spokes;i++){const a=turn+tau*i/spokes,at=(q,d)=>[x+q*cos(a)-d*sin(a),y+q*sin(a)+d*cos(a)],w=r*.09;put([at(0,-w),at(r*(hole+.06),-w*1.5),at(r*(hole+.06),w*1.5),at(0,w)],tone,lift+.6)}
  put(ellipse(x,y,r*.27,r*.27,14),tone,lift+.8);put(ellipse(x,y,r*.12,r*.12,10),ink,lift+1.1)
 }
}

// Roman numerals, as strokes in a box of height 1 around the middle.
const strokes={I:[.2,[[.1,0,.1,1,.15]]],V:[.56,[[.04,1,.28,0,.15],[.52,1,.28,0,.07]]],X:[.56,[[.04,1,.52,0,.15],[.52,1,.04,0,.07]]]}
function numeral(text,h){
 const wide=[...text].reduce((w,c)=>w+strokes[c][0]+.07,-.07),out=[]
 let x=-wide/2
 for(const c of text){const [w,l]=strokes[c];for(const [a,b,u,v,k] of l)out.push([[[(x+a)*h,(b-.5)*h],[(x+u)*h,(v-.5)*h]],k*h]);x+=w+.07}
 for(const y of [-.5,.5])out.push([[[-wide/2*h,y*h],[wide/2*h,y*h]],.07*h])
 return out
}
const hours=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']

// The headlamps stand in the front of the fenders and look a little outward.
const eye=[91.5,102,146],yaw=34*rad,ahead=[sin(yaw),0,-cos(yaw)],aside=[cos(yaw),0,sin(yaw)]
const orbit=(r,a,d)=>[eye[0]+aside[0]*r*cos(a)+ahead[0]*d,eye[1]+r*sin(a),eye[2]+aside[2]*r*cos(a)+ahead[2]*d]

// The sill of the windows, from the ridge of the front fender to the tail.
const belt=rail([137,66,117],[155,70,128],[178,77,138],[210,87,147],[245,96,152],[280,101,152],[312,103,149],[345,103,145.5],[400,103,145],[460,102.5,147],[500,102.5,147.5],[530,103,147],[560,103.5,144],[600,104.5,140],[640,103,131],[670,98,121.5],[686,88,117])
const lid=s=>[...belt(s),s]
// The flanks in one skin. Each row runs from that sill down to the bumper.
const flankRows=[
 seq(7,k=>orbit(25,[150,115,85,50,10,-35,-80][k]*rad,2)),seq(7,k=>orbit(29,[150,115,85,50,10,-35,-80][k]*rad,-3)),seq(7,k=>orbit(31,[150,115,85,50,10,-35,-80][k]*rad,-10)),
 [lid(178),[88,137.5,179],[102,131,181],[115,122,183],[125,108,186],[127,94,187],[125,73,186]],
 [lid(210),[97,146,210],[109,139,211],[122,129,211],[133,114,212],[136.5,98,212],[134,72,211]],
 [lid(245),[103,149.5,245],[112,142,245],[124,131,245],[135,115,245],[138,99,245],[136,72,245]],
 [lid(280),[107,149,280],[113.5,143,280],[123.5,132,280],[131,116,280],[134,99,280],[132,72,280]],
 [lid(312),[108,146.5,312],[114,142,312],[121.5,132,312],[126.5,116,312],[126.4,95,312],[120,68,312]],
 [lid(345),[109,143.5,345],[115,139,345],[121.5,131,345],[125.8,115,345],[124.8,95,345],[119.6,62,345]],
 [lid(400),[109,143,400],[115,138.5,400],[121.5,131,400],[125.8,115,400],[124.8,95,400],[119.6,62,400]],
 [lid(460),[108.5,144.5,460],[114.5,139.5,460],[121.5,131,460],[125.8,115,460],[124.8,95,460],[119.6,62,460]],
 [lid(500),[108,145.5,500],[114,141,500],[121.5,132,500],[126.5,116,500],[127,95,500],[120.6,64,500]],
 [lid(530),[108,145,530],[113.5,141.5,530],[121,133,530],[127,119,530],[129,104,530],[127,80,530]],
 [lid(560),[107.5,142.5,560],[112.5,139.5,560],[120,132,560],[126.5,121.5,560],[129,110,560],[127,92,560]],
 [lid(600),[108,138.5,600],[112.5,135.5,600],[119,129,600],[126,120,600],[128.5,109,600],[126,92,600]],
 [lid(640),[106,129.5,640],[109.5,127,640],[115,122,640],[121,116,640],[123,107,640],[121,92,640]],
 [lid(670),[100.5,120.8,670],[103.5,119.6,670],[107.5,117,670],[111.5,112,670],[113,105,670],[111,92,670]],
 [lid(686),[90,116.8,686],[92,116.2,686],[94.5,114.8,686],[96.5,111,686],[97.5,104,686],[97,92,686]]
],last=flankRows.length-1,ribs=seq(7,k=>rail(...flankRows.map((r,i)=>[i,...r[k]])))
const flank=(c,t)=>run(ribs.map(f=>f(c)),t)

function flanks(m){
 const cs=seq(last*3+1,i=>i/3),ts=seq(19,i=>i/18)
 m.loft(ts.map(t=>cs.map(c=>flank(c,t))),(j,i)=>i<7||i<11&&j<5?yellow+.5:j<2?pale:j>15?honey:yellow,{out:([x,y,s])=>[x,(y-90)*.7,min(0,s-200)*.6]})
 const side=look(flank,[0,last,68],[0,1,24],'side'),fill=(l,mat,k=.6,o)=>m.fill(side,L(path(l,3)),mat,k,{cell:10,...o}),draw=(l,w,mat=ink,k=1.2,o)=>m.stroke(side,L(l),w,mat,k,o)
 // Light along the ridge, and the darker foot of the fender and the haunch.
 fill([[176,546,1],[190,529],[206,519.6],[230,513],[260,511],[290,511],[318,513,1],[300,516],[270,516],[244,517],[222,521],[204,527],[190,535]],pale)
 fill([[176,576,1],[192,566],[208,558],[222,552],[238,546],[252,540.5],[270,536],[290,533.6],[326,533,1],[325,537],[312,551],[300,567],[295,575,1]],amber,.7);fill([[176,576,1],[192,566],[208,558],[222,552],[238,546,1],[226,556],[216,567],[211,575,1]],honey,.9)
 fill([[494,529,1],[530,528],[580,528],[640,531,1],[664,539,1],[560,539.5,1],[546,541],[534,549],[520,564],[506,581],[499,591,1],[484,592,1],[476,580,1],[486,565],[493,550]],amber,.7)
 fill([[478,508.4,1],[521,508.6],[545,509],[570,510.5],[600,515],[630,523],[652,532,1],[624,526],[594,519.5],[566,516],[530,512.4]],pale,.8)
 fill([[322,527,1],[328,519],[345,517.4],[356,520],[358,524],[350,527.4],[336,528]],amber,.8)
 fill([[326,586.6,1],[488,586.6,1],[486,590.6,1],[328,590.6,1]],pale,.8);fill([[328,590.6,1],[486,590.6,1],[484,594,1],[330,594,1]],amber,.8)
 // Creases in brown, and the shut lines of the door.
 const crease=rail([3,.535],[3.24,.521],[3.64,.501],[4.03,.479],[4.43,.446],[5.14,.405],[6.15,.39],[7.3,.37]);m.tube(seq(23,i=>[...flank(3.05+i*.19,crease(3.05+i*.19)),.95*min(1,(i+1)/5)]),line+.5,{n:6,k:0});draw([[211,573.4],[222,561],[240,548.6],[260,540],[285,535],[310,533],[342,532.4]],1.8,line,1.2,{taper:t=>min(1,6*(1-t))})
 m.tube(seq(25,i=>[...flank(7.1+i/4,1/3),.95*tips(i/24)]),line+.5,{n:6,k:0})
 draw([[313,508],[320.6,512],[325.6,521],[327.6,529],[326,535.4],[312,551],[300,566],[294.6,573.6]],2,ink,1);draw([[472,508.6],[480,512.6],[488,519],[493,526],[494,534]],2,ink,1)
 // The ridge stands clear of the bonnet as far as the screen.
 m.tube([[143,.5],[152,1.2],[168,1.4],[185,1.3],[205,1],[225,.6],[240,.2]].map(([s,r])=>{const [x,y]=belt(s);return [x-1,y+.4,s,r]}),ink+.5,{n:5,k:3})
 door(m,side)
}
// The glazed panel in the door, with two gears behind it.
function door(m,side){
 const frame=[[309,574],[312,565],[322,550],[336,537],[350,531.4],[372,529.6],[430,528],[474,527.4],[486,529.4],[492.6,535],[493,545],[488,558],[480,570],[472,578],[461,581.6],[446,582.2],[430,582.4],[415,582.6],[400,582.8],[385,583],[370,583.2],[355,583.4],[340,583.6],[328,583.6],[318,583.4],[311.4,580]]
 const pane0=[[320.6,574],[324,566],[334,552],[344,543],[356,538.4],[380,537],[430,535.4],[468,534.8],[478.6,536.4],[482,542],[479,553],[472,565],[465,573.4],[456,576.4],[438,577],[420,577.4],[405,577.4],[390,577.4],[375,577.5],[360,577.5],[345,577.6],[334,577.6],[326,577.6]]
 const ring=L(path([...frame,frame[0]],3)).slice(0,-1),hole=L(path([...pane0,pane0[0]],3)).slice(0,-1),o={cell:16}
 m.slab(side,ring,yellow,{h:2,bevel:1.3,edge:(x,y)=>y>.35?pale:y<-.35?amber:honey,rim:2.6,cell:12})
 m.art(side,inset(hole,-4.6),honey,2.2,o);m.art(side,inset(hole,-3.4),yellow,2.4,o);m.art(side,inset(hole,-2),ink,2.6,o)
 const flat=m.panel((s,y)=>[128.4-(y-108)**2*.0034+1.2*smooth(440,500,s),y,s],[400,100],[1,0,0]),f={cell:22};m.art(flat,inset(hole,-2.2),ink,0,f);m.art(flat,hole,tar,.3,f);m.art(flat,L([[352,540],[384,538],[362,577],[326,577]]),soot,.6,f)
 const [low]=L([[0,576.6]]).map(p=>p[1]),cut=l=>crop(crop(l,low),657-538,-1)
 m.gear(flat,L([[389.6,574]])[0],28,16,{...f,lift:1.4,cut,turn:.1,hole:.58,spokes:6});m.gear(flat,L([[441,555.4]])[0],25,13,{...f,lift:1.9,turn:.12,hole:.58,cut});m.fill(flat,L(hard([[322,576.2],[466,576.2],[458,579],[326,579]])),gilt,1.2,f)
}

// The bonnet, swept from the clock back to the screen.
const crest=rail([121,128],[130,133],[142,139],[160,145],[180,149.6],[200,153],[232,156.6],[278,157.4],[315,157.4])
const cowl=k=>275+37*abs(k)**2.2
const hood=(u,k)=>{
 const j=min(1,abs(k)),s=lerp(121+13*j**3,cowl(k),u),[x,y]=s<137?[lerp(56,66,(s-121)/16),lerp(107,117,(s-121)/16)]:belt(s),c=crest(s),d=max(0,abs(k)-1)
 return [Math.sign(k)*(x*j+d*30),lerp(c,y,j**2.3)-d*110,s]
}
function bonnet(m,front){
 const us=[0,.02,.05,.09,.14,.2,.27,.35,.44,.54,.64,.74,.84,.93,1],ks=[0,.12,.25,.38,.5,.6,.7,.78,.86,.93,1,1.1]
 m.loft(us.map(u=>ks.map(k=>hood(u,k))),(j,i)=>i>9?honey:yellow,{out:[0,1,-.3]})
 // It rolls over to a lip, above a dark gap with a brass cross in it.
 const lip=(k,d)=>{const [x,y,s]=hood(0,k),low=106;return d?[x*.985,low-2,s+6]:[x,min(y-1,low),s-1]},edge=seq(15,i=>i/14)
 front.loft([edge.map(k=>hood(.002,k)),edge.map(k=>blend(hood(0,k),lip(k),.5)),edge.map(k=>lip(k)),edge.map(k=>lip(k,1))],(j,i)=>j<1?yellow:j<2?honey:ink,{out:[0,0,-1]})
 const wall=(x,y)=>[x,y,132+max(0,x-46)*.46],on=front.panel(wall,[50,95],[0,0,-1])
 front.loft([0,.4,1].map(v=>[30,46,56,64,72,82,92].map(x=>wall(x,lerp(70,105,v)))),(j,i)=>j<1?pitch:iron,{out:[0,0,-1]})
 // Bodywork between the lip and the lamps.
 front.loft([[107,107,107],[113,115,115]].map(l=>l.map((y,i)=>{const x=60+11*i;return [x,y,wall(x)[2]-3]})),amber+.5,{out:[0,0,-1]})
 for(const [l,mat,k] of [[[[156,866],[165,866],[162,893],[153,893]],ink,.5],[[[157.6,868],[163,868],[160.4,890],[155.4,890]],bronze,.9],[[[149,875],[169,875],[169,883],[149,883]],ink,.6],[[[151,877],[167,877],[167,881],[151,881]],brass,1.2]])front.fill(on,A(hard(l)),mat,k,{cell:40})
 const plan=look(hood,[0,1,26],[0,1.02,16],'plan'),fill=(l,mat,k,o)=>m.fill(plan,l,mat,k,{cell:9,step:14,...o}),draw=(l,w,mat,k,o)=>m.stroke(plan,l,w,mat,k,o)
 fill(path([[57,130,1],[64,150],[74,180],[84,214],[92,246],[99,286,1],[88,262],[78,228],[68,194],[58,160]],3),honey,.6)
 // The shut line runs from the clock to the corners of the screen.
 draw([[0,138],[14,138.8],[26,141],[35,145.6],[41.4,153],[56,205],[67,257],[73,268],[88,284],[99,297]],2,line,1.2)
 // A dark well in the bonnet with three gears, in a raised frame.
 const well=[[0,160],[20,160.6],[29,164],[32,172],[44,214],[55,250],[55.6,257],[52,259],[36,254.6],[18,252],[0,251.6]],whole=l=>path([...l,...l.slice(1,-1).reverse().map(([x,s])=>[-x,s]),l[0]],2).slice(0,-1),plane=look(hood,[0,1,26],[-1.02,1.02,32],'plan',{sides:once}),o={cell:9,step:16}
 m.art(plane,inset(whole(well),-6.4),amber,.8,o);m.art(plane,inset(whole(well),-5),pale,1,o);m.art(plane,inset(whole(well),-2.4),ink,1.3,o);m.art(plane,whole(well),tar,1.6,o)
 m.gear(plane,[24,226],23,13,{lift:2,sides:once,turn:.1});m.gear(plane,[-23,228],23,13,{lift:2.2,sides:once,turn:.3});m.gear(plane,[2,190],25,13,{lift:2.5,sides:once,turn:.2,spokes:3})
 m.tube(seq(17,i=>{const e=i/8-1,[x,y]=hood(.88,e*.6);return [x,y+.6,263-6*(1-e*e),.2+1.9*(1-e**6)]}),(t,a)=>a<.2||a>.8?pale:yellow,{n:8,k:0,sides:once,axis:[0,1,0]})
}

// The screen, the roof and the pillars down to the tail.
const eave=rail([312,82,187],[355,82,187],[375,79.5,192],[400,78,194],[437,77.5,194.5],[470,77,193],[500,76.5,185.6],[540,79.5,170.6],[575,85,155.6],[600,89,149.4],[640,91,136],[665,88,124],[688,80,118])
const ridge=rail([338,194],[355,199],[372,202],[392,204],[437,205],[475,203.6],[500,199])
const pillar=(u,v)=>{
 const s=lerp(lerp(312,355,clamp(v,0,1)),688,u),q=clamp(s,312,686),[a,b]=belt(q),[c,d]=eave(s),k=clamp((d-b)/45,0,1)
 return v>1?[c-5*(v-1),d+(s<497?.5:-1.6)*(v-1),s]:[lerp(a,c,v)+3.6*sin(PI*v)*k,lerp(b,d,v)+2*sin(PI*v)*k,s]
}
const screen=(k,v)=>{const j=abs(k);return [lerp(98,81,v)*k,lerp(157-7*j**2.2,193.4-6.6*j**2.4,v)+2*sin(PI*v)*(1-j),lerp(273+38*j**2.2,339+16*j**2,v)]}
const roof=(u,k)=>{const j=abs(k),s=lerp(338+17*j*j,499-7*j*j,u),[x,y]=eave(max(s,355));return [x*k,lerp(y,ridge(s),1-j**2.4),s]}
const back=(s,k)=>{const [x,y]=eave(s);return [(x-3)*k,y-3+rail([490,14],[515,9],[545,3],[580,-3],[620,-7],[680,-5])(s)*(1-k*k),s+7*(1-k*k)*(1-smooth(495,560,s))]}
function cabin(m){
 const us=[0,.03,.07,.12,.18,.25,.33,.41,.49,.55,.61,.67,.73,.79,.85,.91,.96,1],vs=[-.05,0,.2,.4,.6,.8,.93,1,1.25,1.6,2.4]
 m.loft(us.map(u=>vs.map(v=>pillar(u,v))),(j,i)=>i>7?yellow+.5:yellow,{out:([x,y])=>[x,(y-130)*.6,0]})
 const ks=[0,.15,.3,.45,.6,.72,.84,.93,1]
 m.loft([0,.03,.08,.16,.26,.38,.5,.62,.74,.86,.95,1].map(u=>ks.map(k=>roof(u,k))),(j,i)=>j<2?pale:yellow,{out:[0,1,0]})
 m.loft([-.06,0,.15,.3,.45,.6,.75,.9,1].map(v=>ks.map(k=>screen(k,v))),glass,{out:[0,.6,-1]})
 // The screen in its black border, with light across one side of it.
 const on=look(screen,[-1,1,30],[0,1,10],'front',{sides:once}),lay=(l,mat,k,o)=>m.fill(on,A(path(l,2)),mat,k,{cell:9,...o})
 lay([[158,770,1],[200,766,1],[178,811,1],[127,811,1]],pane,.8);lay([[149,775,1],[158,770,1],[138,811,1],[127,811,1]],sheen,1.1);lay([[294,767,1],[305,770,1],[331,811,1],[291,811,1],[294,790]],pane,.8)
 const vs1=[-.06,0,.2,.4,.6,.8,.92,1];m.loft([0,1,2].map(j=>vs1.map(v=>j<2?along(screen(.94+j*.06,v),[0,.6,-1],.5):along(pillar(0,v),[1,0,0],-.4))),yellow,{out:[.3,.4,-1]})
 m.tube([...seq(8,i=>{const [x,y,s]=screen(.94,-.04+i/8);return [x,y+.7,s-.9,1.7]}),...[.93,.88,.78,.66,.5,.33,.16,0].map(k=>{const [x,y,s]=roof(0,k);return [x,y+.2,s-1.2,2.2]})],ink+.5,{n:7,k:3,axis:[0,1,0]})
 m.tube(seq(13,i=>{const k=i/12,[x,y,s]=screen(k,-.01);return [x,y+.6,s-1.4,1.7]}),ink+.5,{n:5,k:0,axis:[0,1,0]})
 // The windows in the side, and the post between them.
 const side=look(pillar,[0,1,40],[0,1,10],'side'),fill=(l,mat,k=.7,o)=>m.fill(side,L(path(l,3)),mat,k,{cell:10,...o})
 fill([[356,470.6,1],[374,466],[400,464],[437,463.6],[470,465.6],[492,471],[520,481],[550,494,1],[520,484.6],[492,476],[470,469.6],[437,467.6],[400,467.6],[378,469],[362,474,1]],pale)
 fill([[530,497,1],[545,493],[560,499],[572,505.4],[590,509.4,1],[560,509],[540,505]],honey)
 const window=[[320,511.6,1],[331,499],[343,488],[355,479],[368,472.4],[384,469.4],[410,468.6],[440,469],[470,472],[496,480],[514,488.4],[527,497.4,1],[516,501.4],[496,505.4],[470,508.8],[440,511],[400,512.6],[360,512.8]]
 const shape=L(path([...window,window[0]],3)).slice(0,-1);m.art(side,inset(shape,-2.4),ink,1,{cell:10});m.art(side,shape,glass,1.3,{cell:10})
 fill([[348,512,1],[380,470.4,1],[402,469.4,1],[384,512,1]],pane,1.6);fill([[463.4,509.4,1],[465.4,472,1],[472,472.8,1],[471,508.6,1]],ink,1.7);fill([[465.6,508.6,1],[467.4,473.6,1],[470.4,474,1],[469.4,508,1]],iron,2)
 // The ring of the roof casts a shadow, and a gear lies on the dark disc inside it.
 const top=look(roof,[0,1,20],[-1,1,20],'plan',{sides:once}),o={cell:10,step:14}
 m.art(top,ellipse(0,441,68,62,36).map(([x,s])=>[clamp(x,-74,74),min(s,488)]),amber,.6,o);m.art(top,ellipse(0,437,57,54,36),ink,.9,o);m.art(top,ellipse(0,437,54,51,36),earth,1.2,o)
 m.gear(top,[0,437],45,14,{lift:1.7,tone:copper,sides:once,hole:.74})
}
// The rear window falls away under the reactor to a dark deck.
function bay(m){
 const ss=[490,496,505,515,528,545,562,580,600,622,645,665,680],ks=[0,.2,.4,.6,.76,.88,.96,1]
 m.loft(ss.map(s=>ks.map(k=>back(s,k))),(j,i)=>ss[j]>=600?pitch:glass,{out:[0,1,.4]})
 const on=look(back,[490,680,24],[0,1,12],'plan');m.fill(on,[[24,508],[48,503],[70,535],[70,560],[40,545],[26,530]],pane,.8,{cell:10});m.fill(on,[[70,570],[76,600],[76,618],[50,610],[52,580]],pane,.8,{cell:10})
}

// The rear bumper stands out from the haunches and wraps round the tail. Its
// outline is measured along itself from where it leaves the flank.
function outline(points){
 const l=path(points,5),d=[0];for(let i=1;i<l.length;i++)d.push(d[i-1]+Math.hypot(l[i][0]-l[i-1][0],l[i][1]-l[i-1][1]))
 const long=d.at(-1),at=a=>{let i=1;while(i<d.length-1&&d[i]<a)i++;const t=(a-d[i-1])/(d[i]-d[i-1]);return [lerp(l[i-1][0],l[i][0],t),lerp(l[i-1][1],l[i][1],t)]}
 const way=a=>{const p=at(max(0,a-3)),q=at(min(long,a+3)),k=Math.hypot(q[0]-p[0],q[1]-p[1]);return [(q[1]-p[1])/k,-(q[0]-p[0])/k]}
 // Where it reaches a station along the side, or a distance from the centreline.
 const find=(axis,v,from,to)=>{let lo=from,hi=to;const up=at(to)[axis]>at(from)[axis];for(let i=0;i<24;i++){const m=(lo+hi)/2;if(at(m)[axis]<v===up)lo=m;else hi=m}return (lo+hi)/2}
 return {long,at,way,find}
}
const tailing=outline([[125,488],[128.5,498],[134,510],[138,525],[139.6,552],[139.6,585],[138,612],[134,640],[126.5,664],[117.6,679],[106,689],[92,694.4],[70,697.4],[40,698.8],[0,699],[-4,699]])
const widest=tailing.find(1,560,0,100)
const tuck=rail([60,56,42],[64,40,30],[66.5,30,20],[69,24,14.6],[73,18.6,10],[80,12.6,6],[90,6.4,3],[100,2.2,1],[108,0,0],[113,.4,.3],[116,2.5,1.6],[118,6,6],[119,16,14])
const flare=(a,y)=>{const [x,s]=tailing.at(a),[u,v]=tailing.way(a),[p,q]=tuck(y),d=lerp(q,p,smooth(630,690,s));return [max(-3,x-u*d),y,s-v*d]}
const fromSide=s=>tailing.find(1,s,0,tailing.find(0,92,widest,tailing.long)),fromRear=x=>tailing.find(0,x,widest,tailing.long)
const leading=rail([64,496],[70,500],[80,508],[92,519],[104,531],[111,540],[115,550],[117,562],[119,574])
function bumper(m,tail){
 const ys=[60,64,66.5,69,73,80,88,96,104,110,114,116,117.4,118.4,119],n=44,from=y=>fromSide(leading(y))
 const starts=ys.map(from),grid=ys.map((y,j)=>seq(n+1,i=>flare(lerp(starts[j],tailing.long,i/n),y)))
 const cut=30,tone=(j,skirt=tar)=>j<3?skirt:j<5?amber:j<12?yellow:pale
 m.loft(grid.map((r,j)=>[[r[0][0]-13,r[0][1],r[0][2]-1],...r.slice(0,cut+1)]),j=>tone(j),{out:[1,0,.3]});tail.loft(grid.map(r=>r.slice(cut)),(j,i)=>tone(j,grid.at(-1)[cut+i][0]<58?tar+.5:tar),{out:([x,,s])=>[x*.4,0,1]})
 // The deck between the rear window and the lip of the tail.
 tail.loft([...[646,658,669].map(s=>seq(8,i=>[i*14,121.4-(s-646)*.07-(i*14)**2*.0002,s])),seq(8,i=>flare(fromRear(i*14),118.6))],yellow,{out:[0,1,0]})
 tail.tube([[96,119.6,656,3],[94,118.6,668,3.4],[89,117.4,680,3.4],[80,116.6,690,3]],yellow+.5,{n:8,k:2})
 const on={sides:both,f:flare,at:(a,y,lift=0)=>{const e=.5,p=flare(a,y),q=unit(cross(diff(flare(a+e,y),flare(a-e,y)),diff(flare(a,y+e),flare(a,y-e)))),k=q[0]*tailing.way(a)[0]+q[2]*tailing.way(a)[1]<0?-1:1;return [along(p,q,k*lift),scale(q,k)]}}
 const S=l=>L(l).map(([s,y,c])=>[fromSide(s),y,c]),B=l=>R(l).map(([x,y,c])=>[fromRear(max(-1.6,x)),y,c]),o={cell:9,step:12}
 const put=(l,mat,k=.6,to=tail)=>to.art(on,l,mat,k,o),draw=(l,w,mat,k=1,q)=>tail.stroke(on,l,w,mat,k,q)
 // One dark window runs from the side round to the tail lamps. The side of it is
 // part of the shell, as it shows from the front too.
 const window=[...S(hard([[541.6,578.6],[561,557.4],[572,553.4],[640,552.4]])),...B(hard([[724,864.6],[690,864.6],[676,865]])),...B([[668.6,868]]),...B(hard([[655,892.6],[660,896],[700,896.6],[745,896]])),...S(hard([[640,579.4]]))].map(p=>p.slice(0,2))
 put(inset(window,-3.6),amber,.5,m);put(inset(window,-2.4),ink,.8,m);put(window,tar,1.1,m)
 put(S([[548,575.6],[564,560],[576,557],[600,556.6],[584,575.6]]),soot,1.3,m);put([...S([[612,576]]),...S([[628,556]]),...B([[742,868],[716,868],[722,893],[742,892]])],soot,1.3,m)
 // A cyan light on the side and a red one behind.
 const bar=(l,mat,k,to)=>put(l,mat,k,to)
 bar(S([[594,573.4],[605,558.6],[672,558.6],[664,573.4]]),abyss,1.5,m);bar(S([[598,572],[608,560],[670,560],[661,572]]),teal,1.7,m);bar(S([[602,571],[610,561.4],[668,561.4],[660,571]]),cyan,1.9,m)
 bar(S([[608.6,562.6],[665.6,562.6],[664,564.8],[607,564.8]]),white,2.1,m);bar(S([[605,567.6],[661.6,567.6],[660,569.8],[603.4,569.8]]),white,2.1,m)
 bar(B([[666,888.6],[672,870],[740,870],[736,888.6]]),burnt,1.5);bar(B([[668,887.4],[676,871.6],[738.6,871.6],[734,887.4]]),cherry,1.7);bar(B([[669,886.4],[677,872.6],[738,872.6],[732.6,886.4]]),red,1.9)
 bar(B([[677.4,873.4],[737,873.4],[735.6,878.4],[675,878.4]]),lamp,2.1);bar(B([[672.6,881],[734.4,881],[732.4,886],[670.4,886]]),lamp,2.1);bar(B([[678.6,874.6],[736,874.6],[735,877.4],[677,877.4]]),white,2.3);bar(B([[674,882],[733.4,882],[732,885],[672.4,885]]),white,2.3)
 // Light under the lamps, and the dark notch below the reactor.
 put([...B([[655,898.4],[765,898.4]]),...S([[600,581.6],[600,584]]),...B([[765,901],[653,901]])].map(p=>p.slice(0,2)),pale,.6)
 draw([...B([[640,865],[646,878],[652,893],[656,899]])],6,amber,.55,{taper:tips})
 const plate=tail.panel((x,y)=>[x,y,700.4-(y<108?tuck(y)[0]:0)],[0,100],[0,0,1],once),dark=(l,mat,k)=>tail.art(plate,mirror(l.map(([x,y])=>[x,270-(y-677)/1.151])),mat,k,{cell:9})
 dark([[34.6,851],[31.4,872],[24.6,890],[20.4,898]],ink,.3);dark([[31.4,851],[28.2,871],[22,888],[18,894.4]],tar,.6);tail.art(plate,[[12,106],[27.6,106],[18.6,86],[12,85]],soot,.9,{cell:9,sides:both})
}

// The bumper is one bead: under the clock, along the front, down to the sill
// and up again to the tail.
const face=[0,83],belted=[...[-94,-86,-72,-54,-38,-26].map(a=>[53*cos(a*rad),83+53*sin(a*rad),113.6,4.2]),[54.4,69.8,115,4.5],[61,75.4,118,4.8],[72,77.6,125.6,5],[90,78,136,5.2],[108,77.8,148,5.3],[122,77.2,163,5.4],[131,76.6,182,5.5],[137,76.2,210,5.6],[139.4,76.2,240,5.8],[136.6,76.6,268,6],[131.6,76.4,287,6.2],[127.6,73,297],[124,65,305.6],[119.6,54.6,313.6,5.8],[116.4,47.4,322,5.4],[115,44.8,334,5.2],[114.8,44.2,370,5.2],[114.8,44.2,430,5.2],[115,44.4,468,5.2],[116.6,47,480,5.5],[120,54.4,491],[126,62.6,501],[131.2,71.4,509.6],[135.4,82,519],[138,94,530],[139.4,103.6,541],[140,109,552,6.4],[140.2,111,566,6],[139.8,111.2,585,6],[138.2,111.2,612,6],[134.2,111.4,640,6],[126.6,111.8,664,5.6],[117.6,112.4,679,4.6],[106,113.2,688,3.2],[92,112.6,690.4,1.8],[78,111,688.4,.5]]
function belly(m){
 const bands=[[.66,amber],[.3,pale],[-.34,yellow],[-1,amber]],up=([x,y,s])=>{const w=s<130?1-smooth(47,62,x):0,l=Math.hypot(x,83-y)||1;return unit([-x/l*w,w*(83-y)/l+1-w,0])}
 m.trim(belted.map(([x,y,s,h=6.8])=>[x,y,s,h,min(5,h*.7)]),{bands,n:16,k:3,up,cap:[0,0]})
 // A line above the bead where it runs along the haunch and the tail.
 m.tube(belted.filter(p=>p[2]>524&&p[0]>90).map(([x,y,s,h=5.8])=>{const [u,v]=tailing.way(tailing.find(1,s,0,tailing.long)),d=h*.8+2;return [x-u*d,y+h*.72+1.2,s-v*d,s>690?.2:1.2]}),ink+.5,{n:6,k:3})
 m.tube(belted.filter(p=>p[2]>180&&p[2]<300).map(([x,y,s,h=5.8],i,l)=>[x-1.7,y+h*.95+.8,s,i&&i<l.length-1?1.3:.3]),ink+.5,{n:6,k:3})
 // Dark under the overhang, so nothing shows between it and the hull.
 const under=belted.slice(5,29);m.loft([under.map(([x,y,s])=>[x-2,y,s]),under.map(([x,y,s])=>[x-3,y-6,s]),under.map(([x,y,s])=>[x*.7,y-9,s])],()=>pitch+.5,{out:[0,-1,0]})
 // The sill: a line of light between the door and the bead.
 const sill=(s,y)=>[116.4-(64-y)*.04,y,s];m.loft([66,58,46].map(y=>seq(9,i=>sill(lerp(317,490,i/8),y))),(j,i)=>burnt,{out:[1,0,0]})
 const on=m.panel(sill,[400,55],[1,0,0]),o={cell:60};for(const [l,mat,k] of [[[[312,593],[496,593],[494,597],[314,597]],ink,.5],[[[320,600],[487,600],[482,607.6],[324,607.6]],ember,.6],[[[322,601],[485,601],[481,606.6],[326,606.6]],flame,.9],[[[323.4,601.8],[483,601.8],[480,605.8],[326.4,605.8]],white,1.2]])m.fill(on,L(hard(l)),mat,k,o)
}

// The hull: a dark tub. Each level is the plan of the car, drawn in.
const plan=outline([[-4,121],[0,121],[30,121.5],[50,123],[66,129],[82,137],[100,147],[116,161],[127,181],[134.5,210],[137,240],[134.5,268],[128.5,298],[127,325],[127,400],[127,480],[130,510],[135,540],[136,575],[134,610],[128,640],[118,662],[104,678],[85,688],[60,692],[30,693],[0,693],[-4,693]].map((p,i,l)=>p))
const levels=rail([27,.28,146,572],[30,.4,138,584],[35,.54,133,598],[39,.67,131,607],[43,.76,129,615],[48,.82,127,624],[56,.875,125,636],[66,.905,123,652],[76,.92,122,672],[90,.925,122,684])
const tub=(a,y)=>{const [x,s]=plan.at(a),[k,f,b]=levels(y);return [x*k,y,s<400?400-(400-s)*(400-f)/279:400+(s-400)*(b-400)/293]}
function hull(m,under){
 const ys=[27,30,35,39,43,48,56,66,76],n=64
 m.loft([seq(n+1,i=>{const [,y,s]=tub(plan.long*i/n,27);return [0,y,s]}),...ys.map(y=>seq(n+1,i=>tub(plan.long*i/n,y)))],(j,i)=>j<4?pitch:tar,{out:([x,y,s])=>[x,(y-60)*2,(s-400)*.5]})
 for(const [s,x,l,low] of [[147,72,31,25]])under.prism([[41,1.04],[33,.92],[27,.7],[low,.4]].map(([y,k])=>ellipse(0,0,x*k,l*k,24).map(([a,b])=>[a,y,s+b])),j=>j?pitch:tar,{sides:once,ends:[tar,pitch]})
 const half=plan.long*.55,on={sides:both,f:tub,at:(a,y,lift=0)=>{const e=.5,p=tub(a,y),q=unit(cross(diff(tub(a+e,y),tub(a-e,y)),diff(tub(a,y+e),tub(a,y-e)))),k=q[0]*plan.way(a)[0]+q[2]*plan.way(a)[1]<0?-1:1;return [along(p,q,k*lift),scale(q,k)]}}
 const mid=plan.find(1,240,0,half),end=plan.long,late=plan.find(1,560,mid,end)
 // Side, front and rear drawings, traced back to the outline of each level.
 const S=l=>L(l).map(([s,y,c])=>{const [,f,b]=levels(y);return [plan.find(1,s<400?400-(400-s)*279/(400-f):400+(s-400)*293/(b-400),0,end),y,c]}),F=l=>A(l).map(([x,y,c])=>[plan.find(0,x/levels(y)[0],0,mid),y,c]),B=l=>R(l).map(([x,y,c])=>[plan.find(0,max(-1.6,x)/levels(y)[0],late,end),y,c])
 const o={cell:9,step:7},put=(l,mat,k=.6)=>m.art(on,l,mat,k,o)
 // Points given on the car itself, by their distance from the centreline or station.
 const G=l=>l.map(([k,v,y])=>k?S([[v,657-y]])[0].slice(0,2):[plan.find(0,v/levels(y)[0],0,mid),y])
 // Grey panels in front, over a line of neon that steps up past the fender.
 put(G([[0,58,70],[0,90,70],[1,160,69],[1,236,69],[1,222,55],[1,208,48],[1,150,51],[0,90,51],[0,52,49.6]]),soot,.6);put(G([[1,206,69],[1,238,69],[1,222,55],[1,208,48],[1,186,49]]),iron,.8)
 const neon=G([[0,44,45],[0,64,46],[0,82,46.4],[1,158,45],[1,180,43.6],[1,199,43.6],[1,211,46],[1,223,52],[1,233,57],[1,243,58.6],[1,270,58.8],[1,298,58.8]])
 for(const [w,mat,k] of [[10,burnt,.9],[7.4,ember,1.2],[5.4,flame,1.5]])m.stroke(on,neon,w,mat,k,{n:3})
 m.stroke(on,neon.slice(4),3,lamp,1.8,{n:3,taper:t=>min(1,5*t)})
 // Front lamps, one round each corner.
 const lampOf=(q,k)=>{put(inset(q,-2.6),burnt,k);put(inset(q,-1.3),ember,k+.2);put(q,flame,k+.4)}
 const fog=G([[0,73,66.6],[0,92,66],[1,160,64.6],[1,181,63.8],[1,173,55],[1,156,55.8],[0,92,56.6],[0,69,57.2]]);lampOf(fog,1)
 for(const [y,from,to] of [[63,2.5,4],[58.8,.5,7]]){const [a]=G([[0,71.6,y]])[0],[b]=G([[1,175.6,y]])[0];m.stroke(on,seq(9,i=>[lerp(a+from,b-to+3,i/8),y+(1-i/8)*2]),3,lamp,1.8,{n:1})}
 // Lamps along the foot of the tail.
 const rest=S([[507,617],[530,602],[575,602],[552,617]]).map(p=>p.slice(0,2));lampOf(rest,.9);m.art(on,inset(rest,1),lamp,1.6,o);m.art(on,inset(rest,3.6),flame,1.8,o)
 const mark=B([[607.4,920],[659,920],[646,933],[607.4,933]]).map(p=>p.slice(0,2)),grow=(l,d)=>l.map(([a,y],i)=>[i===0||i===3?a:a-d*1.4,y+(i<2?d:-d)])
 put(grow(mark,4),burnt,.9);put(grow(mark,1.8),ember,1.1);put(mark,flame,1.3);put(B([[607.4,921.4],[655.6,921.4],[652,924.6],[607.4,924.6]]),lamp,1.6);put(B([[607.4,928.8],[648.6,928.8],[645,932],[607.4,932]]),lamp,1.6)
}

// The clock in place of a grille.
const dial=107
function clock(m){
 const f=(r,a,d)=>[r*cos(a),face[1]+r*sin(a),dial+d],shine=a=>{const h=cos(a-2);return h>.8?gilt:h>.3?brass:h>-.4?bronze:h>-.85?copper:umber},inside=a=>{const h=cos(a-2);return h>.6?umber:h>-.3?copper:h>-.8?bronze:brass}
 m.turn(f,[[26,39],[14,40],[13,44],[8,46.6],[2,47.4],[-2,46.9],[-4,45.6],[-4.4,44.4],[-3,42.6],[-1,42],[0,41],[0,.1]],[pitch,umber,copper,shine,shine,pale,gilt,inside,ink,sand,cream],{n:48,sides:once,bare:j=>j>6})
 m.turn(f,[[9,45],[2.4,46.8],[2,50.6],[6,51]],ink+.5,{n:48,sides:once})
 const on=m.panel((a,b)=>[-a,face[1]+b,dial],[1,1],[0,0,-1],once,.2),o={cell:80}
 m.art(on,ellipse(0,0,24.6),ink,.4,o);m.art(on,ellipse(0,0,23),soot,.7,o);m.art(on,cog(0,0,20.6,12,.15,.13),copper,1,o);m.art(on,ellipse(0,0,14.6),pitch,1.2,o)
 for(let i=0;i<4;i++){const a=i*PI/2,at=(q,d)=>[q*cos(a)-d*sin(a),q*sin(a)+d*cos(a)];m.art(on,[at(8,-1.3),at(21,-1.3),at(21,1.3),at(8,1.3)],bronze,1.4,o)}
 hours.forEach((text,i)=>{
  const a=PI/2-tau*i/12,at=([x,y])=>{const r=32.6+y;return [r*cos(a)+x*sin(a),r*sin(a)-x*cos(a)]}
  for(const [l,w] of numeral(text,10.6))m.line(on,l.map(at),w,ink,{n:1,lift:.5});m.line(on,[at([0,8]),at([0,9.4])],1,ink,{n:1,lift:.5})
 })
 // Ten past ten.
 for(const [x,y,w] of [[-23.6,17.4,2.4],[31.4,21,2.2]]){
  const l=Math.hypot(x,y),u=[x/l,y/l],at=(q,d)=>[u[0]*q-u[1]*d,u[1]*q+u[0]*d],hand=k=>[at(-k,-w*.7-k),at(l*.45,-w-k*.8),at(l+k*2,-.2),at(l+k*2,.2),at(l*.45,w+k*.8),at(-k,w*.7+k)]
  m.art(on,hand(1),ink,2.4,o);m.art(on,hand(0),brass,2.8,o);m.art(on,[at(0,0),at(l*.45,0),at(l,0),at(l*.45,w)],gilt,3,o)
 }
 m.turn(f,[[-1,7.6],[-4.4,7.4],[-5.6,6],[-5.8,4.2],[-9,3.6],[-10,2],[-10.2,.1]],[ink,brass,bronze,ink,gilt,pale],{n:20,sides:once,bare:()=>true})
}
function lamps(m){
 const f=(r,a,d)=>orbit(r,a,d);m.turn(f,[[-6,26],[-1.4,28.6],[.6,28.8],[1.4,27.4],[1.4,25]],ink+.5,{n:36})
 const shine=a=>{const h=sin(a+.4);return h>.75?gilt:h>.2?brass:h>-.5?bronze:copper},inside=a=>sin(a+.4)>.1?umber:copper
 m.turn(f,[[-14,24],[0,26],[3.4,26],[5,24.6],[5.2,22.4],[2.6,20.2],[1,19.4],[1,17],[1.4,16.4],[1.4,.1]],[bronze,shine,shine,gilt,shine,inside,ember,flame,lamp],{n:36,bare:j=>j>4})
 const on=m.panel((a,b)=>orbit(Math.hypot(a,b),Math.atan2(b,a),1.4),[2,2],ahead,both,.2);for(const y of [-10.4,-4.2,2,8.2]){const w=Math.sqrt(max(0,15.4**2-y*y));m.line(on,[[-w,y],[w,y]],1.9,flame,{n:1,lift:.5})}
}

// Mirrors, yellow in front with dark glass behind.
function mirrors(m){
 const cut=x=>361.6+(x-118)*.12,rings=[[101.6,350,8,6],[103.4,350,12,8],[108,350,15.6,9.8],[115,351,17,10.6],[122,352.4,16.4,10.2],[128,354,14.4,9],[133,356,11,7],[136,357.4,6,4],[137,358,.4,.4]].map(([x,s,w,h])=>seq(20,i=>{const a=tau*i/20;return [x,157+h*sin(a),min(cut(x),s+w*cos(a))]}))
 m.prism(rings,(j,i)=>i<3||i>16?honey:i<10?i>4&&i<8?pale:yellow:i<12?honey:amber,{ends:[amber,honey]})
 const back=m.panel((x,y)=>[x,y,cut(x)],[118,157],[0,0,1]),shape=path([[106,157],[108.6,161.6],[116,163.4],[125,162],[130.6,158],[128,153.4],[118,151],[109,151.4],[106,157]],2).slice(0,-1);m.fill(back,inset(shape,-1.6),ink,.5,{cell:30});m.fill(back,shape,iron,.9,{cell:30})
 m.tube([[111,151,346,4.4],[114,145,339,4.2],[112,138.6,332,4.6]],(t,a)=>t<.5?honey:amber,{n:8,k:2})
}

// The reactor on the tail: rings of brass round a tube of light.
const core=160
function reactor(m,tail){
 const f=(r,a,d)=>[r*cos(a),core+r*sin(a),d],o=(n=36)=>({n,sides:once})
 m.turn((r,a,d)=>[r*cos(a),core-3+r*sin(a),d],[[548,8],[549,17],[561,18],[562,24],[565,25.6],[574,25.6],[576,23.6],[576,8]],[gun,gun,copper,gilt,metal,copper,gun],o())
 m.turn(f,[[570,10],[571,27],[588,28.6],[588,20]],[gun,gun,gun],o());m.turn(f,[[611,33],[620,33.6],[621,32]],[gun,ink],o())
 // A wide band round its front end shows on either side from behind.
 m.turn((r,a,d)=>[r*cos(a)*1.56,core+r*sin(a),d],[[585,24],[586,32],[590,36],[596,38],[610,38],[614,36.4],[614.6,31.4],[611,29.6],[609,20]],[copper,gilt,brass,metal,gilt,metal,ink,gun],{n:48,sides:once})
 // Thirteen bars of light in blue glass.
 const glow=a=>[azure,teal,azure,cyan,white,cyan][Math.floor(((a/tau*13)%1)*6)]
 m.turn(f,[[620,32],[624,32.4],[626.6,32.4],[664.4,32.4],[667,32.4],[671,32]],[abyss,a=>azure,glow,a=>azure,abyss],o(78))
 m.turn(f,[[670,31],[670.4,34],[683,34.6],[684,36]],[ink,gun,copper],o())
 tail.turn(f,[[683,35],[684,38],[687,39.6],[705,40],[711,38.6],[713,36.4],[712.4,33.6],[709,31],[707,28.4],[707,25.6],[707,.1]],[copper,gilt,metal,metal,brass,pale,a=>sin(a)>0?copper:bronze,ink,ink,teal],{n:48,sides:once,bare:j=>j>5})
 const disc=(l,k)=>tail.turn((r,a,d)=>f(r,a,707+k),[[0,l[0]],[.01,l[1]]],[l[2]],{n:l[3]??36,sides:once,bare:()=>true})
 disc([25.6,17.6,azure],.4);disc([23,19,a=>[teal,ice,white,teal][Math.floor(a/tau*40+.5)%4],40],.8);disc([17.6,16,teal],.6);disc([16,12.4,cyan],.8);disc([12.6,.1,white],1)
 // The handle over it, and one on each side below the haunches' edge.
 const brassy=tubed(),lit=(t,a)=>{const u=abs((a+.5)%1-.5);return t<.06||t>.94?teal:u<.07||u>.2&&u<.28?white:u<.38?cyan:azure}
 m.tube([[0,190,583,6.4],[0,206,585,6.8],[0,215,592,7],[0,218.6,603,7],[0,218.6,619,7]],brassy,{n:12,k:3,sides:once,axis:[0,1,0]});m.tube([[0,218,617,5.4],[0,214.6,662,5.4]],lit,{n:14,k:4,sides:once,axis:[0,1,0]});m.tube([[0,214.6,660,6.2],[0,212.6,671,6.2],[0,206.6,681,6.2],[0,196,688,6.2]],brassy,{n:12,k:3,sides:once,axis:[0,1,0]})
 m.tube([[52,140,604,6.4],[57,140,624,6.4],[59.4,139.6,644,6.4],[58,137.2,660,6.4],[53,131.6,674,6.4],[46.4,122.4,684,6.2],[41,111,688,5.6]],brassy,{n:12,k:3,axis:[0,1,0]})
 // Pipes from the roof, and one from below into the notch in the tail.
 m.tube([[33,197,482,6.4],[31,193.6,500,6.8],[26,184,526,7],[19,172,554,7]],brassy,{n:10,k:2,axis:[0,1,0]});m.brick([-7,7],[164,188],[500,552],{top:taupe,wall:umber},{b:1.5,sides:once,warp:([x,y,s])=>[x,y+(526-s)*.36,s]})
 const notch=tail.panel((x,y)=>[x,y,699.4-(y<108?tuck(y)[0]:0)],[0,90],[0,0,1],once);tail.art(notch,[[-11.4,118],[11.4,118],[11.4,88],[9.4,82.6],[5,80],[-5,80],[-9.4,82.6],[-11.4,88]],ink,2.2,{cell:9})
 tail.tube([[0,130,691,8.2],[0,115,696,8.6],[0,103,696.4,8.8],[0,92,693.6,8.8],[0,85.6,690.6,8],[0,82,688.8,5],[0,81.4,688.4,.4]],(t,a)=>{const u=abs((a+.5)%1-.5);return u<.05?gilt:u<.13?brass:u<.24?bronze:copper},{n:20,k:3,sides:once,axis:[0,0,1]})
}

// A ring of numerals round an hourglass that leans back, under a hoop.
const hub=437
function ornament(m){
 const f=(r,a,d)=>[r*cos(a),d,hub+r*sin(a)],shade=a=>{const h=(a/tau*12+.5)%1;return h<.1?umber:h>.3&&h<.8?bronze:copper}
 // Its inner wall is in two halves, so that the outer one is the longest.
 m.turn(f,[[203,55],[203,61],[204.4,62],[214.4,62],[216,60.6],[216,55.6],[214.6,54.4],[209,54.6],[203,55]],[umber,copper,shade,pale,brass,gilt,copper,copper],{n:72,sides:once})
 const wall=m.panel((a,y)=>[62*cos(a/62),y,hub-62*sin(a/62)],[0,209],[1,0,0],once,.2)
 // The panel is wound from the right, so its outside has to be told apart.
 const outside={sides:once,f:wall.f,at:(a,y,lift=0)=>{const q=[cos(a/62),0,-sin(a/62)];return [along(wall.f(a,y),q,lift),q]}}
 hours.forEach((text,i)=>{const a=62*(PI/2+tau*i/12);for(const [l,w] of numeral(text,7.4))for(const [k,mat,lift] of [[w+1.1,ember,.5],[w+.1,lamp,.8]])m.line(outside,l.map(([x,y])=>[a+x,209.4+y]),k,mat,{n:1,lift})})
 // The hoop stands across the ring from the front right to the rear left.
 const bow=(a,r=57.4,h=45)=>[r*cos(a)*Math.SQRT1_2,211+h*sin(a),hub-r*cos(a)*Math.SQRT1_2],arch=seq(23,i=>{const a=PI*i/22;return [bow(a,54.6,40.6),bow(a,59.4,45.4)].map(p=>[2.8,-2.8].map(d=>[p[0]+d*Math.SQRT1_2,p[1],p[2]+d*Math.SQRT1_2]))}).map(([[a,b],[c,d]])=>[a,b,d,c])
 m.prism(arch,(j,i)=>i===2?(abs(j-10.5)<7?pale:gilt):i===0?copper:abs(j-10.5)<8?brass:bronze,{sides:once,ends:[copper,copper]})
 m.tube([[0,250,446,4.4],[0,256,449,3.4],[0,259,450,3.2]],(t,a)=>a<.25||a>.75?gilt:bronze,{n:8,k:0,sides:once});m.ball([0,263,453],6.6,yellow,{sides:once,n:16,k:10});m.ball([1.2,266,450.6],3.9,pale,{sides:once,n:10,k:6});m.ball([-1.2,260.4,455],5.8,amber,{sides:once,n:14,k:8})
 for(const [p,q] of [[[27,235,hub-28],[37,242,hub-36]],[[-38,222,hub+38],[-46,227,hub+47]]]){m.tube([[...along(q,diff(p,q),1.6),.6],[...p,1.7],[...q,2]],bronze,{n:7,k:0,sides:once});m.ball(q,4.2,honey,{sides:once,n:12,k:8});m.ball(along(q,[.2,.8,-.5],1.6),3,gilt,{sides:once,n:9,k:6})}
 // The hourglass, turned about its own leaning axis.
 const lean=17*rad,at=(r,a,d)=>[r*cos(a),207+d*cos(lean)-r*sin(a)*sin(lean),431+d*sin(lean)+r*sin(a)*cos(lean)],o={n:24,sides:once}
 m.turn(at,[[0,.1],[0,15],[1,17.4],[4,17.4],[6,14.6],[6,.1]],[copper,copper,brass,gilt,bronze],o)
 m.turn(at,[[39,.1],[39,15],[40,17.4],[42.4,18],[43.4,17],[46,11],[47.4,4],[47.6,.1]],[umber,copper,copper,gilt,brass,honey,pale],o)
 const vessel=[[5,10.6],[7,11],[10,10.8],[13.6,9.4],[17,6.6],[20,3.4],[22,2.4],[24,3.4],[27,6.8],[30.6,9.8],[34.6,11],[37.4,11.2],[39.4,11]],wet=(a,m)=>abs((a/tau*4)%1-.5)<.1?ice:m
 m.turn(at,vessel,[yellow,yellow,yellow,ice,ice,white,white,yellow,yellow,yellow,aqua,aqua].map(t=>a=>wet(a,t)),{n:40,sides:once})
 for(const a of [-PI/4,PI*3/4]){const b=at(15.4,a,3),c=at(15.4,a,41);m.tube([[...b,1.7],[...c,1.7]],(t,a)=>(a<.3||a>.7?brass:copper)+.5,{n:7,k:0,sides:once,axis:[0,0,-1]})}
}

function createClockwork(){
 const shell=new Clockwork(),front=new Clockwork(),stern=new Clockwork(),lid=new Clockwork(),under=new Clockwork()
 flanks(shell);cabin(shell);bay(shell);mirrors(shell);belly(shell);hull(shell,under);bumper(shell,stern);reactor(shell,stern);ornament(shell);bonnet(lid,front);clock(front);lamps(front)
 // The air under the hull, as half its width at points from tail to nose.
 const hover=[[.45,-1.62],[.72,-1.3],[.8,-.5],[.8,1.1],[.7,1.5],[.4,1.78]]
 return {name:'flying clock car',shell:shell.finish(),nose:front.finish(),tail:stern.finish(),hood:lid.finish(),belly:under.finish(),wheels:[],hover,paints,ink:[.02,.004],pipes:[[0,1.104,-2.09,1.3]],jet:['#0a8fff','#3fe4ff','#f4ffff'],height:1.9,half:[.99,2.14],saddle:-.7,streaks:['#ffc502','#08def6'],ultimate:'sword'}
}

return {createClockwork,numeral,hours,cog,ellipse}
})();
