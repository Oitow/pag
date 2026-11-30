/* main.js – Verdrahtung + Schleife (nur Aufrufe). Herkunft: labore/lebende-zone, Phase 1 „Kern“.
 * URL: ?n=512 · ?seed=… · ?ort=tal|berg|fluss · ?voll=1 (ohne PS2-Look) · ?test=1 (wie ohne – diese Szene hat kein Intro)
 * Größe: Welt 2 × 2 km (createGrosseWelt), Physikzone wandert mit (sim.folge), fernes Gelände (fern.js) – Stellen mit „Größe“ markiert */
import {createKontext} from './kontext.js';
import {createGrosseWelt,WELT} from './welt-gen.js';   // Größe
import {createSim} from './sim.js';
import {createRender} from './render.js';
import {createObjekte} from './objekte.js';
import {createSpieler} from './spieler.js';
import {createEingabe} from './eingabe.js';
import {createUi} from './ui.js';
import {createFern} from './fern.js';   // Größe

const Q=new URLSearchParams(location.search),N=Q.get('n')==='512'?512:256,CS=.25,WORLD=N*CS;
let seed=+(Q.get('seed')||(Math.random()*1e9|0)),welt=null,fern=null;
const zufall=()=>welt.rng();
const ktx=createKontext(document.getElementById('c'));
const sim=createSim(ktx,{N,CS,WELT});   // Größe
const render=createRender(ktx,{N,CS,oberflaeche:sim.oberflaeche,zufall});
const welt2={boden:sim.boden,zelle:sim.zelle,wasserstand:sim.wasserstand,partikel:render.partikel,WORLD:WELT,CS};   // Größe: Weltgrenze 2 km
const objekte=createObjekte(welt2);
const spieler=createSpieler({...welt2,zufall});
const BMODE={graben:0,sand:1,fels:2,wasser:3,trocken:4};
const ui=createUi({N,Q,onNeu:()=>{seed=Math.random()*1e9|0;start()}});
const eingabe=createEingabe(ktx.canvas,{werkzeug:()=>ui.tool,objekt:(cx,cy)=>{const h=render.pick(cx,cy);if(!h)return;const r=ui.set.rObj;
 objekte.neu({x:h[0],y:Math.max(h[1],sim.boden(h[0],h[2]))+3+r,z:h[2],r,holz:ui.tool==='holz'})}});
const simP={pl:[0,0,0,0],dist:0,fm:0,foot:[0,0,0,0],quelle:[0,0],rSrc:0,rDry:0,rWet:0};
const syncP=()=>{const s=ui.set,p=spieler.pos;simP.pl=p.pl;simP.dist=p.dist;simP.rSrc=s.rSrc;simP.rDry=s.rDry;simP.rWet=s.rWet;if(p.fm>0){simP.fm=p.fm;simP.foot=p.foot;p.fm=0}};
const RAz=new Float32Array(N*N*2);   // Größe
const fernZ=(VP,eye,FOG)=>fern.zeichne(VP,eye,FOG,sim.zone);   // Größe

function start(){welt=createGrosseWelt({seed,N,CS});const sp=welt.orte[Q.get('ort')]||welt.spawn,K=16;   // Größe: ?ort=tal|berg|fluss
 const ox=Math.round((sp[0]-WORLD/2)/CS/K)*K,oz=Math.round((sp[1]-WORLD/2)/CS/K)*K;
 render.neueWelt({RA:welt.raZone(ox,oz,RAz),baeume:welt.baeume});
 if(fern)fern.dispose();fern=createFern(ktx,{V:WORLD,WELT,NG:welt.NG,ht:welt.ht,saat:welt.saat});
 spieler.beginne(sp[0],sp[1]);simP.quelle=welt.quelle;syncP();
 sim.start(welt.zone(ox,oz),simP,{ox,oz,saat:welt.saat});fern.aktualisiere(sim.zone);spieler.lande();eingabe.yaw=0;objekte.leeren()}

let last=performance.now(),fpsA=30,hT=0,TM=0,bs={w:0,h:0};
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;TM+=dt;fpsA+=(1/Math.max(dt,1e-3)-fpsA)*.05;
 spieler.schritt(dt,eingabe);objekte.schritt(dt);
 const p=spieler.pos,k=spieler.koerper;
 if(sim.folge(p.x,p.z))render.ra(welt.raZone(sim.ox,sim.oz,RAz));fern.aktualisiere(sim.zone);   // Größe: Zone wandert mit
 sim.hindernisse([{x:p.x,z:p.z,r:k.r,kugel:0,y0:p.y,y1:p.y+k.hoehe},...objekte.liste.map(o=>({x:o.x,z:o.z,r:o.r,kugel:1,y0:o.y}))]);
 sim.pinsel(null);
 if(eingabe.paint.id!==null&&ui.tool in BMODE){const h=render.pick(eingabe.paint.x,eingabe.paint.y);if(h)sim.pinsel({x:h[0],z:h[2],r:ui.set.rPin,staerke:ui.set.rStr/1000,modus:BMODE[ui.tool]})}
 syncP();if(!ui.paused)for(let s=0;s<ui.set.rSpd;s++)sim.schritt(simP);sim.lese();
 render.partikelSchritt(dt);
 bs=render.bild({px:p.x,py:p.y,pz:p.z,yaw:eingabe.yaw,pitch:eingabe.pitch,face:p.face,onG:p.onG,moving:p.moving,TM,objs:objekte.liste,texA:sim.texA,ps2:ui.ps2,zo:sim.ursprung,fern:fernZ});   // Größe
 if((hT-=dt)<=0){hT=.3;ui.anzeige({fps:fpsA,w:bs.w,h:bs.h,N,CS,WORLD,ms:1000/fpsA,wasserHier:Math.max(0,p.lastW),totW:sim.bilanz.wasser,totS:sim.bilanz.sand,nObj:objekte.liste.length})}
 window.__zone={ox:sim.ox,oz:sim.oz,kacheln:sim.aend.anzahl,px:p.x,pz:p.z};   // Größe: für Tests/Konsole
 requestAnimationFrame(loop)}
start();requestAnimationFrame(loop);
