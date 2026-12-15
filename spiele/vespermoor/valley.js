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
export function height(x,z){return .56*sin(x*.14)+.51*cos(z*.16)+.68*n(x*.13,z*.13)+smooth((max(abs(x),abs(z))-42)/15)*(5+14*n(x*.11,z*.11))}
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
export function ridgeWorld(scene){
 const skyFrame=sky(scene);peaks(scene)
 let ground=new Batch(),trees=new Batch(),c=new T.Color()
 const point=(x,z)=>[x,height(x,z),z]
 for(let x=-70;x<70;x++)for(let z=-70;z<70;z++){
  let t=n(x*.12,z*.12),v=x+sin(z*.23)*2
  c.setHex(0x536047).lerp(new T.Color(0x996533),smooth((v+18)/8)).lerp(new T.Color(0x555868),smooth((v-10)/8))
  if(abs(z-2*sin(x*.18))<1.6)c.setHex(0x9d8163)
  if(height(x,z)>3)c.setHex(0x41404a)
  ground.quad(point(x,z),point(x,z+1),point(x+1,z+1),point(x+1,z),c,.44+t*.83+rnd()*.23)
 }
 ground.bake(scene,lit(),true)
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
 for(let i=0;i<1800;i++){
 let x=rnd()*110-55,z=rnd()*110-55,h=rnd()
 if(abs(z)<4||Math.hypot(x,z)<10)continue
 if((x<-14||abs(z)>41||abs(x)>42)&&n(x*.17,z*.17)>.41)fir(x,z,2+h*4,true)
 else if(x>14&&h>.8)trees.shaft(x,height(x,z)-.4,z,.66,1+rnd()*2,.12,0x35313a,5,.25)
 else trees.shaft(x,height(x,z)-.12,z,.13+h*.32,.19+h*.31,.07,0x564f48,5)
 }
 for(let i=0;i<17500;i++){
 let x=rnd()*87-43,z=rnd()*87-43,y=height(x,z)
 if(abs(z-2*sin(.18*x))<1.6)continue
 for(let j=0;j<4;j++)trees.face([x-.07,y-.06,z],[x+.07,y-.06,z],[x+rnd()*.55-.22,y+rnd()*.45,z+rnd()*.51-.23],x<-14?0x87884a:x>14?0xafa595:0xd19a48,.54+rnd()*.85)
 }
 for(let [x,z] of [[-24,-18],[22,23],[6,-26]]){
 for(let i=0;i<11;i++){let a=x+6*cos(i*.53),b=z+6*sin(i*.53);trees.shaft(a,height(a,b)-.32,b,.73,1+rnd()*4,.54,0x524743,7)}
 }
 trees.bake(scene,lit())
 scene.fog=new T.FogExp2(0xc0ad98,.0105)
 let sun=new T.DirectionalLight(0xffcc89,3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:.1,far:90});sun.shadow.normalBias=.035;sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun,sun.target,new T.HemisphereLight(0xffefda,0xa0abc1,1.9))
 return (cam,t,x,z)=>{sun.position.set(x-14,32,z-11);sun.target.position.set(x,0,z);skyFrame(cam,t)}
}
