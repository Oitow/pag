// Planet-Aktionen (Erde-Labor): was zu Fuß im Blick liegt (Natur, Boden, Fundtasche), Nehmen/Graben/Bauen per Knopf und Taste,
// Ziel-Anzeige am Fadenkreuz, Tascheninhalt als Text, Zeitraffer- und Reset-Knopf, regelmäßiges Sichern.
// `h.invText` ist der Tascheninhalt für das HUD; späte Bindungen (erw, clutterTasche, handfeuer) kommen über Getter von `k`.
import * as THREE from 'three';
import { felsText } from './felsprobe.js';
import { gegenstandName } from './aktionen.js?v=bio1';
import { WERKZEUGE } from './herstellen-daten.js';
import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';

/**
 * k: { spieler, cam, blick, loch, natur, stollen, aktionen, inventar, zw, ns, spielstand, melde, speichern, nachtAktualisieren, VOXEL_MODUS, TALDEMO, PILOT,
 *      Getter: erw, clutterTasche, handfeuer; Setter: speicherBereit }
 */
export function createPlanetAktionen(k) {
  const { spieler, cam, blick, loch, natur, stollen, aktionen, inventar, zw, ns, spielstand, melde, speichern, nachtAktualisieren, VOXEL_MODUS, TALDEMO, PILOT } = k;
  const h = { invText: '' };
  function inventarText() {
    const z = new Map();
    for (const p of inventar.plaetze) if (p && !WERKZEUGE.has(p.id)) z.set(p.id, (z.get(p.id) || 0) + p.anzahl);
    return z.size ? [...z].map(([id, n]) => `${gegenstandName(id)} ${n}`).join(' · ') : 'leer (graben, fällen, pflücken …)';
  }
  const zielP = new THREE.Vector3();
  /** Was liegt im Blick (bis 7 m)? → { art: 'natur', o } | { art: 'boden', p } | null */
  function zielSuchen() {
    const treffer = loch.strahl(zielO, zielD, 7);   // Stollenwände/Voxel an Grabstellen, sonst Höhenfeld
    const bis = treffer ? treffer.p.distanceTo(zielO) : 7;
    for (let t = 0.4; t <= bis; t += 0.15) {
      zielP.copy(zielO).addScaledVector(zielD, t);
      if (t <= 4.5 && k.clutterTasche?.finde(zielP)) return { art: 'fundtasche' };
      const o = natur.finde(zielP, 0.05);
      if (o) return { art: 'natur', o, p: zielP.clone() };
    }
    return treffer ? { art: 'boden', p: treffer.p, richtung: zielD.clone() } : null;
  }
  const zielEl = document.getElementById('ziel');
  function handle(was) {
    if (!spieler.gehen) { melde('Erst „Gehen“ – dann graben, fällen, bauen', false); return; }
    const z = zielSuchen();
    if (z?.art === 'fundtasche') {
      if (was !== 'nehmen') { melde('Fundtasche: mit „Nehmen“ aufnehmen.',false); return; }
      const ok=k.clutterTasche.nehmen();
      melde(ok ? k.clutterTasche.info.meldung : 'Kein Platz in der Tasche.',ok);
      h.invText=inventarText();
      return;
    }
    const re = k.erw.aktion(was, z);
    if (re) { melde(re.text, re.ok); h.invText = inventarText(); speichern(); return; }
    // Fundtaschen, Gegenstände und Modulaktionen behalten Vorrang.
    if (was === 'nehmen' && z?.art !== 'natur' && !VOXEL_MODUS && stollen.innen()) {
      const bericht = felsText(k.erwWelt);
      if (bericht) { melde(bericht, !bericht.startsWith('Dünne')); return; }
    }
    if (!z) { melde('Nichts in Reichweite', false); return; }
    let r;
    if (was === 'nehmen') r = z.art === 'natur' ? aktionen.nehmen(z.o) : { ok: false, text: 'Hier ist nichts zum Nehmen – graben?' };
    else if (was === 'graben') r = z.art === 'natur' ? aktionen.nehmen(z.o) : aktionen.graben(z.p, z.richtung);
    else if (kammerAktiv()) r = z.art === 'boden' ? aktionen.graben(z.p, z.richtung, true) : { ok: false, text: 'Auf die Felswand zielen' };
    else r = aktionen.bauen(z.p, z.richtung ?? blick.clone());
    if (was === 'bauen' && r.ok && kammerAktiv() && !r.regional) {
      const bericht = felsText(k.erwWelt);
      if (bericht) r.text += ' · ' + bericht;
    }
    melde(r.text, r.ok && !r.text.includes('Dünne Decke!'));
    h.invText = inventarText();
  }
  const nehmenEl = document.getElementById('aNehmen');
  const zweit = document.getElementById('aBauen');
  const kammerAktiv = () => !VOXEL_MODUS && stollen.innen() && !document.getElementById('kBauen')?.classList.contains('on');
  let zielT = 0, taste = 'Schütten';
  function zielAnzeigen() {
    zielEl.style.display = spieler.gehen ? 'block' : 'none';
    if (!spieler.gehen || (zielT += 1) % 6) return; // nicht jedes Bild
    const z = zielSuchen();
    const neu = document.getElementById('kBauen')?.classList.contains('on') ? 'Setzen' : kammerAktiv() ? 'Kammer' : 'Schütten';
    if (taste !== neu) {
      taste = neu;
      zweit.querySelector('.l').textContent = taste;
      zweit.querySelector('.s').textContent = taste === 'Kammer' ? '⚒' : taste === 'Setzen' ? '✔' : '⛰';
      zweit.setAttribute('aria-label', taste === 'Kammer' ? 'Kammer aushöhlen' : taste === 'Setzen' ? 'Bauteil setzen' : 'Aufschütten');
    }
    nehmenEl.classList.toggle('zielbar', z?.art === 'natur' || z?.art === 'fundtasche' || spieler.schwimmt);
    zielEl.classList.toggle('treffer', !!z);
    // Ziel-Text: zeigt vorab, ob ⛏ hier einen Stollen gräbt (waagerecht auf eine Wand mit Fels darüber) oder eine Grube
    let bodenText = 'Boden';
    if (z?.art === 'boden' && !VOXEL_MODUS) { const plan = stollen.plane(z.p, blick); if (plan) bodenText = plan.zuWeit ? 'Stollen – näher ran' : 'Stollen'; }
    zielEl.dataset.text = k.handfeuer?.zielt() ? 'Feuerstelle' : z ? (z.art === 'natur' ? z.o.art : z.art === 'fundtasche' ? 'Fundtasche' : bodenText) : '';
  }
  document.getElementById('aNehmen').onclick = () => handle('nehmen');
  document.getElementById('aGraben').onclick = () => handle('graben');
  document.getElementById('aBauen').onclick = () => handle('bauen');
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'KeyF') handle('nehmen');
    if (e.code === 'KeyG') handle('graben');
    if (e.code === 'KeyB') handle('bauen');
  });
  const ZEITRAFFER = [1, 20, 200];
  document.getElementById('bZeit').onclick = (e) => {
    if (ns.nachtProbe?.wartet) { ns.nachtProbe.stop(); nachtAktualisieren(); }
    zw.tempo = ZEITRAFFER[(ZEITRAFFER.indexOf(zw.tempo) + 1) % ZEITRAFFER.length];
    e.currentTarget.textContent = `⏩ Zeit ${zw.tempo}×`;
  };
  document.getElementById('bReset').onclick = () => {
    if (TALDEMO || PILOT) { location.reload(); return; }
    if (!confirm('Gegrabenes, Gefälltes und Tasche zurücksetzen?')) return;
    spielstand.loesche();
    k.speicherBereit = false;   // beim Neuladen (pagehide) nicht wieder sichern
    location.reload();
  };
  setInterval(speichern, 15000); // Uhr/Wetter ab und zu sichern
  return { h, inventarText, zielAnzeigen, handle };
}
