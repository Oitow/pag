// Requisiten-Labor: Galerie aller PS2-Requisiten auf Holzboden. Tippen = zerbrechen, „Alles neu“ = neuer Seed.
// ?test=1 (ohne Drehbühne) · ?teil=eimer[&variante=1] Nahansicht auf Drehbühne · ?psx=1 PS-Look · ?seed=7 · ?bruch=fass (gleich zerbrechen, fürs Bild)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { REQUISITEN, createRequisit } from '../../engine/models/requisiten/requisiten.js';
import { createRequisitenBauer } from '../../engine/models/requisiten/requisiten-bauer.js';
import { FELD, requisitenMaterial } from '../../engine/models/requisiten/requisiten-textur.js';
import { createPsx } from '../../engine/render/psx.js';

const q = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);
const TEST = q.has('test'), TEIL = q.get('teil');
let seed = +(q.get('seed') ?? 1) || 1;

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);
const szene = new THREE.Scene();
szene.background = new THREE.Color('#4a4a44');
szene.fog = new THREE.Fog('#4a4a44', 16, 40);
const kamera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
szene.add(new THREE.HemisphereLight('#e8dcc4', '#3a2c20', 1.3));
const sonne = new THREE.DirectionalLight('#ffe2b0', 2.0);
sonne.position.set(-4, 8, 6);
szene.add(sonne);
const steuerung = new OrbitControls(kamera, renderer.domElement);
steuerung.enableDamping = true;
steuerung.maxPolarAngle = 1.45;

// --- Holzboden aus Dielen (dasselbe Atlas-Material, Feld „brett“) ---
function baueBoden(breite, tiefe) {
  const b = createRequisitenBauer({ seed: 99, jitter: 0.08, bodenAo: 0 });
  const L = 2, W = 0.25;
  for (let z = -tiefe / 2, j = 0; z < tiefe / 2; z += W, j++) {
    for (let x = -breite / 2 - (j % 4) * 0.5; x < breite / 2; x += L) {
      const x0 = Math.max(x, -breite / 2), x1 = Math.min(x + L, breite / 2), u0 = (x0 - x) / L, u1 = (x1 - x) / L, v0 = (j % 2) * 0.5;
      b.viereck([x0, 0, z + W], [x1, 0, z + W], [x1, 0, z], [x0, 0, z], { feld: FELD.brett, farbe: '#a39a8e', hell: 0.62, uv: [[u0, v0], [u1, v0], [u1, v0 + 0.5], [u0, v0 + 0.5]] });
    }
  }
  return new THREE.Mesh(b.geometrie(), requisitenMaterial());
}

// --- Galerie ---
const namen = $('#namen');
let teile = [], boden = null, flecken = [];
function liste() {
  if (TEIL) {
    const d = REQUISITEN.find((x) => x.name === TEIL) ?? REQUISITEN[0];
    return [{ name: d.name, variante: +(q.get('variante') ?? 0) }];
  }
  return REQUISITEN.flatMap((d) => Array.from({ length: d.varianten }, (_, v) => ({ name: d.name, variante: v })));
}
function aufbauen() {
  for (const t of teile) { t.req.dispose(); t.schild.remove(); }
  for (const f of flecken) { f.removeFromParent(); f.geometry.dispose(); }
  teile = []; flecken = [];
  boden?.removeFromParent(); boden?.geometry.dispose();
  const eintraege = liste(), hoch = innerHeight > innerWidth, maxBreite = TEIL ? 1 : hoch ? 5.2 : 11;
  // Reihen packen: jedes Teil bekommt so viel Platz, wie es breit ist (kleine Dinge stehen dicht beieinander)
  const reihenListe = [[]];
  let x = 0;
  // Kleine Dinge nach vorn (nah an der Kamera), Großes nach hinten
  const gebaut = eintraege.map((e) => ({ e, req: createRequisit(e.name, { seed, variante: e.variante, onInhalt: inhaltWeg }) }))
    .sort((a, b) => a.req.mesh.geometry.boundingBox.max.y - b.req.mesh.geometry.boundingBox.max.y);
  for (const { e, req } of gebaut) {
    if (req.oeffnung && Number.isFinite(req.oeffnung.volumen) && req.oeffnung.dicht !== false && req.name !== 'rinne') req.inhalt = { art: 'wasser', liter: +(req.oeffnung.volumen * 0.7).toFixed(1) };
    if (e.name === 'rinne') req.gruppe.rotation.y = Math.PI / 2;
    const bb = req.mesh.geometry.boundingBox, quer = e.name === 'rinne';
    const br = Math.max(0.7, quer ? bb.max.z - bb.min.z : bb.max.x - bb.min.x) + 0.55, ti = Math.max(0.7, quer ? bb.max.x - bb.min.x : bb.max.z - bb.min.z);
    if (x + br > maxBreite && reihenListe.at(-1).length) { reihenListe.push([]); x = 0; }
    reihenListe.at(-1).push({ req, e, br, ti, oben: bb.max.y + 0.12 });
    x += br;
  }
  let z = 0;
  const breite = Math.max(...reihenListe.map((r) => r.reduce((s, t) => s + t.br, 0)));
  const tiefe = reihenListe.reduce((s, r) => s + Math.max(...r.map((t) => t.ti)) + 0.9, 0);
  for (const reihe of reihenListe) {
    const rt = Math.max(...reihe.map((t) => t.ti)) + 0.9, rb = reihe.reduce((s, t) => s + t.br, 0);
    let xx = -rb / 2;
    for (const t of reihe) {
      t.req.gruppe.position.set(xx + t.br / 2, 0, tiefe / 2 - z - rt / 2);
      xx += t.br;
      szene.add(t.req.gruppe);
      const schild = document.createElement('span');
      schild.textContent = t.req.titel + (REQUISITEN.find((d) => d.name === t.e.name).varianten > 1 ? ` ${t.e.variante + 1}` : '');
      namen.append(schild);
      teile.push({ req: t.req, schild, oben: t.oben });
    }
    z += rt;
  }
  boden = baueBoden(TEIL ? 6 : breite + 1.5, TEIL ? 6 : tiefe + 1.5);
  szene.add(boden);
  // Kamera
  if (TEIL) {
    const bb = teile[0].req.mesh.geometry.boundingBox, gr = bb.getSize(new THREE.Vector3()).length();
    steuerung.target.set(0, bb.max.y * 0.45, 0);
    kamera.position.set(gr * 0.75, bb.max.y * 0.45 + gr * 0.55, gr * 1.25);
  } else {
    steuerung.target.set(0, 0.3, hoch ? tiefe * 0.06 : 0);
    kamera.position.set(0, tiefe * (hoch ? 1.05 : 0.75), tiefe * (hoch ? 0.6 : 0.8));
  }
  steuerung.update();
  info();
}

