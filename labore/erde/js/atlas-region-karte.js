import { clamp, lerp } from '../../../engine/core/math.js';
import { bodenFarbe } from './klima.js';
import { GESTEIN_FARBE } from './geologie.js';

const TIEFLAND = [105, 139, 95], BERG = [222, 210, 169];
const OFFEN = [202, 181, 123], WALD = [26, 91, 63];

/** Zeichnet ein zwischengespeichertes Raster. Ein Ebenenwechsel erzeugt keine neuen Geländeproben. */
export function zeichneRegion(canvas, raster, ebene) {
  const { daten, spalten, zeilen, dx, dz, tief, hoch } = raster;
  canvas.width = spalten;
  canvas.height = zeilen;
  const ctx = canvas.getContext('2d');
  const bild = ctx.createImageData(spalten, zeilen), farbe = [0, 0, 0];
  const stufe = Math.max(5, 5 * Math.ceil((hoch - tief) / 45));
  for (let j = 0; j < zeilen; j++) for (let i = 0; i < spalten; i++) {
    const q = j * spalten + i, p = daten[q];
    const links = daten[i ? q - 1 : q].hoehe, oben = daten[j ? q - spalten : q].hoehe;
    const schatten = clamp(0.98 + (p.hoehe - links) * 0.22 / dx + (p.hoehe - oben) * 0.32 / dz, 0.65, 1.25);
    if (p.wasserTiefe) {
      const tiefe = clamp(p.wasserTiefe / 45, 0, 1);
      farbe[0] = lerp(62, 12, tiefe);
      farbe[1] = lerp(137, 48, tiefe);
      farbe[2] = lerp(176, 77, tiefe);
    } else if (p.lava > 0) {
      farbe[0] = 239; farbe[1] = 106; farbe[2] = 38;
    } else if (ebene === 'Gestein') {
      const g = GESTEIN_FARBE[p.gestein];
      for (let c = 0; c < 3; c++) farbe[c] = g[c] * 285 * schatten;
    } else if (ebene === 'Klima') {
      bodenFarbe(p.temp, p.feuchte, 0.5, farbe);
      for (let c = 0; c < 3; c++) farbe[c] *= 290 * schatten;
    } else if (ebene === 'Waldpotenzial') {
      for (let c = 0; c < 3; c++) farbe[c] = lerp(OFFEN[c], WALD[c], p.wald) * schatten;
    } else {
      const t = (p.hoehe - tief) / Math.max(1, hoch - tief);
      const band = Math.floor(p.hoehe / stufe);
      const kontur = (i && Math.floor(links / stufe) !== band) || (j && Math.floor(oben / stufe) !== band);
      for (let c = 0; c < 3; c++) farbe[c] = lerp(TIEFLAND[c], BERG[c], t) * schatten * (kontur ? 0.81 : 1);
    }
    bild.data[q * 4] = farbe[0];
    bild.data[q * 4 + 1] = farbe[1];
    bild.data[q * 4 + 2] = farbe[2];
    bild.data[q * 4 + 3] = 255;
  }
  ctx.putImageData(bild, 0, 0);
}
