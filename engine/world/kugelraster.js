/**
 * @modul    kugelraster
 * @zweck    Gleichmäßiges Zellenraster auf der Kugel (Würfelkugel, gleichwinklig): stabile Zellen-Schlüssel "f,i,j" für Streugut, Kleinzeug, Spielstand – ohne Pole und Nähte (reine Logik)
 * @api      createKugelRaster({radius,zelle}) -> {zellen(d,umkreis)->[{f,i,j,key}],richtung(f,i,j,u?,v?,aus?)->[x,y,z],zelleVon(d)->{f,i,j,key},n}
 * @beispiel
 *   import { createKugelRaster } from '../../engine/world/kugelraster.js';
 *   const raster = createKugelRaster({ radius: 100_000, zelle: 8 });
 *   for (const z of raster.zellen(spielerRichtung, 48)) {
 *     const r = rng(hashSeed(seed, z.key)), d = raster.richtung(z.f, z.i, z.j, r(), r());   // Punkt irgendwo in der Zelle
 *   }
 * @tags     welt, kugel, planet, raster, zellen, streuen, kleinzeug, seed, stabil
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Sechs Würfelseiten (f = 0…5: +x, −x, +y, −y, +z, −z), je n×n Zellen. Gleichwinklige Abbildung (atan) statt gnomonisch:
 * Zellen sind überall etwa gleich groß (Kante ≈ zelle, an den Würfelecken bis ~30 % kleiner). Jede Richtung gehört zu genau einer Zelle.
 */

const VIERTEL = Math.PI / 4;

export function createKugelRaster({ radius = 100_000, zelle = 8 } = {}) {
  const n = Math.max(1, Math.ceil((Math.PI / 2) * radius / zelle));
  const achsen = (f) => { const a = f >> 1; return [a, (a + 1) % 3, (a + 2) % 3, f & 1 ? -1 : 1]; };

  /** Seite + Zelle der Einheitsrichtung d (darf auch unnormiert sein). */
  function zelleVon(d) {
    const ax = Math.abs(d[0]), ay = Math.abs(d[1]), az = Math.abs(d[2]);
    const a = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, f = 2 * a + (d[a] < 0 ? 1 : 0);
    return aufSeite(d, f);
  }
  // Zelle auf Seite f (d muss auf dieser Seite nach vorn zeigen); i/j auf den Rand geklemmt
  function aufSeite(d, f) {
    const [a, b, c, sg] = achsen(f), m = d[a] * sg;
    const U = Math.atan(d[b] / m) / VIERTEL, V = Math.atan(d[c] / m) / VIERTEL;
    const i = Math.min(n - 1, Math.max(0, Math.floor((U + 1) / 2 * n))), j = Math.min(n - 1, Math.max(0, Math.floor((V + 1) / 2 * n)));
    return { f, i, j, key: `${f},${i},${j}` };
  }
  /** Einheitsrichtung an Stelle (u, v) ∈ [0,1)² der Zelle (Mitte: 0,5/0,5). */
  function richtung(f, i, j, u = 0.5, v = 0.5, aus = [0, 0, 0]) {
    const [a, b, c, sg] = achsen(f);
    const s = Math.tan((((i + u) / n) * 2 - 1) * VIERTEL), t = Math.tan((((j + v) / n) * 2 - 1) * VIERTEL), l = Math.hypot(1, s, t);
    aus[a] = sg / l; aus[b] = s / l; aus[c] = t / l;
    return aus;
  }
  /** Alle Zellen, deren Mitte höchstens umkreis (+ eine Zellendiagonale) von d entfernt liegt – über Seitenkanten hinweg. */
  function zellen(d, umkreis) {
    const l = Math.hypot(d[0], d[1], d[2]), e = [d[0] / l, d[1] / l, d[2] / l], aus = [];
    const grenze = Math.cos(Math.min(Math.PI, (umkreis + 1.5 * zelle) / radius)), m = Math.ceil(umkreis / zelle * 1.45) + 1;
    const w = [0, 0, 0];
    for (let f = 0; f < 6; f++) {
      const [a, , , sg] = achsen(f);
      if (e[a] * sg < 0.45) continue;   // diese Seite liegt zu weit weg (Zellen im Umkreis höchstens an der Kante)
      const c = aufSeite(e, f);
      for (let i = Math.max(0, c.i - m); i <= Math.min(n - 1, c.i + m); i++) {
        for (let j = Math.max(0, c.j - m); j <= Math.min(n - 1, c.j + m); j++) {
          richtung(f, i, j, 0.5, 0.5, w);
          if (w[0] * e[0] + w[1] * e[1] + w[2] * e[2] >= grenze) aus.push({ f, i, j, key: `${f},${i},${j}` });
        }
      }
    }
    return aus;
  }
  return { zellen, richtung, zelleVon, n };
}
