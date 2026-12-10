// Fantasy-Regionen: der Planet ist in große, sechseckartige Zellen (~40 km) geteilt; jede Zelle hat eine Prägung (Typ).
// PLATZHALTER (10.12.): Schnittstelle steht (docs/plaene/FANTASY-REGIONEN.md), echte Zellen/Übergänge folgen.
// Reine Logik, ohne THREE, deterministisch je Seed.
import { rng as erzeugeRng } from '../../../../engine/core/rng.js';

export const REGION_TYPEN = ['gewoehnlich', 'riesenberge', 'kraterland', 'urwald', 'wasserwelt', 'schwebeland', 'weltbaum'];

/** → { anzahl, zellen[{ id, mitte, typ, nachbarn }], am(x, y, z, aus?) → { id, typ, w, kern }, weltbaeume[{ id, mitte, lebt }], dispose } */
export function createRegionen({ seed = 1, anzahl = 72 } = {}) {
  const z = erzeugeRng(seed * 31 + 7);
  const zellen = [];
  const gold = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < anzahl; i++) {                                  // Fibonacci-Kugel: gleichmäßig verteilte Zellmitten
    const yy = 1 - (2 * (i + 0.5)) / anzahl, r = Math.sqrt(1 - yy * yy), t = gold * i;
    zellen.push({ id: i, mitte: [r * Math.cos(t), yy, r * Math.sin(t)], typ: 'gewoehnlich', nachbarn: [] });
  }
  for (const c of zellen) c.typ = REGION_TYPEN[1 + Math.floor(z() * 5)];   // Platzhalter: zufällig, ohne Regeln
  const wb = [0, Math.floor(anzahl / 3), Math.floor((2 * anzahl) / 3)];
  for (const i of wb) zellen[i].typ = 'weltbaum';
  const weltbaeume = wb.map((i, k) => ({ id: i, mitte: zellen[i].mitte.slice(), lebt: k === 0 }));
  const w = new Float32Array(REGION_TYPEN.length);
  function am(x, y, z2, aus = { id: 0, typ: 'gewoehnlich', w, kern: 1 }) {
    let best = -2, id = 0;
    for (const c of zellen) { const d = c.mitte[0] * x + c.mitte[1] * y + c.mitte[2] * z2; if (d > best) { best = d; id = c.id; } }
    aus.w.fill(0); aus.id = id; aus.typ = zellen[id].typ; aus.w[REGION_TYPEN.indexOf(aus.typ)] = 1; aus.kern = 1;   // Platzhalter: harte Grenzen
    return aus;
  }
  return { anzahl, zellen, am, weltbaeume, dispose() {} };
}
