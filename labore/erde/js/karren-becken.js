import { stoffe } from './bildsprache.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from '../../../engine/core/rng.js';

// Kleine gemauerte Zisterne. Volumen = lichte Grundfläche × Wasserstand.
const innen=.67, flaeche=Math.PI*innen*innen;
export const KAPAZITAET=1200;
export function createBecken(welt,ort) {
  const {R,anker}=welt, zufall=rng(welt.seed);
  const bau=new T.Group(),teile=[];
  const y=ort.clone().normalize(),z=welt.vorn.clone().negate().projectOnPlane(y).normalize(),x=y.clone().cross(z);
  bau.position.copy(ort);
  bau.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  anker.add(bau);
  function teil(g,farbe,x,y,z,w=0,roll=0) {
    const b=g.index?g.toNonIndexed():g;
    b.rotateZ(roll).rotateY(w).translate(x,y,z);
    const c=new T.Color(farbe),a=new T.BufferAttribute(new Float32Array(b.attributes.position.count*3),3);
    for(let i=0;i<a.count;i++) a.setXYZ(i,c.r,c.g,c.b);
    b.setAttribute('color',a);
    teile.push(b);
  }
  for(let j=0;j<5;j++) for(let i=0;i<16;i++){
    const a=2*Math.PI*(i+.5*(j%2))/16;
    const c=new T.Color(j===4?0xb7ac8e:0x887f6b).multiplyScalar(.69+zufall()*.49);
    teil(new T.BoxGeometry(.313,j===0?.73:.234,j===4?.36:.29),c,.821*Math.sin(a),j===0?-.265:.214+(j-1)*.239,.821*Math.cos(a),a);
  }
  teil(new T.CylinderGeometry(.76,.76,.14,24),0x554633,0,.03,0);
  for(const s of [-1,1]) {
    teil(new T.CylinderGeometry(.086,.126,4.7,9),0x644024,s*1.12,1.64,0);
    for(const h of [.72,3.54,3.75]) teil(new T.CylinderGeometry(.124,.124,.082,9),0x383531,s*1.12,h,0);
    teil(new T.BoxGeometry(.12,1.08,.14),0x8e5732,s*.77,3.3,0,0,-s*.76);
  }
  teil(new T.BoxGeometry(2.94,.18,.22),0x7d4924,0,3.74,0);
  teil(new T.BoxGeometry(1.05,1.64,.045),stoffe.fahne,0,2.88,.12);
  for(const s of [-1,1]) teil(new T.BoxGeometry(.05,1.64,.06),stoffe.messing,s*.498,2.88,.12);
  teil(new T.ConeGeometry(.227,.45,10),0xffd77e,0,3.02,.16);
  teil(new T.SphereGeometry(.226,10,7),0xffd77e,0,2.8,.16);
  const maur=new T.Mesh(mergeGeometries(teile),new T.MeshStandardMaterial({vertexColors:true}));
  maur.castShadow=maur.receiveShadow=true;
  bau.add(maur);
  const wasser=new T.Mesh(new T.CircleGeometry(innen,32).rotateX(-Math.PI/2),
    new T.MeshPhongMaterial({color:stoffe.wasser,emissive:stoffe.schimmer,specular:0x9ff4f8,shininess:30}));
  bau.add(wasser);
  wasser.visible=false;
  const strom=new T.InstancedMesh(new T.IcosahedronGeometry(.038,0),new T.MeshBasicMaterial({color:0x8ae6f3}),32);
  strom.frustumCulled=false;
  strom.visible=false;
  bau.add(strom);
  const p=new T.Vector3(),m=new T.Matrix4(),inv=bau.quaternion.clone().invert();
  // Mit der Wassermenge wächst der Spiegel, begrenzt auf 1200 l.
  return (liter,quelle,zeit)=>{
    wasser.visible=liter>0;
    wasser.position.y=.104+liter/(1000*flaeche);
    strom.visible=!!quelle;
    if(!quelle) return;
    p.copy(quelle).sub(bau.position).applyQuaternion(inv);
    for(let i=0;i<32;i++) {
      const t=(zeit*1.3+i/32)%1;
      m.makeTranslation((1-t)*p.x+.027*Math.sin(i),p.y*(1-t)+wasser.position.y*t+4.4*t*(1-t),(1-t)*p.z);
      strom.setMatrixAt(i,m);
    }
    strom.instanceMatrix.needsUpdate=true;
  };
}
