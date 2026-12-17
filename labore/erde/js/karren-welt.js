import * as T from 'three';
import { clamp } from '../../../engine/core/math.js';
import { createZugwagen } from '../../../engine/gameplay/zugwagen.js';
import { createKarrenPhysik,SPUR,STAND,FASS } from './karren-physik.js';
import { createKarrenAnsicht } from './karren-ansicht.js';
import { createBecken,KAPAZITAET } from './karren-becken.js';
import { createGiessen } from './karren-giessen.js';
import { createWagenHud } from './karren-hud.js';

const h=1/60;
export function createWeltwagen({welt,ort,menue,klang}) {
  const {cam,nahwelt:nah,anker,R,seed}=welt;
  const gruppe=new T.Group(),p=new T.Vector3(),q=new T.Vector3(),d=new T.Vector3();
  const lokal=(v,aus)=>nah.zuLokal(v.x,v.y,v.z,aus);
  const xyz=[0,0,0],basis=new T.Matrix4(),nord=new T.Vector3();
  const punkt=(x,y,z,aus)=>aus.fromArray(nah.zuWelt(x,y,z,xyz));
  const aus=new T.Vector3(),blick=new T.Vector3(),fuss={};
  const figur=()=>lokal(cam,fuss);
  const boden=nah.bodenHoehe;
  const phys=createKarrenPhysik({seed,welt:nah}),s=phys.s;
  gruppe.visible=false;
  let quelle=null,ziel=null,becken=null,abgabe=0,pumpt=false,schon=true;
  let schoepfmenge=0,windung=0,zeit=0,rest=0,seit=0,vor=0,ruhe=0,version=-1;
  let spielerX=0,spielerZ=0;
  let meldung='',bis=0,grund='',entfernung=0;
  const griff={x:0,y:0,z:0};
  const haende=[{},{}];
  const wagen=createZugwagen({halbspur:SPUR,halbstand:STAND,frei}),w=wagen.s;
  const giessen=createGiessen(welt,info);
  const status={s,w,muldeFuellen,get mulde(){return giessen.anzeige(figur());},
    get abgeflossen(){return giessen.abfluss;},richtung:blick,bewegung,folge,bild,greifen,pumpen,holen,freiHalten,handlage,
    gang(){schon=!schon;},
    get nah(){return entfernung<4.1 && gruppe.visible;},
    get liter(){return abgabe;},get zug(){return w.zug;},get pumpt(){return pumpt;},
    get schon(){return schon;},get ziel(){return ziel;}};
  function info(text) {meldung=text;bis=zeit+2.2;}
  function frei(x,z,winkel,alt) {
    const y=boden(x,z);
    if((nah.wasserHoehe(x,z)??-Infinity)>y+.48) {grund='Zu tief';return false;}
    const sn=Math.sin(winkel),c=Math.cos(winkel);
    for(const a of [-SPUR,SPUR]) for(const b of [-STAND,STAND]) {
      const px=x+a*c+b*sn,pz=z-a*sn+b*c;
      if(Math.abs(boden(px,pz)-y)>1.05) {grund='Zu steil';return false;}
    }
    const treffer=nah.hindernisse(x,z,1.08,{y:y+.05,hoehe:1.28});
    if(treffer && (!alt || (x-alt.x)*treffer.x+(z-alt.z)*treffer.z<0)) {
      grund='Hindernis';return false;
    }
    return true;
  }
  function freiHalten(x,y,z,art) {
    if(!quelle) return false;
    p.set(x,y,z).sub(quelle);
    // Nur an der Übungsstrecke Platz für die Verfolgerkamera lassen.
    if(p.lengthSq()>60**2) return false;
    const m=p.dot(d);
    const gross=art==='urwaldriese' || art==='mammutbaum' || art==='tropenbaum';
    const rand=gross?17:6.2;
    return m>=-6-rand && m<=43+rand && p.addScaledVector(d,-m).projectOnPlane(ort.start).lengthSq()<rand*rand;
  }
  function stellen(x,z,winkel) {
    wagen.versetzen(x,z,winkel);
    phys.weltSchritt(w,true);
    ruhe=rest=0;version=nah.version;
    windung=0;
  }
  function holen() {
    if(w.zug || pumpt) return false;
    const sp=welt.spieler();
    if(!sp.gehen || sp.schwimmt || !sp.amBoden) {welt.melde('Zum Abstellen festen Boden suchen');return false;}
    const f=figur(),v=lokal(p.copy(cam).add(welt.vorn));
    const a=Math.atan2(f.x-v.x,f.z-v.z);
    for(let i=0;i<16;i++) {
      const winkel=a+i*Math.PI/8,x=f.x+Math.sin(winkel)*2.45,z=f.z+Math.cos(winkel)*2.45;
      if(!frei(x,z,winkel) || Math.abs(boden(x,z)-f.y+1.7)>1.35) continue;
      stellen(x,z,winkel);
      return true;
    }
    welt.melde('Kein freier Platz für den Wagen');
    return false;
  }
  function abstellen() {
    wagen.abstellen();s.zug=false;s.haende=null;vor=seit=0;ruhe=0;
  }
  function greifen() {
    if(w.zug) {abstellen();return;}
    if(pumpt) return;
    const f=figur(),sp=welt.spieler();
    if(sp.schwimmt || !sp.gehen || !sp.amBoden || Math.abs(f.y-1.7-s.lage.hub)>1.65) {info('Auf festen Boden stellen');return;}
    if(!wagen.anpacken(f.x,f.z)) {info('Näher an die Griffe');return;}
    s.zug=true;ruhe=0;
    spielerX=f.x;spielerZ=f.z;rest=0;
  }
  function abstandZu(ort) {
    if(!ort) return Infinity;
    return punkt(w.x,s.lage.hub,w.z,aus).distanceTo(ort);
  }
  function amWasser() {
    if(abstandZu(quelle)<4.1 && ort?.ufer) return true;
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4;
      const pegel=nah.wasserHoehe(w.x+Math.sin(a)*3.1,w.z+Math.cos(a)*3.1);
      if(pegel!==null && Math.abs(pegel-s.lage.hub)<1.9) return true;
    }
    return false;
  }
  function muldeFuellen() {
    const f=figur(),sp=welt.spieler();
    if(w.zug || pumpt || s.liter<=.01 || Math.hypot(w.x-f.x,w.z-f.z)>4.1 ||
       !sp.gehen || sp.schwimmt || !sp.amBoden || (abstandZu(ziel)<5.4 && abgabe<KAPAZITAET-.01)) return;
    giessen.pruefe(f);
    const zielpunkt=lokal(p.copy(cam).addScaledVector(welt.vorn,1.65));
    if(giessen.starten(zielpunkt,w)) {
      abstellen();
      pumpt='mulde';
    }
  }
  function pumpen() {
    if(pumpt || entfernung>4.1) return;
    const abladen=abstandZu(ziel)<5.4 && s.liter>.01 && abgabe<KAPAZITAET-.01;
    if(!abladen && !(amWasser() && s.liter<s.start-1)) return;
    // Nur die zu Beginn fehlende Menge schöpfen. Am Hang läuft ggf. wieder
    // Wasser über den Rand, das darf die Bedienung nicht dauerhaft sperren.
    schoepfmenge=s.start-s.liter;
    abstellen();pumpt=abladen?'ab':'auf';
  }
  function bewegung(dt,e) {
    if(!w.zug) return;
    if(!welt.spieler().gehen || welt.spieler().schwimmt || welt.dienste.ueberleben?.tot ||
       welt.dienste.gleiter?.fliegt?.()) {abstellen();return;}
    const f=figur(),g=wagen.griff();
    if(Math.hypot(f.x-g.x,f.z-g.z)>1.5) {abstellen();return;}
    const berg=clamp(s.lage.laengs,-.32,.32),last=s.liter/s.start;
    const vmax=(schon?2.45:4.7)*(1-.19*last)*clamp(1-berg*1.65,.45,1.24);
    const beschl=dt*(schon?1.08:3.85)/(1+.27*last);
    const l=Math.max(1,Math.hypot(e.vor,e.seit));
    const vx=e.vor*vmax/l,vy=e.seit*vmax/l;
    vor+=clamp(vx-vor,-beschl*(vx?1:1.9),beschl*(vx?1:1.9));
    seit+=clamp(vy-seit,-beschl*1.6,beschl*1.6);
    e.vor=vor/6;e.seit=seit/6;e.tempo=6;e.hoch=0;
  }
  // Mit festen Schritten zwischen den erreichten Spielerpositionen interpolieren.
  // Nur der erfolgreich gefahrene Teil wird bei einer Kollision übernommen.
  function folge(dt) {
    const f=figur();
    entfernung=Math.hypot(w.x-f.x,w.z-f.z);
    giessen.pruefe(f);
    if(pumpt==='mulde' && (entfernung>4.1 || !welt.spieler().gehen || welt.spieler().schwimmt || welt.dienste.ueberleben?.tot)) {
      giessen.stop();pumpt=false;
    }
    if(entfernung>10 || !welt.spieler().gehen) {
      if(w.zug) abstellen();
      if(pumpt) pumpt=false;
      return;
    }
    if(!w.zug && entfernung<1.38 && Math.abs(f.y-s.lage.hub-1.7)<1.45) {
      const a=Math.atan2(f.x-w.x,f.z-w.z);
      punkt(w.x+1.38*Math.sin(a),f.y,w.z+1.38*Math.cos(a),cam);
      figur();
    }
    if(ruhe>2 && !w.zug && !pumpt && version===nah.version) return;
    if(version!==nah.version) {
      version=nah.version;
      if(!w.zug && Math.abs(boden(w.x,w.z)-s.lage.hub)>.24) phys.weltSchritt(w,true);
    }
    // Restzeit vom vorigen Bild berücksichtigen. Sonst wechseln bei 90/144 Hz
    // kurze und lange Griffwege und schütteln das Wasser bei gleichmäßigem Zug.
    const delta=Math.min(.1,dt),altRest=rest;
    rest+=delta;
    const n=Math.min(6,Math.floor((rest+1e-10)/h));
    const vorher=s.liter,anzahl=s.aepfel;
    for(let i=1;i<=n;i++) {
      rest-=h;
      const t=clamp((i*h-altRest)/delta,0,1);
      wagen.schritt(spielerX+(f.x-spielerX)*t,spielerZ+(f.z-spielerZ)*t);
      if(w.blockiert) {
        const bis=wagen.griff();
        punkt(bis.x,f.y,bis.z,cam);figur();
        spielerX=f.x;spielerZ=f.z;
        vor=seit=0;info(grund+' · zurück oder seitlich');
      }
      if(pumpt==='mulde') {
        if(!giessen.schritt(phys,145*h)) pumpt=false;
      } else if(pumpt) {
        const ab=pumpt==='ab';
        const liter=phys.ladeUm(ab?-Math.min(190*h,KAPAZITAET-abgabe):Math.min(180*h,schoepfmenge));
        if(ab) abgabe-=liter; else schoepfmenge-=liter;
        if(!liter || (ab ? s.liter<.001 || abgabe>=KAPAZITAET-.001:schoepfmenge<.001)) {
          pumpt=false;
          info(ab?(abgabe>=KAPAZITAET-.01?'Becken voll':'Wasser abgeliefert'):'Bottiche gefüllt');
        }
      }
      phys.weltSchritt(w);
    }
    spielerX=f.x;spielerZ=f.z;
    const ruhig=!w.zug && !pumpt && !s.spritzer.some(p=>p.an) && s.tanks.every(t=>t.ruht) && s.lose.every(a=>a.ruht);
    ruhe=ruhig?ruhe+dt:0;
    if(Math.floor(w.weg)>windung) {windung=Math.floor(w.weg);klang?.fracht?.('holz',.45);}
    if(anzahl>s.aepfel) klang?.fracht?.('apfel',.8);
    if(Math.abs(s.liter-vorher)>.14 && Math.floor(zeit*6)!==Math.floor((zeit+dt)*6)) klang?.fracht?.('wasser',.75);
    if(w.zug) {
      s.haende=null;
      const g=wagen.griff();
      blick.subVectors(punkt(g.x,0,g.z,p),punkt(w.x,0,w.z,q)).normalize();
      Object.assign(griff,{x:f.x,y:f.y-.84,z:f.z});
      s.griff=griff;
    }
  }
  function handlage(links,rechts) {
    lokal(links,haende[0]);lokal(rechts,haende[1]);s.haende=haende;
  }
  let naechste=0;
  function bild(dt) {
    zeit+=dt;
    const f=figur();
    entfernung=Math.hypot(w.x-f.x,w.z-f.z);
    const sichtbar=entfernung<125;
    if(sichtbar && (!gruppe.visible || ruhe<=2 || version!==nah.version)) {
      // Tangentiale Darstellung immer direkt unter dem Wagen erden.
      const ort=punkt(w.x,s.lage.hub,w.z,p);
      const oben=q.copy(ort).normalize();
      const ost=punkt(w.x+1,s.lage.hub,w.z,aus).sub(ort).projectOnPlane(oben).normalize();
      const z=nord.crossVectors(ost,oben);
      gruppe.quaternion.setFromRotationMatrix(basis.makeBasis(ost,oben,z));
      gruppe.position.copy(ort).addScaledVector(ost,-w.x).addScaledVector(oben,-s.lage.hub).addScaledVector(z,-w.z);
      zeichne(s);
    }
    gruppe.visible=sichtbar;
    let guss=null;
    if(pumpt==='mulde') {
      const c=Math.cos(w.winkel),sn=Math.sin(w.winkel);
      const seite=giessen.seite(w,c,sn)*FASS;
      guss=punkt(w.x+c*seite,s.lage.hub+1.19,w.z-sn*seite,p);
    }
    giessen.bild(f,guss,zeit);
    becken?.(abgabe,pumpt==='ab'?punkt(w.x,s.lage.hub+1.19,w.z,p):null,zeit);
    if(zeit<naechste) return;
    naechste=zeit+.1;
    const g=wagen.griff(),nahGriff=Math.hypot(g.x-f.x,g.z-f.z)<=1.25;
    const weg=abstandZu(ziel);
    const abladen=weg<5.4 && s.liter>.01 && abgabe<KAPAZITAET-.01;
    const laden=entfernung<4.1 && s.liter<s.start-1 && amWasser();
    let text='';
    if(ort) {
      const nach=s.liter<.1?quelle:ziel;
      const dist=abstandZu(nach),seite=aus.copy(nach).sub(cam).normalize();
      const winkel=Math.atan2(seite.dot(p.crossVectors(welt.vorn,welt.oben)),seite.dot(welt.vorn));
      const pfeil=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(winkel*4/Math.PI)+8)%8];
      text=abgabe>=KAPAZITAET-.01?'Becken voll':dist<(nach===ziel?5.4:4.1)?(nach===ziel?'Am Becken':'Am Ufer'):
        pfeil+' '+(nach===ziel?'Becken':'Ufer')+' · '+Math.round(dist)+' m';
    }
    if(!w.zug && !nahGriff && (entfernung>4.1 || (!abladen && !laden))) text='Zur Deichsel · '+Math.round(Math.hypot(g.x-f.x,g.z-f.z))+' m';
    hud?.update({zeigen:welt.spieler().gehen && (ort || nahGriff || w.zug || pumpt || laden),nahGriff,abladen,laden,
      text:zeit<bis?meldung:text,abgabe,mulde:giessen.anzeige(f)});
  }
  nah.folge(cam.x,cam.y,cam.z);
  if(ort) {
    quelle=ort.start.clone().multiplyScalar(R+ort.hoehe);
    d.copy(ort.vor);
    ziel=welt.bodenPunkt(quelle.clone().addScaledVector(d,42));
    welt.ebne(ziel.clone().normalize().toArray(),2,ziel.length()-R);
    // Nur der freiwillige Direktstart legt eine Übungsgrube ins Grabfeld.
    if(new URLSearchParams(globalThis.location?.search).get('mulde')==='1') {
      const rechts=new T.Vector3().crossVectors(d,ort.start).normalize();
      const stelle=quelle.clone().addScaledVector(d,4.25).addScaledVector(rechts,.97).normalize();
      const grund=welt.bodenHoehe(stelle);
      welt.ebne(stelle.toArray(),.91,grund-.47);
      info('Mulde vor dir · Wasser einfüllen');
    }
    becken=createBecken(welt,ziel);
    const sperre=[{x:ziel.x,y:ziel.y,z:ziel.z,r:1.2,h:1.6}];
    welt.hindernisQuellen.push(()=>sperre);
    const a=lokal(quelle),b=lokal(p.copy(quelle).add(d));
    stellen(a.x,a.z,Math.atan2(a.x-b.x,a.z-b.z));
  } else if(!holen()) {phys.dispose();return null;}
  const zeichne=createKarrenAnsicht(gruppe,seed,{welt:true,boden});
  anker.add(gruppe);welt.bewegt(gruppe);
  welt.dienste.zugwagen=status;
  const hud=menue && createWagenHud(status,!!ort,menue);
  nah.onUmsetzen(neu=>{
    giessen.umsetzen(neu);
    const alt=neu({x:w.x,y:s.lage.hub,z:w.z}),g=wagen.griff();
    const neuG=neu({x:g.x,y:s.lage.hub,z:g.z});
    for(const a of s.lose) neu(a.pos);
    for(const p of s.spritzer) if(p.an) neu(p);
    for(const n of s.nass) if(n.r) {n.y=s.lage.hub;neu(n);}
    s.nassStand++;
    stellen(alt.x,alt.z,Math.atan2(alt.x-neuG.x,alt.z-neuG.z));
    const f=figur();spielerX=f.x;spielerZ=f.z;
  });
  return status;
}
