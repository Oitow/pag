import * as T from './vendor/three.js'
import {node,rod,tri,finish,PI,sin,cos,tau,rand} from './art.js'
import {drake,poseDrake} from './drake.js'
import {poseKnight,poseKing,ease} from './motion.js'
export const cast=[
 {name:'Ascheritterin',role:'Spielfigur',height:1.04,span:1.27,radius:1.57,clips:[['Atmen',4.49],['Schwerthieb',1.22],['Ausweichrolle',1.18],['Lauf',1.45],['Treffer',1.1],['Niederlage',2.14]]},
 {name:'Der Hirschkönig',role:'Wächter des Moors',height:3.72,span:3.89,radius:4.71,clips:[['Atmen',7.31],['Doppelschlag',3.09],['Wischer',2.57],['Brüllen',2.4],['Gang',3.62],['Treffer',1.69],['Niederlage',3.04]]},
 {name:'Skarra',role:'Die Glutmutter',height:2.73,span:6.11,radius:6.69,clips:[['Atmen',7.8],['Brüllen',3.95],['Biss',2.48],['Flügelschlag',4.78]]}
]
export function makeStudio(hero,beast){
 const scene=new T.Scene(),dragon=drake(scene),actors=[hero,beast,dragon],stage=node(scene)
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}',fragmentShader:`varying vec2 v;
 float hash(vec2 p){return fract(sin(dot(mod(p,113.),vec2(23.4,11.38)))*4652.347);}
 float noise(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
 return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),b.x),b.y);}
 void main(){
 float d=distance((v-vec2(.5,.53))*vec2(1.09,1.),vec2(0.));
 float light=1.-smoothstep(.0,.68,d);
 float grain=fract(sin(dot(mod(gl_FragCoord.xy,87.),vec2(2.07,19.5)))*4156.23);
 vec2 q=v*vec2(5.,7.)+vec2(21.,8.);
 float mist=.54*noise(q)+.25*noise(2.4*q)+.15*noise(5.2*q)+.06*noise(12.*q);
 vec3 col=mix(vec3(.017,.021,.023),vec3(.385,.447,.443),pow(light,1.17)*(.48+mist));
 col+=vec3(.16,.047,.015)*smoothstep(.2,.7,v.x)*light*mist;
 col*=1.-.78*smoothstep(.22,.44,.53-v.y);

 gl_FragColor=vec4(col+grain*.029,1.);
 }`}))
 sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky)
 scene.add(new T.HemisphereLight(0xc8d3dd,0x897f7a,1.03))
 function lamp(x,y,z,c,v){
  let l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l);return l
 }
 let key=lamp(-4,9,6,0xf6e9d8,2.87)
 lamp(-5,4,-5,0xa9d2ec,4.9);lamp(5,3,-4,0xff9053,4.27);lamp(3,2,5,0xcacccd,.88)
 key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.018;key.shadow.bias=-.0002
 const point=(a,r,y)=>[sin(a)*r,y,cos(a)*r]
 rod(stage,0x282728,[0,-.115,0],[0,-.002,0],1.02,1,80)
 for(let i=0;i<96;i++){
  let a=tau*i/96,b=tau*(i+1)/96
  for(let [r,y] of [[.978,.001],[1.007,-.048],[.83,.001],[.791,.001]])rod(stage,0x645540,point(a,r,y),point(b,r,y),.0025,.0025,4)
  tri(stage,point(a,.947,.001),point(a+.033,.92,.001),point(b,.947,.001),0x463c32)
  if(i%4==0)tri(stage,point(a-.049,.864,.001),point(a,.946,.001),point(a+.049,.864,.001),0x695b47)
 }
 finish()
 const shadow=new T.Mesh(new T.PlaneGeometry(1.51,1.1),new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.02,.012,.02,.86*pow(max(0.,1.-dot(v,v)),2.));}'}))
 shadow.rotation.x=-PI/2;shadow.position.y=.003;stage.add(shadow)
 const specks=new T.BufferGeometry(),p=[]
 for(let i=0;i<123;i++){let a=rand()*tau,d=1.14+rand()*.63;p.push(d*sin(a),rand()*1.56,d*cos(a))}
 specks.setAttribute('position',new T.Float32BufferAttribute(p,3))
 const dust=new T.Points(specks,new T.PointsMaterial({color:0xc79976,size:.01,transparent:true,opacity:.66,depthWrite:false}));stage.add(dust)
 const jawLight=new T.PointLight(0xd92d0c,0,2.1);dragon.jaw.add(jawLight);jawLight.position.set(0,.29,1.26)
 return {scene,actors,show(i){
   actors.forEach((r,j)=>{scene.add(r.root);r.root.visible=j===i;r.root.position.set(0,0,0);r.root.rotation.set(0,0,0)})
   const {radius}=cast[i]
   stage.scale.setScalar(radius);dust.material.size=.009*radius
   const c=key.shadow.camera,b=radius*1.48
   Object.assign(c,{left:-b,right:b,bottom:-b,top:b,near:.1,far:32});c.updateProjectionMatrix()
 },frame(camera,i,clip,time,angle,tilt,zoom,elapsed=0){
   let spec=cast[i],f=time/spec.clips[clip][1],hurt=k=>clip===k?Math.sin(PI*ease(f,0,.51)):0
   if(i===2){poseDrake(dragon,time+elapsed,clip,f);jawLight.intensity=dragon.jaw.rotation.x*3.52}
   if(i===1)poseKing(beast,time+elapsed,+(clip===4),tau*2*f,clip,clip>=1&&clip<=3?f:0,hurt(5),clip===6?time:0)
   if(i===0)poseKnight(hero,time+elapsed,+(clip===3),tau*3*f,clip,Math.min(1,time/(clip===1?.664:.605)),hurt(4),clip===5?time:0)
   dust.rotation.y=(time+elapsed)*.029
   let h=spec.height,aspect=camera.aspect
   const ext=i==2?(clip==3||clip==1?7.21:6.12):i==1?(clip===3||clip===6?5.72:clip==1||clip==2?5.19:3.93):clip===1?2.19:clip===0?1.39:1.92
   const depth=i==2?4.1:i==1?1.69:.5,half=Math.max(h*(i==2?(clip===1||clip===3?2.24:1.76):1.495),ext/aspect)
   let distance=half*2.7+depth*.75
   let aim=h*(1+.082*(zoom-1))
   // Follow the head on the last zoom step, even while the pose is changing.
   const focus=ease(.66-zoom,0,.21)
   const target=actors[i].head.localToWorld(new T.Vector3(0,i===0?-.11:i===1?-.24:0,i===2?.8:0))
   const center=new T.Vector3(0,aim,0).lerp(target,focus)
   distance+=(Math.max(i===0?3.51:i===1?10:12,(i===0?.389:i===1?1.31:1.55)/(.37*.45*aspect))-distance)*focus
   camera.fov=Math.atan(.37*zoom)*360/PI;camera.updateProjectionMatrix()
   camera.position.set(sin(angle)*distance*cos(tilt),distance*sin(tilt),cos(angle)*distance*cos(tilt)).add(center)
   camera.lookAt(center)
 }}
}
