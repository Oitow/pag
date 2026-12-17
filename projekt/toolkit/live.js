import {leseRegister,importe} from './register.js';
import {D} from './bestand.js';

const root=new URL('../../',import.meta.url);
const stand=document.getElementById('liveInfo'), knopf=document.getElementById('aktuell');
let geladen='', laeuft=false;
const quellen=['engine/KATALOG.md','labore/erde/js/erweiterungen.js','engine/spiel/module-register.js','projekt/zentrale/catalog.ts'];
async function lesen(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const res=await fetch(url,{cache:'no-store',signal:controller.signal});
  if(!res.ok)throw Error('HTTP '+res.status);
  const text=await res.text();
  if(/^\s*<!doctype/i.test(text))throw Error('Keine Quelldatei');
  return text.replace(/\r\n/g,'\n');
 }finally{clearTimeout(timer)}
}
async function datei(path,rev){
 const url=new URL(path,root);
 url.searchParams.set('v',rev);
 try{return await lesen(url)}
 catch(e){
  if(location.hostname!=='oitow.github.io')throw e;
  return lesen('https://raw.githubusercontent.com/Oitow/pag/'+rev+'/'+path);
 }
}
export function beobachte(zeigen){
 async function pruefen(manuell=false){
  if(laeuft||document.hidden)return;
  laeuft=true;knopf.disabled=true;
  const zeit=()=>new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
  try{
   const version=new URL('stand.json?t='+Math.floor(Date.now()/30000)+(manuell?'-'+Date.now():''),import.meta.url);
   const roh=await lesen(version);
   // Der lokale Entwicklungsserver liefert die unverarbeitete Jekyll-Vorlage.
   const info=roh.startsWith('---') ? {} : JSON.parse(roh);
   const rev=/^[a-f0-9]{40}$/.test(info.revision)?info.revision:'main';
   if(rev==='main'||rev!==geladen||manuell){
    const tests=new Set(info?.tests?.length>1 ? info.tests : D.K.filter(k=>k[3]).map(k=>k[1].replace(/\.m?js$/,'.test.mjs')));
    const data=leseRegister(await Promise.all(quellen.map(p=>datei(p,rev))),tests);
    const unveraendert=rev===geladen && Object.keys(data).every(key=>JSON.stringify(D[key])===JSON.stringify(data[key]));
    if(!unveraendert){
     Object.assign(D,data,{sha:rev});
     geladen=rev;
     zeigen();
    }
   }
   const datum=new Date(info.zeit);
   const von=Number.isFinite(datum.valueOf()) ? 'Pages '+datum.toLocaleString('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+' · ' : '';
   stand.textContent=von+rev.slice(0,7)+' · Geprüft '+zeit();
   stand.dataset.ok='ja';
  }catch{
   stand.dataset.ok='nein';
   stand.textContent='Abruf fehlgeschlagen · letzter Stand '+D.sha.slice(0,7);
  }finally{laeuft=false;knopf.disabled=false;}
 }
 knopf.onclick=()=>pruefen(true);
 document.addEventListener('visibilitychange',()=>pruefen());
 setInterval(()=>pruefen(),60000);
 pruefen();
}
export async function verbindungen(p,el){
 const text=await datei(p,D.sha);
 const braucht=text.match(/braucht:\s*\[([^\]]*)\]/)?.[1]?.replace(/['"]/g,'');
 const liste=importe(p,text);
 el.replaceChildren();
 if(braucht)el.append('Pflichtmodule · '+braucht,document.createElement('br'));
 el.append(liste.length+' direkte lokale Abhängigkeiten');
 for(const pfad of liste){
   const a=document.createElement('a');
   a.target='_blank';a.rel='noopener';a.textContent=pfad+' ↗';
   a.href='https://github.com/Oitow/pag/blob/'+D.sha+'/'+pfad;
   el.append(document.createElement('br'),a);
 }
}
