// Ergänzt die ausgelieferte Zentrale und bleibt unabhängig vom React-Bundle.
// Das Spiel liefert nur auf Knopfdruck einen Schnappschuss. Das Log bleibt lokal.
import {kopieren,umgebung} from '../../labore/gemeinsam/diagnose.js';
const app=document.querySelector('#pag');
const szene=()=>app.querySelector('.runner iframe');
let geplant=null;

function leseWerte(){
 const frame=szene();
 const titel=app.querySelector('.runbar strong')?.textContent || 'Demo';
 let werte={},info='Die Szene stellt noch keine Spielmessung bereit.';
 try{
  const w=frame?.contentWindow;
  if(typeof w?.pagDiagnose==='function')werte=w.pagDiagnose();
  else if(w)info+='\n'+umgebung(w.document.querySelector('canvas'),w);
 }catch{info='Die Szene konnte nicht ausgelesen werden.'}
 return {...werte,text:titel+'\n'+(werte.text||info)};
}
function ergaenzeFormular(form,bug){
 const feld=form.elements, modul=feld.module.value;
 const box=document.createElement('section');
 box.className='bericht';
 box.innerHTML='<div class="bericht-actions"><button type="button" class="secondary kopie">Bericht kopieren</button><button type="button" class="secondary neu">Stats aktualisieren</button></div><small role="status"></small><details><summary>Messwerte ansehen</summary><pre></pre></details><textarea hidden readonly rows="6" aria-label="Bericht manuell kopieren"></textarea>';
 feld.notes.parentElement.after(box);
 const status=box.querySelector('small'),fallback=box.querySelector('textarea');
 const fps=feld.fps,p95=feld.p95;
 let daten;
 const passt=()=>form.isConnected && feld.fps===fps && feld.module.value===modul;
 function aktualisieren(){
  daten=leseWerte();
  fps.value=daten.fps??'';
  p95.value=daten.p95??'';
  box.querySelector('pre').textContent=daten.text;
  status.textContent=daten.bilder?'Messwerte übernommen · nur lokal':'Noch keine Bildzeiten. Nach dem Laden aktualisieren.';
  fallback.hidden=true;
 }
 if(bug)feld.result.value='Mit Problemen';
 aktualisieren();
 box.querySelector('.neu').onclick=aktualisieren;
 box.querySelector('.kopie').onclick=()=>{
  const text=['PAG · Bugreport',feld.notes.value.trim(),daten.text].filter(Boolean).join('\n\n');
  kopieren(text,fallback,status);
 };
 // Das vorhandene Exportformat beibehalten. Die Notiz hat immer Vorrang.
 form.addEventListener('formdata',e=>{
  if(!passt())return;
  const notiz=String(e.formData.get('notes')||'');
  const voll=[notiz,daten.text].filter(Boolean).join('\n\n');
  const ende='\n[Messwerte gekürzt]';
  const platz=3000-ende.length;
  e.formData.set('notes',voll.length<=3000 ? voll :
   notiz.length>=platz ? notiz : voll.slice(0,platz)+ende);
 });
 function abgleich(){
  if(!passt()){
   if(feld.fps===fps){fps.value='';p95.value=''}
   box.remove();
   feld.module.removeEventListener('change',abgleich);
  }
 }
 feld.module.addEventListener('change',abgleich);
 form.addEventListener('click',()=>queueMicrotask(abgleich));
}
function verbinden(){
 const hero=app.querySelector('.hero .eyebrow')?.parentElement;
 if(!hero)app.querySelector('.pag-toolkit')?.remove();
 if(hero&&!app.querySelector('.pag-toolkit')){
  const link=document.createElement('a');
  link.href='projekt/toolkit/';
  link.className='pag-toolkit';
  link.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 2 2 7v10l10 5 10-5V7L12 2Zm0 20V12M2 7l10 5 10-5M7 4.5l10 5"/></svg><div><strong>PAG Toolkit</strong><small>Bausteine · Register · Revierkarte</small></div><span>›</span>';
  hero.after(link);
 }
 const nav=app.querySelector('aside nav .archiv');
 if(nav&&!app.querySelector('.werkzeuge')){
  const link=document.createElement('a');
  link.className='archiv werkzeuge';link.href='projekt/toolkit/';link.textContent='PAG Toolkit';nav.before(link);
 }
 const test=app.querySelector('.runbar [title="Test eintragen"]');
 if(test&&!test.dataset.bericht){
  test.dataset.bericht='1';
  const bug=document.createElement('button');
  bug.className='secondary pag-bug';bug.type='button';
  bug.textContent='Bug';bug.setAttribute('aria-label','Bugreport mit Stats');bug.title='Bugreport mit Stats';
  bug.onclick=()=>{geplant={bug:true};test.click()};
  test.addEventListener('click',()=>{geplant??={bug:false}},{capture:true});
  test.before(bug);
 }
 if(!test)geplant=null;
 const form=app.querySelector('dialog form');
 if(geplant&&form?.elements.fps){
  const {bug}=geplant;geplant=null;ergaenzeFormular(form,bug);
 }
}
// Nur Änderungen an der Oberfläche, keine Beobachtung der Spielschleife im iframe.
new MutationObserver(verbinden).observe(app,{childList:true,subtree:true});
verbinden();
