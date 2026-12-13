// Planet-Welt (Erde-Labor): die Dinge, die beim Start einmal aus dem Seed entstehen – Geologie (Platten, Erosion, Flüsse, Seen),
// das Gebirgs-Massiv der Grat-Probe und das Nachspielen des Spielstands ins Gelände-Journal. Reihenfolge wie bisher in planet.js.
import { createPlanetHoehe } from './planet-hoehe.js?v=20261212-funde';
import { berechneGeologie } from './geologie.js';
import { createGeoGitter } from './geo-gitter.js';
import { altesGelaende } from './gelaende-arten.js';
import { createRegionen } from './regionen/regionen.js?v=20261210-regionen4';
import { createPraegung } from './regionen/praegung.js?v=20261210-regionen4';

/** Geologie einmal beim Start, danach Feinheiten je Kachel. Meldet den Fortschritt im Ladetext. */
export async function ladeGeologie({ SEED, R, regionenAn = false }) {
  const ladeText = document.querySelector('#load div');
  ladeText.textContent = 'Kontinente entstehen …';
  await new Promise((r) => setTimeout(r, 30));
  const tGeo = performance.now();
  const GITTER = createGeoGitter(192);
  // Fantasy-Regionen (docs/plaene/FANTASY-REGIONEN.md): prägen die Geologie einmal beim Start; Worker bekommen das fertige Gitter.
  const regionen = regionenAn ? createRegionen({ seed: SEED }) : null;
  const geo = berechneGeologie({ seed: SEED, radius: R, G: GITTER, praegung: regionen ? createPraegung(regionen, { seed: SEED, R }) : null });
  const geoMs = performance.now() - tGeo;
  ladeText.textContent = 'Die Welt entsteht …';
  return { ladeText, GITTER, geo, geoMs, regionen };
}

/** ?ort=gebirgspilot&grat=schulter: Gebirgs-Pilot suchen und den Planeten mit dem Massiv neu bauen. → { planet, gebirgspilot, massiv } */
export async function sucheGratMassiv({ planet, geo, GITTER, SEED, R, eingriffe, feld }) {
  let gebirgspilot = null, massiv = null;
  const { findeGebirgspilot } = await import('./gebirgspilot.js');
  gebirgspilot = findeGebirgspilot({planet, geo, gitter: GITTER});
  if (gebirgspilot) {
    const { beschreibeMassiv } = await import('./gratmassiv.js');
    massiv = beschreibeMassiv(gebirgspilot,R,planet);
    planet = createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, eingriffe, feld, massiv });
  }
  return { planet, gebirgspilot, massiv };
}

/** Spielstand nachspielen: neues Feld `gelaende`; sonst die alten getrennten Felder (ganz alt: Voxel-Gruben → Höhenfeld). */
export function spieleStandNach({ stand, journal, planet, VOXEL_MODUS, R }) {
  if (stand?.gelaende) journal.import(stand.gelaende);
  else if (stand) {
    let fz = stand.feld;
    if (!fz && stand?.voxel?.ops?.length && !VOXEL_MODUS) fz = { ops: stand.voxel.ops.flatMap((o) => {
      const l = Math.hypot(o.x, o.y, o.z), h = l - R, d = [o.x / l, o.y / l, o.z / l];
      if (h < planet.oberflaeche(d[0], d[1], d[2], 1) - 3.5) return [];   // tief im Berg (Tunnel): geht im Höhenfeld nicht
      return [{ typ: o.typ, d, r: o.r * 1.15, ziel: o.typ === 'weg' ? h - o.r * 0.8 : h + o.r * 0.8 }];
    }) };
    journal.import(altesGelaende(stand, fz?.ops));
  }
}
