'use strict'

modules.wheel=(()=>{
const {seq,unit,plus,lerp,abs,min,max,sin,cos,sqrt,PI}=modules.mesh
const {clamp,once}=modules.bloom
const {rail,path}=modules.cloud
const {Raider}=modules.raider

// A car's wheel: a tyre, an alloy with five double spokes and the brake behind it. It is
// traced from one large drawing and four small ones, of its face, its tread, its back and
// its face from a corner. They do not agree with each other everywhere, and there the
// large one counts. R is how far a point lies from the axle, A its angle, from the right
// of the face up to its top, and D how deep it lies behind the lip of the rim. The rim is
// 640 from the axle in all of them. The back is the front seen in a mirror, with the same
// R, A and D, and K tells them apart: 1 is the face and -1 the back.
// The drawings have no colour but the rust round the disc, so a tone is its brightness. They
// give no size either: 85 cm is about as tall as the wheels of the cars.
const shades=[2,5,9,14,18,22,26,30,34,38,42,46,50,55,60,66,70,74,79,84,89,95,108,122,138,152,166,180,194,206,218,230,240,250]
const ink=0,rubber=shades.length,worn=rubber+1,edge=rubber+2,wall=rubber+3,bevel=rubber+4,rust=rubber+5
// What goes round when the wheel rolls is lit by the sun. What is round by itself stays as
// it is, and so its light stays at the top.
const paints=[...shades.map(v=>[v,v,min(255,v+1),8]),[47,47,49,5],[68,68,70,5],[84,84,87,5],[54,55,58,5],[250,250,251,0],[92,70,56,8]]
const grey=v=>shades.reduce((best,x,i)=>abs(x-v)<abs(shades[best]-v)?i:best,0)
const size=.00045,tall=946,mid=326,rad=PI/180
const place=([x,y,s])=>[x*size,(y+tall)*size,-s*size]
const at=(k,r,a,d)=>[k*(mid-d),r*sin(a*rad),-k*r*cos(a*rad)]
const angle=(k,p)=>Math.atan2(p[1],-k*p[2])/rad,radius=p=>Math.hypot(p[1],p[2])
// Tones round the axle, at even steps from the right of the face.
const dial=(...l)=>a=>{const t=((a%360+360)%360)/360*l.length,i=Math.floor(t);return lerp(l[i%l.length],l[(i+1)%l.length],t-i)}

class Roller extends Raider{
 constructor(){super(place)}
 // While it has a TINT, every point gets a tone of its own and they run into each other.
 add(p,n,m,s){return super.add(p,n,this.tint?grey(this.tint(p))+m%1:m,s)}
 shade(tint,draw){this.tint=tint;draw();this.tint=null}
 // A turned part. PROFILE holds R and D, with the outside on its left, and TONES what lies
 // between two of them: a brightness, or a function that gives one by the angle.
 spin(k,profile,tones,{n=96,bare=false}={}){
  const way=profile.slice(1).map(([r,d],i)=>unit([d-profile[i][1],profile[i][0]-r,0])),last=way.length-1
  tones.forEach((tone,j)=>this.stitch([j,j+1].map(i=>{
   const [r,d]=profile[i],[x,y]=unit(plus(way[max(0,i-1)],way[min(last,i)]))
   return seq(n+1,q=>{const a=360*q/n,c=a*rad;return this.add(at(k,r,a,d),[-k*y,x*sin(c),-k*x*cos(c)],grey(typeof tone==='function'?tone(a):tone)+(bare?.5:0),1)})
  })))
 }
 // A flat or turned face to paint on, by A and R or by the two ways across it.
 round(k,depth){return this.panel((a,r)=>at(k,r,a,depth(r)),[90,500],[k,0,0],once,.3)}
 flat(k,d){return this.panel((u,v)=>[k*(mid-d),v,-k*u],[1,1],[k,0,0],once,.5)}
 dab(on,l,v,lift=2.5,o){this.art(on,path(l,4),grey(v),lift,{cell:60,...o})}
 draw(on,l,w,v,lift=3,o){this.line(on,l,w,grey(v),{n:4,lift,...o})}
}
const disc=(r,u=0,v=0,n=24)=>seq(n,i=>[u+r*cos(2*PI*i/n),v+r*sin(2*PI*i/n)])
const arc=(r,from,to,n=12)=>seq(n+1,i=>[r*cos(lerp(from,to,i/n)*rad),r*sin(lerp(from,to,i/n)*rad)])
const tips=t=>min(1,5*t,5*(1-t))

// The side of the tyre, from the rim up to the shoulder.
const belly=rail([657,10],[664,4],[700,-8],[745,-14],[770,-15],[800,-12],[825,-7],[846,0],[858,3],[864,8])
function sidewall(m,k){
 const low=dial(43,42,38,36,34,30,28,28,27,27,33,36,35,36,38,40,40,40,40,43,46,50,48,45),high=dial(40,38,37,36,37,38,40,40,40,38,40,42),line=dial(50,55,62,66,62,56,52,50,64,84,92,80)
 const rim=dial(44,40,40,46,46,44,42,36,22,17,18,24),lit=dial(40,58,72,80,92,84,70,50,34,22,14,24),on=m.round(k,belly)
 const rows=[648,657,662,674.2,677.8,697,717.2,720.8,745,770,800,824,843.5,847.5,857.5,862]
 m.spin(k,rows.map(r=>[r,r<650?15:belly(r)]),[2,24,low,line,low,low,line,high,high,high,high,rim,4,lit,3])
 // Light on the upper half, brightest to the left of the top, and shade on the lower one.
 // Each step lies where the light is just as bright as one of the shades.
 const foot=rail([4,818],[24,802],[48,790],[72,783],[90,774],[112,768],[140,766],[160,774],[178,793],[194,819]),top=rail([4,820],[30,830],[60,832],[84,828],[104,820],[140,818],[160,821],[178,826],[194,821])
 const light=[[4,42],[12,46],[20,50],[29,55],[38,60],[46,60],[54,66],[62,66],[72,70],[80,70],[88,74],[96,79],[104,84],[112,89],[120,95],[128,95],[136,95],[143,95],[150,89],[157,84],[163,79],[168,74],[174,66],[180,60],[187,50],[194,42]]
 m.stitch(light.flatMap(([a,v],i)=>i?[[(a+light[i-1][0])/2,v],[a,v]]:[[a,v]]).map(([a,v])=>[foot,top].map(f=>{const [p,n]=on.at(a,f(a),2.2);return m.add(p,n,grey(v)+.5,1)})))
 m.dab(on,[[200,819,1],[215,808],[240,797],[265,790],[290,786],[312,790],[336,806,1],[325,822],[300,825],[270,826],[240,826],[215,824],[200,819,1]],20,2.2,{cell:4,step:30})
 m.draw(on,[[196,834],[230,835],[265,836],[300,835],[332,833]],3,40,2.2,{taper:tips,n:10})
}

// The face of the rim: two steps down to the windows, a flat ring, a groove and the lip.
// Light lies on the lower edges, which look up, and the groove only shows in the shade.
function face(m){
 const step=dial(46,45,41,41,35,31,30,30,34,46,42,46,60,72,88,106,98,86,94,98,92,104,108,98),ring=dial(200,194,195,187,190,183,192,208,214,234,234,222,236,229,220,208,188,187,190,198,194,200,206,196)
 const groove=dial(150,118,100,82,72,76,74,46,45,60,84,160,205,222,226,232,206,190,186,190,188,195,202,192),lip=dial(235,240,238,240,248,250,246,250,250,245,236,232,228,226,235,245,242,242,248,253,253,252,252,240),brim=dial(226,228,236,238,246,250,246,250,248,238,236,232,228,222,196,176,194,190,182,184,178,188,196,216)
 const rim=a=>{const t=((a%360)+360)%360;return t>172&&t<366?lerp(190,246,clamp(min(t-172,366-t)/20,0,1)):40}
 m.spin(1,[[504,64],[512,60]],[3],{bare:true})
 m.spin(1,[[512,60],[556,35],[561,33],[587,13],[591,7],[595,4.5],[612,3.5],[616,7],[621,7],[624,1],[630,-3],[640,-2],[645,3],[648,15]],[30,3,step,rim,ring,ring,groove,groove,groove,lip,brim,brim,3])
 // The deeper step is light below a hard line.
 const on=m.round(1,r=>lerp(60,35,(r-512)/44)),dark=dial(50,55,58,58,55,44,38,46,54,58,58,54,44,40),shine=dial(118,122,126,130,140,150,150,150,152,110,110,140,150,160,172,180,172,150,130,120,140,162,148,124)
 for(const [from,to,tone] of [[-4,181,dark],[181,356,shine]])m.shade(p=>tone(angle(1,p)),()=>m.art(on,[...seq(41,i=>[lerp(from,to,i/40),517]),...seq(41,i=>[lerp(to,from,i/40)+(i%40?0:3),555])],0,1.6,{cell:4,step:50}))
}

// The back of the rim, with a deep cone that leads to the windows.
function back(m){
 const lip=dial(236,230,222,220,216,211,216,232,236,246,236,214,232,218,190,176,192,194,200,194,190,184,192,200),groove=dial(128,100,92,60,80,60,68,58,62,60,104,98,80,112,150,218,236,238,210,192,194,206,246,190),ring=dial(182,196,218,205,214,221,216,222,228,224,220,222,220,208,196,194,192,186,205,206,196,200,186,180)
 m.spin(-1,[[578,16],[582,8],[612,4],[616,8],[624,8],[627,0],[634,-3],[641,-2],[645,3],[648,15]],[150,ring,groove,groove,groove,240,lip,lip,3])
 m.spin(-1,[[578,16],[568,24],[556,70],[545,170],[545,560],[538,600]].reverse(),[3,7,7,28,4])
 m.spin(-1,[[504,584],[538,600]],[3],{bare:true})
 const barrel=rail([24,568],[70,556],[170,545],[560,545]),cone=m.panel((a,d)=>at(-1,barrel(d),a,d),[270,100],[0,1,0],once,.3),deep=rail([181,330],[272,330],[284,215],[296,140],[310,110],[357,90]),sheen=(from,to,tone)=>m.art(cone,[...seq(13,i=>[lerp(from,to,i/12),34]),...seq(13,i=>{const a=lerp(to,from,i/12);return [a,deep(a)]})],grey(tone),2.5,{cell:5,step:40})
 // The light down there stops short of where it would show through the windows.
 sheen(-4,181,28)
 sheen(181,217,62);sheen(217,249,66);sheen(249,304,120);sheen(304,322,77);sheen(322,341,105);sheen(341,357,74)
}

// The tyre stands on blocks: one rib all round its middle, and on either side of it a row
// of short ones and the blocks of the shoulder. Between them the floor is black.
const crown=rail([6,864],[10,875],[16,889],[28,907],[45,920],[70,930],[105,937],[160,942],[230,945],[326,946])
function floor(m){
 const half=[6,14,34,60,100,160,240].map(d=>[crown(d)-(d<20?2:4),d+(d<10?0:4)]),all=[...half,...half.map(([r,d])=>[r,2*mid-d]).reverse()]
 m.spin(1,all,all.slice(1).map(()=>3))
}
// How far the grooves across the tread run ahead of the middle, and how wide they are, in
// degrees, by the distance from the middle.
const pitch=360/48,ahead=rail([34,-.4],[60,0],[75,1.9],[100,3.7],[134,5.4],[150,6],[215,7.4],[270,7.9],[334,8]),gap=rail([60,.8],[100,1.15],[134,.9],[150,.6],[215,.74],[285,1.05],[306,1.1])
function tread(m){
 const rows=(k,depths,angles,sink)=>depths.map((d,j)=>angles(d).map((a,i,l)=>at(1,crown(d)-(sink(j,i,l.length)?8:0),a,k>0?d:2*mid-d))),out=([,y,s])=>[0,y,s]
 const rib=[-35.5,-34,-30,-16,0,16,30,34,35.5].map(e=>mid+e)
 m.loft(rib.map((d,j)=>seq(97,i=>at(1,crown(d>mid?2*mid-d:d)-(j&&j<8?0:8),i*3.75,d))),(j,i)=>j&&j<7?rubber:ink,{sides:once,out})
 // The shoulder runs all round outside the blocks.
 for(const k of [1,-1])m.loft([8,8.6,14,20].map((d,j)=>seq(97,i=>at(1,crown(d)-(j?0:8),i*3.75,k>0?d:2*mid-d))),j=>j?rubber+(j<2?.5:0):ink,{sides:once,out})
 for(const k of [1,-1])for(const depths of [[20,24,30,44,62,92,125,152,175,178,179],[191,192,195,214,237,262,265,266]]){
  const last=depths.length-1,low=j=>j===last||!j&&last<9
  for(let i=0;i<48;i++){
   const cuts=d=>{const e=mid-d,a=ahead(e)+i*pitch+gap(e)/2,b=ahead(e)+(i+1)*pitch-gap(e)/2;return [a-.03,a,a+.26,lerp(a,b,.5),b-.26,b,b+.03]}
   m.loft(rows(k,depths,cuts,(j,i,n)=>low(j)||!i||i===n-1),(j,i)=>low(j)||j===last-1||!i||i===5?ink:i===1||i===4?edge:depths[j]===30?worn:rubber,{sides:once,out})
  }
 }
}

// One half of a double spoke. It points up, O is how far to the side of its middle a point
// lies and T how far from the axle. The front narrows to the back of it, and below it the
// edge runs over to the next spoke.
const sunk=t=>lerp(6,37,clamp((592-t)/396,0,1.02)),slant=36*rad
const bars=[
 [90,1,256,[246,249,236,208,190],[152,142,134,126,116]],[90,-1,256,[247,250,238,212,192],[154,144,136,128,118]],
 [162,1,256,[248,248,226,197,178],[152,146,138,130,124]],[162,-1,256,[194,195,192,183,179],[174,170,165,158,152]],
 [18,-1,256,[248,243,205,194,192],[174,158,145,134,127]],[18,1,256,[195,194,186,190,193],[188,182,175,168,160]],
 [234,1,325,[184,187,192,199,202],[236,249,243,222,196]],[234,-1,325,[182,190,192,196,202],[238,250,250,246,236]],
 [306,-1,272,[180,184,187,194,210],[240,238,233,226,214]],[306,1,322,[179,184,193,199,205],[230,243,243,237,220]]
]
const over=(spoke,o,t,d)=>{const c=cos(spoke*rad),w=sin(spoke*rad);return [mid-d,t*w-o*c,-(t*c+o*w)]}
function spokes(m){
 const valley=(r,h)=>[r*sin(slant)-h*cos(slant),r*cos(slant)+h*sin(slant)]
 // Each row goes from the slot to the window in front, then back at the foot of the wall.
 const slot=t=>lerp(32,38,clamp((t-180)/412,0,1)),sill=t=>lerp(89.5,92,clamp((t-180)/412,0,1))
 // Holes and windows have round corners at the back.
 const bow=(r,z)=>r-sqrt(max(0,r*r-max(0,z-511+r)**2)),open=z=>107+bow(12,z),hole=z=>21-bow(12,z)
 const ends=[[9,0],[6,1],[3,2.6],[0,5]].map(([x,y])=>valley(193+y*.6,lerp(0,32,x/9)+(x===9?1:0)))
 const rows=(half)=>[...[592,586,580,574,566,555,540,500,460,430,380,330,290,256,225,200].map((t,j)=>({i:[slot(t),t],o:[sill(t),t],b:[511,510.4,509,507,504,500,494,478,460,440,390,340,300,266,242,224][j]})),
  {i:[slot(186),186],o:[89.3,182],b:212},{i:[slot(176),176],o:[90.6,175.4],b:205},{i:[slot(170),170],o:[95,170.2],b:203,v:24},{i:[32,164],o:valley(193,14),b:0,v:12},{i:[32,158],o:valley(193,0),b:0,v:0}]
 for(const [spoke,h,cut,far,near] of bars){
  const P=(o,t,d)=>over(spoke,h*o,t,d),list=rows(),deep=list.map(({i:[,t],o:[,q]})=>[sunk(t),sunk(q)])
  m.loft(list.map(({i:[a,t],o:[b,q],b:z,v},j)=>{
   const [d,e]=deep[j],back=lerp(52,58-d,clamp((z-430)/50,0,1)),[x,y]=v===undefined?[open(z),z]:valley(227,v*1.25),low=max(z||180,178),n=Math.hypot(b-x,q-y)||1,g=4
   // The bevel lies along the edge, which turns into the valley at its foot.
   const [s,w]=v===undefined?[1,0]:[sin(slant),cos(slant)]
   return [[a+4,t,d],[b-g*s,q-g*w,e],[b,q,e+4],[x,y,e+back],[hole(low),low,d+back],[a,t,d+4]].map(p=>P(...p))
  }),(j,i)=>i===0?undefined:i===1||i===5?bevel:i===3?grey(28):wall,{sides:once,loop:true})
  // The face, with the line across it where the light breaks.
  const tone=(t,l,a,b)=>{const q=clamp((a-t)/(a-b),0,1)*(l.length-1),i=min(l.length-2,Math.floor(q));return lerp(l[i],l[i+1],q-i)}
  const cross=(t,o)=>{const a=slot(t)+4,b=sill(t)-4;return [lerp(a,b,o),t]}
  const sheet=(list,f)=>m.stitch(list.map(l=>l.map(([o,t])=>{const d=sunk(t);return m.add(P(o,t,d),[1,0,0],grey(f(t)),1)})))
  const brk=o=>cut+lerp(8,-8,o),cols=[0,.5,1]
  sheet(seq(9,j=>cols.map(o=>cross(lerp(594,brk(o),j/8),o))),t=>tone(t,far,592,cut))
  sheet([...seq(6,j=>cols.map(o=>cross(lerp(brk(o),186,j/5),o))),...[[176,90.6,175.4],[170,95,170.2],[164,...valley(193,14)],[158,...valley(193,0)]].map(([t,x,y])=>cols.map(o=>{const q=Math.hypot(x,y),f=(q-4)/q;return [lerp(36,x*f,o),lerp(t,y*f,o)]})),cols.map(o=>{const a=lerp(14,36,o)*rad;return [138*sin(a),138*cos(a)]})],t=>tone(t,near,cut,150))
  // It runs out into the ring of the rim.
  const root=far[0],ringed=dial(200,194,195,187,190,183,192,208,214,234,234,222,236,229,220,208,188,187,190,198,194,200,206,196)
  const on=m.round(1,r=>r<595?6:4),[p,q]=[38,92].map(o=>spoke-h*Math.asin(o/592)/rad)
  m.shade(p=>lerp(root,ringed(angle(1,p)),clamp((radius(p)-593)/16,0,1)),()=>m.art(on,[[p,592],[q,592],[q-h*.4,600],[q-h*1.2,609],[p+h,609],[p+h*.3,600]],0,2.2,{cell:2,step:6}))
  // Panels on the back of the spoke.
  const rear=m.panel((o,t)=>P(o,t,sunk(t)+52),[60,400],[-1,0,0],once,.5)
  m.art(rear,[[36,500],[92,500],[92,370],[36,370]],grey(36),2.5,{cell:80});m.draw(rear,[[46,494],[46,420],[46,370]],3,12);m.draw(rear,[[82,494],[82,420],[82,370]],3,12)
 }
}

// The pads at the foot of the slots, the nuts on them, and the hub.
function hub(m){
 const on=m.flat(1,57),rise=m.flat(1,37),tone=dial(150,195,200,212,232,228,165,163,166,182,165,150),inner=dial(145,200,205,192,245,238,172,155,142,112,104,150)
 m.spin(1,[[84,57],[100,57],[139,57]],[a=>inner(a),a=>tone(a)])
 for(let j=0;j<5;j++)m.stitch([138,140].map(r=>seq(9,i=>m.add(at(1,r,32+72*j+i*5.5,r<140?57:38),[1,0,0],grey(110)+.5,1))))
 for(let j=0;j<5;j++)m.draw(on,arc(138.5,32+72*j,76+72*j,10),3,92,2.2)
 for(const [spoke,v,w] of [[18,162,62],[90,112,96],[162,198,60],[234,206,44],[306,194,44]]){
  const P=(o,t,d)=>over(spoke,o,t,d),lip=o=>213+9*(o/32)**2,sheet=(list,f)=>m.stitch(list.map((l,j)=>l.map(([o,t,d])=>m.add(P(o,t,d),[1,0,0],grey(f(j,o)),1)))),os=[-37,-22,0,22,37]
  sheet([0,.5,1].map(q=>os.map(o=>[o,lerp(140,lip(o),q),lerp(54,49,q)])),(j,o)=>v+(j-1)*-8+o*.25)
  sheet([0,1].map(q=>os.map(o=>[o,lerp(lip(o),246,q),lerp(49,90,q)])),j=>w-j*14)
  const pad=m.panel((o,t)=>P(o,t,lerp(54,49,(t-140)/74)),[1,190],[1,0,0],once,.5)
  m.draw(pad,[[-31,lip(-31)],[-16,lip(-16)],[0,lip(0)],[16,lip(16)],[31,lip(31)]],4,248,3,{taper:tips})
  // A black collar with the nut in it, which catches the light from above.
  const u=138*cos(spoke*rad),z=138*sin(spoke*rad),ring=(r,d)=>disc(r,u,z).map(([a,b])=>[mid-d,b,-a])
  m.loft([ring(34,58),ring(34,50),ring(31,47),ring(21,47),ring(20,52)],3.5,{sides:once,loop:true})
  m.loft([ring(20,52),ring(18,48),ring(14,46),ring(.1,46)],(j,i)=>grey(j>1?140:j?i>2&&i<11?236:i>14&&i<22?96:150:70),{sides:once,loop:true})
  const top=m.flat(1,46);m.dab(top,[...arc(13,40,165,8).map(([a,b])=>[u+a,z+b]),...arc(8,165,40,8).map(([a,b])=>[u+a,z+b+1])],226,1.5)
 }
 for(let i=0;i<5;i++){const a=(54+72*i)*rad;m.dab(rise,disc(7.5,139*cos(a),139*sin(a),12),4,3)}
}
// The cap in the middle. It is round, and it has a hard reflection.
function cap(m){
 const rim=dial(145,178,206,190,170,178,160,150,160,170,172,168,150,110,60,44,32,42,40,36,34,40,80,120)
 const top=dial(165,172,178,186,200,206,206,202,196,186,160,152,154,156,158,160,162,164,166,166,166,166,162,160)
 m.spin(1,[[.1,37],[40,37.5],[64,39],[70,42],[72,45],[75,45],[77,43],[82,46],[84,52],[87,58]],[170,top,top,4,4,a=>lerp(180,230,clamp(sin((a+10)*rad),0,1)),a=>lerp(120,210,clamp(sin((a+30)*rad)*.6+.4,0,1)),4,4])
 const on=m.flat(1,37.6)
 m.shade(([,y,s])=>lerp(200,234,clamp((y-s*.3+20)/70,0,1)),()=>m.art(on,path([[49,49,1],[22,18],[4,-4,1],[-20,-12],[-46,-14],[-67,-10,1],...arc(68,172,45,14)],3),0,2.5,{cell:34}))
 m.dab(m.flat(1,57),[...arc(106,215,345,14),...arc(86,345,215,14)],142,3)
}

// The brake. It does not turn with the wheel: the disc, the caliper that holds it from
// the left, and the hub carrier, which covers it at the back.
const seen=([x,y])=>[(x-888)/1.943,(824-y)/1.943]
function brake(m){
 m.spin(1,[[.1,142],[150,142],[246,144],[252,152],[283,182],[288,186],[384,186],[389,188],[393,194],[393,226],[374,234],[374,420]],[18,26,10,44,4,44,4,3,3,3,3])
 const on=m.flat(1,186),wedge=(l,v,h=2)=>m.dab(on,l,v,h,{cell:60,step:80}),slice=(a,b,r=384,q=290)=>[...arc(r,a,b,10),...arc(q,b,a,10)]
 wedge(slice(20,60.5),64);wedge(slice(60.5,122),40);wedge(slice(122,150),54);wedge(slice(-32,-6),58);wedge(slice(216,262),46)
 wedge([...arc(384,-37,-19,8),[256,-150]],82,4);wedge([...arc(384,262.5,278.5,8),[3,-296]],82,4);wedge(slice(-62,-37),34)
 for(const r of [305,322,341,362])m.draw(on,arc(r,22,60,10),1.6,46,4);m.line(on,arc(387,0,360,90),3.4,rust,{n:1,lift:3})
 // The caliper, traced in the drawing of the face.
 const px=l=>path(l,4).map(seen),rim=px([[455,190],[430,182],[370,172],[325,194],[300,252],[262,266],[222,304],[210,340],[170,430],[110,620],[80,760],[70,820],[78,900],[98,1010],[135,1105],[185,1190],[225,1202],[262,1275],[310,1280],[390,1190],[450,1060],[436,930],[424,800],[450,660],[505,510],[533,390],[500,262],[455,190]]).slice(0,-1)
 const shift=(f,d)=>rim.map(([u,v])=>{const r=Math.hypot(u,v),c=(r-330)*(f-1)+r;return [mid-d,v*c/r,-u*c/r]})
 m.loft([shift(.9,106),shift(1,112),shift(1,250)],12,{sides:once,loop:true})
 const plate=m.flat(1,106),lump=(l,v,h=3)=>m.art(plate,px(l),grey(v),h,{cell:80,step:80})
 m.art(plate,rim,grey(13),-1,{cell:80,step:80})
 lump([[338,212,1],[372,194],[418,202,1],[426,250],[414,330],[418,400,1],[386,396],[372,350],[345,310],[304,268,1],[338,212,1]],54);lump([[238,330,1],[268,296],[315,300],[350,350],[366,396,1],[230,352],[238,330,1]],48)
 lump([[440,300,1],[462,298],[480,380],[470,430],[446,412],[440,300,1]],46);lump([[464,222,1],[500,262],[522,330],[526,385],[505,430,1],[490,330],[464,222,1]],26)
 lump([[92,800,1],[200,820],[288,880,1],[284,1050,1],[150,1082,1],[108,1005],[90,900],[92,800,1]],34);lump([[96,880,1],[200,940],[285,945,1],[284,1050,1],[150,1082,1],[108,1005],[96,880,1]],52,5)
 lump([[300,885,1],[326,895],[350,985],[326,1040],[322,1140],[300,1180],[262,1178,1],[258,1090],[300,1000],[300,885,1]],44);lump([[158,1108,1],[236,1092,1],[250,1130],[238,1170],[195,1178],[158,1108,1]],56);lump([[366,900,1],[420,960],[440,1030],[400,1110],[340,1160,1],[372,1010],[366,900,1]],22)

 // The carrier from behind: a plate with a round edge, and a drum in front of it.
 const plain=dial(36,26,24,26,27,28,30,30,24,29,31,31,30,30,35,36,36,30,38,46,46,42),drum=dial(38,35,33,33,33,33,32,31,33,35,38,40,41,42,42,42,42,42,44,44,44,42)
 m.spin(-1,[[205,214],[212,232],[232,236],[240,228],[332,226],[337,226],[351,229],[364,238],[372,250],[374,262]],[5,13,22,plain,4,dial(36,26,26,26,30,32,30,38,38,36,34,24,22,12,30,40,36,46),7,5,4])
 m.spin(-1,[[.1,196],[92,196],[196,197],[202,200],[206,206],[206,236]],[41,drum,dial(36,46,60,62,46,42,44,52,53,54,42,36,34,30,32,20,8,4,4,4,6,12,20,24),6,4])
 const end=m.flat(-1,196),plane=m.flat(-1,226)
 m.draw(end,arc(92,0,360,48),4,5,2.5);m.dab(end,[...arc(89,20,207,16)],34,2)
 // The back of the caliper on that plate.
 m.dab(plane,[...arc(330,4,54,12),[178,196],[150,166],...arc(238,40,4,8)],28,2.5);m.draw(plane,[...arc(330,54,55,1),[178,196],[147,172],[150,150]],4,6,3.5);m.draw(plane,[[-284,166],[-232,138],[-214,110]],4,6,3.5)
}

// The shadow in the large drawing is a circle on the road, with the tyre in the middle of it.
// It lies 2 cm over the road, which would cover it here and there.
const spread=840
function blot(m){
 const y=.02/size-tall
 m.stitch([0,spread].map(r=>disc(r,0,0,72).map(([x,z])=>m.add([x,y,z],[0,1,0],ink+.5,1))),true)
}

function createWheel(){
 const shell=new Roller(),star=new Roller()
 for(const k of [1,-1])sidewall(shell,k)
 face(shell);back(shell);floor(shell);cap(shell);brake(shell);blot(shell)
 tread(star);spokes(star);hub(star)
 // The axle lies along X, and the face looks to the right. It stands on the road. Nothing
 // covers its far side, so a painter that leaves out hidden parts has to draw all of it.
 const mesh=star.finish()
 return {name:'wheel',shell:shell.finish(),wheels:[{x:0,y:tall*size,z:0,front:false,mesh,low:mesh}],open:true,paints,ink:[9*size,.003],height:2*tall*size,half:[spread*size,tall*size]}
}

return {createWheel}
})();
