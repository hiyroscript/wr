'use strict'
modules.missile=(()=>{
const {seq,lerp,abs,min,sin,cos,PI}=modules.mesh
const {clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {Rod,pill}=modules.hotrod

// The hot rod's missile: a glass eye in a silver ring, a yellow light on the
// back, a white stripe down each flank, four fins and a banded nozzle. It is
// traced from side, plan, front and rear drawings: X from its middle, Y above it
// and S from nose to tail, in pixels of the side drawing. Every tone is flat.
const ink=0,crest=1,lit=2,streak=3,bright=4,blue=5,royal=6,deep=7,shade=8,foot=9,white=10,ash=11,yellow=12,cream=13,amber=14,fin=15,finLow=16,rim=17,
 pearl=18,silver=19,steel=20,iron=21,sheen=22,iris=23,pupil=24,night=25,alloy=26,slate=27,coal=28,soot=29,pit=30,vane=31,well=32,line=33
const paints=[
 [5,5,7],[98,212,254],[74,184,254],[190,238,254],[1,120,245],[0,107,231],[0,90,210],[0,64,164],[1,38,104],[0,51,134],[252,252,252],[136,143,158],[254,212,4],[255,250,190],[212,132,2],[29,42,59],[69,76,88],[40,154,236],
 [214,214,218],[148,152,164],[84,88,98],[44,50,60],[70,112,158],[50,86,126],[15,38,70],[5,13,22],[205,206,210],[108,114,122],[50,57,68],[31,37,46],[17,21,27],[22,26,33],[3,46,114],[6,6,8]
].map(c=>[...c,8])
const size=.0046,length=657,rad=PI/180
const place=([x,y,s])=>[x*size,y*size,(length/2-s)*size]

// How high the body stands above its middle. It is a little wider than that.
const girth=rail([5,0],[6,7],[8,13],[11,19],[15,25],[20,30],[24,33],[34,39],[40,42],[50,46],[60,49],[76,53],[95,56.4],[120,59.4],[150,61.2],[190,61.8],[300,61.6],[370,60.8],[430,58],[490,54],[540,50.6],[580,48],[610,45.4],[620,43.6]),broad=1.07
const ring=(r,a,s)=>[abs(abs(a)-90)<1e-6?0:r*broad*cos(a*rad),r*sin(a*rad),s]
// The light comes from above, in flat bands that run the whole length.
const cuts=[90,76,63,57.5,50,45,37,34,28,20,15,6.6,-4,-9.5,-17,-27,-37.7,-48,-58,-66,-78,-90]
const tones=(...bands)=>i=>{const a=(cuts[i]+cuts[i+1])/2;return bands.find(([to])=>a>to)[1]}
const skin=tones([57.5,bright],[34,lit],[20,bright],[6.6,blue],[-4,royal],[-37.7,deep],[-66,shade],[-90,foot])
const chrome=tones([63,white],[34,pearl],[6.6,silver],[-27,steel],[-66,iron],[-90,steel])
const metal=tones([50,slate],[37,alloy],[28,silver],[15,slate],[-4,coal],[-17,soot],[-58,pit],[-90,soot])
const shine=tones([37,white],[15,alloy],[-4,slate],[-58,coal],[-90,slate])

function body(m){
 const rows=[5,6,8,11,15,20,23.4,25.2,29,33.4,35.2,40,50,60,76,95,120,150,190,240,300,370,430,460,490,515,540,560,580,600,612,619]
 m.loft(rows.map(s=>cuts.map(a=>ring(girth(s),a,s))),(j,i)=>{const s=(rows[j]+rows[j+1])/2;return s<23.4?night:s<25.2||s>33.4&&s<35.2?line:s<33.4?chrome(i):skin(i)},{out:p=>[p[0],p[1],0]})
 // The nozzle: a dark step, then a banded ring with a bright edge front and back.
 const profile=[[619,43.6],[621,43],[621.6,39],[624,39.2],[626,39.4],[646,38.4],[649.6,38],[652.6,37],[654,35.4],[653.6,31.4]]
 m.loft(profile.map(([s,r])=>cuts.map(a=>ring(r,a,s))),(j,i)=>j<2?line:j===3||j===5?shine(i):j>7?chrome(i):j>6?line:metal(i),{out:p=>[p[0],p[1],0]})
 // Its mouth: a rim, a funnel of twelve vanes and a round core.
 const mouth=[[653.6,31.4],[652.6,30],[644,24],[638,17],[641,16],[641,13.4],[645,12],[647,7.4],[647.6,.1]],turn=seq(25,i=>90-i*7.5)
 m.loft(mouth.map(([s,r])=>turn.map(a=>ring(r,a,s))),(j,i)=>{const a=90-(i+.5)*7.5;return [line,i%4===0?line:a<-20?vane:pit,i%4===0?line:a<-20?pit:soot,line,pit,line,soot,pit][j]},{out:[0,0,1]})
}
// Drawing on the body: along it, then round it from the middle of a flank, in
// degrees, or across its back or its belly.
const flank={sides:both,at:(s,a,lift=0)=>[ring(girth(s)+lift,clamp(a,-89.9,89.9),s),[cos(a*rad),sin(a*rad),0]]}
// Points close enough together to follow the curve of the body.
const close=l=>l.flatMap((p,i)=>{const q=l[i+1];if(!q)return [p];const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/8);return seq(n,j=>[lerp(p[0],q[0],j/n),lerp(p[1],q[1],j/n)])})
const spine=way=>({sides:once,at:(s,x,lift=0)=>{const r=girth(s),a=x/r/broad;return [[(r+lift)*broad*sin(a),way*(r+lift)*cos(a),s],[sin(a),way*cos(a),0]]}})
function trim(m){
 const seam=(l,w=1.7)=>m.stroke(flank,close(path(l,5)),w,ink,.5,{n:2})
 const round=(s,w,mat)=>m.loft([s-w/2,s+w/2].map(q=>cuts.map(a=>ring(girth(q)+.5,a,q))),mat,{out:p=>[p[0],p[1],0]})
 // Shut lines, with light behind the one round the nose.
 round(60,2,ink);round(61.8,1.1,rim)
 seam([[61,0],[84,0]]);seam([[430,73],[438,66],[446,56],[451,46],[452.6,38]]);seam([[444,-74],[447,-66],[451,-54],[453,-42]])
 seam([[404,6],[410,2],[420,0,1],[606,0,1],[609,3],[609.6,34]],1.4)
 // Streaks of light over the shoulder and one low down at the back.
 const fade=t=>min(1,3*t,3*(1-t))
 m.stroke(flank,[[96,44],[130,46.5],[180,47.6],[274,48]],3,streak,.6,{taper:fade});m.stroke(flank,[[458,-38],[486,-38.6]],1.4,rim,.6,{taper:fade})
 // The stripe runs level, then climbs over the shoulder and in behind the fin.
 const climb=rail([88,0],[352,0],[372,1.6],[390,7],[410,17],[432,30],[452,41],[474,50],[500,56],[532,59]),slim=t=>min(1,(1-t)*7)
 const band=(from,to,w,mat,lift,drop=0)=>m.stroke(flank,seq(65,i=>{const s=lerp(from,to,i/64);return [s,climb(s)-drop/girth(s)/rad]}),w,mat,lift,{taper:slim})
 const cap=(w,mat,lift)=>m.fill(flank,seq(14,i=>{const a=2*PI*i/14;return [88+w*cos(a),w*sin(a)/girth(88)/rad]}),mat,lift,{cell:30})
 cap(9.2,ink,1);band(88,532,18.4,ink,1);cap(6.6,white,1.8);band(88,529,13.2,white,1.8);band(88,522,4.4,ash,2.8,4.2)
 // The light on the back, and the ridge between the fins.
 const back=spine(1),belly=spine(-1),lamp=close([[87,0],[179,0]])
 m.fill(back,pill(lamp,16.4),ink,.7,{cell:9});m.slab(back,pill(lamp,13.4),amber,{h:2.2,rim:0,cell:9,wall:amber})
 m.slab(back,pill(lamp,11),yellow,{h:5.6,bevel:3.4,rim:0,cell:7,wall:yellow})
 for(const x of both)m.stroke(back,close([[84,6*x],[182,6*x]]),2.2,cream,5.8,{n:2,taper:fade})
 m.fill(back,pill(close([[503,0],[608,0]]),6.6),ink,.7,{cell:9});m.slab(back,pill(close([[503,0],[608,0]]),4.4),blue,{h:3.4,bevel:1.6,edge:(x,y)=>y>.35?crest:y<-.35?deep:blue,rim:0,cell:7,wall:deep})
 // Underneath: a sunken slot and a small raised one.
 m.fill(belly,pill(close([[104,0],[200,0]]),9.4),bright,.6,{cell:9});m.fill(belly,pill(close([[104,0],[200,0]]),8.2),ink,1,{cell:9});m.fill(belly,pill(close([[104,0],[200,0]]),5.6),well,1.4,{cell:9})
 m.fill(belly,pill(close([[421,0],[479,0]]),6.8),ink,.7,{cell:9});m.slab(belly,pill(close([[421,0],[479,0]]),4.4),deep,{h:3,bevel:1.6,edge:(x,y)=>y>.35?rim:deep,rim:0,cell:7,wall:deep})
}
// The eye, seen from the front: sky in the upper half of the glass, a dark
// middle and a little light round the bottom.
function eye(m){
 const depth=rail(...[5,6,8,11,15,20,24].map(s=>[girth(s),s]))
 const lens={sides:once,at:(x,y,lift=0)=>{const r=min(32.9,Math.hypot(x,y));return [[x*broad,y,depth(r)-lift],[0,0,-1]]}}
 const on=(l,mat,lift)=>m.fill(lens,path(l,4),mat,lift,{cell:6})
 on([[-26,-8],[-20,-19],[-9,-26.4],[4,-27.4],[16,-22.6],[25,-12,1],[17,-17],[5,-21],[-8,-20],[-18,-13.6]],pupil,.6)
 on([[28.4,-2],[27,9],[19,20.6],[6,27.4],[-8,26.6],[-20,19],[-27,6,1],[-15,-1],[0,-3.4],[14,-5.6]],iris,.6)
 on([[26,2],[25,10],[17.6,20],[6,25.4],[-5,24.6],[-13,19,1],[-4,8],[10,2]],sheen,1.1)
 on([[20,8],[18,14],[11,19.6],[6,20],[7,15],[13,10]],white,1.7);on([[23.6,1],[24,5.4],[22,6.6],[20.6,3]],white,1.7)
}
// Four fins in an X, swept back. R runs out along a fin, S along the missile and
// T through it.
const lead=r=>513+(r-48)*1.12,trail=r=>607+(r-43)*.41,thick=r=>lerp(5.8,2.6,clamp((r-44)/70,0,1))
function fins(m){
 for(const up of both){
  const a=45.5*rad*up,at=(s,r,t)=>[r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),s]
  const rings=[[34,0,0,1],[58,0,0,1],[82,0,0,1],[104,0,0,1],[110,1.2,.6,.96],[113.2,4,2.4,.74],[114.4,7.6,5,.4]].map(([r,x,y,k])=>{
   const u=lead(r)+x,v=trail(r)-y,h=thick(r)*k
   return [[u,-.42*h],[u,.42*h],[u+4,.86*h],[u+12,h],[v-4,h],[v,.5*h],[v,-.5*h],[v-4,-h],[u+12,-h],[u+4,-.86*h]].map(([s,t])=>at(s,r,t))
  })
  m.prism(rings,(j,i)=>i===0||i===1&&up>0||i===9&&up<0?rim:j>3?i>3&&i<8?bright:rim:i<3||i>7?blue:i===5?bright:blue,{ends:[line,rim]})
  for(const q of both){
   const face={sides:both,at:(s,r,lift=0)=>[at(s,r,q*(thick(r)+lift)),[-q*sin(a),q*cos(a),0]]}
   m.fill(face,[[517,38],[582.6,107],[633,107],[605.6,38]],ink,.4,{cell:24});m.fill(face,[[521,38],[585.4,105.2],[630.6,105.2],[603,38]],up>0||q<0?fin:finLow,.8,{cell:24})
   m.stroke(face,[[lead(46)+5,46],[lead(108)+5,108]],1.6,up*q>0||up<0?crest:rim,.8,{n:2})
  }
  // An ink line all round the foot, where the fin grows out of the body.
  const foot=(e,x,k)=>{
   let lo=20,hi=80
   for(let n=0;n<16;n++){const r=(lo+hi)/2,[u,v]=at(0,r,k*thick(r));if((u/broad)**2+v*v<girth((e?trail:lead)(r)+x)**2)lo=r;else hi=r}
   return at((e?trail:lead)(lo)+x,lo+.5,k*(thick(lo)+.3))
  }
  const loop=[[0,0,-.42],[0,0,.42],[0,4,.86],[0,12,1],...seq(6,i=>[0,24+i*11,1]),[1,-4,1],[1,0,.5],[1,0,-.5],[1,-4,-1],...seq(6,i=>[0,79-i*11,-1]),[0,12,-1],[0,4,-.86],[0,0,-.42]]
  m.wire(loop.map(l=>foot(...l)),1.5)
 }
}

function createMissile(){
 const shell=new Rod(place)
 body(shell);trim(shell);eye(shell);fins(shell)
 return {name:'missile',shell:shell.finish(),wheels:[],paints,ink:[.021,.004],height:.52,half:[.42,length/2*size]}
}

return {createMissile}
})();
