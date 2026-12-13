import { taschenZeichen } from './bildsprache-zeichen.js';
// Ansicht auf das echte Inventar, ohne zweite Bestandsliste im Spielstand.
// Zeichnet nur bei geöffneter Tasche. Mengen im HUD folgen dem Inventarereignis.
import { gegenstandName } from './aktionen.js?v=bio1';
import { GEBIETE } from './biomfunde.js';
import { ESSEN } from './ueberleben-regeln.js';
import { HACKE, AXT, KLEIDUNG, REZEPTE, WERKZEUGE } from './herstellen-daten.js?v=bio1';

const gruppen = ['Alle', 'Material', 'Proviant', 'Ausrüstung'];
const gruppe = id => ESSEN[id] ? 'Proviant' : WERKZEUGE.has(id) ? 'Ausrüstung' : 'Material';
const bilder = {
  holz:'🪵', steine:'🪨', stoecke:'🪵', beeren:'🫐', pilz:'🍄', steinpilz:'🍄', fasern:'🌿', fell:'🐾',
  fleisch:'🥩', fisch:'🐟', brot:'🍞', schaufel:'♠', bogen:'🏹', gleiter:'🪂', seil:'🪢',
  Proviant:'🥣', Material:'◆', Ausrüstung:'⚒',
};
export function taschenInhalt(plaetze, filter = 'Alle') {
  const mengen = new Map();
  for (const p of plaetze) if (p && (filter === 'Alle' || filter === gruppe(p.id)))
    mengen.set(p.id, (mengen.get(p.id) ?? 0) + p.anzahl);
  return [...mengen].map(([id, n]) => ({
    id, n, name: gegenstandName(id),
    bild: bilder[id] || (AXT[id] ? '🪓' : HACKE[id] ? '⛏' : KLEIDUNG[id] ? '🧥' : bilder[gruppe(id)]),
  })).sort((a,b) => a.name.localeCompare(b.name, 'de'));
}

export function verwendung(id) {
  const e = ESSEN[id];
  if (e) return ['Sättigung +' + Math.round(100*e.satt) + ' %', e.wasser && 'Wasser +' + Math.round(100*e.wasser) + ' %',
    e.heil && 'Leben +' + e.heil, e.risiko && Math.round(100*e.risiko) + ' % Übelkeit'].filter(Boolean).join(' · ');
  if (KLEIDUNG[id]) return '+' + KLEIDUNG[id].waerme + ' °C beim Tragen';
  if (HACKE[id] || AXT[id]) return (HACKE[id] ? 'Graben' : 'Fällen') + ' · Stufe ' + (HACKE[id] || AXT[id]) + ' · automatisch verwendet';
  const rezepte = new Set();
  for (const r of Object.values(REZEPTE)) if (r.zutaten[id])
    rezepte.add(gegenstandName(typeof r.ergebnis === 'string' ? r.ergebnis : r.ergebnis.id));
  return rezepte.size ? 'Für ' + [...rezepte].slice(0,3).join(', ') + (rezepte.size > 3 ? ' …' : '') : gruppe(id);
}

