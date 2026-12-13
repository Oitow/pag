import * as T from 'three';
import { findeSchlot } from './ausbruch-ort.js';
import { createKarrenPhysik, ZIEL, ENDE } from './karren-physik.js';
import { createKarrenAnsicht } from './karren-ansicht.js';

export function createKarren(k) {
  const {R,cam,oben,vorn,zw,SEED,anker,P}=k;
  const ort=findeSchlot(k);
  if(!ort) {k.setzeOrt('strand'); k.melde('Kein geeigneter Küstensteg gefunden');return;}
  const {x,y,z}=ort;
  const gruppe=new T.Group();
  gruppe.position.copy(y).multiplyScalar(R+2.6).addScaledVector(z,103);
  gruppe.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
  anker.add(gruppe);
  const physik=createKarrenPhysik({seed:SEED}), {s}=physik;
  const zeichne=createKarrenAnsicht(gruppe,SEED);
  k.setzeGehen(false);
  k.auto=null;
  zw.stelleOrtszeit(y.toArray(),Number(P.get('uhr')||15));
  zw.wetter.setze(P.get('wetter')||'heiter',true);
  zw.tempo=0;
  k.MENUE.auf=false;
  k.menueZeigen();
  document.body.classList.add('karrenprobe');
  const hud=document.createElement('section');
  hud.id='fracht';
  hud.innerHTML=`
    <div class="frachtstand"><strong>Küstensteg</strong><output></output><meter min="0" max="96"></meter></div>
    <div class="optionen"><button class="b" data-aktion="nah">Ladung</button><button class="b" data-aktion="mehr" aria-label="Versuchsoptionen" aria-expanded="false">•••</button></div>
    <div class="versuch" hidden>
      <span></span><button class="b" data-aktion="vergleich">Schnellfahrt</button>
      <button class="b" data-aktion="sanft">Schonfahrt</button>
      <button class="b" data-aktion="zeitlupe" aria-pressed="false">Zeitlupe aus</button>
      <button class="b" data-aktion="fuellung">Füllstand 88 %</button>
      <button class="b" data-aktion="pause">Pause</button>
      <a class="b" href="?seed=${SEED}&r=${R/1000}">Zur Welt</a>
    </div>
    <div class="fahrt">
      <div class="hinweis"></div>
      <div class="lenker">
        <button class="b" data-halt="links" aria-label="Links">‹</button>
        <button class="b" data-halt="rechts" aria-label="Rechts">›</button>
        <button class="b" data-aktion="reset" aria-label="Fahrt neu starten">↻</button>
        <button class="b" data-halt="bremse">Bremse</button>
        <button class="b" data-halt="zug">Ziehen</button>
      </div>
    </div>`;
  document.body.append(hud);
  const el=q=>hud.querySelector(q), knopf=n=>el('[data-aktion="'+n+'"]');
  const optionen=el('.versuch'), tasten=new Set(), finger=new Map();
  let nah=false,pause=false,zeitlupe=false,fuellung=.88;
  function anzeigen() {
    for(const b of hud.querySelectorAll('[data-halt]')) b.classList.toggle('on',aktiv(b.dataset.halt));
  }
  function aktiv(a) {
    if(tasten.has(a)) return true;
    for(const gedrueckt of finger.values()) if(gedrueckt===a) return true;
    return false;
  }
  function loslassen() {tasten.clear();finger.clear();anzeigen();}
  const aktionen={KeyW:'zug',ArrowUp:'zug',KeyS:'bremse',Space:'bremse',ArrowDown:'bremse',
    KeyA:'links',ArrowLeft:'links',KeyD:'rechts',ArrowRight:'rechts',KeyR:'reset',KeyC:'nah',KeyP:'pause',Escape:'mehr'};
  function taste(e) {
    const a=aktionen[e.code];
    if(!a || e.altKey || e.ctrlKey || e.metaKey) return;
    e.stopImmediatePropagation();e.preventDefault();
    if(e.repeat) return;
    if(e.type==='keydown') {
      if(knopf(a)) knopf(a).click();
      else tasten.add(a);
    } else tasten.delete(a);
    anzeigen();
  }
  for(const name of ['keydown','keyup']) window.addEventListener(name,taste,true);
  for(const b of hud.querySelectorAll('[data-halt]')) {
    b.onpointerdown=e=>{
      e.preventDefault();b.setPointerCapture(e.pointerId);
      finger.set(e.pointerId,b.dataset.halt);anzeigen();
    };
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{finger.delete(e.pointerId);anzeigen();};
  }
  function pausieren(wert) {
    pause=wert;loslassen();
    knopf('pause').textContent=pause?'Weiter':'Pause';
  }
  window.addEventListener('blur',loslassen);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pausieren(true);});
  function menue(auf) {
    optionen.hidden=!auf;
    knopf('mehr').setAttribute('aria-expanded',String(auf));
  }
  let drehen=null,winkel=0,hub=0;
  function reset(auto=false) {
    winkel=hub=0;pausieren(false);menue(false);physik.reset(auto,fuellung);gezeichnet=false;anzeige=0;
  }
  knopf('mehr').onclick=()=>menue(optionen.hidden);
  knopf('nah').onclick=()=>{winkel=hub=0;nah=!nah;knopf('nah').textContent=nah?'Strecke':'Ladung';};
  knopf('reset').onclick=()=>reset();
  knopf('pause').onclick=()=>{pausieren(!pause);menue(false);};
  knopf('vergleich').onclick=()=>reset(true);
  knopf('sanft').onclick=()=>reset('sanft');
  knopf('zeitlupe').onclick=()=>{
    zeitlupe=!zeitlupe;
    knopf('zeitlupe').setAttribute('aria-pressed',String(zeitlupe));
    knopf('zeitlupe').textContent=zeitlupe?'Zeitlupe × 0,25':'Zeitlupe aus';
    menue(false);
  };
  knopf('fuellung').onclick=()=>{
    fuellung=fuellung===.88 ? .55 : .88;
    knopf('fuellung').textContent='Füllstand '+Math.round(fuellung*100)+' %';
    reset();
  };
  el('.hinweis').onclick=()=>{if(pause) pausieren(false);};
  // Die Spielkamera bleibt am Wagen. Mit einem freien Finger kann man auch
  // bei angehaltener Zeit auf die nassen Bohlen hinter dem Wagen schauen.
  const canvas=k.canvas;
  canvas.addEventListener('pointerdown',e=>{
    e.stopImmediatePropagation();
    if(drehen!==null) return;
    canvas.setPointerCapture(e.pointerId);
    drehen={id:e.pointerId,x:e.clientX,y:e.clientY};
  },true);
  canvas.addEventListener('pointermove',e=>{
    if(drehen?.id!==e.pointerId) return;
    e.stopImmediatePropagation();
    winkel-=(e.clientX-drehen.x)*Math.PI/innerWidth;
    hub=T.MathUtils.clamp(hub+(e.clientY-drehen.y)*5/innerHeight,-1.15,3.8);
    drehen.x=e.clientX;drehen.y=e.clientY;
  },true);
  canvas.addEventListener('lostpointercapture',e=>{if(drehen?.id===e.pointerId) drehen=null;});
  const ziel=new T.Vector3();
  function kamera() {
    const aspekt=innerWidth/innerHeight;
    const d=nah?Math.max(1.43,1.65/aspekt):Math.max(3.1,2.01/aspekt);
    const h=Math.max(1.42,(nah?1.12+d*.92:2.76)+hub);
    const seit=Math.sin(winkel)*d, vor=Math.cos(winkel)*d;
    const ausblick=1.05*Math.max(0,Math.cos(winkel));
    cam.copy(gruppe.position).addScaledVector(x,s.x+seit+(nah ? .28 : 0)).addScaledVector(z,vor-s.m).addScaledVector(y,h+.3*s.lage.hub);
    ziel.copy(gruppe.position).addScaledVector(x,s.x).addScaledVector(z,-s.m-(nah?0:ausblick)).addScaledVector(y,nah?1.06:1.1);
    oben.copy(cam).normalize();
    vorn.copy(ziel).sub(cam).normalize();
    k.neigung=Math.asin(vorn.dot(oben));vorn.projectOnPlane(oben).normalize();
  }
  let zeit=0,bilder=0,ms=0,schritte=0,anzeige=0,gezeichnet=false;
  let wasserPause=0,holzPause=0;
  function geraeusche(dt,m,liter,aepfel,treffer) {
    if(!k.klang?.fracht) return;
    wasserPause-=dt;holzPause-=dt;
    if(s.aepfel<aepfel) k.klang.fracht('apfel',1);
    if(wasserPause<=0 && liter-s.liter>.07) {
      k.klang.fracht('wasser',Math.min(1,(liter-s.liter)/Math.max(.001,dt*90)));
      wasserPause=.14;
    }
    const stoss=s.treffer>treffer || (m<ENDE && s.m===ENDE);
    if(stoss || (holzPause<=0 && Math.floor(s.m)!==Math.floor(m))) {
      k.klang.fracht('holz',stoss?1:Math.min(.83,.12+s.v*.026+Math.abs(s.lage.vy)*.38));
      holzPause=.095;
    }
  }
  function update(dt,geladen,dtMs) {
    if(geladen && !pause && !document.hidden) {
      const input={zug:aktiv('zug'),bremse:aktiv('bremse'),lenk:Number(aktiv('rechts'))-Number(aktiv('links'))};
      if(s.automatik && (input.zug||input.bremse||input.lenk)) s.automatik=false;
      const {m,liter,aepfel,treffer}=s;
      const vor=performance.now();
      schritte+=physik.update(zeitlupe ? dt*.25 : dt,input);
      ms+=performance.now()-vor;
      geraeusche(dt,m,liter,aepfel,treffer);
      zeit+=dtMs;bilder++;
      if(zeit>=1000) {
        const messwert=ms>0 && schritte ? (ms/schritte).toFixed(3).replace('.',',')+' ms/Schritt' : 'unter Messgrenze';
        el('.versuch span').textContent=Math.round(1000*bilder/zeit)+' FPS · Physik '+(s.phase==='bereit'?'bereit':messwert);
        zeit=bilder=schritte=ms=0;
      }
    }
    kamera();
    if(!gezeichnet || (!pause && s.phase!=='bereit')) zeichne(s);
    gezeichnet=true;
    if((anzeige-=dt)>0) return;
    anzeige=.08;
    el('strong').textContent=(s.automatik==='sanft'?'Schonfahrt':s.automatik?'Schnellfahrt':'Küstensteg')+' · '+Math.floor(s.m)+' / '+ENDE+' m';
    el('meter').value=s.m;
    el('output').textContent=Math.round(s.liter)+' l  ·  '+s.aepfel+' Äpfel  ·  '+Math.round(s.v*3.6)+' km/h'+(zeitlupe?' · ¼×':'');
    const fertig=s.phase==='ziel'||s.phase==='anschlag';
    const tipp=pause?'Pausiert · zum Fortsetzen tippen':fertig?
      (s.phase==='ziel'?'Geliefert':'Anschlag')+' · '+s.zeit.toFixed(1).replace('.',',')+' s · '+Math.round(s.start-s.liter)+' l und '+(16-s.aepfel)+' Äpfel verloren':
      s.phase==='bereit'?(matchMedia('(pointer:coarse)').matches?'Ziehen halten':'WASD oder Ziehen halten')+' · Im grünen Bereich anhalten':
      s.m>=ZIEL?'Jetzt anhalten':s.m>=76?'Ziel ab 86 m · Bremsweg beachten':s.m<16?'Orange Bohlen umfahren oder langsam rollen':'';
    el('.hinweis').textContent=tipp;
  }
  update(0,false,0);
  return {update,s,reset};
}
