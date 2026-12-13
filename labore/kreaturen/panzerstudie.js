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
    controls.target.copy(root.position).add(new THREE.Vector3(.12,.84,0));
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
  const root=group(scene);
  const body=group(root);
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
    let sole=0;
    const contact=[],edges=[];
    for(const part of foot.children){
      part.updateMatrix();
      const vertices=part.geometry.getAttribute('position');
      const points=[];
      for(let j=0;j<vertices.count;j++){
        const v=vec(0,0,0).fromBufferAttribute(vertices,j).applyMatrix4(part.matrix);
        sole=Math.min(sole,v.y);points.push(v);
      }
      // Obere Flächen liegen vollständig über der Sohle; die übrigen Dreiecke liefern das Kontaktprofil.
      const index=part.geometry.index;
      const used=new Set();
      for(let j=0;j<index.count;j+=3){
        const tri=[points[index.getX(j)],points[index.getX(j+1)],points[index.getX(j+2)]];
        if(tri.every(v=>v.y>-.14))continue;
        tri.forEach((v,k)=>{used.add(v);edges.push([v,tri[(k+1)%3]])});
      }
      contact.push(...used);
    }
    legs.push({leg,shin,foot,side,knee,ankle,sole,contact,edges,offset:((i+(side>0?1:0))%2)*.5+i*.015});
  }
  const radius=2.1, turnPerStep=.24, stance=.62, surface=.031;
  const tau=Math.PI*2;
  // Die Höhenknicke sind gleichzeitig Kanten des gerenderten Felsnetzes.
  const ridge=[[-4.8,.13],[-2.5,.14],[-1.8,.23],[-.65,.56],[.25,.83],[.75,.84],[1.6,.65],[2.45,.39],[3.15,.28],[4.8,.25]];
  let rocky=true;
  function altitude(x,z){
    let i=1;
    while(i<ridge.length-1 && x>ridge[i][0])i++;
    const [x0,h0]=ridge[i-1],[x1,h1]=ridge[i];
    return h0+(h1-h0)*(x-x0)/(x1-x0)+.018*(z+radius);
  }
  function basalt(){
    const p=[],colors=[],palette=[0x5e696c,0x646b70,0x62696b,0x707779,0x60696c];
    function face(a,b,c,color){
      p.push(...a,...b,...c);
      const tint=new THREE.Color(color);
      for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
    }
    // Schräg versetzte Bruchkanten an den Flanken, vollständige Dreiecke bis zur Sohle.
    const rows=ridge.map(([x],i)=>Array.from({length:8},(_,j)=>{
      const z=-6.5+j*1.27+.15*Math.sin(i*1.8+j);
      return [x,altitude(x,z),z];
    }));
    for(let i=1;i<rows.length;i++)for(let j=1;j<8;j++){
      const a=rows[i-1][j-1],b=rows[i-1][j],c=rows[i][j],d=rows[i][j-1];
      face(a,b,d,palette[(i*3+j)%5]);face(b,c,d,palette[(i+j*3)%5]);
    }
    const rim=[...rows.map(r=>r[0]),...rows.at(-1).slice(1),...rows.slice(0,-1).reverse().map(r=>r[7]),...rows[0].slice(1,7).reverse()];
    rim.forEach((a,i)=>{
      const b=rim[(i+1)%rim.length],low=v=>[v[0]*1.02,-.2,(v[2]+radius)*1.02-radius];
      face(a,b,low(a),0x414c51);face(b,low(b),low(a),0x50595b);
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    const slab=mesh(scene,g,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
    const seams=[];
    for(let i=1;i<rows.length-1;i++)for(let j=1;j<7;j++){
      if((i*7+j*11)%6>1)continue;
      const a=rows[i][j],b=rows[i][j+1],c=rows[i+1][j+1];
      seams.push(a[0],a[1]+.002,a[2],b[0],b[1]+.002,b[2]);
      seams.push(b[0],b[1]+.002,b[2],b[0]+.35*(c[0]-b[0]),b[1]+.002+.35*(c[1]-b[1]),b[2]+.35*(c[2]-b[2]));
    }
    const cracks=new THREE.BufferGeometry();
    cracks.setAttribute('position',new THREE.Float32BufferAttribute(seams,3));
    slab.add(new THREE.LineSegments(cracks,new THREE.LineBasicMaterial({color:0x454e50})));
    return slab;
  }
  // Stützhöhe des ganzen Fußes einschließlich der Schnittpunkte mit Felskanten.
  function support(limb,target,yaw){
    const co=Math.cos(yaw),si=Math.sin(yaw);
    let height=-Infinity,xMin=Infinity,xMax=-Infinity;
    for(const v of limb.contact){
      v.wx=target.x+co*v.x+si*v.z;
      v.wz=target.z-si*v.x+co*v.z;
      xMin=Math.min(xMin,v.wx);xMax=Math.max(xMax,v.wx);
      height=Math.max(height,altitude(v.wx,v.wz)-v.y);
    }
    for(const [x] of ridge){
      if(x<=xMin||x>=xMax)continue;
      for(const [a,b] of limb.edges){
        if((a.wx-x)*(b.wx-x)>=0)continue;
        const u=(x-a.wx)/(b.wx-a.wx);
        height=Math.max(height,altitude(x,a.wz+u*(b.wz-a.wz))-(a.y+u*(b.y-a.y)));
      }
    }
    return height;
  }
  function route(cycle){
    const yaw=cycle*turnPerStep;
    return vec(radius*Math.sin(yaw),0,radius*(Math.cos(yaw)-1));
  }
  function landing(limb,cycle){
    const local=limb.leg.position.clone().add(limb.knee).add(limb.ankle);
    if(rocky)local.z-=limb.side*.13;
    local.y=surface-limb.sole;
    return local.applyAxisAngle(up,cycle*turnPerStep).add(route(cycle));
  }
  function pose(cycle){
    const previous=root.position.clone();
    root.position.copy(route(cycle));root.rotation.y=cycle*turnPerStep;
    const forward=vec(Math.cos(root.rotation.y),0,-Math.sin(root.rotation.y));
    const terrainAt=d=>altitude(root.position.x+d*forward.x,root.position.z+d*forward.z);
    const back=terrainAt(-.95),front=terrainAt(.95);
    if(rocky)root.position.y=(front+back)/2-surface;
    const delta=root.position.clone().sub(previous);
    controls.target.add(delta);camera.position.add(delta);
    // Last nach links/rechts verlagern, während jeweils drei Füße tragen.
    body.position.set(0,(rocky?-.10:-.04)+.012*Math.cos(2*tau*cycle),.048*Math.sin(tau*cycle));
    body.rotation.x=.036*Math.sin(tau*cycle);
    body.rotation.z=rocky?Math.atan2(front-back,1.90):0;
    if(rocky){
      const lateral=vec(-forward.z,0,forward.x);
      const heightAtSide=d=>altitude(root.position.x+d*lateral.x,root.position.z+d*lateral.z);
      body.rotation.x-=Math.atan2(heightAtSide(.91)-heightAtSide(-.91),1.82);
      // Um die Hüfthöhe kippen, damit Neigung die Beine nicht seitlich aus ihrer Reichweite zieht.
      body.position.x+=Math.sin(body.rotation.z)*.96;
      body.position.z-=Math.sin(body.rotation.x)*.96;
    }
    head.rotation.z=.021*Math.cos(tau*cycle);
    body.updateWorldMatrix(true,false);
    for(const limb of legs){
      const {leg,shin,foot,knee,ankle,side,offset}=limb;
      const step=Math.floor(cycle+offset),phase=cycle+offset-step;
      const mid=step-offset+stance/2;
      const swing=THREE.MathUtils.clamp((phase-stance)/(1-stance),0,1);
      const ease=swing*swing*(3-2*swing);
      const target=landing(limb,mid).lerp(landing(limb,mid+1),ease);
      const yaw=(mid+ease)*turnPerStep;
      if(rocky)target.y=support(limb,target,yaw);
      target.y+=(rocky?.29:.22)*Math.sin(Math.PI*swing)**2;
      const direction=body.worldToLocal(target).sub(leg.position);
      const distance=direction.length(),axis=direction.clone().normalize();
      // Zweigliedrige IK: Der nach außen zeigende Pol hält das Knie auf seiner Seite.
      const pole=vec(0,.35,side);
      pole.addScaledVector(axis,-pole.dot(axis)).normalize();
      const along=(knee.lengthSq()-ankle.lengthSq()+distance*distance)/(2*distance);
      const bend=Math.sqrt(Math.max(0,knee.lengthSq()-along*along));
      const upper=axis.multiplyScalar(along).addScaledVector(pole,bend);
      leg.quaternion.setFromUnitVectors(knee.clone().normalize(),upper.clone().normalize());
      const lower=direction.sub(upper).applyQuaternion(leg.quaternion.clone().invert());
      shin.quaternion.setFromUnitVectors(ankle.clone().normalize(),lower.normalize());
      // Die Zehen behalten beim Abrollen die Richtung ihres Bodenkontakts.
      const worldFoot=new THREE.Quaternion().setFromAxisAngle(up,yaw);
      foot.quaternion.copy(shin.getWorldQuaternion(new THREE.Quaternion()).invert()).multiply(worldFoot);
    }
  }
  const plinth=mat(0x56605b);
  const flat=group(scene),rock=basalt();
  mesh(flat,new THREE.CylinderGeometry(4.35,4.45,.19,48),plinth,0,-.09,-radius);
  mesh(flat,new THREE.CylinderGeometry(4.28,4.35,.06,48),mat(0x778073),0,.001,-radius);
  const shadow=pebble(root,0,.041,0,2.05,.008,.89,mat(0x404c46));
  const terrain=document.querySelector('#terrain');
  function mode(){
    flat.visible=shadow.visible=!rocky;rock.visible=rocky;
    terrain.textContent=rocky?'Fels':'Ebene';terrain.setAttribute('aria-pressed',String(rocky));
  }
  terrain.onclick=()=>{rocky=!rocky;mode()};mode();
  const floor=mesh(scene,new THREE.PlaneGeometry(100,100),mat(0x465254),0,-.205,0);floor.rotation.x=-Math.PI/2;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  }
  resize();home();new ResizeObserver(resize).observe(canvas);
  document.querySelector('#home').onclick=home;
  const button=document.querySelector('#play');
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,phase=0,last=null;
  function label(){button.textContent=playing?'Anhalten':'Abspielen'}
  button.onclick=()=>{playing=!playing;label()};label();
  let previousPhase=null,previousTerrain=null;
  function render(now){
    if(playing&&last!==null)phase+=Math.min((now-last)/1000,.075)*3.5;
    last=now;
    if(previousPhase!==phase||previousTerrain!==rocky){
      pose(phase/tau);previousPhase=phase;previousTerrain=rocky;
    }
    renderer.render(scene,camera);
    if(status.textContent)status.textContent='';
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}