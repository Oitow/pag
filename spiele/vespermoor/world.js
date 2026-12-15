import * as T from './vendor/three.js'
import {rand,node,rod,tri,gem,lathe,branch,sin,cos,PI,tau,V,finish} from './art.js'
const polar=(a,r,y=0)=>[r*sin(a),y,r*cos(a)]
export function world(scene){
 scene.background=new T.Color(0xf7cd94)
 scene.fog=new T.FogExp2(0xf3be87,.038)
 scene.add(new T.HemisphereLight(0xfff1de,0xb7afca,1.42))
 let sun=new T.DirectionalLight(0xffda93,3.54);sun.position.set(9,14,-10);scene.add(sun)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.1,far:48});sun.shadow.normalBias=.023;sun.shadow.bias=-.00032
 let fill=new T.DirectionalLight(0xa6c9ff,1.05);fill.position.set(-7,6,6);scene.add(fill)
 let sky=new T.Mesh(new T.SphereGeometry(160,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;
 float h(vec2 p){return fract(sin(dot(mod(p,100.),vec2(12.124,35.06)))*9365.842);}
 float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(h(a),h(a+vec2(1.,0.)),b.x),mix(h(a+vec2(0.,1.)),h(a+1.),b.x),b.y);}
 void main(){vec3 v=normalize(d);float y=v.y;vec2 p=v.xz/(max(y,.002)+.22)*vec2(3.,6.);
 float c=n(p)*.54+n(2.1*p)*.27+n(4.25*p)*.135+n(10.*p)*.065;
 float f=smoothstep(.02,.53,y+.22*(c-.5));
 vec3 col=mix(vec3(1.,.809,.564),vec3(.243,.375,.452),f);
 col=mix(col,vec3(.101,.139,.225),smoothstep(.38,1.2,y));
 col+=vec3(.28,.155,.083)*smoothstep(.49,.72,c);
 float r=distance(v,normalize(vec3(.39,.362,-1.)));
 col+=vec3(.38,.284,.154)*exp(-r*4.)+vec3(.22,.235,.22)*step(r,.073);
 gl_FragColor=vec4(floor(col*42.)/42.,1.);}`}))
 sky.renderOrder=-2;scene.add(sky)
 let g=node(scene),stone=[0x504750,0x5f5859,0x544d52,0x625754,0x514950,0x48424a],rock=()=>stone[Math.floor(rand()*stone.length)]
 rod(g,0x332b32,[0,-.7,0],[0,-.046,0],16,16,80)
 for(let j=0;j<16;j++){
 let r=.01+j*.91,m=6+j*5,start=rand()
 for(let i=0;i<m;i++){
 let a=start+i*tau/m,b=a+tau/m-.016/(r+.55),h=-rand()*.028
 let A=polar(a,r,h),B=polar(b,r,h),C=polar(a,r+.883,h),D=polar(b,r+.883,h),col=rock()
 tri(g,A,C,B,col);tri(g,C,D,B,col,.94)
 if(rand()<.21){let v=a+rand()*(b-a);tri(g,polar(v,r,h+.003),polar(v+.017,r+.42,h+.005),polar(v+.003,r+.07,h+.005),0x241d21)}
 }}
 for(let r of [2.77,3.49,6.32,6.43,10.06,10.69,13.3])for(let i=0;i<100;i++){
 let q=tau*i/100
 rod(g,0xa27b49,polar(q,r,-.009),polar(q+tau/100,r,-.009),.029,.029,4)
 if(r==2.77||r==10.06)tri(g,polar(q-.019,r,.019),polar(q+.019,r,.019),polar(q,r+(i%2?.2:.61),.019),0xb08a4d)
 }
 for(let i=0;i<1580;i++){
 let q=rand()*tau,r=rand()<.8?11.8+rand()*5:rand()*11,x=sin(q)*r,z=cos(q)*r
 if(i%4==0){let s=(.02+rand()**3*.25)*(r<11?.34:1);gem(g,rock(),x,0,z,s,s*.77,s*.72,4)}
 if(i%2==0&&r<11){let s=rand()*.16;tri(g,[x,.025,z],[x+s,.025,z+s],[x+.024,.022,z+s*1.72],i%4?0xd6942a:0xbf5421);continue}
 if(r<11&&abs(sin(q*5+r*.4))<.96)continue
 for(let j=0;j<9;j++){
 let a=x+rand()*.62,b=z+rand()*.54,h=(.058+rand()*.434)*(r<11?.54:1)
 tri(g,[a,-.06,b],[a+.08,-.06,b+.044],[a+h*.58+rand()*.15,h,b+.01],rand()<.5?0xc68832:0x935426)
 }}
 let ruins=node(scene)
 // Two tiers of worn pointed arches
 for(let i=0;i<22;i++){
 let a=tau*(i+.48)/22,r=17.75,h=4+rand()*5,col=0x383440
 if(i==11||i==10||i==0||i==21)h=1.6
 let pt=(y,dr=0)=>polar(a,r+dr,y)
 rod(ruins,col,pt(-4),pt(h),.76,.606,8)
 for(let dh of [0,.38,1.55,h-.08,h+.17])rod(ruins,0x4a4145,pt(dh),pt(dh+.19),.9,.82,8)
 for(let j=0;j<5;j++)rod(ruins,0x46404a,polar(a+(j-2)*.018,r-.5,0),polar(a+(j-2)*.018,r-.5,h),.142,.127,5)
 if(h>4){
 rod(ruins,col,pt(h),pt(h+rand()*4+1),.581,0,6)
 for(let side of [-1,1]){
 let L=rand()<.3?2:6
 for(let k=0;k<L;k++){
 let arch=t=>polar(a+side*.143*(1-cos(t*1.23))/ (1-cos(1.23)),r,4+3.46*t)
 rod(ruins,col,arch(k/6),arch((k+1)/6),.501,.488,6)
 }}
 if(i%3==0){
 let f=(j,t)=>polar(a+j*.046+.032*t,r-.921,h-.16-t*4.85+cos(j*18)*t*t*.648)
 for(let j=-5;j<5;j++){
 let c=j%3?0x80201f:0x5e2027
 tri(ruins,f(j/5,0),f(j/5,1),f((j+1)/5,0),c);tri(ruins,f((j+1)/5,0),f(j/5,1),f((j+1)/5,1),c)}
 rod(ruins,0xb88a54,f(-1,0),f(1,0),.074)
 }}
 }
 for(let i=0;i<65;i++){
 let a=rand()*tau,r=24+rand()*21,h=rand()*14+5
 rod(ruins,0x353544,polar(a,r,-12),polar(a,r,h),3.7,1.35,6)
 rod(ruins,0x242438,polar(a,r,h),polar(a+.012,r,h+rand()*7),1.5,.04,5)
 }
 for(let i=0;i<72;i++){
 let a=rand()*tau,r=35+rand()*22
 rod(ruins,0x424157,polar(a,r,-9),polar(a+.092,r,5+rand()*20),15,.41,7)
 }
 for(let i=0;i<16;i++){
 let a=i*tau/16,r=14.32
 for(let j=0;j<9;j++){
 let h=rand()**2*.79+.15
 gem(ruins,rock(),...polar(a+rand()*.22,r+rand()*2,.1),h,h*1.22,h*.88,5)}
 if(i%2==0)continue
 let P=y=>polar(a,13.6,y)
 rod(ruins,0x292431,P(0),P(1.34),.41,.231,6);rod(ruins,0x976633,P(1.32),P(1.67),.219,.564,8)
 for(let j=0;j<13;j++){
 let [x,y,z]=P(1.59)
 rod(ruins,j%2?-0xffbc38:-0xff6611,[x+rand()*.5-.25,y,z+rand()*.5-.25],[x+rand()*.31,y+rand()*.89,z],.161,0,5)}
 }
 finish(false)
 g.traverse(m=>m.castShadow=false)
 ruins.traverse(m=>{m.castShadow=false;m.receiveShadow=false})
 let dust=new T.BufferGeometry(),pos=new Float32Array(400*3)
 for(let i=0;i<pos.length;i+=3){pos[i]=rand()*30-15;pos[i+1]=rand()*11;pos[i+2]=rand()*30-15}
 dust.setAttribute('position',new T.BufferAttribute(pos,3))
 let motes=new T.Points(dust,new T.PointsMaterial({color:0xffdd85,size:.041,transparent:true,opacity:.88,depthWrite:false}))
 scene.add(motes)
 return dt=>{for(let i=0;i<pos.length;i+=3){pos[i]+=dt*(.33+i%7*.086);if(pos[i]>15)pos[i]=-15;pos[i+1]-=dt*(.18+i%5*.05);if(pos[i+1]<0)pos[i+1]=11}dust.attributes.position.needsUpdate=true}
}
const {abs}=Math
