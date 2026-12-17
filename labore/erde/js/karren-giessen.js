import { findeMulde } from './karren-mulde.js';
import { createMuldenbild } from './karren-muldenbild.js';

// Wie der Handkarren selbst bleiben die kleinen Wasserstellen in der Sitzung.
// Beim Wechsel der Geländekacheln darf sich ihre Füllmenge nicht ändern.
export function createGiessen(welt,info) {
  const {nahwelt:nah,planet,journal}=welt;
  const stellen=[],richtung=[0,0,0];
  const stand=()=>journal?.version ?? nah.version;
  let aktiv=null,abfluss=0;
  const abstand=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function boden(x,z) {
    if(!planet) return nah.bodenHoehe(x,z);
    nah.oben(x,z,richtung);
    return planet.probe(richtung[0],richtung[1],richtung[2],.5).h;
  }
  function suche(x,z) {
    const m=findeMulde({x,z,boden});
    if(!m || (nah.wasserHoehe(m.x,m.z)??-Infinity)>m.tief) return null;
    return m;
  }
  function pruefe(fuss) {
    for(let i=stellen.length-1;i>=0;i--) {
      const o=stellen[i];
      if(o.stand===stand() || abstand(o,fuss)>65) continue;
      const m=suche(o.x,o.z);
      o.stand=stand();
      // Beim Öffnen des Randes fließt höchstens der Überschuss ab.
      const bleibt=m && enthaelt(m,o);
      const rest=bleibt?Math.min(o.liter,m.kapazitaet):0;
      if(rest<o.liter) {
        abfluss+=o.liter-rest;
        if(abstand(o,fuss)<8) {
          const liter=Math.round(o.liter-rest);
          info((liter || 'Unter 1')+' l abgeflossen');
        }
      }
      if(!bleibt) {
        if(aktiv===o) aktiv=null;
        o.ansicht.dispose();
        stellen.splice(i,1);
      } else Object.assign(o,{m,x:m.x,z:m.z,liter:rest});
    }
  }
  function enthaelt(m,p) {
    return m.felder.some(f=>abstand(f,p)<m.schritt*.75);
  }
  function starten(p,w) {
    const m=suche(p.x,p.z);
    if(!m) {info('Auf eine kleine, trockene Grube blicken');return false;}
    if(abstand(m,w)>5.5) {info('Wagen näher an die Mulde ziehen');return false;}
    let o=stellen.find(s=>enthaelt(s.m,m) || enthaelt(m,s));
    if(!o) {
      if(stellen.length>=4) {info('Vier Wasserstellen belegt');return false;}
      o={x:m.x,z:m.z,m,liter:0,stand:stand(),ansicht:createMuldenbild(welt)};
      stellen.push(o);
    }
    if(o.liter>=o.m.kapazitaet-.01) {info('Mulde voll');return false;}
    aktiv=o;
    return true;
  }
  function schritt(phys,menge) {
    if(!aktiv) return false;
    const o=aktiv;
    const liter=-phys.ladeUm(-Math.min(menge,o.m.kapazitaet-o.liter));
    o.liter+=liter;
    if(liter>0 && phys.s.liter>.001 && o.liter<o.m.kapazitaet-.001) return true;
    info(o.liter>=o.m.kapazitaet-.001?'Mulde voll':'Bottiche leer');
    aktiv=null;
    return false;
  }
  function bild(fuss,quelle,zeit) {
    for(const o of stellen) {
      const nah=abstand(o,fuss)<65;
      o.ansicht.bild(nah?o.m:null,o.liter,aktiv===o?quelle:null,zeit);
    }
  }
  function anzeige(fuss) {
    let ort=aktiv;
    if(!ort) for(const o of stellen) {
      if(abstand(o,fuss)<5.5 && (!ort || abstand(o,fuss)<abstand(ort,fuss))) ort=o;
    }
    return ort?{liter:ort.liter,kapazitaet:ort.m.kapazitaet}:null;
  }
  function stop() {
    // Beim Abbrechen vor dem ersten Physikschritt keinen leeren Platz belegen.
    if(aktiv && !aktiv.liter) {
      aktiv.ansicht.dispose();
      stellen.splice(stellen.indexOf(aktiv),1);
    }
    aktiv=null;
  }
  function umsetzen(neu) {
    for(const o of stellen) {
      const p=neu({x:o.x,y:o.m.tief,z:o.z});
      // Das Bild steht absolut auf der Kugel. Beim Wechsel des lokalen
      // Ursprungs bleibt die Literkurve erhalten, auch bei vollem Becken.
      o.x=p.x;o.z=p.z;
      for(const f of o.m.felder) neu(f);
      o.m.x=p.x;o.m.z=p.z;
    }
  }
  function seite(w,c,sn) {
    return aktiv && (aktiv.x-w.x)*c-(aktiv.z-w.z)*sn<0?-1:1;
  }
  return {seite,starten,schritt,pruefe,bild,anzeige,umsetzen,stop,get abfluss(){return abfluss;}};
}
