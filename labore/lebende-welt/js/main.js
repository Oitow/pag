/* main.js – Verdrahtung + Schleife (nur Aufrufe). Herkunft: labore/lebende-zone, Phase 1 „Kern“.
 * URL: ?zeit=0..24 (Tageszeit, Taste T = +1 h) · ?n=512 · ?seed=… · ?ort=tal|berg|fluss · ?voll=1 (ohne PS2-Look) · ?test=1 (wie ohne – diese Szene hat kein Intro)
 * Größe: Welt 2 × 2 km (createGrosseWelt), Physikzone wandert mit (sim.folge, A/F/M), fernes Gelände (fern.js) – Stellen mit „Größe“ markiert */
import {createKontext} from './kontext.js';
import {createGrosseWelt,WELT} from './welt-gen.js';   // Größe
import {createSim} from './sim.js';
import {createRender} from './render.js';
import {createObjekte} from './objekte.js';
import {createSpieler} from './spieler.js';
import {createEingabe} from './eingabe.js';
import {createUi} from './ui.js';
import {createPartikel} from './partikel.js'; // Partikel
import {createFern} from './fern.js';   // Größe

const Q=new URLSearchParams(location.search),N=Q.get('n')==='512'?512:256,CS=.25,WORLD=N*CS;
let seed=+(Q.get('seed')||(Math.random()*1e9|0)),welt=null,fern=null;
const zufall=()=>welt.rng();
const ktx=createKontext(document.getElementById('c'));
const sim=createSim(ktx,{N,CS,WELT});   // Größe
const render=createRender(ktx,{N,CS,oberflaeche:sim.oberflaeche,zufall});
{const z=document.getElementById('rZeit');if(Q.get('zeit')){z.value=Q.get('zeit');z.dispatchEvent(new Event('input'))}z.addEventListener('input',()=>render.himmel.zeit=+z.value);render.himmel.zeit=+z.value}addEventListener('keydown',e=>{if(e.key==='t'||e.key==='T')render.himmel.zeit=(render.himmel.zeit+1)%24}); // Schönheit: Tageszeit ?zeit=0..24, Taste T = +1 h
const partikel=createPartikel(ktx,{N,CS,zufall,daten:()=>sim.daten,ursprung:()=>sim.ursprung}); // Partikel (Weltkoordinaten, Zonen-Ursprung)
const welt2={boden:sim.boden,oberflaeche:sim.oberflaeche,zelle:sim.zelle,wasserstand:sim.wasserstand,partikel:partikel.neu,WORLD:WELT,CS}; // Partikel: GPU; Größe: Weltgrenze 2 km
const objekte=createObjekte(welt2);
const spieler=createSpieler({...welt2,zufall});
const BMODE={graben:0,sand:1,fels:2,wasser:3,trocken:4,erde:5,kies:6}; // Material
const ui=createUi({N,Q,onNeu:()=>{seed=Math.random()*1e9|0;start()}});
const eingabe=createEingabe(ktx.canvas,{werkzeug:()=>ui.tool,objekt:(cx,cy)=>{const h=render.pick(cx,cy);if(!h)return;const r=ui.set.rObj;
 objekte.neu({x:h[0],y:Math.max(h[1],sim.boden(h[0],h[2]))+3+r,z:h[2],r,holz:ui.tool==='holz'})}});
const simP={pl:[0,0,0,0],dist:0,fm:0,foot:[0,0,0,0],quelle:[0,0],rSrc:0,rDry:0,rWet:0};
const syncP=()=>{const s=ui.set,p=spieler.pos;simP.pl=p.pl;simP.dist=p.dist;simP.rSrc=s.rSrc;simP.rDry=s.rDry;simP.rWet=s.rWet;if(p.fm>0){simP.fm=p.fm;simP.foot=p.foot;p.fm=0}};
const RAz=new Float32Array(N*N*2);   // Größe
const fernZ=setU=>fern.zeichne(setU,sim.zone);   // Größe

