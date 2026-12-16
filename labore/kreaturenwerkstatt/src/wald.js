import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function forest(scene,sun){
 const {abs,sin,cos,min,max,PI,hypot}=Math,V=(...a)=>new T.Vector3(...a),C=c=>new T.Color(c),fade=T.MathUtils.smoothstep
 let seed=233,rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rr=(a,b)=>a+(b-a)*rand()
 function canvas(w,h){
 let cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv.getContext('2d')}
 scene.fog=new T.Fog(0x9ca8a7,23,54)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{top:9.9,bottom:-7,left:-8,right:8,near:.1,far:38});sun.shadow.normalBias=.021;sun.shadow.bias=-.0002
 let bytes=Uint8Array.from({length:256*256},()=>rand()*255),tex=new T.DataTexture(bytes,256,256,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 let sky=new T.Mesh(new T.SphereGeometry(125,40,26),new T.ShaderMaterial({depthWrite:false,side:T.BackSide,uniforms:{lut:{value:tex}},vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 dir;uniform sampler2D lut;
 float nz(vec2 p){return texture2D(lut,p*.00390625).r;}
 void main(){vec3 v=normalize(dir);float h=max(v.y,0.);
 float s=max(dot(v,normalize(vec3(.096,.29,-.86))),0.);
 vec3 c=mix(vec3(.612,.66,.664),vec3(.275,.358,.407),smoothstep(.0,.56,h));
 vec2 p=v.xz*4.4/(h+.159);float n=nz(p)*.49+nz(p*2.15)*.27+nz(p*4.41)*.14+nz(p*12.)*.07+nz(p*24.)*.03;
 c+=.38*(n-.46)*smoothstep(.0,.22,h);
 c+=vec3(.325,.262,.19)*pow(s,8.)*(.52+n*.7)*smoothstep(.0,.29,h);
 gl_FragColor=vec4(c,1.);}`}))
 sky.renderOrder=-5;scene.add(sky)
 // Unregelmäßige Tannensilhouetten
 let ctx=canvas(1024,1024)
 function twig(x,y,u,v,r){
 let d=hypot(u-x,v-y),dx=(y-v)/d*r,dy=(u-x)/d*r
 ctx.moveTo(x+dx,y+dy);ctx.lineTo(u,v);ctx.lineTo(x-dx,y-dy);ctx.closePath()}
 ctx.fillStyle='#fff'
 for(let k=0;k<4;k++){
 let x0=128+256*k
 ctx.beginPath();twig(x0,1023,x0,4,8);ctx.fill()
 for(let n=0;n<110;n++){
 let t=rr(.021,.894),y=t*1024,x=x0+rr(-2,2),s=rand()<.5?1:-1,l=s*(8+118*t**.68)*rr(.28,.92),droop=abs(l)*rr(.03,.78)
 if(n%7===0)ctx.beginPath()
 twig(x,y,x+l,y+droop,rr(2,7))
 for(let i=0;i<17;i++){
 let u=i/17,r=x+u*l,b=y+droop*u-5*sin(u*PI),h=(1.1-u)*rr(.12,.47)*abs(l)
 let X=r+.17*l,Y=b+h*(rand()>.35?1:-1)
 twig(r,b,X,Y,abs(l)*.074)
 for(let j=0;j<4;j++){let v=rand();twig(r+v*(X-r),b+v*(Y-b),r+v*(X-r)+l*rr(-.064,.14),b+v*(Y-b)+rr(-.17,.23)*abs(l),rr(1.2,3.8))}
 }
 if(n%7===6||n==109)ctx.fill()}
 }
 ctx.globalCompositeOperation='destination-in';let fgrad=ctx.createLinearGradient(0,0,0,1024);fgrad.addColorStop(0,'#fffa');fgrad.addColorStop(.42,'#fff9');fgrad.addColorStop(.88,'#fff0');ctx.fillStyle=fgrad;ctx.fillRect(0,0,1024,1024);ctx.globalCompositeOperation='source-over';let tmp=canvas(1024,1024);tmp.filter='blur(2px)';tmp.drawImage(ctx.canvas,0,0);ctx=tmp;let firMap=new T.CanvasTexture(ctx.canvas);firMap.anisotropy=2
 let pp=[],uu=[],cc=[],ii=[]
 for(let j=0;j<390;j++){
 let a=j*2.4,r=rr(26,54),x=sin(a)*r,z=cos(a)*r,h=rr(7,22)+sin(a*9)*1.61,w=h*rr(.123,.193),y=-2+.72*sin(a*7),col=C(0x1d2b2c).lerp(C(0x6a7777),fade(r,26,54)),U=Math.floor(rand()*4)*.25
 for(let m of [-1,1])for(let n of [-1,1]){
 let b=pp.length/3
 pp.push(x+n*w*cos(a),y+(m+1)*.5*h,z-n*w*sin(a))
 uu.push(U+.125*(n+1),.5*(m+1));cc.push(...col.clone().lerp(C(0x94a2a3),m<0?.91:.21).toArray())
 if(m+n==2)ii.push(b-3,b-2,b,b-3,b,b-1)
 }}
 let fg=new T.BufferGeometry();fg.setIndex(ii)
 for(let [n,a,m] of [['position',pp,3],['uv',uu,2],['color',cc,3]])fg.setAttribute(n,new T.Float32BufferAttribute(a,m))
 let trees=new T.Mesh(fg,new T.MeshBasicMaterial({map:firMap,vertexColors:true,transparent:true,opacity:.76,side:T.DoubleSide,depthWrite:false,fog:false}))
 trees.renderOrder=-3;scene.add(trees)
 // Schattierter Boden
 let ground=new T.PlaneGeometry(90,90,158,158);ground.rotateX(-PI*.5)
 function elevation(x,z){let r=hypot(x,z);return fade(r,1.73,6)*(.139*sin(x*1.22)*sin(z*.54)+.06*cos(x*3+z)+.036*sin(x*5+z*2))-.012-fade(r,4,25)*1.32}
 let p=ground.attributes.position
 for(let j=0;j<p.count;j++)p.setY(j,elevation(p.getX(j),p.getZ(j)))
 ground.computeVertexNormals()
 let gm=new T.MeshStandardMaterial({roughness:.87,color:0x89857d})
 gm.onBeforeCompile=s=>{
 s.uniforms.lut={value:tex}
 s.vertexShader='varying vec2 XZ;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nXZ=position.xz;')
 s.fragmentShader='varying vec2 XZ;uniform sampler2D lut;float n(vec2 p){return texture2D(lut,p*.00390625).r;}\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float coarse=n(XZ*1.35)*.48+n(XZ*3.1)*.31+n(XZ*6.)*.21;
 float rock=n(XZ*11.4)*.36+n(XZ*28.5)*.24+n(XZ*64.2)*.24+n(XZ*143.2)*.16;
 diffuseColor.rgb*=mix(vec3(.44,.55,.69),vec3(1.,.823,.65),smoothstep(.36,.62,coarse));
 diffuseColor.rgb*=.21+rock*rock*2.29+.23*coarse;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.036,.054,.056),smoothstep(3.,16.,length(XZ))); `)
 }
 let floor=new T.Mesh(ground,gm);floor.receiveShadow=true;scene.add(floor)
 let parts=[]
 for(let i=0;i<1239;i++){
 let r=rr(1.52,15),a=rr(0,6.284),x=sin(a)*r,z=cos(a)*r,h=elevation(x,z)
 let scale=rr(.023,.16)*(i%8===0&&r>4?rr(2.2,6):1)
 let g=new T.DodecahedronGeometry(1,0);g.scale(scale,rr(.29,.72)*scale,scale*rr(.72,1.73));g.rotateY(a);g.translate(x,h-.014,z)
 let color=C(0x363330).lerp(C(0x837b6e),rand()*.84),c=[]
 for(let j=0;j<g.attributes.position.count;j++)c.push(...color.toArray())
 g.setAttribute('color',new T.Float32BufferAttribute(c,3));parts.push(g)}
 let rocks=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,roughness:.74}));rocks.receiveShadow=true;scene.add(rocks)
 let v=[],colors=[]
 for(let j=0;j<2450;j++){
 let a=rr(0,6.284),r=rr(2.48,15),x=sin(a)*r,z=cos(a)*r,y=elevation(x,z)-.028
 if(sin(x*1.87)+sin(.874*z)<.038)continue
 let top=C(0x65604c).lerp(C(0x938067),rand()),base=C(0x282720)
 for(let k=0;k<9;k++){
 let w=rr(.005,.025),h=rr(.085,.44),dx=rr(-.19,.25),dz=rr(-.143,.17),u=x+rr(-.15,.15)
 v.push(u-w,y,z-w,u+w,y,z+w,u+dx,y+h,z+dz)
 colors.push(...base.toArray(),...base.toArray(),...top.toArray())
 }}
 let grass=new T.BufferGeometry();grass.setAttribute('position',new T.Float32BufferAttribute(v,3));grass.setAttribute('color',new T.Float32BufferAttribute(colors,3));scene.add(new T.Mesh(grass,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})))
 let ct=canvas(128,128),grad=ct.createRadialGradient(64,64,1,64,64,64)
 for(let [a,c] of [[0,'#fff'],[.46,'#ffffff90'],[1,'#ffffff00']])grad.addColorStop(a,c)
 ct.fillStyle=grad;ct.fillRect(0,0,128,128)
 let map=new T.CanvasTexture(ct.canvas)
 for(let [x,z,w,h,opacity] of [[0,0,6,3,.54],[-1.057,.193,1.79,1.91,.93],[1.057,.547,1.79,1.91,.93]]){
 let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:0x09080a,map,transparent:true,opacity,depthWrite:false}))
 m.position.set(x,-.004,z);m.rotation.x=-PI/2;scene.add(m)}
}
