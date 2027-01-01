'use strict'
modules.cart=(()=>{
const {seq,diff,cross,unit,lerp,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {along,clamp,both,once}=modules.bloom
const {Raider,inset}=modules.raider

// The shopping cart: a basket of bent wire on a frame of thick tube, four casters,
// a gate that hangs at the back and black mouldings on the handle and the corners.
// It is traced from side, front, rear and corner drawings: X from the centreline,
// Y above the road, S from nose to tail, all in pixels of the side drawing. Those are
// true perspective, so each point is set back to the plane it stands in. Every tone is
// the drawings' own and flat. No racer gets to drive it, see FLEET in the renderer.
const ink=0,white=1,light=2,mist=3,grey=4,slate=5,deep=6,mesh=7,strand=8,weave=9,
 pitch=10,coal=11,black=12,face=13,lid=14,sheen=15,glint=16,
 tread=17,treadHi=18,rubber=19,ring=20,ringLow=21,hub=22,hubLow=23,steel=24,steelHi=25,steelLow=26,flange=27,within=28,bolt=29,swivel=30,swivelHi=31
const paints=[
 [4,5,8],[251,252,253],[210,217,225],[172,184,196],[142,155,170],[104,120,137],[76,94,111],[56,69,79],[196,209,217],[128,146,160],
 [10,13,16],[17,22,26],[25,31,36],[34,40,46],[56,63,69],[84,91,97],[132,138,144],
 [31,38,43],[42,49,54],[24,31,38],[112,134,153],[72,88,104],[50,60,68],[33,42,51],[163,175,187],[199,207,216],[128,142,156],[236,240,243],[40,52,63],[206,216,226],[70,88,105],[112,132,152]
].map(c=>[...c,8])
// At this SIZE, in metres to a pixel, it is as wide as a car.
const size=.0072,middle=262
const place=([x,y,s])=>[x*size,y*size,(middle-s)*size]

// The walls of the basket lean: where the front and the gate stand at a height, and
// half the width at a height and a part T of the way back.
const front=y=>56-.075*(y-233.6),rear=y=>374.5+.303*(y-149)
const wide=(t,y)=>lerp(90+.078*(y-150),119.5+.078*(y-149),t)
const rail=s=>lerp(86,112,(s-61)/355),sole=s=>146.8-.0415*(s-79)

// Tones round a tube, each up to an angle from the side that the light falls on.
const chrome=[[14,white],[34,light],[56,mist],[84,grey],[120,slate],[150,deep],[180,mist]]
const polish=[[28,white],[56,light],[84,mist],[118,grey],[150,slate],[180,mist]]
const wire=[[30,white],[60,light],[96,grey],[142,slate],[180,mist]]
const bright=[[22,white],[46,light],[72,mist],[100,grey],[142,slate],[180,mist]]
const vinyl=[[24,face],[36,sheen],[72,lid],[112,black],[180,coal]]

class Frame extends Raider{
 constructor(at=place){super(at)}
 // A bent tube through POINTS. A fourth number rounds the corner there by that much.
 // The BANDS follow the light all the way round every bend. EDGE thins the outline,
 // and an end is open, cut flat in a tone of its own, or round.
 bar(points,r,{bands=chrome,light=[.7,.6,-.12],step=30,sides=both,edge=1,ends=[],loop=false}={}){
  const path=loop?points:bends(points),last=path.length-1,girth=typeof r==='function'?r:()=>r
  const cuts=[],tone=[];let from=0
  for(const [to,mat] of bands){const n=max(1,Math.round((to-from)/step));for(let i=0;i<n;i++){cuts.push(lerp(from,to,i/n));tone.push(mat)}from=to}
  const turn=[...cuts,180,...cuts.slice(1).reverse().map(a=>360-a),360].map(a=>a*PI/180),mats=[...tone,...[...tone].reverse()]
  const rings=path.map((p,j)=>{
   const a=loop&&!j?path[last-1]:path[max(0,j-1)],b=loop&&j===last?path[1]:path[min(last,j+1)],t=unit(diff(b,a))
   // Tubes that run across the cart catch the light from further forward.
   const sun=light[2]<0?[light[0],light[1],light[2]-.4*abs(t[0])]:light,u=unit(along(sun,t,-(sun[0]*t[0]+sun[1]*t[1]+sun[2]*t[2]))),v=cross(t,u)
   return turn.map(w=>{const q=along(u.map(x=>x*cos(w)),v,sin(w));return [along(p,q,girth(p)),q,t]})
  })
  const tip=(j,way)=>{
   // The corner of a cut end leans both ways, which closes its outline.
   const cut=ends[way<0?0:1];if(cut===undefined)return []
   if(cut<0)return seq(3,i=>{const a=(i+1)*PI/6,k=max(.02,cos(a));return rings[j].map(([p,q,t])=>{const c=along(p,q,-girth(path[j]));return [along(along(c,q,k*girth(path[j])),t,way*sin(a)*girth(path[j])),unit(along(q.map(x=>x*k),t,way*sin(a))),t]})})
   rings[j]=rings[j].map(([p,q,t])=>[p,unit(along(q,t,way)),t])
   return [Object.assign(rings[j].map(([p,q,t])=>[path[j],t.map(x=>x*way),t]),{cut})]
  }
  const all=[...tip(0,-1).reverse(),...rings,...tip(last,1)]
  for(const s of sides)for(let i=0;i<mats.length;){
   let e=i+1;while(e<mats.length&&mats[e]===mats[i])e++
   const strip=(rows,m)=>this.stitch(rows.map(row=>row.slice(i,e+1).map(([p,q])=>this.add(p,edge===1?q:q.map(x=>x*edge),m,s))))
   strip(all.filter(row=>row.cut===undefined),mats[i])
   for(const [j,row] of all.entries())if(row.cut!==undefined)strip([row,all[j?j-1:1]],row.cut)
   i=e
  }
 }
}
// The points of a path with every corner rounded.
function bends(points){
 return points.flatMap((p,i)=>{
  const [x,y,s,r]=p,c=[x,y,s];if(!r||!i||i===points.length-1)return [c]
  const a=diff(points[i-1].slice(0,3),c),b=diff(points[i+1].slice(0,3),c),u=unit(a),v=unit(b),half=Math.acos(clamp(u[0]*v[0]+u[1]*v[1]+u[2]*v[2],-1,1))/2
  const reach=min(r/Math.tan(half),.98*Math.hypot(...a),.98*Math.hypot(...b)),k=reach*Math.tan(half),mid=along(c,unit(along(u,v,1)),k/sin(half)),from=diff(along(c,u,reach),mid),to=diff(along(c,v,reach),mid),angle=PI-2*half,n=max(2,Math.ceil(angle/(r>20?.12:.2)))
  return seq(n+1,j=>along(along(mid,from,sin(angle*(1-j/n))/sin(angle)),to,sin(angle*j/n)/sin(angle)))
 })
}

// Rails, struts and the shelf between them.
function chassis(m){
 // One tube makes the front bar and both rails, then turns up and forward under the basket.
 m.bar([[0,55.2,61],[86,55.2,61,15],[112,55.2,416,22],[112,123.3,359.7,22],[102.8,129.4,273.5]],4.7,{ends:[undefined,mist],step:20})
 // The other carries the front of the basket on two feet.
 m.bar([[0,131.2,263.5],[102,131.2,263.5,9],[103,66.8,302.6,9],[99.5,66.8,241.6]],4.05,{ends:[undefined,mist],step:20})
 // The rack: wires that hook over a cross wire at both ends, and a bar that stops the load.
 const thin={bands:polish,step:45,edge:.55}
 for(const s of [75,343])m.bar([[0,60.4,s],[rail(s)-6.4,60.4,s,3],[rail(s)-1.5,56.6,s]],1.1,thin)
 // From straight ahead they are almost end on, so their tops never count as outline.
 for(const k of [.5,1.5,2.5])m.bar([[k*29,55,71.6],[k*29,62.7,71.6,2.4],[k*35,62.2,343.6]],1.1,{...thin,bands:polish.map(([to,mat])=>[to,to<90?mat+.5:mat]),light:[0,1,-.15],ends:[undefined,-1]})
 m.bar([[0,74.4,351.6],[90,74.4,351.6]],1.75,{bands:polish,edge:.75,ends:[undefined,-1]})
 for(const x of [32,83])m.bar([[x,74,351.6],[x,60,343.4]],1.2,thin)
}

// Rims, uprights and the wires of the basket.
function basket(m){
 const crown=s=>255.5+.0996*(s-52),rim=(drop,r,o)=>{const a=wide(0,256)+3.6,y=crown(50.8)-drop,end=crown(416)-drop;m.bar([[0,y,50.8],[a,y,50.8,13],[wide(1,end)-1,end,rear(end)-3.8]],r,{edge:.9,...o})}
 rim(0,3,{step:22});rim(6.8,1.75,{bands:polish})
 // Two wires run round the outside of the walls, from one upright to the other.
 for(const [a,b] of [[213.3,231.6],[180.4,181.6]])m.bar([[0,a,front(a)-3.8],[wide(0,a)+3.8,a,front(a)-3.8,15],[wide(.93,b)+3,b,lerp(front(b),rear(b),.93)],[wide(1,b)-.4,b,rear(b)-3]],1.55,{bands:polish,edge:.75})
 // Under the floor the rim is thin in front, and grows thick where the brace meets it.
 const foot=s=>[lerp(wide(0,146),wide(1,134),(s-62)/308)-.6,sole(s),s]
 m.bar([[0,sole(71),71],[foot(71)[0]-.5,sole(71),71,14],foot(286)],1.9,{bands:polish,edge:.9})
 const swell=(a,b)=>p=>p[1]<200&&p[2]<290?1.95:lerp(a,b,clamp((p[1]-284)/28,0,1)),steep=y=>[wide(1,y),y,rear(y)]
 m.bar([foot(284),[...foot(370),17],[...steep(299),18],[133.6,313.6,433.4],[133.8,319.4,440]],swell(2.95,3.6),{bands:bright,light:[.8,.6,0],step:24})
 m.bar([steep(168),[foot(367.4)[0]-.6,136.8,367.4,15],[0,136.8,367.4]],2.3,{edge:.9,light:[.7,.6,.35]})
 m.bar([foot(268),[116.9,139.4,286,9],[135.4,305.6,398.4,20],[134.4,322.3,426],[134.2,327.4,437]],swell(2.2,3.5),{bands:bright,light:[.8,.6,0],step:26,edge:.85})
 // Upright wires, in step with the wires of the floor.
 const line={bands:wire,edge:.45,step:40}
 for(let i=0;i<5;i++){const x=(i+.5)*18.2;m.bar([[x,247.3,front(247.3)],[x,sole(71)+.5,front(147),9],[x,sole(71)+.5,72]],1.35,{...line,light:[-.35,.5,-1]})}
 for(let i=0;i<16;i++){
  // The first stands almost straight. The rest lean back more and more, up to the uprights.
  const s=y=>lerp(85.4+.017*(233.6-y),378.6+.27*(y-233.6),i/15),at=y=>{const z=s(y);return [wide((z-front(y))/(rear(y)-front(y)),y),y,z]},top=crown(s(265))-8.2
  const z=s(141);m.bar([at(top),at(sole(z)+4),[...foot(z).slice(0,2),z]],1.25,{...line,light:[1,.2,-.25]})
 }
 // The floor: a weave so tight that hardly anything shows through it.
 const on=m.panel((x,s)=>[x,sole(s)+.6,s],[40,200],[0,1,0],once),side=s=>foot(s)[0]-1
 const strip=(path,mat,lift)=>{m.line(on,path,5,ink,{n:1,lift});m.line(on,path,2.7,mat,{n:1,lift:lift+.2})}
 m.skin(on,seq(8,j=>{const s=lerp(69,369.5,j/7);return seq(5,i=>[lerp(-side(s),side(s),i/4),s])}),mesh+.5,0)
 const long=seq(15,i=>(i-7)*14),over=seq(22,i=>78+i*13.6)
 for(const s of over)strip([[-side(s),s],[side(s),s]],strand,.3)
 for(const x of long)strip([[x,abs(x)<side(74)?74:lerp(74,368,(abs(x)-side(74))/(side(368)-side(74)))],[x,368]],weave,.8)
 // Every other crossing goes the other way.
 for(const [i,x] of long.entries())for(const [j,s] of over.entries())if((i+j)%2&&abs(x)<side(s)-6)strip([[x-6,s],[x+6,s]],strand,1.3)
}

// The gate hangs from a bar between the uprights, on two wires that loop round it.
function gate(m){
 const line={bands:wire,light:[.3,.1,1],edge:.45,step:40},half=y=>lerp(97.5,106,(y-136)/153),at=(k,y)=>[k*half(y),y,rear(y)]
 m.bar([[0,297,418.6],[128.4,297,418.6]],2.2,{bands:polish,edge:.85,ends:[undefined,-1]})
 for(let i=0;i<5;i++){const k=(2*i+1)/11;m.bar([at(k,280.4),at(k,135.4)],1.2,{...line,ends:[-1]})}
 m.bar([at(1,289.6),at(1,280),at(1,135.4)],p=>p[1]>285?1.9:1.45,{...line,edge:.7})
 m.bar(seq(25,i=>[106.4,297-6.3*cos(tau*i/24),418.6+6.3*sin(tau*i/24)]),1.9,{bands:[[64,white],[98,light],[132,mist],[180,grey]],light:[.8,.35,.5],edge:.85,loop:true,step:33})
 m.bar([at(0,279),at(1,279)],1.45,{bands:polish,light:[0,1,0],edge:.65})
 for(const y of [231.6,181.6]){const [x,h,s]=at(1,y);m.bar([[0,h,s-2.4],[x,h,s-2.4]],1.25,{bands:polish,light:[0,1,0],edge:.55})}
}

// Black mouldings: the elbows and the grip of the handle, and the front corners.
function mouldings(m){
 const axis=[458.2,332.7],from=[427.6,317.4],way=unit([axis[0]-from[0],axis[1]-from[1],0]),r=11
 const at=(u,v)=>[from[0]+way[0]*u-way[1]*v,from[1]+way[1]*u+way[0]*v],long=Math.hypot(axis[0]-from[0],axis[1]-from[1])
 // Flat at the open end, round the tube at the other.
 const layer=(x,d)=>[at(0,d-r),at(0,-r*.4),at(0,r*.4),at(0,r-d),...seq(15,i=>{const a=PI/2-PI*i/14;return at(long+(r-d)*cos(a),(r-d)*sin(a))})].map(([s,y])=>[x,y,s])
 m.prism([layer(128,2.9),layer(128.9,1.1),layer(130.8,0),layer(137.2,0),layer(139.1,1.1),layer(140,2.9)],(j,i)=>i<3?pitch:i<9?j===3?glint:j===4?sheen:lid:i<12?j>2?lid:face:i<14?face:black,{ends:[black,black]})
 {const on=m.panel((s,y)=>[140,y,s],[440,325],[1,0,0]);m.art(on,[at(3,4.6),at(3,7.6),at(long,7.6),at(long+5.6,5.2),at(long+7,1),at(long+4,2.4),at(long,4.6)],face,.2,{cell:40})}
 m.bar([[128.4,332.7,458.2],[113.6,332.7,458.2]],8.7,{bands:vinyl,light:[0,1,0],step:16,ends:[undefined,black]})
 m.bar([[128.4,332.7,458.2],[126.6,332.7,458.2]],9.1,{bands:[[180,ink]],light:[0,1,0],step:16,edge:.3,ends:[undefined,ink]})
 m.bar([[0,332.7,458.2],[114,332.7,458.2]],5.6,{bands:[[60,white],[86,light],[106,mist],[142,slate],[180,grey]],light:[0,1,0],step:26,edge:.9})
 m.bar([[0,332.7,458.2],[68.4,332.7,458.2],[69.8,332.7,458.2]],p=>p[0]>69?7.2:8.3,{bands:vinyl,light:[0,1,0],step:16,ends:[undefined,black]})
 // The corners wrap the rim and the wire below it.
 const x=wide(0,256)+3.6,path=bends([[x-22.5,0,50.8],[x,0,50.8,13],[x+1.5,2.1,75]]),last=path.length-1
 const rings=path.map(([a,h,s],j)=>{
  const t=unit(diff(path[min(last,j+1)],path[max(0,j-1)])),o=unit([-t[2],0,t[0]]),out=o[0]-o[2]<0?-1:1
  const box=[[-4.8,-6.4],[-5.2,3],[-4,4.5],[2.5,4.7],[4.5,3.5],[5.2,1.4],[5.3,-6.9],[4.5,-8.7],[2.8,-9.4],[-3,-9.4]]
  return box.map(([u,v])=>[a+o[0]*u*out,255.5+h+v,s+o[2]*u*out])
 })
 const thin=(j,k)=>rings[j].map(p=>blend(p,rings[j].reduce((q,b)=>q.map((c,i)=>c+b[i]/10),[0,0,0]),k)),tones=[coal,lid,lid,sheen,face,black,coal,pitch,pitch,pitch],mid=last/2
 m.prism([thin(0,.12),...rings,thin(last,.12)],(j,i)=>i===5&&abs(j-.5-mid)<1.6?face:tones[i],{ends:[black,black]})
 // A line where the rim runs into them.
 for(const [j,way] of [[0,1],[last,-1]]){const t=unit(diff(path[j+way],path[j])),lip=d=>thin(j,-.06).map(p=>along(p,t,way*d));m.prism([lip(0),lip(1.4)],()=>ink+.5,{ends:[ink+.5,ink+.5]})}
}

// Casters. The fork turns with its wheel, but does not roll.
const axles=[[73,100.3],[96,373]],hubY=22
function wheel(x,s,side,detail){
 const m=new Frame(),n=detail?44:20,sides=[side],half=[[6.8,.1],[6.8,9.6],[6.6,13.2],[7,14.2],[7.8,14.8],[8.2,16.8],[8.4,18.8],[8.1,20.4],[7.3,21.5],[6,22]]
 const shine=a=>{const c=cos(a+2.1);return c>.35?ring:ringLow},tones=[hubLow,hub,ink,ink,shine,rubber,ink,tread]
 const profile=[...half.map(([d,r])=>[x-d,r]),...[...half].reverse().map(([d,r])=>[x+d,r])]
 m.turn((r,a,d)=>[d,hubY+r*sin(a),s-r*cos(a)],profile,[...tones,tread,a=>sin(a*2+.6)>.75?treadHi:tread,tread,...[...tones].reverse()],{n,sides,bare:()=>true})
 return m.finish()
}
function drum(x,s,side){
 const m=new Frame()
 m.turn((r,a,d)=>[d,hubY+r*sin(a),s-r*cos(a)],[[x-7.6,.1],[x-8.4,19.2],[x-7.7,21.2],[x-6.3,22],[x+6.3,22],[x+7.7,21.2],[x+8.4,19.2],[x+7.6,.1]],seq(7,()=>rubber),{n:40,sides:[side]})
 return m.finish()
}
function fork(x,s,side){
 const m=new Frame(),sides=[side],z=v=>s-100.3+v
 // Its cheek, from the plate down to the bolt.
 const cheek=[[79.4,46.6],[106.4,46.6],[107,22],...seq(9,i=>{const a=-PI*.86*(i+1)/9;return [100.3+6.7*cos(a),21.7+6.7*sin(a)]}),[84.6,36],[81.2,40.8]]
 const layer=(d,k)=>inset(cheek,k).map(([v,y])=>[x+d,y,z(v)])
 for(const k of both){
  m.prism([layer(k*10.2,.5),layer(k*10.6,0),layer(k*12,0),layer(k*12.5,.6)],(j,i)=>i===0||i>10?steelHi:steelLow,{sides,ends:[within,steel]})
  const on=m.panel((v,y)=>[x+k*12.5,y,z(v)],[95,35],[k,0,0],sides),o={cell:40},disc=(r,n)=>seq(n,i=>[100.3+r*cos(tau*i/n),21.7+r*sin(tau*i/n)])
  m.art(on,[[90,43],[99,43],[96.8,31],[95.2,31]],steelHi,.12,o);m.art(on,[[102.6,43],[106.2,43],[106.2,22],[104.6,18],[102.2,28]],steelLow,.12,o)
  m.art(on,[[80.8,46.2],[106.2,46.2],[106.2,44],[86,44],[83.2,43.2]],flange,.24,o);m.art(on,disc(4.6,18),ink,.3,o)
  m.bar([[x+k*12.5,21.7,z(100.3)],[x+k*14,21.7,z(100.3)]],3.2,{bands:[[180,steelHi]],sides,step:36,edge:.3,ends:[undefined,bolt]})
 }
 // The plate across the top, and the swivel that holds it to the rail.
 m.brick([x-11.9,x+11.9],[44.2,47.4],[z(79.4),z(106.4)],{top:flange,wall:steel,front:flange,back:steel,under:within,edge:flange},{b:1.1,sides})
 m.bar([[x,45,z(94)],[x,51.4,z(94)]],8,{bands:[[36,swivelHi],[180,swivel]],light:[.6,0,-.8],sides,step:18,edge:.6})
 return m.finish()
}

function createCart(){
 const shell=new Frame(),belly=new Frame(),wheels=[]
 basket(shell);gate(shell);mouldings(shell);chassis(belly)
 for(const [x,s] of axles)for(const side of both){
  const [a,y,z]=place([side*x,hubY,s]),hub={x:a,y,z,front:s===axles[0][1]},still=fork(x,s,side)
  wheels.push({...hub,mesh:wheel(x,s,side,true),low:wheel(x,s,side,false),line:drum(x,s,side)},{...hub,still:true,mesh:still,low:still})
 }
 // It hides nothing of itself from any side, so the parts that a painter can leave out are empty.
 const [nose,tail,hood]=seq(3,()=>new Frame().finish())
 return {name:'shopping cart',shell:shell.finish(),nose,tail,hood,belly:belly.finish(),wheels,open:true,paints,ink:[.0152,.004],height:2.5,half:[1.02,1.56]}
}

return {createCart}
})();
