// Kleine, lesbare Geschichte am echten Ufer: erloschene Feuerstelle, Sitzholz und zurückgelassene Vorräte.
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l);};
const mix=(a,b,k)=>norm(a.map((x,j)=>x+(b[j]-x)*k));
const dist=(a,b,R)=>Math.hypot(...a.map((x,j)=>x-b[j]))*R;
const probe=(planet,d)=>{
  const p=planet.probe(...d,1);
  return Number.isFinite(p.h) && p.h>Math.max(3,(p.wasser ?? -Infinity)+1.2) && !p.fluss && p.lava<=.015 && p.vulkan<.52 ? p.h : null;
};
function versatz(d,u,v,x,z,R){return norm(d.map((a,j)=>a+(u[j]*x+v[j]*z)/R));}

/** Findet eine kleine trockene Uferterrasse in Fußdistanz, ohne Gelände umzubauen. */
export function findeFlussrast(planet,station,ufernadel) {
  const d=station.richtung, v=station.vorn, u=cross(v,d), R=planet.radius;
  const start=probe(planet,d);
  if(start===null)return null;
  let beste=null;
  for(let z=-12;z<=16;z+=2)for(let x=-15;x<=15;x+=2){
    const l=Math.hypot(x,z);
    if(l<3.6 || l>17)continue;
    const anker=versatz(d,u,v,x,z,R), h=probe(planet,anker), ufer=dist(anker,ufernadel,R);
    if(h===null || ufer>54 || ufer<6)continue;
    let rau=0, ok=true;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,q=versatz(d,u,v,x+Math.cos(a)*1.8,z+Math.sin(a)*1.8,R), qh=probe(planet,q);
      if(qh===null || Math.abs(qh-h)>.55){ok=false;break;}
      rau=Math.max(rau,Math.abs(qh-h));
    }
    if(!ok)continue;
    let vorher=start;
    for(let j=1;j<=8;j++){
      const jh=probe(planet,mix(d,anker,j/8));
      if(jh===null || Math.abs(jh-vorher)>0.42+l/8*.50){ok=false;break;}
      vorher=jh;
    }
    if(!ok)continue;
    const wert=rau*17+Math.abs(l-5.3)*.65+Math.abs(ufer-14)*.09+Math.max(0,-z)*.20;
    if(!beste||wert<beste.wert)beste={richtung:anker,boden:h,entfernung:l,ufer,wert};
  }
  return beste;
}

export function createFlussrast({THREE,scene,planet,seed,platz,fluss}) {
  const R=planet.radius, oben=new THREE.Vector3(...platz.richtung);
  const vor=new THREE.Vector3(...fluss).projectOnPlane(oben).normalize();
  const rechts=new THREE.Vector3().crossVectors(vor,oben);
  const wurzel=oben.clone().multiplyScalar(R+platz.boden);
  const gruppe=new THREE.Group(), zufall=rng(hashSeed('flussrast',seed)), teile=[];
  const farbe=new THREE.Color(), up=new THREE.Vector3(0,1,0), q=new THREE.Vector3();
  function grund(x,z) {
    q.copy(oben).addScaledVector(rechts,x/R).addScaledVector(vor,z/R).normalize();
    return q.clone().multiplyScalar(R+(probe(planet,q.toArray())??platz.boden));
  }
  function teil(g,x,y,z,ton,ry=0,rz=0,stirnton=null){
    const c=new Float32Array(g.attributes.position.count*3), normal=g.attributes.normal;
    const streu=.88+.21*zufall();
    for(let i=0;i<normal.count;i++){
      const farbwert=stirnton !== null && Math.abs(normal.getY(i))>.94 ? stirnton : ton;
      farbe.setHex(farbwert).multiplyScalar(streu).toArray(c,i*3);
    }
    g.setAttribute('color',new THREE.BufferAttribute(c,3));
    if(rz)g.rotateZ(rz);
    if(ry)g.rotateY(ry);
    const abs=grund(x,z), n=abs.clone().normalize();
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,n));
    g.translate(abs.x-wurzel.x+n.x*y,abs.y-wurzel.y+n.y*y,abs.z-wurzel.z+n.z*y);
    teile.push(g.index?g.toNonIndexed():g);
    if(g.index)g.dispose();
  }
  // Ein dunkles Aschebett knapp auf dem Boden, darum unterschiedlich hohe Flusssteine.
  teil(new THREE.CylinderGeometry(.56,.59,.048,12),0,.017,0,0x423930);
  for(let i=0;i<9;i++){
    const a=i*Math.PI*2/9+zufall()*.16, r=.57+zufall()*.07;
    teil(new THREE.IcosahedronGeometry(.15+zufall()*.07,0).scale(1,.65,1.08),Math.cos(a)*r,.062,Math.sin(a)*r,
      [0x82786b,0x6d6960,0xa19886][i%3],a);
  }
  for(const [x,z,r] of [[-.18,.13,.69],[.11,-.15,-.43],[.06,-.035,.13]]) {
    teil(new THREE.CylinderGeometry(.055,.067,.65,7),x,.052,z,0x382820,r,Math.PI/2);
  }
  // Sitzholz etwas abseits, mit sichtbaren Stirnenden und einer kleinen Schale.
  teil(new THREE.CylinderGeometry(.17,.22,1.41,8),-.94,.18,-.5,0x684d34,.28,Math.PI/2,0xa58a60);
  const profil=[[.03,0],[.11,0],[.18,.065],[.18,.074],[.165,.074],[.13,.052],[.035,.012]].map(([r,h])=>new THREE.Vector2(r,h));
  teil(new THREE.LatheGeometry(profil,10),1.01,.003,.48,0xb06844,.35);
  teil(new THREE.IcosahedronGeometry(.2,1).scale(1,.78,.85),1.14,.14,-.27,0x95764e,.72);
  const geo=mergeGeometries(teile), mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});
  for(const g of teile)g.dispose();
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Verlassener Rastplatz am Fluss';mesh.receiveShadow=true;
  gruppe.add(mesh);scene.add(gruppe);
  const trefferAnker=grund(.93,-.68);
  return {gruppe,trefferAnker,info:{profil:'Flussrast',objekte:16,dreiecke:geo.attributes.position.count/3,platz},update(cam,zeigen){
    gruppe.visible=zeigen && cam.distanceToSquared(wurzel)<85**2;
    if(gruppe.visible)gruppe.position.copy(wurzel).sub(cam);
  },dispose(){scene.remove(gruppe);geo.dispose();mat.dispose();}};
}
