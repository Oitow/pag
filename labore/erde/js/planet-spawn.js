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
