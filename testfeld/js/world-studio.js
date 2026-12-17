import {bildfenster,umgebung,leistung,kopieren} from '../../labore/gemeinsam/diagnose.js';
// Arbeitsoberfläche über derselben laufenden Spielwelt; keine zweite Engine.
export function studio({spiel,register,auswahl,sprung}){
 const {kern,renderer}=spiel,welt=kern.api('welt'),figur=kern.api('spieler');
 const root=document.createElement('aside');root.id='world-studio';
 root.innerHTML='<button id="ws-toggle" aria-expanded="false">🌿 World Studio</button><section hidden><h2>Dämmerwald · Wildgrund</h2><p>Gemeinsame Entwicklungswelt</p><nav><a href="../">PAG Hub</a> · <a href="../labore/erde/">Superworld spielen</a> · <a href="../erlenwacht/">Spiel</a></nav><h3>Modus</h3><nav><button id="ws-explore">Erkunden</button> <button id="ws-dev">Entwickeln</button> <button id="ws-tutorial">Tutorial</button></nav><h3>Welt untersuchen</h3><pre id="ws-live"></pre><label>Ort <select id="ws-ort"><option value="">Ort wählen …</option></select></label><h3>Generierung & Qualität</h3><form id="ws-form"><label>Seed <input name="seed" type="number"></label><label>Grafik <select name="q"><option value="">Automatisch</option><option value="niedrig">Mobil</option><option value="mittel">Mittel</option><option value="hoch">Hoch</option></select></label><label>Klasse <select name="klasse"><option>krieger</option><option>waldlaeufer</option><option>magier</option></select></label><h3>Module</h3><div id="ws-mod"></div><button type="submit">Welt neu starten</button><button type="button" id="ws-reset">Alle Module</button></form><p>Neustart verwirft den Testfortschritt. Modulabhängigkeiten bleiben erforderlich.</p><button id="ws-copy">Diagnose kopieren · Bugreport</button><small id="ws-msg" role="status"></small><textarea hidden readonly rows="6" aria-label="Diagnose" id="ws-report" style="width:100%;user-select:text"></textarea></section>';
 document.body.append(root);const $=s=>root.querySelector(s),panel=$('section'),toggle=$('#ws-toggle'),form=$('#ws-form'),params=new URLSearchParams(location.search);
 for(const [id,modus] of [['ws-explore','erkunden'],['ws-dev','entwickeln'],['ws-tutorial','tutorial']])$('#'+id).onclick=()=>{const u=new URLSearchParams(location.search);u.set('modus',modus);u.delete('nur');location.search=u.toString()};
 toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden))};
 for(const type of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','wheel','keydown','keyup'])root.addEventListener(type,e=>e.stopPropagation());
 form.elements.seed.value=spiel.url.seed??1207;form.elements.q.value=spiel.url.q??'';form.elements.klasse.value=params.get('klasse')||'krieger';
 for(const o of welt?.orte||[]){const opt=document.createElement('option');opt.value=o.id;opt.textContent=o.name||o.id;$('#ws-ort').append(opt)}
 $('#ws-ort').onchange=e=>{if(e.target.value)sprung(e.target.value)};
 const aktiv=new Set(auswahl),checks=[];
 for(const m of register){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=m.name;c.checked=aktiv.has(m.name)&&!spiel.url.aus.includes(m.name)&&!!kern.api(m.name);l.append(c,document.createTextNode(' '+m.titel+' · '+m.stufe));$('#ws-mod').append(l);checks.push(c)}
 form.onsubmit=e=>{e.preventDefault();const u=new URLSearchParams(location.search);u.delete('nur');u.set('labor','1');u.set('seed',form.elements.seed.value||'1207');u.set('klasse',form.elements.klasse.value);if(form.elements.q.value)u.set('q',form.elements.q.value);else u.delete('q');const aus=checks.filter(c=>!c.checked).map(c=>c.value);if(aus.length)u.set('aus',aus.join(','));else u.delete('aus');location.search=u.toString()};
 $('#ws-reset').onclick=()=>{checks.forEach(c=>c.checked=true)};
 const diagnose=()=>{const p=figur?.position,r=p&&welt?.region?.(p.x,p.z),s=welt?.statistik||{},ri=renderer.info.render;return ['Region: '+(r?.name||'–'),p?'Position: '+[p.x,p.y,p.z].map(v=>Number(v).toFixed(1)).join(' / ')+' m':'Keine Figur',p&&welt?'Boden: '+Number(welt.bodenHoehe(p.x,p.z,p.y)).toFixed(2)+' m':'Kein Gelände','FPS: '+spiel.fps.toFixed(0)+' · Calls: '+ri.calls,'Dreiecke: '+ri.triangles,'Kacheln: '+(s.kacheln??'–')+' · Assets: '+(s.streu??'–'),'Kollisionen: '+(s.koerper??'–'),'Seed: '+(spiel.url.seed??1207)].join('\n')};
 const tick=()=>{if(!panel.hidden)$('#ws-live').textContent=diagnose()};const timer=setInterval(tick,500);
 const fenster=bildfenster(), render=kern.api('render');
 const messen=()=>{if(!document.hidden)fenster.bild(performance.now())};
 render.nachBild.add(messen);
 document.addEventListener('visibilitychange',fenster.reset);
 const bericht=()=>{
   const m=fenster.lesen(performance.now());
   const text=['PAG · Testfeld · Bugreport',diagnose(),leistung(m),
     'Module · '+auswahl.filter(n=>!!kern.api(n)).join(', '),
     'Grafik · '+(spiel.url.q || 'Auto')+' · CPU '+render.bildZeit.toFixed(1)+' ms',
     umgebung(renderer.domElement)].join('\n');
   return {text,...m};
 };
 window.pagDiagnose=bericht;
 $('#ws-copy').onclick=()=>kopieren(bericht().text,$('#ws-report'),$('#ws-msg'));
 addEventListener('pagehide',e=>{
   if(e.persisted)return;
   clearInterval(timer);render.nachBild.delete(messen);
   document.removeEventListener('visibilitychange',fenster.reset);
 });
}
