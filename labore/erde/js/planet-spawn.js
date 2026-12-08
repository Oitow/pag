// Geografische Koordinaten: +X ist 0°, +Z ist 90° Ost, +Y ist Norden.
import { createRegionAbfrage } from './planet-region.js';

const GRAD = Math.PI / 180;
const NEBENPUNKTE = [[-2, 0], [2, 0], [0, -2], [0, 2]];
const SUCHRINGE = [12, 36, 96, 220];

export function leseLandepunkt(text) {
  const teile = text?.split(',');
  if (teile?.length !== 2 || teile.some(teil => !/^-?\d+(\.\d+)?$/.test(teil))) return null;
  const [breite, laenge] = teile.map(Number);
  if (Math.abs(breite) > 90 || Math.abs(laenge) > 180) return null;
  return { breite, laenge };
}

export function landepunktVon({ x, y, z }) {
  return {
    breite: Math.atan2(y, Math.hypot(x, z)) / GRAD,
    laenge: Math.atan2(z, x) / GRAD,
  };
}

const endlich3 = (v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);

/** Standort fürs Speichern: Richtung auf der Kugel (Breite/Länge) + Blickrichtung. Tot oder ungültig → null. */
export function packeStandort(richtung, vorn, tot = false) {
  if (tot || !endlich3(richtung) || !endlich3(vorn)) return null;
  const [x, y, z] = richtung;
  if (Math.hypot(x, y, z) < 1e-9) return null;
  return { ...landepunktVon({ x, y, z }), vorn: vorn.slice() };
}

/** Gespeicherten Standort prüfen: kaputt, im tiefen Wasser (> 1 m) oder in Lava → null, sonst { richtung, vorn, hoehe }. */
export function pruefeStandort(planet, daten) {
  if (!daten || !Number.isFinite(daten.breite) || !Number.isFinite(daten.laenge) || !endlich3(daten.vorn)) return null;
  if (Math.abs(daten.breite) > 90 || Math.abs(daten.laenge) > 180) return null;
  const region = createRegionAbfrage(planet, { breite: daten.breite, laenge: daten.laenge });
  const p = region.probe(0, 0);
  if (!Number.isFinite(p.hoehe) || p.wasserTiefe > 1 || p.lava > 0) return null;
  return { richtung: region.richtung(0, 0), vorn: daten.vorn, hoehe: p.hoehe };
}

function pruefeSpawn(region, x, z) {
  const mitte = region.probe(x, z);
  if (mitte.wasserTiefe || mitte.lava > 0) return null;
  // Eine kleine Fläche um die Figur muss frei von Wasser, Lava und steilen Kanten sein.
  const neben = {};
  for (const [dx, dz] of NEBENPUNKTE) {
    region.probe(x + dx, z + dz, neben);
    if (neben.wasserTiefe || neben.lava > 0 || Math.abs(neben.hoehe - mitte.hoehe) > 1.25) return null;
  }
  return { richtung: region.richtung(x, z), hoehe: mitte.hoehe };
}

export function planetSpawn(planet, punkt) {
  return pruefeSpawn(createRegionAbfrage(planet, punkt), 0, 0);
}

/** Bevorzugt den ersten geeigneten Anker und sucht bei Bedarf auf festen Ringen darum. */
export function findePlanetSpawn(planet, anker) {
  for (const punkt of anker) {
    const region = createRegionAbfrage(planet, punkt);
    const mitte = pruefeSpawn(region, 0, 0);
    if (mitte) return mitte;
    for (const meter of SUCHRINGE) {
      if (meter > planet.radius / 4) break;
      for (let i = 0; i < 8; i++) {
        const winkel = i * Math.PI / 4;
        const spawn = pruefeSpawn(region, meter * Math.cos(winkel), meter * Math.sin(winkel));
        if (spawn) return spawn;
      }
    }
  }
  return null;
}
