/**
 * @modul    runen-fortschritt
 * @zweck    Runenbaum mit Wahl: Start = Bolzen + ein Element; jede Stufe bietet 3 Runen (Form, Element, Verstärker oder Meister-Rune), genau eine wird genommen, die anderen beiden sind für diese Stufe verworfen; Freischalten kostet Runensplitter; Angebot je Stufe per Seed deterministisch
 * @api      createRunenFortschritt({ seed, startElement, alles, stufen }) -> { angebot() -> { stufe, titel, art, optionen, kosten, leistbar }|null, waehle(id) -> { ok, grund }, gibSplitter(n), splitter, stufe, hat(id), formen, elemente, verstaerker, meister, maxVerstaerker, mods, darf(rezept) -> { ok, grund }, verlauf, zustand(), lade(z), dispose() } ; RUNEN_STUFEN ; MEISTER
 * @beispiel
 *   import { createRunenFortschritt } from '../../engine/gameplay/runen-fortschritt.js';
 *   const fs = createRunenFortschritt({ seed: 7, startElement: 'feuer' });
 *   fs.gibSplitter(3);
 *   const a = fs.angebot();            // { stufe:1, titel:'Zweite Form', optionen:['welle','strahl','kugel'], kosten:2, leistbar:true }
 *   fs.waehle('welle');                // strahl und kugel sind jetzt verworfen
 *   fs.darf({ form:'welle', element:'feuer', verstaerker:[] }).ok;   // true
 * @tags     zauber, magie, rune, fortschritt, skilltree, wahl, freischalten, splitter, balancing, speichern
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Stufe = { titel, art: 'form'|'element'|'verstaerker'|'meister', pool (Kandidaten; schon Genommenes fällt raus), kosten (Splitter) }.
 * Angebot = 3 zufällige (Seed + Stufe) aus dem Pool. Meister-Runen: doppelrune (2 Verstärker je Zauber), resonanz (Reaktionen ×1.25),
 * sparsam (Kosten ×0.8). Ohne Verstärker-Rune: 0 Verstärker-Plätze, mit einer: 1, mit Doppelrune: 2.
 */
import { rng, hashSeed, shuffle } from '../core/rng.js';
import { RUNEN_FORMEN, RUNEN_ELEMENTE, RUNEN_VERSTAERKER, pruefe } from './runen-zauber.js';

export const RUNEN_STUFEN = Object.freeze([
  { titel: 'Zweite Form', art: 'form', pool: ['welle', 'strahl', 'kugel'], kosten: 2 },
  { titel: 'Zweites Element', art: 'element', pool: ['feuer', 'wasser', 'erde', 'luft', 'frost'], kosten: 3 },
  { titel: 'Erster Verstärker', art: 'verstaerker', pool: ['groesse', 'mehrfach', 'verzoegerung', 'rueckprall'], kosten: 4 },
  { titel: 'Große Form', art: 'form', pool: ['wand', 'aura', 'welle', 'strahl', 'kugel'], kosten: 5 },
  { titel: 'Drittes Element', art: 'element', pool: ['feuer', 'wasser', 'erde', 'luft', 'frost'], kosten: 6 },
  { titel: 'Zweiter Verstärker', art: 'verstaerker', pool: Object.keys(RUNEN_VERSTAERKER), kosten: 8 },
  { titel: 'Meister-Rune', art: 'meister', pool: ['doppelrune', 'resonanz', 'sparsam'], kosten: 10 },
]);

export const MEISTER = Object.freeze({
  doppelrune: { name: 'Doppelrune', text: 'Zwei Verstärker je Zauber.' },
  resonanz: { name: 'Resonanz', text: 'Element-Reaktionen 25 % stärker.' },
  sparsam: { name: 'Sparsamkeit', text: 'Alle Zauber kosten 20 % weniger.' },
});

const ART_VON = (id) => (RUNEN_FORMEN[id] ? 'form' : RUNEN_ELEMENTE[id] ? 'element' : RUNEN_VERSTAERKER[id] ? 'verstaerker' : MEISTER[id] ? 'meister' : null);

