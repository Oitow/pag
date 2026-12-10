import {createHandfeuer} from './handfeuer-regeln.js';
import {createLagerfeuer} from '../../../engine/models/bau/licht.js';
import {createMeshBuilder} from '../../../engine/render/mesh-builder.js';

const TEXTE={leer:'Steinring legen',ring:'Stöcke ablegen',holz:'Entzünden · halten',flamme:'Holz nachlegen',glut:'Glut füttern',kalt:'Stöcke ablegen'};
export function richteHandfeuerEin({THREE,scene,planet,seed,knopf,spieler,cam,blick,regen,tempo,inv,bodenTreffer,melden}) {
  const feuer=createHandfeuer(), kat=new THREE.Group(), ziel=new THREE.Vector3(), richt=new THREE.Vector3();
  const Y=new THREE.Vector3(0,1,0), u=new THREE.Vector3(), v=new THREE.Vector3(), q=new THREE.Vector3();
  const R=planet.radius;
  const F=createLagerfeuer({seed});
  const ringB=createMeshBuilder({seed,jitter:.11});
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    ringB.ico(.18,i%2?0x60594d:0x9b8d7a,{x:Math.sin(a)*.52,z:Math.cos(a)*.52,y:.10,sy:.7,ry:i});
  }
  const ringGeo=ringB.geometry(), bMat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.92}), leuchtMat=new THREE.MeshBasicMaterial({vertexColors:true,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false});
  const ring=new THREE.Mesh(ringGeo,bMat), holz=new THREE.Mesh(F.geometrie,bMat), leucht=new THREE.Mesh(F.leucht,leuchtMat);
  const licht=new THREE.PointLight(0xffa456,0,10,1.8);
  licht.position.y=.54;
  kat.add(ring,holz,leucht,licht);kat.visible=false;scene.add(kat);
  let steht=false, gehalten=false, schluckKlick=false, t=0, textAlt='', tick=0;
  const frei=d=>{
    const a=planet.probe(d.x,d.y,d.z,.5);
    return a.h>Math.max(0,(a.wasser??-Infinity)+.2)&&!a.fluss&&a.lava<.1 ? a.h : null;
  };
  function ort(p) {
    richt.copy(p).normalize(); const h=frei(richt);
    if(h===null)return false;
    // Fels/Voxelwand, Ufer und stark geneigte Plätze sind keine Feuerstellen.
    if(Math.abs(p.length()-R-h)>.45)return false;
    u.copy(Math.abs(richt.y)<.9?Y:q.set(1,0,0)).cross(richt).normalize();v.crossVectors(richt,u);
    for(const a of [u,v])for(const w of [-.56,.56]){
      const h1=frei(q.copy(richt).addScaledVector(a,w/R).normalize());
      if(h1===null||Math.abs(h1-h)>.23)return false;
    }
    ziel.copy(richt).multiplyScalar(R+h-.013);kat.quaternion.setFromUnitVectors(Y,richt);return true;
  }
  function darf(){const s=spieler();return s.gehen&&!s.schwimmt&&!s.tot&&!s.menue;}
  function zielt(){
    if(!steht||!darf())return false;
    q.copy(ziel).addScaledVector(richt,.20).sub(cam);
    const l=q.dot(blick);
    return l>0&&l<4.7&&q.lengthSq()-l*l<.76**2;   // ≥ Legeweite 4,4 m (+ Ringhöhe): ein gelegter Ring muss ohne Näherkommen anzielbar sein
  }
  function aktion(){
    if(!darf())return;
    if(!steht){
      const p=bodenTreffer();
      if(!p||p.distanceTo(cam)>4.4||!ort(p)){melden('Visiere trockenen, halbwegs ebenen Boden in deiner Nähe an.',false);return;}
    } else if(!zielt()){melden('Visiere die Feuerstelle aus der Nähe an.',false);return;}
    if(feuer.phase==='holz'){melden('Zum Entzünden gedrückt halten.',false);return;}
    const meldung=feuer.aktion(inv);
    if(meldung){melden(meldung,false);return;}
    steht=true;
    anzeigen();
  }
  function anzeigen(){
    const sicht=darf()&&(!steht||zielt());
    knopf.hidden=!sicht;
    const text=feuer.phase==='holz'&&feuer.funken>0 ? 'Funken · '+Math.floor(feuer.funken*100)+' %' :
      TEXTE[feuer.phase]+(feuer.phase==='leer'?' · 2 Steine':feuer.phase==='ring'||feuer.phase==='kalt'?' · 2 Stöcke':'');
    if(text!==textAlt){knopf.textContent=text;textAlt=text;}
    knopf.style.setProperty('--funk',feuer.funken.toFixed(3));
  }
  knopf.addEventListener('contextmenu',e=>e.preventDefault());
  knopf.addEventListener('pointerdown',e=>{
    schluckKlick=feuer.phase==='holz';
    if(schluckKlick){gehalten=true;try{knopf.setPointerCapture(e.pointerId);}catch{}}
  });
  const stopp=()=>{gehalten=false;};
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])knopf.addEventListener(ev,stopp);
  knopf.addEventListener('click',()=>{if(schluckKlick){schluckKlick=false;return;}aktion();});
  const keydown=e=>{
    if(e.code!=='KeyR'||e.repeat||!darf())return;
    if(feuer.phase==='holz')gehalten=true;else aktion();
  };
  const keyup=e=>{if(e.code==='KeyR')stopp();};
  addEventListener('keydown',keydown);addEventListener('keyup',keyup);addEventListener('blur',stopp);
  function update(dt){
    t+=dt;
    const r=regen(), vorher=feuer.phase;
    feuer.update(dt*Math.max(1,tempo()),r);
    if(gehalten&&!zielt())gehalten=false;
    if(feuer.halte(dt,gehalten,r))melden('Feuer brennt. Nachlegen, solange noch Glut da ist.');
    if(vorher==='flamme'&&feuer.phase==='glut'&&cam.distanceToSquared(ziel)<14**2)melden('Nur noch Glut. Ein Stock reicht zum Nachlegen.');
    if(++tick%3===0||gehalten||vorher!==feuer.phase)anzeigen();
    kat.visible=steht&&cam.distanceToSquared(ziel)<75**2;
    if(!kat.visible)return;
    kat.position.copy(ziel).sub(cam);
    const ph=feuer.phase,h=feuer.hitze;
    ring.visible=ph==='ring'||ph==='kalt';
    holz.visible=!ring.visible;
    leucht.visible=h>0;
    leucht.scale.set(1,ph==='glut'?.14:.88+Math.sin(t*14)*.16+Math.sin(t*23)*.08,1);
    leuchtMat.opacity=ph==='glut'?.44:.96;
    licht.intensity=h*(10+Math.sin(t*11)*1.7);
  }
  return {update,zielt,waermeBei(p){
    return steht?25*feuer.hitze*THREE.MathUtils.clamp((8-p.distanceTo(ziel))/4,0,1):0;
  },get info(){return {phase:feuer.phase,vorrat:feuer.vorrat,hitze:feuer.hitze,funken:feuer.funken,ort:steht?ziel.toArray():null};},
  dispose(){
    removeEventListener('keydown',keydown);removeEventListener('keyup',keyup);removeEventListener('blur',stopp);
    scene.remove(kat);F.dispose();ringGeo.dispose();bMat.dispose();leuchtMat.dispose();
  }};
}