export function createRucksack(welt) {
  const inv = welt.inventar;
  const panel = document.createElement('dialog');
  panel.id = 'rucksack';
  panel.setAttribute('aria-labelledby', 'taschenTitel');
  panel.innerHTML = `<header><h2 id="taschenTitel">Rucksack</h2><span class="belegt"></span><button aria-label="Schließen" autofocus>✕</button></header>
    <aside><b></b><span></span></aside>
    <button class="reise"></button><nav aria-label="Bestände"></nav><div class="inhalt"></div>
    <footer><strong></strong><p></p><div class="taten">
    <button class="merken"></button><button class="essen">Essen</button><button class="machen">Herstellen</button></div>
    <small role="status"></small></footer>`;
  document.body.appendChild(panel);
  const el = s => panel.querySelector(s);
  const liste = el('.inhalt'), essen = el('.essen'), merken = el('.merken'), meldung = el('small');
  let filter = 'Alle', wahl = null, pin = null, schmutzig = true, region = null;
  let atlas = false;
  const reise = el('.reise');
  reise.onclick = () => { atlas = !atlas; liste.scrollTop = 0; zeichne(); };
  const taste = welt.knopf('aRucksack', '🎒 Rucksack', umschalten);
  document.getElementById('aBauen')?.after(taste);
  taste.setAttribute('aria-haspopup','dialog');
  taste.setAttribute('aria-controls',panel.id);
  taste.title = 'Rucksack (I)';
  const marke = document.createElement('button');
  marke.id = 'merkBestand'; marke.hidden = true;
  marke.onclick = () => { atlas = false; filter = 'Alle'; wahl = pin; umschalten(); };
  document.getElementById('status')?.appendChild(marke);
  function aktualisieren() {
    schmutzig = true;
    const voll = !inv.frei();
    taste.classList.toggle('voll', voll);
    taste.setAttribute('aria-label', voll ? 'Rucksack voll' : 'Rucksack');
    marke.hidden = !pin;
    marke.textContent = pin ? '◆ ' + gegenstandName(pin) + ' × ' + inv.zaehle(pin) : '';
  }
  for (const g of gruppen) {
    const b = document.createElement('button');
    b.textContent = g;
    b.onclick = () => { filter = g; wahl = null; liste.scrollTop = 0; zeichne(); };
    el('nav').appendChild(b);
  }
  function details(a) {
    const id = a?.id;
    el('strong').textContent = a ? a.name + ' × ' + a.n : '';
    el('p').textContent = a ? verwendung(id) : '';
    essen.hidden = !ESSEN[id] || !welt.dienste.ueberleben;
    merken.hidden = !a && !pin;
    merken.textContent = id && id !== pin ? 'Merken' : 'Lösen';
    el('.machen').textContent = KLEIDUNG[id] ? 'Kleidung' : 'Herstellen';
    for (const b of liste.children) b.setAttribute('aria-pressed',String(b.dataset.id === id));
  }
  function zeichne() {
    schmutzig = false;
    const items = taschenInhalt(inv.plaetze, filter);
    const a = items.find(t => t.id === wahl) ?? items[0];
    wahl = a?.id ?? null;
    const voll = !inv.frei();
    el('.belegt').textContent = (voll ? 'Voll · ' : '') + (inv.plaetze.length-inv.frei()) + '/' + inv.plaetze.length;
    const g = welt.dienste.biomreise?.aktuell;
    region = g?.id;
    el('aside').hidden = !g;
    if (g) {
      el('aside b').textContent = g.name + ' · ' + g.hinweis;
      el('aside span').textContent = welt.dienste.biomreise.tempo > 1 ? 'Wege erschlossen · +15 % Gehtempo' : 'Grabe bei farbigen Adern für +15 % Gehtempo in diesem Gebiet.';
    }
    const dienst = welt.dienste.biomreise;
    reise.textContent = atlas ? '‹ Zurück zum Rucksack' : 'Gebiete · ' + (dienst?.erschlossen || 0) + '/' + GEBIETE.length + ' erschlossen  ›';
    el('nav').hidden = atlas;
    el('footer').hidden = atlas;
    el('h2').textContent = atlas ? 'Gebiete' : 'Rucksack';
    liste.classList.toggle('atlas', atlas);
    if (atlas) {
      liste.replaceChildren();
      for (const ort of GEBIETE) {
        const zeile = document.createElement('section');
        zeile.style.borderLeftColor = '#' + ort.farbe.toString(16).padStart(6,'0');
        const b = document.createElement('b');
        b.textContent = ort.name + (ort.id === region ? ' · Hier' : '');
        const stand = document.createElement('span');
        stand.textContent = dienst?.status(ort.id) ?? 'Unbekannt';
        const info = document.createElement('div');
        info.textContent = ort.hinweis + ' → ' + gegenstandName(ort.ertrag);
        zeile.append(b,stand,info); liste.appendChild(zeile);
      }
      return;
    }
    for (const b of el('nav').children) b.setAttribute('aria-pressed',String(b.textContent === filter));
    const scroll = liste.scrollTop;
    liste.replaceChildren();
    if (!items.length) liste.textContent = inv.frei() === inv.plaetze.length ? 'Noch leer. Sammle Steine und Stöcke mit der Hand.' : 'Hier ist noch nichts.';
    for (const t of items) {
      const b = document.createElement('button');
      b.dataset.id = t.id;
      b.innerHTML = '<i aria-hidden="true"></i><span></span><b></b>';
      b.children[0].textContent = t.bild;
      b.children[0].style.setProperty('--zeichen','var(--wg-'+taschenZeichen(t.bild,t.id)+')');
      b.children[1].textContent = t.name;
      b.children[2].textContent = '× ' + t.n;
      b.onclick = () => { wahl = t.id; meldung.textContent = ''; details(t); };
      liste.appendChild(b);
    }
    liste.scrollTop = scroll;
    details(a);
  }
  merken.onclick = () => {
    pin = pin === wahl ? null : wahl;
    aktualisieren(); welt.speichern?.();
    meldung.textContent = pin ? 'Bestand im HUD sichtbar' : 'Markierung entfernt';
  };
  essen.onclick = () => {
    const s = welt.dienste.ueberleben;
    if (!s || s.tot || !welt.spieler().gehen || !inv.hat(wahl,1)) return;
    const ok = s.iss(wahl);
    meldung.textContent = ok ? gegenstandName(wahl) + ' gegessen' : 'Dir ist übel.';
    welt.speichern?.();
  };
  el('.machen').onclick = () => {
    panel.close();
    if (!document.getElementById('herstellen')?.classList.contains('auf')) document.getElementById('aHerstellen')?.click();
  };
  function umschalten() {
    if (panel.open) return panel.close();
    if (!welt.spieler().gehen) return;
    meldung.textContent = ''; atlas = false;
    zeichne(); panel.showModal();
    liste.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  }
  el('header button').onclick = () => panel.close();
  panel.onclick = e => { if (e.target === panel && !panel.matches(':hover')) panel.close(); };
  function tastatur(e) {
    if (e.code === 'KeyI' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target?.matches?.('input,textarea,[contenteditable=true]')) {
      e.stopPropagation(); e.preventDefault();
      if (!e.repeat) umschalten();
    } else if (panel.open) e.stopPropagation();
  }
  window.addEventListener('keydown',tastatur,true);
  const ab = inv.onAenderung(aktualisieren);
  aktualisieren();
  return {
    name:'rucksack',
    update() {
      if (!panel.open) return;
      if (welt.dienste.ueberleben?.tot || !welt.spieler().gehen) return panel.close();
      if (schmutzig || region !== welt.dienste.biomreise?.aktuell?.id) zeichne();
    },
    zustand: () => ({ pin }),
    lade(z) { pin = typeof z?.pin === 'string' ? z.pin : null; aktualisieren(); },
    dispose() {
      ab(); window.removeEventListener('keydown',tastatur,true);
      panel.remove(); taste.remove(); marke.remove();
    },
  };
}
