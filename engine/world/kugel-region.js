/**
 * @modul    kugel-region
 * @zweck    Verbindet einen Ausschnitt auf der Kugel mit lokalen Metern: x nach Osten, z nach Süden, Entfernung zum Mittelpunkt entlang der Kugel; funktioniert auch an Polen und Längengrenzen.
 * @api      kugelRichtung({breite,laenge},aus?) -> [x,y,z] ; createKugelRegion({radius,breite,laenge}) -> {richtung(x,z,aus?),position(richtung)}
 * @beispiel
 *   import { createKugelRegion } from '../../engine/world/kugel-region.js';
 *   const region = createKugelRegion({ radius: 100_000, breite: 54.8, laenge: 9.4 });
 *   const punkt = region.richtung(120, -40);
 * @tags     planet, welt, regionen, koordinaten, projizierung
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */

const GRAD = Math.PI / 180;

export function kugelRichtung({ breite, laenge }, aus = [0, 0, 0]) {
  const lat = breite * GRAD, lon = laenge * GRAD;
  const cos = Math.cos(lat);
  aus[0] = cos * Math.cos(lon);
  aus[1] = Math.sin(lat);
  aus[2] = cos * Math.sin(lon);
  return aus;
}

export function createKugelRegion({ radius, breite, laenge }) {
  const lat = breite * GRAD, lon = laenge * GRAD;
  const [mx, my, mz] = kugelRichtung({ breite, laenge });
  const ox = -Math.sin(lon), oz = Math.cos(lon);
  const sx = Math.sin(lat) * Math.cos(lon), sy = -Math.cos(lat), sz = Math.sin(lat) * Math.sin(lon);

  /** Lokale Meter → Einheitsrichtung. Für Abstände kleiner als der halbe Kugelumfang. */
  function richtung(x, z, aus = [0, 0, 0]) {
    const abstand = Math.hypot(x, z), winkel = abstand / radius;
    const radial = Math.cos(winkel), quer = abstand ? Math.sin(winkel) / abstand : 0;
    aus[0] = mx * radial + (ox * x + sx * z) * quer;
    aus[1] = my * radial + sy * z * quer;
    aus[2] = mz * radial + (oz * x + sz * z) * quer;
    return aus;
  }

  /** Richtung → lokale Meter. Gegenpol hat keine eindeutige Richtung auf der Karte. */
  function position([dx, dy, dz]) {
    const ost = dx * ox + dz * oz, sued = dx * sx + dy * sy + dz * sz;
    const quer = Math.hypot(ost, sued), radial = dx * mx + dy * my + dz * mz;
    if (quer < 1e-12) return radial > 0 ? { x: 0, z: 0 } : null;
    const skala = radius * Math.atan2(quer, radial) / quer;
    return { x: ost * skala, z: sued * skala };
  }

  return { richtung, position };
}
