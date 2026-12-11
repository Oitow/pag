// Planet-Orte (Erde-Labor): besondere Orte aus der Geologie (Berg, Küste, Fluss, See, Vulkan, je Biom/Gestein ein Beispielort)
// und die Sprungziele des Ortsmenüs (ORTE) samt `setzeOrt`. Der veränderliche Zustand (Kamera, Neigung, Auto, Heimat …)
// bleibt in planet.js und kommt über das Kontext-Objekt `k` (Getter/Setter) herein.
import * as THREE from 'three';
import { GESTEIN_NAME } from './geologie.js';
import { biom, BIOM_NAME, tempAm, waldDichte } from './klima.js';
import { findeKuestenpanorama } from './planet-panoramen.js';
import { KLIMAZONEN, klimazone } from './klimazonen.js?v=20261211-k0';

/** Zonen-Ort fein nachsuchen (echte probe statt Grobgitter): bis ~2 km um d der Punkt mit dem höchsten Gewicht, eben, an Land
 *  (Mangroven auch im Flachwasser). Fester Ablauf → gleicher Seed, gleicher Ort. */
function verfeinereZone(planet, d, i, R) {
  const zo = KLIMAZONEN[i], best = { d: d.clone(), s: -9 };
  const e1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize();
  const e2 = new THREE.Vector3().crossVectors(d, e1), q = new THREE.Vector3();
  for (let k = 0; k < 160; k++) {
    const r = 2000 * Math.sqrt(k / 160) / R, a = k * 2.39996;
    q.copy(d).addScaledVector(e1, r * Math.cos(a)).addScaledVector(e2, r * Math.sin(a)).normalize();
    const p = planet.probe(q.x, q.y, q.z, 2), nass = p.wasser - p.h;
    if (nass > (zo.imWasser ? zo.imWasser * 0.5 : 0.02)) continue;
    const z = planet.zone(q.x, q.y, q.z, p);
    if (z.i !== i) continue;
    const pr = planet.probe(q.x + e1.x * 6 / R, q.y + e1.y * 6 / R, q.z + e1.z * 6 / R, 2);
    const s = z.w - Math.abs(pr.h - p.h) / 6 - (nass > 0 ? 0.3 : 0);   // steil = schlechter, Wasser nur notfalls
    if (s > best.s) { best.s = s; best.d.copy(q); }
  }
  return best.s > -9 ? best.d : null;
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
      const sc = z.w + 0.6 * (dz[0] * dk.x + dz[1] * dk.y + dz[2] * dk.z) - 1.5 * geo.gebirge[c] - (KLIMAZONEN[z.i].key === 'nebelwald' ? 0 : H[c] / 2500);   // lieber flach und tief
      const liste = zonen[z.i];
      if (liste.length < 5 || sc > liste[4].s) { liste.push({ c, s: sc }); liste.sort((a, b) => b.s - a.s); if (liste.length > 5) liste.pop(); }
    }
  }
  const biomOrte = {};
  zonen.forEach((liste, i) => {
    for (const { c } of liste) { const d = verfeinereZone(planet, D(c), i, R); if (d) { biomOrte['zone-' + KLIMAZONEN[i].key] = d; break; } }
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
  for (const k of Object.keys(orte).filter((k) => k.startsWith('zone-'))) ORTE[k] = { ziel: k, h: 1.8, nei: 2, blick: 'berg', gehen: true };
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
    const d = orte[o.ziel].clone().normalize();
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
