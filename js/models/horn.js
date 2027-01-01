'use strict'

modules.horn=(()=>{
const {seq,lerp,abs,min,max,sin,cos,sqrt,tau,PI}=modules.mesh
const {clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {Rod}=modules.hotrod

// The bicycle horn: a black rubber bulb, a chrome ferrule and a flared brass. It is
// traced from one large drawing and checked against four small ones. The two of its
// side draw the bulb a tenth bigger, and there the large one counts. S runs along its
// axis from the mouth to the end of the bulb, in units of the large drawing, and A
// round it in degrees, from the middle of a flank up to its back. The flanks are alike.
// The drawing has no colour, so a tone is its brightness in the drawing.
const shades=[2,6,9,12,15,19,23,26,29,32,35,38,41,44,48,52,56,61,66,72,78,84,90,97,104,112,120,132,145,160,170,181,191,205,229,242,252]
const paints=shades.map(v=>[v,v,min(255,v+1),8])
const grey=v=>shades.reduce((best,x,i)=>abs(x-v)<abs(shades[best]-v)?i:best,0),ink=0
const size=.00122,length=1305,rad=PI/180
const place=([x,y,s])=>[x*size,y*size,(length/2-s)*size]

const brass=rail([18,240],[22,233],[30,224],[45,211.5],[62,196.5],[82,182],[106,167.5],[135,152.5],[170,136.5],[212,120.5],[260,105.5],[312,93],[370,82.5],[433,74],[500,68.6],[570,65.4],[640,63])
const neck=rail([697.6,75],[699.4,83.6],[703,87.6],[709,90],[720,92],[740,95],[760,97],[774,96.6],[785,93],[794,88.4])
const bulb=rail([794,88.4],[808,91],[826,101],[848,119],[872,140],[900,162.5],[932,184.5],[968,206],[1004,222.5],[1042,234],[1080,238.6],[1118,236.6],[1156,226.4],[1192,207.6],[1224,181],[1252,147],[1276,108],[1294,64],[1303,30],[length,.1])
const ring=(r,a,s)=>[abs(abs(a)-90)<1e-6?0:r*cos(a*rad),r*sin(a*rad),s]

class Honker extends Rod{
 constructor(){super(place)}
 // A point may bring its own normal, which is where its outline goes.
 // While it has a TINT, every point gets a tone of its own and they run into each other.
 add(p,n,m,s){return super.add(p,p.n||n,this.tint?grey(this.tint(p,m))+m%1:m,s)}
 shade(tint,draw){this.tint=tint;draw();this.tint=null}
 skin(r,s){return this.panel((s,a)=>ring(r(s),a,s),[s,0],[1,0,0],both,.3)}
 // Flat paint and drawn lines on a flank.
 dab(on,l,v,lift=1.2,o){this.art(on,path(l,3),grey(v),lift,{cell:14,step:8,...o})}
 draw(on,l,w,v,lift=1.8,o){this.line(on,l,w,grey(v),{n:4,lift,...o})}
}
const thin=t=>min(1,5*t,5*(1-t)),angle=([x,y])=>Math.atan2(y,x)/rad

// The flare is painted in long bands. Each row holds the angles between them at one
// station: the back, a line of light, grey, white, silver, a dark band, another silver
// one, a darker band, then a strip with a line of light under it and the belly.
const edges=rail([18,58,48,37,25.5,5,-12,-25,-40.5,-47,-50],[74,60,48,35.5,25.5,5,-12,-25,-40.5,-47,-50],[100,62,49.5,36,21.8,2,-10,-26,-41,-48.4,-51.4],[200,61,52,38.5,22,-.2,-10.6,-27.5,-43,-49,-53],[300,62,55,40.5,23.5,-.6,-11,-30,-46,-53,-58],[400,64,57.5,41.5,25,-1,-11.6,-32,-49.5,-57,-61.5],[500,66,59,42,25.5,-1.4,-12,-33.5,-53.5,-59.5,-64],[600,68,59.5,41.4,24.5,-1.5,-13,-35,-58,-62,-67.5],[642,68.5,60,41,24,-1.5,-13,-35.4,-60,-62.6,-68.5])
const tones=[180,205,165,237,190,108,135,78,126,180,112],blurred=[180,205,165,104,104,104,108,82,80,92,112],worn=[118,120,90,102,118,88,85,76,82,100,84]
function flare(m){
 // Every band is cut into the same number of strips all the way along.
 const strips=[90,...edges(74),-90].flatMap((a,i,l)=>i<11?seq(Math.ceil((a-l[i+1])/7),(k,n=Math.ceil((a-l[i+1])/7))=>[i,k/n]):[])
 const row=s=>{const l=[90,...edges(s),-90];return [...strips.map(([i,k])=>lerp(l[i],l[i+1],k)),-90].map(a=>ring(brass(s),a,s))}
 const rows=[18,22,27,32.6,39,48,60,74,92,114,140,170,205,245,290,340,400,470,545,620,627.6,632]
 m.loft(rows.map(row),(j,i)=>{const s=rows[j],[b]=strips[i];return s<27?ink:grey(s<32?6:s<74?blurred[b]:s<620?tones[b]:s<627?worn[b]:6)},{out:([x,y])=>[x,y,0]})
 // The bands end short of the mouth in round tips, and light gathers behind the rim.
 const on=m.skin(brass,200)
 m.dab(on,[[75,35.5,1],[57,35],[54,28],[53,20],[54,16,1],[60,20],[66,24],[75,25.5,1]],230)
 m.dab(on,[[75,25.5,1],[66,24],[60,20],[54,16,1],[55,13],[60,9.5],[67,6.5],[75,4.8,1]],193)
 m.dab(on,[[75,-12,1],[66,-14],[60,-16],[58,-18],[60,-20.2],[66,-23],[75,-25.2,1]],133)
 m.dab(on,[[75,-40.6,1],[66,-41.6],[60,-44.6,1],[68,-46.2],[75,-47,1]],120)
 m.dab(on,[[33,62,1],[42,55],[52,49],[59,46,1],[52,40],[46,32],[45,24],[49,16],[51,11],[44,5],[38,-1],[33,-6,1],[33,28,1]],172,1.4)
 m.draw(on,[[35,62],[34.6,44],[34.6,20],[34.6,-6]],3.4,228,2,{taper:thin});m.draw(on,[[34.6,-10],[39,-28],[49,-44],[62,-50]],3,136,2,{taper:thin})
}

// The rolled rim, and the inside of the mouth behind it. The light comes from above,
// so the far wall catches it low down and to one side.
const inside=s=>brass(s)-5
function mouth(m){
 const wide=a=>(a+360)%360
 // The bead starts inside the brass, and there its outline turns down into it. That
 // closes the black line in the crease. No point lies in the middle of the horn, where
 // every normal is made a full one.
 const bead=[[24,228],[18,240.2],[14.6,241.4],[12,243.4],[8.6,246],[3.8,245.7],[.5,243.2],[-1.2,239.6],[-1.5,236],[-.4,232.8],[2,230.2],[5,229],[9,228]],turn=seq(65,i=>(i+.5)*5.625-90)
 const back=rail([0,182],[200,182],[250,142],[300,108],[345,112],[357,182],[360,182]),crest=rail([0,242],[190,240],[228,206],[300,206],[332,242],[360,242]),front=rail([0,193],[180,204],[270,200],[360,193]),lip=rail([0,188],[46,184],[72,128],[116,124],[150,188],[185,214],[214,243],[326,243],[346,188],[360,188])
 m.shade((p,j)=>j<3?6:(j<6?back:j<7?crest:j<10?front:lip)(wide(angle(p))),()=>m.loft(bead.map(([s,r],j)=>turn.slice(1).map(a=>{const p=ring(r,a,s);if(j<2)p.n=ring(j?.85:-.74,a,j?.53:.67);return p})),j=>j+1,{sides:once,loop:true}))
 // Round the wall from its top, by way of the far side: grey, then lighter low down.
 const wall=rail([0,85],[30,82],[60,82],[95,83],[125,86],[160,95],[182,103],[205,113],[235,119],[270,114],[300,108],[330,97],[360,85])
 const f=(s,a)=>ring(s<22?lerp(228,227,(s-9)/13):inside(s),a,s)
 const tube=(stations,tone)=>m.shade(tone,()=>m.stitch(stations.map(s=>turn.map(a=>m.add(f(s,a),[0,0,1],.5,1)))))
 tube([9,15,22,29,37,46,56,66,75],p=>wall(wide(angle(p))))
 tube([75,80],p=>66+8*cos((angle(p)+120)*rad));tube([80,86,100,113,127],()=>46);tube([127,146,167,190],()=>21);tube([190,218,250],()=>12);tube([250,330,430,560],()=>6)
 // It tapers off inside the bulb. A flat end would show through the brass wherever
 // it is seen edge on.
 m.loft([[.1,1000],[inside(560),560]].map(([r,s])=>turn.map(a=>ring(r,a,s))),grey(6)+.5,{sides:once,out:[0,0,-1]})
 const on=m.panel(f,[120,0],[-1,0,0],once,.3),dab=(l,v,k,o)=>m.dab(on,l,v,k,{cell:6,step:5,...o})
 m.shade(p=>{const a=wide(angle(p));return a<150?158:a<200?172:lerp(184,160,clamp((a-215)/75,0,1))},()=>dab([[28,137,1],[21,151],[14,161],[9.6,170],[9.4,190],[9.4,220],[9.4,250],[9.4,280],[12,292],[20,298],[28,311],[37,325],[50,332,1],[46,310],[44,290],[41,270],[39,250],[37.4,220],[36.4,200],[36,182],[35.4,166],[33,150]],0,1))
 m.shade(p=>{const a=wide(angle(p));return lerp(112,130,clamp((a>200?a-300:a+60)/40,0,1))},()=>dab([[9.4,293,1],[9.4,320],[9.4,350],[12,362],[22,368],[31,373],[41,386],[46,404,1],[54,390],[60,373],[61,360],[57.4,342],[50,332,1],[37,325],[28,311],[20,298]],0,1))
 // Two glints, and a fine line inside the lip that fades on the far side.
 dab([[21.6,243.4,1],[22.6,238.6],[25.6,233.4,1],[26.6,239]],250,2.4);dab([[30,203,1],[30.8,200],[33.4,197.6,1],[33.2,200.6]],232,2.4)
 m.draw(on,seq(45,i=>[11,215+i*6]),2.6,6,1.8,{taper:t=>min(1,5*t,5*(1-t))})
}

// Chrome between the brass and the rubber, striped with sky and ground.
const stripes=a=>a>59?232:a>48.6?30:a>41?178:a>20?250:a>-.2?182:a>-10.4?33:a>-26.6?160:a>-39?24:a>-54?146:a>-70?18:205
function ferrule(m){
 const near=a=>a>58?205:a>47?32:a>-1?250:a>-12?16:a>-30?235:a>-42?14:a>-55?176:84,glow=a=>a>-34?a>54?205:240:a>-50?168:246
 const angles=[90,80,70,59,48.6,41,30.5,20,10,-.2,-10.4,-18.5,-26.6,-39,-46.5,-54,-62,-70,-80,-90]
 const rows=[[632,61],[632.6,70],[633.2,75.4],[635,76.8],[641.6,77],[643,78.2],[645.4,78.2],[646.4,77],[670,77],[693.6,77],[697,77.6],[698,76]]
 m.loft(rows.map(([s,r])=>angles.map(a=>ring(r,a,s))),(j,i)=>{const a=(angles[i]+angles[i+1])/2;return grey(j<1||j>10?6:j<2?86:j<4?near(a):j<7?glow(a):j<9?stripes(a):a>-54?a>30?238:196:60)},{out:([x,y])=>[x,y,0]})
}

// The rubber: a neck with a black lip, then the bulb. A line of light runs along its
// back, down in front of the mould seam and forward again underneath.
const round=(from,to,n)=>seq(n+1,i=>lerp(from,to,i/n))
function rubber(m){
 const at=round(90,-90,36),lies=([x,y])=>[x,y,0]
 const collar=[697.6,699.4,703,706.6,711,720,740,758,772,784,794]
 m.loft(collar.map(s=>at.map(a=>ring(neck(s),a,s))),(j,i)=>{const a=(at[i]+at[i+1])/2,s=collar[j];return grey(s<706?6:a>-22.5?26:15)},{out:lies})
 const tail=[794,801,812,826,840,858,878,900,925,950,975,1000,1025,1050,1075,1100,1124,1146,1166,1184,1200,1215,1228,1240,1251,1261,1270,1278,1285,1291,1296,1300,1303,length]
 const dusk=rail([-90,15],[-24,15],[4,30],[34,34],[90,34])
 m.shade(p=>dusk(clamp(angle(p),-90,90)),()=>m.loft(tail.map(s=>at.map(a=>ring(bulb(s),a,s))),1,{out:lies}))

 const sleeve=m.skin(neck,750),on=m.skin(bulb,1000)
 // The neck, with a pinched fold where it swells into the bulb.
 m.dab(sleeve,[[712,90,1],[769,90,1],[769,74,1],[758,71.6],[740,69.4],[712,68.4,1]],60);m.dab(sleeve,[[712,49.6,1],[740,49.6],[758,51.4],[768,54,1],[772,43],[774,31,1],[745,30.6],[712,30,1]],67)
 m.dab(sleeve,[[712,43,1],[740,43.4],[762,44.4,1],[765,38],[763,32,1],[740,31],[712,30.4,1]],77,1.8);m.dab(sleeve,[[712,30,1],[745,30.6],[773,31,1],[776,14],[778,-1,1],[762,-5.4],[740,-11.6],[712,-16,1]],42)
 m.dab(sleeve,[[713,-42.6,1],[745,-43.4],[771,-42.6,1],[769,-58,1],[745,-59.6],[713,-58.6,1]],8);m.draw(sleeve,[[710.4,57],[710.4,44],[710.4,26],[710.4,5]],2.6,82,1.8,{taper:thin});m.draw(sleeve,[[710.4,5],[710.4,-20],[712,-40]],2,26,1.8,{taper:thin})
 m.dab(sleeve,[[783,-13,1],[779,-27],[772,-44],[767,-56],[766,-70],[770,-84],[776,-88,1],[793.6,-88,1],[793.6,-24,1]],3,1.6);m.dab(on,[[794.4,-24,1],[800,-46],[806,-58],[802,-62],[810,-76],[820,-88,1],[794.4,-88,1]],3,1.6)
 m.draw(on,[[795.4,90],[795,70],[794.6,44],[795,18]],4.4,3,2,{taper:t=>min(1,3*(1-t))})

 // Light on the flank, brightest round the reflection, and shade below it.
 const lit=rail([-37,29],[-10,31],[0,36],[15,42],[30,47],[45,49],[60,51],[72,54],[82,59])
 const light=[[803,24,1],[803,50],[804,70,1],[820,74],[845,78],[880,80.5],[920,80.5],[950,78],[975,74.4],[1000,69],[1030,62],[1062,54],[1086,44],[1104,34],[1120,22],[1132,9],[1139,-4],[1139,-13],[1136,-16.6,1],[1104,-20.4],[1064,-26],[1000,-32],[960,-34.6],[920,-36],[890,-36],[860,-34.4],[840,-30.4],[825,-25],[810,-19.4],[797,-14,1],[804,-11],[814,-9],[828,-7.3],[843,-6.4,1],[828,-4.8],[814,-1.8],[804,3],[798,9],[797,15]]
 m.shade(p=>lit(angle(p))+20*Math.exp(-(((p[2]-1032)/72)**2))*clamp((angle(p)-22)/26,0,1),()=>m.dab(on,light,0,1.2,{cell:12,step:6}))
 m.dab(on,[[801,-20,1],[806,-31,1],[830,-32.6],[872,-36.6,1],[842,-31.4],[818,-23.6]],23);m.dab(on,[[803,41.4,1],[803,47,1],[820,50],[841,50.4,1],[822,45.6]],74,1.8)
 m.shade(p=>lerp(12,7,clamp((-52-angle(p))/16,0,1)),()=>m.dab(on,[[806,-52,1],[860,-50],[920,-48],[980,-44],[1030,-40],[1084,-34,1],[1072,-47],[1050,-55],[1020,-62],[980,-68],[940,-71.6],[900,-74.4],[860,-75.4],[812,-75,1]],0,1.2))
 // The reflection.
 const gleam=rail([-1,54],[4,58],[12,72],[20,90],[30,100],[38,125],[45,131],[49,120],[55,102])
 m.shade(p=>gleam(angle(p)),()=>m.dab(on,[[990,53.4,1],[1010,54.4],[1038,52.6],[1064,47],[1089,36.6],[1108,25],[1119,14.6],[1118,8.6],[1108,4],[1094,.4,1],[1089,8],[1074,20],[1053,31.4],[1026,42]],0,2.2,{cell:7,step:4}))
 // The line of light and the seam behind it. It starts where the bulb is widest, or
 // the other flank's would show over the top.
 const seam=[[1038,79],[1064,72.6],[1092,64],[1116,53.6],[1134,42.6],[1146,30],[1152,16],[1153,1],[1151,-13],[1145,-27],[1133,-39.6],[1115,-51],[1088,-61.6],[1052,-71.4],[1030,-76]]
 m.shade(p=>{const a=angle(p);return a>40?70:a>0?lerp(58,70,a/40):a>-60?lerp(30,58,(a+60)/60):30},()=>m.draw(on,seam,6.4,0,2.4,{n:5,taper:t=>min(1,7*t,7*(1-t))*(1+.35*abs(2*t-1))}))
 m.dab(on,[[1012,-90,1],[990,-86.4],[960,-84],[900,-81.6],[850,-80],[800,-78,1],[800,-90,1]],30,1.8)
 m.draw(on,seam.slice(1,14).map(([s,a])=>[s+7.4,a]),4,3,2.6,{n:5,taper:t=>min(1,4*t,4*(1-t))})

 // The end of the bulb, from the drawing of the rear. X and Y run across it.
 const deep=r=>{let lo=1080,hi=length;for(let i=0;i<20;i++){const s=(lo+hi)/2;if(bulb(s)>r)lo=s;else hi=s}return lo}
 const end=m.panel((x,y)=>[x,y,deep(Math.hypot(x,y))],[5,5],[0,0,1],once,.5),stamp=(l,v,k,o)=>m.art(end,path(l,3),grey(v),k,{cell:14,...o})
 const disc=[[37,182],[96,168],[145,143],[182,106],[196,66],[198,20],[190,-26],[170,-74],[134,-112],[88,-136],[37,-144],[-29,-125],[-82,-91],[-121,-49],[-142,-10],[-142,36],[-128,80],[-99,116],[-58,150],[-16,174]]
 m.shade(([x,y])=>31+19*clamp((y-10)/110,0,1)+14*Math.exp(-((x-10)**2+(y-80)**2)/3600),()=>stamp([...disc,disc[0]],0,1.2))
 m.shade(([x,y])=>lerp(64,122,clamp((y-10)/90,0,1)),()=>stamp([[-45,9,1],[-61,27],[-70,55],[-67,88],[-52,122],[-29,151],[-4,167],[21,170],[42,163],[49,152],[34,141.6],[10,127],[-12.5,102],[-30.4,77],[-41,45],[-45,9,1]],0,2.4,{cell:8}))
}

function createHorn(){
 const shell=new Honker()
 flare(shell);mouth(shell);ferrule(shell);rubber(shell)
 return {name:'horn',shell:shell.finish(),wheels:[],paints,ink:[9.5*size,.0022],height:.3,half:[.3,length/2*size]}
}

return {createHorn}
})();
