import { Vector3 } from 'three';
import { istSuess } from './eimer-ort.js';
import { createKochstelle } from './eimer-regeln.js';
import { createEimerPhysik, KAPAZITAET } from './eimer-physik.js';
import { createEimerAnsicht } from './eimer-ansicht.js';

const liter=n=>n.toFixed(1).replace('.',',')+' l';
export function createTragwasser(welt,ort,menue,klang) {
  const {cam,oben,vorn,dienste,inventar,R}=welt, leben=dienste.ueberleben;
  const koch=createKochstelle(), feuer=koch.feuer, bild=createEimerAnsicht(welt,ort,koch);
  const physik=createEimerPhysik({onWasser:bild.tropfe});
  const ufer=welt.bodenPunkt(ort.start), hand=new Vector3(), q=new Vector3(), v=new Vector3();
  const quelle=new Vector3(), griff=new Vector3(), richtungHand=new Vector3();
  const x=new Vector3(), z=new Vector3(), abstand=new Vector3(), alt=cam.clone();
  const kollision=[{x:ort.lager.x,y:ort.lager.y,z:ort.lager.z,r:.57}];
  welt.hindernisQuellen.push(p=>p.distanceToSquared(ort.lager)<144?kollision:[]);
  let aktion='', eilig=false, nah=false, amUfer=false, anstrengung=0, ton=0, verloren=0;
  let zeit=0, start=0, bescheid='', bis=0, erreicht=false, abgabe=0;
  const $=id=>document.getElementById(id);
  document.body.classList.add('tragwasser');
  const status=document.createElement('section');
  status.id='eimerstand';
  status.innerHTML='<strong></strong><div><i></i></div><span></span><small></small>';
  $('status').append(status);
  const [titel,balken,auftrag,hinweis]=status.querySelectorAll('strong,i,span,small');
  const text=(el,t)=>{ if(el.textContent!==t) el.textContent=t; };
  const knopf=document.createElement('button'), gang=document.createElement('button');
  knopf.className='b';knopf.id='schoepfen';gang.className='b';gang.id='tragtempo';
  $('kontext').append(knopf);
  $('rechts').querySelector('.kopf').prepend(gang);
  const info=(text,s=2.2)=>{bescheid=text;bis=zeit+s;};
  const tonAn=()=>klang?.fracht('wasser',.8);
  const weg=p=>abstand.subVectors(p,cam).projectOnPlane(oben).length();
  function richtung(p) {
    const m=weg(p), w=Math.atan2(abstand.dot(q.crossVectors(vorn,oben)),abstand.dot(vorn));
    return '↑↗→↘↓↙←↖'[(Math.round(w*4/Math.PI)+8)%8]+' '+Math.round(m)+' m';
  }
  function pruefeUfer() {
    const sp=welt.spieler();
    if(sp.schwimmt || !sp.amBoden) return false;
    for(let i=0;i<13;i++) {
      q.copy(cam);
      if(i) q.addScaledVector(x,1.22*Math.cos(i*Math.PI/6)).addScaledVector(z,1.22*Math.sin(i*Math.PI/6));
      q.normalize();
      const p=welt.planet.probe(q.x,q.y,q.z,.5);
      const anstieg=dienste.flussAnstieg||0;
      if(istSuess(p,anstieg) && Math.abs(cam.length()-R-1.7-p.wasser-(p.fluss?anstieg:0))<.72) {
        quelle.copy(q).multiplyScalar(R+p.wasser+(p.fluss?anstieg:0));
        return true;
      }
    }
    return false;
  }
  const ziel=()=>physik.liter>.01 || koch.liter>0 && !koch.sauber ? ort.lager : ufer;
  function wahl() {
    if(aktion) return 'Stopp';
    if(nah) {
      if(physik.liter>.01 && koch.liter<11.999) return 'Eingießen';
      if(koch.sauber && leben.wasser<.999) return 'Trinken';
      if(feuer.phase==='holz') return 'Entzünden';
      if(feuer.phase==='ring'||feuer.phase==='kalt') return '2 Stöcke auflegen';
      if(feuer.phase==='glut' || feuer.vorrat<20) return 'Holz nachlegen';
      if(koch.liter && !koch.sauber) return 'Kocht …';
      if(koch.sauber) return 'Satt getrunken';
    }
    if(amUfer && physik.liter<KAPAZITAET-.001) return 'Schöpfen';
    return ziel()===ufer?'Ufer ansehen':'Feuer ansehen';
  }
  function handeln() {
    if(menue.auf||leben.tot) return;
    if(aktion) { aktion='';return; }
    const a=wahl();
    if(a==='Schöpfen' && !pruefeUfer()) return;
    if(a==='Schöpfen'||a==='Eingießen'||a==='Entzünden') {
      if(a!=='Entzünden') {
        griff.copy(a==='Eingießen'?ort.lager:quelle);
        richtungHand.subVectors(griff,cam).projectOnPlane(oben).normalize();
        if(richtungHand.lengthSq()<.5) richtungHand.copy(vorn);
        richtungHand.applyAxisAngle(oben,.47);
      }
      aktion=a; start=zeit;
      if(a==='Schöpfen') verloren=physik.verlust;
      if(a==='Eingießen') abgabe=0;
    } else if(a==='Trinken') {
      const n=koch.trinken(leben);
      if(n) { tonAn();info(liter(n)+' getrunken'); }
    } else if(a==='Ufer ansehen'||a==='Feuer ansehen') {
      vorn.subVectors(ziel(),cam).projectOnPlane(oben).normalize();
      if(vorn.lengthSq()<.5) vorn.copy(ort.vor);
    } else if(a==='2 Stöcke auflegen'||a==='Holz nachlegen') {
      const meldung=feuer.aktion(inventar);
      if(meldung) info(meldung);
    }
  }
  knopf.onclick=handeln;
  gang.onclick=()=>{ eilig=!eilig; };
  addEventListener('keydown',e=>{
    if(e.repeat||menue.auf||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if(e.code==='KeyR') handeln();
    if(e.code==='KeyH') gang.click();
  });
  const tod=document.createElement('dialog');
  tod.id='tragende';
  tod.innerHTML='<h2>Deine Reise endet</h2><p></p><button class="b gelb">Neuer Versuch</button>';
  tod.querySelector('button').onclick=()=>location.reload();
  tod.oncancel=e=>e.preventDefault();
  document.body.append(tod);
  function anzeigen() {
    const a=wahl(), l=physik.liter;
    text(knopf,a);
    knopf.disabled=a==='Kocht …'||a==='Satt getrunken';
    text(gang,eilig?'Rennen':'Gehen');
    gang.setAttribute('aria-pressed',String(eilig));
    text(titel,'Eimer · '+liter(l)+' / 8 l');
    balken.style.width=(l*12.5)+'%';
    const verlust=physik.verlust-verloren;
    let zieltext=nah?'Kessel · '+liter(koch.liter)+(koch.sauber?' · abgekocht':koch.liter?' · '+Math.floor(koch.temperatur)+' °C':'')
      :amUfer && l<.01?'Süßwasser · Eimer füllen':(ziel()===ufer?'Ufer ':'Feuer ')+richtung(ziel());
    let tipp=nah ? (feuer.phase==='holz'?'Zündholz liegt bereit':feuer.phase==='flamme'?'Feuer · '+Math.ceil(feuer.vorrat)+' s Holz':feuer.phase==='glut'?'Glut · Holz nachlegen':'Feuer aus · '+inventar.zaehle('stoecke')+' Stöcke')
      :verlust>.05 && l>0?'Verschüttet · '+liter(verlust):'Trinken und 6 l aufbewahren';
    if(!aktion && amUfer && l>0 && l<7.999) tipp='Weiterfüllen oder zum Lager gehen';
    if(aktion) zieltext=aktion==='Entzünden'?'Funken · '+Math.round(100*feuer.funken)+' %':aktion+' …';
    if(koch.sauber && !koch.ziel && koch.getrunken>0 && nah) tipp='Mehr Wasser holen · zurück zum Ufer';
    if(koch.ziel) tipp='Vorrat gesichert · '+liter(koch.liter);
    if(leben.wasser<.12) tipp='Starker Durst · bald trinken';
    text(auftrag,zieltext);
    text(hinweis,zeit<bis?bescheid:tipp);
  }
  let uferZeit=0, hudZeit=0;
  function bildschritt(dt) {
    if(leben.tot) {
      if(!tod.open) {
        tod.querySelector('p').textContent=(leben.todesgrund||'Verletzung')+' · '+liter(koch.getrunken)+' getrunken · '+liter(physik.verlust)+' verschüttet';
        tod.showModal();
      }
      return;
    }
    zeit+=dt;
    z.copy(ort.vor).projectOnPlane(oben).normalize();
    x.crossVectors(oben,z).normalize();
    v.subVectors(cam,alt).divideScalar(Math.max(dt,.001));alt.copy(cam);
    const sp=welt.spieler(), tempo=Math.hypot(v.dot(x),v.dot(z));
    anstrengung=tempo/4.2*(1+physik.liter/8);
    nah=cam.distanceToSquared(ort.lager)<3.15**2 && !sp.schwimmt;
    if (zeit>=uferZeit || aktion==='Schöpfen') {
      amUfer=pruefeUfer();
      uferZeit=zeit+.12;
    }
    const hin=aktion==='Eingießen' && weg(ort.lager)>1.04;
    if(menue.auf || (!hin && tempo>.35 && zeit-start>.24) || (aktion==='Schöpfen'?!amUfer:!nah)) aktion='';
    const vorher=physik.verlust;
    physik.update(dt,{vx:v.dot(x),vy:v.dot(oben),vz:v.dot(z),amBoden:sp.amBoden});
    if(physik.verlust-vorher>.003 && zeit>ton) { tonAn();ton=zeit+.35; }
    if(aktion==='Schöpfen' && zeit-start>.28) {
      if(physik.aendereLiter(dt*4)>0 && zeit>ton) {tonAn();ton=zeit+.6;}
      if(physik.liter>=KAPAZITAET-.001) aktion='';
    }
    if(aktion==='Eingießen' && hin) start=zeit;
    if(aktion==='Eingießen' && !hin && zeit-start>.35) {
      abgabe+=koch.giessen(physik,dt*4);
      if(zeit>ton) {tonAn();ton=zeit+.6;}
      if(physik.liter<.001 || koch.liter>=11.999) { aktion='';info(liter(abgabe)+' im Kessel angekommen'); }
    }
    koch.update(dt,welt.zw.wetter.regen,aktion==='Entzünden');
    if(aktion==='Entzünden'&&feuer.phase!=='holz') aktion='';
    if(!erreicht && koch.ziel) { erreicht=true;welt.melde('Erstes Ziel geschafft · Trinkwasser für die Nacht'); }
    bild.bild(dt,physik,x,z,hand,v,aktion==='Eingießen'&&!hin,aktion==='Schöpfen',zeit-start);
    if(zeit>=hudZeit) { anzeigen();hudZeit=zeit+.065; }
  }
  inventar.gib('stoecke',2);
  dienste.handfeuer={waermeBei:p=>25*feuer.hitze*Math.max(0,Math.min(1,(8-p.distanceTo(ort.lager))/4)),
    get info(){return {phase:feuer.phase,ort:ort.lager.toArray()};}};
  return dienste.eimer={
    bild:bildschritt,handlage:p=>hand.copy(p),
    bewegung(gang) {
      if (aktion!=='Eingießen') return;
      if (gang.vor || gang.seit || gang.hoch) { aktion=''; return; }
      if(weg(ort.lager)>1.04) {
        abstand.normalize();
        gang.vor=abstand.dot(vorn);
        gang.seit=abstand.dot(q.crossVectors(vorn,oben));
        gang.tempo=1.2;
      }
    },
    get giessen(){return aktion==='Eingießen' && weg(ort.lager)<=1.04;},
    get griffRichtung(){return this.tauchen || this.giessen ? richtungHand : null;},
    get tauchen(){return aktion==='Schöpfen';},
    get anstrengung(){return anstrengung;},
    get tempo(){return (eilig?4.8:1.75)*(1-physik.liter*.02);},
    frei(x,y,z,art) {
      q.set(x,y,z).sub(ufer);
      const m=q.dot(ort.vor), r=/riese|mammut|tropenbaum/.test(art)?13:3;
      return m>-r-2 && m<24+r && q.addScaledVector(ort.vor,-m).projectOnPlane(ort.start).lengthSq()<r*r;
    },
    get info(){return {liter:physik.liter,verlust:physik.verlust,kessel:koch.liter,sauber:koch.sauber,
      feuer:feuer.phase,aktion,nah,amUfer,weg:weg(ort.lager),getrunken:koch.getrunken,ziel:koch.ziel};}
  };
}
