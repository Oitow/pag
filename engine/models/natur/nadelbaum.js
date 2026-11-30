/**
 * @modul    nadelbaum
 * @zweck    Stamm, Astkränze und einzelne Nadeltriebe für Tanne und Fichte, mit Rinden- und Triebkoordinaten für das Naturmaterial
 * @api      baueNadelbaum(teile, art, skelett, seed, detail, rinde, alter) -> (geometrie) => void
 * @beispiel
 *   const anwenden = baueNadelbaum(teile, art, skelett, seed, detail, rinde, alter);
 *   anwenden(teile.geometrie());
 * @tags     natur, baum, nadeln, rinde, lod, geometrie
 * @version  1.0.1
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { rng, hashSeed, range, pick } from '../../core/rng.js';
import { farbe, mische, abdunkeln, variiere, roehre } from './natur-basis.js';

const HELL = farbe('#e8f0a0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Abtasten entlang der tatsächlichen Stammachse, damit Äste und Rindenringe am Holz sitzen.
function achse(pfad, t) {
  const stelle = clamp(t, 0, 1) * (pfad.length - 1);
  const i = Math.min(Math.floor(stelle), pfad.length - 2);
  return mische(pfad[i], pfad[i + 1], stelle - i);
}

function wurzel(t, fuss, richtung, laenge, wende, breite, hoehe, detail, rinde) {
  const c = Math.cos(richtung), s = Math.sin(richtung);
  const boden = fuss[1];
  const punkt = (vor, seit, y) => [fuss[0] + c * vor - s * seit, y, fuss[2] + s * vor + c * seit];
  const ring = (u, schulter, kamm) => {
    const erhebung = wende * u * u;
    return [punkt(laenge * u, erhebung + schulter, boden),
      punkt(laenge * u, erhebung, boden + kamm),
      punkt(laenge * u, erhebung - schulter, boden)];
  };
  let [links, oben, rechts] = ring(0, breite, hoehe);
  if (detail > 0) {
    const [l, o, r] = ring(0.47, breite * 0.61, hoehe * 0.27);
    t.quad(links, l, o, oben, abdunkeln(rinde, 0.83));
    t.quad(oben, o, r, rechts, rinde);
    [links, oben, rechts] = [l, o, r];
  }
  const spitze = punkt(laenge, wende, boden);
  t.dreieck(links, spitze, oben, abdunkeln(rinde, 0.77));
  t.dreieck(oben, spitze, rechts, abdunkeln(rinde, 0.9));
}

function nadelStamm(t, sk, seed, detail, rinde, alter) {
  const stamm = sk.aeste[0].punkte, radius = sk.stammRadius;
  const seiten = [7, 14, 27][detail], ringe = [4, 8, 17][detail];
  const r = rng(hashSeed('stammrinde', seed)), dreh = range(r, 0, Math.PI * 2);
  const furchen = Array.from({ length: seiten }, (_, j) => ({
    winkel: dreh + (j + range(r, -0.27, 0.27)) / seiten * Math.PI * 2,
    tiefe: range(r, 0.85, 1.14), hell: range(r, 0.72, 1.36),
  }));
  const ring = (u) => {
    const mitte = achse(stamm, u);
    const fuss = (1 - Math.min(1, u * 12)) ** 2;
    return furchen.map(({ winkel, tiefe }, j) => {
      const a = winkel + 0.06 * Math.sin(u * 6 + j);
      const rippe = (1.04 - u * 1.02) * tiefe + fuss * (j % 3 === 0 ? 0.56 : 0.24);
      const R = radius * rippe;
      return [mitte[0] + Math.cos(a) * R, mitte[1], mitte[2] + Math.sin(a) * R];
    });
  };
  let unten = ring(0), w0 = 0;
  for (let i = 1; i <= ringe; i++) {
    const u = (i / ringe) ** 1.45, oben = ring(u), w1 = 0.11 * u * u;
    for (let j = 0; j < seiten; j++) {
      const k = (j + 1) % seiten;
      const faktor = furchen[j].hell * (j % 3 === 0 ? 0.76 : 1.03) * range(r, 0.85, 1.17);
      const f = abdunkeln(rinde, faktor * (0.94 + 0.3 * u));
      t.dreieck(unten[k], unten[j], oben[j], f, w0, w0, w1);
      t.dreieck(unten[k], oben[j], oben[k], abdunkeln(f, range(r, 0.87, 1.09)), w0, w1, w1);
    }
    unten = oben;
    w0 = w1;
  }

  // Die Wurzelschultern beginnen innerhalb des Stammfußes und verschwinden im Boden.
  const wurzeln = rng(hashSeed('nadelwurzeln', seed));
  const anzahl = alter > 0.72 ? 5 : 3, winkel = range(wurzeln, 0, Math.PI * 2);
  const fuss = stamm[0], wuchs = 0.7 + 0.3 * alter;
  for (let i = 0; i < anzahl; i++) {
    const a = winkel + i / anzahl * Math.PI * 2 + range(wurzeln, -0.38, 0.38);
    wurzel(t, fuss, a, radius * range(wurzeln, 2.8, 4.7) * wuchs,
      radius * range(wurzeln, -0.95, 0.95), radius * range(wurzeln, 0.2, 0.44),
      radius * range(wurzeln, 1.25, 2.25), detail, rinde);
  }
}

// Ein Austrieb verzweigt sich als kleine, gefaltete Nadelgruppen mit einer durchgehenden Mittelrippe.
function nadeltrieb(t, triebe, basis, az, laenge, breite, senkung, f, wind, detail = 1) {
  const c = Math.cos(az), s = Math.sin(az);
  const start = t.anzahl;
  const punkt = (vor, seit, y) => [
    basis[0] + c * laenge * vor - s * breite * seit,
    basis[1] - senkung * vor * vor + breite * y,
    basis[2] + s * laenge * vor + c * breite * seit,
  ];
  const spitze = punkt(1, 0, 0.08), rippe = punkt(0.43, 0, 0.19);
  const links = punkt(0.3, 0.83, -0.12), rechts = punkt(0.35, -0.82, -0.15);
  if (detail === 0) {
    t.dreieck(links, rechts, spitze, abdunkeln(f, 0.72), wind, wind, wind + 0.2);
    t.dreieck(rechts, links, spitze, f, wind, wind, wind + 0.2);
    t.dreieck(basis, links, rechts, f, wind);
    t.dreieck(basis, rechts, links, abdunkeln(f, 0.72), wind);
    triebe.push({ start, ende: t.anzahl, basis, c, s, laenge, breite });
    return;
  }
  const zacken = detail === 2;
  const rand = zacken
    ? [basis, links, punkt(0.48, 0.36, 0), punkt(0.66, 0.54, -0.11), spitze,
      punkt(0.71, -0.49, -0.13), punkt(0.49, -0.34, -0.1), rechts]
    : [basis, links, spitze, rechts];
  const w1 = wind + 0.1, w2 = wind + 0.23;
  const jung = mische(f, HELL, 0.09), unter = abdunkeln(f, 0.82);
  const kiel = punkt(0.4, 0, -0.12);
  for (let i = 0; i < rand.length; i++) {
    const a = rand[i], b = rand[(i + 1) % rand.length];
    const wa = a === basis ? wind : a === spitze ? w2 : w1;
    const wb = b === basis ? wind : b === spitze ? w2 : w1;
    const farbton = a === spitze || b === spitze ? jung : f;
    t.dreieck(a, b, rippe, i % 2 ? farbton : abdunkeln(farbton, 0.91), wa, wb, w1);
    if (zacken) t.dreieck(b, a, kiel, unter, wb, wa, w1);
  }
  if (!zacken) {
    t.dreieck(basis, rechts, links, unter, wind, w1, w1);
    t.dreieck(links, rechts, spitze, unter, w1, w1, w2);
  }
  triebe.push({ start, ende: t.anzahl, basis, c, s, laenge, breite });
}

function nadelkrone(t, triebe, a, sk, seed, detail, rinde, alter) {
  const profil = a.etagen, stamm = sk.aeste[0].punkte;
  const H = sk.spitze[1], R = H * profil.radius * (0.65 + 0.27 * alter);
  const anzahl = Math.min(9, profil.anzahl[2]), farben = a.laub.farben.map(farbe);
  const wuchs = rng(hashSeed('nadelkrone', seed)), az0 = wuchs() * Math.PI * 2;
  const kroneBreite = range(wuchs, 0.85, 1.13);
  const astloch = Math.floor(wuchs() * 4);
  const freierStamm = 0.135 + alter * range(wuchs, 0.045, 0.135);
  const schiefeKrone = range(wuchs, 0.12, 0.26) * alter;
  for (let i = 0; i < anzahl; i++) {
    const rr = rng(hashSeed('nadel-etage', seed, i));
    const u = i / anzahl;
    const q = freierStamm + (0.975 - freierStamm) * u ** 0.84 + range(rr, -0.019, 0.019);
    const phase = az0 + i * 2.39996 + range(rr, -0.25, 0.25);
    const breite = R * kroneBreite * (1 - u) ** profil.form * range(rr, 0.88, 1.13);
    const wind = 0.13 + 0.33 * u;
    const aeste = i >= anzahl - 3 ? 4 : 5;
    for (let j = 0; j < aeste; j++) {
      const az = phase + (j / aeste) * Math.PI * 2 + range(rr, -0.23, 0.23);
      const lichtseite = Math.cos(az - az0);
      const altast = (i === 0 && j === astloch) || (i === 1 && alter > 0.78 && lichtseite < -0.83);
      const laenge = breite * (1 + schiefeKrone * lichtseite) * range(rr, 0.74, 1.2) * (altast ? 0.63 : 1);
      const basis = achse(stamm, q + lichtseite * 0.012 * alter + range(rr, -0.035, 0.035));
      const biegung = range(rr, 0.85, 1.35) * profil.haengen;
      const anstieg = (u * 0.53 + 0.13 - profil.haengen * 0.3) * range(rr, 0.85, 1.26);
      // Fichtenäste hängen stärker durch, während die Endtriebe wieder nach oben zeigen.
      const punkt = (x) => [basis[0] + Math.cos(az) * laenge * x,
        basis[1] + laenge * (anstieg * x - biegung * x * x * (1 - x * 0.8)),
        basis[2] + Math.sin(az) * laenge * x];
      const mitte = punkt(0.38), ende = punkt(altast ? 0.94 : 0.81);
      const f = abdunkeln(variiere(pick(rr, farben), rr, 0.14), 0.93 + 0.17 * u + 0.1 * lichtseite);
      const holz = sk.stammRadius * (1 - u * 0.78) * range(rr, 0.16, 0.27);
      // Holz bis in den Zweig, mit sichtbarer Biegung am Ansatz.
      if (detail === 2 || i < (detail === 0 ? 1 : 5)) {
        roehre(t, detail === 0 ? [basis, mitte] : [basis, mitte, ende],
          detail === 0 ? [holz, holz * 0.62] : [holz, holz * 0.59, holz * 0.08], {
            seiten: detail === 2 ? 5 : 3, farbe: abdunkeln(rinde, 1.27), wind: detail === 0 ? [0.08, wind] : [0.08, wind, wind + 0.24],
            spitze: false, drehung: az,
          });
      }
      if (altast) continue;
      const hang = laenge * profil.haengen;
      // Der lange Endtrieb bleibt in allen Detailstufen gleich. Die Seitentriebe
      // teilen die Fächer der dichten unteren Krone in kleinere Silhouetten auf.
      nadeltrieb(t, triebe, punkt(0.51), az, laenge * 0.53, laenge * 0.099, hang * 0.02, f, wind + 0.14, detail);
      const paar = (x, lang, dicke, winkel, farbton, versatz = 0) => {
        for (const seite of [-1, 1]) {
          const ursprung = punkt(x + seite * 0.055), richtung = az + seite * winkel;
          const l = laenge * lang, w = wind + x * 0.2;
          nadeltrieb(t, triebe, ursprung, richtung, l, laenge * dicke,
            hang * (0.27 + versatz), farbton, w, detail < 2 ? 0 : 1);
          if (detail === 2 && x < 0.34 && i < 4) {
            const e = [ursprung[0] + Math.cos(richtung) * l * 0.45, ursprung[1] - hang * 0.06,
              ursprung[2] + Math.sin(richtung) * l * 0.45];
            roehre(t, [ursprung, e], [holz * 0.42, holz * 0.17], {
              seiten: 3, farbe: rinde, spitze: false, wind: [w, w + 0.12], drehung: az,
            });
          }
        }
      };
      paar(0.32, 0.58, detail === 0 ? 0.2 : 0.14, 0.55, abdunkeln(f, 0.94));
      if (detail > 0) {
        paar(0.63, 0.35, 0.109, 0.65, f, 0.1);
        paar(0.2, 0.4, 0.14, 0.78, abdunkeln(f, 0.9), 0.07);
      }
      if (detail === 2) {
        paar(0.43, 0.43, 0.075, 0.95, mische(f, HELL, 0.04));
        paar(0.77, 0.2, 0.066, 0.82, f, 0.15);
        // An der Unterseite folgen kleine Triebgruppen der hängenden Astform.
        for (const seite of [-1, 1]) {
          const x = 0.32 + seite * 0.15;
          nadeltrieb(t, triebe, punkt(x), az + seite * (0.79 + x * 0.2), laenge * 0.46,
            laenge * 0.088, hang * 0.4, abdunkeln(f, 0.79 + x * 0.13), wind + 0.16, 1);
        }
      }
      // Gegenüber den hängenden Seitentrieben steht im Kroneninneren junger Austrieb.
      if (j % 2 === 0 || detail > 0) {
        nadeltrieb(t, triebe, punkt(0.14), az + 0.34, laenge * 0.53, laenge * 0.126,
          -laenge * (0.16 + u * 0.12), abdunkeln(f, 1.04), wind * 0.85, detail === 0 ? 0 : 1);
      }
    }
    // Kleine Gabeltriebe zwischen den Astkränzen verdecken den Leittrieb nur stellenweise.
    const zwischen = detail === 0 ? 1 : 3;
    for (let j = 0; j < zwischen; j++) {
      const az = phase + 0.65 + j * 2.39996;
      const basis = achse(stamm, Math.min(0.965, q + 0.042 + j * 0.011));
      const lang = breite * (0.38 + 0.12 * j);
      nadeltrieb(t, triebe, basis, az, lang, lang * 0.18, -lang * 0.19, farben[(i + j) % farben.length], wind, detail > 0 ? 1 : 0);
    }
  }

  for (let i = 0; i < 9; i++) {
    const u = i / 9, winkel = az0 + i * 2.39996;
    const basis = achse(stamm, 0.84 + 0.14 * u);
    nadeltrieb(t, triebe, basis, winkel, R * (0.29 - 0.22 * u), R * (0.11 - 0.075 * u),
      -H * (0.033 - 0.025 * u), farben[i % farben.length], 0.53, detail);
  }
}

/** Baut Stamm und Krone in den gemeinsamen Sammler. Liefert die Oberflächenattribute für das fertige Mesh. */
export function baueNadelbaum(t, a, sk, seed, detail, rinde, alter) {
  const triebe = [];
  nadelStamm(t, sk, seed, detail, rinde, alter);
  const stammEnde = t.anzahl;
  nadelkrone(t, triebe, a, sk, seed, detail, rinde, alter);
  return (geo) => {
    const p = geo.attributes.position.array, uv = new Float32Array(p.length);
    // Alles außer den Nadeltrieben ist Stamm- und Astholz.
    for (let i = 2; i < t.anzahl * 9; i += 3) uv[i] = 1;
    if (detail > 0) {
      for (const { start, ende, basis, c, s, laenge, breite } of triebe) {
        for (let i = start * 9; i < ende * 9; i += 3) {
          const x = p[i] - basis[0], z = p[i + 2] - basis[2];
          uv[i] = (x * c + z * s) / laenge;
          uv[i + 1] = (z * c - x * s) / breite;
          uv[i + 2] = -1;
        }
      }
    } else {
      for (const { start, ende } of triebe) for (let i = start * 9 + 2; i < ende * 9; i += 3) uv[i] = 0;
    }
    // Plattenrinde sitzt am Stamm, feines Astholz bekommt eine schwächere Struktur.
    for (let i = 2; i < stammEnde * 9; i += 3) uv[i] = 2;
    geo.setAttribute('naturOberflaeche', new THREE.BufferAttribute(uv, 3));
  };
}
