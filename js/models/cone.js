'use strict'

modules.cone=(()=>{
const {seq,lerp,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {clamp,once}=modules.bloom
const {path}=modules.cloud
const {Rod,tips}=modules.hotrod

// The traffic cone: a yellow cone in a collar, on a square plate with round corners.
// Its shape, tones and light come from one drawing. What that drawing got wrong for a
// solid object is put right: the plate is square, the bead is a true ring, and light and
// ink go round every corner. X runs to the right, Y up from the foot of the plate and S
// towards the eye that drew it, with 100 from the middle of the plate to a side. The
// light comes from the left. The far side of the cone mirrors the near one.
const ink=0,pale=1,lemon=2,bright=3,yellow=4,gold=5,honey=6,amber=7,ochre=8,brown=9,shade=10,under=11
const paints=[
 [3,4,2],[255,238,68],[255,221,2],[255,215,3],[255,211,3],[254,207,3],[249,195,4],[242,180,1],[216,142,0],[104,60,2],[31,31,31],[92,58,4]
].map(c=>[...c,8])
// It stands on its own outline, so that the ink shows all round its foot. The shadow lies
// below that, 2 to 3 cm over the road, or the road would cover it here and there.
// It is tall enough for its tip to show over the roof of most cars that stand in front of it.
const size=.0055,line=3.15,stand=line+6,ground=5-stand,place=([x,y,s])=>[x*size,(y+stand)*size,-s*size],rad=PI/180

// From the axis to the wall at each height: the collar and its round shoulder, the cone,
// and its round lip. The bead is so low that it does not show in the outline, so it is
// only painted.
const foot=15.5,crease=23,neck=27,waist=[107,112.6],brink=203.4,peak=204.7
const wall=[[82.3,foot],[80.6,crease],[79.4,24.9],[77.4,26],[73.5,neck],[28.9,brink],[28.5,204.1],[27.7,204.6],[26.4,peak]]
const radius=y=>{let i=1;while(i<wall.length-1&&y>wall[i][1])i++;const [a,b]=[wall[i-1],wall[i]];return lerp(a[0],b[0],clamp((y-a[1])/(b[1]-a[1]),0,1))}

// The plate. U runs along its edge from the middle of the left corner past the near one,
// and D inwards from there. V climbs the side, bends over the rounded edge and goes on
// inwards. The top rises a little towards the collar.
const turn=.638,corner=9.5,bend=3.6,side=10,rise=foot-side-bend,arc=corner*PI/4,span=200-2*corner+2*arc,bow=bend*PI/2,c=cos(turn),w=sin(turn)
const turned=(a,o)=>[a*c-o*w,a*w+o*c]
const top=d=>d<bend?side+sqrt(max(0,bend**2-(bend-d)**2)):side+bend+rise*clamp((d-bend)/12,0,1)
// The outline of a square with sides of 2 H and corners of radius R. U goes up by one
// from the middle of one corner to the next.
const square=(u,h,r)=>{
 const i=Math.floor(u),t=u-i,f=arc/span,k=t<f?-1:t>1-f?1:0,q=(k<0?1-t/f:(t-1+f)/f)*PI/4
 let [a,o]=k?[k*(h-r+r*sin(q)),h-r+r*cos(q)]:[(2*t-1)/(1-2*f)*(h-r),h]
 for(let n=(i%4+4)%4;n;n--)[a,o]=[o,-a]
 return turned(a,o)
}
const edge=(u,d)=>square(u/span,100-d,max(0,corner-d))
const depth=([x,s])=>{const a=abs(x*c+s*w),b=abs(s*c-x*w),k=100-corner;return a>k&&b>k?corner-Math.hypot(a-k,b-k):100-max(a,b)}

// Where the outline of the plate is cut: close together round its corners.
const us=[0,1,2,3].flatMap(i=>[...seq(5,k=>i*span+k*arc/4),...[1/3,2/3].map(k=>i*span+lerp(arc,span-arc,k)),...seq(4,k=>(i+1)*span-arc+k*arc/4)])

class Pylon extends Rod{
 constructor(){super(place)}
 // The two sides are the near one and the far one.
 add(p,n,m,s=1){
  this.points.push(...this.place([p[0],p[1],p[2]*s]),n[0],n[1],-n[2]*s,m)
  return this.points.length/7-1
 }
}
const near=[1,-1]

function body(m){
 const ring=(r,y)=>seq(96,i=>[r*sin(tau*i/96),y,r*cos(tau*i/96)])
 // The shoulder of the collar is in the shade on the right.
 m.loft([[70,foot-2],...wall,[0,peak]].map(([r,y])=>ring(r,y)),(j,i)=>j>1&&j<5&&abs(i-23.5)<14?amber:yellow,{loop:true,sides:once})
 // The sides of the plate, its rounded edge, and its top up to the middle.
 const rows=[[100,-.4],[1,-.4],[.3,0],[0,.8],[0,side],...seq(5,k=>{const d=bend*(1-cos((k+1)*PI/10));return [d,top(d)]}),[bend+12,foot],[100,foot]]
 const quarter=i=>Math.floor(us[i]/span)
 m.loft(rows.map(([d,y])=>us.map(u=>{const [x,s]=d<100?edge(u,d):[0,0];return [x,y,s]})),(j,i)=>j<1?under:j<4?[amber,ochre,ochre,amber][quarter(i)]:yellow,{loop:true,sides:once})
}

function paintwork(m){
 // Round the cone: along it by the angle in degrees, 0 in front and 90 at its side, then up.
 const on=m.panel((a,y)=>[radius(y)*sin(a*rad),y,radius(y)*cos(a*rad)],[0,60],[0,0,1],near,.02)
 // A band of light or shade between two edges. Each edge gives its angle at the foot and
 // at the top, and how round its corner at the foot is.
 const band=([lo,hi],l,r,mat,k)=>{
  lo+=.05;hi-=.05
  const side=([a,b,q=0],way)=>{const at=y=>lerp(a,b,(y-lo)/(hi-lo));return [[b,hi],...q?seq(10,i=>{const t=i*PI/18,y=lo+q*(1-sin(t));return [at(y)+way*q*(1-cos(t)),y]}):[[a,lo]]]}
  m.art(on,[...side(l,1),...side(r,-1).reverse()],mat,k,{cell:4,step:1000})
 }
 const hoop=(y,a,b,w,mat,taper=()=>1,k=.7)=>m.line(on,seq(41,i=>[lerp(a,b,i/40),y]),w,mat,{n:1,lift:k,taper})
 const grow=t=>min(1,.3+2*t),wane=t=>min(1,1.7*(1-t))
 // Above the bead: a bright edge and a streak of light on the left, shade on the right
 // and some light that comes back from behind it.
 const upper=[waist[1],brink],lower=[neck,waist[0]],l=-90,r=90
 band(upper,[-48,-50],[-10,-7],bright,.15);band(upper,[14,28],[36,41],gold,.15);band(upper,[l,l],[-72,-70.5],pale,.3);band(upper,[-57.5,-55.5,6],[-38,-35,6],pale,.3)
 band(upper,[32.5,37],[r,r],amber,.3);band(upper,[34,39],[72,72],ochre,.45);band(upper,[80,80],[r,r],honey,.45);band(upper,[32.5,37],[45.5,50,6],amber,.6)
 // The same below it, with a wide round end to the light.
 band(lower,[-48,-48],[-20,-21],bright,.15);band(lower,[l,l],[-73.5,-73],pale,.3);band(lower,[-58,-57,6],[-40.5,-39,6],pale,.3)
 band(lower,[0,12],[r,r],amber,.15);band(lower,[30,45],[69,72,6],ochre,.3);band(lower,[80,80],[r,r],honey,.3);band(lower,[0,12],[43,45,7],amber,.45);band(lower,[-4,8],[31.5,33,32],gold,.6)
 // The bead: light on the left, shade along its foot on the right.
 hoop(110.4,-91,-14,2.9,pale,wane,.2);hoop(108.5,4,91,2.4,amber,grow,.2);hoop(waist[1]-.2,-43,43,.8,amber,tips,.35);hoop(waist[0]-.1,-6,34,.6,amber,tips,.35)
 // The collar: its side, then its shoulder.
 band([foot,crease],[l,l],[-73,-76],pale,.15);band([foot,crease],[6,1],[r,r],amber,.15);band([foot,crease],[35,39],[77,80],ochre,.3)
 hoop(24,-91,-16,2.6,pale,wane,.3);hoop(neck-.2,-70,-22,.8,pale,tips)
 // Lines: under the lip, where the cone meets the collar and along the crease.
 hoop(brink,-26,23,.6,amber,tips);hoop(brink,12,91,.7,brown,grow);hoop(neck+.5,17,91,.75,brown,grow);hoop(crease+.3,45,91,.65,brown,grow);hoop(foot+.4,l,r,.8,brown)

 // The flat top, with a crescent of light round its rim.
 const cap=m.panel((x,s)=>[x,peak,s],[0,0],[0,1,0],once),disc=(q,x=0,s=0)=>seq(48,i=>[x+q*sin(tau*i/48),s+q*cos(tau*i/48)])
 m.art(cap,disc(26.4),pale,.1,{cell:60});m.art(cap,disc(23.4,3,-1.5),yellow,.2,{cell:60})

 // The top of the plate gets darker from left to right.
 const rim=bend+2.8,deck=m.panel((x,s)=>[x,top(depth([x,s])),s],[0,60],[0,1,0],once)
 const flat=seq(120,i=>edge(i/30*span,rim)),strip=(a,b,mat)=>m.art(deck,flat.map(([x,s])=>[clamp(x,a,b),s]),mat,.3,{cell:6,step:6})
 strip(-140,-62,lemon);strip(-62,-22,bright);strip(32,140,gold)
 // The cone shades its right corner, as far as the middle of both sides, and the collar
 // the plate in front of it.
 const acute=Math.acos(82/(100-rim)),foothold=k=>turned(82*cos(k*acute),82*sin(k*acute))
 m.art(deck,disc(83.4,2,3.6),amber,.4,{cell:6,step:6})
 m.art(deck,[foothold(1),...seq(41,i=>edge(lerp(1.5,2.5,i/40)*span,rim)),turned(82*sin(acute),-82*cos(acute))],ochre,.5,{cell:6,step:6})
 // The ink round the collar. Its outline would leave that under the plate.
 m.line(deck,[...disc(83.7),disc(83.7)[0]],3.2,ink,{n:1,lift:.6})
 // A glint on the left corner.
 m.art(deck,path([[-125,18],[-122.5,13.5],[-116,11.5],[-109,13.5],[-103,18.5,1],[-109,23],[-116,25],[-122.5,23],[-125,18]],4),pale,.4,{cell:6,step:6})

 // The edge of the plate, by U and V.
 const lip=side+bow,skirt=m.panel((u,v)=>{
  const d=v<side?0:v<lip?bend*(1-cos((v-side)/bend)):bend+v-lip,[x,s]=edge(u,d)
  return [x,v<side?v:top(d),s]
 },[span/2,5],[0,0,1],once,.05),lay=(l,mat,k)=>m.art(skirt,l,mat,k,{cell:2.4,step:1.9})
 // Shade round the right half of the rounded edge and light round the left one. The light
 // runs on past the near corner until it meets the shade.
 const low=side+1.3,high=side+3.8
 lay([[span+2,side],[3*span-4,side],[3*span-16,lip+2.8],[2.5*span,lip+2.8],[2.46*span,lip+3.4],[1.54*span,lip+3.4],[1.5*span,lip+2.8],[1.3*span,low],[span+16,low]],amber,.2)
 lay([[span-20,low],[1.3*span,low],[1.5*span,lip+2.8],[1.3*span,high],[span-20,high]],lemon,.3)
 lay([[4-span,low],[span-4,low],[span+16,(low+high)/2],[span-4,high],[14,high],[-6,lip+2.8],[20-span,lip+2.8]],pale,.4)
 // The corners catch the light, with a round foot to it.
 const glint=(a,b,mat,p,q)=>lay([[a,side],...seq(7,i=>[a+p*(1-cos(i*PI/12)),.5+p*(1-sin(i*PI/12))]),...seq(7,i=>[b-q*(1-sin(i*PI/12)),.5+q*(1-cos(i*PI/12))]),[b,side]],mat,.1)
 glint(-7,7,yellow,.1,3);glint(span-1,span+7.5,amber,.1,5);glint(2*span-5,2*span+7,amber,3,3);glint(3*span-7.5,3*span+1,amber,5,.1)
 for(const [u,k] of [[span,1],[3*span,-1]])m.line(skirt,[[u-k,side],[u-.6*k,5],[u+.8*k,1]],1.3,ochre,{lift:.2,taper:tips})
 m.line(skirt,[...us,4*span].map(u=>[u,side]),.85,brown,{n:1,lift:.4})
}

// The dark patch on the ground, a softer square a little to the right of the plate, and
// on it the ink round the foot of the plate, which it would cover from low down.
function blot(m){
 for(const [h,r,x,y,s,mat] of [[122.3,44,3.2,ground,1.3,shade],[99+line,corner+line,0,-line-.4,0,ink]]){
  const ring=seq(69,i=>{const [a,b]=square(Math.floor(i/17)+(i%17/8-1)*arc/span,h,r);return [a+x,y,b+s]})
  m.loft([ring,ring.map(()=>[x,y,s])],mat+.5,{sides:once})
 }
}

function createCone(){
 const m=new Pylon()
 body(m);paintwork(m);blot(m)
 // OUTLINE is that of the plate alone, for its hitbox: the shadow is in nobody's way.
 const outline=seq(12,i=>{const [x,s]=edge(Math.floor(i/3)*span+(i%3-1)*arc,0);return [x*size,-s*size]})
 return {name:'traffic cone',shell:m.finish(),wheels:[],paints,outline,ink:[line*size,.004],height:(peak+line+stand)*size,half:[157*size,156*size]}
}

return {createCone}
})();
