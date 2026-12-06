// Opt-in-Hofprobe: pro Hof ein Gebäudemesh und bis zu zwei abschaltbare Deko-Batches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMeshBuilder, standardMaterial } from '../../../engine/render/mesh-builder.js';
import { createBoden, createDach, createFundament, createWand } from '../../../engine/models/bau/modul-teile.js';
import { createHofDetails } from '../../gemeinsam/hof-details.js';
import { GRAS_EBENE } from './gras-teppich.js';
import { HOEFE, findeHofplatz, hofDetailStufen, hofStreckenpunkt } from './hofprobe-plan.js';

export function createHofprobe(scene, planet, anker, { seed = 7, details = true } = {}) {
  const basis = findeHofplatz(planet, anker);
  if (!basis) return null;
  const R = planet.radius, grund = new THREE.Vector3(), gruppe = new THREE.Group();
  scene.add(gruppe);
  const hoefe = [], mat = standardMaterial({ roughness: 0.94 });
  const global = (x,z,hoch = 0, out = new THREE.Vector3()) => {
    basis.richtung(x,z,out);
    return out.multiplyScalar(R + Math.max(0, planet.oberflaeche(out.x, out.y, out.z, 1)) + hoch);
  };
  const referenz = basis.auf.clone().multiplyScalar(R+basis.mitte);
  const f = new THREE.Vector3();

  for (const [i, [x, z, winkel, stil, form, s]] of HOEFE.entries()) {
    const pos = global(x,z), auf = pos.clone().normalize();
    const quer = basis.x.clone().projectOnPlane(auf).normalize().applyAxisAngle(auf, winkel);
    const vor = quer.clone().cross(auf).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(quer,auf,vor));
    const qi = q.clone().invert();
    const hoehe = (x,z) => {
      f.copy(pos).addScaledVector(quer,x).addScaledVector(vor,z).normalize();
      f.multiplyScalar(R + planet.oberflaeche(f.x,f.y,f.z,1)).sub(pos);
      return f.dot(auf);
    };
    const h = hoehe(0,0);
    const ecken = [-1.76,1.76].flatMap(a => [-1.76,1.76].map(b => hoehe(a*s,b*s)));
    // Sockel steht auf der höchsten Ecke; Unterbau füllt das Gefälle ohne Geländeänderung.
    const boden = Math.max(h,...ecken) + 0.035;
    const min = Math.min(h,...ecken), geometrien = [], kollision = [];
    const option = { seed: seed + i * 839, stil, form, variante: i % 5 };
    function bau(factory, x, y, z, rot = 0, extra = {}) {
      const o = factory({ ...option, ...extra }), sn = Math.sin(rot), cs = Math.cos(rot);
      const g = o.geometrie.clone().rotateY(rot).translate(x,y,z);
      geometrien.push(g);
      for (const k of o.kollision) kollision.push({ ...k, x:x + k.x*cs + k.z*sn, z:z - k.x*sn + k.z*cs, y0:k.y0+y, winkel:k.winkel+rot });
      o.dispose();
    }
    const stein = createMeshBuilder({seed:seed + i});
    const tief = (boden-min)/s + 0.18;
    stein.box(3.43,tief,3.43,'#797467',{y:-tief/2});
    const bank = Math.max(-1.6,(hoehe(0,2.1*s)-boden)/s);
    const top = 0.70;
    const stufen = Math.max(3,Math.ceil((top-bank)/0.31));
    for (let j=0;j<stufen;j++) {
      const z=1.73+(j+0.5)*0.27;
      const unten=(hoehe(0,z*s)-boden)/s-0.09;
      const y=top-(j+0.35)*(top-bank)/stufen;
      const dicke = Math.max(0.10,y-unten);
      stein.box(1.25,dicke,0.28,j%2?'#8f8878':'#a09884',{z,y:y-dicke/2});
      kollision.push({ x:0,z,bx:0.625,bz:0.14,y0:y-dicke,hoehe:dicke,winkel:0,begehbar:true });
    }
    geometrien.push(stein.geometry());
    bau(createFundament,0,0,0); bau(createBoden,0,0.50,0);
    bau(createWand,0,0.70,1.5,0,{oeffnung:'tuer'}); bau(createWand,0,0.70,-1.5,Math.PI);
    for (const s of [-1,1]) bau(createWand,s*1.5,0.70,0,s*Math.PI/2,{oeffnung:'fenster'});
    bau(createDach,0,3.70,0);
    const g = mergeGeometries(geometrien);
    geometrien.forEach(p=>p.dispose()); g.computeBoundingSphere();
    const haupt = new THREE.Mesh(g,mat); haupt.castShadow = haupt.receiveShadow = true;
    const deko = createHofDetails(seed+i*839, { pfad:false, grund:(x,z)=> (hoehe(x*s,z*s)-boden)/s });
    deko.props.castShadow = false;  // statischer Clutter beansprucht keinen eigenen Schattenpass
    const ort = new THREE.Group(); ort.quaternion.copy(q); ort.scale.setScalar(s);
    ort.add(haupt,deko.props,deko.klein); gruppe.add(ort);
    const mitte=pos.clone().addScaledVector(auf,boden);
    hoefe.push({ ort,mitte,q,qi,s,g,deko,kollision,stufe:-1 });
  }
  // Ein Weg, der sich der Topologie anpasst. Streifen-Querschnitte, keine Terrain-Deltas.
  const quad = [], farben = [], c = new THREE.Color();
  function rand(i,j) {
    const z = i - 25, x = 0.53*Math.sin(z*0.18) + j*(1.15+0.12*Math.sin(z*0.45));
    return global(x,z, 0.10).sub(referenz);
  }
  for (let i=0;i<54;i++) for (const j of [-1,0]) {
    const a=rand(i,j),b=rand(i,j+1),d=rand(i+1,j),e=rand(i+1,j+1);
    for(const v of [a,d,b,b,d,e]) quad.push(v.x,v.y,v.z);
    const hell=0.93+0.14*(0.5+0.5*Math.sin(i*1.36+j));
    c.set(j ? '#8b805e' : '#827858').multiplyScalar(hell);
    for(let n=0;n<6;n++) farben.push(c.r,c.g,c.b);
  }
  const wg = new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(quad,3))
    .setAttribute('color',new THREE.Float32BufferAttribute(farben,3));
  wg.computeVertexNormals();
  // Im vorhandenen Gras-Höhenpass schreibt die Oberfläche Dichte 0, ohne den Terrain-Worker anzufassen.
  const ecken = wg.attributes.position.count;
  wg.setAttribute('gras',new THREE.BufferAttribute(new Float32Array(ecken*2),2));
  wg.setAttribute('nass',new THREE.BufferAttribute(new Float32Array(ecken),1));
  // Doppelseitig: die Windung des Streifens darf am Pol nicht davon abhängen, welche Achse gewählt wurde.
  const weg = new THREE.Mesh(wg,standardMaterial({ roughness:1, side:THREE.DoubleSide })); weg.receiveShadow=true; weg.layers.enable(GRAS_EBENE); gruppe.add(weg);
  const tmp = new THREE.Vector3(), lokal = new THREE.Vector3(), korr = new THREE.Vector3();
  let sig = 0, an = details;
  function aktualisieren(cam) {
    weg.position.copy(referenz).sub(cam);
    for (const h of hoefe) {
      h.ort.position.copy(h.mitte).sub(cam);
      const ab = h.ort.position.length(), alt = h.ort.visible;
      h.ort.visible = ab < 175;
      if (alt !== h.ort.visible) sig++;
      h.stufe = hofDetailStufen(ab, an, h.stufe);
      h.deko.props.visible = h.stufe >= 1; h.deko.klein.visible = h.stufe === 2;
    }
  }
  function frame(t,cam,vorn,setzeNeigung) {
    const [x,z,h,x2,z2] = hofStreckenpunkt(t);
    global(x,z,h,cam);
    global(x2,z2,2.15,grund);
    const up = tmp.copy(cam).normalize(), delta = grund.sub(cam);
    const hWinkel = Math.asin(THREE.MathUtils.clamp(delta.dot(up)/delta.length(),-1,1));
    vorn.copy(delta).projectOnPlane(up).normalize();
    setzeNeigung(hWinkel);
  }
  function frei(x,y,z) {
    const dx=x-referenz.x,dy=y-referenz.y,dz=z-referenz.z;
    if (dx*dx+dy*dy+dz*dz > 45**2) return false;
    const px=dx*basis.x.x+dy*basis.x.y+dz*basis.x.z, pz=dx*basis.z.x+dy*basis.z.y+dz*basis.z.z;
    return (pz > -25 && pz < 29 && Math.abs(px-0.53*Math.sin(pz*0.18)) < 1.6)
      || hoefe.some(h => (h.mitte.x-x)**2+(h.mitte.y-y)**2+(h.mitte.z-z)**2 < 5.3**2);
  }
  function schiebe(cam, auge) {
    for (const h of hoefe) {
      if (h.mitte.distanceToSquared(cam) > 10**2) continue;
      lokal.copy(cam).sub(h.mitte).applyQuaternion(h.qi).divideScalar(h.s);
      const fuss = lokal.y - auge/h.s;
      const r = 0.26/h.s;
      for (const k of h.kollision) {
        const top = k.y0+k.hoehe;
        if (lokal.y < k.y0 || fuss >= top-(k.begehbar ? 0.37 : 0.04)) continue;
        const cs = Math.cos(k.winkel), sn = Math.sin(k.winkel), x=lokal.x-k.x,z=lokal.z-k.z;
        const u=x*cs-z*sn,v=x*sn+z*cs, a=k.bx+r-Math.abs(u), b=k.bz+r-Math.abs(v);
        if (a<=0 || b<=0) continue;
        const du=a<b ? (u<0?-a:a):0, dv=a<b ? 0:(v<0?-b:b);
        lokal.x+=du*cs+dv*sn; lokal.z+=-du*sn+dv*cs;
        cam.add(korr.set(du*cs+dv*sn,0,-du*sn+dv*cs).multiplyScalar(h.s).applyQuaternion(h.q));
      }
    }
  }
  function bodenUnter(cam, auge) {
    let boden = null;
    for (const h of hoefe) {
      if (h.mitte.distanceToSquared(cam) > 10**2) continue;
      const p=lokal.copy(cam).sub(h.mitte).applyQuaternion(h.qi).divideScalar(h.s);
      let top=-Infinity;
      for(const k of h.kollision) if(k.begehbar && k.y0+k.hoehe <= p.y-(auge-0.53)/h.s) {
        const x=p.x-k.x, z=p.z-k.z, c=Math.cos(k.winkel), s=Math.sin(k.winkel);
        if (Math.abs(x*c-z*s)<=k.bx && Math.abs(x*s+z*c)<=k.bz) top=Math.max(top,k.y0+k.hoehe);
      }
      if(top>-Infinity) boden=Math.max(boden??-Infinity,korr.set(p.x,top,p.z).multiplyScalar(h.s).applyQuaternion(h.q).add(h.mitte).length()-R);
    }
    return boden;
  }
  return { frame, aktualisieren, frei, schiebe, bodenUnter,
    setzeDetails(wert) { an=wert; },
    get signatur(){return sig;},
    get info(){return { hoefe:hoefe.length,requisiten:hoefe.reduce((a,h)=>a+h.deko.anzahl,0),
      grob:hoefe.filter(h=>h.ort.visible && h.stufe>=1).length, fein:hoefe.filter(h=>h.ort.visible && h.stufe===2).length }; },
    dispose(){ scene.remove(gruppe); wg.dispose(); for(const h of hoefe){ h.g.dispose(); h.deko.dispose(); } }
  };
}
