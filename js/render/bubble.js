'use strict'
modules.bubble=(()=>{
// The mystery bubble, traced from one drawing. Its numbers are pixels of that drawing,
// from the middle of the ball. The question mark floats inside, so a bubble comes in
// layers: the far side of the ball, the mark, and the near side with everything that the
// glass reflects.
const wide=414,high=404
// A smooth line through a ring of points.
function ring(points){
 const p=new Path2D(),n=points.length,at=i=>points[(i+n)%n]
 // The handle at point I towards a neighbour that is LONG away.
 const lean=(i,long)=>{const [a,b]=at(i-1),[c,d]=at(i+1),k=long/3/Math.hypot(c-a,d-b);return [(c-a)*k,(d-b)*k]}
 p.moveTo(...points[0])
 for(let i=0;i<n;i++){
  const [a,b]=at(i),[c,d]=at(i+1),long=Math.hypot(c-a,d-b),[u,v]=lean(i,long),[x,y]=lean(i+1,long)
  p.bezierCurveTo(a+u,b+v,c-x,d-y,c,d)
 }
 p.closePath()
 return p
}
const oval=(x,y,a,b)=>{const p=new Path2D();p.ellipse(x,y,a,b,0,0,2*Math.PI);return p}
const shades=(light,stops)=>{for(const [at,tone] of stops)light.addColorStop(at,tone);return light}
const across=(g,line,...stops)=>shades(g.createLinearGradient(...line),stops)
const around=(g,x,y,r,...stops)=>shades(g.createRadialGradient(x,y,0,x,y,r),stops)
const paint=(g,shape,tone)=>{g.fillStyle=tone;g.fill(shape)}

const disc=[[-352,-60],[-349,-110],[-318,-182],[-262,-252],[-185,-310],[-100,-346],[0,-360],[90,-352],[150,-315],[222,-240],[268,-155],[289,-60],[281,20],[241,110],[180,172],[100,222],[20,244],[-70,247],[-150,235],[-215,200],[-262,155],[-296,95],[-322,45],[-344,0]]
const sheen=[[-292,43],[-318,38],[-342,12],[-358,-40],[-350,-110],[-318,-182],[-262,-252],[-185,-310],[-100,-342],[-50,-334],[-29,-305],[-34,-270],[-62,-238],[-110,-200],[-160,-150],[-205,-95],[-236,-45],[-254,5],[-270,34]]
const crown=[[-300,-205],[-262,-252],[-185,-310],[-100,-346],[0,-360],[80,-353],[118,-332],[150,-292],[166,-240],[158,-180],[100,-140],[-50,-140],[-200,-140]]
const dusk=[[130,-330],[215,-272],[290,-190],[338,-100],[360,-10],[353,70],[324,140],[290,185],[264,207],[272,170],[281,120],[285,70],[289,20],[289,-60],[268,-155],[222,-240]]
const band=[[-138,284],[-124,270],[-108,274],[-60,291],[0,299],[80,290],[150,262],[200,228],[228,206],[237,216],[226,250],[182,290],[120,325],[50,345],[0,349],[-60,342],[-112,320],[-134,298]]
const drop=[[-272,186],[-256,182],[-232,199],[-190,245],[-155,270],[-141,284],[-162,290],[-202,279],[-242,248],[-266,214]]
const streak=[[-326,113],[-318,101],[-304,110],[-288,148],[-264,180],[-252,202],[-262,212],[-286,188],[-305,160]]
const shine=[[-270,-141],[-292,-148],[-295,-176],[-267,-227],[-228,-265],[-180,-291],[-145,-289],[-135,-268],[-168,-236],[-205,-206],[-240,-168]]
const glint=[[-321,-35],[-334,-44],[-336,-66],[-327,-95],[-313,-116],[-300,-121],[-289,-112],[-288,-96],[-299,-63],[-310,-42]]

const face=[[30,89],[-19,90],[-45,87],[-50,81],[-50,46],[-40,7],[-9,-25],[38,-63],[49,-88],[46,-110],[31,-128],[6,-137],[-27,-133],[-50,-116],[-65,-84],[-70,-77],[-80,-76],[-148,-89],[-155,-94],[-156,-103],[-142,-146],[-113,-186],[-68,-215],[-13,-227],[45,-223],[94,-202],[130,-166],[149,-124],[151,-77],[135,-35],[99,1],[51,36],[40,62],[36,85]]
const gleam=[[-120,-123],[-130,-128],[-126,-150],[-112,-173],[-81,-197],[-53,-208],[-22,-208],[-19,-202],[-42,-192],[-68,-176],[-86,-161],[-106,-138]]

// The far side: the coloured glass itself, darker towards the right.
function back(g){
 const glass=oval(0,-1,387,378)
 paint(g,glass,across(g,[-386,0,386,0],[0,'#7a34bf'],[.25,'#7932be'],[.5,'#7230ba'],[.64,'#702dba'],[.78,'#6722b6'],[.9,'#5c18ae'],[1,'#5c13b2']))
 paint(g,glass,around(g,-120,-420,330,[0,'#b06ce4d0'],[.4,'#a45fdcb0'],[1,'#a45fdc00']))
 paint(g,glass,around(g,90,400,300,[0,'#9038e4'],[.12,'#8934dcd0'],[.4,'#7a2cd040'],[1,'#7a2cd000']))
 paint(g,ring(dusk),across(g,[250,-260,300,210],[0,'#4d189a50'],[.2,'#4b1698d8'],[.7,'#4a1498e0'],[1,'#4a149830']))
 paint(g,ring(disc),around(g,-230,-230,560,[0,'#dcb2f3'],[.11,'#cc97ee'],[.2,'#bb7fe2'],[.29,'#a866d6'],[.38,'#9e5ccd'],[.46,'#9252c8'],[.55,'#8444bf'],[.64,'#7939b8'],[.78,'#6f2eb4'],[1,'#6928b2']))
 paint(g,ring(crown),across(g,[0,-350,20,-160],[0,'#ffffff16'],[1,'#ffffff00']))
 // Light spills over around the large highlight.
 paint(g,oval(-150,-205,100,90),around(g,-150,-205,90,[0,'#ffffff5c'],[.5,'#ffffff30'],[1,'#ffffff00']))
}
// The question mark, in the yellow of the game: an outline, a dark edge below and to the
// right, and the lit face. SHADOW and SIDE are its outline and its gold on their own, for
// the thickness that shows when it turns.
const strokes=()=>[[ring(face),-10,-9],[oval(-7,184,57.5,55.5),-13,-17]]
function shadow(g){
 g.strokeStyle='#000';g.lineWidth=25;g.lineJoin='round'
 for(const [shape] of strokes())g.stroke(shape)
}
function side(g){for(const [shape] of strokes())paint(g,shape,'#c98a00')}
function mark(g){
 shadow(g)
 for(const [shape,x,y] of strokes()){g.save();g.clip(shape);paint(g,shape,'#e9aa01');g.translate(x,y);paint(g,shape,'#ffd60d');g.restore()}
 paint(g,ring(gleam),across(g,[-125,-130,-25,-206],[0,'#fff4b4'],[.45,'#fffdea'],[.8,'#fdf28f'],[1,'#ffe94e']))
}
// The near side: the rim, the reflections and the outline.
function front(g){
 paint(g,ring(sheen),across(g,[-330,-150,-90,-60],[0,'#ffffff1c'],[1,'#ffffff08']))
 paint(g,ring(streak),'#9a55d2a0')
 paint(g,ring(band),across(g,[-138,0,237,0],[0,'#8d55c6'],[.35,'#8a52c9'],[.65,'#9754d4'],[.85,'#9c52d8'],[1,'#8839cf60']))
 paint(g,ring(drop),'#9f57e2')
 g.save();g.clip(ring(drop));g.translate(-224,241);g.rotate(.82);g.scale(1,.42)
 paint(g,oval(0,0,85,85),around(g,0,0,85,[0,'#f6d8ff'],[.1,'#e0b0fc'],[.45,'#b878f4'],[1,'#b878f400']));g.restore()
 paint(g,ring(shine),across(g,[-290,-150,-140,-280],[0,'#f7eefc'],[.4,'#fcf9fe'],[1,'#f5ebfc']))
 paint(g,ring(glint),across(g,[-300,-120,-325,-36],[0,'#eedcf9'],[1,'#ddbff2']))
 paint(g,oval(-137,287,16,1.8),around(g,-137,287,16,[0,'#fff'],[.35,'#ffffff70'],[1,'#ffffff00']));paint(g,oval(-137,287,1.6,8),'#ffffff80')
 const rim=oval(0,0,403.5,393);rim.addPath(oval(0,-1,385,376))
 g.fillStyle=across(g,[-280,-280,280,280],[0,'#d294f4'],[.22,'#b974e6'],[.5,'#9c4fd7'],[.75,'#a354de'],[1,'#b464e9']);g.fill(rim,'evenodd')
 const line=oval(0,0,wide,high);line.addPath(oval(0,0,402.5,392.5))
 g.fillStyle='#000';g.fill(line,'evenodd')
}
// Every layer in a few sizes, so that a bubble far down the road stays smooth. The art
// spans SPAN pixels of the drawing.
const span=840
let sheets=null
function sheet(size){
 sheets??=[32,64,128,256,512].map(size=>{
  const make=draw=>{
   const c=document.createElement('canvas'),g=c.getContext('2d')
   c.width=c.height=size;g.translate(size/2,size/2);g.scale(size/span,size/span);draw(g)
   return c
  }
  return {size,back:make(back),shadow:make(shadow),side:make(side),mark:make(mark),front:make(front)}
 })
 return sheets.find(q=>q.size>=size)||sheets[sheets.length-1]
}
// The mark alone, in a bubble SIZE across, turned by an angle about its upright.
const thick=.045
function drawMark(g,x,y,size,turn=0){
 const art=sheet(size),wide=size*Math.cos(turn),off=size*thick*Math.sin(turn)
 // The mark fills only the middle of its sheet. Its slices are about a pixel apart.
 const part=.64,cut=(1-part)/2,steps=Math.min(8,Math.ceil(Math.abs(off)*1.3))
 const lay=(layer,k)=>g.drawImage(layer,cut*art.size,cut*art.size,part*art.size,part*art.size,x-part*wide/2+off*k,y-part*size/2,part*wide,part*size)
 if(Math.abs(off)>.5)for(const layer of [art.shadow,art.side])for(let i=0;i<steps;i++)lay(layer,2*i/steps-1)
 lay(art.mark,1)
}
// A whole bubble with radius R. The glass lets a little of the road through.
function draw(g,x,y,r,turn=0){
 const size=r*span/wide,{back,front}=sheet(size),alpha=g.globalAlpha
 g.globalAlpha=.88*alpha;g.drawImage(back,x-size/2,y-size/2,size,size)
 g.globalAlpha=alpha
 if(typeof turn==='function')turn(g,x,y,size)
 else drawMark(g,x,y,size,turn)
 g.drawImage(front,x-size/2,y-size/2,size,size)
}
return {draw,drawMark,prepare:()=>{sheet(0)},back,mark,front}
})();
