// Planet-Orte (Erde-Labor): besondere Orte aus der Geologie (Berg, Küste, Fluss, See, Vulkan, je Biom/Gestein ein Beispielort)
// und die Sprungziele des Ortsmenüs (ORTE) samt `setzeOrt`. Der veränderliche Zustand (Kamera, Neigung, Auto, Heimat …)
// bleibt in planet.js und kommt über das Kontext-Objekt `k` (Getter/Setter) herein.
import * as THREE from 'three';
import { GESTEIN_NAME } from './geologie.js';
import { biom, BIOM_NAME, tempAm, waldDichte } from './klima.js';
import { findeKuestenpanorama } from './planet-panoramen.js';

/** Sucht die besonderen Orte (Einheitsrichtungen als THREE.Vector3) aus Geologie und Geo-Gitter. */
export function findeOrte({ geo, GITTER, R }) {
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
  const biomOrte = {};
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
