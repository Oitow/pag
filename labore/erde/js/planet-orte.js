// Planet-Orte (Erde-Labor): besondere Orte aus der Geologie (Berg, Küste, Fluss, See, Vulkan, je Biom/Gestein ein Beispielort)
// und die Sprungziele des Ortsmenüs (ORTE) samt `setzeOrt`. Der veränderliche Zustand (Kamera, Neigung, Auto, Heimat …)
// bleibt in planet.js und kommt über das Kontext-Objekt `k` (Getter/Setter) herein.
import * as THREE from 'three';
import { GESTEIN_NAME } from './geologie.js';
import { biom, BIOM_NAME, tempAm, waldDichte } from './klima.js';
import { findeKuestenpanorama } from './planet-panoramen.js';
import { KLIMAZONEN, klimazone } from './klimazonen.js?v=20261211-k0';
import { streuKacheln, streueKachel, streuStufe, STREU_ARTEN, STRIDE } from './natur-streu.js?v=20261211-j0';
import { ZIEL_HOEHE } from './waldmassstab.js';

const HINDERNIS = { liegenderStamm: 4, granitblock: 1.6, felsnadel: 2, termitenhuegel: 2, baumstumpf: 1, schiefer: 1.6, bambushorst: 3 };
/** Freier Stehplatz bei d (Einheitsrichtung): nicht in einem Stamm (Mammutbaum-Fuß ≈ 6 m). Spirale bis 40 m, sonst d. */
export function freierPlatz(planet, d) {
  const R = planet.radius, baeume = [];
  for (const k of streuKacheln([d.x * R, d.y * R, d.z * R], R, streuStufe(R), 45).slice(0, 4)) {
    const r = streueKachel(k, planet);
    for (let i = 0; i < r.anzahl; i++) {
      const o = i * STRIDE, art = STREU_ARTEN[r.daten[o]], h = (ZIEL_HOEHE[art] || 0) * r.daten[o + 4];
      const rad = h > 4 ? 1.2 + 0.1 * h : (HINDERNIS[art] || 0) * r.daten[o + 4];   // Bäume (Brettwurzeln!) und große Brocken
      if (rad > 0) baeume.push([r.mitte[0] + r.daten[o + 1], r.mitte[1] + r.daten[o + 2], r.mitte[2] + r.daten[o + 3], rad]);
    }
  }
  const e1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const e2 = new THREE.Vector3().crossVectors(d, e1), q = new THREE.Vector3();
  for (let k = 0; k < 120; k++) {
    const r = 40 * Math.sqrt(k / 120), a = k * 2.39996;
    q.copy(d).addScaledVector(e1, r * Math.cos(a) / R).addScaledVector(e2, r * Math.sin(a) / R).normalize();
    const p = planet.probe(q.x, q.y, q.z, 2);
    if (p.wasser > p.h + 0.05) continue;
    const x = q.x * (R + p.h), y = q.y * (R + p.h), z = q.z * (R + p.h);
    if (baeume.every(([bx, by, bz, br]) => Math.hypot(bx - x, by - y, bz - z) > br + 2.5)) return q.clone();
  }
  return d;
}

/** Zonen-Ort fein nachsuchen (echte probe statt Grobgitter): bis ~2 km um d der Punkt mit dem höchsten Gewicht, eben, an Land
 *  (Mangroven auch im Flachwasser). Fester Ablauf → gleicher Seed, gleicher Ort. */
