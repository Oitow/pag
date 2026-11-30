/* ui.js – Regler, Werkzeugleiste, Knöpfe, HUD; nur DOM, keine Physik
 * Vertrag: createUi({N,Q,onNeu}) → Zustand {set, tool, paused, ps2, anzeige(d)}
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“). */
export function createUi({N,Q,onNeu}){
const U={set:{},tool:'schauen',paused:false,ps2:Q.get('voll')?0:1};const set=U.set;
const bRes=document.getElementById('bRes');const selR=()=>{bRes.textContent=U.ps2?'PS2':'Voll';bRes.classList.toggle('on',!!U.ps2)};selR();bRes.onclick=()=>{U.ps2=1-U.ps2;selR()};
const bN=document.getElementById('bN');bN.textContent=N===512?'256²':'512²';bN.onclick=()=>{Q.set('n',N===512?'256':'512');location.search=Q.toString()};
document.getElementById('bNeu').onclick=onNeu;
for(const el of document.querySelectorAll('.sl input')){const o=el.nextElementSibling,u={rPin:' m',rStr:' mm',rObj:' m',rSrc:' m³/s',rDry:'°',rWet:'°',rSpd:'×'}[el.id];
 const f=()=>{set[el.id]=+el.value;o.textContent=el.value+u};el.addEventListener('input',f);f()}
document.getElementById('bSet').onclick=e=>{const sh=document.getElementById('sheet');sh.hidden=!sh.hidden;e.currentTarget.classList.toggle('on',!sh.hidden)};
const bP=document.getElementById('bPause');bP.onclick=()=>{U.paused=!U.paused;bP.classList.toggle('on',U.paused);bP.textContent=U.paused?'Weiter':'Pause'};
const tb=[...document.querySelectorAll('[data-t]')];const selT=t=>{U.tool=t;tb.forEach(b=>b.classList.toggle('on',b.dataset.t===t))};tb.forEach(b=>b.onclick=()=>selT(b.dataset.t));selT('schauen');
const fpsEl=document.getElementById('fps'),stEl=document.getElementById('st');
U.anzeige=({fps,w,h,N,CS,WORLD,ms,wasserHier,totW,totS,nObj})=>{fpsEl.textContent=Math.round(fps)+' fps';
  stEl.innerHTML=`<div class="r"><span>GPU-Physik</span><b>${N}² · ${CS*100} cm · ${WORLD} m</b></div><div class="r"><span>Bild</span><b>${w}×${h} · ${ms.toFixed(1)} ms</b></div><div class="r w"><span>Wasser unter dir</span><b>${(wasserHier*100).toFixed(0)} cm</b></div><div class="r w"><span>Wasser gesamt</span><b>${totW.toFixed(1)} m³</b></div><div class="r"><span>Sand gesamt</span><b>${totS.toFixed(1)} m³</b></div><div class="r"><span>Objekte</span><b>${nObj}</b></div></div>`};
return U}
