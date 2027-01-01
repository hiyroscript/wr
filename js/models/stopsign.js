'use strict'
modules.stopsign=(()=>{
const {seq,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {once}=modules.bloom
const {rail,path}=modules.cloud
const {inset}=modules.raider
const {Rod}=modules.hotrod

// The stop sign: a red octagon on a steel post, held by a riveted sleeve, with its
// black foot on the road. It is traced from a large drawing and seven small ones: X
// from the post to the reader's right, Y above the road and S out of the face towards
// the reader, in pixels of the large one. The small ones have a shorter post than
// that, so every height is the large one's. The tones are the drawings' own. The face
// and the back fade from tone to tone, all the rest is flat.
// LINE is as black as the ink, but it is part of the body and keeps an outline.
const ink=0,wine=1,white=2,foot=3,glint=4,shine=5,gleam=6,reds=7,rust=20,brick=21,dark=22,line=23,greys=24
const paints=[
 [4,3,4],[92,0,1],[253,253,253],[22,22,22],[255,75,62],[254,61,50],[250,52,41],
 [252,30,22],[247,22,17],[241,13,11],[235,7,7],[229,3,4],[222,2,2],[215,1,2],[209,0,1],[203,0,1],[197,0,1],[187,0,1],[178,0,1],[170,0,1],[165,6,3],[139,1,1],[120,0,0],[4,3,4],
 [216,216,217],[196,196,197],[177,177,178],[163,163,164],[150,150,151],[138,138,139],[126,126,127],[114,114,115],[103,103,104],[84,84,85],[72,72,73],[61,61,62],[47,47,48]
].map(c=>[...c,8])
// The nearest grey to a tone of the drawing.
const grey=v=>seq(paints.length-greys,i=>greys+i).reduce((a,b)=>abs(paints[b][0]-v)<abs(paints[a][0]-v)?b:a)
const size=.0025,middle=754,front=43,back=-3,rad=PI/180
const place=([x,y,s])=>[x*size,y*size,-s*size]

// The plate from its middle, with round corners. D moves the outline outwards.
const wide=237,tall=222,corners=[[108.5,tall],[wide,93.5],[wide,-93.5],[108.5,-tall],[-108.5,-tall],[-wide,-93.5],[-wide,93.5],[-108.5,tall]]
const plate=(d=0,r=24)=>corners.flatMap(([x,y],i)=>{
 const way=(67.5-45*i)*rad,l=r/cos(22.5*rad),at=typeof d==='function'?d:()=>d
 return seq(5,j=>{const a=way+(22.5-j*11.25)*rad,k=r+at(a);return [x-l*cos(way)+k*cos(a),y-l*sin(way)+k*sin(a)]})
})
// Keep the part of a convex outline where F is positive.
const cut=(ring,f)=>ring.flatMap((p,i)=>{const q=ring[(i+1)%ring.length],a=f(p),b=f(q);return [...a>=0?[p]:[],...a*b<0?[blend(p,q,a/(a-b))]:[]]})
// The part above a line that bends upwards all the way.
const above=(ring,line)=>line.slice(1).reduce((l,[u,v],i)=>{const [x,y]=line[i];return cut(l,p=>(u-x)*(p[1]-y)-(v-y)*(p[0]-x))},ring)

class Sign extends Rod{
 constructor(){super(place)}
 // Fill a convex outline with a gradient along [U,V]. Every stop is [distance, tone].
 wash(on,ring,[u,v],stops,lift){
  const far=([x,y])=>u*x+v*y
  stops.slice(1).forEach(([to,after],i)=>{
   const [from,before]=stops[i]
   let l=ring
   if(i)l=cut(l,p=>far(p)-from)
   if(i<stops.length-2)l=cut(l,p=>to-far(p))
   const rows=l.map(p=>{const [q,n]=on.at(...p,lift);return this.add(q,n,(far(p)<(from+to)/2?before:after)+.5)})
   for(let k=2;k<rows.length;k++)this.indices.push(rows[0],rows[k-1],rows[k])
  })
 }
 // A line along the inside of the edge. The way that the edge faces, in degrees, gives
 // its width and its tone. It runs out where the width comes down to nothing.
 edge(on,width,tone,lift){
  const round=a=>(a/rad+360)%360,outer=plate(),inner=plate(a=>-width(round(a))),n=outer.length,wide=outer.map(([x,y],i)=>Math.hypot(x-inner[i][0],y-inner[i][1]))
  const rows=[outer,inner].map(r=>r.map(p=>on.at(...p,lift)))
  for(let i=0;i<n;i++){
   const j=(i+1)%n,m=tone(round(Math.atan2(outer[i][0]-outer[j][0],outer[j][1]-outer[i][1])+PI))
   if(wide[i]+wide[j]<.1)continue
   const [p,q,r,s]=[rows[0][i],rows[0][j],rows[1][j],rows[1][i]].map(([p,q])=>this.add(p,q,m+.5));this.indices.push(p,q,r,p,r,s)
  }
 }
 // Upright steel. A row is [radius, height], and the height may follow the angle.
 // Bands of tone run down it, each up to an angle from the front to the right. ALSO
 // cuts it at more angles, and SHAPE makes the radius follow the angle.
 steel(rows,cuts,paint,{also=[],shape=()=>1}={}){
  const all=[...cuts,...also.map(a=>a<cuts[0]?a+360:a)].sort((a,b)=>a-b)
  const turns=all.flatMap((a,i)=>{const b=all[i+1]??cuts[0]+360,n=Math.ceil((b-a)/9);return seq(n,j=>a+(b-a)*j/n)})
  this.loft(rows.map(([r,y,k=shape])=>turns.map(a=>[r*k(a)*sin(a*rad),typeof y==='function'?y(a):y,r*k(a)*cos(a*rad)])),(j,i)=>paint(j,(turns[i]+(turns[i+1]??cuts[0]+360))/2),{sides:once,loop:true})
 }
}

// The letters, from the middle of the plate. O and P have a hole.
const bow=(x,y,w,h,k,from,to,n)=>seq(n+1,i=>{const a=(from+(to-from)*i/n)*rad,c=cos(a),d=sin(a),f=v=>Math.sign(v)*abs(v)**(2/k);return [x+w*f(c),y+h*f(d)]})
// Take the point off every sharp corner.
const soft=(ring,r)=>ring.flatMap((p,i)=>{
 const n=ring.length,q=ring[(i+n-1)%n],s=ring[(i+1)%n],to=q=>blend(p,q,min(.45,r/Math.hypot(q[0]-p[0],q[1]-p[1]))),a=to(q),b=to(s)
 const turn=abs(Math.atan2((p[0]-q[0])*(s[1]-p[1])-(p[1]-q[1])*(s[0]-p[0]),(p[0]-q[0])*(s[0]-p[0])+(p[1]-q[1])*(s[1]-p[1])))
 return turn<.8?[p]:[a,blend(blend(a,p,.5),blend(p,b,.5),.5),b]
})
const letters=[
 [soft(path([[-187.3,-32.7,1],[-163.9,-30.7,1],[-162.1,-40.3],[-159.6,-45.3],[-155,-49.2],[-148.7,-51.3],[-142.7,-51.4],[-136.7,-49.6],[-132.7,-46.5],[-130.3,-43],[-128.9,-38],[-128.6,-32],[-129.7,-26],[-133,-20.2],[-139.7,-14.2],[-150.8,-7.9],[-162,-1.5],
  [-172.7,6.6],[-179.4,14.4],[-183.4,24],[-184.5,34],[-183,45.7],[-179,55.2],[-174.2,61.9],[-167.3,67.7],[-159.7,71.6],[-151.5,73.7],[-143.3,74.3],[-135.3,73.5],[-128,71.5],[-121,68],[-115.3,63.3],[-110.2,56.8],[-106.9,50],[-105.4,42.3],[-105.1,35,1],[-127.7,33.3,1],
  [-129.8,42],[-133.1,47],[-138,50.4],[-145.5,51.7],[-152.7,49.8],[-157.2,46],[-159.5,41],[-160.2,35],[-158.8,29.4],[-156.6,25.7],[-152.7,22],[-140,14.5],[-127,7],[-119.5,1.5],[-113,-4.8],[-108.4,-11.6],[-105.6,-18.5],[-104,-25.5],[-103.6,-32.5],[-104.2,-41],[-105.9,-48.3],[-109,-55.6],
  [-113.3,-61.9],[-119.3,-67.3],[-126.3,-71.2],[-134.5,-73.8],[-143.5,-74.7],[-152,-74.4],[-161,-72.6],[-169,-69.3],[-175.5,-64.8],[-180.2,-59.4],[-184.3,-51.7],[-186.7,-42.3],[-187.3,-32.7]],3).slice(0,-1),1.6)],
 [soft([[-96.2,49.4],[-96.2,73.2],[-15.2,73.7],[-15.2,49.9],[-43,49.6],[-43.6,-72.3],[-68.6,-72.3],[-68.6,49.4]],2)],
 [bow(37.9,1,46.8,75.1,2.45,0,360,56).slice(0,-1),bow(37.8,1,22.1,51,2.5,0,360,40).slice(0,-1)],
 [soft([[128.7,-14.5],[128.7,-71.4],[104.3,-71.4],[103.7,74.7],...bow(143,30.1,42.7,44.6,2.27,90,-90,26)],2),[...bow(140,29.9,20.8,21.2,2.5,-90,90,18),[129.8,51.1],[128.8,50.1],[128.8,9.7],[129.8,8.7]]]
]
// One outline for a letter with a hole: there and back along a seam.
const seam=([l,h])=>h?[...l,l[0],...h,h[0]]:l

function sheet(m){
 // The rim, black along both of its edges. The light comes from the left, and runs
 // along the front of it there. The slanted sides have two tones, and light catches
 // the corner below the upper ones. The face and the back lie just inside the rim.
 const rows=[[-4,front-26],[0,front],[1,front-1],[1,front-2.5],[1,front-6],[1,back+2.5],[1,back+1],[0,back],[-4,back+26]]
 const split=ring=>ring.flatMap((p,i)=>i%10===4?[p,blend(p,ring[(i+1)%40],[.4,.5,.5,.6][(i-4)/10])]:[p]),rim=split(plate())
 m.loft(rows.map(([d,s])=>split(plate(d)).map(([x,y])=>[x,middle+y,s])),(j,i)=>{
  if(j<3||j>4)return line
  const [x,y]=blend(rim[i],rim[(i+1)%rim.length],.5),strip=j<4
  if(y>tall-3)return strip?reds:reds+4
  if(y<3-tall)return dark
  if(x>0)return y>158?rust:y>99?brick:y>93?rust:y>-95?brick:dark
  return y>158?strip?glint:gleam:y>99?strip?shine:reds+3:y>93?shine:y>-95?strip?reds+3:reds+8:y>-158?reds+12:brick
 },{sides:once,loop:true})
 // The face: three fields, each with a gradient of its own, between two long arcs.
 const face=m.panel((x,y)=>[x,middle+y,front-5],[0,0],[0,0,1],once),all=plate(-.2),fade=(...stops)=>stops.map(([d,i])=>[d,reds+i])
 m.wash(face,all,[.966,-.259],fade([-130,10],[-45,11],[25,12],[60,12]),0)
 const shade=path([[-240,-172],[-190,-179.5],[-138,-184.5],[-105,-187],[-73.5,-187.6],[-42,-186.2],[-10.8,-181.6],[19,-173.2],[47,-160.2],[73.3,-143.8],[97.6,-125.2],[121.3,-104.8],[160,-66],[187,-36],[210,-3],[227,25],[240,50]],3)
 m.wash(face,above(all,shade),[.5,-.866],fade([-42,4],[-22,5],[-5,6],[45,7],[84,8],[125,9]),.9)
 const inner=path([[-240,-76.5],[-200,-75.5],[-150,-72],[-103,-65.5],[-60,-56],[-30,-47],[0,-35.5],[40,-16.5],[87,12],[130,44],[165,76],[190,104],[212,133]],3)
 m.wash(face,above(all,inner),[.643,-.766],fade([-215,0],[-178,1],[-142,2],[-100,3],[-55,4],[30,5],[75,6]),1.8)
 // Light on the upper left, and along the edge from there to the far right.
 m.art(face,[[-106,214.6],[-18,216.6],[-36,209.6],[-104,206.6]],reds,2.7,{cell:80})
 m.art(face,path([[12.3,208,1],[-50,207.8],[-88,206.2],[-101,203],[-109,197,1],[-216.4,93.6,1],[-220.6,87],[-222.3,76.7],[-220.8,58.3],[-216,45],[-206.7,32.3,1],[-203.4,43.3],[-195,63.3],[-183.3,83.3],[-163.3,110],[-140,135],[-110,161.7],[-90,175.6],[-76.7,182.4],[-60,187.6],[-30,194.3],[-6.7,201],[12.3,208]],3).slice(0,-1),shine,2.7,{cell:80})
 m.edge(face,rail([0,0],[20,0],[45,2.4],[90,3],[135,3.4],[180,3.4],[214,0],[360,0]),a=>a>112?glint:a>67?shine:gleam,2.7)
 // The ink between the face and the rim, on the sides where the drawing shows both.
 m.edge(face,rail([0,2.5],[20,0],[230,0],[270,2.5],[360,2.5]),()=>ink,2.7)
 for(const l of letters)m.art(face,seam([inset(l[0],-2.6),l[1]&&inset(l[1],2.6)]),wine,3.6,{cell:80})
 for(const l of letters)m.art(face,seam(l),white,4.5,{cell:80})
 // The back is bare steel, seen by a reader behind it.
 const bare=m.panel((x,y)=>[-x,middle+y,back+3],[0,0],[0,0,-1],once)
 m.wash(bare,all,[.567,-.824],[[-165,150],[-41,138],[82,126],[206,114]].map(([d,v])=>[d,grey(v)]),0)
 m.edge(bare,rail([0,2],[45,2.4],[90,3],[135,5],[180,3],[214,0],[230,0],[270,2],[315,1.6],[360,2]),a=>a>292&&a<338?wine:grey(a>248||a<23?138:a<68?163:a<113?177:a<158?196:177),.9)
 // The shadow of the sleeve, and the ink line round it.
 m.art(bare,[[29,-222],[40.5,-222],[39,-190],[33,-163],[29,-158]],grey(84),1.8,{cell:80})
 const round=soft([[-30.3,-222.8],[-30.3,-148],[30.3,-148],[30.3,-222.8]],7)
 m.art(bare,[round[1],...round.slice(3,9),round[10]].map(([x,y],i)=>i%7?[x,y]:[Math.sign(x)*30.3,-222.8]),ink,2.7,{cell:80})
}

// A band of steel, from the angles where each tone ends.
const banded=(...bands)=>{const cuts=bands.map(([a])=>a);return [[bands.at(-1)[0]-360,...cuts.slice(0,-1)],a=>bands.find(([to])=>a<to)[1]]}
const low=457.5,top=600
function sleeve(m){
 // It is round in front and squarer behind, where it holds the plate.
 const r=24.3,shape=a=>cos(a*rad)>0?1:(abs(sin(a*rad))**3+abs(cos(a*rad))**3)**(-1/3),round=()=>1
 const [cuts,tone]=banded([-32,163],[-16,196],[12,177],[40,150],[51,114],[74,61],[100,126],[135,163],[165,196],[195,150],[213,126],[232,84],[268,114])
 // The plate throws a shadow in two steps, on all that is below it. The ink under the
 // plate runs round to where its back edge is.
 const from=a=>min(abs(a),360-abs(a)),brink=525
 // It runs out behind. The rows go on from there, because slivers show as a line.
 const deep=(a,d)=>from(a)>119?6:max(.3,d*min(1,(118-from(a))/8))
 const first=a=>brink-deep(a,brink-514-3*cos((a+12)*rad)),second=a=>first(a)-deep(a,rail([-90,11],[0,11],[35,14],[90,20])(((a+180)%360+360)%360-180))
 const rows=[[.1,top],[18.4,top],[22.6,top-1.5],[r,top-5],[r,534],[r,brink],[r,first],[r,second],[r,low+4.5],[r,low+.8],[r,low],[20.6,low-.6,round]]
 m.steel(rows,cuts,(j,a)=>{
  const v=tone(a),lit=from(a)<118
  return j<1?grey(150):j<3?grey(196):j>9?ink:j>7||j===4&&from(a)<105?line:grey(lit&&j===5||j===4&&from(a)<110?v*.36:lit&&j===6?v*.58:v)
 },{also:[-118,-110,-105,105,110,118],shape})
 // Rivets: two in front, three behind and a hole between them. The core has the
 // outline, so that they also stick out of the sleeve when they are seen from the side.
 for(const [way,heights,tones,k] of [[1,[505,476],[61,114,150],2],[-1,[584,547,476],[126,177,216],3]]){
  const on=m.panel((x,y)=>[x*way,y,way*max(1,r**k-abs(x)**k)**(1/k)],[0,500],[0,0,way],once),disc=(y,k,x=0)=>bow(x,y,k,k,2,0,360,24).slice(0,-1)
  for(const y of heights){
   m.loft([[1.5,-1],[1.5,2.7],[1.1,3.4],[.4,3.7]].map(([k,h])=>disc(y,k).map(p=>on.at(...p,h)[0])),line,{sides:once,loop:true})
   m.art(on,disc(y,8.4),ink,.5,{cell:6});m.slab(on,disc(y,5.8),grey(tones[0]),{h:4,rim:0,cell:30})
   m.art(on,disc(y+.8,4.1,-1.1),grey(tones[1]),4.9,{cell:30});m.art(on,disc(y+1.6,1.7,-2),grey(tones[2]),5.8,{cell:30})
  }
  if(way<0)m.art(on,disc(511,4.4),grey(72),.5,{cell:6})
 }
}

function post(m){
 const r=21.3,[cuts,tone]=banded([-30,163],[-3,216],[17,163],[37,150],[68,72],[95,126],[135,163],[162,216],[208,150],[238,84],[268,138])
 // It stands in the shadow of the sleeve at the top.
 const shade=a=>450.5-5*sin((a-8)*rad)-3.5*sin((a+12)*rad)**2
 m.steel([[r,low+3],[r,shade],[r,4],[r,.5]],cuts,(j,a)=>grey(j?tone(a):max(47,tone(a)*.42)))
 // A flat black foot, a little longer across than from front to back.
 const round=(k,y)=>bow(0,0,190+k,172+k,2,0,360,64).map(([x,s])=>[x,y,s])
 m.loft([round(0,.2),round(-5,4),round(-171.9,4)],foot+.5,{sides:once})
 const flat=m.panel((x,s)=>[x,4,s],[0,0],[0,1,0],once);m.art(flat,seam([bow(0,0,28,28,2,0,360,24).slice(0,-1),bow(0,0,20,20,2,0,360,24).slice(0,-1)]),ink,.8,{cell:80})
}

function createStopSign(){
 const m=new Sign();sheet(m);sleeve(m);post(m)
 return {name:'stop sign',shell:m.finish(),wheels:[],paints,ink:[.015,.004],height:(middle+tall)*size,half:[wide*size,172*size]}
}

return {createStopSign}
})();
