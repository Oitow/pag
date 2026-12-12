import * as THREE from 'three';
import {findeSchlot} from './ausbruch-ort.js';
import {bodenZiel} from './elemente-ziel.js';

// Ein echter Küstenhang, ohne Änderungen am Gelände. Am Meer entlang blicken,
// damit die Fließrichtung und die Wasserlinie gleichzeitig zu erkennen sind.
export function kuestenBlick(k) {
  const {R,cam,oben,vorn,planet,zw}=k;
  const ort=findeSchlot(k);
  if(!ort) return k.setzeOrt('strand');
  const {richtung,x,z}=ort;
  let best=Infinity, ziel;
  for(let a=-120;a<=120;a+=12) for(let b=-3;b>=-225;b-=3){
    const p=planet.probe(...richtung(a,b),1), h=p.h;
    if(h<2 || h>14 || p.wasser>h) continue;
    const fuss=planet.probe(...richtung(a,b+10),1);
    const wert=Math.abs(h-3.5)+Math.abs(fuss.h+1)+Math.abs(a)*.003+(fuss.wasser===0?0:8);
    if(wert<best){best=wert;ziel=[a,b,h];}
  }
  if(!ziel) return k.setzeOrt('strand');
  const [a,b,h]=ziel;
  const punkt=new THREE.Vector3(...richtung(a,b)).multiplyScalar(R+h);
  // Blick von der Gefälleseite, damit der Bach im Hochformat im Bild bleibt.
  const dx=planet.hoehe(...richtung(a-4,b),1)-planet.hoehe(...richtung(a+4,b),1);
  const dz=planet.hoehe(...richtung(a,b-4),1)-planet.hoehe(...richtung(a,b+4),1);
  const tal=x.clone().multiplyScalar(dx).addScaledVector(z,dz).normalize();
  if(!tal.lengthSq()) tal.copy(z);
  cam.copy(punkt).addScaledVector(tal,35).addScaledVector(ort.y,21);
  oben.copy(cam).normalize();
  vorn.copy(punkt).sub(cam).normalize();
  k.neigung=Math.asin(vorn.dot(oben));
  vorn.projectOnPlane(oben).normalize();
  k.auto=null;
  k.setzeGehen(false);
  zw.stelleOrtszeit(oben.toArray(),15);
  zw.wetter.setze('heiter',true);
}

export function elementLeiste(k) {
  const {elemente,planet,zw,probe,ausbruch}=k;
  const bar=document.createElement('section');
  bar.id='elemente';
  bar.hidden=true;
  bar.innerHTML=`<output></output><div>
    <button class="b" type="button">Lava</button>
    <button class="b" type="button">Wasser</button>
    <button class="b" type="button">Sturm</button>
    <button class="b" type="button" aria-label="Flüssigkeiten und Basalt entfernen">↻</button>
    <button class="b" type="button" aria-label="Elemente schließen">×</button></div>`;
  document.body.append(bar);
  const [lava,wasser,sturm,reset,zu]=bar.querySelectorAll('button'), text=bar.querySelector('output');
  const reichweite=ausbruch?420:220;
  const ziel=()=>bodenZiel(planet,reichweite);
  if(ausbruch) reset.setAttribute('aria-label','Vulkanprobe neu starten');
  let bis=0, jetzt=0, naechste=0, vorher;
  function hinweis(s){text.textContent=s;bis=jetzt+1.6;}
  function guss(art){
    const p=ziel();
    if(!p) return hinweis('Auf den Boden zielen · bis '+reichweite+' m');
    if(!elemente.quelle(p,art)) return hinweis('Quellen aktiv · kurz warten');
    hinweis(art==='lava'?'Lava fließt · mit Wasser abkühlen':'Wasserguss · dem Gefälle folgen');
  }
  lava.onclick=()=>guss('lava');
  wasser.onclick=()=>guss('wasser');
  reset.onclick=()=>{if(ausbruch) return location.reload(); elemente.leeren();hinweis('Flüssigkeiten und Basalt entfernt');};
  sturm.onclick=()=>{
    if(vorher){zw.wetter.setze(vorher,true);vorher=null;}
    else {vorher=zw.wetter.art;zw.wetter.setze('sturm',true);}
    sturm.textContent=vorher?'Zurück':'Sturm';
  };
  function zeige(an){
    if(an){
      k.MENUE.auf=false;
      k.menueZeigen();
      k.taldemo?.pause();
      hinweis('Auf den Hang zielen · Lava oder Wasser');
    } else if(vorher) sturm.click();
    bar.hidden=!an;
    document.body.classList.toggle('elemente-an',an);
  }
  zu.onclick=()=>zeige(false);
  const knopf=document.getElementById('bElemente');
  if(knopf) knopf.onclick=()=>zeige(true);
  if(probe) zeige(true);
  return dt=>{
    if(bar.hidden) return;
    jetzt+=dt;
    if(jetzt<bis || jetzt<naechste) return;
    naechste=jetzt+.25;
    const f=elemente.info;
    if(ausbruch && !f.felder) {
      const a=ausbruch.info;
      text.textContent='Vulkan · '+Math.round(a.basalt)+' m³ Basalt · '+a.verdampft.toFixed(1)+' m³ verdampft';
      return;
    }
    text.textContent=f.felder ? 'Basalt '+f.basalt.toFixed(1)+' m³ · '+(f.verdampft>0 ?
      f.verdampft.toFixed(1)+' m³ verdampft':f.wasserKontakt.toFixed(1)+' m³ im Gewässer') : 'Fadenkreuz aufs Gelände · bis '+reichweite+' m';
  };
}
