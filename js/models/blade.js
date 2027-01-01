'use strict'
modules.blade=(()=>{
const {seq,unit,lerp,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {clamp,both,once}=modules.bloom
const {path}=modules.cloud
const {inset}=modules.raider
const {Rod,tips}=modules.hotrod
const {numeral,hours,cog,ellipse}=modules.clockwork

// The sword of the flying clock car. It is traced from one drawing and made
// straight: X across it, Y from the middle of the clock towards the tip and S
// out of the page, in pixels. The back is the same as the front.
// Every tone is the drawing's own and flat.
const ink=0,pale=1,lemon=2,yellow=3,honey=4,amber=5,rust=6,gilt=7,bronze=8,copper=9,coal=10,slate=11,iron=12,ash=13,abyss=14,teal=15,cyan=16,white=17,lamp=18,flame=19,ember=20,burnt=21,cream=22,sand=23
const paints=[
 [6,4,2],[255,238,112],[255,219,28],[254,199,6],[252,177,4],[238,146,4],[193,94,2],[255,226,138],[196,118,14],[150,84,10],[36,36,39],[50,50,54],
 [62,62,66],[88,87,91],[4,52,64],[2,120,146],[10,214,250],[255,255,255],[255,250,212],[255,186,40],[244,120,8],[150,66,8],[253,233,196],[222,196,152]
].map(c=>[...c,8])
// The ground meets it halfway between the pommel and the tip.
const size=.0024,middle=264,place=([x,y,s])=>[x*size,(middle-y)*size,s*size]
const table=(...rows)=>y=>{let i=1;while(i<rows.length-1&&y<rows[i][0])i++;const [a,b]=[rows[i-1],rows[i]],t=clamp((y-a[0])/(b[0]-a[0]),0,1);return a.length>2?a.slice(1).map((v,k)=>lerp(v,b[k+1],t)):lerp(a[1],b[1],t)}
// From the middle to its edge, and to the edge of the dark groove.
const edge=table([1108,.5],[1080,7],[1050,14.8],[1020,22],[1000,26.8],[980,30.8],[950,36.5],[900,44.5],[850,51],[800,56.2],[700,63.5],[600,68.8],[500,72.8],[400,77],[350,80],[310,82.8],[270,86.8],[230,92],[191,98.5],[183,91.5],[173,84.5],[158,78.5],[140,75.5],[120,75.5],[102,79],[86,86])
const groove=table([1108,0],[1018,0],[980,4.5],[950,7.3],[900,11.5],[850,14.3],[800,16.5],[700,19.8],[600,21.8],[500,24.3],[400,26.8],[350,28.3],[328,30.5],[310,34.8],[290,40.8],[270,47.5],[250,53.8],[230,60],[208,64.5],[196,58],[182,52],[164,46.5],[146,43],[126,41],[86,41])
const thick=table([1108,1],[1060,5],[1000,10],[900,14],[700,17],[300,20],[80,20])
// A cut through the blade: the edge, a ridge beside the groove, and its floor.
const cut=y=>{
 const b=edge(y),d=groove(y),a=-b,c=-d,h=thick(y),g=min(7,d*.8),lip=(o,i)=>lerp(i,o,min(1,5/max(5,abs(o-i))))
 return [[a,0],[a,min(3,h)],[lip(a,c),h],[c,h-1],[c+g*.85,h-min(9,g*2)],[(c+d)/2,h-min(9,g*2)],[d-g*.85,h-min(9,g*2)],[d,h-1],[lip(b,d),h],[b,min(3,h)],[b,0]]
}
const depth=(x,y)=>{const l=cut(y);let i=1;while(i<l.length-1&&(x>l[i][0]||l[i][0]-l[i-1][0]<1e-6))i++;const [p,q]=[l[i-1],l[i]];return lerp(p[1],q[1],clamp((x-p[0])/max(1e-6,q[0]-p[0]),0,1))}

class Steel extends Rod{
 constructor(){super(place)}
 // The two sides are the front and the back.
 add(p,n,m,s=1){
  this.points.push(...this.place([p[0],p[1],p[2]*s]),n[0],-n[1],n[2]*s,m)
  return this.points.length/7-1
 }
}

function edges(m){
 const rows=[1108,1094,1080,1050,1020,1000,980,950,900,850,800,700,600,500,400,350,328,310,290,270,250,230,222,214,208,200,191,183,173,164,158,150,140,130,120,110,102,86]
 m.loft(rows.map(y=>cut(y).map(([x,s])=>[x,y,s])),(j,i)=>i<1?honey:i<2?yellow:i<3?amber:i<4||i===6?ink:i<6?coal:i<8?yellow:i<9?honey:amber,{out:[0,0,1]})
 m.tube([[-.5,1094,0,2.4],[-.5,1104,0,1],[-.5,1112,0,.2]],yellow,{n:8,k:0,sides:once})
 const on=m.panel((x,y)=>[x,y,depth(x,y)],[-50,600],[0,0,1]),fill=(l,mat,k=1.4)=>m.art(on,l,mat,k,{cell:30,step:40}),draw=(l,w,mat,k=2.2,o)=>m.line(on,l,w,mat,{n:1,lift:k,...o})
 // Light runs along the left of the blade in slanting bands.
 fill([[0,1106],[-6.5,1080],[-14.3,1050],[-21.4,1020],[-30.2,980],[-25.7,975],[-14.4,915],[-10.8,945],[-6,985],[-2.3,1018]],pale)
 fill([[-25.7,975],[-35.4,945],[-43.4,900],[-49.8,850],[-49,795],[-23.4,718],[-19.4,810],[-14.4,915]],lemon);fill([[-49,795],[-55.6,800],[-62.4,700],[-53.6,738],[-26.4,640],[-23.4,718]],pale)
 fill([[-53.6,738],[-26.4,640],[-30,560],[-34.4,455],[-61.4,560],[-65,640]],honey);fill([[-61.4,560],[-67.2,600],[-71.2,505],[-65.2,482],[-37,382],[-34.4,455]],pale)
 fill([[-65.2,482],[-71.3,367],[-54.7,283],[-44.3,310],[-36.6,340],[-37,382]],lemon);fill([[-71.3,367],[-77.8,300],[-84,240],[-95,193],[-78,214],[-62,262],[-54.7,283]],honey)
 fill([[-97,190],[-91,184],[-78,192],[-67,208],[-78,216]],pale);fill([[-91,184],[-78,192],[-68,204],[-60,186],[-53,164],[-49,142],[-48,106],[-77,104],[-74,122],[-74,142],[-77,160],[-83,174]],lemon)
 draw([[-11.5,1046],[-18.5,1016],[-32.6,942],[-40.6,892],[-52.2,792],[-59,692],[-64.2,592],[-68,492],[-72.3,392],[-78.2,308],[-88,222],[-94,192]],5,pale)
 draw([[-1.6,1016],[-8.5,965],[-15.6,898],[-20.6,800],[-24,690],[-26.4,600],[-29,500],[-31.8,400],[-34,342],[-40,312],[-53,273],[-65.5,232],[-70.5,208],[-63.5,193],[-57,178],[-51.6,160],[-48,142],[-46.4,122],[-46.4,104]],2.6,gilt,2.4)
 // The right of it lies in shade below one bright band.
 fill([[1.3,1104],[7.5,1080],[14.2,1050],[21.6,1020],[30,980],[35.6,950],[43.7,900],[50,850],[55.3,800],[53,765],[34.4,815],[19.2,862],[15,910],[9.4,965],[1.7,1016]],honey)
 fill([[19.2,862],[34.4,815],[53,765],[59.8,640],[46.2,660],[26,738],[22.6,790]],lemon);fill([[26,738],[46.2,660],[56.6,600],[62.5,500],[68.3,380],[75.7,290],[86,216],[72.4,256],[58.9,292],[42,345],[36.3,400],[33.2,500],[30.3,620]],rust)
 fill([[26,738],[35.2,700],[42.8,640],[52.6,560],[57.6,470],[47.8,520],[38.2,560],[30.7,620]],bronze)
 draw([[1.7,1014],[8.5,966],[15,902],[20,800],[23.6,690],[26.2,600],[29,500],[31.8,400],[34,342],[40,312],[53,273],[65.5,232],[71,212]],2.6,gilt,2.4)
 // The corner on the right, and the hollow that curls below it.
 fill([[70.6,212],[78,216],[97,191],[84,193],[74,189],[64,173],[57,152],[54,130],[53.6,106],[46.4,106],[46.4,124],[48.6,144],[53,164],[59,182],[65,197]],lemon,1.6)
 fill([[96,190],[90,182],[83,173],[77,158],[74,140],[74,120],[77.6,102],[60,100],[55.6,116],[55.6,136],[59,156],[66,173],[75,186],[84,191]],rust,1.6);fill([[75,186],[67,166],[62.6,146],[62,126],[66,108],[69,101],[60,100],[55.6,116],[55.6,136],[59,156],[66,173]],bronze,1.9)
 draw([[70.6,210],[63.5,193],[57,176],[52,158],[49,138],[48.4,106]],2.8,pale,2.6)
 // Light in the groove, over a dark floor.
 const bar=(w,top,low)=>{const l=[...seq(12,i=>lerp(low,top-40,i/11)),top];return [...l.map(y=>[y===top?0:-w,y]),...l.slice(0,-1).reverse().map(y=>[w,y])]}
 const ys=[900,800,700,600,500,400,350,330],strip=[...ys.map(y=>[groove(y)-7,y]),...ys.slice().reverse().map(y=>[groove(y)-10.4,y])]
 for(const k of [-1,1])for(const l of [strip,[[27,314],[43,266],[56,218],[56,206],[50,204],[46,222],[36,262],[21,308]]])fill(l.map(([x,y])=>[x*k,y]),slate,1.2)
 fill(bar(8.4,924,286),abyss,1.6);fill(bar(6.6,916,289),teal,2.3);fill(bar(4.9,908,292),cyan,3);fill(bar(2,872,297),white,3.7)
}

// The guard: a horn on each side of the clock.
const horn=[[40,70],[60,100],[79,99],[86,85],[98,70.5],[112,58],[126,48],[139.5,41.5],[159.5,37.5],[179.5,40],[198.5,49.5],[211.5,63.5],[220.5,64.5],[251,61],[272.5,51.5],[295,34],[311,13],[318.5,-7],[320,-23.5],[315,-28],[305.5,-24],[278.5,-17],[250,-16.5],[213.5,-22],[182,-33],[153,-46.5],[127,-62.5],[103.5,-79],[85,-94],[65,-107.5],[46.5,-116],[30,-112],[30,-60]]
function guard(m){
 for(const k of [1,-1]){
  const flat=m.panel((x,y)=>[x*k,y,0],[1,0],[0,0,1]),top=16,put=(l,mat,h)=>m.art(flat,l,mat,top+h,{cell:40}),wide=(l,w,mat,h,o)=>m.line(flat,l,w,mat,{n:3,lift:top+h,...o})
  const wall=k>0?horn:horn.map(([x,y])=>[-x,y]).reverse()
  const tone=wall.map(([x,y],i)=>{const [u,v]=wall[(i+1)%wall.length],way=(u-x)/Math.hypot(u-x,v-y);return way>.3?lemon:way<-.3?rust:amber})
  m.loft([[wall,0],[wall,9],[inset(wall,5),top]].map(([r,s])=>r.map(([x,y])=>[x,y,s])),(j,i)=>tone[i],{loop:true});put(inset(horn,5),yellow,0)
  // The lower half of a horn is in shade, and a ridge of light runs along it.
  put(path([[106.5,-47.5],[133.5,-28.5],[164.5,-11.5],[198.5,-3.5],[234.5,3.5],[275,-1],[313,-17.5],[308.5,-21],[278,-12],[248.5,-11.5],[212.5,-16.5],[180.5,-27],[152,-41],[125.5,-56.5],[102.5,-73],[80,-91],[59,-103.5],[55,-95.5]],3),amber,.5)
  put(path([[88.5,-64.5],[118,-44.5],[149,-27.5],[151,-40.5],[125.5,-56.5],[102.5,-73],[80,-91],[59,-103.5],[57.5,-94.5]],3),rust,.9);put(path([[132.5,45.5],[139,32.5],[158,27.5],[182.5,31],[211.5,49],[226.5,50.5],[215,60.5],[195.5,46],[176.5,38.5],[157,36],[139,39.5]],3),lemon,.5)
  wide([[214.5,57.5],[232.5,55],[259.5,48],[282,33.5],[299,14.5],[310.5,-8.5],[313,-20]],2.6,pale,1.2,{taper:tips});wide([[200,46.5],[178.5,32.5],[157,30],[137,33.5]],2.4,pale,1.2,{taper:tips})
  // A lamp in a dark bay, and a brass clip between it and the clock.
  const bay=[[116.5,22],[146,19.5],[180,26.5],[208,36],[225.5,37.5],[252,32],[273,22],[292,4],[307,-13.5],[285,-6],[254.5,-4],[217.5,-9.5],[179.5,-19.5],[143.5,-33],[114,-41],[96,-41.5]],glow=[[165.5,-2.5],[181.5,2.5],[202,6.5],[218.5,9],[234.5,10.5],[251.5,10],[267,8]]
  put(inset(bay,-2.6),ink,1.6);put(inset(bay,3),coal,2);put(inset(bay,9),slate,2.3)
  for(const [l,w,mat] of [[[[131.5,-13],[150,-1.5]],7,bronze],[[[131.5,0.5],[144.5,-14.5]],8,honey]]){wide(l,w+3.4,ink,2.5,{n:1});wide(l,w,mat,2.8,{n:1})}
  for(const [w,mat,h] of [[19,burnt,3.2],[15.4,ember,3.5],[12.4,flame,3.8],[8.6,lamp,4.2]])m.art(flat,pill(glow,w/2),mat,top+h,{cell:16})
 }
}
// A stroke with round ends, as an outline.
const pill=(l,w)=>{
 const n=l.length-1,way=i=>{const [a,b]=[l[max(0,i-1)],l[min(n,i+1)]],d=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/d,(b[1]-a[1])/d]}
 const side=k=>l.map(([x,y],i)=>{const [u,v]=way(i);return [x-v*w*k,y+u*w*k]}),cap=(i,k)=>{const [u,v]=way(i),[x,y]=l[i];return seq(5,j=>{const a=PI*(j+1)/6,c=cos(a)*k,s=sin(a)*k;return [x+w*(-v*c+u*s),y+w*(u*c+v*s)]})}
 return [...side(1),...cap(n,1),...side(-1).reverse(),...cap(0,-1)]
}

// Turned metal, with light from the upper left in flat facets.
const shine=a=>{const h=cos(a-2.2);return h>.94?lemon:h>.6?yellow:h>.1?honey:h>-.4?amber:h>-.8?bronze:rust},dull=a=>{const h=cos(a-2.2);return h>.5?rust:h>-.2?bronze:h>-.75?honey:gilt}
const face=22
function clock(m){
 m.turn((r,a,d)=>[r*cos(a),r*sin(a),d],[[8,119],[22,119],[23,117],[23.4,109],[25,111],[30,111],[34,107.6],[35,103],[33,98.6],[29,96.6],[28,94.6],[face,93],[face,89.6],[face,.1]],[ink,ink,ink,amber,shine,shine,gilt,shine,dull,dull,ink,sand,cream],{n:56,bare:j=>j>10})
 // Each side has a dial of its own, so that both can be read.
 for(const s of [1,-1]){
  const on=m.panel((x,y)=>[x*s,y,face*s],[1,1],[0,0,s],once,.2),put=(l,mat,k)=>m.art(on,l,mat,k,{cell:60}),at=(q,d,a)=>[q*cos(a)-d*sin(a),q*sin(a)+d*cos(a)]
  // The clock stands upright when the blade points down.
  const noon=-PI/2
  put(ellipse(0,0,51),ink,.8);put(ellipse(0,0,47.6),slate,1.2);put(cog(0,0,45.6,16,.16,.1),ink,1.5);put(cog(0,0,43.6,16,.16,.1),bronze,1.9);put(ellipse(0,0,31),coal,2.3)
  for(let i=0;i<8;i++){const a=noon+PI*i/4;put([at(8,-3,a),at(33,-3.4,a),at(33,3.4,a),at(8,3,a)],i%2?copper:bronze,2.7)}
  hours.forEach((text,i)=>{
   const a=noon-tau*i/12,to=([x,y])=>{const r=73+y;return [r*cos(a)+x*sin(a),r*sin(a)-x*cos(a)]}
   for(const [l,w] of numeral(text,25))m.line(on,l.map(to),w,ink,{n:1,lift:1.2})
   m.line(on,[to([0,16.4]),to([0,20])],2.4,ink,{n:1,lift:1.2})
  })
  // Ten past ten.
  for(const [x,y,w] of [[57.2,-33,5.6],[-76,-44,5.4]]){
   const l=Math.hypot(x,y),a=Math.atan2(y,x),hand=k=>[at(-k,-w*.8-k,a),at(l*.42,-w-k,a),at(l+k*2.4,-.3,a),at(l+k*2.4,.3,a),at(l*.42,w+k,a),at(-k,w*.8+k,a)]
   put(hand(2.4),ink,4);put(hand(0),honey,4.6);put([at(0,0,a),at(l*.42,0,a),at(l,0,a),at(l*.42,w,a)],gilt,5.1)
  }
  m.turn((r,a,d)=>[r*cos(a)*s,r*sin(a),(face+d)*s],[[2,17],[8,17],[9.6,14.6],[10,10.6],[12,9.6],[13.4,6.4],[13.8,.1]],[ink,honey,bronze,ink,gilt,yellow],{n:22,sides:once,bare:()=>true})
 }
}

function grip(m){
 const f=(r,a,y)=>[r*cos(a),y,r*sin(a)],metal=a=>{const h=cos(a-2.4);return h>.95?pale:h>.8?lemon:h>.45?yellow:h>.05?honey:h>-.4?amber:h>-.75?bronze:rust},deep=a=>{const h=cos(a-2.4);return h>.8?yellow:h>.4?honey:h>-.1?amber:h>-.6?bronze:rust},wrap=a=>{const h=cos(a-2.5);return h>.95?ash:h>.8?iron:h>.6?ash:h>.1?slate:h>-.5?iron:h>-.7?slate:coal},o={n:30,sides:once}
 // Two brass rings under the clock, five turns of leather, two rings, a neck.
 const band=(top,low,r)=>[[top,r-9],[top-1,r-1],[top-6,r-1],[top-7,r-1],[low+17,r],[low+14,r+2.6],[low+8,r+2.6],[low+5,r-1],[low,r-1],[low-1,r-13]]
 for(const [top,low,r] of [[-111,-150,66],[-151,-182,57],[-304,-340,56],[-332,-370,52]])m.turn(f,band(top,low,r),[ink,ink,ink,metal,a=>gilt,deep,deep,ink,ink],o)
 for(let i=0;i<5;i++){const y=-162-i*29.4,r=48-i*.6;m.turn(f,[[y+6,r-9],[y-1,r-1],[y-6,r+1],[y-20,r+1],[y-25,r-1],[y-30,r-9]],[ink,iron,wrap,iron,ink],o)}
 m.turn(f,[[-160,34],[-320,34]],[ink],{n:16,sides:once})
}
// The pommel is an open hoop with a bead at each joint and a ball at the end.
function pommel(m){
 const metal2=a=>{const h=cos(a-2.4);return h>.6?honey:h>-.2?amber:bronze}
 const hoop=(a,s=0)=>[84*cos(a),-461+95*sin(a),s]
 m.trim(seq(40,i=>[...hoop(tau*i/40),8,7.6]),{bands:[[.5,amber],[-.15,honey],[-.6,bronze],[-1,rust]],n:12,k:1,loop:true,up:([x,y])=>unit([x/84**2,(y+461)/95**2,0]),sides:once})
 const bead=(x,y,r,mat=amber,k=1)=>{m.ball([x,y,0],r+3.4,ink+.5,{sides:once,n:18,k:10});for(const s of [1,-1])m.ball([x,y,s*r*.35],r,mat,{sides:once,n:18,k:10});for(const s of [1,-1])m.ball([x-r*.22,y+r*.26,s*r*.72],r*.74,honey,{sides:once,n:14,k:8});for(const s of [1,-1])m.ball([x-r*.34,y+r*.4,s*r*1.16],r*.34,gilt,{sides:once,n:10,k:6})}
 bead(0,-366,12);bead(-84,-461,12);bead(84,-461,12)
 m.turn((r,a,y)=>[r*cos(a),y,r*sin(a)],[[-544,14],[-546,18],[-558,18],[-560,14]],[honey,metal2,amber],{n:20,sides:once});bead(0,-576,22)
}

function createSword(){
 const m=new Steel();edges(m);guard(m);clock(m);grip(m);pommel(m)
 return {name:'clock sword',shell:m.finish(),wheels:[],paints,ink:[.017,.004],tip:(1112-middle)*size,top:(middle+600)*size,wide:320*size}
}
// The top of a car's bodywork over the middle of its cabin, where a sword goes in.
function crown({shell,nose,tail,hood,saddle=-.3}){
 let top=0
 for(const {data:d,indices:l} of [shell,nose,tail,hood])for(let i=0;i<l.length;i+=3){
  const [a,b,c]=[l[i]*7,l[i+1]*7,l[i+2]*7],x=.03-d[c],z=saddle-d[c+2],p=d[a]-d[c],q=d[a+2]-d[c+2],u=d[b]-d[c],v=d[b+2]-d[c+2],k=p*v-u*q
  if(abs(k)<1e-9)continue
  const f=(x*v-u*z)/k,g=(p*z-x*q)/k
  if(f>=0&&g>=0&&f+g<=1)top=max(top,f*d[a+1]+g*d[b+1]+(1-f-g)*d[c+1])
 }
 return [top,saddle]
}

return {createSword,crown}
})();
