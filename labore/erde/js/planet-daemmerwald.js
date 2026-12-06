import * as THREE from 'three';
import { hashSeed } from '../../../engine/core/rng.js';
import { baueForm } from '../../../engine/models/natur/riesenbaum-form.js';
import { createTeile, roehre, blob, farbe } from '../../../engine/models/natur/natur-basis.js';
import { GRAS_EBENE } from './gras-teppich.js';
import { daemmerLod, DAEMMER_FERN } from './daemmerwald-ort.js';

const HOEHE=108, RADIUS=5.45, Y=new THREE.Vector3(0,1,0);
const PAL=[farbe('#263527'),farbe('#374635'),farbe('#435143')];

function proviant(opts) {
  const x = baueForm(opts);
  const t = createTeile({seed:opts.seed, jitter:0.13}), c = createTeile({seed:opts.seed+20,jitter:0.14});
  const y = [-1.4,1.2,5,14,30,58,79,101,108];
  const rb=farbe('#574b41'), rz=farbe('#687366');
  roehre(t,y.map(h=>{const [a,b]=x.achse(h);return [a,h,b];}),y.map(h=>x.radius(h)),{seiten:8,farbeFn:(i,j)=>j%3===0?rz:rb});
  for(const w of x.wurzeln.slice(0,12)) {
    const n=w.punkte.length;
    const i=[0,Math.floor(n/3),Math.floor(2*n/3),n-1];
    roehre(t,i.map(i=>[w.punkte[i][0],Math.max(-1,w.oben[i]*0.55),w.punkte[i][2]]),i.map(i=>w.radien[i]),{seiten:4,farbe:rb});
  }
  for(const ast of x.krone.aeste.filter(a=>a.ordnung===1)) {
    const p=ast.punkte;
    roehre(t,[p[0],p[(p.length/2)|0],p.at(-1)].map(p=>p.slice(0,3)),[p[0][3],p[(p.length/2)|0][3],p.at(-1)[3]],{seiten:4,farbe:rb});
  }
  for(const [i,p] of x.krone.buschel.entries()) if (i%2===0 || i>=x.krone.buschel.length-2)
    blob(c,p.m,p.r*1.14,{stufe:0,sy:0.56,sx:1.04,sz:0.97,farbe:PAL[i%PAL.length],verformung:0.24});
  return { holz:t.geometrie(),krone:c.geometrie() };
}