// --- Zerbrechen + Inhalt ---
const meldung = $('#meldung');
let meldungZeit = 0;
function melde(t) { meldung.textContent = t; meldung.style.opacity = 1; meldungZeit = 2.5; }
function inhaltWeg({ requisit, art, liter, punkt }) {
  melde(`${requisit.titel}: ${liter} l ${art === 'korn' ? 'Korn' : 'Wasser'} verschüttet`);
  const r = Math.min(1.6, 0.25 + Math.sqrt(liter) * 0.09);
  const f = new THREE.Mesh(new THREE.CircleGeometry(r, 12), new THREE.MeshLambertMaterial({ color: art === 'korn' ? '#c8a95a' : '#2f4a5a', transparent: true, opacity: 0.75 }));
  f.rotation.x = -Math.PI / 2;
  f.position.set(punkt.x, 0.004, punkt.z);
  szene.add(f); flecken.push(f);
}
const strahl = new THREE.Raycaster(), zeiger = new THREE.Vector2();
let runter = null;
renderer.domElement.addEventListener('pointerdown', (e) => { runter = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!runter || Math.hypot(e.clientX - runter[0], e.clientY - runter[1]) > 8) return;
  zeiger.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1);
  strahl.setFromCamera(zeiger, kamera);
  const treffer = strahl.intersectObjects(teile.filter((t) => !t.req.kaputt).map((t) => t.req.mesh), false)[0];
  if (treffer) zerbrich(teile.find((t) => t.req.mesh === treffer.object).req, strahl.ray.direction, treffer.point);
});
function zerbrich(req, richtung, punkt) {
  const s = Math.min(req.masse, 60) * 1.4;
  req.zerbrechen({ x: richtung.x * s, y: Math.abs(richtung.y) * s * 0.3 + s * 0.6, z: richtung.z * s }, punkt);
  info();
}

// --- Knöpfe ---
let drehen = !!TEIL && !TEST, psx = null;
const knopf = (id, an) => $(id).setAttribute('aria-pressed', String(an));
$('#neu').addEventListener('click', () => { seed = (seed % 9973) + 1; aufbauen(); melde(`Seed ${seed}`); });
$('#dreh').addEventListener('click', () => knopf('#dreh', drehen = !drehen));
$('#psx').addEventListener('click', () => schaltePsx(!(psx?.an)));
knopf('#dreh', drehen);
function schaltePsx(an) {
  if (an && !psx) { psx = createPsx({ zeilen: 240 }); psx.wendeAn(szene); }
  psx?.setze({ an });
  knopf('#psx', an);
  groesse();
}

function info() {
  const ganz = teile.filter((t) => !t.req.kaputt), d = teile.map((t) => t.req.dreiecke);
  $('#info').textContent = `${teile.length} Teile · je ${Math.min(...d)}–${Math.max(...d)} Dreiecke · ${ganz.length} heil · ` +
    `Bild: ${renderer.info.render.triangles} Dreiecke, ${renderer.info.render.calls} Draw-Calls · Seed ${seed}`;
}
function groesse() {
  kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix();
  if (psx?.an) psx.aufloesung(renderer, innerWidth, innerHeight, { pixelRatio: 1 });
  else { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', groesse);

const _p = new THREE.Vector3();
const uhr = new THREE.Clock();
let infoZeit = 0;
function bild() {
  const dt = Math.min(uhr.getDelta(), 0.05);
  steuerung.update();
  for (const t of teile) {
    if (drehen) t.req.gruppe.rotation.y += dt * 0.5;
    t.req.schritt(dt, 0);
    _p.copy(t.req.gruppe.position).setY(t.oben).project(kamera);
    const sicht = !t.req.kaputt && _p.z < 1 && Math.abs(_p.x) < 1.1 && Math.abs(_p.y) < 1.1;
    t.schild.style.display = sicht ? '' : 'none';
    if (sicht) t.schild.style.transform = `translate(${(_p.x + 1) / 2 * innerWidth}px, ${(1 - _p.y) / 2 * innerHeight - 18}px) translate(-50%, 0)`;
  }
  if (psx) psx.update(dt, szene);
  renderer.render(szene, kamera);
  if ((meldungZeit -= dt) <= 0) meldung.style.opacity = 0;
  if ((infoZeit -= dt) <= 0) { info(); infoZeit = 0.5; }
}

groesse();
aufbauen();
if (q.get('psx') === '1') schaltePsx(true);
if (q.get('bruch')) for (const name of q.get('bruch').split(',')) {
  const t = teile.find((x) => x.req.name === name);
  if (t) zerbrich(t.req, new THREE.Vector3(0.3, -0.2, -1).normalize(), t.req.gruppe.position);
}
renderer.setAnimationLoop(bild);
