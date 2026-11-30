import { kugelRichtung as richtungVon } from '../../../engine/world/kugel-region.js';
import { createRegionAbfrage } from './atlas-region.js';

export { richtungVon };
const GRAD = Math.PI / 180;

export function leseLandepunkt(text) {
  const teile = text?.split(',');
  if (teile?.length !== 2 || teile.some(teil => !/^-?\d+(\.\d+)?$/.test(teil))) return null;
  const [breite, laenge] = teile.map(Number);
  if (Math.abs(breite) > 90 || Math.abs(laenge) > 180) return null;
  return { breite: Number(breite.toFixed(5)), laenge: Number(laenge.toFixed(5)) };
}

export function landepunktVon({ x, y, z }) {
  return {
    breite: Math.atan2(y, Math.hypot(x, z)) / GRAD,
    laenge: Math.atan2(z, x) / GRAD,
  };
}

export function kartenPosition({ breite, laenge }) {
  return { x: ((laenge + 360) % 360) / 360, y: 0.5 - breite / 180 };
}

export function punktAufKarte(x, y) {
  const laenge = x * 360;
  return { breite: (0.5 - y) * 180, laenge: laenge > 180 ? laenge - 360 : laenge };
}

export function pruefeLandepunkt(planet, punkt) {
  const region = createRegionAbfrage(planet, punkt);
  const mitte = region.probe(0, 0);
  const daten = { ...mitte, d: region.richtung(0, 0) };
  if (mitte.wasserTiefe) return { ...daten, grund: 'Der Punkt liegt im Wasser.' };
  if (mitte.lava > 0) return { ...daten, grund: 'Der Punkt liegt in der Lava.' };

  // Freiraum um den Spawn: in vier Richtungen jeweils zwei Meter auf der Kugel.
  const neben = {};
  for (const [x, z] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
    region.probe(x, z, 0.5, neben);
    if (Math.abs(neben.hoehe - mitte.hoehe) > 1.25) return { ...daten, grund: 'Der Hang ist zum Landen zu steil.' };
    if (neben.wasserTiefe) return { ...daten, grund: 'Der Punkt liegt zu nah am Wasser.' };
    if (neben.lava > 0) return { ...daten, grund: 'Der Punkt liegt zu nah an der Lava.' };
  }
  return daten;
}
