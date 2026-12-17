import * as T from 'three';
import { createWasserGlanz } from '../../../engine/world/wasser-glanz.js';
import { stoffe } from './bildsprache.js';

// Einmal pro Geländeform das Bodenprofil der Mulde hinterlegen. Ein Ring
// außerhalb der nassen Zellen schließt das Ufer auch bei vollem Becken.
function spiegel(mulde,nah) {
  const {felder,x,z,tief,rand,schritt}=mulde;
  let r=0;
  for(const f of felder) r=Math.max(r,Math.abs(f.x-x),Math.abs(f.z-z));
  const n=Math.round(r/schritt)+1,breite=2*n+1;
  const g=new T.PlaneGeometry(2*n*schritt,2*n*schritt,2*n,2*n).rotateX(-Math.PI/2);
  const hoehen=new Float32Array(breite*breite).fill(NaN);
  const index=(i,j)=>(j+n)*breite+i+n;
  for(const f of felder) hoehen[index(Math.round((f.x-x)/schritt),Math.round((f.z-z)/schritt))]=f.y-tief;
  // Keine Verbindung zur tieferen Rückseite des Damms oder zu Nachbarmulden.
  for(const f of felder) {
    const i=Math.round((f.x-x)/schritt),j=Math.round((f.z-z)/schritt);
    for(let b=j-1;b<=j+1;b++) for(let a=i-1;a<=i+1;a++) {
      const k=index(a,b);
      if(Number.isNaN(hoehen[k])) hoehen[k]=Math.max(rand+.04,nah.bodenHoehe(x+a*schritt,z+b*schritt))-tief;
    }
  }
  for(let i=0;i<hoehen.length;i++) if(Number.isNaN(hoehen[i])) hoehen[i]=rand-tief+.04;
  g.setAttribute('grund',new T.BufferAttribute(hoehen,1));
  return g;
}

export function createMuldenbild(welt) {
  const {anker,nahwelt:nah}=welt;
  const ort=new T.Group(),mat=new T.MeshPhongMaterial({
    color:stoffe.wasser,emissive:stoffe.schimmer,specular:0x9ff4f8,shininess:30,
    transparent:true,opacity:.87,depthWrite:false
  });
  const stand={value:new T.Vector3()};
  // Der Pegel verschiebt die ganze Ebene. Pro Pixel nur den überfluteten
  // Teil zeichnen, am Auftreffpunkt laufen kleine Ringe nach außen.
  const glanz=createWasserGlanz(mat,{groesse:.095,staerke:.16,glitzer:.36,tempo:1.6});
  const mitGlanz=mat.onBeforeCompile;
  mat.onBeforeCompile=(sh,renderer)=>{
    mitGlanz.call(mat,sh,renderer);
    sh.uniforms.uStand=stand;
    sh.vertexShader='attribute float grund; varying float vGrund;\n'+sh.vertexShader
      .replace('#include <project_vertex>',`#include <project_vertex>
        vGrund = grund;
        vGlanzPos = position;`); // Lokale Wellen bleiben beim Gehen am Ort.
    sh.fragmentShader='uniform vec3 uStand; varying float vGrund;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float tiefe = uStand.x - vGrund;
        if(tiefe <= 0.) discard;
        float saumband = 1. - smoothstep(.0,.08,tiefe);
        float abstand = length(vGlanzPos.xz);
        float welle = max(0.,cos(abstand * 37. - uStand.y));
        float ring = uStand.z * (1.-smoothstep(.0,.62,abstand)) * pow(welle,5.);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.58,.93,.95),.32*saumband+.61*ring);
        diffuseColor.a *= smoothstep(.0,.028,tiefe);`);
  };
  mat.customProgramCacheKey=()=>'muldenwasser-1';
  const wasser=new T.Mesh(new T.BufferGeometry(),mat);
  const strom=new T.InstancedMesh(new T.IcosahedronGeometry(.048,0),new T.MeshPhongMaterial({color:0x8ae6f3,emissive:0x275f72,specular:0xc2f9ff,shininess:20}),56);
  strom.frustumCulled=false;
  strom.instanceMatrix.setUsage(T.DynamicDrawUsage);
  ort.add(wasser,strom);
  ort.visible=false;
  anker.add(ort);
  const p=new T.Vector3(),m=new T.Matrix4(),inv=new T.Quaternion();
  const hoch=new T.Vector3(0,1,0),bahn=new T.Vector3(),drehung=new T.Quaternion(),form=new T.Vector3();
  let zuletzt=null;
  function bild(mulde,liter,quelle,zeit) {
    ort.visible=!!mulde && (liter>0 || !!quelle);
    if(!ort.visible) return;
    if(zuletzt!==mulde) {
      zuletzt=mulde;
      const {x,z,tief}=mulde;
      ort.position.fromArray(nah.zuWelt(x,tief,z));
      const oben=ort.position.clone().normalize();
      const ost=p.fromArray(nah.zuWelt(x+1,tief,z)).sub(ort.position).projectOnPlane(oben).normalize();
      ort.quaternion.setFromRotationMatrix(m.makeBasis(ost,oben,ost.clone().cross(oben)));
      inv.copy(ort.quaternion).invert();
      wasser.geometry.dispose();
      wasser.geometry=spiegel(mulde,nah);
    }
    const h=mulde.pegel(liter)-mulde.tief;
    wasser.position.y=h-Math.min(.002,h*.05); // Abstand zur ebenen Dammkrone gegen Flimmern.
    wasser.visible=liter>0;
    stand.value.set(h,(zeit*15)%(2*Math.PI),quelle?1:0);
    glanz.update(zeit);
    strom.visible=!!quelle;
    if(!quelle) return;
    p.copy(quelle).sub(ort.position).applyQuaternion(inv);
    // Ein einziger instanzierter Strahl inklusive der aufspringenden Tropfen.
    for(let i=0;i<48;i++) {
      const t=(zeit*1.35+i/48)%1;
      bahn.set(-p.x,h-p.y+3.8*(1-2*t),-p.z);
      form.set(.96,1+bahn.length()*.16,.96);
      drehung.setFromUnitVectors(hoch,bahn.normalize());
      bahn.set((1-t)*p.x+.013*Math.sin(i),p.y*(1-t)+h*t+3.8*t*(1-t),(1-t)*p.z+.013*Math.cos(i));
      m.compose(bahn,drehung,form);
      strom.setMatrixAt(i,m);
    }
    for(let i=0;i<8;i++) {
      const t=(zeit*2.7+i*.37)%1;
      m.makeScale(.4,.6,.4).setPosition(.17*t*Math.sin(i*2.4),h+.53*t*(1-t),.17*t*Math.cos(i*2.4));
      strom.setMatrixAt(48+i,m);
    }
    strom.instanceMatrix.needsUpdate=true;
  }
  function dispose() {
    ort.removeFromParent();
    glanz.dispose();
    wasser.geometry.dispose();
    mat.dispose();
    strom.dispose();
    strom.geometry.dispose();
    strom.material.dispose();
    zuletzt=null;
  }
  return {bild,dispose};
}