function verfeinereZone(planet, d, i, R) {
  const zo = KLIMAZONEN[i], best = { d: d.clone(), s: -9 }, treffer = [];
  const e1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const e2 = new THREE.Vector3().crossVectors(d, e1), q = new THREE.Vector3();
  for (let k = 0; k < 160; k++) {
    const r = 2000 * Math.sqrt(k / 160) / R, a = k * 2.39996;
    q.copy(d).addScaledVector(e1, r * Math.cos(a)).addScaledVector(e2, r * Math.sin(a)).normalize();
    const p = planet.probe(q.x, q.y, q.z, 2), nass = p.wasser - p.h;
    if (nass > (zo.imWasser ? zo.imWasser * 0.5 : 0.02)) continue;
    const z = planet.zone(q.x, q.y, q.z, p);
    if (z.i !== i) continue;
    const h0 = p.h, pr = planet.probe(q.x + e1.x * 8 / R, q.y + e1.y * 8 / R, q.z + e1.z * 8 / R, 2).h;
    const pq = planet.probe(q.x + e2.x * 8 / R, q.y + e2.y * 8 / R, q.z + e2.z * 8 / R, 2).h;
    const steil = Math.max(Math.abs(pr - h0), Math.abs(pq - h0)) / 8;
    // steil = schlechter (Felshang statt Waldboden), Wasser nur notfalls, Küste/Ufer meiden (sonst schaut man aufs Meer)
    const s = z.w - 4 * Math.max(0, steil - 0.12) - (nass > 0 ? 0.3 : 0) - (zo.imWasser ? 0 : 0.6 * (p.kueste || 0) + 0.4 * (p.ufer || 0));
    treffer.push({ q: q.clone(), w: z.w });
    if (s > best.s) { best.s = s; best.d.copy(q); }
  }
  if (best.s <= -9) return null;
  // Blickziel: der Zonenpunkt 120–900 m weiter mit dem höchsten Gewicht → man schaut in die Zone hinein
  let blick = null, bw = -1;
  for (const t of treffer) { const ab = t.q.distanceTo(best.d) * R; if (ab > 120 && ab < 900 && t.w > bw) { bw = t.w; blick = t.q; } }
  return { d: best.d, blick: blick || best.d.clone().addScaledVector(e1, 300 / R).normalize() };
}

