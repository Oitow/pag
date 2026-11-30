/* main.js – Unterlabor Höhlen (Phase 7): Verdrahtung + Schleife (nur Aufrufe)
 * URL: ?test=1 · ?ort=eingang|hoehle|kammer|bruecke · ?n=512 · ?seed=… · ?voll=1
 * Test-Haken: window.LW = {sim, spieler, eingabe, welt, auto} – auto = {b:pinsel, n:Schritte} malt ohne Finger (für Playwright). */
import {createKontext} from '../../js/kontext.js';
import {createEingabe} from '../../js/eingabe.js';
import {createUi} from '../../js/ui.js';
import {erzeugeHoehlenWelt} from './welt-hoehle.js';
import {createHoehlenSim} from './sim-hoehle.js';
import {createRender} from './render-hoehle.js';
import {createSpieler} from './spieler-hoehle.js';
import {stabilitaet} from './stabil.js';

const Q=new URLSearchParams(location.search),N=Q.get('n')==='512'?512:256,CS=.25*256/N,WORLD=N*CS;
let seed=+(Q.get('seed')||1),welt=null,ortName=Q.get('ort')||'eingang',nEin=0;
const ktx=createKontext(document.getElementById('c'));
const sim=createHoehlenSim(ktx,{N,CS});
const render=createRender(ktx,{N,CS,oberflaeche:sim.oberflaeche,fest:sim.fest,zufall:()=>welt.rng()});
const spieler=createSpieler({boden:sim.boden,decke:sim.decke,zelle:sim.zelle,wasserstand:sim.wasserstand,partikel:render.partikel,WORLD,zufall:()=>welt.rng()});
const BMODE={graben:0,sand:1,wasser:3,trocken:4,tunnel:5};
const ui=createUi({N,Q,onNeu:()=>{seed=Math.random()*1e9|0;start()}});
const eingabe=createEingabe(ktx.canvas,{werkzeug:()=>ui.tool,objekt:()=>{}});
const simP={pl:[0,0,0,0],dist:0,fm:0,foot:[0,0,0,0],quelle:[0,0],quelle2:[0,0],rSrc:0,rSrc2:.25,rDry:0,rWet:0};
const syncP=()=>{const s=ui.set,p=spieler.pos;simP.pl=p.pl;simP.dist=p.dist;simP.rSrc=s.rSrc;simP.rDry=s.rDry;simP.rWet=s.rWet;if(p.fm>0){simP.fm=p.fm;simP.foot=p.foot;p.fm=0}};
const LW=window.LW={sim,spieler,eingabe,auto:null,get welt(){return welt}};

function gehZu(name){const o=welt.orte[name]||welt.orte.eingang;ortName=name in welt.orte?name:'eingang';spieler.beginne(o[0],o[1]);spieler.lande();eingabe.yaw=o[2];eingabe.pitch=o[3]}
function start(){welt=erzeugeHoehlenWelt({seed,N,CS});render.neueWelt(welt);
 const o=welt.orte[ortName]||welt.spawn;spieler.beginne(o[0],o[1]);simP.quelle=welt.quelle;simP.quelle2=welt.quelle2;syncP();
 sim.start(welt.A,welt.D,simP);gehZu(ortName);nEin=0}
document.getElementById('bOrt').onclick=()=>{const k=Object.keys(welt.orte);gehZu(k[(k.indexOf(ortName)+1)%k.length])};

const st2=document.getElementById('st2');
let last=performance.now(),fpsA=30,hT=0,TM=0,bs={w:0,h:0};
function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;TM+=dt;fpsA+=(1/Math.max(dt,1e-3)-fpsA)*.05;
 spieler.schritt(dt,eingabe);
 const p=spieler.pos,k=spieler.koerper;
 sim.hindernisse([{x:p.x,z:p.z,r:k.r,kugel:0,y0:p.y,y1:p.y+k.hoehe}]);
 sim.pinsel(null);
 if(LW.auto&&LW.auto.n-->0)sim.pinsel(LW.auto.b);
 else if(eingabe.paint.id!==null&&ui.tool in BMODE){const h=render.pick(eingabe.paint.x,eingabe.paint.y);if(h){const t=ui.tool==='tunnel';
  sim.pinsel({x:h[0],z:h[2],y:t?p.y:h[1],r:t?Math.max(1.3,ui.set.rPin):ui.set.rPin,staerke:ui.set.rStr/1000*(t?4:1),modus:BMODE[ui.tool]})}}
 syncP();if(!ui.paused)for(let s=0;s<ui.set.rSpd;s++)sim.schritt(simP);sim.lese();
 // eingestürzte Deckenzellen → Staub (Masse liegt schon als Schutt auf dem Boden)
 for(let n=0;sim.einstuerze.length;n++){const e=sim.einstuerze.pop();nEin++;if(n<160)for(let j=0;j<3;j++)render.partikel(e[0],e[1]-.1,e[2],2)}
 render.partikelSchritt(dt);
 bs=render.bild({px:p.x,py:p.y,pz:p.z,yaw:eingabe.yaw,pitch:eingabe.pitch,face:p.face,onG:p.onG,moving:p.moving,TM,objs:[],texA:sim.texA,texD:sim.texD,ps2:ui.ps2});
 if((hT-=dt)<=0){hT=.3;const b=sim.bilanz;ui.anzeige({fps:fpsA,w:bs.w,h:bs.h,N,CS,WORLD,ms:1000/fpsA,wasserHier:Math.max(0,p.lastW),totW:b.wasser,totS:b.sand,nObj:0});
  const d=sim.deckeBei(p.x,p.z),ueber=d[1]>0&&p.y<d[0];
  st2.innerHTML=`<div class="r"><span>Decke über dir</span><b>${ueber?(d[0]-p.y).toFixed(1)+' m · '+Math.round(100*Math.max(0,stabilitaet(d[1],d[2],d[3])))+' %':'frei'}</b></div>`+
   `<div class="r"><span>Deckenzellen</span><b>${b.decken}</b></div><div class="r"><span>Eingestürzt</span><b>${nEin}</b></div><div class="r"><span>Fels+Sand gesamt</span><b>${b.masse.toFixed(2)} m³</b></div>`}
 requestAnimationFrame(loop)}
start();requestAnimationFrame(loop);
