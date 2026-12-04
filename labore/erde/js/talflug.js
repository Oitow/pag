import * as THREE from 'three';
import { tempAm, waldDichte } from './klima.js';

export function findeTalachse(geo, gitter, ersatz) {
  let best = -Infinity, index = -1;
  for (let i = 0; i < gitter.n; i++) {
    const h = geo.hoehe[i], ab = geo.ab[i];
    if (h < 28 || h > 1800 || ab < 0 || geo.hoehe[ab] < 3 || geo.spiegel[i] > h + 1 || geo.flaeche[i] < geo.amin) continue;
    let flanke = 0;
    for (let j = 0; j < 8; j++) {
      const n = gitter.nb[i * 8 + j];
      if (n >= 0) flanke = Math.max(flanke, geo.hoehe[n] - h);
    }
    const wald = waldDichte(tempAm(geo.temp0[i], h), geo.feuchte[i]);
    const note = Math.min(1, flanke / 240) * 2 - 3 * wald + Math.min(1, geo.flaeche[i] / (15 * geo.amin)) * 0.3;
    if (note > best) { best = note; index = i; }
  }
  if (index < 0) return ersatz;
  const richtung = (i) => new THREE.Vector3().fromArray(gitter.dir, 3 * i);
  return { start: richtung(index), abfluss: richtung(geo.ab[index]) };
}

// Flugroute entlang einer Flussachse. Die Feuerprobe liegt auf trockenem, möglichst flachem Uferboden.
export function createTalflug({ planet, start, abfluss, cam, vorn, setzeFlug, setzeNeigung }) {
  const R = planet.radius;
  const oben = start.clone().normalize();
  const achse = abfluss.clone().projectOnPlane(oben);
  if (achse.lengthSq() < 1e-8) achse.set(0, 1, 0).projectOnPlane(oben);
  if (achse.lengthSq() < 1e-8) achse.set(1, 0, 0).projectOnPlane(oben);
  achse.normalize();
  const quer = new THREE.Vector3().crossVectors(achse, oben);
  const richtung = (x, z) => oben.clone().addScaledVector(quer, x / R).addScaledVector(achse, z / R).normalize();
  const probe = (d, detail) => planet.probe(d.x, d.y, d.z, detail);
  const abstand = Math.min(1, R / 100_000);
  let ufer = null, wert = Infinity;
  for (const z of [0, 100, -100, 200, -200, 350, -350]) {
    for (const x of [-55, 55, -110, 110, -200, 200, -320, 320, -500, 500]) {
      const d = richtung(x * abstand, z * abstand);
      const { h, wasser } = probe(d, 1);
      if (h < Math.max(2, wasser + 1.5)) continue;
      const gefaelle = Math.max(...[[22, 0], [-22, 0], [0, 22], [0, -22]].map(([dx, dz]) =>
        Math.abs(probe(richtung(x * abstand + dx, z * abstand + dz), 1).h - h)));
      const s = gefaelle + Math.hypot(x, z) / 140;
      if (s < wert) { wert = s; ufer = { x: x * abstand, z: z * abstand }; }
    }
  }
  ufer ??= { x: 0, z: 0 };
  const ziel = richtung(ufer.x, ufer.z);
  const weg = new THREE.SplineCurve([
    new THREE.Vector2(-400 * abstand, -1950 * abstand),
    new THREE.Vector2(-130 * abstand, -1330 * abstand),
    new THREE.Vector2(80 * abstand, -790 * abstand),
    new THREE.Vector2(ufer.x - 100 * abstand, ufer.z - 270 * abstand),
    new THREE.Vector2(ufer.x, ufer.z - 56),
  ]);
  const punkt = new THREE.Vector3();
  let zeit = 0, aktiv = true, hoehe = 0;
  const DAUER = 34;
  function setze(t, dt) {
    const p = weg.getPointAt(t), d = richtung(p.x, p.y);
    const v = weg.getPointAt(Math.min(1, t + 0.045));
    const blickZiel = t < 0.985 ? richtung(v.x, v.y) : ziel;
    const boden = probe(d, 0.5);
    const h = Math.max(0, boden.h, boden.wasser);
    const voraus = probe(blickZiel, 2).h;
    const ende = THREE.MathUtils.smoothstep(t, 0.69, 1);
    const zielHoehe = Math.max(h + 24, h + 105 * (1 - ende), voraus + 38 * (1 - ende));
    hoehe = dt ? Math.max(h + 24, THREE.MathUtils.damp(hoehe, zielHoehe, 3.2, dt)) : zielHoehe;
    if (t >= 1) hoehe = Math.max(h + 45, probe(ziel, 1).h + 29);
    cam.copy(d).multiplyScalar(R + hoehe);
    vorn.copy(blickZiel).projectOnPlane(d).normalize();
    const pZiel = probe(ziel, 0.5);
    punkt.copy(ziel).multiplyScalar(R + Math.max(0, pZiel.h, pZiel.wasser)).sub(cam);
    const radial = punkt.dot(d);
    const zielNeigung = Math.atan2(radial, Math.sqrt(Math.max(0, punkt.lengthSq() - radial * radial)));
    setzeNeigung(THREE.MathUtils.lerp(-0.15, zielNeigung, THREE.MathUtils.smoothstep(t, 0.92, 1)));
  }
  return {
    get aktiv() { return aktiv; },
    get fertig() { return zeit >= DAUER; },
    get fortschritt() { return Math.floor(100 * zeit / DAUER); },
    start() { zeit = 0; aktiv = true; setzeFlug(); setze(0, 0); },
    pause() { aktiv = false; },
    weiter() { if (zeit < DAUER) { aktiv = true; setzeFlug(); } },
    feuerprobe() { zeit = DAUER; aktiv = false; setzeFlug(); setze(1, 0); },
    update(dt) {
      if (!aktiv) return;
      zeit = Math.min(DAUER, zeit + dt);
      setze(zeit / DAUER, dt);
      if (zeit >= DAUER) aktiv = false;
    },
  };
}
