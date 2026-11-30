// Sucht aus der vorhandenen Geologie einen Kamerapunkt vor einer Bergküste.
// Die grobe Auswahl läuft auf dem Geologie-Gitter, die Bildkomposition auf der echten Planetenoberfläche.
import { clamp } from '../../../engine/core/math.js';
import { waldDichte } from './klima.js';

const GRAD = Math.PI / 180;
const FELD_ABSTAENDE = [110, 195, 320, 470, 680, 930, 1250, 1690, 2190, 2800, 3540, 4460, 5500, 6800];
const BLICKE = [-14, -7, 0, 7, 14].map(grad => [Math.cos(grad * GRAD), Math.sin(grad * GRAD)]);
const VERSAETZE = [[0, 0], [290, 0], [-290, 0], [135, -380], [135, 380]];
const DREHUNGEN = [-21, 0, 21];

const skalar = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const kreuz = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
function einheit(x, y, z) {
  const laenge = Math.hypot(x, y, z);
  return [x / laenge, y / laenge, z / laenge];
}
function tangente(oben, ziel) {
  const d = skalar(oben, ziel);
  return einheit(ziel[0] - oben[0] * d, ziel[1] - oben[1] * d, ziel[2] - oben[2] * d);
}
function mische(a, b, x, y) {
  return [a[0] * x + b[0] * y, a[1] * x + b[1] * y, a[2] * x + b[2] * y];
}
function gitterRichtung(dir, i) {
  return einheit(dir[i * 3], dir[i * 3 + 1], dir[i * 3 + 2]);
}

function kuestenKandidaten(geo, gitter, radius) {
  const { n, nb, dir, zelleVon } = gitter;
  const H = geo.hoehe;
  const reichweite = geo.zellKante / radius;
  const kandidaten = [];
  for (let i = 0; i < n; i++) {
    if (H[i] > -12 || H[i] < -850) continue;
    let bester = null;
    for (let j = 0; j < 8; j++) {
      const anLand = nb[i * 8 + j];
      if (anLand < 0 || H[anLand] < 14) continue;
      const oben = gitterRichtung(dir, i);
      const vorn = tangente(oben, gitterRichtung(dir, anLand));
      let berg = 0, land = 0;
      for (const abstand of [2, 3.5, 5, 7]) {
        const punkt = mische(oben, vorn, 1, abstand * reichweite);
        const h = H[zelleVon(...punkt)];
        berg = Math.max(berg, h / (1 + abstand * 0.11));
        land += Math.max(0, h);
      }
      if (berg < 85) continue;
      // Bevorzugt Bergketten hinter einer erreichbaren Uferzone.
      const wert = berg + land * 0.12 - Math.max(0, H[anLand] - 200) * 0.6;
      if (!bester || wert > bester.wert) bester = { oben, vorn, wert };
    }
    if (bester) kandidaten.push(bester);
  }
  kandidaten.sort((a, b) => b.wert - a.wert);
  const abstand = Math.cos(2.5 * reichweite);
  const auswahl = [];
  for (const kandidat of kandidaten) {
    if (auswahl.some(a => skalar(a.oben, kandidat.oben) > abstand)) continue;
    auswahl.push(kandidat);
    if (auswahl.length === 24) break;
  }
  return auswahl;
}

function hoehenProfil(planet, oben, blick, hoehe, stufen) {
  let ufer = Infinity, wald = 0;
  let nah = 0, mittel = 0, fern = 0, berghoehe = 0;
  for (const { meter, cos, sin } of stufen) {
    const p = planet.probe(...mische(oben, blick, cos, sin), 12);
    if (p.h < Math.max(1, p.wasser)) continue;
    if (ufer === Infinity) {
      ufer = meter;
      wald = waldDichte(p.temp, p.feuchte);
    }
    // Winkel über der Tangente am Kamerastandort, mit der Krümmung der Kugel.
    const radial = planet.radius + p.h;
    const steigung = (radial * cos - planet.radius - hoehe) / (radial * sin);
    if (meter < 1250) nah = Math.max(nah, steigung);
    else if (meter < 2800) mittel = Math.max(mittel, steigung);
    else {
      fern = Math.max(fern, steigung);
      berghoehe = Math.max(berghoehe, p.h);
    }
  }
  return { ufer, wald, nah, mittel, fern, berghoehe };
}