export function createPlanetDaemmerwald(scene, region, planet, seed) {
  const radius=planet.radius;
  const opts={seed:hashSeed('wd-riese',seed),hoehe:HOEHE,stammRadius:RADIUS,wurzeln:7,wurzelWeite:20,detail:0.27};
  const {holz,krone}=proviant(opts);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.94});
  const laubmaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
  const gruppe=new THREE.Group(), dummy=new THREE.Object3D(), q=new THREE.Quaternion();
  const grob=new THREE.InstancedMesh(holz,material,region.baum.length);
  const laub=new THREE.InstancedMesh(krone,laubmaterial,region.baum.length);
  grob.receiveShadow=laub.receiveShadow=true; grob.frustumCulled=laub.frustumCulled=false;
  gruppe.add(grob,laub); scene.add(gruppe);
  let detail=null, worker=null, angefragt=false, signatur=0, zuletzt='';
  const anker=new THREE.Vector3(...region.mitte).multiplyScalar(radius);
  const vor=new THREE.Vector3(...region.ziel).projectOnPlane(Y.clone().fromArray(region.mitte)).normalize();
  const quer=vor.clone().cross(anker).normalize(), n=new THREE.Vector3();
  // Ein schmaler, erdiger Weg für die Silhouette und Staffelung. Null Gras auf dem Weg über den bestehenden Kartenpass.
  const pos=[], farben=[], d=new THREE.Color('#514839');
  const wegpunkt=(x,z) => {
    n.copy(anker).addScaledVector(vor,z).addScaledVector(quer,x+0.58*Math.sin(z*0.08)).normalize();
    const h=planet.oberflaeche(n.x,n.y,n.z,1);
    return n.clone().multiplyScalar(radius+h+0.085).sub(anker);
  };
  for(let i=0;i<64;i++){
    const z=-55+i*1.65,w=1.42+0.18*Math.sin(i*0.39),a=wegpunkt(-w,z),b=wegpunkt(w,z),
      c=wegpunkt(-w,z+1.65),e=wegpunkt(w,z+1.65);
    const ton=0.91+0.11*Math.sin(i*0.68)*Math.cos(i*0.24);
    for(const v of [a,b,c,b,e,c]) {pos.push(v.x,v.y,v.z);farben.push(d.r*ton,d.g*ton,d.b*ton);}
  }
  const pfadGeo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
    .setAttribute('color',new THREE.Float32BufferAttribute(farben,3));
  pfadGeo.computeVertexNormals();
  const e=pfadGeo.attributes.position.count;
  pfadGeo.setAttribute('gras',new THREE.BufferAttribute(new Float32Array(e*2),2));
  pfadGeo.setAttribute('nass',new THREE.BufferAttribute(new Float32Array(e),1));
  const pfadMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,side:THREE.DoubleSide});
  const pfad=new THREE.Mesh(pfadGeo,pfadMaterial); pfad.layers.enable(GRAS_EBENE); pfad.receiveShadow=true;
  gruppe.add(pfad);
  const abs=region.baum.map(p=>new THREE.Vector3(...p.richtung).multiplyScalar(radius+p.boden-0.64));
  let nahWar=new Set();
  const abstandZumGebiet=(cam)=>cam.distanceTo(anker);
  const cap=2;
  function ladeDetail() {
    if (angefragt) return; angefragt=true;
    try {
      worker=new Worker(new URL('./daemmerwald-worker.js',import.meta.url),{type:'module'});
      worker.onmessage=({data})=>{
        const g=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(data.position,3))
          .setAttribute('normal',new THREE.BufferAttribute(data.normal,3)).setAttribute('color',new THREE.BufferAttribute(data.farbe,3))
          .setIndex(new THREE.BufferAttribute(data.index,1));
        g.computeBoundingSphere();
        detail=new THREE.InstancedMesh(g,material,cap);
        detail.castShadow=detail.receiveShadow=true; detail.frustumCulled=false; detail.count=0;
        gruppe.add(detail);
        worker.terminate(); worker=null;
      };
      worker.onerror=()=>{worker?.terminate();worker=null;}; // grobe Stufe bleibt voll nutzbar
      worker.postMessage(opts);
    } catch { worker?.terminate();worker=null; }
  }
  const entfernung=region.baum.map((_,i)=>({i,ab:0}));
  function matrix(i) {
    const p=region.baum[i];
    dummy.position.copy(abs[i]).sub(anker);
    dummy.quaternion.setFromUnitVectors(Y,new THREE.Vector3(...p.richtung));
    q.setFromAxisAngle(Y,p.dreh); dummy.quaternion.multiply(q);
    dummy.scale.setScalar(p.skala); dummy.updateMatrix();
    return dummy.matrix;
  }
  const matrizen=region.baum.map((_,i)=>matrix(i).clone());
  for(let i=0;i<matrizen.length;i++) laub.setMatrixAt(i,matrizen[i]);
  laub.instanceMatrix.needsUpdate=true;
  function update(cam) {
    const ab = abstandZumGebiet(cam);
    gruppe.visible=ab<DAEMMER_FERN+235;
    if(!gruppe.visible){ if(zuletzt){zuletzt='';signatur++;} return; }
    gruppe.position.copy(anker).sub(cam);
    if(ab<245) ladeDetail();
    const nah=new Set();
    if(detail) {
      for(const d of entfernung) d.ab=abs[d.i].distanceTo(cam);
      entfernung.sort((a,b)=>a.ab-b.ab);
      for(const {i,ab} of entfernung) if(nah.size<cap && daemmerLod(ab,nahWar.has(i))===2) nah.add(i);
    }
    const key=(detail?'d:':'g:')+[...nah].sort((a,b)=>a-b).join(',');
    if(key===zuletzt)return;
    zuletzt=key;signatur++;nahWar=nah;
    grob.count=0;
    if(detail) detail.count=0;
    for(let i=0;i<abs.length;i++){
      const m=nah.has(i)?detail:grob;
      m.setMatrixAt(m.count++,matrizen[i]);
    }
    grob.instanceMatrix.needsUpdate=true;
    if(detail)detail.instanceMatrix.needsUpdate=true;
  }
  const pflanzenOrt=new THREE.Vector3();
  function frei(x,y,z,art) {
    const lokal=pflanzenOrt.set(x,y,z).sub(anker);
    if(lokal.lengthSq()>345**2)return false;
    const zPfad=lokal.dot(vor), xPfad=lokal.dot(quer)-0.58*Math.sin(zPfad*0.08);
    if(zPfad > -57 && zPfad < 53 &&
      (Math.abs(xPfad)<1.9 || (/fichte|birke|kiefer|tanne|eiche|buche|ahorn|weide|baum|akazie|olive/i.test(art??'') && Math.abs(xPfad)<9.5))) return true;
    return abs.some((m,i)=>(x-m.x)**2+(y-m.y)**2+(z-m.z)**2<(RADIUS*region.baum[i].skala+2.2)**2);
  }
  const hindernisse=abs.map((p,i)=>({x:p.x,y:p.y,z:p.z,r:RADIUS*region.baum[i].skala}));
  return { update, frei, hindernisse,
    get signatur(){return signatur;},
    get info(){return {baeume:abs.length,visible:gruppe.visible,nah:gruppe.visible ? detail?.count??0 : 0,
      grob:gruppe.visible ? grob.count : 0,
      dreiecke:gruppe.visible ? (grob.count*holz.attributes.position.count+laub.count*krone.attributes.position.count)/3
        +(detail?.count??0)*(detail?.geometry.index.count??0)/3 : 0};},
    dispose(){ worker?.terminate(); scene.remove(gruppe); grob.dispose(); laub.dispose();
      detail?.geometry.dispose(); detail?.dispose(); pfadGeo.dispose(); pfadMaterial.dispose(); holz.dispose(); krone.dispose(); material.dispose(); laubmaterial.dispose(); }
  };
}
