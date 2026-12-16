import {createCanvas} from '@napi-rs/canvas'
let {sin,cos,PI,abs,pow,max,min,exp,floor}=Math
let seed=5138,rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rr=(a,b)=>a+(b-a)*rnd()
function ink(c,col,wd){c.lineWidth=wd;c.strokeStyle=col;c.stroke()}
function line(c,p,col,w=1){
 c.beginPath()
 for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1])
 ink(c,col,w)
}
function star(c,x,y,r,n,col,aspect=1,little=false){
 c.beginPath()
 for(let j=0;j<2*n;j++){let t=j*PI/n,k=j%2?r*.192:(n===8&&j%4?r*.64:r);c.lineTo(x+sin(t)*k*aspect,y-cos(t)*k)}
 c.closePath()
 if(!little){c.shadowColor='#080c22';c.shadowBlur=2;c.shadowOffsetY=1.6}
 c.fillStyle=col;c.fill();c.shadowColor='transparent'
 if(!little) {c.beginPath();c.arc(x,y,r*.155,0,2*PI);c.fillStyle='#ffde90';c.fill()}
}
let gold='#c69454',glow='#f8d999',brass='#a87136',dark='#15101a'
function decor(c,W,H,{x=0,y=0,w=W,h=52,n=16,slim=false}={}){
 c.save();c.translate(x,y);let r=h/2
 let fill=(y,w,col)=>{c.fillStyle=col;c.fillRect(0,y,W,w)}
 fill(0,h,dark);fill(h*.04,h*.92,'#633c25');fill(h*.067,h*.86,'#201e2a')
 for(let f of [1,-1]){
 let j=f==1?.11:.89
 fill(h*j-2.7,5.4,brass);fill(h*j-1.6,2,gold);fill(h*j-1.7,1,glow)
 fill(h*(j+f*.115),1.4,'#a97b40')
 }
 for(let k=0;k<=n;k++){
 let step=w/n,a=k*step
 let d=step*.5
 let p=[a-d,r,a,r*.36,a+d,r,a,r*1.64,a-d,r]
 line(c,p,'#50331f',4);line(c,p,gold,2);line(c,p,glow,.65)
 if(!slim)star(c,a,r,r*.44,4,glow,.75,true)
 else {c.fillStyle=glow;c.beginPath();c.arc(a,r,1.3,0,PI*2);c.fill()}
 }
 c.restore()
}
function thread(c,x,y,W,t,light=false){
 let spec=light?['#20121d','#744226','#b27f3e','#ffe6ab','#c98e4c','#80502a','#341819']:['#0b0c13','#1e2133','#52485a','#847678','#2b262d','#0d0f18']
 let g=c.createLinearGradient(0,y,0,y+t)
 spec.forEach((v,i)=>g.addColorStop(i/(spec.length-1),v))
 c.fillStyle=g;c.fillRect(x,y,W,t)
}
function paint(kind){
 const W=kind==='leather'?256:kind==='placket'?1024:kind==='hat'?512:1024
 const H=kind==='leather'?256:kind==='placket'?128:kind==='mantle'?512:kind==='trim'?128:kind==='sleeve'?512:kind==='plain'?256:1024
 const cv=createCanvas(W,H),c=cv.getContext('2d')
 const wash=(a,b,colors)=>{let g=c.createLinearGradient(0,a,0,b);colors.forEach(([f,v])=>g.addColorStop(f,v));c.fillStyle=g;c.fillRect(0,a,W,b-a)}
 if(kind==='coat'){
 wash(0,H,[[0,'#1b192a'],[.11,'#302f52'],[.24,'#33355c'],[.44,'#282846'],[.56,'#1e2139'],[.67,'#292e56'],[.82,'#1b1a2e'],[1,'#141221']])
 }else if(kind==='hat'){
 wash(0,H,[[0,'#201d30'],[.125,'#33375c'],[.33,'#2c315d'],[.7,'#36395f'],[.89,'#373957'],[1,'#1d1b32']])
 }else if(kind==='mantle'){
 wash(0,H,[[0,'#28203a'],[.18,'#252440'],[.45,'#2d3560'],[.82,'#242846'],[1,'#191a28']])
 }else if(kind==='leather'){
 wash(0,H,[[0,'#21161a'],[.12,'#543625'],[.42,'#4e2e23'],[.8,'#593824'],[1,'#201313']])
 }else if(kind==='plain')wash(0,H,[[0,'#26242f'],[.3,'#493f4a'],[.57,'#433844'],[1,'#201622']])
 else wash(0,H,[[0,'#17192a'],[.38,'#26294b'],[.72,'#393963'],[1,'#201e30']])
 // Faserrichtung, Nähte und fleckige Färbung
 if(kind!=='leather'&&kind!=='trim'&&kind!=='plain'&&kind!=='placket'){
 let folds=kind==='coat'?22:kind==='hat'?11:kind==='mantle'?27:13
 for(let k=0;k<folds;k++){
 let x=W*(k+.41)/folds,t=rr(-2,2),u=rr(-1,1)
 for(let y=0;y<H;y++){
 let a=y/H,d=.29+.43*cos(a*6+t),m=.5+sin(a*14.6+t)*.08
 let xx=x+.33*W/folds*sin(t+a*5.2)+u*4*sin(a*13)
 let w=(W/folds)*(.42+.15*cos(y/H*7+t))
 let grad=c.createLinearGradient(xx-w,0,xx+w,0)
 grad.addColorStop(0,'#08061600');grad.addColorStop(m-.19,'rgba(5,5,15,'+(.16+d*.29)+')')
 grad.addColorStop(m,'rgba(4,4,14,'+(.24+d*.21)+')')
 grad.addColorStop(m+.26,'rgba(189,164,203,'+(.059+.04*d)+')')
 grad.addColorStop(1,'#a5bacd00');c.fillStyle=grad;c.fillRect(xx-w,y,w*2,1)
 }
 }
 }
 if(kind==='leather'){
 for(let i=0;i<790;i++){let x=rnd()*W,y=rnd()*H;line(c,[x,y,x+rr(-8,8),y+rr(-9,9)],rnd()>.5?'#ffcd8b16':'#08041529',rr(.4,1.6))}
 for(let y of [6,H-22]){
 thread(c,0,y,W,14)
 for(let x=0;x<W;x+=16)line(c,[x+1,y+7,x+12,y+5],'#cd975d',2)
 }
 } else if(kind==='coat'){
 // Saum mit Sternenstickerei
 decor(c,W,H,{y:H-92,h:60,n:22})
 thread(c,0,H-30,W,18,true);thread(c,0,H-105,W,7,true)
 for(let x=0;x<=W;x+=W/22){
 line(c,[x-13,H-106,x,H-133,x+13,H-106],'#a27643',1.8)
 star(c,x,H-140,10,4,'#c38b4c',.48)
 }
 }else if(kind==='mantle'||kind==='sleeve'){
 let y=H-(kind==='mantle'?72:99)
 decor(c,W,H,{y,h:kind==='mantle'?51:68,n:kind==='mantle'?26:19})
 thread(c,0,y-9,W,6,true);thread(c,0,H-20,W,14,true)
 thread(c,0,2,W,7,true)
 for(let i=0;i<=18;i++){
 let x=W*i/18
 star(c,x,y-27,14,4,'#d7ad6e',.58)
 line(c,[x,y-41,x,y-52],'#b18647',1.5)
 c.fillStyle=gold;c.beginPath();c.arc(x,y-55,2,0,PI*2);c.fill()
 }
 }else if(kind==='trim'||kind==='placket'){
 decor(c,W,H,{y:20,h:H-40,n:kind==='trim'?12:9})
 thread(c,0,H-21,W,17,true);thread(c,0,5,W,16,true)
 }else if(kind==='hat'){
 for(let i=0;i<73;i++){
 let x=rr(17,W-18),y=rr(52,H-51)
 let a=rr(1.3,4)
 c.fillStyle='#d5b67b99';c.beginPath();c.arc(x,y,a/2,0,PI*2);c.fill()
 }
 for(let j=0;j<4;j++)for(let k=0;k<3;k++){
 let x=(k+.5+(j%2?.2:-.12)+rr(-.13,.13))*W/3,y=H*(.2+j*.18+rr(-.05,.05))
 star(c,x,y,rr(21,46),j%2?4:8,'#d5a856d5',.41+j*.095)
 }
 }else if(kind==='plain'){
 for(let y=0;y<H;y+=64)for(let x=0;x<W;x+=64){
 line(c,[x,y,x+32,y+32,x+64,y,x+32,y-32,x,y],'#b79a682f',3);star(c,x,y,9,4,'#e5b67853',.51,true)
 }
 }
 let im=c.getImageData(0,0,W,H),d=im.data
 let fields=[9,29,79].map(n=>{let b=Float32Array.from({length:n*n},rnd);return (x,y)=>{let f=x*n/W,g=y*n/H,k=floor(f),h=floor(g),r=f-k,t=g-h,j=(x,y)=>b[(x%n)+(y%n)*n];return (j(k,h)*(1-r)+j(k+1,h)*r)*(1-t)+(j(k,h+1)*(1-r)+j(k+1,h+1)*r)*t-.5}})
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 let i=(y*W+x)*4
 let woven=kind==='leather'?0:sin(y*2.52+x*.51)*.039+cos(x*2.9)*.055
 let wear=fields[0](x,y)*.17+fields[1](x,y)*.17+fields[2](x,y)*.145
 let n=1+wear+woven+rr(-.132,.132)
 let f=kind==='coat'?max(0,(y/H-.79)*4):0
 let dust=max(0,fields[1](x,y)-.12)*f*66
 for(let j=0;j<3;j++)d[i+j]=min(255,max(0,d[i+j]*n+dust*(1-j*.3)+rr(-2,2)))
 }
 c.putImageData(im,0,0)
 return cv.toBuffer('image/jpeg',91)
}
export {paint}
