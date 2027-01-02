'use strict'
modules.scenery=(()=>{
function random(seed){
 return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
function poly(g,color,...a){
 g.beginPath();g.fillStyle=color
 for(let i=0;i<a.length;i+=2)g.lineTo(a[i],a[i+1])
 g.closePath();g.fill()
}
const surface=(w,h)=>{
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
// Texture atlas for the track, buildings, signs and water. Gutters prevent
// distant mip levels from pulling in the colour of neighbouring materials.
function paintAsphalt(desert,decorate){
 const atlas=surface(2048,2048),g=atlas.getContext('2d'),rng=random(7832),tiles={}
 const rect=(col,x,y,w,h)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
 function tile(id,x,y,w,h,fn){
  g.save();g.translate(x,y)
  g.beginPath();g.rect(0,0,w,h);g.clip()
  fn(w,h)
  g.restore();tiles[id]=[x+3,y+3,x+w-3,y+h-3]
 }
 const grad=(a,b,h)=>{
  const m=g.createLinearGradient(0,0,0,h);m.addColorStop(0,a);m.addColorStop(1,b);return m
 }
 for(let i=0;i<3;i++)tile(['road','grid','under'][i],0,i*512,1024,512,(w,h)=>{
  const dark=i===2
  rect(dark?'#392830':desert?'#494550':'#484857',0,0,w,h)
  for(let j=0;j<1250;j++){
   rect(j%2?'#1411230a':'#bbb4e207',rng()*w,0,1+rng()*2,h)
  }
  for(const lane of [210,326,441,583,698,814]){
   for(let j=0;j<100;j++)rect('#14112808',lane+(rng()+rng()-1)*48,0,5,h)
  }
  const pixels=g.getImageData(0,i*512,w,h)
  for(let j=0;j<pixels.data.length;j+=4){
   const amt=(rng()+rng()-1)*15
   for(let k=0;k<3;k++)pixels.data[j+k]+=amt
  }
  g.putImageData(pixels,0,i*512)
  for(let s of [0,1]){
   g.save()
   if(s){g.translate(w,0);g.scale(-1,1)}
   rect(dark?'#825138':'#292939',0,0,111,h)
   rect('#131223',42,0,64,h)
   for(let j=0;j<4;j++){
    rect(j%2?'#fff6eb':'#f01e39',45,j*128,54,128)
    rect('#33132742',45,j*128+125,54,3)
   }
   rect('#fff7ed',107,0,9,h)
   rect('#23152638',98,0,4,h)
   const shade=g.createLinearGradient(0,0,154,0)
   shade.addColorStop(0,dark?'#ffa62f82':'#0a0d2988');shade.addColorStop(1,dark?'#ff7e1800':'#19183400')
   rect(shade,0,0,155,h)
   g.restore()
  }
  if(!desert)rect('#ececf591',507,127,10,246)
  if(i===1){
   if(desert)rect('#180f326b',0,58,w,100)
   for(let j=0;j<3;j++)for(let k=0;k<24;k++)rect((j+k)%2?'#141625':'#fffafa',116+k*33,198+j*39,33,39)
  }
 })
 if(decorate){decorate({tile,g,rect,grad,rng,atlas});return {atlas,tiles}}
 if(desert){
  // The shadow beneath the stone arch follows the same tarmac and kerbs.
  tile('arch',0,1536,1024,512,(w,h)=>{
   g.drawImage(atlas,0,0,w,h,0,0,w,h)
   poly(g,'#25102f73',0,21,276,58,560,40,774,69,w,58,w,403,920,387,672,426,404,392,168,432,0,413)
  })
  return {atlas,tiles}
 }
 tile('gate',0,1536,1024,144,(w,h)=>{
  rect('#090b18',0,0,w,h)
  rect(grad('#394361','#101124',h),6,6,w-12,h-12)
  rect('#fd2344',0,h-15,w,10)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2===0){
   for(let pos of [32,916])rect('#ffffff',pos+j*19-i*3,30+i*20,19,20)
  }
  // Vector lettering stays legible before the page fonts have loaded.
  const glyphs={
   C:[[38,6,31,0,9,0,0,10,0,58,9,68,33,68,39,60]],
   I:[[10,0,10,68]],
   T:[[0,0,40,0],[20,0,20,68]],
   Y:[[0,0,20,32,40,0],[20,32,20,68]],
   G:[[39,7,32,0,9,0,0,10,0,58,10,68,38,68,38,39,25,39]],
   R:[[0,68,0,0,29,0,39,9,39,28,31,36,0,36],[20,36,40,68]],
   A:[[0,68,17,0,25,0,42,68],[7,47,36,47]],
   N:[[0,68,0,0,39,68,39,0]],
   D:[[0,68,0,0,27,0,40,13,40,55,27,68,0,68]],
   P:[[0,68,0,0,30,0,39,9,39,29,30,38,0,38]],
   X:[[0,0,40,68],[40,0,0,68]]
  }
  g.translate(145,33);g.transform(.943,0,-.18,1,0,0)
  g.strokeStyle='white';g.lineWidth=14;g.lineCap='square';g.lineJoin='round'
  for(const c of 'CITY GRAND PRIX'){
   for(let line of glyphs[c]||[]){
    g.beginPath()
    for(let j=0;j<line.length;j+=2)g.lineTo(line[j],line[j+1])
    g.stroke()
   }
   g.translate(c===' '?26:c==='I'?38:63,0)
  }
 })
 tile('banner',0,1680,160,368,(w,h)=>{
  rect('#ff273d',0,0,w,h)
  poly(g,'#920f42',0,92,w,0,w,61,0,153)
  poly(g,'#ffce25',0,0,w,0,0,97)
  poly(g,'#99133a',0,h,w,h-146,w,h)
  poly(g,'#ffd828',0,h,w,h-85,w,h-44,85,h)
  poly(g,'#ffe339',16,218,41,170,138,128,96,212,48,247,96,169)
  poly(g,'white',20,218,83,184,64,209)
 })
 const blues=[['#135087','#6ddcf8','#071f40'],['#2b3763','#549ddb','#141831'],['#379bcd','#a9efff','#153763'],['#45365e','#829ce3','#211e40']]
 for(let i=0;i<8;i++)tile('glass'+i,1024+(i%4)*256,512*(i>>2),256,512,(w,h)=>{
  const [a,b,c]=blues[i%4]
  rect(c,0,0,w,h)
  rect(grad(b,a,h),6,6,w-12,h-12)
  for(let x=0;x<8;x++){
   rect(x%3?'#ffffff19':'#0f174536',x*32,0,30,h)
   for(let y=0;y<h;y+=32){
    let r=rng()
    if(r<.17)rect(r<.07?'#ffecb3':'#caf6ff93',x*32+4,y+10,25,13)
   }
  }
  poly(g,'#dbfbff38',0,190,w,20,w,75,0,246)
  poly(g,'#dbfbff38',0,268,w,95,w,111,0,285)
  for(let x=0;x<=w;x+=32){
   rect(c,x-2,0,3,h);rect('#ace8ff85',x+1,0,1,h)
  }
  for(let y=0;y<=h;y+=32){
   rect(c,0,y-4,w,6);rect('#cbe6ff8f',0,y+2,w,2)
   if(i>3&&y%128===0){rect(c,0,y-10,w,16);rect('#e1eafa',0,y-10,w,9)}
  }
  rect(c,0,0,w,7);rect(c,0,0,7,h);rect(c,w-7,0,7,h)
  rect('#cdf6ff',9,8,3,h-8)
 })
 tile('water',1024,1024,512,512,(w,h)=>{
  rect('#2085c6',0,0,w,h)
  for(let i=0;i<42;i++)rect(i%2?'#3eabec46':'#16276a36',rng()*w,0,6+rng()*44,h)
  for(let i=0;i<1300;i++)rect(i%7?'#66cbff77':'#dcffffdf',rng()*512,rng()*512,rng()*46,1+rng()*3)
 })
 for(let i=0;i<2;i++)tile('turn'+i,1536+i*256,1024,256,256,(w,h)=>{
  rect('#0c1022',0,0,w,h)
  if(!i){g.translate(w,0);g.scale(-1,1)}
  g.shadowColor='#ff8b1c';g.shadowBlur=28
  for(let j=0;j<2;j++)poly(g,'#ffdf3a',38,25,125,25,213,128,125,231,38,231,126,128)
 })
 tile('lamp',1536,1280,512,256,(w,h)=>{
  rect(grad('#3d2929','#ff962f',h),0,0,w,h)
  rect('#ffcb49',0,166,w,78);rect('#fff8ce',0,181,w,54)
 })
 tile('mural',1024,1536,512,512,(w,h)=>{
  rect(grad('#3c2dc0','#eb2692',512),0,0,w,h)
  for(let i=0;i<5;i++){
   const y=259+i*81
   poly(g,['#64eeff','#fff7ee','#ff2168','#ffd642','#ff6534'][i],0,y,512,y-357,512,y-307,0,y+81)
  }
  poly(g,'#fff',95,80,176,108,257,68,164,151)
 })
 tile('barrier',1536,1536,512,128,(w,h)=>{
  rect('#182037',0,0,w,h);rect('#fff6f3',0,7,w,8)
  rect(grad('#8594ac','#ccd6e5',h),0,15,w,95);rect('#363952',0,107,w,7)
  rect('#555773',0,0,6,h);rect('#ef2141',0,21,w,21)
  for(let x=42;x<512;x+=128)rect('#646b85',x,72,7,8)
 })
 tile('ad',1536,1664,512,256,(w,h)=>{
  rect(grad('#50134c','#ff3042',h),0,0,w,h)
  poly(g,'#ffbc22',0,0,205,0,0,148)
  poly(g,'#cf1448',0,239,512,0,512,85,182,h,0,h)
  g.strokeStyle='#fff';g.lineWidth=7;g.shadowColor='#ff4646';g.shadowBlur=12
  g.beginPath()
  g.moveTo(119,167);g.lineTo(128,142);g.lineTo(193,125);g.quadraticCurveTo(260,61,336,123);g.lineTo(391,124);g.lineTo(367,167);g.closePath();g.stroke()
  for(let x of [175,324]){g.beginPath();g.arc(x,167,23,0,Math.PI*2);g.fillStyle='#ce1b51';g.fill();g.stroke()}
 })
 return {atlas,tiles}
}

// Kumo's pearly road has long wind streaks, soft blue shadows at the
// edges and a dark pinstripe around each red-and-white kerb.
function paintClouds(){
 const atlas=surface(2048,2048),g=atlas.getContext('2d'),tiles={}
 function ribbon(name,x,grid){
  g.save();g.translate(x,0)
  const grad=g.createLinearGradient(0,0,1024,0)
  for(const [at,c] of [[0,'#839fe3'],[.13,'#cad9ff'],[.3,'#e7ecff'],[.53,'#fff9f7'],[.8,'#ecedff'],[1,'#8da8e9']])grad.addColorStop(at,c)
  g.fillStyle=grad;g.fillRect(0,0,1024,1536)
  const rng=random(35)
  for(let i=0;i<64;i++){
   const a=100+rng()*824,y=rng()*1536,h=160+rng()*900,w=2+rng()*32
   g.fillStyle=['#ffffff9e','#b9ceff73','#fff9f995','#98aee635'][i%4]
   for(const offset of [-1536,0]){
    const b=y+offset
    g.beginPath();g.moveTo(a,b);g.bezierCurveTo(a+w,b+.2*h,a-w*.5,b+.65*h,a,b+h)
    g.bezierCurveTo(a+w*.3,b+.65*h,a+w*1.5,b+h*.25,a,b);g.fill()
   }
  }
  for(const side of [0,1]){
   g.save()
   if(side){g.translate(1024,0);g.scale(-1,1)}
   g.fillStyle='#253253';g.fillRect(0,0,110,1536)
   for(let i=0;i<12;i++){
    g.fillStyle=i%2?'#ff354c':'#fff9f5';g.fillRect(14,i*128,89,128)
    g.fillStyle='#3d245640';g.fillRect(14,i*128,22,128)
   }
   g.fillStyle='#ffffff';g.fillRect(113,0,6,1536)
   g.restore()
  }
  if(grid)for(let i=0;i<20;i++)for(let j=0;j<3;j++){
   g.fillStyle=(i+j)%2?'#19172d':'#fff';g.fillRect(112+40*i,708+40*j,40,40)
  }
  g.restore()
  g.drawImage(atlas,x,0,1024,64,x,1536,1024,64)
  tiles[name]=[x+4,1,x+1020,1535]
 }
 ribbon('road',0,false)
 ribbon('grid',1024,true)
 return {tiles,atlas}
}
function makeSky(){
 const canvas=surface(2048,768),g=canvas.getContext('2d'),rng=random(147)
 const sky=g.createLinearGradient(0,0,0,740)
 sky.addColorStop(0,'#1556d3');sky.addColorStop(.52,'#2688fb');sky.addColorStop(.88,'#72c4ff');sky.addColorStop(1,'#bbe2ff')
 g.fillStyle=sky;g.fillRect(0,0,2048,768)
 for(let k=0;k<17;k++){
  const x=rng()*2048,y=320+rng()*392,r=12+rng()*42
  const puffs=Array.from({length:7},(_,i)=>[x+(i-3)*r*1.05,r*(1.24-Math.abs(i-3)*.28)*(.58+rng()*.5)])
  for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
   g.fillStyle=j?'#bbdfff':'#fcfdff'
   g.beginPath()
   for(let [cx,b] of puffs){
    const a=cx+i*2048
    g.moveTo(a+b*1.74,y);g.ellipse(a,y,b*1.74,b*(j?.95:1.26),0,Math.PI,2*Math.PI)
   }
   g.fill()
  }
 }
 return canvas
}

return {paintAsphalt,paintClouds,random,poly,makeSky}
})();