function start(){welt=createGrosseWelt({seed,N,CS});const sp=welt.orte[Q.get('ort')]||welt.spawn,K=16;   // Größe: ?ort=tal|berg|fluss
 const ox=Math.round((sp[0]-WORLD/2)/CS/K)*K,oz=Math.round((sp[1]-WORLD/2)/CS/K)*K;
 render.neueWelt({RA:welt.raZone(ox,oz,RAz),baeume:welt.baeume});
 if(fern)fern.dispose();fern=createFern(ktx,{V:WORLD,WELT,NG:welt.NG,ht:welt.ht,saat:welt.saat,saatM:welt.saatM,licht:render.licht});
 spieler.beginne(sp[0],sp[1]);simP.quelle=welt.quelle;syncP();
 sim.start(welt.zone(ox,oz),simP,{ox,oz,saat:welt.saat,saatM:welt.saatM,M:welt.zoneM(ox,oz)});/* Material */fern.aktualisiere(sim.zone);spieler.lande();eingabe.yaw=0;objekte.leeren();partikel.reset()}

let last=performance.now(),paintAlt=null,fAlt=0,fpsA=30,hT=0,TM=0,bs={w:0,h:0};
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;TM+=dt;fpsA+=(1/Math.max(dt,1e-3)-fpsA)*.05;
 spieler.schritt(dt,eingabe);
 const p=spieler.pos,k=spieler.koerper,sp={x:p.x,y:p.y,z:p.z,face:p.face};
 if(sim.folge(p.x,p.z))render.ra(welt.raZone(sim.ox,sim.oz,RAz));fern.aktualisiere(sim.zone);   // Größe: Zone wandert mit
 // Partikel: Greifen (F / Knopf), Stamm setzen, Körper mit Spielerbezug
 const fD=eingabe.keys.KeyF?1:0;if((fD&&!fAlt)||ui.greifen){ui.greifen=0;objekte.greife(sp)}fAlt=fD;
 if(ui.tool==='stamm'&&eingabe.paint.id!==null&&paintAlt===null){const h=render.pick(eingabe.paint.x,eingabe.paint.y);if(h)objekte.neuStamm({x:h[0],y:Math.max(h[1],sim.boden(h[0],h[2]))+3,z:h[2],yaw:eingabe.yaw})}paintAlt=eingabe.paint.id;
 objekte.schritt(dt,sp);
 sim.hindernisse([{x:p.x,z:p.z,r:k.r,kugel:0,y0:p.y,y1:p.y+k.hoehe},...objekte.hindernisse(15)]); // Partikel: Stämme als 2 Kugeln
 sim.pinsel(null);
 if(eingabe.paint.id!==null&&ui.tool in BMODE){const h=render.pick(eingabe.paint.x,eingabe.paint.y);if(h)sim.pinsel({x:h[0],z:h[2],r:ui.set.rPin,staerke:ui.set.rStr/1000,modus:BMODE[ui.tool]});
  if(h&&ui.tool==='graben')for(let i=0;i<2;i++){const w=zufall()*6.28,d=Math.sqrt(zufall())*ui.set.rPin*.8;partikel.neu(h[0]+Math.cos(w)*d,sim.boden(h[0],h[2]),h[2]+Math.sin(w)*d,2,1,.0015)} // Partikel: Erdbrocken
 }
 syncP();if(!ui.paused)for(let s=0;s<ui.set.rSpd;s++)sim.schritt(simP);sim.lese();
 partikel.schritt(dt,sim.texA,p.x,p.z);sim.ablage(partikel.ablageTex); // Partikel
 render.partikelSchritt(dt);
 bs=render.bild({px:p.x,py:p.y,pz:p.z,yaw:eingabe.yaw,pitch:eingabe.pitch,face:p.face,onG:p.onG,moving:p.moving,TM,objs:objekte.liste,texA:sim.texA,texM:sim.texM,ps2:ui.ps2,partikelZeichnen:partikel.zeichne,zo:sim.ursprung,fern:fernZ}); // Partikel, Größe
 if((hT-=dt)<=0){hT=.3;ui.anzeige({fps:fpsA,w:bs.w,h:bs.h,N,CS,WORLD,ms:1000/fpsA,wasserHier:Math.max(0,p.lastW),totW:sim.bilanz.wasser,totS:sim.bilanz.sand,nObj:objekte.liste.length,luft:partikel.luft})}
 window.__zone={ox:sim.ox,oz:sim.oz,kacheln:sim.aend.anzahl,px:p.x,pz:p.z};   // Größe: für Tests/Konsole
 requestAnimationFrame(loop)}
start();requestAnimationFrame(loop);
