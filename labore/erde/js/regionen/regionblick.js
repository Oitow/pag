// Sprungziel für Fantasy-Regionen (?regionen=1&region=<typ>): sucht in der fertigen Geologie einen Aussichtspunkt mit freiem
// Blick auf das Besondere einer Region (höchster Gipfel, Weltbaum, Regionsmitte) – zum Testen am Handy und für Bildschirmfotos.
// Reine Logik ohne THREE. Ergebnis: Standort/Ziel als Einheitsrichtungen + vorgeschlagene Schwebehöhe.
import { REGION_TYPEN } from './regionen.js';
import { kraterVon } from './praegung.js';

const ANSICHT = {   // abstand (m) zum Ziel, ueber (m über Boden), zielHoch (Blick auf Ziel + so viel m)
  riesenberge: { abstand: 16000, ueber: 120, zielHoch: 0 },
  weltbaum: { abstand: 9000, ueber: 120, zielHoch: 900 },
  kraterland: { abstand: 9000, ueber: 1400, zielHoch: -200 },   // abstand wird auf den Kraterrand gesetzt; hoch genug, dass Ring + Boden zu sehen sind
  schwebeland: { abstand: 3000, ueber: 150, zielHoch: 250 },
  wasserwelt: { abstand: 6000, ueber: 2200, zielHoch: -1200 },   // schräg von oben: viele Inseln im Blick
  urwald: { abstand: 3000, ueber: 40, zielHoch: 0 },
  gewoehnlich: { abstand: 3000, ueber: 0, zielHoch: 0 },
};

/** → { stand: [x,y,z], ziel: [x,y,z], standH, zielH, ueber, zielHoch, typ, id } oder null (Typ gibt es nicht). */
export function findeRegionBlick({ regionen, geo, gitter, typ, R = 100_000 }) {
  if (!regionen || !REGION_TYPEN.includes(typ)) return null;
  const { n, dir } = gitter, H = geo.hoehe, F = geo.spiegel;
  const zellen = regionen.zellen.filter((z) => z.typ === typ);
  if (!zellen.length) return null;
  const lebend = regionen.weltbaeume.find((b) => b.lebt);
  const aus = { id: 0, typ: '', w: new Float32Array(REGION_TYPEN.length), kern: 1 };
  // je Region der Typ-Zelle: Landanteil und höchster Punkt (nur Zellen, die zur Region gehören)
  const info = new Map(zellen.map((z) => [z.id, { land: 0, alle: 0, top: -1 }]));
  for (let c = 0; c < n; c++) {
    const i = info.get(regionen.am(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2], aus).id);
    if (!i) continue;
    i.alle++; if (H[c] > 0) i.land++;
    if (i.top < 0 || H[c] > H[i.top]) i.top = c;
  }
  let wahl = zellen[0], best = -1;
  for (const z of zellen) {
    const i = info.get(z.id), wert = typ === 'weltbaum' ? (lebend?.id === z.id ? 2 : 0) : typ === 'riesenberge' ? H[i.top] / 1e4 : i.land / (i.alle || 1);
    if (wert > best) { best = wert; wahl = z; }
  }
  const zi = info.get(wahl.id);
  let kraterRand = 0;
  let ziel = typ === 'riesenberge' && zi.top >= 0 ? [dir[zi.top * 3], dir[zi.top * 3 + 1], dir[zi.top * 3 + 2]] : wahl.mitte.slice();
  if (typ === 'kraterland') {                       // größter Krater an Land, Kraterseen zuerst (lesen sich am klarsten)
    let bestK = null, bw = -1;
    for (const k of kraterVon(regionen, geo.seed, R)) {
      if (!(H[gitter.zelleVon(k.d[0], k.d[1], k.d[2])] > 250)) continue;   // nicht an der Küste
      const w = k.rad * (k.boden < 1 ? 1 : 2) * (k.peak ? 1.2 : 1) / (1 + Math.max(0, H[gitter.zelleVon(k.d[0], k.d[1], k.d[2])] - 1000) / 500);   // tiefe Lage: nicht im Hochgebirge/Schnee
      if (w > bw) { bw = w; bestK = k; }
    }
    if (bestK) { ziel = bestK.d.slice(); kraterRand = bestK.rad * R * 1.05; }
  }
  const hAn = (d) => Math.max(0, H[gitter.zelleVon(d[0], d[1], d[2])]);
  const zielH = hAn(ziel), A = { ...ANSICHT[typ] };
  if (kraterRand) A.abstand = kraterRand;   // auf dem Ringwall stehen, Blick über den Kraterboden
  // Tangentenbasis am Ziel
  const a = Math.abs(ziel[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let ux = a[1] * ziel[2] - a[2] * ziel[1], uy = a[2] * ziel[0] - a[0] * ziel[2], uz = a[0] * ziel[1] - a[1] * ziel[0];
  const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
  const vx = ziel[1] * uz - ziel[2] * uy, vy = ziel[2] * ux - ziel[0] * uz, vz = ziel[0] * uy - ziel[1] * ux;
  const punkt = (w, m) => { const s = m / R, p = [ziel[0] + (Math.cos(w) * ux + Math.sin(w) * vx) * s, ziel[1] + (Math.cos(w) * uy + Math.sin(w) * vy) * s, ziel[2] + (Math.cos(w) * uz + Math.sin(w) * vz) * s]; const l = Math.hypot(...p); return p.map((v) => v / l); };
  // 24 Richtungen: Standort auf trockenem Land, Sichtlinie zum Ziel möglichst frei
  let stand = null, standH = 0, bestFrei = -Infinity;
  for (let k = 0; k < 24; k++) {
    const w = (k / 24) * Math.PI * 2;
    for (const f of [1, 0.75, 1.3]) {
      const p = punkt(w, A.abstand * f), c = gitter.zelleVon(p[0], p[1], p[2]);
      if (!(H[c] > 2) || F[c] > H[c] + 1) continue;
      const h0 = H[c] + A.ueber + 2, h1 = zielH + Math.max(0, A.zielHoch);
      let frei = Infinity;
      for (let t = 1; t < 12; t++) { const q = punkt(w, A.abstand * f * (1 - t / 12)); frei = Math.min(frei, h0 + (h1 - h0) * (t / 12) - hAn(q)); }
      if (frei > bestFrei) { bestFrei = frei; stand = p; standH = H[c]; }
      break;
    }
  }
  if (!stand) return null;
  return { stand, ziel, standH, zielH, ueber: A.ueber, zielHoch: A.zielHoch, typ, id: wahl.id };
}
