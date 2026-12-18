// Physik-Spielplatz: Wasser schöpfen und rübergießen, Pfütze trocknet, Eimer durch Sand ziehen, Rutsche.
// URL: ?test=1 (sofort), ?ort=wanne|sand|rutsche|pfuetze, ?demo=giessen|ziehen|rutsche (&halt=Sek.), ?pr=1 (Pixelfaktor).
import * as THREE from 'three';
import { createWelt, WANNE } from './welt.js';
import { createAnsicht } from './ansicht.js';
import { createSteuerung } from './steuerung.js';
import { createDemo } from './demo.js';

const q = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const GRAD = Math.PI / 180;

const leinwand = $('c');
const renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, +(q.get('pr') || 1)));   // grobe Pixel wie auf der PS2
renderer.localClippingEnabled = true;
const szene = new THREE.Scene();
szene.background = new THREE.Color(0x9cc6e2);
szene.fog = new THREE.Fog(0x9cc6e2, 12, 34);
szene.add(new THREE.HemisphereLight(0xe4f0ff, 0x6b5a40, 0.9));
const sonne = new THREE.DirectionalLight(0xfff0d6, 2.3);   // flach von der Seite: Mulden und Wälle werfen Licht/Schatten
sonne.position.set(-3, 3.5, -2.5);
szene.add(sonne);
const kamera = new THREE.PerspectiveCamera(55, 1, 0.05, 80);

const welt = createWelt({ seed: 7 });
const ansicht = createAnsicht(szene, welt);
const [A, B] = welt.eimer;
const soll = { kipp: 0 };

// Startaufstellung je Ort.
const ORTE = {
  wanne: { a: [-1.6, 0.5, 0.5], b: [-0.55, 0.5], kamera: [-1.1, 0.2, 0.5, 0.12, 0.5, 2.9] },
  sand: { a: [1.2, -1.0, 0.3], b: [0.2, 0.3], kamera: [2.0, 0.15, -1.3, 0.25, 0.75, 3.2] },
  rutsche: { a: [-3.4, -2.58, 1.32], b: [-2.6, 0.4], kamera: [-3.1, 0.6, -1.3, 1.05, 0.38, 3.6], wasser: 7 },
  pfuetze: { a: [0.9, 2.3, 0.4], b: [-0.2, 2.9], kamera: [0.0, 0.05, 2.6, 0.3, 0.8, 3.0], pfuetze: 8 },
};
const ortName = q.get('ort') || ({ giessen: 'wanne', ziehen: 'sand', rutsche: 'rutsche' })[q.get('demo')] || 'wanne';
const ort = ORTE[ortName] || ORTE.wanne;
A.x = A.ziel.x = ort.a[0]; A.z = A.ziel.z = ort.a[1]; A.hoehe = ort.a[2];
B.x = B.ziel.x = ort.b[0]; B.z = B.ziel.z = ort.b[1];
if (ort.wasser) A.g.wasser = ort.wasser;
if (ort.pfuetze) for (let i = 0; i < 40; i++) welt.wasser.wasserHinzu(0.3 + Math.cos(i) * 0.15, 2.6 + Math.sin(i * 1.7) * 0.15, ort.pfuetze / 40);
A.gier = ortName === 'rutsche' ? Math.PI : Math.PI / 2;

const steuerung = createSteuerung({ leinwand, kamera, welt, bedienung: {
  greifen, drehen,
  zeitraffer, hoehe: d => setzeHoehe(gehalten()?.hoehe + d), kippen: d => setzeKipp(soll.kipp + d),
  beruehrt: () => { $('hinweis').style.opacity = 0; },
} });
const o = steuerung.orbit;
[o.ziel.x, o.ziel.y, o.ziel.z, o.gier, o.neigung, o.abstand] = ort.kamera;
o.folgen = !q.get('demo');

