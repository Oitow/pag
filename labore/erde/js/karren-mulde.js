// Kleine Gruben für die Wasserfahrt. Nur bei der Suche und nach Erdarbeiten
// abtasten. Beim Umfüllen genügt die vorberechnete Literkurve.
import { fuelleSenken } from '../../../engine/world/worldgen/worldgen-hydrology.js';
import { markiereRegionen } from '../../../engine/world/worldgen/worldgen-grid.js';

const schritt = 0.25; // Meter, wie das Höhenraster der Nahwelt
const literProMeter = schritt * schritt * 1000;

export function findeMulde(optionen) {
  const { x, z, boden } = optionen ?? {};
  if (!Number.isFinite(x) || !Number.isFinite(z) || typeof boden !== 'function') return null;
  const proben = new Map();

  // Zuerst grob den Tiefpunkt suchen. Das feine Raster liegt dann über der
  // Grube, selbst wenn man auf die Böschung zielt. Gemeinsame Proben behalten.
  function suche(mx, mz, radius, abstand, reichweite) {
    const n = radius * 2 + 1, anzahl = n * n;
    const h = new Float64Array(anzahl), abfluss = new Uint8Array(anzahl);
    const px = i => mx + (i % n - radius) * abstand;
    const pz = i => mz + (Math.floor(i / n) - radius) * abstand;
    for (let i = 0; i < anzahl; i++) {
      const a = px(i), b = pz(i);
      let zeile = proben.get(b);
      if (!zeile) proben.set(b, zeile = new Map());
      if (!zeile.has(a)) zeile.set(a, boden(a, b));
      const y = zeile.get(a);
      if (!Number.isFinite(y)) return null;
      h[i] = y;
      if (i < n || i >= anzahl - n || i % n === 0 || i % n === n - 1) abfluss[i] = 1;
    }

    // Der niedrigste Weg nach draußen bestimmt den Überlauf, auch bei
    // diagonalen Rinnen. Kein künstliches Gefälle auf dem Wasserspiegel.
    const { F } = fuelleSenken(h, n, n, abfluss, 0);
    const nass = new Uint8Array(anzahl), region = new Int32Array(anzahl);
    for (let i = 0; i < anzahl; i++) nass[i] = F[i] > h[i];
    const gebiete = markiereRegionen(nass, n, n, region);
    const minima = new Int32Array(gebiete + 1).fill(-1);
    const dist = i => (px(i) - x) ** 2 + (pz(i) - z) ** 2;
    for (let i = 0; i < anzahl; i++) {
      if (!nass[i]) continue;
      const j = minima[region[i]];
      if (j === -1 || h[i] < h[j] || (h[i] === h[j] && dist(i) < dist(j))) minima[region[i]] = i;
    }
    let tiefpunkt = -1;
    for (const i of minima) {
      // Kleine Wellen im Naturboden sollen keine Grube vortäuschen.
      if (i < 0 || dist(i) > reichweite ** 2 || F[i] - h[i] < 0.03) continue;
      if (tiefpunkt < 0 || dist(i) < dist(tiefpunkt)) tiefpunkt = i;
    }
    if (tiefpunkt < 0) return null;
    const felder = [];
    for (let i = 0; i < anzahl; i++) {
      if (region[i] === region[tiefpunkt]) felder.push({ x: px(i), z: pz(i), y: h[i] });
    }
    return { x: px(tiefpunkt), z: pz(tiefpunkt), tief: h[tiefpunkt], rand: F[tiefpunkt], schritt, felder };
  }

  const grob = suche(Math.round(x / schritt) * schritt, Math.round(z / schritt) * schritt, 4, 0.5, 1.9);
  if (!grob) return null;
  const mulde = suche(grob.x, grob.z, 7, schritt, 1.5);
  if (!mulde) return null;

  // Zwischen je zwei Bodenhöhen bleibt die überflutete Fläche konstant.
  const { rand, tief, felder } = mulde;
  const hoehen = felder.map(f => f.y).sort((a, b) => a - b);
  const literBis = [0];
  hoehen.push(rand);
  for (let i = 1; i < hoehen.length; i++) {
    literBis.push(literBis[i - 1] + (hoehen[i] - hoehen[i - 1]) * i * literProMeter);
  }
  const kapazitaet = literBis.at(-1);
  if (!Number.isFinite(kapazitaet) || kapazitaet < 5) return null;
  function pegel(liter) {
    if (!(liter > 0)) return tief;
    if (liter >= kapazitaet) return rand;
    let a = 0, b = hoehen.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (literBis[m] <= liter) a = m;
      else b = m;
    }
    return hoehen[a] + (liter - literBis[a]) / ((a + 1) * literProMeter);
  }
  return { ...mulde, kapazitaet, pegel };
}