/** Sucht die besonderen Orte (Einheitsrichtungen als THREE.Vector3) aus Geologie und Geo-Gitter. */
export function findeOrte({ geo, GITTER, R, planet = null }) {
  const { hoehe: H, spiegel: F, flaeche: A, ab } = geo, { n, dir, nb } = GITTER;
  const D = (c) => new THREE.Vector3(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2]);
  let berg = 0, fluss = -1, see = -1, seeT = 0;
  for (let c = 0; c < n; c++) {
    if (H[c] > H[berg]) berg = c;
    if (H[c] > 40 && F[c] <= H[c] + 1 && A[c] > geo.amin && (fluss < 0 || A[c] > A[fluss])) fluss = c;
    if (F[c] > 0 && F[c] - H[c] > seeT) { seeT = F[c] - H[c]; see = c; }
  }
  let kueste = berg, kBest = -2, meer = -1;
  for (let c = 0; c < n; c++) {
    if (H[c] < 3 || H[c] > 40) continue;
    let amMeer = -1;
    for (let k = 0; k < 8; k++) { const q = nb[c * 8 + k]; if (q >= 0 && H[q] < 0) amMeer = q; }
    if (amMeer < 0) continue;
    const s = D(c).dot(D(berg));
    if (s > kBest) { kBest = s; kueste = c; meer = amMeer; }
  }
  const v = geo.vulkane.reduce((a, b) => (b.hoch > a.hoch ? b : a));
  let wald = kueste, wBest = 0; // dichter Wald in mildem Tiefland, nahe der Küste
  for (let c = 0; c < n; c++) {
    if (H[c] < 30 || H[c] > 700 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const w = waldDichte(tempAm(geo.temp0[c], H[c]), geo.feuchte[c]) * (1 + 0.3 * D(c).dot(D(kueste)));
    if (w > wBest) { wBest = w; wald = c; }
  }
  // je Biom ein Beispielort: flaches Land, kein Wasser, möglichst nah an der Küsten-Startstelle
  const biome = BIOM_NAME.map(() => ({ c: -1, s: -2 }));
  for (let c = 0; c < n; c++) {
    if (H[c] < 20 || H[c] > 900 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const b = biome[biom(tempAm(geo.temp0[c], H[c]), geo.feuchte[c])];
    let rand = false;  // nicht am Biom-Rand
    for (let k = 0; k < 8; k++) { const q = nb[c * 8 + k]; if (q >= 0 && biom(tempAm(geo.temp0[q], H[q]), geo.feuchte[q]) !== biom(tempAm(geo.temp0[c], H[c]), geo.feuchte[c])) rand = true; }
    if (rand) continue;
    const sc = D(c).dot(D(kueste));
    if (sc > b.s) { b.s = sc; b.c = c; }
  }
  // je Gestein ein Ort (flach, trocken, nah an der Küste) – ?ort=gestein0…4
  const gst = GESTEIN_NAME.map(() => ({ c: -1, s: -2 }));
  for (let c = 0; c < n; c++) {
    if (H[c] < 40 || H[c] > 900 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const g = gst[geo.gestein[c]], sc = D(c).dot(D(kueste));
    if (sc > g.s) { g.s = sc; g.c = c; }
  }
  // Tafelberge: trocken-warm, Sandstein/Kalk, kein Gebirge, mittlere Höhe – am liebsten mit Fluss (Schlucht) in der Nähe
  let tafel = kueste, tBest = -1;
  for (let c = 0; c < n; c++) {
    if (H[c] < 150 || H[c] > 1500 || geo.gestein[c] > 1 || geo.gebirge[c] > 0.12 || F[c] > H[c] + 1 || geo.feuchte[c] > 0.36 || geo.temp0[c] < 9) continue;
    const w = Math.min(1, (0.4 - geo.feuchte[c]) / 0.2) * Math.min(1, (geo.temp0[c] - 7) / 7) * (A[c] > geo.amin ? 1.5 : 1);
    if (w > tBest) { tBest = w; tafel = c; }
  }
  // je Klimazone ein Beispielort (?ort=zone-<key>): Kern der Zone (Gewicht ≥ 0,6), möglichst nah an der Küsten-Startstelle
  const zonen = KLIMAZONEN.map(() => []);   // je Zone die 5 besten Gitterzellen [{ c, s }]
  if (planet?.zonenRausch) {
    const dk = D(kueste), dz = [0, 0, 0];
    for (let c = 0; c < n; c++) {
      if (H[c] < -2 || H[c] > 2600 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
      let amMeer = 0;
      for (let k = 0; k < 8; k++) { const q = nb[c * 8 + k]; if (q >= 0 && H[q] < 0) amMeer = 0.5; }
      dz[0] = dir[c * 3]; dz[1] = dir[c * 3 + 1]; dz[2] = dir[c * 3 + 2];
      const z = klimazone({ temp: tempAm(geo.temp0[c], H[c]), feuchte: geo.feuchte[c], h: H[c], kueste: amMeer, gebirge: geo.gebirge[c], vulkan: 0 }, dz, planet.zonenRausch);
      if (z.i < 0 || z.w < 0.6) continue;
      const sc = 2 * z.w + 0.6 * (dz[0] * dk.x + dz[1] * dk.y + dz[2] * dk.z) - 1.5 * geo.gebirge[c] - (KLIMAZONEN[z.i].key === 'nebelwald' ? 0 : H[c] / 2500);   // lieber flach und tief
      const liste = zonen[z.i];
      if (liste.length < 5 || sc > liste[4].s) { liste.push({ c, s: sc }); liste.sort((a, b) => b.s - a.s); if (liste.length > 5) liste.pop(); }
    }
  }
  const biomOrte = {};
  zonen.forEach((liste, i) => {
    for (const { c } of liste) {
      const f = verfeinereZone(planet, D(c), i, R);
      if (f) { biomOrte['zone-' + KLIMAZONEN[i].key] = f.d; biomOrte['blickzone-' + KLIMAZONEN[i].key] = f.blick; break; }
    }
  });
  gst.forEach((g, i) => { if (g.c >= 0) biomOrte['gestein' + i] = D(g.c); });
  biome.forEach((b, i) => { if (b.c >= 0) biomOrte['biom' + i] = D(b.c); });
  return { ...biomOrte, wald: D(wald), tafel: D(tafel),
    berg: D(berg), kueste: D(kueste), meer: D(meer >= 0 ? meer : kueste), fluss: D(fluss >= 0 ? fluss : kueste),
    flussAb: D(fluss >= 0 ? ab[ab[ab[fluss]] >= 0 ? ab[fluss] : fluss] : kueste),
    see: D(see >= 0 ? see : kueste), vulkan: new THREE.Vector3(...v.d), kraterWeg: (v.rad || 0.035) * R * 0.32,
  };
}

/** Sprungziele + `setzeOrt(name)`. k: { cam, vorn, oben, boden, AUGE (Getter), R, orte, planet, geo, GITTER, sonneZu, setzeGehen, neigung(±), auto(±), hoflauf(±), waldrandMeter(±), taldemo } */
export function createOrteWahl(k) {
  const { cam, vorn, oben, boden, R, orte, geo, GITTER } = k;
  const ORTE = {
    orbit:  { ziel: 'kueste', h: 900_000, nei: -89, blick: 'berg' },
    berg:   { ziel: 'berg', h: 7000, nei: -18, blick: 'berg', weg: 12000 },
    kueste: { ziel: 'kueste', h: 400, nei: -12, blick: 'berg' },
    boden:  { ziel: 'kueste', h: 1.8, nei: -3, blick: 'berg' },
    himmel: { ziel: 'kueste', h: 1.8, nei: 40, blick: 'berg' },
    fluss:  { ziel: 'fluss', h: 60, nei: -14, blick: 'flussAb', weg: 150 },
    ufer:   { ziel: 'fluss', h: 1.8, nei: -8, blick: 'fluss', weg: 35, gehen: true },
    see:    { ziel: 'see', h: 250, nei: -10, blick: 'see', weg: 2500 },
    vulkan: { ziel: 'vulkan', h: 2500, nei: -8, blick: 'vulkan', weg: 9000 },
    krater: { ziel: 'vulkan', h: 1500, nei: -55, blick: 'vulkan', weg: orte.kraterWeg },
    wald:   { ziel: 'wald', h: 1.8, nei: 2, blick: 'berg', gehen: true },
    strand: { ziel: 'kueste', h: 1.8, nei: -9, blick: 'meer', gehen: true },
    tafel:  { ziel: 'tafel', h: 120, nei: -10, blick: 'berg', weg: 900 },
  };
  const BIOM_ORTE = Object.keys(orte).filter((k) => k.startsWith('biom'));
  for (const k of Object.keys(orte).filter((k) => k.startsWith('gestein'))) ORTE[k] = { ziel: k, h: 1.8, nei: -6, blick: 'berg', gehen: true, weg: 3 };
  for (const k of BIOM_ORTE) ORTE[k] = { ziel: k, h: 1.8, nei: 2, blick: 'berg', gehen: true };
  for (const k of Object.keys(orte).filter((k) => k.startsWith('zone-'))) ORTE[k] = { ziel: k, h: 1.8, nei: 2, blick: 'blick' + k, gehen: true, frei: true };
  const freiePlaetze = {};
  let biomWahl = -1;
  document.getElementById('bBiom').onclick = (e) => {
    biomWahl = (biomWahl + 1) % BIOM_ORTE.length;
    setzeOrt(BIOM_ORTE[biomWahl]);
    e.currentTarget.textContent = '▸ ' + BIOM_NAME[+BIOM_ORTE[biomWahl].slice(4)];
  };
  let kuestenpanorama;
  function setzeOrt(name) {
    k.hoflauf = null; k.waldrandMeter = null;
    k.taldemo?.pause();
    if (name === 'fjord') {
      if (kuestenpanorama === undefined) kuestenpanorama = findeKuestenpanorama({ planet: k.planet, geo, gitter: GITTER });
      if (kuestenpanorama) {
        const { richtung, vorn: vor, hoehe, neigung: nick } = kuestenpanorama;
        oben.fromArray(richtung);
        cam.copy(oben).multiplyScalar(R + Math.max(hoehe, boden(oben) + k.AUGE));
        vorn.fromArray(vor);
        k.neigung = nick;
        k.sonneZu(oben);
        k.auto = null;
        k.setzeGehen(false);
        return;
      }
      name = 'kueste';
    }
    const o = ORTE[name] || ORTE.orbit;
    let d = orte[o.ziel].clone().normalize();
    if (o.frei) d = freiePlaetze[name] ??= freierPlatz(k.planet, d);   // Zonen: nicht im Mammutbaum-Fuß landen
    if (o.weg) { // ein Stück abseits stehen, damit das Ziel im Blick ist
      const quer = new THREE.Vector3(0.3, 1, 0.2).cross(d).normalize();
      d.applyAxisAngle(quer, o.weg / R);
    }
    cam.copy(d).multiplyScalar(R + boden(d) + o.h);
    if (o.gehen) k.heimat.copy(d);
    k.sonneZu(d);
    oben.copy(d);
    vorn.copy(orte[o.blick]).multiplyScalar(R).sub(cam).projectOnPlane(oben);
    if (vorn.lengthSq() < 1e-6) vorn.set(0, 1, 0).projectOnPlane(oben);
    vorn.normalize();
    k.neigung = THREE.MathUtils.degToRad(o.nei);
    k.auto = null;
    k.setzeGehen(!!o.gehen);
  }
  return { ORTE, BIOM_ORTE, setzeOrt };
}
