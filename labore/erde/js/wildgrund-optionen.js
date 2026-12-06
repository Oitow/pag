// Struktur und Erreichbarkeit; bestehende Wildgrund-Handler behalten die Spiellogik.
export function richteWildgrundOptionenEin(doc = document) {
  const $ = id => doc.getElementById(id);
  const menue = $('menue'), grafik = $('grafikBox');
  if (!menue || !grafik || menue.classList.contains('wildgrund-optionen')) return;
  const el = (tag, klasse, text) => {
    const n = doc.createElement(tag);
    if (klasse) n.className = klasse;
    if (text) n.textContent = text;
    return n;
  };
  const alle = [...menue.querySelectorAll('.b')];
  const knopfMitTitel = (id, name) => $(id)?.setAttribute('aria-label', name);
  knopfMitTitel('bKleiner','Oberfläche verkleinern');
  knopfMitTitel('bGroesser','Oberfläche vergrößern');
  $('bGrafikMehr')?.setAttribute('aria-controls','grafikBox');
  grafik.setAttribute('role','region');
  grafik.setAttribute('aria-label','Anzeige und Leistung');
  for (const [id,label] of [['bGrafikMehr','Anzeige & Leistung'],['bSichttest','Sichtweite & Fernwald']]) {
    if ($(id)) { $(id).textContent=label; $(id).style.gridColumn='1/-1'; }
  }
  function raster(kinder) { const g=el('div','raster'); g.append(...kinder); return g; }
  function bereich(titel, kinder, offen=false) {
    const d=el('details','wg-optionen-bereich'); d.open=offen;
    d.append(el('summary',null,titel),raster(kinder)); return d;
  }
  function gruppe(...ids) { return ids.map($).filter(Boolean); }
  const optionen=gruppe('bGrafikMehr','bSichttest','bGrafik','bInfo','bPerson','bTempoFix','bKleiner','bGroesser');
  const ort=gruppe('bTurm','bTurmFuss','bWald','bBiom','bBoden','bFluss','bBerg','bKueste','bFjord','bSee','bVulkan');
  const diagnose=gruppe('bZeit','bLod','bOrbit','bAll');
  const welt=gruppe('bZauber','bTalflug','bSeed','bReset');
  welt.push(...alle.filter(n=>![...optionen,...ort,...diagnose,...welt].includes(n)));
  menue.replaceChildren(el('div','wg-optionen-kopf','Wildgrund'),bereich('Optionen',optionen,true),
    bereich('Orte',ort),bereich('Welt & Werkstatt',welt),bereich('Erweitert',diagnose));
  menue.classList.add('wildgrund-optionen');
  grafik.classList.add('wildgrund-grafik');
  function semantik(container) {
    for (const n of container.querySelectorAll('div.b,div.zeile')) {
      n.setAttribute('role','button'); n.tabIndex=0;
    }
  }
  let detailOffen=false, fokus=null;
  const kennung=n=>['stufe','regler','leistung','zu'].find(k=>n?.dataset?.[k]!==undefined);
  function ordneGrafik() {
    if (grafik.querySelector(':scope > .wg-grafik-kopf') || !grafik.querySelector('.raster4')) return;
    const n=[...grafik.children];
    const tasten=n.find(x=>x.classList.contains('raster4'));
    const basis=n.filter(x=>['ziel','fps'].includes(x.dataset.leistung));
    const detail=n.filter(x=>x.dataset.regler||x.dataset.leistung==='mess');
    const zu=n.find(x=>x.dataset.zu);
    if (!zu) return;
    const kopf=el('div','wg-grafik-kopf'); kopf.append(el('strong',null,'Anzeige & Leistung'),zu);
    const t=el('details','wg-optionen-bereich'); t.open=detailOffen;
    t.append(el('summary',null,'Grafikdetails & Messfahrt'),...detail);
    t.addEventListener('toggle',()=>{ if(t.isConnected) detailOffen=t.open; });
    grafik.replaceChildren(kopf,el('div','titel','Grafikprofil'),tasten,...basis,t);
    semantik(grafik);
    for (const p of tasten.querySelectorAll('[data-stufe]')) p.setAttribute('aria-pressed',String(p.classList.contains('on')));
    for (const p of grafik.querySelectorAll('[data-regler],[data-leistung="ziel"],[data-leistung="fps"]'))
      p.setAttribute('aria-label',`${p.querySelector('span')?.textContent}: ${p.querySelector('b')?.textContent} (ändern)`);
    if (fokus) {
      const p=[...grafik.querySelectorAll('[data-'+fokus[0]+']')].find(x=>x.dataset[fokus[0]]===fokus[1]);
      p?.focus({preventScroll:true}); fokus=null;
    }
  }
  semantik(menue);
  for(const n of [menue,grafik]) n.addEventListener('keydown',e=>{
    const t=e.target;
    if(t.tagName==='DIV'&&t.getAttribute('role')==='button'&&(e.key==='Enter'||e.key===' ')) {
      e.preventDefault(); e.stopPropagation(); if(!e.repeat)t.click();
    }
  });
  grafik.addEventListener('click',e=>{
    const n=e.target.closest('[data-stufe],[data-regler],[data-leistung],[data-zu]'), key=kennung(n);
    if(key&&doc.activeElement===n&&n.matches(':focus-visible')&&n.dataset.leistung!=='mess'&&key!=='zu') fokus=[key,n.dataset[key]];
    detailOffen=grafik.querySelector('details')?.open??detailOffen;
  },true);
  doc.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(grafik.classList.contains('auf')) { grafik.querySelector('[data-zu]')?.click(); $('bGrafikMehr')?.focus(); }
    else if(menue.classList.contains('auf')) { $('bMenue')?.click(); $('bMenue')?.focus(); }
  });
  const sichtbarkeit=()=> $('bGrafikMehr')?.setAttribute('aria-expanded',String(grafik.classList.contains('auf')));
  const Observer=doc.defaultView?.MutationObserver;
  if(Observer){const watcher=new Observer(()=>{ordneGrafik();sichtbarkeit();}); watcher.observe(grafik,{childList:true,attributes:true,attributeFilter:['class']});}
  ordneGrafik(); sichtbarkeit();
}
