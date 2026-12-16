import {createCanvas} from '@napi-rs/canvas'
// Physisch getrennte Werkstoffe, gleichbleibende Patina bei gleichem Startwert.
export function paint(material){
 let seed=87327
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const {sin,cos,min,max,round}=Math
 const steel=material==='stahl',wool=material==='tuch'
 const W=512,H=wool?512:256
 const canvas=createCanvas(W,H),c=canvas.getContext('2d')
 function stripe(y,h,col){c.fillStyle=col;c.fillRect(0,y,W,h)}
 function grad(y,h,cols){
 let g=c.createLinearGradient(0,y,0,y+h)
 cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v))
 stripe(y,h,g)
 }
 const line=(line,color,width=1)=>{
 c.beginPath()
 for(let n=0;n<line.length;n+=2)c.lineTo(line[n],line[n+1])
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function grain(n){
 let lut=Float32Array.from({length:n*n},rand)
 let at=(x,y)=>lut[(y%n)*n+x%n]
 return (x,y)=>{let a=x*n/W,b=y*n/H,i=a|0,j=b|0,t=a-i,s=b-j
 return ((1-t)*at(i,j)+t*at(i+1,j))*(1-s)+((1-t)*at(i,j+1)+t*at(i+1,j+1))*s-.5}
 }
 if(steel){
 grad(0,H,['#3d4244','#7b8282','#717875','#666d68','#5a6062','#555c60','#666d6e'])
 for(let j=0;j<3200;j++){
 let x=W*rand(),y=rand()*H,theta=-1.35+.7*rand(),R=rand()*rand()*91
 line([x,y,x+cos(theta)*R,y+sin(theta)*R],rand()>.5?'#ffedc60b':'#12040012',.5+.7*rand())
 }
 stripe(5,3,'#151921');stripe(9,2,'#b29d7c')
 stripe(H-36,4,'#272825');stripe(H-32,2,'#bca077')
 stripe(H-29,17,'#302c24')
 for(let x=0;x<=W;x+=16)line([x-9,H-23,x,H-17,x+9,H-23],'#ab8754',2)
 grad(H-12,12,['#4a3724','#dbbc7c','#a7894d','#72513a','#342b28'])
 }else if(wool){
 grad(0,H,['#12221f','#304c46','#325850','#3a6657','#2f4d45','#182924'])
 for(let i=0;i<20;i++){
 let x=rand()*W,dy=50+rand()*H,fall=rand()*35-17
 let g=c.createLinearGradient(x-28,0,x+28,0)
 g.addColorStop(0,'#00000000');g.addColorStop(.31,'#0317215f');g.addColorStop(.68,'#e4fbd715');g.addColorStop(1,'#00000000')
 c.fillStyle=g;c.fillRect(x-28,0,56,H)
 }
 for(let x=0;x<=W;x+=64){
 line([x-38,H-40,x,H-87,x+38,H-40],'#ae9b69',3)
 line([x,H-49,x,H-75],'#cfb37b',3)
 line([x-8,H-62,x,H-53,x+8,H-62],'#ae9b69',2)
 }
 for(let y of [10,H-40])grad(y,14,['#34221e','#c3a56a','#504938','#362d1b','#a38956','#222229'])
 }else{
 grad(0,H,['#251819','#5b3928','#72442d','#603829','#4b2f26','#2b1d1b'])
 for(let j=0;j<960;j++){
 let x=W*rand(),y=H*rand(),r=rand()*rand()*21
 line([x,y,x+r,y-r*.56],rand()>.5?'#ffca9825':'#13060d31',rand()*2.2)
 }
 for(let y of [20,H-32]){
 grad(y-7,18,['#1a1111','#462e26','#895230','#513422','#1b1213'])
 for(let x=0;x<W;x+=16)line([x,y+4,x+11,y+1],'#d19551',2)
 }
 }
 let tex=c.getImageData(0,0,W,H),d=tex.data
 const layers=[6,18,44,114].map(grain)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
 let i=(y*W+x)*4
 let value=layers[0](x,y)*.22+layers[1](x,y)*.26+layers[2](x,y)*.19+layers[3](x,y)*.24
 let jitter=rand()-.5
 let scale=1+value*(wool?.54:1)+jitter*(steel?.24:.31)+(wool?.078*sin(x*2.7+y*.75):0)
 let wear=steel?max(0,value-.13)*104:0
 for(let j=0;j<3;j++)d[i+j]=d[i+j]*scale+wear*(1-j*.91)
 }
 c.putImageData(tex,0,0)
 return canvas.toBuffer('image/jpeg',90)
}