function bewerteBlick(planet, oben, vorn, hoehe, stufen) {
  const quer = kreuz(oben, vorn);
  const profile = BLICKE.map(([c, s]) => hoehenProfil(planet, oben, mische(vorn, quer, c, s), hoehe, stufen));
  const mitte = profile[2], links = profile[0], rechts = profile[4];
  const bank = Math.min(links.ufer, rechts.ufer);
  if (bank > 1690 || mitte.ufer < 195) return null;
  const gipfel = Math.max(...profile.map(p => Math.max(p.nah, p.mittel, p.fern)));
  if (gipfel < 0.08) return null;
  const lage = profile.reduce((sum, p) => {
    const staffelung = Math.max(0, p.fern - Math.max(p.nah, p.mittel) * 0.85);
    const massiv = Math.max(p.fern, p.mittel * 0.7);
    return sum + 4 * Math.min(0.42, staffelung) + 3 * Math.min(0.52, massiv)
      + Math.min(0.65, p.berghoehe / 3200) + p.wald * (p.ufer < 1250 ? 0.75 : 0.25);
  }, 0) / profile.length;
  // Ein Wasserlauf in der Bildmitte, nahes Land am Rand und mindestens ein freier Blick aufs Gebirge.
  const rinnenBreite = clamp((mitte.ufer - bank) / 900, -0.5, 1);
  const sichtbaresUfer = 1 - Math.abs(clamp(bank / 880, 0, 2) - 0.55) * 0.7;
  const ueberdeckung = Math.max(0, mitte.nah - Math.max(mitte.mittel, mitte.fern));
  return {
    wert: lage + rinnenBreite * 0.95 + sichtbaresUfer * 0.85 - ueberdeckung * 2.2 - Math.max(0, gipfel - 0.75),
    neigung: clamp(Math.atan(gipfel) * 0.47 - 0.095, -0.09, 0.18),
  };
}

/** Optionaler Kamerasprung: Lage/Blick als Einheitsvektoren, Höhe in m über Meer und Neigung im Bogenmaß. */
export function findeKuestenpanorama({ planet, geo, gitter }) {
  const R = planet.radius;
  const massstab = Math.min(1, R / 24000);
  const stufen = FELD_ABSTAENDE.map(meter => ({ meter, cos: Math.cos(meter * massstab / R), sin: Math.sin(meter * massstab / R) }));
  let bester = null, besterWert = -Infinity;
  for (const { oben, vorn } of kuestenKandidaten(geo, gitter, R)) {
    const quer = kreuz(oben, vorn);
    for (const [vor, seit] of VERSAETZE) {
      const verschoben = mische(vorn, quer, vor * massstab / R, seit * massstab / R);
      const richtung = einheit(oben[0] + verschoben[0], oben[1] + verschoben[1], oben[2] + verschoben[2]);
      const wasser = planet.probe(...richtung, 1);
      if (!wasser.meer || wasser.h > wasser.wasser - 4) continue;
      const vorOrt = tangente(richtung, vorn);
      const querVorOrt = kreuz(richtung, vorOrt);
      const hoehe = wasser.wasser + 86 * massstab;
      for (const winkel of DREHUNGEN) {
        const blick = mische(vorOrt, querVorOrt, Math.cos(winkel * GRAD), Math.sin(winkel * GRAD));
        const bild = bewerteBlick(planet, richtung, blick, hoehe, stufen);
        if (!bild || bild.wert <= besterWert) continue;
        besterWert = bild.wert;
        bester = { richtung, vorn: blick, hoehe, neigung: bild.neigung };
      }
    }
  }
  return bester;
}