export function createRunenFortschritt({ seed = 1, startElement = 'feuer', alles = false, stufen = RUNEN_STUFEN } = {}) {
  if (!RUNEN_ELEMENTE[startElement]) throw new Error('Unbekanntes Start-Element: ' + startElement);
  let s;   // Zustand: { seed, start, splitter, stufe, genommen: [id], verlauf: [{ stufe, gewaehlt, verworfen }] }
  const neu = () => ({ seed, start: startElement, splitter: 0, stufe: 0, genommen: ['bolzen', startElement], verlauf: [] });
  s = neu();
  if (alles) s.genommen = [...Object.keys(RUNEN_FORMEN), ...Object.keys(RUNEN_ELEMENTE), ...Object.keys(RUNEN_VERSTAERKER), 'doppelrune'];

  const hat = (id) => s.genommen.includes(id);
  const liste = (art) => s.genommen.filter((id) => ART_VON(id) === art);

  function angebot() {
    if (alles) return null;
    const st = stufen[s.stufe];
    if (!st) return null;
    const kandidaten = st.pool.filter((id) => !hat(id));
    const optionen = shuffle(rng(hashSeed('runen', s.seed, s.stufe)), [...kandidaten]).slice(0, 3);
    return { stufe: s.stufe + 1, titel: st.titel, art: st.art, optionen, kosten: st.kosten, leistbar: s.splitter >= st.kosten };
  }

  function waehle(id) {
    const a = angebot();
    if (!a) return { ok: false, grund: 'Runenbaum vollständig' };
    if (!a.optionen.includes(id)) return { ok: false, grund: 'Nicht im Angebot dieser Stufe' };
    if (!a.leistbar) return { ok: false, grund: `Zu wenig Splitter (${s.splitter}/${a.kosten})` };
    s.splitter -= a.kosten;
    s.genommen.push(id);
    s.verlauf.push({ stufe: a.stufe, gewaehlt: id, verworfen: a.optionen.filter((o) => o !== id) });
    s.stufe++;
    return { ok: true, grund: '' };
  }

  const maxVerstaerker = () => Math.min(liste('verstaerker').length, hat('doppelrune') ? 2 : 1);

  function darf(r) {
    const p = pruefe(r);
    if (!p.ok) return p;
    if (!hat(r.form)) return { ok: false, grund: `Form ${RUNEN_FORMEN[r.form].name} noch nicht frei` };
    if (!hat(r.element)) return { ok: false, grund: `Element ${RUNEN_ELEMENTE[r.element].name} noch nicht frei` };
    const v = r.verstaerker || [];
    for (const n of v) if (!hat(n)) return { ok: false, grund: `Verstärker ${RUNEN_VERSTAERKER[n].name} noch nicht frei` };
    if (v.length > maxVerstaerker()) return { ok: false, grund: `Nur ${maxVerstaerker()} Verstärker-Platz` };
    return { ok: true, grund: '' };
  }

  return {
    angebot, waehle, hat, darf,
    gibSplitter(n = 1) { s.splitter += Math.max(0, n | 0); return s.splitter; },
    get splitter() { return s.splitter; },
    get stufe() { return s.stufe; },
    get formen() { return liste('form'); },
    get elemente() { return liste('element'); },
    get verstaerker() { return liste('verstaerker'); },
    get meister() { return liste('meister'); },
    get maxVerstaerker() { return maxVerstaerker(); },
    get mods() { return { kosten: hat('sparsam') ? 0.8 : 1, reaktion: hat('resonanz') ? 1.25 : 1 }; },
    get verlauf() { return s.verlauf; },
    zustand: () => JSON.parse(JSON.stringify(s)),
    lade(z) {
      if (!z || !Array.isArray(z.genommen)) return false;
      s = { ...neu(), ...JSON.parse(JSON.stringify(z)) };
      return true;
    },
    dispose() {},
  };
}
