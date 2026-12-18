/**
 * @modul    runen-zauber
 * @zweck    Zauber als Baukasten: Form (Bolzen, Strahl, Welle, Kugel, Wand, Aura) × Element (Feuer, Wasser, Erde, Luft, Frost) × bis zu 2 Verstärker (Größe, Dauer, Mehrfach, Verzögerung, Rückprall, Kanalisieren) → deterministische Werte (Schaden, Fläche, Kosten, Abklingzeit, Wirkung je Material und auf die Welt) und ein erzeugter Name („Frostwelle der Weite“); Synergien aus element-reaktionen
 * @api      berechne(rezept, mods?) -> werte ; pruefe(rezept) -> { ok, grund } ; rezeptId(rezept) -> 'welle:frost:groesse' ; ausId(id) -> rezept ; zauberName(rezept) -> text ; reaktionZwischen(vorher, nachher) -> reaktion|null ; synergien(element) -> [{ name, text, mit, rolle }] ; RUNEN_FORMEN ; RUNEN_ELEMENTE ; RUNEN_VERSTAERKER ; RUNEN_MATERIALIEN
 * @beispiel
 *   import { berechne, synergien } from '../../engine/gameplay/runen-zauber.js';
 *   const w = berechne({ form: 'welle', element: 'frost', verstaerker: ['groesse'] });
 *   w.name;            // 'Frostwelle der Weite'
 *   w.kosten; w.abkling; w.schaden; w.radius; w.material.stroh; w.welt.frieren;
 *   synergien('frost'); // [{ name:'einfrieren', text:'Eingefroren!', mit:'nass', rolle:'loest' }, …]
 * @tags     zauber, magie, rune, baukasten, element, form, verstärker, balancing, material, reaktion
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Rezept = { form, element, verstaerker: [bis zu 2, ohne Doppelte] }. mods = { kosten: Faktor, reaktion: Faktor } (Meister-Runen).
 * werte = { id, name, form, element, verstaerker, art ('geschoss'|'kugel'|'strahl'|'welle'|'wand'|'aura'), farbe,
 *   schaden (je Treffer bzw. je Sekunde bei proSekunde), proSekunde, radius (m), laenge (Wand), reichweite, tempo, dauer (s),
 *   anzahl, spruenge, verzoegerung (s), ladezeit (s), kosten (Mana), abkling (s), stoss (m/s), zustandDauer (Faktor),
 *   reaktionFaktor, material { fleisch, leder, stroh, holz, metall, stein } (Schaden je Material), welt { staerke, … je Element } }
 * Kosten steigen mit jedem Verstärker (alle Kostenfaktoren > 1, dazu +2 je Rune). Werte sind reine Funktion des Rezepts.
 */
import { REAKTIONEN, normElement } from './element-reaktionen.js';

export const RUNEN_MATERIALIEN = Object.freeze(['fleisch', 'leder', 'stroh', 'holz', 'metall', 'stein']);

/** Formen: Grundwerte. weltStaerke skaliert, wie viel Welt ein Zauber bewegt (Liter Wasser/Sand, Brandfläche …). */
export const RUNEN_FORMEN = Object.freeze({
  bolzen: { name: 'Bolzen', zeichen: '➶', art: 'geschoss', schaden: 10, radius: 0.5, reichweite: 30, tempo: 30, kosten: 5, abkling: 0.7, dauer: 0, weltStaerke: 0.35,
    text: 'Schnell, ein Ziel. Der einfache Anfang.' },
  strahl: { name: 'Strahl', zeichen: '═', art: 'strahl', schaden: 14, proSekunde: true, radius: 0.7, reichweite: 16, tempo: 0, kosten: 14, abkling: 1.5, dauer: 1.6, weltStaerke: 0.7,
    text: 'Gehalten: wirkt solange er läuft, folgt dem Finger.' },
  welle: { name: 'Welle', zeichen: '≋', art: 'welle', schaden: 9, radius: 2.4, reichweite: 11, tempo: 11, kosten: 12, abkling: 2.5, dauer: 0, weltStaerke: 1,
    text: 'Breite Front vom Zaubernden weg, trifft alles auf dem Weg.' },
  kugel: { name: 'Kugel', zeichen: '●', art: 'kugel', schaden: 18, radius: 2.4, reichweite: 22, tempo: 15, kosten: 16, abkling: 4, dauer: 0, weltStaerke: 1.2,
    text: 'Fliegt im Bogen und wirkt auf einer Fläche.' },
  wand: { name: 'Wand', zeichen: '▥', art: 'wand', schaden: 5, proSekunde: true, radius: 0.8, laenge: 6, reichweite: 14, tempo: 0, kosten: 18, abkling: 7, dauer: 7, weltStaerke: 1.5,
    text: 'Quer zur Blickrichtung am Zielpunkt. Formt das Gelände.' },
  aura: { name: 'Aura', zeichen: '◎', art: 'aura', schaden: 4, proSekunde: true, radius: 3.2, reichweite: 0, tempo: 0, kosten: 15, abkling: 10, dauer: 8, weltStaerke: 0.5,
    text: 'Um dich herum, wandert mit.' },
});

