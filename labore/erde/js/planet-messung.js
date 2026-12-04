// Bildzeiten für eine Messfahrt. Feste Speichergröße über die gesamte Sitzung.
const STUFEN_PRO_MS = 10;
const MAX_MS = 2000;

export function createPlanetMessung() {
  const dauer = new Uint32Array(MAX_MS * STUFEN_PRO_MS + 1);
  let startMs = null, vorher = null, bilder = 0, spitzen = 0;

  function bereit(zeit) {
    startMs = zeit;
  }

  function bild(zeit) {
    if (vorher !== null) {
      const ms = zeit - vorher;
      dauer[Math.min(dauer.length - 1, Math.ceil(ms * STUFEN_PRO_MS))]++;
      bilder++;
      if (ms > 50) spitzen++;
    }
    vorher = zeit;
  }

  function pausieren() {
    vorher = null;
  }

  function bericht() {
    let medianMs = null, p95Ms = null, summe = 0;
    const mitte = Math.ceil(bilder * 0.5), grenze = Math.ceil(bilder * 0.95);
    for (let i = 0; bilder && i < dauer.length; i++) {
      summe += dauer[i];
      if (medianMs === null && summe >= mitte) medianMs = i / STUFEN_PRO_MS;
      if (summe >= grenze) {
        p95Ms = i / STUFEN_PRO_MS;
        break;
      }
    }
    return { startMs, bilder, medianMs, p95Ms, spitzen, messgrenzeMs: MAX_MS };
  }

  return { bereit, bild, pausieren, bericht };
}
