// Eingabe: ein Finger/Linksziehen schiebt den gehaltenen Eimer waagerecht, zwei Finger drehen/zoomen die Kamera
// (Maus: Rechtsziehen dreht, Rad zoomt). Tasten: WASD schieben, Q/E Höhe, R/F kippen, Z/X Richtung, Leertaste greifen.
import * as THREE from 'three';

export function createSteuerung({ leinwand, kamera, welt, bedienung }) {
  const orbit = { ziel: new THREE.Vector3(-0.9, 0.3, 0.6), gier: 0.35, neigung: 0.62, abstand: 3.4 };
  const finger = new Map();
  const ray = new THREE.Raycaster(), ebene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), punkt = new THREE.Vector3();
  let zug = null, zwei = null;
  const tasten = new Set();

  function boden(px, py, hoehe) {
    const r = leinwand.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((px - r.left) / r.width * 2 - 1, -((py - r.top) / r.height) * 2 + 1), kamera);
    ebene.constant = -hoehe;
    return ray.ray.intersectPlane(ebene, punkt) ? punkt.clone() : null;
  }
  const gehalten = () => welt.eimer.find(e => e.gehalten);

  function zweiFinger() {
    const [a, b] = [...finger.values()];
    return { w: Math.atan2(b.y - a.y, b.x - a.x), d: Math.hypot(b.x - a.x, b.y - a.y), y: (a.y + b.y) / 2 };
  }

  leinwand.addEventListener('pointerdown', ev => {
    leinwand.setPointerCapture(ev.pointerId);
    finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    bedienung.beruehrt?.();
    if (ev.button === 2 || finger.size === 2) { zug = null; zwei = ev.button === 2 ? { maus: true, x: ev.clientX, y: ev.clientY } : zweiFinger(); return; }
    const e = gehalten();
    if (!e) return;
    const h = e.y - 0.1, p = boden(ev.clientX, ev.clientY, h);
    if (p) zug = { start: p, eimer: { x: e.ziel.x, z: e.ziel.z }, h };
  });
  leinwand.addEventListener('pointermove', ev => {
    if (!finger.has(ev.pointerId)) return;
    finger.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (zwei?.maus) {
      orbit.gier -= (ev.clientX - zwei.x) * 0.008; orbit.neigung += (ev.clientY - zwei.y) * 0.006;
      zwei.x = ev.clientX; zwei.y = ev.clientY;
    } else if (zwei && finger.size >= 2) {
      const n = zweiFinger();
      orbit.gier -= n.w - zwei.w; orbit.abstand *= zwei.d / Math.max(20, n.d); orbit.neigung += (n.y - zwei.y) * 0.005;
      zwei = n;
    } else if (zug) {
      const e = gehalten(), p = boden(ev.clientX, ev.clientY, zug.h);
      if (e && p) { e.ziel.x = clampPlatz(zug.eimer.x + p.x - zug.start.x); e.ziel.z = clampPlatz(zug.eimer.z + p.z - zug.start.z); }
    }
    begrenzen();
  });
  const los = ev => { finger.delete(ev.pointerId); if (finger.size < 2) zwei = null; if (!finger.size) zug = null; };
  leinwand.addEventListener('pointerup', los);
  leinwand.addEventListener('pointercancel', los);
  leinwand.addEventListener('contextmenu', ev => ev.preventDefault());
  leinwand.addEventListener('wheel', ev => { orbit.abstand *= Math.exp(ev.deltaY * 0.001); begrenzen(); ev.preventDefault(); }, { passive: false });
  addEventListener('keydown', ev => {
    if (ev.target.tagName === 'INPUT') return;
    tasten.add(ev.key.toLowerCase());
    if (ev.key === ' ') { bedienung.greifen(); ev.preventDefault(); }
    if (ev.key.toLowerCase() === 'z') bedienung.drehen(-1);
    if (ev.key.toLowerCase() === 'x') bedienung.drehen(1);
    if (ev.key.toLowerCase() === 't') bedienung.zeitraffer();
  });
  addEventListener('keyup', ev => tasten.delete(ev.key.toLowerCase()));

  function clampPlatz(v) { return Math.max(-4.8, Math.min(4.8, v)); }
  function begrenzen() {
    orbit.neigung = Math.max(0.12, Math.min(1.45, orbit.neigung));
    orbit.abstand = Math.max(0.8, Math.min(14, orbit.abstand));
  }

  /** Kamera folgt sanft dem gehaltenen Eimer; Tasten bewegen ihn relativ zur Blickrichtung. */
  function update(dt) {
    const e = gehalten();
    if (e) {
      const vor = (tasten.has('w') ? 1 : 0) - (tasten.has('s') ? 1 : 0), seit = (tasten.has('d') ? 1 : 0) - (tasten.has('a') ? 1 : 0);
      if (vor || seit) {
        const sg = Math.sin(orbit.gier), cg = Math.cos(orbit.gier), v = 1.4 * dt;
        e.ziel.x = clampPlatz(e.ziel.x + (seit * cg - vor * sg) * v);
        e.ziel.z = clampPlatz(e.ziel.z + (-seit * sg - vor * cg) * v);
      }
      if (tasten.has('q') || tasten.has('e')) bedienung.hoehe((tasten.has('e') ? 1 : -1) * 0.8 * dt);
      if (tasten.has('r') || tasten.has('f')) bedienung.kippen((tasten.has('r') ? 1 : -1) * 1.6 * dt);
      if (orbit.folgen) orbit.ziel.lerp(punkt.set(e.x, Math.max(0.2, e.y - 0.3), e.z), 1 - Math.exp(-2 * dt));
    }
    const c = Math.cos(orbit.neigung);
    kamera.position.set(orbit.ziel.x + Math.sin(orbit.gier) * c * orbit.abstand, orbit.ziel.y + Math.sin(orbit.neigung) * orbit.abstand,
      orbit.ziel.z + Math.cos(orbit.gier) * c * orbit.abstand);
    kamera.lookAt(orbit.ziel);
  }
  return { orbit, update };
}