/** Elemente: Faktoren, Wirkung je Material, Weltwirkung je Stärke 1 (Liter, Meter, Impuls). Name: Vorsilbe + Form. */
export const RUNEN_ELEMENTE = Object.freeze({
  feuer: { name: 'Feuer', vorsilbe: 'Feuer', farbe: 0xff7a2a, schaden: 1.2, kosten: 1, stoss: 0.3, zustand: 'brennend',
    material: { fleisch: 1, leder: 1.2, stroh: 2.5, holz: 1.6, metall: 0.3, stein: 0.1 },
    welt: { entzuenden: 1, verdampfen: 600, tauen: 1 }, text: 'Entzündet Stroh und Holz, verdampft Wasser, taut Eis.' },
  wasser: { name: 'Wasser', vorsilbe: 'Wasser', farbe: 0x4aa8ff, schaden: 0.6, kosten: 0.9, stoss: 1, zustand: 'nass',
    material: { fleisch: 0.8, leder: 0.7, stroh: 0.4, holz: 0.5, metall: 0.4, stein: 0.3 },
    welt: { wasser: 500, loeschen: 1 }, text: 'Füllt Becken, löscht Feuer, macht nass (bereitet Frost vor).' },
  erde: { name: 'Erde', vorsilbe: 'Erd', farbe: 0xb08a5a, schaden: 1, kosten: 1.1, stoss: 1.2, zustand: null,
    material: { fleisch: 1.1, leder: 1, stroh: 0.8, holz: 1.2, metall: 0.7, stein: 0.9 },
    welt: { sand: 3000 }, text: 'Hebt Sand zu Wällen, wirft Brocken, zerschmettert Gefrorenes.' },
  luft: { name: 'Luft', vorsilbe: 'Wind', farbe: 0xd8f0ff, schaden: 0.5, kosten: 0.8, stoss: 2.4, zustand: null,
    material: { fleisch: 0.8, leder: 0.8, stroh: 1.3, holz: 0.6, metall: 0.3, stein: 0.15 },
    welt: { impuls: 9, verwehen: 500 }, text: 'Stößt weg, verweht Sand, facht Feuer zum Sturm an.' },
  frost: { name: 'Frost', vorsilbe: 'Frost', farbe: 0x9adfff, schaden: 0.8, kosten: 1, stoss: 0.3, zustand: 'kalt',
    material: { fleisch: 1.2, leder: 1, stroh: 0.6, holz: 0.7, metall: 1.3, stein: 0.8 },
    welt: { frieren: 1 }, text: 'Friert Wasser zu begehbarem Eis, verlangsamt, Nasses erstarrt.' },
});

/** Verstärker: Faktoren (fehlend = 1). nur = erlaubte Formen (fehlend = alle). */
export const RUNEN_VERSTAERKER = Object.freeze({
  groesse: { name: 'Größe', genitiv: 'der Weite', zeichen: '⬚', radius: 1.6, schaden: 1.1, welt: 1.8, kosten: 1.5, abkling: 1.15,
    text: 'Größere Fläche, mehr Welt bewegt.' },
  dauer: { name: 'Dauer', genitiv: 'der Beständigkeit', zeichen: '⧗', dauer: 2, zustand: 2, welt: 1.3, kosten: 1.35, abkling: 1.2,
    text: 'Hält doppelt so lange, Zustände bleiben länger.' },
  mehrfach: { name: 'Mehrfach', genitiv: 'der Vielen', zeichen: '⁂', anzahl: 3, schaden: 0.55, welt: 0.6, kosten: 1.6, abkling: 1.25,
    nur: ['bolzen', 'strahl', 'welle', 'kugel'], text: 'Drei auf einmal, jeder schwächer.' },
  verzoegerung: { name: 'Verzögerung', genitiv: 'der Geduld', zeichen: '⧖', verzoegerung: 1.5, schaden: 1.35, welt: 1.3, kosten: 1.15,
    nur: ['bolzen', 'welle', 'kugel', 'wand'], text: 'Rune liegt erst still, dann stärker.' },
  rueckprall: { name: 'Rückprall', genitiv: 'des Echos', zeichen: '↯', spruenge: 2, schaden: 0.9, kosten: 1.3,
    nur: ['bolzen', 'kugel'], text: 'Springt zum nächsten Ziel weiter.' },
  kanalisieren: { name: 'Kanalisieren', genitiv: 'der Sammlung', zeichen: '✶', ladezeit: 1.2, schaden: 1.8, radius: 1.25, welt: 1.6, kosten: 1.45, abkling: 1.3,
    nur: ['bolzen', 'welle', 'kugel', 'wand'], text: 'Erst aufladen, dann deutlich stärker.' },
});

const runde = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;
const ZUSTAND_VON = { feuer: 'brennend', wasser: 'nass', frost: 'kalt' };

