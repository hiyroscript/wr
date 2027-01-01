'use strict'

modules.plane=(()=>{
const {seq,diff,cross,unit,lerp,blend,abs,min,max,sin,cos,tau,PI}=modules.mesh
const {run,along,clamp,both,once}=modules.bloom
const {rail,path}=modules.cloud
const {inset}=modules.raider
const {Rod,look,tips}=modules.hotrod

// The red jet. It has no wheels: a square intake for a nose, a long body with a
// black bubble on it, swept wings with turned up tips, a tall fin and one round
// nozzle. It is traced from side, front, rear and plan drawings: X from the
// centreline, Y above the road, S from nose to tail, all in pixels of the side
// drawing. Every tone is the drawings' own and flat.
const ink=0,white=1,pale=2,pearl=3,silver=4,steel=5,lead=6,blush=7,coral=8,scarlet=9,red=10,signal=11,cherry=12,crimson=13,blood=14,wine=15,maroon=16,soot=17,
 coal=18,pitch=19,glass=20,pane=21,sheen=22,glint=23,rib=24,groove=25,wire=26,jet=27
const paints=[
 [5,5,6],[250,250,250],[234,234,235],[208,207,206],[176,174,172],[146,145,142],[116,114,112],[255,148,130],[255,80,68],[255,38,30],[240,6,3],[219,3,1],[196,1,1],[171,2,2],[142,1,1],[104,2,2],[74,1,1],[38,40,39],
 [27,28,28],[15,15,16],[8,8,9],[33,34,34],[60,62,62],[176,178,178],[46,46,47],[18,18,19],[110,108,106],[2,2,3]
].map(c=>[...c,8])
const size=.0069,road=534,mid=900
const place=([x,y,s])=>[x*size,y*size,(mid-s)*size]
// The side drawing looks down by ten degrees, so whatever is nearer lies lower
// in it. The plan is a quarter larger than the side.
const dip=.1763,wide=1.2586
const aside=[([x,y,s])=>[s,y-x*dip],[1,dip,0]]
const L=l=>l.map(([s,y,c])=>[s,road-y,c]),P=l=>l.map(([x,y,c])=>[abs(y-937)/wide,610+(x-122)/wide,c])
const hard=l=>l.map(([x,y])=>[x,y,1])
// Lengths of a body are given as [s, x, y]: how far out it lies and how low in
// the side drawing, without the dip.
const edge=rows=>{const f=rail(...rows);return s=>{const [x,y]=f(s);return [x,road-y,s]}}

// The body in one skin. Eight ribs run from nose to tail: the ridge, the top,
// the edge of the top, the shoulder, the flank, its foot, the bilge and the keel.
const ribs=[
 [[619,0,407],[660,0,405.5],[700,0,404],[750,0,402],[800,0,398],[850,0,394],[900,0,390],[930,0,380],[950,0,368],[970,0,359.6],[990,0,356.6],[1010,0,359.4],[1050,0,365.4],[1100,0,368.4],[1157,0,365.6]],
 [[619,22,407.4],[660,22,406.2],[700,22,404.8],[750,21,403],[800,23,399.6],[850,24.5,397],[900,25.5,391],[930,25,384],[950,23.4,375],[970,20.6,366.6],[1000,17.6,362.6],[1050,15.6,368.8],[1100,14.6,371.4],[1157,14.6,369.8]],
 [[619,41.4,409.6],[660,42,408.8],[700,42,407.6],[750,41,406],[800,43,404],[850,43,401],[900,42,398],[950,38,390],[1000,32.4,380],[1050,29,382],[1100,27,382.4],[1157,26.6,381.6]],
 [[619,54.8,422],[660,55.6,421.4],[700,55.8,420.4],[750,55.8,418.6],[800,56,416],[850,55,413],[900,53,410],[950,49.4,405.6],[1000,43.6,401],[1050,37.6,398.6],[1100,32.6,397.4],[1157,30.6,396]],
 [[619,56.4,433],[660,57,433],[700,57.2,433],[750,57.6,432],[800,60,431],[850,62,430],[900,62.6,429],[950,61.6,427],[970,57,425.6],[988,51,424],[1022,46,418.6],[1050,40.6,413.4],[1100,33,408],[1157,29,407.6]],
 [[619,56.2,464],[660,57,464.6],[700,57,464.4],[750,57,462.4],[800,58,462],[850,58,461],[900,57,459],[950,52.6,455.6],[1000,44,446],[1050,35,433.6],[1100,28,423.6],[1157,22,416.6]],
 [[619,37,479.6],[660,38,480.4],[700,38.6,479.8],[750,40,478],[800,42,481],[850,42,481],[900,40,477.4],[950,36.4,469],[1000,30.6,458.4],[1050,24,446],[1100,18,431.4],[1157,12,422]],
 [[619,0,480.6],[660,0,481.2],[700,0,480.8],[750,0,479],[800,0,483],[850,0,483],[900,0,479.6],[950,0,471.6],[1000,0,461],[1050,0,448.4],[1100,0,433.6],[1157,0,424]]
].map(edge)
// The front of the intake leans back towards its foot.
const face=rail([400,614],[409,614],[422,617],[465,624],[480,618.6],[486,618.6]),nose=7.6
// How round it is between the ribs. The nose is square and the tail is not.
const round=rail([619,.1],[740,.16],[840,.6],[960,.9],[1157,1])
function hull(a,t){
 const s=max(a,619),p=ribs.map(f=>f(s)),x=clamp(t,0,1)*7,i=min(6,Math.floor(x)),q=blend(blend(p[i],p[i+1],x-i),run(p,t),round(s))
 return [q[0],q[1],s+(face(road-q[1])+nose-619)*max(0,1-(s-619)/46)]
}

function body(m){
 const ss=[619,624,630,638,648,660,680,700,720,742,760,780,800,820,840,860,880,900,920,940,955,970,985,1000,1015,1030,1045,1060,1080,1100,1120,1140,1157],ts=seq(29,i=>i/28)
 m.loft(ss.map(s=>ts.map(t=>hull(s,t))),(j,i)=>{
  const s=ss[j],k=Math.floor(i/4)
  if(k<2)return red
  if(k===2)return s<742?scarlet:s<960?i%4<1?red:crimson:i%4<2?red:signal
  if(k===3)return s<742?red:s<1000?blood:i%4<1?signal:crimson
  if(k===4)return s<742?i%4<1?red:crimson:s<1000?blood:i%4<1?blood:wine
  return k===5?s<1000?wine:maroon:maroon
 },{out:([x,y])=>[x,y-100,0]})
 const side=look(hull,[619,1157,54],[0,1,28],aside),from=look(hull,[619,1157,54],[0,.5,18],'plan'),plan={...from,at:(x,s,lift)=>{const [p,n]=from.at(x,s,lift);return x<.05?[[0,p[1],p[2]],n]:[p,n]}}
 const fill=(l,mat,k=.5,o)=>m.fill(side,L(path(l,3)),mat,k,{cell:5,step:5,...o}),draw=(l,w,mat=ink,k=1.1,o)=>m.stroke(side,L(l),w,mat,k,o)
 const deck=(l,mat,k=.5,o)=>m.fill(plan,P(path(l,3)),mat,k,{cell:7,step:14,...o}),rule=(l,w,mat=ink,k=1.1,o)=>m.stroke(plan,P(l),w,mat,k,o)
 // The white top of the nose around a red panel, which narrows to a line beside the bubble.
 deck([[128,937,1],[176,937,1],[176,958,1],[181,961.6],[192,963,1],[300,967.6],[352,971,1],[400,976.6],[352,972.6],[320,971.6],[300,971.4,1],[200,977],[128,982.6,1]],white,.7)
 deck([[166,937,1],[166,952],[169,958],[176,961.6],[186,963],[176,956,1],[174.6,937,1]],coral,.9);rule([[175,937],[175.2,950],[178,957.6],[186,961.8],[200,963.2],[300,967.8],[350,971]],1.7,ink,1.2,{taper:t=>min(1,3*(1-t)+.25)})
 deck([[300,937,1],[300,948],[306,956],[320,961.6],[340,967],[352,970,1],[344,957],[338,944],[336,937,1]],scarlet,.7);rule([[299.4,937],[300.6,947],[307,956],[322,962.6],[342,968],[360,972],[388,975.6]],1.4,maroon,1.1,{taper:t=>min(1,4*(1-t))})
 // The scoop behind the intake, and the lines and light around it.
 fill([[745,419,1],[728,431],[709,440.6,1],[709,452,1],[745,452,1]],crimson,.5);fill([[648,430.4,1],[668,427],[690,423.6],[716,421.6],[739,420.8,1],[728,428],[716,435.4],[709,439.6,1],[690,437],[668,433.6]],ink,.7)
 fill([[706,434.4,1],[712,428.4],[722,424.6],[734,422.4,1],[724,429],[714,435],[708,438.4,1]],coal,1);fill([[684,431,1],[700,430],[706,434.4,1],[707,438,1],[694,436]],pitch,1)
 draw([[650,432],[668,435.4],[690,439],[709,440.6],[728,430.6],[742,421.4]],1.5,coral,1,{taper:t=>min(1,6*t,8*(1-t))})
 draw([[620,421.6],[660,420.4],[700,418.6],[740,416.6],[790,415],[850,411.6],[910,407.6]],2.4,coral,.9,{taper:t=>min(1,20*t,3*(1-t))});draw([[624,443.4],[650,442.4],[680,441.4],[708,440]],1.9,coral,1)
 draw([[621,431],[636,430.8],[650,430.4]],1,maroon,1);draw([[741,407.4],[743.4,413],[742,419],[738,423]],1.4,maroon,1.2)
 draw([[639,441],[642,452],[645,466],[645.4,476],[644,486]],1,ink,1);draw([[710,442],[722,450],[740,458.4],[758,467.6],[776,476.6],[790,482]],1,ink,1.3)
 m.fill(side,L(seq(12,i=>[658.6+4*cos(tau*i/12),466+4*sin(tau*i/12)])),ink,.9,{cell:20})
 // A white blade runs along the flank into the root of the wing.
 fill([[687,460,1],[720,449.4],[760,440],[800,431.6],[850,425],[900,420],[933,416.4,1],[900,423],[860,431],[822,438.6,1],[812,441.6],[802,448],[799,457,1],[776,456],[740,458.2]],white,.8)
 fill([[687,460,1],[716,451.4],[744,446.4,1],[770,447.4],[800,449.6,1],[799,457,1],[776,456],[740,458.2]],pearl,1);fill([[752,447,1],[776,448],[800,450,1],[799,457,1],[776,456]],steel,1.2)
 // Its twin points forward from the tail.
 fill([[934,399.6,1],[985,386.4],[1030,376.4,1],[1066,386,1],[1010,390.6]],white,.8);fill([[985,392.4,1],[1000,386.6],[1030,376.4,1],[1040,379,1],[1012,387]],pale,1)
 // Light on the tail, and the shade under it.
 fill([[1032,376,1],[1060,371.6],[1124,373.6,1],[1124,379.4,1],[1090,382],[1067,385.6,1]],coral,.7);fill([[1133,369,1],[1149,368,1],[1150,378,1],[1134,379,1]],coral,.7)
 fill([[966,362.4,1],[1000,365.4],[1050,370,1],[1004,368],[968,366,1]],blush,.9)
 fill([[940,407,1],[1000,405.4],[1060,402.6],[1152,401,1],[1152,412,1],[1090,416],[1020,422],[960,424],[900,425,1]],blood,.7)
 fill([[920,420,1],[960,432],[1000,436],[1030,428,1],[1050,441,1],[1020,452],[980,462],[930,470],[880,474,1]],wine,.9);fill([[1000,420,1],[1040,430],[1056,444,1],[1100,434],[1154,420,1],[1154,412,1],[1060,412]],maroon,1.1)
 // The body swells out over the root of the wing.
 const brim=rail([822,438.6],[840,434.6],[860,430.6],[900,422.6],[933,416.6],[958,423.6],[986,435]),sill=main.top(m),ends=[...sill.at(66,100*((958-main.fore(66))/(main.aft(66)-main.fore(66)))**.5,.5)[0]]
 const swell=s=>{const a=side.at(s,road-brim(s),.3)[0],x=lerp(62,69,sin(PI*clamp((s-822)/150,0,1))),b=s>957?blend(ends,side.at(986,road-437,.3)[0],(s-957)/29):sill.at(x,100*clamp((s-main.fore(x))/(main.aft(x)-main.fore(x)),0,1)**.5,.5)[0],c=[lerp(a[0],b[0],.35),lerp(a[1],b[1],.72),s];return seq(7,i=>{const t=i/6;return blend(blend(a,c,t),blend(c,b,t),t)})}
 const sweep=seq(20,i=>822+i*164/19).map(swell);m.loft(sweep,(j,i)=>i<3?red+.5:j<9?scarlet+.5:cherry+.5,{out:[1,1,0]});m.wire(sweep.slice(1,-1).map(r=>r[6]),.6,blood);m.wire(sweep.slice(9).map(r=>[r[0][0]+.3,r[0][1],r[0][2]]),.5,maroon)
 // Shut lines round the tail.
 draw([[1121,369.4],[1126,376],[1128.4,387],[1128.6,399]],1.5,maroon,1.3);draw([[1147,367],[1150,376],[1151,388],[1150.4,400]],1.5,maroon,1.3);draw([[1099,417],[1097,427],[1092,434.6]],1,ink,1.4)
 draw([[980,370.4],[968,378],[950,388],[934,396]],1.2,maroon,1)
}

// The intake: a frame of bare metal that is white wherever it looks up, a red
// lip behind it and a dark duct.
function intake(m){
 const half=seq(8,k=>ribs[k](619)).map(([x,y])=>[x,y]),ring=[...half,...half.slice(1,7).reverse().map(([x,y])=>[-x,y])],n=ring.length
 const row=(d,k,q=0)=>(d?inset(ring,d):ring).map(([x,y])=>[x,y,lerp(face(road-y),621,q)+k])
 // Each side looks up, out or down.
 const way=i=>{const [a,b]=ring[i],[c,d]=ring[(i+1)%n],l=Math.hypot(c-a,d-b);return abs(c-a)/l*(b+d>2*(road-445)?1:-1)}
 const bow=w=>w>.5?white:w>-.3?pale:w>-.9?pearl:steel,lip=w=>w>.5?steel:w>.05?pearl:w>-.3?silver:white
 m.loft([row(0,nose+.4),row(-.6,nose-1),row(.6,2.4),row(3,0),row(6.4,.6),row(7.2,3.4),row(13.4,18,.5),row(15,20,.5),row(20,84,1),ring.map(()=>[0,90,720])],(j,i)=>{
  const w=way(i)
  return j<1?ink:j<3?bow(w):j<4?lip(w):j<5?ink:j<6?w>.5?blood:w>-.3?crimson:w>-.9?cherry:red:j<7?ink:j<8?w<-.3?soot:w<.3?pitch:jet:jet
 },{sides:once,loop:true})
 // The corners of the frame.
 for(const k of [2,3,5,6]){const [a,b]=[row(1,1.4),row(6.4,.2)].map(r=>r[k]);m.wire([a,blend(a,b,.5),b].map(p=>[p[0],p[1],p[2]-.5]),.5,lead)}
}

// The bubble and the hump behind it: half its width, the height of its foot and
// that of its crown.
const wideAt=rail([773,0],[774,6],[776,10],[779,13.6],[783,17.6],[788,21],[795,24],[805,26.6],[820,28.4],[840,29.8],[865,30.8],[890,31],[915,30.6],[935,29.4],[950,27],[965,23.6],[980,19.4],[995,13.6],[1006,7])
const footAt=rail([773,399.4],[800,398.4],[840,397],[870,395.2],[900,391],[920,386.4],[935,381.4],[950,375],[965,367.6],[980,362.4],[1006,360])
const topAt=rail([773,398.8],[776,396.4],[780,393],[790,386.4],[800,380.6],[820,370.6],[850,361],[880,356.2],[910,353.8],[940,353.2],[960,353.6],[985,356],[1006,360.4])
const bubble=(s,q)=>{const a=PI/2*clamp(q,-.2,1),b=road-footAt(s);return [max(0,wideAt(s)*cos(a)**.94),b+(footAt(s)-topAt(s))*sin(a),s]}
function canopy(m){
 const ss=[773,774,776,779,783,788,795,805,820,840,860,880,900,915,930,940,950,960,970,980,990,1000,1006],qs=[-.2,...seq(13,i=>i/12)]
 m.loft(ss.map(s=>qs.map(q=>bubble(s,q))),(j,i)=>ss[j]<920?ink:i>8?scarlet:i>4?red:crimson,{out:([x,y])=>[x,y-125,0]})
 const on=m.panel((s,q)=>bubble(s,q/50),[860,20],[1,1,0]),fill=(l,mat,k,o)=>m.fill(on,path(l,3),mat,k,{cell:8,step:8,...o}),draw=(l,w,mat,k,o)=>m.stroke(on,l,w,mat,k,o)
 fill([[944,50,1],[943.6,40],[942,30],[944,20],[950,15],[968,15,1],[966,8],[960,0],[930,-8,1],[850,-8,1],[850,0,1]],ink,.4);fill([[940,31,1],[942,20],[946,16],[966,16.6,1],[962,6],[952,0],[930,-6,1],[868,-6,1],[896,5],[918,13],[934,22]],soot,.8)
 fill([[775,0,1],[790,0],[868,-2,1],[896,6],[918,13],[932,22],[938,30],[940.6,40],[941,50,1],[850,50],[776,50,1]],glass,1)
 fill([[780,24,1],[800,28],[840,28],[880,25],[920,24],[932,29],[936,36],[938,43],[938.4,50,1],[850,50],[780,50,1]],pane,1.3);fill([[800,20,1],[850,19],[900,16],[926,20],[931,28],[900,24],[850,26],[806,27,1]],pitch,1.5)
 draw([[778,10],[784,22],[796,29],[820,34],[850,36.4],[880,37.6],[908,38.6]],2.6,glint,1.7,{taper:t=>min(1,7*t,3*(1-t))});draw([[776,3],[790,2.4],[820,1.6],[860,.8]],1.6,sheen,1.6,{taper:tips})
 // Light on the hump, and the line where it meets the glass.
 fill([[944.6,22,1],[956,20.6],[967,19.6,1],[966,28],[956,30],[944,31,1]],coral,.8)
 draw([[972,50],[971.6,40],[970,28],[967.6,16],[960,6]],1.5,maroon,1.1);draw([[966,8],[950,1],[930,-3],[905,-4]],1.6,coral,1.2,{taper:tips})
}

// A wing is given by its leading and trailing edge, its height and half its
// thickness. C runs from the one edge to the other.
const foil=rail([0,0],[.015,.34],[.05,.62],[.12,.86],[.26,1],[.5,.96],[.76,.66],[.94,.3],[1,.14])
function wing(fore,aft,level,thick,plan){
 const at=(x,c,k=1)=>{const a=fore(x),b=aft(x);return [x,level(x)+k*thick(x)*foil(c),lerp(a,b,c)]}
 return {at,fore,aft,top:m=>m.panel((x,c)=>at(x,clamp(c/100,0,1)**2),[(plan.in+plan.out)/2,50],[0,1,0]),
  // From the plan to the panel: how far out, and the same part of the way back.
  mark:l=>l.flatMap((p,i)=>i?seq(5,k=>[lerp(l[i-1][0],p[0],(k+1)/5),lerp(l[i-1][1],p[1],(k+1)/5)]):[p]).map(([u,v])=>{const x=clamp(abs(v-937)/wide,plan.in,plan.out),s=610+(u-122)/wide,a=plan.fore(x),b=plan.aft(x);return [x,100*clamp((s-a)/(b-a),0,1)**.5]})}
}
// The grid is finer towards the leading edge, where the skin turns the most.
const grid=100/12,cuts=seq(13,i=>(i/12)**2)
function skin(m,w,xs,paint,ends){
 m.loft(xs.map(x=>[...cuts.map(c=>w.at(x,c)),...cuts.slice(1,-1).reverse().map(c=>w.at(x,c,-1))]),(j,i)=>paint(xs[j],i<12?cuts[i]:cuts[23-i],i<12),{loop:true})
 if(ends)m.loft([0,1].map(k=>cuts.map(c=>{const a=w.at(xs.at(-1),c),b=w.at(xs.at(-1),c,-1);return blend(a,b,k)})),ends,{out:[1,0,0]})
}
const main=wing(rail([46,790],[56,799],[64,810],[74,825],[94,842.6],[141,868.6],[189,895],[213,908.6]),rail([46,957],[62,960],[206,984],[213,985]),rail([46,101],[213,97.4]),rail([46,10],[62,8.6],[120,6],[213,3.4]),
 {in:46,out:213,fore:rail([46,800],[56,809],[63,817],[74,831],[94,847],[141,878.6],[189,910],[213,925]),aft:rail([46,957],[62,960],[206,987],[213,988])})
const tail=wing(rail([26,996],[34,1006],[46,1021],[117,1137],[121,1146]),rail([26,1136],[121,1181]),rail([26,136],[121,144]),rail([26,4],[121,1.8]),
 {in:26,out:121,fore:rail([26,1004],[46,1027],[117,1131],[121,1138]),aft:rail([26,1132],[31,1135],[121,1169])})
function wings(m){
 const paint=(x,c,up)=>up?c<.7?red:cherry:c<.04?crimson:x>100?maroon:maroon
 skin(m,main,[46,54,62,70,80,94,110,130,150,170,190,205,213],paint)
 const on=main.top(m),fill=(l,mat,k=.5,o)=>m.fill(on,main.mark(path(l,2)),mat,k,{cell:14,step:grid,...o}),draw=(l,w,mat=ink,k=1,o)=>m.stroke(on,main.mark(path(l,2)),w,mat,k,{n:1,...o})
 // Red at the root in two tones, white outside it and a red flap behind.
 fill([[370,1012,1],[480,1012,1],[486,1040],[494,1066],[502,1099,1],[444,1066,1],[404,1052,1],[386,1030]],scarlet);fill([[370,1015,1],[406,1010,1],[418,1036],[434,1060],[404,1051,1],[386,1030]],coral,.7)
 fill([[502,1012,1],[516,1012,1],[524,1046],[534,1080],[550,1127,1],[536,1119,1],[524,1086],[512,1046]],cherry,.7)
 fill([[404,1051,1],[416,1051.6,1],[444,1066,1],[500,1099],[550,1127.6,1],[558,1158],[571,1188,1],[575,1208,1],[500,1208,1],[486,1178],[446,1117]],white,.8)
 fill([[514,1012,1],[566,1012,1],[578,1120],[597,1206,1],[577,1206,1],[566,1172],[550,1126],[534,1078]],signal,.7);fill([[546,1012,1],[566,1012,1],[578,1120],[597,1206,1],[588,1190],[572,1126],[558,1056]],crimson,.9)
 fill([[545,1196,1],[571,1186,1],[596,1182,1],[598,1208,1],[530,1208,1]],red,1);fill([[575,1194,1],[597,1196,1],[598,1208,1],[578,1208,1]],soot,1.2)
 for(const [l,w] of [[[[406,1012],[420,1036],[440,1064],[470,1110],[500,1158],[520,1190],[528,1196],[557,1192]],1.3],[[[514,1012],[524,1046],[534,1078],[550,1127],[564,1168],[576,1204]],1.9],[[[524,1057],[545,1058],[568,1058]],1.2],[[[550,1128],[564,1128],[580,1129]],1.5]])draw(l,w)
 draw([[444,1066],[500,1099.4],[550,1127.4]],1,maroon,1.1);draw([[538,1066],[530,1040],[524,1016]],2.6,coral,1.1,{taper:tips});draw([[556,1122],[548,1096],[540,1070]],2.6,coral,1.1,{taper:tips});draw([[392,1017],[406,1034],[422,1056]],2,blush,1.1,{taper:tips})
}
// The tips turn up and lean out a little. They are white with a red panel on the
// outside. Inside, the edge behind the red is black.
function winglets(m){
 const leaf=(s,y,k)=>{const t=(y-93)/46;return [213+13*t+k,y,s]},outline=[[904,91],[984,91],[1020,137],[960,138]],pull=1.6
 const ring=(d,k)=>inset(outline,d).map(([s,y])=>leaf(s,y,k))
 m.prism([ring(pull,3),ring(0,1.4),ring(0,-1.4),ring(pull,-3)],(j,i)=>i===0?steel:i===1?silver:i===2?white:pale,{ends:[silver,white]})
 const out=m.panel((s,y)=>leaf(s,y,3),[960,110],[1,0,0]),inn=m.panel((s,y)=>leaf(s,y,-3),[960,110],[-1,0,0]),f={cell:40}
 const y=v=>93+(498-v)/47*43,O=l=>l.map(([s,v])=>[s,y(v)])
 m.fill(out,O([[905,497],[984,497.6],[982,492.6],[914,493]]),steel,.3,f);m.fill(out,O([[905,497],[914,493],[954,457],[950,452]]),pale,.3,f);m.fill(out,O([[950,452],[1013,452],[992,456.6],[954,457]]),pearl,.3,f)
 m.fill(out,O([[912,492],[966,491.4],[991,456.6],[954,457.4]]),blood,.6,f);m.stroke(out,O([[921,491],[945,467],[960,458]]),1.2,maroon,.9,{n:1});m.stroke(out,O([[912,492],[966,491.4],[991,456.6],[954,457.4],[912,492]]),1,maroon,.8,{n:1})
 m.fill(inn,[[924,94],[966,94],[1002,134.4],[966,134.4]],crimson,.3,f);m.fill(inn,[[924,94],[944,94],[984,134.4],[966,134.4]],red,.5,f);m.fill(inn,[[962,93],[982,93],[1017,135.6],[997,135.6]],soot,.6,f);m.stroke(inn,[[962,93],[997,135.6]],1.2,ink,.8,{n:1})
}
function tailplanes(m){
 skin(m,tail,[26,34,46,60,76,92,106,117,121],(x,c,up)=>up?c<.5?red:cherry:maroon,white)
 const on=tail.top(m),fill=(l,mat,k=.5,o)=>m.fill(on,tail.mark(path(l,2)),mat,k,{cell:12,step:grid,...o}),draw=(l,w,mat=ink,k=.9,o)=>m.stroke(on,tail.mark(l),w,mat,k,{n:1,...o})
 fill([[620,890,1],[712,890,1],[742,870],[772,848,1],[706,855,1],[690,846,1],[646,876]],scarlet);fill([[752,896,1],[796,896,1],[816,832,1],[784,841,1]],crimson,.7)
 fill([[690,846,1],[708,855,1],[760,844],[812,833,1],[836,784,1],[766,784,1],[726,814]],white,.8);fill([[812,833,1],[772,842,1],[790,814],[808,796],[820,784,1],[836,784,1]],pale,1)
 draw([[657,890],[690,864],[740,830],[786,796],[808,793]],1.2);draw([[757,896],[770,870],[788,834],[807,798]],1.2);draw([[706,855],[760,844.4],[804,834.4]],1,maroon)
 m.tube([[44,138,1020,1.2],[39,138.6,1050,1.6],[34.6,138.6,1090,1.6],[31.4,137.6,1138,1.2]],maroon+.5,{n:6,k:3})
}

// The fin: the edges of each level and half its thickness.
const finRows=[[372,972,1151,9.6],[365,979,1148.6,9.4],[358,989.6,1145.6,9],[350,1005,1142.6,8.4],[343.4,1020,1140.4,7.8],[337,1028,1138.4,7.4],[330,1032.6,1136.2,7],[322,1036.4,1133.6,6.7],[300.6,1044.8,1127,5.8],[278,1053.4,1120.4,5],[264,1059.2,1116.2,4.4],[255,1063.4,1113.6,4],[251.8,1066.4,1112.4,3],[250.4,1071,1109.4,.8]]
const fore=rail(...finRows.slice().reverse().map(([y,a])=>[y,a])),aft=rail(...finRows.slice().reverse().map(([y,,b])=>[y,b])),thick=rail(...finRows.slice().reverse().map(([y,,,t])=>[y,t]))
const blade=rail([0,0],[.02,.3],[.07,.56],[.16,.82],[.32,1],[.6,1],[.85,.78],[1,.5])
const fin=(s,y)=>{const a=fore(y),b=aft(y);return [thick(y)*blade(clamp((s-a)/(b-a),0,1)),road-y,clamp(s,a,b)]}
function rudder(m){
 const ys=finRows.map(r=>r[0]).flatMap((y,i,l)=>i?[(y+l[i-1])/2,y]:[y]),cs=[0,.02,.07,.16,.32,.46,.6,.74,.85,.93,1]
 m.loft(ys.map(y=>[...cs.map(c=>fin(lerp(fore(y),aft(y),c),y)),[0,road-y,aft(y)+.6]]),(j,i)=>ys[j]>356?coal:i>9?ys[j]<301&&ys[j+1]>263?white:signal:cherry,{out:[1,0,-.01]})
 m.loft([ys.at(-1),ys.at(-1)+.01].map((y,k)=>cs.map(c=>{const p=fin(lerp(fore(y),aft(y),c),y);return k?[0,p[1],p[2]]:p})),scarlet,{out:[0,1,0]})
 const on=m.panel((s,y)=>fin(s,road-y),[1090,road-310],[1,0,0]),fill=(l,mat,k=.5,o)=>m.fill(on,L(path(l,3)),mat,k,{cell:9,...o}),draw=(l,w,mat=ink,k=1,o)=>m.stroke(on,L(l),w,mat,k,o)
 fill([[985,362,1],[1000,353.6],[1021,344,1],[1041,352.4,1],[1046,355.6],[1060,356],[1143,354,1],[1146,363,1],[1149,370,1],[985,370,1]],coal,.5);fill([[990,357.6,1],[1004,350.6],[1022,343.4,1],[1014,350],[1000,356],[992,359,1]],rib,.8)
 fill([[1022,343.6,1],[1029,337],[1034,333.6],[1050,320],[1082,292.4],[1114,265,1],[1124,257,1],[1136,296,1],[1126,301,1],[1103,314],[1060,337.6],[1041,352.4,1]],white,.6);fill([[1035,347.6,1],[1060,319],[1086,297],[1098,290,1],[1103,314,1],[1060,337.6],[1041,352.4,1]],pale,.8)
 fill([[1033.6,333,1],[1046,301],[1066,253,1],[1072,253,1],[1058,294],[1042,327,1]],scarlet,.6);fill([[1034,332,1],[1046,301],[1064,255,1],[1067,253,1],[1050,301],[1037,330,1]],coral,.8)
 draw([[1112,258.6],[1101,258.6],[1096,262],[1097.6,276],[1103,312],[1107,336],[1111,347],[1119,356],[1128,365]],1.3,ink,1);draw([[1061,261.6],[1072,258.6],[1090,258.4]],1,blood,.9)
 m.wire([[0,road-251,1068],[0,road-249.8,1085],[0,road-250.6,1108]],1,coral,{sides:once})
}

// The nozzle: a collar, a ribbed sleeve and the duct inside it.
function nozzle(m){
 const axis=road-393.6,n=48,rows=[[1152,29,ink],[1157,28.4,pitch],[1158.6,25.6,wire],[1160,25.4,groove],[1163.4,25.6,groove],[1164.6,27.6,wire],[1165.6,28,groove],[1168.6,28.6,0],[1181,28.6,1],[1186.4,27.4,pitch],[1190,25,rib],[1191,22.6,rib],[1189.6,20,2],[1181,18.4,groove],[1180,12.6,rib],[1178.6,11.6,jet],[1172,11,jet],[1171,.1,jet]]
 m.turn((r,a,d)=>[r*cos(a),axis+r*sin(a),d],rows.map(([s,r])=>[s,r]),rows.slice(0,-1).map(([,,t])=>t===0?a=>Math.floor(a/tau*n)%2?rib:groove:t===1?a=>Math.floor(a/tau*n)%2?soot:pitch:t===2?a=>Math.floor(a/tau*n)%4<2?rib:pitch:t),{n,sides:once})
}

// It keeps as low as the clock car, LOW metres below where the drawings have it over the road.
const low=.15
function settled(part){
 const {data,indices}=part.finish()
 for(let i=1;i<data.length;i+=7)data[i]-=low
 return {data,indices}
}
function createPlane(){
 const shell=new Rod(place),front=new Rod(place),stern=new Rod(place),lid=new Rod(place),under=new Rod(place)
 body(shell);intake(front);canopy(lid);wings(under);winglets(under);tailplanes(stern);rudder(stern);nozzle(stern)
 // The air under it, as half its width at points from tail to nose.
 const hover=[[.2,-1.6],[.4,-1.2],[.9,-.5],[1,0],[.8,.4],[.4,1],[.4,1.8]]
 return {name:'red jet plane',shell:settled(shell),nose:settled(front),tail:settled(stern),hood:settled(lid),belly:settled(under),wheels:[],hover,paints,ink:[.025,.004],pipes:[[0,(road-393.6)*size-low,(mid-1190)*size,1.3]],jet:['#ff3a1c','#ffb04a','#fff6dc'],height:(road-250)*size-low,open:true,half:[1.58,2.02],shade:[[.46,2],[1.52,.46,-.24]],streaks:['#ff2a1f','#ffffff'],ultimate:'flight'}
}

return {createPlane}
})();
