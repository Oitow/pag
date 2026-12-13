// Labor Zauber-Effekte: Zauberer links, Ziel rechts, ein Knopf je Effekt.
// ?effekt=<name>&zeit=<s>&test=1 friert den Moment ein (für Bilder).
import * as THREE from 'three';
import { createZauberFx } from '../../engine/render/zauber-fx.js';

const q = new URLSearchParams(location.search);
const host = document.getElementById('ansicht');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
host.appendChild(renderer.domElement);
const szene = new THREE.Scene();
szene.background = new THREE.Color(0x0d1220);
szene.fog = new THREE.Fog(0x0d1220, 25, 70);
szene.add(new THREE.HemisphereLight(0x8090c0, 0x202820, 1.1));
const sonne = new THREE.DirectionalLight(0xffe0b0, 0.8); sonne.position.set(-4, 8, 5); szene.add(sonne);
const boden = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x3a4a34 }));
szene.add(boden);
const gitter = new THREE.GridHelper(40, 40, 0x56664e, 0x46563f); gitter.position.y = 0.01; szene.add(gitter);
function figur(x, farbe) { // Platzhalter, 1.8 m
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: farbe });
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 1.4, 10), m); k.position.y = 0.7;
  const h = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), m); h.position.y = 1.6;
  g.add(k, h); g.position.x = x; szene.add(g);
}
figur(-5, 0x7a5cc0); figur(5, 0xb05a4a);

const fx = createZauberFx({ szene, max: 2000, seed: 7 });
const HAND = { x: -4.6, y: 1.3, z: 0 }, ZIEL = { x: 5, y: 1, z: 0 }, BODEN = { x: 5, y: 0, z: 0 };
const EFFEKTE = {
  feuerball: { name: 'Feuerball', start: () => fx.starte('feuerball', { von: HAND, nach: ZIEL, einschlag: true }), ziel: [0, 1.2, 0], b: 13, h: 5 },
  einschlag: { name: 'Einschlag', start: () => fx.starte('einschlag', { von: BODEN }), ziel: [5, 2.2, 0], b: 8, h: 6.5 },
  eisnova: { name: 'Eis-Nova', start: () => fx.starte('eisnova', { von: BODEN }), ziel: [5, 1, 0], b: 14, h: 5 },
  kettenblitz: { name: 'Kettenblitz', start: () => fx.starte('kettenblitz', { von: HAND, nach: ZIEL }), ziel: [2, 1.3, 0], b: 14, h: 5 },
  heilung: { name: 'Heilung', start: () => fx.starte('heilung', { von: BODEN }), ziel: [5, 1.4, 0], b: 4.5, h: 4.5 },
  meteor: { name: 'Meteor', start: () => fx.starte('meteor', { nach: BODEN }), ziel: [3, 6, 0], b: 12, h: 14 },
};
const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
let aktuell = q.get('effekt') && EFFEKTE[q.get('effekt')] ? q.get('effekt') : 'feuerball';
function stelleKamera() { // Bildausschnitt in Metern → Abstand (Quer- und Hochformat)
  const e = EFFEKTE[aktuell], t = Math.tan(THREE.MathUtils.degToRad(25));
  const d = Math.max(e.h / 2 / t, e.b / 2 / (t * kamera.aspect));
  kamera.position.set(e.ziel[0], e.ziel[1] + 0.8, e.ziel[2] + d); kamera.lookAt(...e.ziel);
}
function groesse() {
  const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix(); stelleKamera();
}
addEventListener('resize', groesse); groesse();

let eingefroren = false;
function abspielen(name) {
  aktuell = name; stelleKamera(); eingefroren = false; EFFEKTE[name].start();
  document.getElementById('info').textContent = EFFEKTE[name].name + ' · Partikel: 0';
}
const nav = document.getElementById('knoepfe');
for (const k of Object.keys(EFFEKTE)) {
  const b = document.createElement('button'); b.textContent = EFFEKTE[k].name; b.onclick = () => abspielen(k); nav.appendChild(b);
}

const zeit = q.get('zeit');
abspielen(aktuell);
if (zeit != null) { // Moment einfrieren: feste Schritte bis `zeit`, danach kein update mehr
  for (let t = 0; t < +zeit - 1e-6; t += 1 / 60) fx.update(1 / 60, { hoehePx: 800 });
  eingefroren = true;
}
const info = document.getElementById('info');
let alt = performance.now(), auto = 0;
renderer.setAnimationLoop((jetzt) => {
  const dt = Math.min(0.05, (jetzt - alt) / 1000); alt = jetzt;
  if (!eingefroren) {
    fx.update(dt, { hoehePx: renderer.domElement.height });
    if (!fx.aktiv && !q.get('test') && (auto += dt) > 1.2) { auto = 0; EFFEKTE[aktuell].start(); } // Dauerschleife
  } else fx.update(0, { hoehePx: renderer.domElement.height });
  info.textContent = EFFEKTE[aktuell].name + ' · Partikel: ' + fx.aktiv;
  renderer.render(szene, kamera);
});