const gehalten = () => welt.eimer.find(e => e.gehalten);
let zuletzt = A;
function greifen() {
  const e = gehalten();
  if (e) { e.gehalten = false; zuletzt = e; soll.kipp = 0; }
  else {
    const neu = welt.eimer.find(x => x !== zuletzt) || A;
    neu.gehalten = true; neu.ziel.x = neu.x; neu.ziel.z = neu.z; neu.hoehe = 0.3;
  }
  syncRegler();
}
function drehen(s) { const e = gehalten(); if (e) e.gier += s * Math.PI / 4; }
function zeitraffer() { welt.zeit.zeitraffer = welt.zeit.zeitraffer > 1 ? 1 : 120; syncRegler(); }
function setzeHoehe(v) { const e = gehalten(); if (e && Number.isFinite(v)) e.hoehe = Math.max(-0.14, Math.min(1.6, v)); syncRegler(); }
function setzeKipp(v) { soll.kipp = Math.max(0, Math.min(150 * GRAD, v)); syncRegler(); }
function syncRegler() {
  const e = gehalten();
  $('kipp').value = Math.round(soll.kipp / GRAD); $('kippW').textContent = Math.round(soll.kipp / GRAD) + '°';
  if (e) { $('hoehe').value = Math.round(e.hoehe * 100); $('hoeheW').textContent = Math.round(e.hoehe * 100) + ' cm'; }
  $('greifen').textContent = e ? `${e.name} abstellen` : `${welt.eimer.find(x => x !== zuletzt).name} greifen`;
  $('raffer').textContent = welt.zeit.zeitraffer > 1 ? 'Zeit ×120' : 'Zeit ×1';
  $('raffer').classList.toggle('an', welt.zeit.zeitraffer > 1);
}
$('kipp').addEventListener('input', ev => setzeKipp(ev.target.value * GRAD));
$('hoehe').addEventListener('input', ev => setzeHoehe(ev.target.value / 100));
$('greifen').addEventListener('click', greifen);
$('drehen').addEventListener('click', () => drehen(1));
$('raffer').addEventListener('click', zeitraffer);
$('neu').addEventListener('click', () => location.reload());
syncRegler();
if (q.get('test')) setTimeout(() => { $('hinweis').style.opacity = 0; }, 2500);

const demo = createDemo(q.get('demo'));

function groesse() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  kamera.aspect = w / h;
  kamera.fov = w < h ? 62 : 50;
  kamera.updateProjectionMatrix();
}
addEventListener('resize', groesse);
groesse();

// Anzeige oben: Füllstand je Eimer, Pfütze, Spielzeit, ms/Bild.
let anzeigeRest = 0, msPhysik = 0, msBild = 0;
function anzeige() {
  for (const e of welt.eimer) {
    const el = $('e' + e.name), k = e.g.kapazitaet, [w, s] = el.querySelectorAll('i');
    w.style.width = Math.min(100, e.g.wasser / k * 100) + '%'; s.style.width = Math.min(100, e.g.sand / k * 100) + '%';
    el.querySelector('.zahl').textContent = `${e.g.wasser.toFixed(1)} l` + (e.g.sand > 0.05 ? ` · ${e.g.sand.toFixed(1)} Sand` : '');
    el.classList.toggle('aktiv', e.gehalten);
  }
  $('pf').textContent = welt.wasser.gesamtLiter().toFixed(1) + ' l';
  const t = welt.zeit.spielSek, hh = Math.floor(t / 3600) % 24, mm = Math.floor(t / 60) % 60;
  $('uhr').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  $('dbg').textContent = `Physik ${msPhysik.toFixed(1)} ms · Bild ${msBild.toFixed(1)} ms · ${welt.strahl.aktive} T.`;
}

let alt = performance.now();
function bild(jetzt) {
  const dt = Math.min(0.05, (jetzt - alt) / 1000);
  alt = jetzt;
  const t0 = performance.now();
  const halt = +q.get('halt') || 0;          // ?halt=9 friert die Demo bei 9 s ein (für Standbilder)
  if (demo && halt && demo.zeit >= halt) { renderer.render(szene, kamera); requestAnimationFrame(bild); return; }
  if (demo) {
    const d = demo.schritt(dt), e = A;
    e.ziel.x = d.x; e.ziel.z = d.z; e.hoehe = d.hoehe; e.gier = d.gier; soll.kipp = d.kipp * GRAD;
  }
  // Kippen folgt dem Regler mit begrenzter Drehgeschwindigkeit (Hand, kein Sprung).
  const e = gehalten();
  if (e) e.kipp += Math.max(-3 * dt, Math.min(3 * dt, soll.kipp - e.kipp));
  const teile = dt > 0.022 ? 2 : 1;
  for (let i = 0; i < teile; i++) welt.schritt(dt / teile);
  const t1 = performance.now();
  ansicht.update(dt);
  steuerung.update(dt);
  renderer.render(szene, kamera);
  const t2 = performance.now();
  msPhysik += (t1 - t0 - msPhysik) * 0.1; msBild += (t2 - t0 - msBild) * 0.1;
  anzeigeRest -= dt;
  if (anzeigeRest <= 0) { anzeigeRest = 0.2; anzeige(); }
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);
window.__physikplatz = { welt, WANNE };
