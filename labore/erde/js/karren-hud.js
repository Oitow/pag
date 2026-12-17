// Kleine Transportanzeige. Die vorhandene Bewegungssteuerung bleibt unverändert.
export function createWagenHud(wagen,probe,menue) {
  const el=document.createElement('section');
  el.id='wasserfahrt';
  el.hidden=true;
  el.innerHTML=`<aside><strong role="status"></strong><div><i></i></div><output></output><small></small><small></small></aside>
    <nav aria-label="Handkarren"><button data-wagen="gang" title="Tempo wechseln (K)"></button>
    <button data-wagen="muldeFuellen" title="Mulde füllen (M)" aria-keyshortcuts="M">Mulde füllen</button>
    <button data-wagen="pumpen" title="Wasser umfüllen (L)"></button>
    <button data-wagen="greifen" title="Anpacken oder abstellen (J)"></button></nav>`;
  document.body.append(el);
  const [gang,giessen,pumpe,griff]=el.querySelectorAll('button');
  const ziel=el.querySelector('strong'),stand=el.querySelector('output'),leiste=el.querySelector('i');
  const [muldenstand,becken]=el.querySelectorAll('small');
  const liter=new Intl.NumberFormat('de-DE',{maximumFractionDigits:0});
  for(const b of [gang,giessen,pumpe,griff]) b.onclick=()=>wagen[b.dataset.wagen]();
  const taste=e=>{
    if(el.hidden || menue.auf || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.matches?.('input,textarea,select')) return;
    // Eingaben können vor der nächsten Anzeigeaktualisierung eintreffen.
    if(e.code==='KeyJ') wagen.greifen();
    if(e.code==='KeyK' && wagen.zug) wagen.gang();
    if(e.code==='KeyL') wagen.pumpen();
    if(e.code==='KeyM' && !giessen.hidden) wagen.muldeFuellen();
  };
  window.addEventListener('keydown',taste);
  function update({zeigen,nahGriff,abladen,laden,text,abgabe,mulde=null}) {
    const {s,zug,pumpt,schon}=wagen;
    el.hidden=!zeigen || menue.auf;
    el.classList.toggle('fern',probe && !wagen.nah);
    document.body.classList.toggle('amWagen',!el.hidden && (!probe || wagen.nah || !!pumpt));
    if(el.hidden) return;
    const hinweis=pumpt==='mulde'?'Mulde wird gefüllt':pumpt==='ab'?'Becken wird gefüllt':pumpt?'Wasser schöpfen':text || 'Handkarren';
    if(ziel.textContent!==hinweis) ziel.textContent=hinweis;
    stand.textContent=Math.round(s.liter)+' l Wasser  ·  '+s.aepfel+' Äpfel';
    leiste.style.width=(100*s.liter/s.start)+'%';
    becken.textContent=abgabe>0?'Im Becken  '+Math.round(abgabe)+' / 1.200 l':'';
    muldenstand.textContent=mulde?'Mulde  '+liter.format(mulde.liter)+' / '+liter.format(mulde.kapazitaet)+' l':'';
    gang.hidden=!zug;
    gang.textContent=schon?'Tempo · Sanft':'Tempo · Eilig';
    gang.setAttribute('aria-pressed',String(!schon));
    griff.hidden=!!pumpt || (!zug && !nahGriff);
    griff.textContent=zug?'Abstellen':'Anpacken';
    giessen.hidden=!!pumpt || zug || !wagen.nah || abladen || s.liter<=.01;
    pumpe.hidden=!!pumpt || !wagen.nah || !(abladen || laden);
    pumpe.textContent=abladen?'Becken füllen':'Nachfüllen';
  }
  function dispose() {
    window.removeEventListener('keydown',taste);
    document.body.classList.remove('amWagen');
    el.remove();
  }
  return {update,dispose};
}
