import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const canvas = document.querySelector('canvas');
const status = document.querySelector('output');
try {
  start();
} catch (error) {
  status.textContent = 'Der Prüfstand benötigt WebGL 2. Bitte in einem Browser mit aktiver 3D-Grafik öffnen.';
  console.error(error);
}

function start() {
  const renderer = new THREE.WebGLRenderer({canvas, antialias:false});
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x3d5053);
  scene.fog = new THREE.FogExp2(0x3d5053,.048);
  const camera = new THREE.PerspectiveCamera(33,1,.1,60);
  const controls = new OrbitControls(camera,canvas);
  controls.enablePan=false;
  controls.minDistance=3.5; controls.maxDistance=13;
  controls.minPolarAngle=.24; controls.maxPolarAngle=Math.PI*.49;
  function home() {
    const distance = Math.max(7.4,9.3/camera.aspect);
    controls.target.set(.12,.84,0);
    camera.position.set(.49,.34,.80).normalize().multiplyScalar(Math.min(distance,13)).add(controls.target);
    controls.update();
  }

  const light = new THREE.DirectionalLight(0xffe1ae,2.4);
  light.position.set(4,8,3); scene.add(light);
  const rim = new THREE.DirectionalLight(0xa3dddf,1.8);
  rim.position.set(-3,3,-5); scene.add(rim,new THREE.HemisphereLight(0xf8f0ce,0x687878,1.55));
  // Kleine indizierte Farbflächen und ein schmaler Abriebsaum folgen dem Plattenprofil.
  const pixels = new Uint8Array(32*16*4);
  for(let y=0;y<16;y++)for(let x=0;x<32;x++){
    const v=(x*19+y*31+(x*y)%17)%29;
    let n=166+v;
    if(x===27||x===28)n=230+v%20;
    if((x+2*y)%21===0)n-=35;
    pixels.set([n,n,n,255],4*(y*32+x));
  }
  const texture=new THREE.DataTexture(pixels,32,16);
  texture.magFilter=texture.minFilter=THREE.NearestFilter; texture.needsUpdate=true;
  const mat=(color,map=null)=>new THREE.MeshStandardMaterial({color,map,flatShading:true,roughness:.88});
  const shell=[mat(0xb66739,texture),mat(0xd18a48,texture),mat(0xab5c38,texture)];
  const keratin=mat(0xe3af68),hide=mat(0x49746a),crease=mat(0x263e3c),jaw=mat(0x78836a);
  const eye=new THREE.MeshBasicMaterial({color:0xffd64d});
  const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
  const group=(parent)=>{const g=new THREE.Group();parent.add(g);return g};
  function mesh(parent,geo,m,x=0,y=0,z=0){
    const obj=new THREE.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function pebble(parent,x,y,z,rx,ry,rz,m){
    const obj=mesh(parent,new THREE.SphereGeometry(1,10,6),m,x,y,z);
    obj.scale.set(rx,ry,rz);return obj;
  }
  const up=vec(0,1,0);
  function bone(parent,a,b,rA,rB,m){
    const delta=b.clone().sub(a);
    const obj=mesh(parent,new THREE.CylinderGeometry(rB,rA,delta.length(),7),m);
    obj.position.copy(a).lerp(b,.5);obj.quaternion.setFromUnitVectors(up,delta.normalize());return obj;
  }
  // Vier geformte Querschnitte: aufgewölbter Schild mit rückwärts gezogenen Seitenlappen.
  function shield(parent,x,y,length,width,height,m){
    const pos=[],uv=[],idx=[];
    const rings=[[.48,.72,.72],[.27,.99,.97],[-.26,1,1],[-.52,.90,.88]];
    for(let i=0;i<rings.length;i++)for(let j=0;j<=12;j++){
      const angle=(j/12-.5)*Math.PI*1.12,side=Math.abs(Math.sin(angle));
      const [along,spread,lift]=rings[i];
      pos.push(length*(along-.34*side**2),height*(lift*Math.cos(angle)-.13*side**3),width*spread*Math.sin(angle));
      uv.push(i/3,j/12);
      if(i&&j){const k=i*13+j;idx.push(k-14,k-13,k,k-14,k,k-1)}
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
    m.side=THREE.DoubleSide;return mesh(parent,geo,m,x,y,0);
  }
  const body=group(scene);
  pebble(body,-.15,.98,0,1.76,.43,.60,hide);
  for(let i=0;i<6;i++){
    const x=-1.46+i*.47, fullness=Math.sin((i+.6)/6.3*Math.PI);
    shield(body,x,1.08,.78,.49+.25*fullness,.35+.30*fullness,shell[i%3]);
    for(const side of [-1,1]){
      const width=.49+.25*fullness;
      // Einzelne randständige Schuppen brechen den geraden Saum jeder Rückenplatte.
      const cheek=pebble(body,x-.12,1.09,side*width*.94,.235,.145,.065,shell[(i+1)%3]);
      cheek.rotation.z=.30;
      pebble(body,x-.07,1.12,side*(width+.01),.043,.038,.022,keratin);
    }
    bone(body,vec(x+.03,1.29+.28*fullness,0),vec(x-.21,1.54+.33*fullness,0),.115,.014,keratin);
  }
  for(let i=0;i<3;i++){
    const x=-1.58-i*.27,t=1-i*.22;
    pebble(body,x,.93-i*.075,0,.45*t,.26*t,.34*t,hide);
    shield(body,x,.98-i*.075,.43*t,.35*t,.24*t,shell[2]);
  }
  const head=group(body);head.position.set(1.57,1.14,0);
  pebble(head,.09,-.03,0,.54,.29,.40,hide);
  pebble(head,.32,-.15,0,.38,.14,.34,jaw);
  shield(head,.06,.035,.76,.44,.31,shell[1]);
  for(const s of [-1,1]){
    pebble(head,.28,.09,s*.32,.16,.104,.071,crease);
    pebble(head,.31,.09,s*.365,.082,.060,.036,eye);
    const base=vec(.31,-.07,s*.25),mid=vec(.62,-.12,s*.36),tip=vec(.83,.01,s*.31);
    bone(head,base,mid,.105,.08,jaw);bone(head,mid,tip,.08,.009,keratin);
    bone(head,vec(-.13,.12,s*.28),vec(-.41,.43,s*.45),.11,.012,keratin);
  }
  const legs=[];
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const leg=group(body);leg.position.set(-1.03+i*.91,.96,side*.46);
    const sweep=(i-1)*.19;
    const knee=vec(sweep,.06,side*.49),ankle=vec(sweep-.13,-.69,side*.25);
    bone(leg,vec(0,0,0),knee,.16,.12,hide);
    const shin=group(leg);shin.position.copy(knee);
    pebble(shin,0,0,0,.16,.15,.15,shell[1]);
    bone(shin,vec(0,0,0),ankle,.115,.073,crease);
    bone(shin,ankle.clone().multiplyScalar(.13),ankle.clone().multiplyScalar(.70),.126,.091,jaw);
    const foot=group(shin);foot.position.copy(ankle);
    pebble(foot,0,-.03,0,.11,.10,.10,hide);
    bone(foot,vec(0,-.04,0),vec(.11,-.22,side*.09),.08,.062,hide);
    for(const toe of [-1,1])bone(foot,vec(.09,-.22,side*.09),vec(.27,-.25,side*.09+toe*.07),.057,.009,keratin);
    legs.push({leg,shin,foot,side,offset:(i+(side>0?1:0))%2*Math.PI+i*.12});
  }
  const plinth=mat(0x56605b);
  mesh(scene,new THREE.CylinderGeometry(3.12,3.22,.19,32),plinth,0,-.09,0);
  mesh(scene,new THREE.CylinderGeometry(3.02,3.10,.06,32),mat(0x778073),0,.001,0);
  pebble(scene,0,.041,0,2.05,.008,.89,mat(0x404c46));
  const floor=mesh(scene,new THREE.PlaneGeometry(100,100),mat(0x465254),0,-.205,0);floor.rotation.x=-Math.PI/2;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  resize();home();new ResizeObserver(resize).observe(canvas);
  document.querySelector('#home').onclick=home;
  const button=document.querySelector('#play');
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,phase=.55,last=null;
  function label(){button.textContent=playing?'Anhalten':'Abspielen'}
  button.onclick=()=>{playing=!playing;label()};label();
  function render(now){
    if(playing&&last!==null)phase+=Math.min((now-last)/1000,.075)*3.5;
    last=now;body.position.y=.014*Math.cos(2*phase);
    for(const {leg,shin,foot,side,offset} of legs){
      const t=phase+offset,lift=Math.max(0,Math.sin(t));
      leg.rotation.y=side*.27*Math.cos(t);
      leg.rotation.x=-side*.16*lift;
      shin.rotation.x=-side*.23*lift;
      foot.rotation.x=side*.30*lift;
    }
    head.rotation.z=.022*Math.cos(phase);renderer.render(scene,camera);
    if(status.textContent)status.textContent='';
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}