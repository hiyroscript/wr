'use strict'
modules.signal=(()=>{
const {seq,unit,abs,min,max,sin,cos,PI}=modules.mesh
const {clamp,once}=modules.bloom
const {rail,path}=modules.cloud
const {Raider}=modules.raider

// The traffic light: three lamps under long hoods on a black box with a frame. It
// is traced from a large drawing and from side, rear and back views: X from the
// middle, Y above its foot, S from the front of the frame to the back, in quarter
// pixels of the side view. Every tone is the drawings' own and flat, and fades
// between two corners where they do.
const ink=0,pale=1,light=2,edge=3,rim=4,frame=5,panel=6,slate=7,body=8,side=9,shade=10,foot=11,cave=12,rose=13,warm=14,ember=15
const paints=[
 [4,4,5],[167,159,155],[118,115,112],[82,81,82],[64,63,64],[51,51,51],[42,42,42],[67,66,65],[36,36,36],[29,29,29],[22,22,22],[16,16,16],[7,7,7],[132,117,111],[142,95,72],[26,10,7],
 // Red, yellow and green: the wall around the lens, its dark rim, its band in the
 // shade and in full light, the ring inside it, the core, its middle and the glint.
 [52,20,13],[172,0,1],[204,0,1],[254,0,4],[255,53,58],[255,92,94],[255,119,122],[255,146,151],
 [58,34,5],[206,118,6],[231,143,0],[254,184,0],[255,205,0],[255,214,2],[255,222,16],[255,227,99],
 [10,38,12],[5,106,2],[22,170,1],[60,212,3],[99,229,2],[163,245,84]
].map(c=>[...c,8])
// The same paints with a single lamp on, and with none.
const dark=([r,g,b,w],lens)=>lens?[r*.2+9,g*.2+9,b*.2+9,w].map(Math.round):[r*.45,g*.45,b*.45,w].map(Math.round)
const lights=Object.fromEntries([['red',16,24],['yellow',24,32],['green',32,38],['over',0,0]].map(([name,from,to])=>[name,paints.map((c,i)=>i<16||i>=from&&i<to?c:dark(c,i%8>1))]))
const lamps=[
 {at:1202,wall:16,rim:17,dark:18,band:19,ring:20,core:21,heart:22,glint:23,glow:rose},
 {at:737,wall:24,rim:25,dark:26,band:27,ring:28,core:29,heart:30,glint:31,glow:warm},
 {at:273,wall:32,rim:33,dark:33,band:34,ring:35,core:36,heart:36,glint:37,glow:warm}
]
const size=1.1/1475,back=172,hood=242,rad=PI/180
const place=([x,y,s])=>[x*size,y*size,(back/2-s)*size]
// The light falls from the left of the drawing, which is +X.
const stops=(...l)=>t=>{let k=l[0];for(const q of l)if(abs(q[0]-t)<abs(k[0]-t))k=q;return k[1]}

// A rectangle with round corners as a list of corners [x, y, way out in degrees].
const box=(half,y0,y1,r)=>d=>[[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]].flatMap(([u,v,from])=>{
 const q=max(2,r-d),x=u*(half-d-q),y=v>0?y1-d-q:y0+d+q
 return seq(7,i=>{const a=from+15*i;return [x+q*cos(a*rad),y+q*sin(a*rad),a%360]})
})
// How far a hood reaches out of its panel, H above the middle of its lamp.
const reach=rail([-138,3],[-120,14],[-92,50],[-40,117],[5,170],[35,196],[83,220],[130,234],[165,240],[212,hood])
// Everything round is drawn a little wider than high, and the hoods more so.
const oval=1.07,wide=1.15,shell=212,lining=202,face=-30

class Signal extends Raider{
 constructor(){super(place)}
 // Rows of [point, normal, tone]. The colour fades from each to the next.
 web(rows,loop){this.stitch(rows.map(r=>r.map(([p,n,m])=>this.add(p,n,m,1))),loop)}
 // A profile [depth in from the outline, S] swept round a box. TONES has one tone for
 // each strip, or for its two edges. FRONT and REAR close the ends with a face.
 slab(ring,profile,tones,{front,rear}={}){
  const way=profile.slice(1).map(([d,s],i)=>unit([s-profile[i][1],d-profile[i][0],0]))
  const rows=profile.map(([d,s],j)=>{
   const p=way[max(0,j-1)],q=way[min(way.length-1,j)],[u,v]=unit([p[0]+q[0],p[1]+q[1],0])
   const [n,m]=!j&&front!==undefined?unit([u,v-1,0]):j===profile.length-1&&rear!==undefined?unit([u,v+1,0]):[u,v]
   return ring(d).map(([x,y,a])=>[[x,y,s],[n*cos(a*rad),n*sin(a*rad),m],a])
  })
  const pick=(t,[p,n,a])=>[p,n,typeof t==='function'?t(a,p[0],p[1]):t]
  tones.forEach((t,j)=>{const [a,b]=Array.isArray(t)?t:[t,t];this.web([rows[j].map(v=>pick(a,v)),rows[j+1].map(v=>pick(b,v))],true)})
  for(const [t,j,k] of [[front,0,-1],[rear,profile.length-1,1]])if(t!==undefined){
   const [d,s]=profile[j],flat=ring(d+3).map(([x,y,a])=>[[x,y,s],[0,0,k],a]),y=(flat[0][0][1]+flat[21][0][1])/2
   this.web([rows[j],flat,flat.map(()=>[[0,y,s],[0,0,k],90])].map(r=>r.map(v=>pick(t,v))),true)
  }
 }
}

// The frame, the box behind it and the cover on its back.
function casing(m){
 const lip=(a,x,y)=>a>200&&a<340?x<0?light:rim:a<30||a>=340?edge:a<=90?x>0?pale:light:light
 const flank=(high,low)=>a=>a>=45&&a<=135?high:a===30||a===150?edge:a>200&&a<340?foot:low
 m.slab(box(306,0,1475,52),[[7,0],[0,6],[0,60],[3,62]],[lip,[flank(light,panel),flank(slate,side)],flank(slate,side)],
  {front:(a,x,y)=>y>1200?frame:y<200?body:frame,rear:side})
 m.slab(box(301,7,1468,46),[[0,60],[0,76],[0,141],[9,151]],[ink,[flank(edge,side),flank(slate,body)],a=>a>150&&a<=210?light:a>210||a<30?rim:edge],{rear:a=>a>200&&a<340?side:body})
 // An ink line all round the cover, its edge and the seam across it.
 const rear={sides:once,at:(x,y,lift=0)=>[[x,y,151+lift],[0,0,1]]},cover={sides:once,at:(x,y,lift=0)=>[[x,y,back+lift],[0,0,1]]}
 const lid=box(264,40,1435,36)
 m.art(rear,lid(-10),ink,1.5,{cell:3e3})
 m.slab(lid,[[0,150],[0,back-7],[6,back]],[foot,a=>a>200&&a<340?rim:a>=45&&a<=200?edge:rim],{rear:side})
 m.line(cover,[[-258,738],[258,738]],3,ink,{n:1,lift:1.5});m.line(cover,[[-230,734.5],[226,734.5]],3,rim,{n:1,lift:1.5})
 // A small glint high up on the right.
 m.line({sides:once,at:(x,y,lift=0)=>[[x,y,147+lift],unit([1,0,1])]},[[295,1392],[296,1340],[295,1268]],6,rose,{lift:3,taper:t=>min(1,5*t,4*(1-t))})
}
// The panel of a lamp stands on the frame inside a line of ink.
function door(m,{at}){
 const ring=box(266,at-216,at+230,30),mount={sides:once,at:(x,y,lift=0)=>[[x,y,-lift],[0,0,-1]]},front={sides:once,at:(x,y,lift=0)=>[[x,y,face-lift],[0,0,-1]]}
 for(const [a,b] of [[[-15,0],[-15,-15]],[[-15,-15],[2,-15]]])m.web([a,b].map(([d,s])=>ring(d).map(([x,y,w])=>[[x,y,s],a[0]===b[0]?[cos(w*rad),sin(w*rad),0]:[0,0,-1],ink+.5])),true)
 m.slab(ring,[[5,face],[0,face+5],[0,-13]],[(a,x)=>a>200&&a<340?body:a>=45&&a<=135?x<0?pale:light:a>135?edge:rim,foot],{front:panel})
 // Its hood throws a shadow down to the right, over the edge of the lowest panel.
 const disc=(r,x=0,y=0)=>seq(48,i=>{const a=i*7.5,k=a>221&&a<319?oval+(wide-oval)*(abs(a-270)/49)**2:wide;return [x+r*k*cos(a*rad),at+y+r*sin(a*rad)]}),within=(l,x,y0,y1)=>l.map(([a,b])=>[clamp(a,-x,x),clamp(b,y0,y1)])
 m.art(front,within(disc(230,-10,-14),261,at-210,at+224),shade,1.5,{cell:3e3})
 m.art(front,disc(shell+13),ink,3,{cell:3e3})
 if(at<300)m.art(mount,within(disc(230,-10,-14),290,10,60),side,1.4,{cell:3e3})
}
function lamp(m,{at,wall,rim:brink,dark,band,ring,core,heart,glint}){
 // The housing: a short tube with a bright lip, and inside it the coloured wall and
 // a ring of ink. R out from the middle, L out of the panel. The hood leaves only the
 // lower part of it OPEN.
 const turn=seq(49,i=>90+i*7.5),point=(r,l,a)=>[r*oval*cos(a*rad),at+r*sin(a*rad),face-l]
 const rows=(profile,tones,bare)=>{
  const way=profile.slice(1).map(([r,l],i)=>unit([l-profile[i][1],profile[i][0]-r,0]))
  const norm=j=>{const p=way[max(0,j-1)],q=way[min(way.length-1,j)];return unit([p[0]+q[0],p[1]+q[1],0])}
  tones.forEach((t,j)=>{const pair=Array.isArray(t)?t:[t,t];m.web([0,1].map(k=>turn.map(a=>{
   const [n,f]=norm(j+k),tone=pair[k];return [point(...profile[j+k],a),[n*cos(a*rad),n*sin(a*rad),-f],(typeof tone==='function'?tone((a+360)%360):tone)+(bare?.5:0)]
  })))})
 }
 const under=a=>a>20&&a<160,open=a=>a>205&&a<335,tint=a=>a>=68&&a<=112?cave:a>=38&&a<=142?at>1000?ember:foot:wall
 rows([[212,0],[212,7],[210,32],[204,50],[199,55]],[a=>open(a)?ink:ink+.5,a=>open(a)?shade:ink+.5,a=>open(a)?foot:ink+.5,a=>open(a)?rim:body+.5])
 rows([[199,55],[190,55]],[a=>under(a)?body:a>150&&a<250?edge:rim],true)
 rows([[190,55],[187,52],[180,14],[178,12],[168,12]],[a=>under(a)?wall:edge,tint,ink,ink],true)
 // The lens bulges a little. Its bands keep their own edges.
 const lens=168,bulge=r=>12+38*(1-(r/lens)**2),out=(r,a)=>unit([r*.45/lens*cos(a*rad),r*.45/lens*sin(a*rad),-1])
 const disc=(from,to,a,b=a,n=1)=>m.web(seq(n+1,k=>turn.map(w=>{const [p,q]=[from,to].map(e=>typeof e==='function'?e(w):e),r=(p+(q-p)*k/n)*lens;return [point(r,bulge(r),w),out(r,w),(k<n?a:b)+.5]})))
 // The hood's shadow lies over the top of the outer band and runs out at the sides.
 const shadow=w=>.945-.18*clamp((sin(w*rad)-.1)/.62,0,1)**.8
 disc(1,.945,brink);disc(.945,shadow,dark);disc(shadow,.765,band);disc(.765,.49,ring,ring,2);disc(.49,0,core,heart,2)
 // The glint on it, traced as the drawing shows it.
 const glass={sides:once,at:(x,y,lift=0)=>{const r=min(lens,Math.hypot(x,y));return [[x*oval,at+y,face-bulge(r)-lift],[0,0,-1]]}}
 const spot=path([[606,679],[584,668],[572,640],[580,590],[608,547],[648,516],[700,505],[736,513],[746,535],[733,558],[692,588],[658,618],[640,655],[624,675],[606,679]],3).map(([x,y])=>[(771-x)/345*lens,(756-y)/385*lens])
 m.art(glass,spot.slice(0,-1),glint,2,{cell:14})
}
// The hood: long on top, cut back in a curve on both sides. A runs from low on the
// left over the top, T from the panel to the lip.
function visor(m,{at,glow}){
 const from=-40.6,edges=[from,-30,-20,-10,0,8,15,15.01,24,32,40,40.01,48,55,62,62.01,72,81,90],all=[...edges,...edges.slice(0,-1).reverse().map(a=>180-a)]
 // The bright band on top narrows towards the panel.
 const bend=(a,t)=>{const f=a>90?180-a:a;return f<=40.01?a:(b=>a>90?180-b:b)(f>=62.01?90-(90-f)*(.42+.58*t):40+(f-40)*(1+(1-t)*.72*min(1,(f-40)/22)))}
 const long=a=>reach(shell*sin(a*rad)),spot=(r,a,l)=>{const t=l/hood;return [(r+5*t)*(wide+.03*t)*cos(a*rad),at+(r+5*t)*sin(a*rad),face-l]}
 // The lip looks along the cut.
 const ahead=a=>{const e=.5,p=spot(shell,a-e,long(a-e)),q=spot(shell,a+e,long(a+e)),t=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],o=[cos(a*rad),sin(a*rad)],n=unit([-t[2]*o[1],t[2]*o[0],t[0]*o[1]-t[1]*o[0]]);return n[2]>0?n.map(v=>-v):n}
 const lean=(a,k)=>{const n=ahead(a);return unit([n[0]+k*cos(a*rad),n[1]+k*sin(a*rad),n[2]])}
 const fold=a=>a>90?180-a:a,steps=[0,.03,.03,.35,.7,.96,1]
 for(let i=1;i<all.length;i++){
  if(abs(all[i]-all[i-1])<.1)continue
  const f=(fold(all[i])+fold(all[i-1]))/2
  m.web(steps.map((t,j)=>[all[i-1],all[i]].map(b=>{
   const a=bend(b,t),n=t===1?lean(a,1):[cos(a*rad),sin(a*rad),0]
   return [spot(shell,a,t*long(a)),n,j<2?ink:f>62?t>.3?glow:edge:f>40?slate:f>15?panel:f>-14?side:shade]
  })))
 }
 const turn=seq(53,i=>from+i*(180-2*from)/52)
 const lip=stops([-40,body],[-20,rim],[0,edge],[45,rim],[75,glow],[103,glow],[112,pale],[130,pale],[150,pale],[160,light],[172,edge],[195,rim],[220,body])
 m.web([shell,lining].map((r,k)=>turn.map(a=>[spot(r,a,long(a)),lean(a,k?-.6*min(1,(fold(a)-from)/40):1),lip(a)])))
 // A line of ink runs along its inner edge.
 m.web([0,1].map(k=>turn.map(a=>[spot(lining-k*(1+11*min(1,(fold(a)-from)/30)),a,max(0,long(a)-1)),ahead(a),ink+.5])))
 // Inside it is dark, with a line of ink along the lip and a little red low down.
 const inside=(l,tone)=>turn.map(a=>[spot(lining,a,l(a)),[-cos(a*rad),-sin(a*rad),0],tone(a)+.5]),deep=a=>fold(a)<8&&at>1000?ember:fold(a)<34?foot:cave
 m.web([inside(long,()=>ink),inside(a=>max(0,long(a)-7),()=>ink)]);m.web([inside(a=>max(0,long(a)-7),deep),inside(()=>0,deep)])
}

function createSignal(){
 const m=new Signal()
 casing(m);for(const l of lamps){door(m,l);lamp(m,l);visor(m,l)}
 const deep=(back/2-face+hood)*size
 return {name:'traffic light',shell:m.finish(),wheels:[],paints,lights,lamps:{red:1202*size,yellow:737*size,green:273*size},ink:[.0118,.003],height:1475*size,half:[306*size,deep],extent:[[-.26,.26],[-.02,1475*size+.02],[-.08,deep+.03]]}
}

return {createSignal}
})();
