import * as THREE from 'three';
import {findeSchlot,kegel} from './ausbruch-ort.js';
import {createAusbruchPhysik} from './ausbruch-physik.js?v=elm1';
import {createAusbruchAnsicht} from './ausbruch-ansicht.js?v=elm1';

export function createAusbruch(k) {
  const {R,cam,oben,vorn,planet,zw,SEED,anker,P,verformeViele}=k;
  const ort=findeSchlot(k);
  if(!ort){ k.setzeOrt('krater'); k.melde('Kein Küstenschlot gefunden'); return; }
  const {x,y,z,richtung}=ort;
  verformeViele(kegel(richtung));
  const gruppe=new THREE.Group();
  gruppe.position.copy(y).multiplyScalar(R);
  gruppe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  anker.add(gruppe);
  const bild=createAusbruchAnsicht(gruppe,SEED);
  const bodenVersion=()=>planet.eingriffe.version+'/'+planet.feld.version;
  let version=bodenVersion();
  const sim=createAusbruchPhysik({seed:SEED,probe:(x,z)=>planet.probe(...richtung(x,z),1),
    verforme:es=>{
      verformeViele(es.map(e=>[richtung(e.x,e.z),e.r,e.dh]));
      version=bodenVersion();
    },effekt:bild.effekt});
  let nah=false, laeuft=false, warten=P.has('manuell')?Infinity:1.6;
  function blick() {
    const dist=Math.max(204,123*innerHeight/innerWidth);
    const ziel=gruppe.position.clone().addScaledVector(y,nah?14:41).addScaledVector(z,nah?51:0);
    cam.copy(gruppe.position).addScaledVector(z,nah?113:dist).addScaledVector(y,nah?27:99).addScaledVector(x,nah?25:0);
    oben.copy(cam).normalize();
    vorn.copy(ziel).sub(cam).normalize();
    k.neigung=Math.asin(vorn.dot(oben));
    vorn.projectOnPlane(oben).normalize();
    k.auto=null;
    k.setzeGehen(false);
  }
  blick();
  zw.stelleOrtszeit(y.toArray(),Number(P.get('uhr')||16));
  zw.wetter.setze(P.get('wetter')||'heiter',true);
  zw.tempo=0;
  k.MENUE.auf=false;
  k.menueZeigen();
  document.body.classList.add('vulkanprobe');
  const bar=document.createElement('section');
  bar.id='ausbruch';
  bar.innerHTML=`<output>Vulkanprobe · Küstenschlot</output><div>
    <button class="b" type="button">Ausbruch</button>
    <button class="b" type="button">Ufer</button>
    <button class="b" type="button">Sturm</button>
    <button class="b" type="button" aria-label="Versuch zurücksetzen">↻</button>
    </div>`;
  document.body.append(bar);
  const [start,ufer,wetter,reset]=bar.querySelectorAll('button'), text=bar.querySelector('output');
  if (zw.wetter.art==='sturm') wetter.textContent='Heiter';
  function umschalten(){ laeuft=!laeuft; warten=Infinity; start.textContent=laeuft?'Pause':'Weiter'; }
  start.onclick=umschalten;
  ufer.onclick=()=>{nah=!nah;blick();ufer.textContent=nah?'Gesamt':'Ufer';};
  wetter.onclick=()=>{
    const sturm=zw.wetter.art!=='sturm';
    zw.wetter.setze(sturm?'sturm':'heiter',true);
    wetter.textContent=sturm?'Heiter':'Sturm';
  };
  reset.onclick=()=>location.reload();
  let zuletzt=-1;
  // Fußhöhe und Kontakt mit der heißen Schicht im selben örtlichen Rahmen.
  const d=new THREE.Vector3();
  function stand(a,b,c,p) {
    d.set(a,b,c);
    const u=d.dot(x)*R, w=d.dot(z)*R;
    if (d.dot(y)<0 || u*u+w*w>89*89) return;
    return (p?.h ?? planet.hoehe(a,b,c,1))+.44+sim.schicht(sim.feld.basalt,u,w);
  }
  function update(dt,pixel,geladen) {
    if (version!==bodenVersion()) {
      sim.aktualisiere();
      version=bodenVersion();
    }
    if(geladen && (warten-=dt)<=0) umschalten();
    const schritt=laeuft && geladen ? dt : 0;
    if(schritt) sim.update(schritt,zw.wetter.regen);
    if (schritt && k.spieler.gehen && frei(cam.x,cam.y,cam.z)) {
      d.copy(cam).normalize();
      const h=stand(d.x,d.y,d.z);
      const lava=sim.schicht(sim.feld.lava,d.dot(x)*R,d.dot(z)*R);
      if (lava>.012 && cam.length()-R<h+lava+2.2) k.erwWelt.dienste.ueberleben?.schaden(40*schritt,'Lava');
    }
    const v=zw.wetter.wind*18;
    bild.update(sim,schritt,zw.windWelt.dot(x)*v,zw.windWelt.dot(z)*v,pixel);
    if(Math.floor(sim.zeit*4)!==zuletzt && sim.zeit>0) {
      zuletzt=Math.floor(sim.zeit*4);
      const {zeit,meer,basalt,krater}=sim.info;
      const phase=zeit<12?'Ausbruch':sim.feld.aktiv?'Abkühlung':'Erstarrt';
      const messung=meer>0 && sim.feld.aktiv ? Math.round(meer)+' m³ im Meer' : Math.round(basalt)+' m³ Basalt';
      text.textContent=phase+' · '+messung+' · '+krater+' Krater';
    }
  }
  function frei(a,b,c) {
    const p=gruppe.position;
    return (a-p.x)**2+(b-p.y)**2+(c-p.z)**2 < 100**2;
  }
  // Ein Guss auf den Testkegel gehört in dessen bestehendes Flussfeld.
  function quelle(q,art,menge,takte) {
    if(q.distanceToSquared(y)*R*R>90**2) return null;
    if(!laeuft) umschalten();
    return sim.quelle(q.dot(x)*R,q.dot(z)*R,art,menge,takte);
  }
  return {update,frei,stand,quelle,get info(){return sim.info;}};
}
