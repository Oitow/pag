import * as T from './vendor/three.js'
const {cos,sin,floor,pow,abs,sqrt,max,min,PI,exp}=Math,TAU=PI*2
let seed=356213
const rnd=()=> (seed=seed*16807%2147483647)/2147483647
function hash(x,y){
 let h=Math.imul(x,73856093)^Math.imul(y,19349663)
 h=Math.imul(h^h>>>15,0x45d9f3b)
 return ((h^h>>>16)>>>0)/4294967296
}
function mix(a,b,t){return a+(b-a)*t}
function smooth(t){return (t=max(0,min(1,t)))*t*(3-2*t)}
function n(x,z){
 let i=floor(x),k=floor(z),u=smooth(x-i),v=smooth(z-k)
 return mix(mix(hash(i,k),hash(i+1,k),u),mix(hash(i,k+1),hash(i+1,k+1),u),v)
}
function ridge(x,z){return 1-abs(n(x,z)*2-1)}
const path=(x,z)=>abs(x-1.6*sin(z*.23)-.61*sin(z*.6))
export function height(x,z){
 const r=sqrt(x*x+z*z)
 const hillside=z<=0?1:smooth((abs(x)-5)/12)+smooth((z-42)/7)*(1-smooth((abs(x)-5)/12))
 const rim=smooth((r-12)/17)*hillside,edge=smooth((r-28)/15)*hillside,land=n(x*.047+20,z*.047+21)
 const flats=.28*(n(x*.15,z*.15)-.5)+.095*(n(x*.45,z*.45)-.5)
 const road=smooth((Math.max(abs(x)-13,abs(z)-6))/4)
 return flats*road+rim*(land*3-1.45+.53*sin(x*.274)+.52*cos(z*.25))+edge*(-6.5+13*land+3*ridge(x*.13,z*.13))-smooth((-z-16)/15)*(12+6*land)-smooth((r-52)/22)*13
}
class Batch{
 constructor(){this.xyz=[];this.c=[];this.tmp=new T.Color()}
 face(a,b,c,col,k=1){
  this.xyz.push(...a,...b,...c)
  const t=this.tmp.set(col).multiplyScalar(k)
  for(let i=0;i<3;i++)this.c.push(t.r,t.g,t.b)
 }
 quad(a,b,c,d,col,k=1){this.face(a,b,c,col,k);this.face(c,d,a,col,k*.97)}
 // Ring sections run around the vertical axis.
 shaft(x,y,z,r,h,w,col,N=7,slope=0){
  const pt=(i,d,H)=>[x+sin(i*TAU/N)*d+H*slope,y+H,z+cos(i*TAU/N)*d]
  for(let i=0;i<N;i++){
   let a=pt(i,r,0),b=pt(i+1,r,0),c=pt(i+1,w,h),d=pt(i,w,h)
   this.face(a,b,c,col)
   if(w>0){this.face(c,d,a,col);this.face(d,c,[x+h*slope,y+h,z],col)}
  }
 }
 bake(scene,mat,shadow=false){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
  g.computeVertexNormals()
  let m=new T.Mesh(g,mat);m.receiveShadow=shadow;scene.add(m);return m
 }
}
const lit=()=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
function sky(scene){
 const mat=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:{basis:{value:new T.Matrix3()},spread:{value:new T.Vector2()},time:{value:0}},
 vertexShader:'varying vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
 fragmentShader:`varying vec2 v;
 uniform mat3 basis;
 uniform vec2 spread;
 uniform float time;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);}
 void main(){
 vec3 d=normalize(basis*vec3(v*spread,-1.));
 vec3 sun=normalize(vec3(-.092,.364,-1.));
 float a=length(d-sun),y=max(.0,d.y);
 vec2 p=d.xz/(y+.125)*vec2(2.6,4.4)+vec2(.014*time,54.);
 float c=n(p)*.49+n(p*2.26)*.255+n(p*5.15)*.147+n(p*13.9)*.07+n(p*34.)*.038;
 float w=smoothstep(.04,.77,y);
 vec3 col=mix(vec3(.99,.713,.475),vec3(.18,.286,.37),smoothstep(.032,.64,y));
 col=mix(col,vec3(.087,.117,.178),w*w);
 vec3 cloud=mix(vec3(.885,.532,.332),vec3(.245,.253,.309),smoothstep(.1,.496,y+c*.22));
 float cloudline=smoothstep(.368,.515,c);
 col=mix(col,cloud*(1.64-c),cloudline*.93*smoothstep(.04,.29,y));
 col+=vec3(.43,.213,.082)*exp(-a*3.1)+vec3(.43,.358,.25)*exp(-a*10.8);
 col+=vec3(.42,.55,.59)*(1.-smoothstep(.044,.0455,a))*(1.-.62*smoothstep(.56,.74,c));
 col+=hash(floor(gl_FragCoord.xy))*.015;
 gl_FragColor=vec4(floor(col*62.)/62.,1.);
 }`})
 let o=new T.Mesh(new T.PlaneGeometry(2,2),mat);o.renderOrder=-5;o.frustumCulled=false;scene.add(o)
 return (cam,time)=>{
  let u=mat.uniforms
  cam.updateMatrixWorld()
  u.basis.value.setFromMatrix4(cam.matrixWorld)
  let a=cam.isPerspectiveCamera?Math.tan(cam.fov*PI/360):.43
  u.spread.value.set(a*(cam.isPerspectiveCamera?cam.aspect:cam.right/cam.top),a);u.time.value=time
 }
}
function peaks(scene){
 // Panorama anchored to the pass. Bands of fractured rock rise behind the valley.
 let mesh=new Batch(),color=new T.Color(),light=new T.Color(),normal=new T.Vector3(),v=new T.Vector3()
 const sun=new T.Vector3(-.86,.51,-.08).normalize()
 for(let layer=0;layer<3;layer++){
  let N=[392,324,252][layer],M=layer===2?10:21,R=[284,172,102][layer],seed=layer*37
  const fixed=[[-1.11,.63,.54],[-.61,.48,.29],[-.375,.55,.353],[-.242,.37,.22],[.168,.425,.255],[.38,.67,.381],[.53,.511,.237],[.88,.59,.409]]
  const list=Array.from({length:31},(_,j)=>[j*TAU/31-PI,rnd()*.44+.21,.18+rnd()*.296])
  const profile=q=>{
   let a=q+layer*.009,x=cos(a),z=sin(a)
   let h=.042
   for(let [center,peak,width] of (layer===0&&abs(q)<1.17?fixed:list)){
    let d=abs(a-center);d=min(d,abs(TAU-d))
    h=max(h,peak*(1-.82*pow(min(1,d/width),.78)))
   }
   let detail=.076*(ridge((x+1)*35+seed,z*38)-.54)+.036*(n(x*84,z*86)-.5)
   return (layer===0?h:layer===1?h*.71+.016:h*.448-.05)*(1-.69*smooth((.39-abs(q))/.39)*(layer?1:.86))+detail
  }
  let prev
  for(let j=0;j<=M;j++){
   let row=[],t=j/M
   for(let i=0;i<N;i++){
    let q=i*TAU/N-PI,u=sin(q),w=-cos(q)
    let crag=ridge(17*u+seed+t*1.6,17*w+seed+t*2.67)*.54+.29*ridge(39*u+t,39*w-t*2)+.17*ridge(u*85-t*5,w*85+t*8)
    let radius=R*(1-(.41+.22*crag)*(1-t)+.058*n(8*u,8*w))
    let H=R*(profile(q)*t-.135*(1-t)+.239*(crag-.49)*sin(PI*t))
    let a=q+.058*(1-t)*sin(q*14+seed)+.015*(1-t)*(n(i,j)-.5)
    row.push([radius*sin(a),H,-radius*cos(a)])
   }
   function stone(a,b,c){
    normal.fromArray(b).sub(v.fromArray(a)).cross(v.fromArray(c).sub(new T.Vector3(...a))).normalize()
    let k=.54+.45*normal.dot(sun),slope=normal.y
    let level=(a[1]+b[1]+c[1])/3/R
    let snow=layer<2&&level> .126+.049*layer+(rnd()-.5)*.084&&slope>.69-level*.73+.18*(rnd()-.5)
    if(snow)color.setHex(0x9ca5b1).lerp(light.setHex(0xffe6c6),k)
    else color.setHex(layer==2?0x202c33:0x34404e).lerp(light.setHex(layer==2?0x545754:0x877466),k*k)
    let fog=[.42,.235,.09][layer]+.566*(1-smooth((level+.1)/.35))
    let nearSun=exp(-abs(a[0]/R+.09)*3.1)
    color.lerp(light.setHex(0xb8a499).lerp(new T.Color(0xf6c48c),nearSun*.72),min(.938,fog))
    mesh.face(a,b,c,color)
   }
   if(prev)for(let i=0;i<N;i++){
    let m=(i+1)%N
    stone(prev[i],prev[m],row[i]);stone(row[i],prev[m],row[m])
   }
   prev=row
  }
 }
 mesh.bake(scene,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}))
}
function terrain(scene){
 let dirt=new Batch(),blades=new Batch(),stone=new Batch(),c=new T.Color(),accent=new T.Color()
 const point=(a,b)=>{let x=a*.56,z=b*.56;return [x,height(x,z),z]}
 function ground(a,b,c1){
  let x=(a[0]+b[0]+c1[0])/3,z=(a[2]+b[2]+c1[2])/3
  let val=n(x*.21,z*.21)*.62+n(x*.053,z*.053)*.38
  let road=(1-smooth((path(x,z)-.63-val*1.32)/1.44))*smooth((z+17)/9)
  c.setHex(0x52412c).lerp(accent.setHex(0xad7335),val*val)
  c.lerp(accent.setHex(0x786357),road*.91)
  c.lerp(accent.setHex(0x323834),smooth((Math.hypot(x,z)-11)/17)*.72)
  dirt.face(a,b,c1,c,.81+rand01(x,z)*.32)
 }
 const rand01=(x,z)=>hash(floor(x*11),floor(z*17))
 for(let i=-54;i<54;i++)for(let j=-54;j<78;j++){
  let a=point(i,j),b=point(i,j+1),d=point(i+1,j),e=point(i+1,j+1)
  ground(a,b,d);ground(d,b,e)
 }
 for(let i=-47;i<47;i++)for(let j=-47;j<47;j++){
  if(i>=-14&&i<14&&j>=-14&&j<20)continue
  let p=(a,b)=>[a*2,height(a*2,b*2)-.29,b*2]
  ground(p(i,j),p(i,j+1),p(i+1,j))
  ground(p(i+1,j),p(i,j+1),p(i+1,j+1))
 }
 let soil=lit(),noise=new Uint8Array(128*128)
 for(let i=0;i<noise.length;i++)noise[i]=rnd()*255
 let tex=new T.DataTexture(noise,128,128,T.RedFormat)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 soil.onBeforeCompile=s=>{
  s.uniforms.grit={value:tex}
  s.vertexShader='varying vec2 loc;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nloc=position.xz;')
  s.fragmentShader='varying vec2 loc;uniform sampler2D grit;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float q=texture2D(grit,loc*.16).r+texture2D(grit,loc*.045).r*.73+texture2D(grit,loc*.46).r*.52;
  diffuseColor.rgb*=.4+floor(5.*q)*.108;`)
 }
 dirt.bake(scene,soil,true)
 for(let i=0;i<10800;i++){
  let x=(rnd()-.5)*49,z=(rnd()-.5)*48,y=height(x,z),r=Math.hypot(x,z)
  let track=path(x,z)<1.2+n(.29*x,z*.29)*1.62
  if(i%3==0&&r<22){
   let a=.032+rnd()**4*(track?.077:.245)
   stone.face([x-a,y+.008,z],[x,y+.009,z+a*.69],[x+a*.67,y+.008,z-.44*a],rnd()<.6?0x3c3128:0xbba281)
  }
  if(track&&rnd()<.91)continue
  let patch=n(x*.47,z*.41)
  if(patch<.214)continue
  let h=(.039+patch*.325)*(.52+rnd()*.74)*(track?.34:1)
  let col=[0xa8742d,0xc0984d,0x916126,0x956a33,0x66481d,0xc5882d][i%6]
  for(let j=0;j<4;j++){
   let a=x+rnd()*.251,b=z+rnd()*.244,y=height(a,b)
   let tall=h*(.41+rnd()*.81),w=.012+tall*.106
   blades.face([a-w,y-.035,b],[a+w,y-.035,b+w],[a+.09*rnd()+.32*tall,y+tall,b+.085-rnd()*.17],col,.55+rnd()*.75)
  }
  if(i%12===0&&r<19){
   let top=[x+.06,y+h+.143,z]
   blades.face([x-.01,y,z],[x+.013,y,z],top,0x877449)
   blades.face(top,[x+.032,y+h+.092,z+.04],[x+.111,y+h+.1,z],i%24?0x941e13:0xe6bb78)
  }
 }
 let grass=lit()
 grass.onBeforeCompile=s=>{grass.userData.wind=s.uniforms.wind={value:0};s.vertexShader='uniform float wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 if(gl_VertexID%3==2)transformed.x+=.04*sin(wind*2.27+position.x*.94+position.z*.51);`)}
 blades.bake(scene,grass,true)
 for(let i=0;i<1130;i++){
  let q=rnd()*TAU,r=3+rnd()**.59*30,x=r*sin(q),z=r*cos(q)
  if(path(x,z)<2&&r<19)continue
  let a=.045+rnd()**4*(r<13||path(x,z)<3?.18:abs(x)<13&&z>-13?.34:r<19?.51:2.08)
  stone.shaft(x,height(x,z)-a*.35,z,a,a*(.571+rnd()*.71),a*.628,i%3?0x4f4a45:0x60564a,5,rnd()-.5)
 }
 stone.bake(scene,lit(),true)
 return t=>{if(grass.userData.wind)grass.userData.wind.value=t}
}
function forest(scene){
 let trees=new Batch()
 function fir(x,z,h,detail){
  const y=height(x,z)-.23,w=h*(.098+rnd()*.105)
  trees.shaft(x,y,z,.022*h,h*.96,.004*h,0x362b24,5)
  let c=[0x24312c,0x23312d,0x192423,0x2d3530,0x2b3226][floor(rnd()*5)]
  let layers=detail?10:5
  for(let i=0;i<layers;i++){
   let f=i/layers,r=w*(1-.82*f)*(.84+rnd()*.287),cy=y+h*(.182+.744*f)
   let sides=detail?9:5
   for(let j=0;j<sides;j++){
    let q=j*TAU/sides+i*.626
    let a=(ang,m)=>[x+r*sin(ang)*m,cy-(.08+rnd()*.21)*r,z+r*cos(ang)*m]
    let left=a(q,.72+rnd()*.39),right=a(q+TAU/sides,.71+rnd()*.42),tip=[x,cy+h*(.243-.08*f),z]
    trees.face(left,right,tip,c,.61+rnd()*.66)
    if(detail){
     let p=a(q+.343,1.22+rnd()*.26)
     p[1]-=r*.17
     trees.face([x,cy+.216*r,z],p,right,c,.67+rnd()*.48)
    }
   }
  }
 }
 for(let i=0;i<750;i++){
  let a=rnd()*TAU,r=21+48*rnd(),x=r*sin(a),z=r*cos(a)
  if(abs(x)<14&&z<44||n(x*.073,z*.076)<.272)continue
  let h=(2.7+6.6*rnd())*(z<0?.84:1)
  fir(x,z,h,r<36)
 }
 for(let [x,z,h] of [[-16,-7,8],[-18,-9,10],[16,-6,9],[18,-8,6],[-19,7,9],[18,10,7],[20,12,10],[-18,14,8],[-21,12,6],[-14,-15,6],[14,-14,6]])fir(x,z,h,true)
 trees.bake(scene,lit())
}
function ruins(scene){
 let arch=new Batch()
 function block(x,y,z,w,h,d,c){
  let a=[x-w,y,z+d],b=[x+w,y,z+d],e=[x-w,y,z-d],f=[x+w,y,z-d]
  let top=p=>[p[0],p[1]+h,p[2]],A=top(a),B=top(b),E=top(e),F=top(f)
  arch.quad(a,b,B,A,c);arch.quad(b,f,F,B,c);arch.quad(f,e,E,F,c);arch.quad(e,a,A,E,c);arch.quad(A,B,F,E,c)
 }
 const shale=0x3c3937,trim=0x65584d
 function tower(x,z,y,h,r,roof){
  arch.shaft(x,y,z,r*1.14,h,r,shale,8)
  for(let j=0;j<8;j++){
   let a=j*PI*.25,X=x+r*cos(a),Z=z+r*sin(a),w=.22*r
   arch.shaft(X,y,Z,w,h+.7,w*.6,0x51483e,5)
   arch.shaft(X,y+h+.66,Z,w*.74,1+r*.27,0,shale,5)
  }
  for(let f of [.41,.72,.95])arch.shaft(x,y+f*h,z,1.186*r,.29,1.16*r,trim,8)
  for(let j=0;j<4;j++)block(x+(j-1.5)*.406*r,y+.756*h,z+r*.96,.064*r,h*.124,.093*r,0x19191b)
  if(roof){arch.shaft(x,y+h,z,r*1.135,r*3.1,0,0x1c242c,8);arch.shaft(x,y+h+r*3,z,.088,1.7,0,shale)}
 }
 for(let i=0;i<12;i++){
  let x=-54+i*9,z=-42
  if(i==7)continue
  block(x,-26,z,.831,27,1.41,shale)
  block(x,.65,z,1.25,.58,1.75,trim)
  if(i==6)continue
  for(let j=0;j<11;j++){
   let a=j*PI/11,b=(j+1)*PI/11
   const pt=(q,r,Y=0)=>[x+4.5-r*cos(q),Y||1.16+sin(q)*r,z+1.32]
   arch.quad(pt(a,3.8),pt(b,3.8),pt(b,3.8,6.12),pt(a,3.8,6.12),shale,.8+rnd()*.26)
   arch.quad(pt(a,3.8),pt(b,3.8),pt(b,4.14),pt(a,4.14),trim)
  }
  block(x+4.5,6.06,z,4.56,.471,1.626,trim)
  for(let j=0;j<6;j++)block(x+j*1.5,6.501,z+1.3,.426,.284+rnd()*.56,.33,shale)
 }
 tower(-25,-39,-18,35,3.38,true);tower(-19,-38,-18,29,1.719,false)
 tower(-30,-37,-16,28,2.38,true);tower(32,-46,-22,35,2.42,false)
 for(let s of [-1,1])for(let i=0;i<3;i++){
  let x=s*(13.9+i*.65),z=3.1-i*7.9,y=height(x,z)-.35,h=1.2+rnd()*2.2
  arch.shaft(x,y,z,.82,h,.598,shale,7)
  arch.shaft(x,y+h-.24,z,.665,.31,.674,trim,7)
  arch.shaft(x,y+h,z,.556,.71,0,shale,6)
 }
 arch.bake(scene,lit())
}
export function ridgeWorld(scene){
 scene.background=new T.Color(0xc9ae99);scene.fog=new T.FogExp2(0xc4aea0,.0168)
 let skyFrame=sky(scene)
 peaks(scene);let wind=terrain(scene);forest(scene);ruins(scene)
 let sun=new T.DirectionalLight(0xffcc89,3.14)
 sun.position.set(-11,17,-12);scene.add(sun)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.2,far:65})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.018;sun.shadow.bias=-.00039
 scene.add(new T.HemisphereLight(0xfde9d6,0xa0a5b6,1.69))
 let rim=new T.DirectionalLight(0xb9d8fc,1.31);rim.position.set(6,5,7);scene.add(rim)
 let p=new Float32Array(810)
 for(let i=0;i<p.length;i+=3){p[i]=rnd()*42-21;p[i+1]=rnd()*10;p[i+2]=rnd()*40-16}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3))
 let ash=new T.Points(g,new T.PointsMaterial({color:0xffdd94,size:.039,transparent:true,opacity:.81,depthWrite:false}));scene.add(ash)
 return (cam,time,dt)=>{
  skyFrame(cam,time);wind(time)
  for(let i=0;i<p.length;i+=3){
   p[i]+=dt*(.92+i%7*.091);p[i+1]-=dt*(.276+i%4*.071)
   if(p[i]>21)p[i]=-21;if(p[i+1]<0)p[i+1]=10
  }
  g.attributes.position.needsUpdate=true
 }
}
