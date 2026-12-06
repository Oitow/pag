// Selbst erzeugte Requisiten als ein Batch; kein Inventar- oder Spielstandeingriff.
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TYPEN = ['Vorräte', 'Töpferware', 'Reisegepäck'];
const STARTS = [[.8,3.1],[-1.6,4.2],[1.8,7.2],[-2.8,10.5],[3.1,13.3],[-1.8,16],[3,18.3],[1.45,.9],[1.7,-1.3],[-1.4,1.9],[-1.4,-.9]];
const ACHSE = [[0,0],[.5,0],[-.5,0],[0,.5],[0,-.5]];
export function createWildgrundClutter({THREE, scene, seed, richtung, vorn, radius, planet, boden, maxEnsembles=3}) {
  const oben=richtung.clone().normalize(), vor=vorn.clone().projectOnPlane(oben).normalize();
  const rechts=new THREE.Vector3().crossVectors(vor,oben);
  const anker=oben.clone().multiplyScalar(radius), probe=new THREE.Vector3();
  const zufall=rng(hashSeed('wildgrund-clutter',seed));
  const gruppen=[], teile=[], farbe=new THREE.Color(), up=new THREE.Vector3(0,1,0);
  let objekte=0, batch=null, mat=null, geloscht=false, trefferAnker=null;
  const gruppe=new THREE.Group();
  scene.add(gruppe);
  function ort(x,z) {
    probe.copy(oben).addScaledVector(rechts,x/radius).addScaledVector(vor,z/radius).normalize();
    const p=planet.probe(probe.x,probe.y,probe.z,1);
    if(!Number.isFinite(p.h) || p.h<=Math.max(1,(p.wasser ?? -Infinity)+.8) || p.fluss || p.lava>.01) return null;
    const hb=boden?.(probe.x,probe.y,probe.z,p);
    return {d:probe.clone(), h:Number.isFinite(hb) ? hb : p.h};
  }
  for(const [x0,z0] of STARTS) {
    if(gruppen.length>=Math.max(0,Math.min(3,maxEnsembles|0)))break;
    const x=x0+(zufall()-.5)*.8, z=z0+(zufall()-.5)*.55;
    const flaeche=ACHSE.map(([dx,dz])=>ort(x+dx,z+dz));
    const o=flaeche[0];
    if(!o || flaeche.some(p=>!p || Math.abs(p.h-o.h)>.19))continue;
    const n=gruppen.length, typ=TYPEN[n];
    if(n===0) {
      const p=ort(x+.49,z-.36) ?? o;
      trefferAnker=p.d.clone().multiplyScalar(radius+p.h);
    }
    const sz=new THREE.Object3D();
    sz.position.copy(o.d).multiplyScalar(radius+o.h-.025).sub(anker);
    sz.quaternion.setFromUnitVectors(up,o.d);
    sz.rotateY((zufall()-.5)*Math.PI*2);
    sz.scale.setScalar(.91+.19*zufall());
    sz.updateMatrix();
    gruppen.push({typ,richtung:o.d.toArray(),hoehe:o.h});
    function teil(g, x,y,z, ton, rY=0,rZ=0,rX=0) {
      if(rX)g.rotateX(rX);
      if(rZ)g.rotateZ(rZ);
      if(rY)g.rotateY(rY);
      g.translate(x,y,z); g.applyMatrix4(sz.matrix);
      const c=new Float32Array(g.attributes.position.count*3);
      farbe.setHex(ton).multiplyScalar(.91+.17*zufall());
      for(let i=0;i<c.length;i+=3){c[i]=farbe.r;c[i+1]=farbe.g;c[i+2]=farbe.b;}
      g.setAttribute('color',new THREE.BufferAttribute(c,3));
      teile.push(g);
    }
    const box=(x,y,z,breite,hoehe,tiefe,ton,rY=0,rZ=0)=>teil(new THREE.BoxGeometry(breite,hoehe,tiefe),x,y,z,ton,rY,rZ);
    const topf=(x,y,z,s,ton,drehung=0)=>{
      const profil=[[.06,0],[.18,0],[.24,.13],[.23,.29],[.15,.42],[.17,.45],
        [.13,.45],[.11,.41],[.18,.27],[.18,.13],[.09,.055]].map(([r,h])=>new THREE.Vector2(r*s,h*s));
      teil(new THREE.LatheGeometry(profil,10),x,y,z,ton,.4,drehung);
      objekte++;
    };
    const sack=(x,z,s,ton,y=0)=>{
      const g=new THREE.IcosahedronGeometry(.27*s,1).scale(.98,.68,.83);
      teil(g,x,y+.16*s,z,ton,-.7);
      teil(new THREE.BoxGeometry(.23*s,.038*s,.044*s),x,y+.145*s,z-.205*s,0x806344,.07);
      objekte++;
    };
    const holz=[0x67432b,0x805a37,0x926a46,0x745237];
    if(n===0) {
      box(0,.2,0,.61,.40,.44,0x4c3525);
      for(let i=0;i<4;i++) {
        const xx=(i-1.5)*.152, yy=(i+.5)*.101;
        box(xx,.409,0,.144,.024,.48,holz[i]);
        box(0,yy,.237,.62,.093,.027,holz[(i+2)%4]);
      }
      for(const x of [-.252,.252])box(x,.214,.257,.057,.424,.028,0x9e7547);
      box(0,.23,.263,.53,.056,.025,0x93633d,0,.44);
      objekte++;
      sack(.56,.13,.86,0x987954);
      topf(-.51,.02,.08,.72,0xaa6042);
    } else if(n===1) {
      topf(-.2,.01,0,1.08,0xa45b3e);
      topf(.31,.03,.13,.78,0xb77b51,-.47);
      teil(new THREE.CylinderGeometry(.20,.15,.07,9),-.11,.037,-.35,0x734333,.37,.09);
      objekte++;
      for(let i=0;i<4;i++) {
        const g=new THREE.TetrahedronGeometry(.085+.045*zufall()).scale(1,.26,.81);
        teil(g,.14+(zufall()-.5)*.43,.035,.29+zufall()*.17,i%2?0xa66041:0x864533,i*.8);
        objekte++;
      }
    } else {
      sack(-.18,-.07,1.35,0x847953);
      sack(.25,.14,.95,0xb09965);
      teil(new THREE.CylinderGeometry(.11,.11,.63,9),.12,.115,-.38,0x565746,.12,Math.PI*.5);
      for(const x of [-.08,.32]) {
        teil(new THREE.CylinderGeometry(.118,.118,.043,9),x,.115,-.38-(x-.12)*.12,0x8c663b,.12,Math.PI*.5);
      }
      objekte++;
    }
  }
  if(teile.length) {
    const kompatibel=teile.map(g=>g.index ? g.toNonIndexed() : g);
    const geo=mergeGeometries(kompatibel);
    mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92});
    batch=new THREE.Mesh(geo,mat);
    batch.name='Wildgrund · Requisiten';
    batch.receiveShadow=true;
    gruppe.add(batch);
    for(const g of new Set([...teile,...kompatibel]))g.dispose();
  }
  const info={gruppen:gruppen.length,objekte,dreiecke:(batch?.geometry.attributes.position.count ?? 0)/3,orte:gruppen};
  return {gruppe,info,trefferAnker,update(kamera,sichtbar=true) {
    gruppe.visible=!!(batch && sichtbar && !geloscht && kamera.distanceToSquared(trefferAnker)<110**2);
    if(gruppe.visible)gruppe.position.copy(anker).sub(kamera);
  },dispose() {
    if(geloscht)return;
    geloscht=true;
    scene.remove(gruppe);
    batch?.geometry.dispose(); mat?.dispose();
  }};
}
