'use strict'
modules.cardboard=(()=>{
const {seq,diff,scale,cross,unit,lerp,blend,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {along,clamp,both,left,right,once}=modules.bloom
const {rail}=modules.cloud
const {Raider}=modules.raider

// The cardboard car: a van that a child cut out of a parcel, taped together and
// drawn on. It is traced from side, front, rear and plan drawings: X from the
// centreline, Y above the road, S from nose to tail, all in pixels of the side
// drawing. The two sides differ, and each follows its own drawing. Every tone
// is the drawings' own and flat.
const ink=0,roof=1,lid=2,face=3,side=4,back=5,low=6,edge=7,pale=8,shade=9,fold=10,brown=11,umber=12,glass=13,sheen=14,streak=15,pitch=16,marker=17,
 crayon=18,crayonHi=19,stamp=20,paper=21,paperLow=22,tape=23,tapeHi=24,tapeLow=25,seam=26,lamp=27,glow=28,rubber=29,scuff=30,wall=31,rim=32,rimLow=33,rimHi=34,tapeTop=35,pencil=36,slat=37
const paints=[
 [14,10,7],[237,182,105],[232,173,94],[214,153,80],[210,150,77],[209,151,79],[203,143,71],[252,217,154],[226,170,95],[190,130,62],[161,103,45],[104,63,25],[62,36,15],[26,25,22],[99,95,91],[60,57,54],[10,8,6],[27,20,14],
 [193,79,22],[213,104,48],[158,58,14],[245,228,201],[226,200,162],[226,174,107],[243,206,152],[219,166,98],[146,95,47],[255,250,228],[249,226,148],[40,37,32],[64,60,53],[48,45,39],[195,162,128],[148,117,87],[222,196,162],[241,197,132],[118,70,28],[74,70,64]
].map(c=>[...c,8])
const size=.006,middle=378,axles=[173,619],hub=57,arch=72
// Nothing cut by hand is quite straight. The whole sheet wanders by a pixel.
const place=([x,y,s])=>[(x*(1+.003*sin(s*.024+1))+.7*sin(y*.021+s*.011))*size,(y+min(1,y/70)*(.8*sin(s*.019+x*.012)+.5*sin(x*.023-.6)))*size,(middle-s-.8*sin(y*.024))*size]
const still=([x,y,s])=>[x*size,y*size,(middle-s)*size]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// The box from the side: its top edge, and the lean of the front of the bonnet.
const top=s=>s<195?lerp(152.5,190.5,(s-25)/170):min(290,190.5+(s-195)*99.5/102)
const nose=y=>25-(152.5-y)*.15,post=y=>195+(y-190.5)*102/99.5,tail=743
// The sides lean in towards the roof, most of all round the windscreen.
const lean=rail([10,.02],[25,.03],[110,.06],[195,.095],[297,.115],[420,.0916],[560,.0649],[743,.03])
const out=(s,y)=>157-lean(s)*(y-76)

// Ways to fold, tape and draw on cardboard.
const parse=text=>text.split('|').map(l=>{const v=l.trim().split(/\s+/).map(Number);return seq(v.length/2,i=>[v[2*i],v[2*i+1]])})
// Mark the sharp corners of a stroke, where the pen changes direction.
const cusps=l=>l.map((p,i)=>{
 if(!i||i===l.length-1)return p
 const a=unit([...diff(p,l[i-1]),0]),b=unit([...diff(l[i+1],p),0]);return dot(a,b)<.45?[...p,1]:p
})
// Add a row just inside each edge, so that a mitre bends nothing but the hem.
const hem=rows=>{
 const near=(a,b)=>a.map((p,i)=>{const d=Math.hypot(...diff(b[i],p));return blend(p,b[i],min(.4,.8/max(d,.01)))})
 return [rows[0],near(rows[0],rows[1]),...rows.slice(1,-1),near(rows.at(-1),rows.at(-2)),rows.at(-1)]
}
const flip=rows=>rows[0].map((_,i)=>rows.map(r=>r[i]))
// One vector that stands one unit off every panel that meets in a corner.
const mitre=list=>{let m=[0,0,0];for(let k=0;k<14;k++)for(const n of list)m=along(m,n,1-dot(m,n));return m}
// Handwriting: each capital in strokes, six units high.
const letters={A:'0 0 2 6 4 0|.8 2 3.3 2.1',C:'4 5 3 6 1.2 6 0 4.4 0 1.6 1.2 0 3 0 4 1',D:'0 0 .1 6 2 5.8 3.8 4.4 3.8 1.8 2 .1 0 0',E:'3.8 6.1 0 6 .1 0 3.9 .1|.1 3.2 3.2 3.2',F:'4 6.2 0 6 0 0|0 3 3.2 3.2',G:'4 4.9 3 6 1.2 6 0 4.4 0 1.6 1.2 0 3 0 4 1.1 4 2.8 2.3 2.8',H:'0 0 0 6|3.9 0 3.9 6|0 3 3.9 3.1',
 I:'0 0 0 6',K:'0 0 0 6|3.7 6 .1 2.7|1.2 3.5 3.8 0',L:'.1 6 0 0 3.6 .2',M:'0 0 .5 6 2.5 1.8 4.6 6 5 0',N:'0 0 .1 6 3.8 0 3.9 6',O:'2.1 6 .6 5.1 0 3 .6 .9 2.1 0 3.6 .9 4.2 3 3.6 5.1 2.1 6',P:'0 0 0 6 2.8 6 3.9 4.9 3.8 3.7 2.7 2.8 0 2.7',R:'0 0 0 6 2.8 6 3.8 4.9 3.7 3.8 2.7 2.9 0 2.8|1.8 2.8 4 0',S:'3.8 5.2 2.8 6 1.2 6 .1 4.9 .7 3.6 3.1 2.5 3.8 1.3 2.8 0 1.2 0 0 .8',
 T:'0 5.9 4.4 6.1|2.2 6 2.3 0',U:'0 6 .1 1.5 1.2 0 2.7 0 3.8 1.5 3.8 6',W:'0 6 1.2 0 2.6 4.4 3.9 0 5.2 6',Y:'0 6 2 2.9 4 6|2 2.9 2 0',0:'1.8 6 .5 5 0 3 .5 1 1.8 0 3.1 1 3.6 3 3.1 5 1.8 6',1:'0 4.7 1.5 6 1.5 0|.3 0 2.7 0','-':'0 3 2.6 3.1',':':'.3 1.2 .3 1.4|.3 4.6 .3 4.8','!':'.8 6.2 .3 2|0 -.3 .1 0'}
for(const k in letters)letters[k]=parse(letters[k])
// The name on the bonnet, in small letters: four units high, six with a stem.
const small={h:'0 6.6 .1 3 0 0|.1 2.4 1 3.7 2.1 3.9 2.8 3 2.9 0',i:'0 4 .1 0|.1 5.7 .2 5.9',y:'0 4 .5 1.8 1.6 .7|3.2 4.1 2.2 1.4 1.2 -1 -.2 -2.5',r:'0 4 .1 0|.1 2.3 .8 3.5 1.8 3.8',o:'1.7 4 .5 3.3 0 2 .5 .6 1.7 0 2.9 .7 3.4 2 2.9 3.4 1.7 4',
 s:'2.6 3.5 1.7 4 .6 3.7 .3 2.8 1.2 2.1 2.3 1.6 2.6 .8 1.8 .1 .8 0 0 .5',c:'2.9 3.4 1.9 4 .8 3.5 0 2.2 .3 .8 1.4 0 2.8 .6',p:'0 4 .1 1 0 -2.6|.1 2.8 1 3.9 2.3 3.8 3 2.5 2.6 .8 1.5 .1 .1 .8',t:'1 5.8 1 1.6 1.5 .2 2.6 .3|-.2 4.1 2.6 4.2'}
for(const k in small)small[k]=parse(small[k])

class Carton extends Raider{
 constructor(at=place){super(at)}
 // Panels folded from one sheet. Corners that meet share a mitre, which closes
 // the outline round every edge of the box. CALM may turn the
 // outline aside where two boxes touch.
 fold(panels,sides=both,calm=(p,n)=>n){
  const meet=new Map(),key=p=>p.map(v=>Math.round(v*8)).join(' ')
  const all=panels.map(([grid,tone,up])=>{
   const rows=flip(hem(flip(hem(grid)))),h=rows.length,w=rows[0].length
   const flat=rows.map((r,j)=>r.map((_,i)=>{const n=unit(cross(diff(rows[j][min(w-1,i+1)],rows[j][max(0,i-1)]),diff(rows[min(h-1,j+1)][i],rows[max(0,j-1)][i])));return dot(n,up)<0?scale(n,-1):n}))
   const rim=(j,i)=>!j||!i||j===h-1||i===w-1
   rows.forEach((r,j)=>r.forEach((p,i)=>{
    if(!rim(j,i))return
    const k=key(p),list=meet.get(k)||[];if(!list.some(n=>dot(n,flat[j][i])>.97))list.push(flat[j][i]);meet.set(k,list)
   }))
   return {rows,flat,tone,rim}
  })
  // A hem has points that the panel next to it may lack. They take the normals
  // that both ends of their edge share.
  const same=(n,list)=>list.some(m=>dot(n,m)>.97),ends=(k,n)=>k===1?[0,n>4?2:n-1]:k===n-2?[n-1,n>4?n-3:0]:null
  for(const {rows,flat,tone,rim} of all){
   const h=rows.length,w=rows[0].length,list=(j,i)=>meet.get(key(rows[j][i]))
   const normals=rows.map((r,j)=>r.map((p,i)=>{
    if(!rim(j,i))return flat[j][i]
    const v=!i||i===w-1?ends(j,h)?.map(k=>list(k,i)):ends(i,w)?.map(k=>list(j,k)),own=list(j,i)
    return mitre(v?[...own,...v[0].filter(n=>same(n,v[1])&&!same(n,own))]:own)
   }))
   for(const s of sides)this.stitch(rows.map((r,j)=>r.map((p,i)=>this.add(p,calm(p,normals[j][i]),tone,s))))
  }
 }
 // Long lines bend with the panel they are drawn on.
 line(on,points,w,mat,{n=4,...o}={}){
  const steps=points.slice(1).map((p,i)=>Math.ceil(Math.hypot(p[0]-points[i][0],p[1]-points[i][1])/22)),most=max(1,...steps)
  super.line(on,n>1?points:[points[0],...points.slice(1).flatMap((p,i)=>seq(steps[i]||1,k=>blend(points[i],p,(k+1)/(steps[i]||1))))],w,mat,{n:n>1?max(n,most):1,...o})
 }
 // A closed box, folded from flat board. No outline hangs from the height STEP,
 // where it sits on another box.
 box([x0,x1],[y0,y1],[s0,s1],{top=pale,wall=low,front=face,rear=back,under=umber,step=null}={},sides=once){
  const cut=(a,b)=>{const n=Math.ceil((b-a)/30);return seq(n+1,i=>lerp(a,b,i/n))},xs=cut(x0,x1),ys=cut(y0,y1),ss=cut(s0,s1)
  this.fold([
   [ss.map(s=>xs.map(x=>[x,y1,s])),top,[0,1,0]],[ss.map(s=>xs.map(x=>[x,y0,s])),under,[0,-1,0]],
   [ys.map(y=>xs.map(x=>[x,y,s0])),front,[0,0,-1]],[ys.map(y=>xs.map(x=>[x,y,s1])),rear,[0,0,1]],
   [ys.map(y=>ss.map(s=>[x1,y,s])),wall,[1,0,0]],[ys.map(y=>ss.map(s=>[x0,y,s])),wall,[-1,0,0]]
  ],sides,(p,n)=>p[1]===step?[n[0],0,n[2]]:n)
 }
 // A stroke of a marker or crayon with round ends. TEXT holds lines of points.
 scrawl(on,text,w,mat=marker,{lift=1.1,n=3,sides=on.sides,to=(a,b)=>[a,b],taper}={}){
  for(const l of typeof text==='string'?parse(text):text){
   const pts=l.map(p=>to(...p))
   for(const part of pieces(cusps(pts),n)){
    const p=part.map(q=>on.at(...q,lift)),last=p.length-1,way=j=>unit(diff(p[min(last,j+1)][0],p[max(0,j-1)][0]))
    const row=(j,d,k)=>{const t=way(j),[c,q]=p[j],b=unit(cross(t,q)),o=along(c,t,d);return [[along(o,b,-k),q],[along(o,b,k),q]]}
    const wide=j=>w/2*(taper?taper(j/max(1,last)):1)*(1+min(.1,.2/w)*sin(j*2.3+p[0][0][2])),a=wide(0),z=wide(last)
    const rows=[row(0,-a*.92,a*.4),row(0,-a*.5,a*.86),...p.map((_,j)=>row(j,0,wide(j))),row(last,z*.5,z*.86),row(last,z*.92,z*.4)]
    for(const s of sides)this.stitch(rows.map(r=>r.map(([p,q])=>this.add(p,q,mat+.5,s))))
   }
  }
 }
 // Capitals from A to B along the line they stand on. UP is their full height.
 write(on,text,[a0,b0],[a1,b1],up,w,mat=marker,o={}){
  const wide=c=>max(...letters[c].flat().map(p=>p[0])),gap=1.5+w*2/up[1],all=[...text].reduce((t,c)=>t+wide(c)+gap,-gap);let x=0
  for(const c of text){const at=x;this.scrawl(on,letters[c],w,mat,{n:2,...o,to:(u,v)=>{const f=(at+u)/all;return [lerp(a0,a1,f)+up[0]*v/6,lerp(b0,b1,f)+up[1]*v/6]}});x+=wide(c)+gap}
 }
 // A strip of tape from B0 to B1, torn off at either end.
 strip(on,[a0,a1],[b0,b1],{torn=[0,1],lift=.5,split=.48,sides=on.sides,swap=false,shine=true,tones=[tape,tapeLow]}={}){
  const to=swap?(a,b)=>[b,a]:(a,b)=>[a,b],d=Math.sign(b1-b0),teeth=[0,-2.2,.4,-2.6,.2,-1.8,.6,-2.4,0,-2,.3,-2.3,0]
  const end=(b,t,k)=>seq(13,i=>[lerp(a0,a1,i/12),b+(t?teeth[i]*k:0)]),near=end(b0,torn[0],-d),far=end(b1,torn[1],d),mid=lerp(a0,a1,split),o={lift:lift+.5,sides}
  const put=(l,w,m,q)=>this.line(on,l.map(p=>to(...p)),w,m,{n:1,...o,...q})
  this.art(on,[...near,...far.slice().reverse()].map(p=>to(...p)),tones[0],lift,{cell:26,sides})
  this.art(on,[[mid+.6,b0+(torn[0]?d*2.6:0)],[lerp(mid,a1,.86),b0+(torn[0]?d*2.6:0)],[lerp(mid,a1,.86),b1-(torn[1]?d*3:0)],[mid+.6,b1-(torn[1]?d*3:0)]].map(p=>to(...p)),tones[1],lift+.2,{cell:26,sides})
  put([[a0,b0],[a0,b1]],.9,seam);put([[a1,b0],[a1,b1]],.9,seam);put([[mid,b0],[mid,b1]],.7,seam);put([[mid+1.2,b0],[mid+1.2,b1]],1.2,tapeHi);put([[a0+1.2,b0],[a0+1.2,b1]],.8,tapeHi)
  if(torn[0])put(near,.9,seam);if(torn[1])put(far,.9,seam)
  if(shine)for(const [a,b,c] of [[.24,.16,.5],[.78,.42,.7]])put([[lerp(a0,a1,a),lerp(b0,b1,b)],[lerp(a0,a1,a+.03),lerp(b0,b1,c)]],.9,tapeHi)
 }
 // A fold that has cracked open: a dark line with the flutes of the board
 // showing in it. OUT points away from the edge.
 crack(points,out,{r=1.4,sides=both,ticks=true}={}){
  this.wire(points,r,ink,{sides});if(!ticks)return
  const reach=[0];for(let i=1;i<points.length;i++)reach.push(reach[i-1]+Math.hypot(...diff(points[i],points[i-1])))
  const spot=d=>{let i=1;while(i<points.length-1&&reach[i]<d)i++;return along(blend(points[i-1],points[i],clamp((d-reach[i-1])/(reach[i]-reach[i-1]||1),0,1)),out,r)}
  for(let d=5,k=0;d<reach.at(-1)-6;k++){const l=[2.4,1.2,3.4,1.6,2,4.4,1.4][k%7];this.wire([spot(d),spot(d+l)],.5,k%3?pale:edge,{sides});d+=l+[4,2.4,7,3,11,2.6,5,16][k%8]}
 }
 // The cut edge of a board, W wide from P to Q, with loops of fluting inside.
 comb(on,p,q,w=4.4,{sides=on.sides}={}){
  const d=diff(q,p),l=Math.hypot(...d),[u,v]=scale(d,1/l),at=(t,k)=>[p[0]+u*t-v*k*w/2,p[1]+v*t+u*k*w/2],put=(l,w,m,lift=.9)=>this.line(on,l,w,m,{n:1,lift,sides})
  this.art(on,[at(0,-1),at(l,-1),at(l,1),at(0,1)],edge,.5,{cell:30,sides});put([at(0,1),at(l,1)],1.1,ink);put([at(0,-1),at(l,-1)],.7,umber)
  for(let t=1.6,k=0;t<l-3;k++){const h=[3.2,2.2,4,1.6,2.8][k%5];put(k%4===2?[at(t,-.5),at(t+h,-.5)]:[at(t,.6),at(t+h*.1,-.45),at(t+h*.8,-.55),at(t+h,.5)],k%3?.9:1.3,k%5===3?umber:ink);t+=h+[1.2,2,.9,3.2][k%4]}
 }
}
// Break a line at its cusps and draw each part as a smooth curve.
function pieces(points,n){
 const all=[[]]
 for(const p of points){all.at(-1).push(p.slice(0,2));if(p[2])all.push([p.slice(0,2)])}
 return all.filter(l=>l.length>1).map(l=>l.length>2?modules.mesh.spline(l,n):l)
}

// Where each panel lies.
const beside=(s,y)=>[out(s,y),y,s]
const over=(x,s)=>{const q=min(1,abs(x)/150),b=s+4*(1-q*q)*clamp((195-s)/170,0,1);return [x,top(b),s]}
// The roof bulges a little, as if the box were packed too full.
const crown=(x,s)=>290+6*max(0,1-((s-520)/223)**2)*max(0,1-(x/out(s,290))**2)
const above=(x,s)=>[x,crown(x,s),s]
const ahead=(x,y)=>[x,y,nose(y)-4*(1-min(1,abs(x)/156)**2)]
const behind=(x,y)=>[x,y,tail]
// The windscreen: Q runs across it and V up it, both to one. Its hole is cut
// by eye, and the glass sits behind the thickness of the board.
const level=y=>(y-190.5)/99.5,screen=(q,v,d=0)=>{const y=190.5+99.5*v,s=post(y);return [q*out(s,y),y-d*.716,s+d*.698]}
const gap=v=>lerp(.85,.815,clamp((v-.095)/.695,0,1))
const sash=y=>240+(y-191)*68/78

function body(m){
 // Stations along the flank, close together round the wheel arches.
 const bend=c=>seq(27,i=>c-arch*cos(PI*i/26)),stops=[25,32,42,55,70,86,...bend(axles[0]),195,258,282,308,335,362,398,424,450,476,502,526,540,...bend(axles[1]),704,724,tail].sort((a,b)=>a-b).filter((s,i,l)=>!i||s-l[i-1]>.4||s===195)
 const cut=s=>{let y=66;for(const c of axles)if(abs(s-c)<arch)y=max(y,hub+sqrt(arch**2-(s-c)**2));return y}
 const rise=[0,.12,.3,.5,.7,.88,1],high=s=>s<195.5?top(s):191,flanks=stops.map(s=>rise.map(f=>{const y=lerp(cut(s),high(s),f),t=s-(152.5-y)*.15*clamp((60-s)/35,0,1);return beside(t,y)}))
 // The pillars and the rails round the side window share their heights with the
 // frame of the windscreen.
 const ys=[190.5,200,213,226,240,254,269,279.5,290],mid=ys.slice(0,7),rest=stops.filter(s=>s>397),long=y=>[...seq(6,i=>lerp(post(y),398,i/6)),...rest],across=[0,.17,.34,.51,.68,.84,1]
 const bonnet=stops.filter(s=>s<=195),brow=q=>4*(1-q*q)
 const front=rise.map(f=>{const y=lerp(66,152.5,f);return across.map(q=>[q*out(nose(y),y),y,nose(y)-brow(q)])})
 const pillar=ys.slice(1,7).map(y=>across.map(f=>screen(lerp(gap(level(y)),1,f),level(y))))
 // Above and below the glass, a rail keeps the stations of the pillars.
 const beam=(from,to)=>ys.slice(from,to+1).map(y=>{const g=gap(level(y));return [...[0,.25,.5,.75].map(f=>f*g),...across.map(f=>lerp(g,1,f))].map(q=>screen(q,level(y)))})
 const rear=[...rise.map(f=>lerp(66,191,f)),204,217,230,243,256,269,279.5,290]
 m.fold([
  [flanks,side,[1,0,0]],
  [mid.map(y=>seq(5,i=>beside(lerp(post(y),sash(y),i/4),y))),side,[1,0,0]],
  [[191,204,217,230,243,256,269].map(y=>rest.map(s=>beside(s,y))),side,[1,0,0]],
  [[269,279.5,290].map(y=>long(y).map(s=>beside(s,y))),side,[1,0,0]],
  [front,face,[0,0,-1]],
  [bonnet.map(s=>across.map(q=>[q*out(s,top(s)),top(s),s-brow(q)*(195-s)/170])),lid,[0,1,0]],
  [beam(0,1),lid,[0,1,-1]],[beam(6,8),lid,[0,1,-1]],[pillar,lid,[0,1,-1]],
  [long(290).map(s=>across.map(q=>above(q*out(s,290),s))),roof,[0,1,0]],
  [rear.map(y=>across.map(q=>[q*out(tail,y),y,tail])),back,[0,0,1]]
 ])
 // Black wells behind the wheel arches.
 for(const c of axles){
  const e=seq(33,i=>{const a=PI*i/32;return beside(c-arch*cos(a),max(60,hub+arch*sin(a)))})
  for(const k of both)m.stitch(e.map(([x,y,s])=>[[x-6,y,s],[x-62,y,s]].map(p=>m.add(p,[0,0,0],ink,k))))
 }
}

// Holes in the board: a rim of cut edge, then dark glass behind it.
function windows(m){
 const rimmed=(ring,inner,tone,sides)=>m.loft([ring,inner],(j,i)=>tone(i)+.5,{sides,loop:true})
 // The side windows. Their corners are a little round.
 const ring=[[241.5,191],[320,190.6],[396,191.4],[398.4,193],[398.8,230],[398,267.5],[396,269.6],[350,270],[309.5,269.6],[306,267.4],[274,230.5],[240.4,193.4]],deep=9,pane=(s,y)=>{const [x]=beside(s,y);return [x-deep,y,s]}
 rimmed(ring.map(p=>beside(...p)),ring.map(p=>pane(...p)),i=>i<2?pale:i<5?shade:i<8?umber:brown,both)
 const on=m.panel(pane,[330,230],[1,0,0]),wall=m.panel(beside,[330,230],[1,0,0])
 m.art(on,ring,glass,0,{cell:40});m.line(on,[...ring,ring[0]],2,ink,{n:1,lift:.4});m.line(wall,[...ring,ring[0]],2.4,ink,{n:1,lift:.5})
 m.line(wall,[[402,188],[402,230],[401,273],[304,273.4]],1.4,edge,{n:1,lift:.5});m.line(wall,[[262,187.4],[330,187.2],[402,188]],1.8,edge,{n:1,lift:.5})
 // The light on the glass leans its own way on each side.
 const near=m.panel(pane,[330,230],[1,0,0],left),far=m.panel(pane,[330,230],[1,0,0],right)
 m.art(near,[[293,240],[313,262],[336,262],[303,221],[291,214]],streak,.5,{cell:40});m.art(near,[[299,240],[316,261],[331,261],[306,226]],sheen,.8,{cell:40});m.line(near,[[262,198],[282,216]],1.6,streak,{lift:.6});m.line(near,[[268,196],[296,221]],1,streak,{lift:.6})
 m.line(far,[[329,254],[318,241],[303,227],[289,219]],1.8,sheen,{lift:.6,taper:t=>min(1,3*t)*(1-.6*t)});m.line(far,[[274,206],[268,202]],1.2,streak,{lift:.6})
 // The windscreen.
 const hole=[...seq(9,i=>[lerp(-1,1,i/8)*gap(.095),.095]),...seq(7,i=>{const v=lerp(.095,.79,(i+1)/7);return [gap(v),v]}),...seq(8,i=>[lerp(1,-1,(i+1)/8)*gap(.79),.79]),...seq(6,i=>{const v=lerp(.79,.095,(i+1)/7);return [-gap(v),v]})]
 rimmed(hole.map(([q,v])=>screen(q,v)),hole.map(([q,v])=>screen(q,v,7)),i=>i<8?pale:i<15?brown:i<23?umber:brown,once)
 const shut=m.panel((q,v)=>screen(q/100,v/100,7),[0,40],[0,1,-1],once,1),lip=m.panel((q,v)=>screen(q/100,v/100),[0,40],[0,1,-1],once,1),wide=l=>l.map(([q,v])=>[q*100,v*100])
 m.art(shut,wide(hole),glass,0,{cell:20,step:25});m.line(shut,wide([...hole,hole[0]]),2.2,ink,{n:1,lift:.4});m.line(lip,wide([...hole,hole[0]]),2.4,ink,{n:1,lift:.5})
 m.line(lip,wide([[-.87,.075],[0,.07],[.87,.075]]),1.8,edge,{n:1,lift:.5})
 // Seen from the front, the light falls from the left of the drawing.
 m.art(shut,[[80,16],[78,73],[23,73]],sheen,.6,{cell:20,step:25});m.art(shut,[[15,73],[9,73],[56,26],[60,26]],streak,.6,{cell:20,step:25})
}

// Torn strips of board, bent out over the wheels. Each was pressed round by
// hand, so its lip runs straight from one crease to the next.
const bends=[[[14.5,70],[27,68.6],[41,71.6],[54,69.4],[70,71],[88,68.4],[103,71.8],[119,69],[133,71.6],[148,69.4],[165.5,70]],[[14.5,70],[30,71.4],[45,68.8],[61,71.4],[76,69],[94,71.8],[108,68.6],[124,71],[139,69],[152,71.4],[165.5,70]]]
function arches(m){
 for(const [q,c] of axles.entries()){
  const at=(a,r,d)=>{const t=a*PI/180,s=c-r*cos(t),y=hub+r*sin(t);return [out(s,y)+d,y,s]},folds=bends[q].map(([a,r])=>[a,70+(r-70)*.6]),all=[]
  folds.slice(1).forEach(([b,v],k)=>{
   const [a,u]=folds[k],n=k===folds.length-2?4:3,flat=(a,r)=>[r*cos(a*PI/180),r*sin(a*PI/180)]
   for(let i=0;i<(k===folds.length-2?n+1:n);i++){const f=i/n,[x,y]=blend(flat(a,u),flat(b,v),f);all.push([lerp(a,b,f),lerp(Math.hypot(x,y),lerp(u,v,f),.6),k])}
  })
  const up=[pale,lid,pale,side,pale,lid,pale,side,pale,side],crest=[lid,roof,side,lid,roof,pale,roof,lid,roof,pale],inner=k=>{const a=folds[k][0];return a>40&&a<118?umber:k%2?fold:brown}
  m.loft(all.map(([a,r])=>[at(a,81.8,-.6),at(a,80.4,.9),at(a,76.4,7),at(a,r+.8,10.8),at(a,r-.6,9.8),at(a,r+.4,-40)]),(j,i)=>{const k=all[j][2];return i<1?side:i<2?up[k]:i<3?crest[k]:i<4?edge:inner(k)+.5},{out:[1,.1,0]})
  const depth=rail(...all.map(([a,r])=>[a,r])),lip=m.panel((a,k)=>k<.5?at(a,lerp(80.6,76.4,2*k),lerp(.7,7,2*k)):at(a,lerp(76.4,depth(a)+.8,2*k-1),lerp(7,10.8,2*k-1)),[90,.3],[1,.1,0],both,.02)
  m.wire(all.map(([a,r])=>at(a,r,10.6)),1.25,ink)
  // The line where the strip is stuck on breaks off here and there.
  for(const [a,b] of q?[[14.5,58],[62,120],[124,165.5]]:[[14.5,74],[79,133],[138,165.5]])m.wire(seq(17,i=>at(lerp(a,b,i/16),82.2,.4)),.85,ink)
  folds.slice(1,-1).forEach(([a,r],i)=>{
   const d=[5,-6,4,-3,6,-5,3][i%7],k=[.35,.1,.5,.25,.05,.4][i%6]
   m.line(lip,[[a,.97],[a+d*.2,.75],[a+d*.45,.51],[a+d*.8,lerp(.5,k,.6)],[a+d,k*.8]],1.5,i%3?umber:ink,{n:1,lift:.7,taper:t=>1-.8*t});m.line(lip,[[a+1.8,.95],[a+1.8+d*.3,.52]],1.1,edge,{n:1,lift:.6,taper:t=>1-.6*t})
   m.wire([at(a,r-.4,9.6),at(a,r,-39)],.7,ink)
  })
 }
}

const facing=(x,k,o)=>[(s,y)=>[x,y,s],[400,50],[1,0,0],k]
function sills(m){
 m.box([140,166.6],[29.5,76],[248,552],{front:shade,rear:shade},both)
 const on=m.panel(beside,[400,100],[1,0,0]),wall=m.panel(...facing(166.6,both)),deck=m.panel((x,s)=>[x,76,s],[160,400],[0,1,0]),nose=m.panel((x,y)=>[x,y,248],[150,50],[0,0,-1])
 // The shadow where the body meets the sill, and the cut end at the front.
 m.line(on,[[248,77],[400,77.2],[552,77]],1.8,ink,{n:1,lift:.7});m.wire(seq(13,i=>[166.6,76,lerp(248,552,i/12)]),.75,ink);m.comb(wall,[250.6,75],[250.6,30.4],4.6)
 for(const [a,b] of [[262,271],[276,279],[290,318],[324,330],[347,372],[431,440],[446,470],[476,479],[498,533]])m.line(deck,[[162.6,a],[162.2,(a+b)/2],[162.6,b]],1.5,ink,{n:1,lift:.5})
 for(const y of [66,55,43])m.line(nose,[[158,y],[166,y-1.4]],1.2,ink,{n:1,lift:.5})
}
function mirrors(m){
 // A box with its corners knocked round. RING goes from the top inner corner by
 // way of the outer ones, and D is how far it is drawn in.
 const ring=d=>[[158,217],[188.6,217],[188.6,190],[158,190]].flatMap(([x,y],q)=>[0,1,2].map(k=>{const a=PI*(1-q/2-k/4);return [x+(8-d)*cos(a),y+(8.4-d)*sin(a)]})),up=(d,s)=>ring(d).map(p=>[...p,s])
 m.prism([up(2.6,234),up(0,237.4),up(0,253.6),up(1.4,256.8)],(j,i)=>i<4?roof:i<7?side:i<10?fold:face,{ends:[face,face]})
 // The front is folded like an envelope, and so is the back.
 for(const [s,z,d,tones] of [[234,-1,2.8,[pale,side,fold,face]],[256.8,1,1.6,[pale,side,shade,face]]]){
  const on=m.panel((x,y)=>[x,y,s],[170,200],[0,0,z]),c=ring(d),o=z<0?[173,201]:[176,204.6]
  for(const i of [0,1,2,3]){const p=c[3*i+1];m.art(on,[p,c[3*i+2],c[(3*i+3)%12],c[(3*i+4)%12],o],tones[i],.3,{cell:40});m.line(on,[p,blend(p,o,.5),blend(p,o,i%2?.94:.8)],i%2?1:1.4,i%2?pencil:brown,{lift:.7,taper:t=>1-.7*t})}
  m.line(on,[...ring(d+.9),ring(d+.9)[0]],1.3,edge,{n:1,lift:.6})
 }
 const out=m.panel(...facing(196.6,both)),top=m.panel((x,s)=>[x,225.4,s],[170,245],[0,1,0]);m.comb(out,[252.6,216.4],[252.6,190.6],4.2);for(const s of [241.4,246.4])m.line(out,[[s,216],[s-.6,203],[s,191]],1,fold,{lift:.4})
 m.line(top,[[159,240],[176,242],[188,240.4]],1.4,ink,{lift:.5,taper:t=>1-.5*t});m.wire([...up(-.1,237.2),up(-.1,237.2)[0]],.75,ink);m.wire([...up(-.1,253.8),up(-.1,253.8)[0]].slice(0,7),.6,umber)
 // The arm: a flat strip from the door to the face of the mirror.
 const arm=[[138,[190,218],[188,235],[170,246.6],[168.6,219.6]],[150,[191.6,218.6],[190,236],[173,246],[171.6,220]],[163,[201,223.6],[200.4,238],[184.6,243],[183.6,224.6]],[170.6,[203.4,225.4],[203.4,238],[187,240],[186,226.6]]].map(([x,...p])=>p.map(([y,s])=>[x,y,s]))
 m.prism(arm,(j,i)=>[roof,side,fold,j?lid:pale][i],{ends:[fold,pale]});for(const i of [0,1,2,3])m.wire(arm.map(r=>r[i]),.85,ink);m.wire([...arm[3],arm[3][0]],.8,ink)
}

function floor(m){
 const box=(x,lo,hi,a,b)=>m.brick([-x,x],[lo,hi],[a,b],{top:ink,wall:ink},{b:.5,sides:once})
 box(98,31,120,96,250);box(138,31,120,248,552);box(98,31,120,540,700)
 axles.forEach(c=>{for(const k of both){const n=[0,0,0],v=seq(28,i=>m.add([99,max(32,hub+(arch+1)*sin(tau*i/28)),c+(arch+1)*cos(tau*i/28)],n,ink,k));for(let i=2;i<28;i++)m.indices.push(v[0],v[i-1],v[i])}})
}

// The face. Its drawing looks down a little, which stretches it upwards.
const down=y=>y>79.7?79+(y-79.7)*.879:79-(79.7-y)*.89,F=text=>parse(text).map(l=>l.map(([x,y])=>[-x-2,down(y)]))
const smooth=(text,n=3)=>{const [l]=parse(text);return modules.mesh.spline([...l,l[0]],n).slice(0,-1).map(([x,y])=>[-x-2,down(y)])}
function front(m,body){
 // Bumper: a wide box over a narrow one, with an air intake cut out of it.
 body.box([-170,170],[50,79],[0,102],{step:50})
 const cheek=y=>y>38?lerp(101,94,(y-38)/12):lerp(105,101,(y-30)/8),rows=[30,34,38,44,50]
 body.fold([
  [rows.map(y=>seq(4,i=>[lerp(cheek(y),166,i/3),y,5])),face,[0,0,-1]],[rows.map(y=>seq(5,i=>[166,y,lerp(5,100,i/4)])),low,[1,0,0]],[rows.map(y=>seq(5,i=>[cheek(y),y,lerp(5,100,i/4)])),fold,[-1,0,0]],
  [seq(4,i=>seq(5,k=>[lerp(105,166,i/3),30,lerp(5,100,k/4)])),umber,[0,-1,0]],[rows.map(y=>seq(4,i=>[lerp(cheek(y),166,i/3),y,100])),shade,[0,0,1]]
 ],both,(p,n)=>p[0]<105.1?[0,n[1],n[2]]:n)
 // The intake: a black gap over a strip of board.
 const inside=m.panel((x,y)=>[x,y,9.4],[0,40],[0,0,-1],once),strip=m.panel((x,y)=>[x,y,5.6],[0,36],[0,0,-1],once)
 m.box([-104,104],[30.4,37.4],[5.6,9],{top:fold});m.art(inside,[[-112,51],[112,51],[112,36],[-112,36]],pitch,0,{cell:50});m.line(strip,[[-104,36.2],[104,36.2]],1.4,edge,{n:1,lift:.5});m.art(strip,[[-37,37],[45,37],[43,31.4],[-35,31.4]],shade,.5,{cell:50});for(const x of [-93,-86,88,95])m.line(inside,[[x,49.6],[x,40]],1.4,slat,{n:1,lift:.8})
 const on=m.panel((x,y)=>[x,y,0],[0,60],[0,0,-1],once),jowl=m.panel((x,y)=>[x,y,5],[130,40],[0,0,-1],once)
 m.line(on,[[-168,77.2],[0,77.4],[168,77.2]],2,edge,{n:1,lift:.5});m.wire(seq(9,i=>[lerp(-170,170,i/8),79,0]),.9,ink,{sides:once});body.wire(seq(5,i=>[170,79,lerp(0,102,i/4)]),.9,ink);body.wire([[170,79,0],[170,64,0],[170,50,0]],.8,ink);body.wire([[166,50,5],[166,30,5]],.8,ink);m.line(on,[[-168,53.4],[-60,53],[168,53.4]],1.1,edge,{n:1,lift:.5});m.line(on,[[-169.4,50.7],[0,50.6],[169.4,50.7]],1.3,ink,{n:1,lift:.6})
 const wing=m.panel(...facing(170,both)),chin=m.panel(...facing(166,both));body.comb(wing,[2.8,78],[2.8,51.4],4.6);body.comb(chin,[7.8,49],[7.8,31],4.4);body.line(chin,[[5,48.6],[50,48.6],[100,48.6]],2.4,ink,{n:1,lift:.8});for(const k of both){m.line(on,[[k*167.6,77],[k*167.6,52]],1.4,edge,{n:1,lift:.5});m.line(jowl,[[k*163.8,49],[k*163.8,31.4]],1.3,edge,{n:1,lift:.5});m.line(jowl,[[k*94,48.8],[k*166,48.8]],2.2,ink,{n:1,lift:.8})}
 // Flutes along the top edge of each wing.
 for(const [a,b] of [[8,14],[17,26],[30,33],[38,56],[60,63],[68,75],[80,97]])body.line(wing,[[a,77.6],[(a+b)/2,77],[b,77.7]],1.5,ink,{n:1,lift:.6})
 m.wire([[94.6,49.6,4.9],[101,38,4.9],[104.8,30.4,4.9]],1,ink);m.wire([[97,49.4,4.8],[103.4,38,4.8],[107.2,30.6,4.8]],.8,edge)
 // Dents and folds in the board.
 m.scrawl(on,F('-117 60 -124 49|-150 70 -158 58|60 73 110 74|-90 72.6 -60 73.4'),.9,pencil,{lift:.4});m.scrawl(jowl,F('132 41 152 31|-150 46 -154 32|-142 44 -148 34'),1,pencil,{lift:.4});m.art(on,[[-166,75.6],[-140,75.4],[-128,66],[-150,56],[-166,55]],lid,.35,{cell:40});m.art(on,[[120,75.6],[165,75.6],[166,60],[150,68]],lid,.35,{cell:40})
 // The face above it: eyes, mouth and a strip of tape.
 const f=m.panel(ahead,[60,110],[0,.1,-1],once),put=(ring,mat,lift)=>m.art(f,ring,mat,lift,{cell:16,step:30})
 const eyes=[['-139 149.8 -122 149.4 -100 147.4 -89 142.6 -84 133 -82 119 -84 109.4 -94 107 -115 107 -133 109 -142.6 113 -144.6 123 -144 136 -143 146','-136 144 -120 144.6 -102 142.2 -93 138.4 -88.4 130 -86.6 118 -88.4 111.4 -100 110.4 -120 110.8 -134 113.4 -138.4 119 -138.6 132',[-116,-100,117.4,136.4],'-109.6 135 -105.6 134.4 -104.6 129 -108 126.4 -112 129.4','-137 143 -126 144 -127.6 126 -129 113 -136 114.6 -138.2 121'],
  ['84 108.4 79.6 111.4 79.6 124 84 139.6 92 146 110 149.2 130 149.8 139.4 146.6 142.4 135 141.2 121 137 112.4 124 107.8 102 107','85.4 111.4 84 121 87.6 135 95 142 110 144.2 129 144.2 135.8 141 137.6 130 136 118 130.8 111.8 118 110',[97,111.8,117.4,136],'103.4 134.6 107.6 134 107.4 129 104 126.6 101.6 129.6','129 143.6 135.4 140.6 137.2 130 135.8 119 131 112.4 126 111.4 128.6 126']]
 for(const [socket,light,pupil,glint,warm] of eyes){
  put(smooth(socket),ink,.5);const inner=smooth(light),c=inner.reduce((a,p)=>[a[0]+p[0]/inner.length,a[1]+p[1]/inner.length],[0,0]),grow=(kx,ky)=>inner.map(([x,y])=>[c[0]+(x-c[0])*kx,c[1]+(y-c[1])*ky])
  put(grow(1.09,1.12),brown,.8);put(grow(1.045,1.06),ink,1.05);put(inner,lamp,1.3);put(smooth(warm),glow,1.5);const [l,w,b,t]=pupil;put([[l+2,b],[w-3,b+.4],[w-.4,b+2.6],[w,t-3],[w-2.6,t],[l+3,t-.4],[l+.2,t-3],[l-.4,b+3]].map(([x,y])=>[-x-2,down(y)]),ink,1.8);put(smooth(glint,2),lamp,2.1)
 }
 m.scrawl(f,F('126 135.4 127.4 125 126 111.6'),2.2,ink,{lift:2});m.scrawl(f,F('122.6 117 130 119 137.4 119.6'),1.6,ink,{lift:2});m.scrawl(f,F('-128 141 -129 130 -128 118|88 114 96 117.6'),.9,seam,{lift:1.8})
 const grin=smooth('-65.8 106.8 -63.6 108.4 -58 108.4 -20 108.2 20 108.2 50 108.5 56 108.5 57.8 106.8 53.4 96.4 48.8 92.2 43 91.5 10 91.4 -30 91.4 -51 91.6 -56.6 92.4 -61.6 97',2);put(grin,ink,.5)
 for(const [i,x] of [-61,-52,-42,-31.6,-21.6,-11.4,-1.4,8.4,18,28,38,46.6].entries()){const w=[7.4,8.4,8.8,8.4,8.6,8.4,8.2,8,8.4,8.4,7,6.4][i],a=i?0:1,b=i>10?1:0,cell=(lo,hi)=>[[x+a*(105-lo)*.55,lo],[x+w-b*(105-lo)*.42,lo],[x+w-b*(105-hi)*.42,hi],[x+a*(105-hi)*.55,hi]].map(([x,y])=>[-x-2,down(y)]);put(cell(93.4,106),streak,.9);put(cell(93.8,100.4),slat,1.15)}
 m.strip(f,[18.4,-20.4],[152,129],{torn:[0,1]})
 m.scrawl(f,F('-128 104 -130 85|-110 92 -103 97|-106 91 -107 83|130 100 133 90|143 100 144 90 134 84 150 84 143 96|128 122 129 118'),1,shade,{lift:.4});m.scrawl(f,F('-153 160 -142 152|153 159 143 152'),1.2,brown,{lift:.5,taper:t=>1-.6*t});m.art(f,F('-152 84 -140 91 -139 84')[0],shade,.35)
 m.line(f,[[-154.6,82],[-154,150.4],...seq(11,i=>[lerp(-140,140,i/10),150.5]),[154,150.4],[154.6,82]],1.6,edge,{n:1,lift:.5})
 // The number plate is paper, taped on over the bumper and the intake.
 const card=F('-48.6 78 37 78 37.2 39.6 -48.4 39.8')[0],plate=m.panel((x,y)=>[x,y,-1.6],[0,60],[0,0,-1],once)
 m.prism([card.map(([x,y])=>[x,y,-1.6]),card.map(([x,y])=>[x,y,.8])],paperLow+.5,{sides:once,ends:[paper+.5,paperLow+.5]});m.line(plate,[...card,card[0]],1.7,ink,{n:1,lift:.5})
 for(const q of ['-48 77.4 -39 77.4 -38 70.4 -48 70.8','26.4 77.4 36.6 77.4 36.6 70.2 26 70.6','-48 47 -37 42 -39 40.4 -48 40.4'])m.art(plate,F(q)[0],tape,.4)
 m.write(plate,'FAST',[37.4,down(51.6)],[-1.6,down(53)],[0,12.4],2.3,marker);m.write(plate,'-01',[-5,down(52.8)],[-28.6,down(53.2)],[0,12],2.3,marker);m.scrawl(plate,F('-22 47.6 8 47.8|-5 43.6 10 43.6'),1);m.scrawl(plate,F('19.6 47 25 46 31 48.6|22 42.8 25 48.6 28.4 42.6|20 44.4 30.4 45.4'),1.3)
}

// Writing on the bonnet, as read from the front. The largest drawing shows it
// askew and the others upright, so this sets it level and in between.
const B=(x,s)=>{const t=s-.178*(x+5),u=x+.22*(t-92);return [-.9*(u+18)+4,87+(t-83)*.96]}
function bonnet(m){
 const on=m.panel(over,[60,100],[0,1,0],once),pen=(t,w=3,mat=marker,o)=>m.scrawl(on,t,w,mat,{to:B,lift:1.7,...o})
 m.strip(on,[18.4,-20.4],[62,22],{torn:[0,0]})
 // Each letter leans, so that the word stands up when seen from the corner.
 const [from,foot,wide,high,slant,climb]=[80,86,3.5,6.2,.34,.06];let x=0
 for(const c of 'hiyroscript'){const at=x;m.scrawl(on,small[c],3,marker,{n:3,lift:1.7,to:(u,v)=>{const d=(at+u)*wide;return [from-d+slant*v*high,foot+v*high+d*climb]}});x+=max(...small[c].flat().map(p=>p[0]))+1.5}
 pen('-17.4 61.6 8 67 34 71.6|34 71.6 28.4 58.6|28.4 58.6 31 56.4 45 59 58 60',3.2);pen('-51 57 -49 53.4 -41 61.6',1,pencil)
 const mark=(t,w,mat,c)=>m.scrawl(on,t,w,mat,{to:(x,s)=>[.35*(s-c)-x,s],lift:.9})
 mark('95.4 64.6 91 71 85.4 70.4 84 63.4 88 54 95.6 44.4 103 52 109 60 108.4 68 103 71.4 98 68.6 95 62.4|87 68.4 85.6 62 90 53',2.5,marker,58)
 mark('86 110 81.6 137.4 92.4 122 98.6 142.6 104.4 122.4 115 134.6 111 110.4|85.4 111 98 110 113 111.4|84.6 105.4 98 104 112 105.6 115.6 103.6',2.2,crayon,122)
 // Folds, and the light along the edges.
 const line=(l,w,mat,o)=>m.line(on,l,w,mat,{n:2,lift:.6,...o})
 line([[1,132],[0,150],[1,176]],.9,shade);line([[120,150],[92,170]],1.2,shade);line([[-60,150],[-94,166],[-120,172]],1,shade);line([[-152,28],[0,24],[152,28]],1.9,edge,{n:3});line([[-150,29],[-144,110],[-142,188]],1.7,edge);line([[150,29],[144,110],[142,188]],1.7,edge);line([[-140,192],[0,192],[140,192]],1.5,edge)
 m.art(on,[[148,34],[118,60],[96,96],[122,80],[147,54]],roof,.35,{cell:40});m.art(on,[[-146,60],[-120,100],[-126,140],[-144,120]],roof,.35,{cell:40})
}
// The edges of the box, inked and lit.
function creases(m){
 const rim=(l,r=1,mat=ink)=>m.wire(l,r,mat),hood=seq(13,i=>{const s=lerp(26,194,i/12);return [out(s,top(s))+.2,top(s)+.3,s]}),posts=seq(9,i=>{const y=lerp(191,289,i/8);return [out(post(y),y)+.2,y,post(y)-.3]}),eaves=seq(17,i=>{const s=lerp(298,742,i/16);return [out(s,290)+.2,290.2,s]})
 m.crack(hood,[.75,.66,0],{r:1.6});m.crack(posts,[.75,.45,-.48],{r:1.35});m.crack(seq(7,i=>{const y=lerp(80,152,i/6);return [out(nose(y),y)+.2,y,nose(y)]}),[.7,0,-.71],{r:1.5})
 rim(eaves,.9);rim(seq(9,i=>{const q=i/8;return [q*out(25,152.5),152.8,25-4*(1-q*q)]}),.95);rim(seq(6,i=>[i/5*out(195,190.5),190.7,195]),.85,brown);rim(seq(6,i=>[i/5*out(297,290),290.3,297]),.9);rim(seq(6,i=>[i/5*out(tail,290),290.3,tail]),.9);rim(seq(9,i=>{const y=lerp(79,290,i/8);return [out(tail,y)+.2,y,tail]}),.9)
 const on=m.panel(beside,[400,200],[1,0,0]),line=(l,w,mat,o)=>m.line(on,l,w,mat,{n:2,lift:.45,...o})
 line([[300,286.6],[520,286.8],[739,286.6]],2,edge);line([[739.6,286],[740,180],[740,82]],2,edge);line([[199,189],[248,237],[297,284.6]],1.6,edge);line([[28,149.4],[110,167.6],[193,186.4]],1.6,edge);line([[27.4,148],[17.8,82]],1.6,edge)
 // Bent corners.
 line([[740,288],[731,281.6],[719,273]],1.8,ink,{taper:t=>1-.7*t});line([[719,273],[707,264.6]],.8,shade);line([[299,287],[304,280],[312,272.4]],1.3,brown,{taper:t=>1-.7*t});line([[301,287],[315,282]],.9,shade);line([[26,150],[34,144.6],[46,137.4]],1.4,brown,{taper:t=>1-.7*t});line([[18.6,81],[30,92],[43,105]],1.3,brown,{taper:t=>1-.7*t});line([[738,82],[726,94],[716,102]],1.2,brown,{taper:t=>1-.7*t})
 m.art(on,[[739,284],[733,268],[724,254],[730,270]],edge,.3);m.art(on,[[300,284],[311,268],[322,281]],pale,.35);m.art(on,[[27,146],[44,137],[40,110],[22,98]],pale,.35);m.art(on,[[738,84],[714,104],[722,84]],shade,.35);m.art(on,[[19,82],[42,104],[36,82]],shade,.35)
 // Folds in the board, and stray fibres.
 line([[422.4,286],[421,200],[422,81]],2.6,shade);line([[194,186],[193.4,160],[194.4,137]],.9,shade);line([[718,272],[718.6,200],[718,100]],.8,shade)
 m.scrawl(on,'204 168 224 169.4|440 206 441 194|612 244 620 246|470 110 484 111|356 88 372 87|520 262 531 263|560 118 566 126|650 226 662 227|60 138 74 140|206 178 216 184|90 150 104 153|676 150 686 149',.7,shade,{lift:.4,n:1})
}
// Tape over the roof, both ways.
function roofing(m){
 const on=m.panel(above,[0,500],[0,1,0],once),lip=m.panel((x,v)=>screen(x/out(post(190.5+v),190.5+v),v/99.5),[0,90],[0,1,-1],once),line=(l,w,mat,o)=>m.line(on,l,w,mat,{n:2,lift:.5,...o})
 m.strip(on,[491,535],[-140,140],{torn:[0,0],swap:true,lift:.5,shine:false,tones:[tapeTop,roof]});m.strip(on,[-19,20],[298,742],{torn:[0,0],lift:1.6,shine:false,tones:[tapeHi,tapeTop]});for(const [x,a,b] of [[-10,330,372],[11,392,430],[-8,560,612],[12,640,700]])m.line(on,[[x,a],[x+.6,b]],.9,lamp,{n:1,lift:2.8});m.strip(lip,[-19,20],[99,79],{torn:[0,0],shine:false,tones:[tapeHi,tapeTop]})
 const by=m.panel(beside,[500,270],[1,0,0]);m.strip(by,[491,535],[289.8,256.6],{lift:.9})
 line([[-128,301],[0,301],[128,301]],1.8,edge);line([[-146,739],[0,739],[146,739]],1.8,edge);for(const k of both)line([[k*127,301],[k*136,520],[k*146,739]],1.8,edge)
 for(const [x,s,u,v] of [[126,302,96,340],[-126,302,-94,336],[146,737,112,694],[-146,737,-110,698]])line([[x,s],[lerp(x,u,.5),lerp(s,v,.45)],[u,v]],1.8,shade,{taper:t=>1-.8*t})
 m.scrawl(on,'60 420 92 424|-70 360 -40 356|-110 610 -84 616|70 640 96 634|-50 690 -30 694|100 560 118 566|40 330 64 332|-96 450 -78 446',.8,shade,{lift:.4,n:1});m.art(on,[[124,310],[96,342],[104,420],[126,400]],pale,.35,{cell:40});m.art(on,[[-60,600],[-120,640],[-130,720],[-70,680]],pale,.35,{cell:40})
}
// Two arrows in a box, over the words.
function upright(m,on,[a0,a1],[b0,b1],w){
 const at=(u,v)=>[lerp(a0,a1,u),lerp(b0,b1,v)]
 m.scrawl(on,'0 1 1 1 1.01 0 0 .005 0 1',w,marker,{n:1,to:at})
 for(const u of [.32,.69])m.art(on,[[0,.9],[.14,.71],[.055,.71],[.055,.37],[-.055,.37],[-.055,.71],[-.14,.71]].map(([x,y])=>at(u+x,y)),marker,.9)
 m.scrawl(on,'.18 .31 .81 .305',w*1.3,marker,{to:at});const h=(b1-b0)*.108,y=lerp(b0,b1,.1),say=(t,u,v)=>m.write(on,t,[lerp(a0,a1,u),y],[lerp(a0,a1,v),y],[0,h],w*.6)
 say('THIS',.08,.36);say('SIDE',.43,.69);say('UP',.76,.91)
}
const heart=(m,on,text)=>m.art(on,modules.mesh.spline(parse(text)[0],3).slice(0,-1),marker,.8,{cell:20})
// A paper label with its corners taped down.
function label(m,on,sheet,corners,strap){
 const card=parse(sheet)[0];m.art(on,card.map(([s,y])=>[s+(card[1][0]>card[0][0]?-1.6:1.6),y-1.6]),fold,.35,{cell:40});m.slab(on,card,paper,{h:1.1,rim:0,wall:ink,cell:40});m.line(on,[...card,card[0]],1.4,ink,{n:1,lift:1.5})
 for(const c of parse(corners)){m.art(on,c,tape,1.7);m.line(on,[...c,c[0]],.8,seam,{n:1,lift:2})}
 const [s]=parse(strap);m.art(on,s,tapeHi,1.7);m.line(on,[...s,s[0]],.8,seam,{n:1,lift:2})
}

// The left side, with its nose to the left of its drawing.
function leftSide(m){
 const on=m.panel(beside,[400,200],[1,0,0],left),sill=m.panel((s,y)=>[167,y,s],[400,50],[1,0,0],left),chin=m.panel((s,y)=>[170,y,s],[50,60],[1,0,0],left),pen=(t,w,mat,o)=>m.scrawl(on,t,w,mat,o),top={lift:2.2}
 // Shadow of the mirror, the door and its handle.
 m.art(on,[[229,171],[246,173],[256,178],[256,150],[253.4,143],[231,165]],fold,.4);pen('258 176 265 176|272 176.4 283.4 176.4|286.4 176.6 299 176.6|304 176.4 316 176.8|320 177 335.6 177.2|339 177.2 349 177.6|355.4 177.4 367 178|374 178.6 393 179|263.6 135.4 279.4 135.8|283 136 293 135.8|296 135.6 309 136|317 136 325 135.8',1.1,umber,{n:1})
 pen('397 179 403 179.2 405.4 177 405 140 404.2 102|253.6 172 253.2 145',1.7);pen('253.2 137.4 253.7 131',1.6);pen('256.4 124 257.8 123|260.6 118 262.4 116.8|267 110.6 269 109.4',3.8,ink);pen('248 119 248.6 116.4|264 97.6 267.4 98.4',1.2,umber);pen('254 118 253 100 254.6 84',.8,pencil)
 pen('324 131.6 331.4 129.6 329.4 122 334.6 119 326 115.4|292 88.4 306 98 320 105.4 340 111 358 113.4|306 88 318 95 334 102 346 106.6|349.4 98.4 326 96 324.6 93.6 339 93.6|344 92.6 331 88.4 328 83.6 335 83 348 86|335 99 355 104.4',.8,pencil)
 const pull=[[359.4,161],[388,161.4],[389.4,163],[389,168.4],[387.4,169.6],[360,169],[358.4,167.4],[358,162.6]];m.art(on,pull.map(([s,y])=>[s-.4,y-3]),shade,.4);m.slab(on,pull,pale,{h:2,rim:1.4,bevel:1,edge:(x,y)=>(y>.3?edge:side)+.5})
 // Fender.
 pen('138 147.4 134.6 161.4 147 156.6 151 156 156.4 172 163 157 177.6 168.6 173.6 152 138 147.4',2.6,crayon);pen('156 172 157 172.4|177 168 178.4 168.8|134 161.4 135 161.8',4,crayon);pen('173 146.4 155 145 137 140.6 155 141.4 174 144 160 140.4 152 138 165 140 178 142',1.2)
 pen('92 123.6 75 123.4 60 119 40 111 62 114.4 92 121.6|84 116.6 62 113 48 107 41 101.6 56 105 87 112 70 108 52 100.6 66 103.6 80 105 64 99.6 52 96.6 66 99.4 78 99|70 96 61 92.2 74 93',1.35);pen('58 122.6 47 119.6',.7,pencil);pen('88 119 70 114.6 56 111|86 111.6 66 106.6 58 104.4|82 103.6 68 99.6|76 97.6 66 95.4|64 117 58 109.6 66 104 62 98',2.1);pen('40 114 66 119.4 90 119|46 106.6 66 111.4 88 109.4|52 97.4 70 101.6 84 101.4',1)
 // Along the box.
 pen('456 256.7 466 254.6 473 250 475.8 244 474 237 468 230.6 459 226.6 450 225 441 226.4 434 231 431.2 238 433 245 440 251.4 448 255.6 457 256.8',3.1);pen('451.6 249 448.8 243.4',3.7);pen('463 247.4 460.2 242.4',3.5);pen('437.6 239.2 440.8 239.8 441.6 236 445 233 451 231.6 458 233 463 236.4 465.6 238 467.4 237',2.1)
 pen('458.6 171 455 176 450 179 445 177.4 441.4 172 443 166 449 160.6 456 157 463 162.4 471 170 476.8 177.6 476 181.4 471 181 464 177.4 458.6 171',2.8,crayon);pen('453.4 155 459 156.4',1.8,crayon)
 heart(m,on,'556 131 549 136.4 544.4 142 545.2 146.6 550 148.8 555 147 557.6 143.2 562 147.6 567.6 149.8 572 148 572.2 144 567 138.4 561 134 556 131');pen('551 142.4 553.6 143.8|562 145 565 147|566.4 143.8 570 147|557 134 561 136.6|546.4 144.4 550 146.8',.7,shade,{lift:1.2})
 pen('623 277 612 274.4 600 271.4 590 267.4 580 261.6 579 259 584 258.6 600 260',.9,pencil);pen('598.6 264 614 267.8',.7,pencil);pen('600 260.4 612 261.8 628 263.2',1.5,crayon);pen('595.4 255 603 258 614 259 623 257.8|616 258.4 607 254 601 249.2 610 249 619.6 251.2|605 252 617 253.6',1.2,crayon)
 upright(m,on,[658.4,713.2],[232.8,277.2],1.9)
 pen('656 206.4 663 211 670 214 680.4 215.4 690 213.6 703 210.4|673.6 213.6 678.4 206 683 201 686 200|674 203 680.4 205.8 690 207.6 696 211.2|690.4 207.6 693.4 202.2 686 199.4 683 195.6 676 192|686.6 191.2 692 187 690 183',.85,umber);pen('665.6 198.4 669 200 675 200.6',1.7);pen('652 151 648 146 646 139 650 133 657 129.6',.8,pencil,{to:(a,b)=>[a-54,b+2]})
 label(m,on,'503.6 228 627 237.7 635 180.6 510.8 167.2','498 221 515 233.6 521.6 231 505 217.6 500 215|611.6 235.6 613 240 626.4 240.2 636 231.6 632 227 627 228.4|621 180.4 634 191 637.4 192.4 637 178 622 175.8|500 174 505 179 510 178 526 170.6 525.4 165.6 519 164.6','547 237.6 576.6 240.4 578.4 227.6 548 226.4')
 m.write(on,'TO:',[513,211.8],[534.4,213.8],[-.6,7.6],1.9,marker,top);m.write(on,'FAST',[542.6,213.6],[572,216.4],[-1,8.8],1.9,marker,top);m.write(on,'LANE',[580.4,217],[613.4,220.6],[-.4,8.4],1.9,marker,top);pen('543 208 576 211.4 609 214',1.4,marker,top);pen('610.6 209.6 616 213 621.4 216.4 616 218.6',1.6,marker,top)
 m.write(on,'FROM:',[518.4,190.8],[552.4,195.4],[-1.4,8],1.9,marker,top);m.write(on,'ME',[559,193.2],[581.8,196.4],[-.4,10.6],2.2,marker,top);pen('589.8 207.8 588.8 200.4',2.2,marker,top);pen('588.2 196.4 588.8 196.6',2.6,marker,top);pen('520 184.6 552 187.8|521 180.6 546 183|523 177 539.4 178.6|560 187.6 593.4 191|560.6 183.8 583 185.4|561 179.6 578.4 181.4',1.1,umber,top)
 pen('615.6 190.6 612 195 608 194.8 605.6 191 608 188 616 184.6 620 190 624.4 195 623 197 618 194.4 614.6 191 616 188.4',1.8,crayonHi,top)
 pen('619.8 172 666 177.4 712.4 182.8|712 182.6 716.4 164 720.4 145.8|720.4 145.6 675 139.4 629 133.8|629.2 133.6 624.6 153 619.6 172.2',1.8,stamp);pen('622 169.6 666 174.8 709.6 180|631 148.4 672 154 713 159.4',1.2,stamp)
 m.write(on,'FRAGILE',[632,154.6],[708,164.4],[-3.4,11.6],3.3,crayon);m.write(on,'HANDLE',[634.4,140],[665.6,143.8],[-1.5,5.6],1.35);m.write(on,'WITH',[671.4,144.6],[689.6,146.6],[-1.5,5.6],1.35);m.write(on,'CARE',[695,147.6],[713.4,150],[-1.5,5.6],1.35)
 pen('695.4 141 702 138.4 711 135.6 716 134.6 720 131 718.6 128 714.4 125.4 711 121|695.4 140.4 693 130|688.6 128 693 129.2 703 131.8|694 129.6 703 126.8 714.4 125.4|706 132.4 704.6 128.4|711.6 133.4 715 135',1,umber)
 pen('694 117.6 703 118 722 120 740 117.6|740 125 722 125.4 716 122 710 117 702 113.4 714 114 727 116 740 118|740 115 728 112 712 114|705.4 107.6 712 109.4 726 107.6 740 112|740 109 727 106 713 103|726 101 738 101.4',1.25);pen('719.4 130.6 716 122 709 117|708 113.6 722 115.6 730 113|714 118 724 121 732 119.6|716 108.6 726 110.6',2.2)
 // Tape and crayon on the sill, and dents in the bumper.
 m.strip(on,[379,422.6],[102.4,76.6],{torn:[1,0],lift:.8});m.strip(m.panel((s,x)=>[x,76.3,s],[400,160],[0,1,0],left),[379,422.6],[156,167],{torn:[0,0],lift:.6,shine:false});m.strip(sill,[379,422.6],[76.4,54])
 m.scrawl(sill,'306 64 330 65 371 66.8 340 57.6 310.6 50.6 350 51.6 388 54.2|389 52 368 47.4 337 38',2.5,crayon,{lift:1.7});m.scrawl(sill,'438 60.4 457 68',1.3,crayon);m.scrawl(sill,'425.6 56 455 58.6 482.4 59.6 465 52.4 447 42.8 478.4 46.6',1.8,crayon)
 dents(m,sill,chin)
}
function dents(m,sill,chin){
 const o={lift:.4};m.line(sill,[[250,72.6],[400,72.8],[551,72.6]],2,edge,{n:1,lift:.5});m.line(chin,[[3,75.8],[50,75.8],[100,75.6]],1.8,edge,{n:1,lift:.5});m.line(chin,[[693,74.8],[726,75],[755,74.8]],1.8,edge,{n:1,lift:.5})
 m.scrawl(sill,'510 47 523 60 535 71|523 38 536 55 545 70|258 66 268 48 262 36|500 34 530 36|300 33 340 32.4',.9,shade,o);m.art(sill,[[514,48],[534,70],[548,70],[526,46]],lid,.35);m.art(sill,[[255,70],[266,64],[262,40],[255,34]],lid,.35)
 m.scrawl(chin,'60 53 84 66 100 71|74 52 98 60|14 72 30 56|696 72 706 56|738 74 730 58 742 52',.9,shade,o);m.art(chin,[[62,54],[98,72],[100,58],[80,52]],lid,.35);m.art(chin,[[700,74],[716,60],[736,72]],lid,.35)
 const lower=m.panel((s,y)=>[166,y,s],[50,40],[1,0,0],sill.sides);m.scrawl(lower,'20 33 60 38 98 47|52 48 90 37|694 47 716 34|724 32 748 44',.9,shade,o)
}

// The right side, with its nose to the right of its drawing.
function rightSide(m){
 const on=m.panel(beside,[400,200],[1,0,0],right),sill=m.panel((s,y)=>[167,y,s],[400,50],[1,0,0],right),chin=m.panel((s,y)=>[170,y,s],[50,60],[1,0,0],right),pen=(t,w,mat,o)=>m.scrawl(on,t,w,mat,o),top={lift:2.2}
 m.art(on,[[226,170],[247,172],[256,176],[255,150],[249,143],[229,164]],fold,.4);pen('398 176.4 387 176.6|383 176.4 366 176|362.6 176 347 175.6|340.6 175.4 323 175|318 174.8 308 174.6|304 174.6 288 174.2|280.6 174 258 173.6|398 151.6 398 150.8|398 134 398 133.2|245.8 153 246 152|246.4 134 246.4 133|246.4 116 246.4 115',1.1,umber,{n:1})
 pen('398.2 176.4 398 155|398 148 398 137|398 130 397.6 104',1.7,marker,{n:1});pen('246 172 246 157|246.2 149 246.2 138|246.4 130 246.4 119|246.6 111 247 100 249 86',1.2,umber,{n:1})
 const pull=[[384.6,160],[358,160.4],[356.6,162],[356.8,167.2],[358.4,168.4],[384,168],[385.6,166.4],[386,161.6]];m.art(on,pull.map(([s,y])=>[s+.4,y-3]),shade,.4);m.slab(on,pull,pale,{h:2,rim:1.4,bevel:1,edge:(x,y)=>(y>.3?edge:side)+.5})
 // On the door: a heart, and an umbrella in a box.
 pen('368.6 128 371 134 376 138 381.4 136 384.4 130 382 122.4 376 116 370 113 363 119 355.4 127 352.6 136 354.6 141.4 360 141.4 366 135 368.6 128',3,crayon);pen('382.4 108 372 110.8 355.6 110 370 107.6 378.4 105|366.4 105 357.6 105.8',1.7,crayon)
 pen('318.6 150.4 299 150 272 148.6 271.8 140 275.4 90 300 90.4 325 91 321 130 320.4 149',1.5,marker,{n:1});pen('325 89 322 87.4 314 87.8|309 87 306 87|283.4 93 280.4 93',1.1,umber);pen('276 148 275 143.4',1.6)
 m.write(on,'KEEP',[311.6,137.2],[282,137.6],[0,8.8],1.9);m.write(on,'DRY',[313,95.2],[289.8,95.6],[0,9.2],1.9)
 pen('313.4 121 309 126.4 303 131.4 297 133.4 291 131.4 286 127 282.6 119.6|313.4 121 309 123 303 121.6 290 121.8 286 122.2 282.6 119.6|299.4 133 303 128 303.4 122|296 132.6 291.6 129 291 122|296.4 133 296 135.4',1.5);pen('297.7 122 297.4 112 299.4 107.4 303 107 305 109.4 303.8 111.6',1.8);pen('285 152.6 281.6 156.6|278.8 154 275 160|274.6 152.6 269.6 161|268.6 152.4 265.6 157.4',1.1,umber)
 // Fender.
 pen('102 122.8 90 123.6 79 123.4 57 120.4|53 117.4 62 119 75 118 66 116.6 57 117.4|88 117 83.6 115.6',1.5);pen('95 111.6 75 111.4 58 111.6 46.4 108 58 107.6 75 109.4 90 110 72 106 46 100.6 60 102.6 84 104.6 70 102 60 100.6 83 100.6 72 97.6 61 96.6 78 98|79 95 82 90.6 66 92.4 57 94.4|88 98 85 98',1.7);pen('53 117.4 42 116.4 34 114',.8,pencil);pen('90 113.4 72 113 56 113.4|86 107.4 68 104 52 105|82 101.6 66 98.6|60 109 68 104.6 60 101 70 97',2.1);pen('98 113.6 76 115.6 50 113.4|92 106.4 70 109 48 105.6|86 97 70 95 60 98.4',1)
 // Along the box, from the tail.
 pen('670 246.4 673.4 255.4 683 261 692.6 255.6 693 242 683 226 668.6 213.6|668.6 213.6 655 230.6 644.4 248 645.4 261 654 264.4 664 257.4 670 246.4',7.6,marker,{n:7})
 pen('581.4 251 582.6 267.6 573 260.4 567.6 276 563 259.4 551 271.4 555.6 253.6',2,crayon);pen('581 252.6 569 253.6 555.6 253.4|586 250.6 580 250 565 249.6 552 249.8|580 250 579.8 247.4|558.6 250 559 247.4',1.7,crayon);pen('567.2 275.4 566.8 276.6|550.4 271.6 549.8 272.2|582.8 268 582.4 269',3.2,crayon)
 label(m,on,'614 235.4 505 225.6 514.4 157.2 623 170.6','619.6 229 604 238 599 234.4 615.4 219|516.4 227 505.4 224.4 500 216 504 211 509 215 518 222|526 161 514 170.4 510.4 169.4 507 163.6 525.4 155.6 530 157|627 181 622 182.4 613 167 616 165 624 168','572 236 547.6 234 546.8 225.4 571.4 223.6')
 m.write(on,'TO:',[608.4,215.2],[591.6,214.8],[-.8,8],1.9,marker,top);m.write(on,'FAST',[584.6,212],[557.4,209.8],[-.8,8.8],1.9,marker,top);m.write(on,'LANE',[551.4,208.4],[521,205.8],[-1.6,8.8],1.9,marker,top);pen('588 206.6 560 203.6 527.6 199.8',1.4,marker,top);pen('529 194.6 520.4 198.4|521 202.2 516.6 199',1.7,marker,top)
 m.write(on,'FROM:',[613.8,193],[584.6,190.9],[-.8,8.2],1.9,marker,top);m.write(on,'ME',[579.4,189.2],[557.4,187.6],[-1.6,9.8],2.2,marker,top);pen('548.6 197.8 550.8 190.4',2.2,marker,top);pen('552.2 185.4 552.6 184.6',2.5,marker,top);pen('611 185.4 583.6 182.6|581.4 182.2 550.6 178.8|610 181 589.6 179|610.4 177.6 595.6 175.6|576.4 177 560 175|577.4 173 562.6 171',1.1,umber,top)
 pen('531.6 172 534.4 178.4 537 178 538 174 535 169 531 166.6 526 172 522 176.6 523.6 178.4 528.4 176 531.6 172',1.7,crayonHi,top)
 pen('677 198.4 668.6 197 667 194.6 674 189 685 179.4 694 171.6 700 165.6',.85,pencil);pen('700 165 690 169.4 675 175 657.4 181',2.8,crayon,{taper:t=>1-.45*t});pen('659 180 668 171 680 160.6|686.4 152.4 675 159 665 163.4 648.6 167.4',1.7,crayon);pen('649 167 660 160.4 672 152.6|650 166.4 660 156',.9,crayonHi);pen('651 155.4 662 150 671 145.6 677 148',1.6,crayonHi)
 // The cat.
 pen('461 209.6 468.4 220 470.6 209 474 198 474 192 470 187 463 184.4 456 183.6 449 185.4 444.4 189|461 210 455 210.8 447 209.6|446 208 441 214 437.2 215.4 437.4 210 443 203.4|438.4 211 439.4 203 441.2 192 443.4 189',2)
 pen('465.2 200 464.8 199|450.2 198.6 449.8 197.6',4.3);pen('459.4 194.4 457.6 194.2',2.8);pen('466 189.4 461.6 188.4 460 192 455 190 451 188.4|481.4 197.4 475.6 196.6|480 192.4 474 191.6|480.4 186.2 474 188.4 466 189.4|452 191.6 444 192.4 432.6 190|448 189.8 443 188 437.4 183.6 435 184.4|447 187 445 183.6',1.2)
 pen('471 187 472 175 475 163 476.4 157.6 474 155.2 469 158.6 465 166 463.4 173 461 174 459.4 168 460 161 461.4 155 459.4 153.6 456 157 453 163 450 170 446 172 443 171.4 443 166 445 157 443 154.6 440 156 437 165 434.4 174 433 180 430 189 427 198 423 201.4 420.2 198 421.6 192 427 183 432.4 179.4',2.3)
 heart(m,on,'540 121.6 545 127 550 132.4 553.4 138 551.6 142 547 143.8 542.6 141.6 540 137 537 140.6 531.4 144.4 526.2 144 525 140.4 527.4 135.4 533 129 540 121.6');pen('547 137 546 135.6|529 142.6 533 141|534 133.4 533 132.2',.8,shade,{lift:1.2})
 pen('696 144 710 135 718 128.4 727 122.6|731.6 123.4 730 126',1.1);pen('722 121.6 716 128 706 129 700 127.4 712 122.4 722 116 732 109.6 724 110.6 718 111.6 708 120.4|700 117.6 706 113 713 107.6 727 101.6 716 104.4 704 109.6|698 110.4 708 105.4 716 100 719.4 95.6 716 95.4 708.6 101|711 94 700 91.6|705 98.6 704.4 98.2',1.6)
 m.strip(on,[376.6,423],[103,76.6],{torn:[0,0],lift:.8});m.strip(m.panel((s,x)=>[x,76.3,s],[400,160],[0,1,0],right),[376.6,423],[156,167],{torn:[0,0],lift:.6,shine:false});m.strip(sill,[376.6,423],[76.4,51.6])
 m.scrawl(sill,'368.4 61.6 352 65 335 66.2 321 66.6',2.3,crayon,{taper:t=>.7+.6*sin(PI*t)});m.scrawl(sill,'330 62 342 57 354.4 48.8',1.2,crayon);m.scrawl(sill,'354.4 48.8 330 52 298.6 56.6 315 52 338 40 320 41.6 298 44.2',2.2,crayon);m.scrawl(sill,'468 58.4 450 59 428 56.6',1.2,crayonHi)
 dents(m,sill,chin)
}

// The back, as seen from behind.
function rear(m,body){
 body.box([-170,170],[49,78],[690,757],{front:brown,rear:back,step:49});body.box([-166,166],[30,49],[691,753],{front:brown,rear:back})
 const on=m.panel(behind,[0,200],[0,0,1],once),pen=(t,w,mat,o)=>m.scrawl(on,t,w,mat,o),bar=m.panel((x,y)=>[x,y,757],[0,60],[0,0,1],once),under=m.panel((x,y)=>[x,y,753],[0,40],[0,0,1],once),line=(l,w,mat,o)=>m.line(on,l,w,mat,{n:2,lift:.8,...o})
 // Flaps folded in round the edge, and the light on them.
 m.art(on,[[-150,288],[150,288],[132,276],[-132,276]],pale,.35,{cell:30});m.art(on,[[-151,286],[-134.6,274],[-134.6,98],[-153,80]],pale,.35,{cell:30});m.art(on,[[151,286],[134,274],[134,98],[153,80]],low,.35,{cell:30})
 line([[-147,286.6],[0,286.8],[147,286.6]],2.4,edge);line([[-147.6,286],[-150.6,180],[-153.4,82]],2.6,edge);line([[147.6,286],[150.6,180],[153.4,82]],1.8,edge)
 line([[-134.4,274],[-134.8,180],[-134.4,80]],1.6,shade);line([[133.6,274],[133.2,180],[133.6,80]],1.4,shade);line([[-131,275.4],[-60,275.6],[132,275.4]],1.1,shade)
 line([[-148,288],[-141,281],[-133.6,273.4]],2,ink,{taper:t=>.5+.5*t});line([[148,288],[141,281],[134,274]],2,ink,{taper:t=>.5+.5*t});line([[-153,80],[-144,89],[-133,100]],1.4,brown,{taper:t=>1-.6*t});line([[153,80],[143,89],[131.6,100]],1.6,ink,{taper:t=>1-.6*t});m.art(on,[[-151,84],[-135,99],[-139,84]],shade,.35);m.art(on,[[151,84],[134,99],[139,84]],shade,.35)
 pen('-146 280 -143 262 -140 243|146 282 142 268 139 258',1.2,shade,{lift:.4});pen('-120 82 -70 80.4 0 82 80 80.6 130 82',1.4,shade,{lift:.4});pen('-90 128 -96 118|-66 126 -60 118|-84 116 -74 124|46 98 40 94|84 92 96 97|-126 176 -128 160',.8,shade,{lift:.4});pen('-141 176 -143 160',1.4,edge,{lift:.4})
 upright(m,on,[-129,-75.6],[205,264.6],1.9);m.strip(on,[-20,21.4],[289.8,258.6],{lift:.9})
 pen('-13.6 218.4 -16.4 235.4 -3.6 227 1 247 8 226.6 22.4 241.4 17 219.4',1.9,crayon);pen('-13 218.6 0 219.6 17 219.8|-12.6 213.4 -5 213.6 5 215 16 215|-17 216.4 -13 217|19 217.6 21.4 217.8|-12 217 -12.6 211.6|16 218 15.4 213|4 248 3.6 245.6',1.7,crayon);pen('22 241 22.8 241.8|-16.6 235 -16.2 236',3,crayon)
 pen('-83.6 166 -100 160 -118 151 -134 143 -147 131 -134 138 -118 143.4 -108.6 150',1.5);pen('-125 163 -135 151 -141 142|-121 151 -133 143.4',.9);pen('-97 148 -108 143 -126 132.4 -148 117 -134 124 -115 135 -97 146.6|-122 138 -140 126',1.6);pen('-100 139 -112 132 -127 122 -137 112.6 -124 118 -103 130',2.1);pen('-104 129 -117 121 -124.6 109.6 -115.6 113.2',1.4)
 pen('-113 97 -95 104 -80 111 -54 116.4 -62 108 -80 98 -100 83',2.4,crayon);pen('-98 93.6 -82 96 -68 100.4 -54 99.6',2.1,crayon);pen('101 98.6 108 102 118 104.4',1.3,umber);pen('137.6 103 138.8 102.6|135.4 111 137 112|146 108 146.6 105|141 96 143 94',1.8,umber)
 // The handle.
 m.art(on,[[-20,108],[22,108],[21,100.6],[-18,100.4]],fold,.4);m.brick([-23,24],[107.6,118.4],[741,749],{top:slat+.5,wall:ink,back:streak+.5},{b:2,sides:once});const grip=m.panel((x,y)=>[x,y,749],[0,113],[0,0,1],once);m.art(grip,[[-18,116],[19,116],[20,111.6],[-19,111.6]],slat,.4);m.line(grip,[[-20.6,109.8],[-20.6,116.2],[21.6,116.2],[21.6,109.8],[-20.6,109.8]],1.8,ink,{n:1,lift:.6})
 // The bumper.
 m.line(bar,[[-167,75],[0,75.2],[167,75]],2.2,edge,{n:1,lift:.5});m.line(bar,[[-169.4,49.7],[0,49.6],[169.4,49.7]],1.3,ink,{n:1,lift:.6});for(const [x,p] of [[-136,bar],[134,bar]]){m.line(p,[[x,77],[x,50.6]],1.1,umber,{n:1,lift:.6});m.line(under,[[x+.6,48],[x+1,31.4]],1.1,umber,{n:1,lift:.6})}
 m.wire(seq(9,i=>[lerp(-170,170,i/8),78,757]),.9,ink,{sides:once});body.wire(seq(4,i=>[170,78,lerp(690,757,i/3)]),.9,ink);body.wire([[170,78,757],[170,64,757],[170,49,757]],.8,ink);body.wire([[166,49,753],[166,30,753]],.8,ink);m.line(under,seq(9,i=>[lerp(-166,166,i/8),47.6]),2.4,ink,{n:1,lift:.5});for(const [a,b] of [[-150,-132],[-96,-92],[-61,-28],[-20,-16],[34,70],[77,81],[112,150]])m.line(bar,[[a,76.9],[b,76.7]],1.2,ink,{n:1,lift:.7})
 for(const k of both){m.line(bar,[[k*168,76.6],[k*168,51]],1.5,edge,{n:1,lift:.5});m.line(under,[[k*164,48],[k*164,31.4]],1.3,edge,{n:1,lift:.5});m.line(bar,[[k*157,75],[k*159,62],[k*155,53]],.9,shade,{lift:.4})}
 const wing=m.panel(...facing(170,both)),chin=m.panel(...facing(166,both));body.comb(wing,[754.4,77],[754.4,50.4],4.2);body.comb(chin,[750.6,48],[750.6,31],4);body.line(chin,[[691,47.8],[753,47.8]],2.2,ink,{n:1,lift:.8})
 m.scrawl(bar,'-85 56 -70 61 -50 64 -43 68.4',2.2,crayonHi);m.scrawl(bar,'-87 62 -72 66.4|-74 58 -62 60|-40 60 -18 61',.9,crayonHi);m.scrawl(bar,'-73 50.6 -61 55',2,crayonHi);m.scrawl(under,'-89 41 -79 47',2.2,crayonHi);m.scrawl(bar,'73 56.4 97 62.6',1,pencil);m.scrawl(bar,'84 51.4 101 52.4|-156 70 -158 56',1.2,edge,{lift:.5});m.scrawl(under,'-150 44 -160 34|-60 34 20 33.4|100 35 150 33.6',.9,shade,{lift:.4})
}

// Wheels: a plain disc with four holes. FACE is the outside of the tyre.
const spun=(q,s)=>(r,a,x)=>[x,hub+r*sin(a),s-r*cos(a)]
function wheel(side,q,detail){
 const m=new Carton(still),R=hub,n=detail?44:24,sides=[side],P=spun(q,axles[q]),worn=a=>{const c=cos(a-1.9);return c>.5?scuff:c>-.4?wall:rubber}
 m.turn(P,[[105,3],[105,R-16],[108,R-3],[113,R],[157,R],[162,R-2.4],[165,R-7],[165.4,R-15],[163.6,R-18],[161.4,R-18.6],[160,R-20.4],[153,R-22],[152.4,3]],
  [ink,rubber,rubber,rubber,scuff,wall,worn,ink,rimHi,rimLow,a=>cos(a-1.9)>0?rimLow:rimHi,rim],{n,sides,bare:()=>true})
 if(detail)for(const x of [121,127])m.turn(P,[[x-.8,R+.2],[x+.8,R+.2]],[ink],{n,sides,bare:()=>true})
 const on=m.panel((u,v)=>[152.6,hub+v,axles[q]-u],[0,0],[1,0,0],sides,.3),o={sides,cell:80,step:80},disc=(r,x=0,y=0,k=detail?22:12)=>seq(k,i=>[x+r*cos(tau*i/k),y+r*sin(tau*i/k)])
 if(detail){const ring=(r,w,mat,a=0,b=1)=>m.line(m.panel((u,v)=>[165.2,hub+v,axles[q]-u],[0,40],[1,0,0],sides,.3),seq(33,i=>{const t=tau*lerp(a,b,i/32);return [r*cos(t),r*sin(t)]}),w,mat,{n:1,lift:.5});ring(47,1.1,ink)}
 m.line(on,seq(25,i=>[34*cos(tau*i/24),34*sin(tau*i/24)]),1.3,rimLow,{n:1,lift:.6,sides})
 for(let i=0;i<4;i++){const x=19.6*cos(i*PI/2),y=19.6*sin(i*PI/2);m.art(on,disc(4,x,y,12),ink,.8,o);if(detail)m.art(on,disc(2.2,x+.5,y-.4,10),streak,1.2,o)}
 m.art(on,disc(12.4),ink,.8,o);m.art(on,disc(9.6),streak,1.4,o);if(detail)m.art(on,seq(9,i=>[7*cos(PI*(i/8)+.4),7*sin(PI*(i/8)+.4)]),slat,1.8,o)
 return m.finish()
}
// The outline of a wheel: a closed drum, so that no gap shows through the rim.
function drum(side,q){
 const m=new Carton(still),R=hub
 m.turn(spun(q,axles[q]),[[105,.1],[105,R-16],[108,R-3],[113,R],[157,R],[162,R-2.4],[165,R-7],[165,.1]],seq(7,()=>rubber),{n:44,sides:[side]})
 return m.finish()
}

function createCardboard(){
 const shell=new Carton(),nose=new Carton(),rump=new Carton(),lid=new Carton(),under=new Carton(),wheels=[]
 body(shell);windows(shell);arches(shell);sills(shell);mirrors(shell);creases(shell);roofing(shell);leftSide(shell);rightSide(shell);bonnet(lid);front(nose,shell);rear(rump,shell);floor(under)
 for(const q of [0,1])for(const k of both){
  const [x,y,z]=still([k*135,hub,axles[q]])
  wheels.push({x,y,z,front:!q,mesh:wheel(k,q,true),low:wheel(k,q,false),line:drum(k,q)})
 }
 return {name:'cardboard box car',shell:shell.finish(),nose:nose.finish(),tail:rump.finish(),hood:lid.finish(),belly:under.finish(),wheels,paints,ink:[.024,.004],height:1.76,half:[1.02,2.27],ultimate:'drain',streaks:['#d99a4c','#fff0d2'],glow:'#ff9a35'}
}

return {createCardboard}
})();
