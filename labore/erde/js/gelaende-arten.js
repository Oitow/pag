// Wildgrund: das Gelände-Journal (engine/world/gelaende-journal.js) über den bestehenden Speichern der Erde.
// eingriffe (grobe Mulden + entfernte Natur), feld (feines Höhenfeld, Graben/Aufschütten), stollen (Kapseln, später angemeldet).
// Jeder Eingriff – Schaufel, Startlager, Taldemo, Erweiterung – läuft über setze/entferne dieser Objekte und landet so
// im Journal (Reihenfolge, ein Ereignis, ein Spielstand-Feld `gelaende`). Die Speicher selbst bleiben die Wahrheit für
// Höhe, Kacheln und Worker (eingriffe.zustand()/feld.zustand() wie bisher).
// Plan: docs/plaene/FUNDAMENT.md F2.
import { createGelaendeJournal } from '../../../engine/world/gelaende-journal.js';

const r9 = (v) => +v.toFixed(9);   // Richtung: 1e-9 · 100 km = 0,1 mm
const rund = (v, n) => +v.toFixed(n);

// Gepackte Formen = die alten Spielstand-Formen (eingriffe.e, stollen.k) → alte Stände lassen sich 1:1 übernehmen
const MULDE = {
  packe: (e) => [...e.d, e.r, e.dh],
  entpacke: ([a, b, c, r, dh]) => ({ d: [a, b, c], r, dh }),
};
const FELD = {
  packe: (o) => [o.typ, ...o.d, o.r, o.ziel],
  entpacke: ([typ, a, b, c, r, ziel]) => ({ typ, d: [a, b, c], r, ziel }),
};
export const STOLLEN = {
  packe: (k) => [...k.a, ...k.b, k.r],
  entpacke: (q) => ({ a: q.slice(0, 3), b: q.slice(3, 6), r: q[6] }),
};

/**
 * Journal anlegen und eingriffe.setze/entferne + feld.setze darauf umleiten (an Ort und Stelle, damit alle Nutzer mitschreiben).
 * → journal (createGelaendeJournal). Laden: journal.import(stand.gelaende ?? altesGelaende(stand, feldOps)).
 */
export function verbindeGelaende({ eingriffe, feld, jetzt } = {}) {
  const roh = { mulde: eingriffe.setze, weg: eingriffe.entferne, feld: feld.setze };
  const journal = createGelaendeJournal({
    jetzt,
    arten: {
      mulde: { ...MULDE, anwenden: (e) => roh.mulde(e.d, e.r, e.dh) },
      feld: { ...FELD, anwenden: (o) => roh.feld(o) },
      weg: { anwenden: (id) => roh.weg(id) },   // entfernte Natur ("kachelKey#index"), gespeichert als Text
    },
  });
  // Werte vor dem Anwenden runden: live und nach dem Neuladen genau gleich, Spielstand klein
  eingriffe.setze = (d, r, dh) => journal.setze('mulde', { d: d.map(r9), r: rund(r, 2), dh: rund(dh, 3) }).ergebnis;
  feld.setze = (o) => journal.setze('feld', { typ: o.typ, d: o.d.map(r9), r: rund(o.r, 3), ziel: rund(o.ziel ?? 0, 3) }).ergebnis;
  eingriffe.entferne = (id) => {
    const i = id.lastIndexOf('#');
    if (!eingriffe.istWeg(id.slice(0, i), +id.slice(i + 1))) journal.setze('weg', id);
  };
  return journal;
}

/** Stollen als Art anmelden (sobald stollen.js steht): wartende Stollen aus dem Spielstand werden nachgeholt. */
export function verbindeStollen(journal, stollen) {
  const roh = stollen.eingriff;
  journal.registriere('stollen', { ...STOLLEN, anwenden: (p) => roh(p) });
  stollen.eingriff = (p) => journal.setze('stollen', { a: p.a.map((v) => rund(v, 2)), b: p.b.map((v) => rund(v, 2)), r: rund(p.r, 2) }).ergebnis;
}

/** Alter Spielstand (eingriffe/feld/stollen getrennt) → Journal-Form. feldOps: feld-Ops (auch aus alten Voxel-Gruben übersetzt). */
export function altesGelaende(stand, feldOps = stand?.feld?.ops) {
  const ops = [];
  for (const a of stand?.eingriffe?.e ?? []) ops.push(['mulde', a]);
  for (const o of feldOps ?? []) ops.push(['feld', FELD.packe({ ...o, ziel: o.ziel ?? 0 })]);
  for (const id of stand?.eingriffe?.weg ?? []) ops.push(['weg', id]);
  for (const q of stand?.stollen?.k ?? []) ops.push(['stollen', q]);
  return { v: 1, ops };
}