/** Rezept prüfen → { ok, grund }. */
export function pruefe(r) {
  if (!r || !RUNEN_FORMEN[r.form]) return { ok: false, grund: 'Unbekannte Form' };
  if (!RUNEN_ELEMENTE[r.element]) return { ok: false, grund: 'Unbekanntes Element' };
  const v = r.verstaerker || [];
  if (v.length > 2) return { ok: false, grund: 'Höchstens 2 Verstärker' };
  if (new Set(v).size !== v.length) return { ok: false, grund: 'Verstärker doppelt' };
  for (const n of v) {
    const d = RUNEN_VERSTAERKER[n];
    if (!d) return { ok: false, grund: `Unbekannter Verstärker ${n}` };
    if (d.nur && !d.nur.includes(r.form)) return { ok: false, grund: `${d.name} passt nicht zu ${RUNEN_FORMEN[r.form].name}` };
  }
  return { ok: true, grund: '' };
}

/** Verstärker in fester Reihenfolge (Tabelle) – gleiche Auswahl = gleicher Zauber. */
const sortiert = (v = []) => Object.keys(RUNEN_VERSTAERKER).filter((n) => v.includes(n));
export const rezeptId = (r) => [r.form, r.element, ...sortiert(r.verstaerker)].join(':');
export function ausId(id) { const [form, element, ...verstaerker] = String(id).split(':'); return { form, element, verstaerker }; }

/** „Frostwelle der Weite“, „Feuerbolzen der Vielen und des Echos“. */
export function zauberName(r) {
  const f = RUNEN_FORMEN[r.form], e = RUNEN_ELEMENTE[r.element];
  if (!f || !e) return '?';
  const basis = e.vorsilbe + f.name.toLowerCase();
  const g = sortiert(r.verstaerker).map((n) => RUNEN_VERSTAERKER[n].genitiv);
  return g.length ? `${basis} ${g.join(' und ')}` : basis;
}

/** Element `vorher` hinterlässt seinen Zustand, dann trifft `nachher` → Reaktion aus element-reaktionen (oder null). */
export function reaktionZwischen(vorher, nachher) {
  const z = ZUSTAND_VON[vorher], el = normElement(nachher);
  if (!z || !el) return null;
  return REAKTIONEN.find((r) => r.braucht === z && r.element === el) || null;
}

/** Was ein Element auslöst (rolle 'loest': trifft auf Zustand `mit`) und vorbereitet (rolle 'bereitet': hinterlässt Zustand für Element `mit`). */
export function synergien(element) {
  const el = normElement(element), z = ZUSTAND_VON[element], out = [];
  for (const r of REAKTIONEN) {
    if (r.element === el) out.push({ name: r.name, text: r.text, mit: r.braucht, rolle: 'loest' });
    if (z && r.braucht === z) out.push({ name: r.name, text: r.text, mit: r.element === 'wind' ? 'luft' : r.element, rolle: 'bereitet' });
  }
  return out;
}

/** Werte eines Rezepts (wirft bei ungültigem Rezept). */
export function berechne(rezept, mods = {}) {
  const p = pruefe(rezept);
  if (!p.ok) throw new Error('Rezept ungültig: ' + p.grund);
  const f = RUNEN_FORMEN[rezept.form], e = RUNEN_ELEMENTE[rezept.element];
  const vs = sortiert(rezept.verstaerker).map((n) => RUNEN_VERSTAERKER[n]);
  const prod = (k) => vs.reduce((a, v) => a * (v[k] ?? 1), 1);
  const summe = (k) => vs.reduce((a, v) => a + (v[k] ?? 0), 0);

  const schaden = f.schaden * e.schaden * prod('schaden');
  const staerke = f.weltStaerke * prod('welt');
  const welt = { staerke: runde(staerke, 2) };
  for (const k in e.welt) welt[k] = runde(e.welt[k] * staerke, k === 'entzuenden' || k === 'frieren' || k === 'tauen' || k === 'loeschen' ? 2 : 0);

  const material = {};
  for (const m of RUNEN_MATERIALIEN) material[m] = runde(schaden * e.material[m]);

  return {
    id: rezeptId(rezept), name: zauberName(rezept), form: rezept.form, element: rezept.element, verstaerker: sortiert(rezept.verstaerker),
    art: f.art, farbe: e.farbe, zeichen: f.zeichen,
    schaden: runde(schaden), proSekunde: !!f.proSekunde,
    radius: runde(f.radius * prod('radius'), 2), laenge: f.laenge ? runde(f.laenge * prod('radius'), 2) : 0,
    reichweite: f.reichweite, tempo: f.tempo,
    dauer: runde(f.dauer * prod('dauer'), 2),
    anzahl: Math.max(1, summe('anzahl')), spruenge: summe('spruenge'),
    verzoegerung: summe('verzoegerung'), ladezeit: summe('ladezeit'),
    kosten: Math.round(f.kosten * e.kosten * prod('kosten') * (mods.kosten ?? 1) + 2 * vs.length),
    abkling: runde(f.abkling * prod('abkling')),
    stoss: runde(e.stoss * (1 + 0.5 * (prod('schaden') - 1)) * 4, 1),
    zustandDauer: prod('zustand'), reaktionFaktor: mods.reaktion ?? 1,
    material, welt,
  };
}
