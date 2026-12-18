// Zauberwerkstatt: Runen-Baukasten (Form × Element × Verstärker), Fortschritt mit Wahl, Zauber wirken auf Wasser, Sand, Feuer, Eis.
// ?test=1 (kein Speichern, fester Seed) · ?alles=1 (alles frei) · ?demo=1|frost|erde|feuer (spielt Kombinationen ab) · ?ort=uebersicht|becken|sand
import * as THREE from 'three';
import { createElementReaktionen } from '../../../engine/gameplay/element-reaktionen.js';
import { berechne } from '../../../engine/gameplay/runen-zauber.js';
import { createRunenFortschritt } from '../../../engine/gameplay/runen-fortschritt.js';
import { createRunenWirkung } from '../../../engine/gameplay/runen-wirkung.js';
import { createRunenEffekte } from '../../../engine/render/runen-effekte.js';
import { createPsx } from '../../../engine/render/psx.js';
import { hash2 } from '../../../engine/core/rng.js';
import { createErsatzSimulation } from './ersatz-simulation.js';
import { createWeltAnsicht } from './welt-ansicht.js';
import { createZiele } from './ziele.js';
import { createRunenUi } from './ui.js';

const Q = new URLSearchParams(location.search);
const TEST = Q.has('test'), DEMO = Q.get('demo'), ALLES = Q.has('alles') || !!DEMO, SEED = +(Q.get('seed') || 7);
const SPEICHER = 'zauberwerkstatt-v1', speichern = !TEST && !DEMO && !Q.has('alles');

// ---------- Welt: Becken links, Sandhügel rechts, Gras dazwischen ----------
const BECKEN = { x: -5, z: -2, r: 4.6 }, HUEGEL = { x: 6, z: -3 };
const glatt = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const boden = (x, z) => -1.1 * (1 - glatt(2.2, BECKEN.r, Math.hypot(x - BECKEN.x, z - BECKEN.z))) + 0.06 * (hash2(Math.floor(x), Math.floor(z), 3) - 0.5);
const sand = (x, z) => { const d = Math.hypot(x - HUEGEL.x, z - HUEGEL.z); return 1.5 * Math.max(0, 1 - (d / 4.6) ** 2) ** 1.2 + 0.3 * (1 - glatt(5.5, 7, d)); };
const sim = createErsatzSimulation({
  boden, sand, seed: SEED,
  wasserSpiegel: (x, z) => (Math.hypot(x - BECKEN.x, z - BECKEN.z) < BECKEN.r + 0.3 ? -0.05 : -9),
  brennstoff: (x, z) => (sand(x, z) > 0.03 || Math.hypot(x - BECKEN.x, z - BECKEN.z) < BECKEN.r + 0.4 ? 0 : 0.25 + 0.35 * hash2(Math.floor(x / 2), Math.floor(z / 2), 9)),
});

// ---------- Bild ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const szene = new THREE.Scene();
szene.background = new THREE.Color(0x8fa9c0); szene.fog = new THREE.Fog(0x8fa9c0, 30, 75);
szene.add(new THREE.HemisphereLight(0xcfe0ff, 0x4a5a32, 1.3));
const sonne = new THREE.DirectionalLight(0xfff0d8, 1.6); sonne.position.set(-10, 9, 3); szene.add(sonne);
const kamera = new THREE.PerspectiveCamera(55, 1, 0.1, 160);
const welt = createWeltAnsicht(sim);
szene.add(welt.gruppe);

// Zaubernder: Robe, Kopf, Hut, Stab mit leuchtender Spitze (wenige Dreiecke)
const zauberer = new THREE.Group();
{
  const m = (geo, c, y) => { const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c, flatShading: true })); o.position.y = y; zauberer.add(o); return o; };
  m(new THREE.ConeGeometry(0.42, 1.35, 7), 0x2c3d6e, 0.67);
  m(new THREE.SphereGeometry(0.19, 7, 5), 0xd9b08c, 1.5);
  m(new THREE.ConeGeometry(0.28, 0.6, 7), 0x23305a, 1.85);
  const stab = m(new THREE.CylinderGeometry(0.03, 0.035, 1.8, 4), 0x5a3e22, 0.9); stab.position.x = 0.42;
  const spitze = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ color: 0xffffff })); spitze.position.set(0.42, 1.85, 0); zauberer.add(spitze);
  zauberer.userData.spitze = spitze;
}
szene.add(zauberer);
const caster = { x: 0, y: 0, z: 6 };

const fortschritt = createRunenFortschritt({ seed: SEED, startElement: 'feuer', alles: ALLES });
let entdeckt = new Set();
if (speichern) try { const s = JSON.parse(localStorage.getItem(SPEICHER)); if (s) { fortschritt.lade(s.fortschritt); entdeckt = new Set(s.entdeckt || []); } } catch { /* frischer Start */ }
const sichere = () => { if (speichern) localStorage.setItem(SPEICHER, JSON.stringify({ fortschritt: fortschritt.zustand(), entdeckt: [...entdeckt] })); };

let ui;
const ziele = createZiele(szene, sim, [
  ['puppe', -0.8, -5.5], ['puppe', 1.6, -8], ['puppe', -3.8, -8.6], ['puppe', 6.2, 0.4], ['puppe', -9.8, -2.2],
  ['kiste', 2.4, 0.8], ['kiste', 3.4, 1.3], ['kiste', 0.4, 2.2], ['stein', -7.5, 4.2],
], { beiZerstoert: (z) => { fortschritt.gibSplitter(1); ui?.toast(`${z.art === 'puppe' ? 'Strohpuppe' : z.art === 'kiste' ? 'Kiste' : 'Stein'} zerstört  +1 ◆`, 0xffd77a); ui?.aktualisiere(); sichere(); } });

const psx = createPsx({ raster: 0, zeilen: 360, farbtiefe: 6, dither: 0.6, kontrast: 1.06, saettigung: 1.12 });
psx.wendeAn(szene);                       // nur Welt + Figuren; Effekte kommen danach und bleiben ungepatcht (additive Karten)

const reaktionen = createElementReaktionen();
const wirkung = createRunenWirkung({ simulation: sim, reaktionen, ziele: () => ziele.aktive });
const effekte = createRunenEffekte({ seed: SEED });
szene.add(effekte.gruppe);

// ---------- Ansichten ----------
const ORTE = {
  uebersicht: { caster: [0, 6], kamera: [0, 17, 20], blick: [0, -0.5, -2.5] },
  becken: { caster: [-1.2, 3.4], kamera: [0.5, 11, 10.5], blick: [-4.5, -0.5, -3] },
  sand: { caster: [2.8, 2.4], kamera: [0.5, 6.5, 8.5], blick: [5.5, 0.2, -3] },
};
let ort = ORTE[Q.get('ort')] ? Q.get('ort') : 'uebersicht';
function setzeOrt(name) {
  ort = name; const o = ORTE[name];
  caster.x = o.caster[0]; caster.z = o.caster[1];
  kamera.position.set(...o.kamera); kamera.lookAt(...o.blick);
}

// ---------- Spielwerte ----------
const MANA_MAX = 100, MANA_REGEN = 9;
let mana = MANA_MAX, abkling = 0, abklingVoll = 1, strahl = null;
ui = createRunenUi({ fortschritt, beiWahl: sichere, beiAenderung: (w) => { zauberer.userData.spitze.material.color.setHex(w.farbe); } });
document.getElementById('mehrSplitter').onclick = () => { fortschritt.gibSplitter(3); ui.aktualisiere(); sichere(); };
document.getElementById('ansicht').onclick = () => { const n = Object.keys(ORTE); setzeOrt(n[(n.indexOf(ort) + 1) % n.length]); };

function wirke(nach, werte = ui.werte, frei = false) {
  if (!frei) {
    if (abkling > 0) { ui.toast(`Noch ${abkling.toFixed(1)} s`, 0xaaaaaa); return null; }
    if (mana < werte.kosten) { ui.toast('Zu wenig Mana', 0x6fb3ff); return null; }
    mana -= werte.kosten; abkling = abklingVoll = werte.abkling;
  }
  const von = werte.art === 'aura' ? caster : { ...caster };
  zauberer.rotation.y = Math.atan2(nach.x - caster.x, nach.z - caster.z);
  return wirkung.wirke(werte, { von, nach });
}

// ---------- Zielen: Tippen = wirken, Ziehen = zielen (beim Loslassen wirken), Strahl folgt dem Finger ----------
const strahlen = new THREE.Raycaster(), ndc = new THREE.Vector2(), marke = document.getElementById('ziel');
function punktUnter(px, py) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
  strahlen.setFromCamera(ndc, kamera);
  const t = strahlen.intersectObjects([welt.gelaende, welt.wasser, ...ziele.aktive.map((z) => z.g)], true)[0];
  if (!t) return null;
  return { x: t.point.x, y: sim.bodenHoehe(t.point.x, t.point.z), z: t.point.z };
}
let zeiger = null;
canvas.addEventListener('pointerdown', (e) => {
  zeiger = { x: e.clientX, y: e.clientY, zieht: false };
  if (ui.werte.art === 'strahl') { const p = punktUnter(e.clientX, e.clientY); if (p) strahl = wirke(p); }
});
canvas.addEventListener('pointermove', (e) => {
  if (!zeiger) return;
  if (Math.hypot(e.clientX - zeiger.x, e.clientY - zeiger.y) > 10) zeiger.zieht = true;
  if (zeiger.zieht) { marke.style.display = 'block'; marke.style.left = e.clientX + 'px'; marke.style.top = e.clientY + 'px'; marke.style.borderColor = '#' + ui.werte.farbe.toString(16).padStart(6, '0'); }
  if (strahl) { const p = punktUnter(e.clientX, e.clientY); if (p) wirkung.halte(strahl, p); }
});
const los = (e) => {
  if (!zeiger) return;
  marke.style.display = 'none';
  if (!strahl) { const p = punktUnter(e.clientX, e.clientY); if (p) wirke(p); }
  zeiger = null; strahl = null;
};
canvas.addEventListener('pointerup', los);
canvas.addEventListener('pointercancel', () => { zeiger = null; strahl = null; marke.style.display = 'none'; });

// ---------- Demo: spielt Kombinationen ab (für Bilder) ----------
const R = (form, element, ...verstaerker) => ({ form, element, verstaerker });
const DEMOS = {
  frost: { ort: 'becken', schritte: [[0.4, R('welle', 'frost', 'groesse'), [-5, -2.5]]] },
  erde: { ort: 'sand', schritte: [[0.4, R('wand', 'erde', 'groesse'), [6, -1.6]], [1.8, R('kugel', 'erde'), [4.2, -5.5]]] },
  feuer: { ort: 'becken', schritte: [[0.4, R('welle', 'frost', 'groesse'), [-5, -2.5]], [2.2, R('kugel', 'feuer', 'groesse'), [-5, -2]], [3.6, R('bolzen', 'feuer', 'mehrfach'), [-0.8, -5.5]]] },
  1: { ort: 'uebersicht', schleife: 26, schritte: [
    [0.4, R('welle', 'frost', 'groesse'), [-5, -2.5]], [1.6, R('wand', 'erde', 'groesse'), [6, -1.6]],
    [2.8, R('bolzen', 'feuer', 'mehrfach'), [0, -7]], [4.2, R('welle', 'luft'), [0.5, -6]],
    [7, R('kugel', 'feuer', 'groesse'), [-5, -2]], [9.5, R('kugel', 'wasser', 'groesse'), [0, -6.5]],
    [12, R('strahl', 'frost'), [-0.8, -5.5]], [14.5, R('wand', 'feuer'), [2.8, -1]], [17, R('kugel', 'erde', 'verzoegerung'), [3, 1]],
    [20, R('welle', 'wasser', 'groesse'), [2.5, 0]], [22.5, R('aura', 'luft', 'dauer'), [0, 0]],
  ] },
};
const demo = DEMOS[DEMO] || null;
let demoZeit = 0, demoIndex = 0;
setzeOrt(demo ? demo.ort : ort);
if (Q.get('ort')) setzeOrt(Q.get('ort'));
function demoSchritt(dt) {
  if (!demo) return;
  demoZeit += dt;
  while (demoIndex < demo.schritte.length && demo.schritte[demoIndex][0] <= demoZeit) {
    const [, rez, [x, z]] = demo.schritte[demoIndex++];
    ui.setzeRezept(rez);
    wirke({ x, y: sim.bodenHoehe(x, z), z }, berechne(rez), true);
  }
  if (demo.schleife && demoZeit > demo.schleife) { demoZeit = 0; demoIndex = 0; }
}

// ---------- Schleife ----------
function groesse() {
  const w = innerWidth, h = innerHeight;
  kamera.aspect = w / h; kamera.fov = w < h ? 68 : 50;
  if (w < h) kamera.setViewOffset(w, h, 0, h * 0.13, w, h); else kamera.clearViewOffset();   // Hochformat: Bild über die Runen-Leiste schieben
  kamera.updateProjectionMatrix();
  psx.aufloesung(renderer, w, h);
}
addEventListener('resize', groesse); groesse();

let alt = performance.now(), zeit = 0, toastSperre = 0;
function bild(jetzt) {
  const dt = Math.min(0.05, (jetzt - alt) / 1000); alt = jetzt; zeit += dt;
  demoSchritt(dt);
  mana = Math.min(MANA_MAX, mana + MANA_REGEN * dt); abkling = Math.max(0, abkling - dt);
  ui.mana(mana, MANA_MAX, abkling / abklingVoll);
  sim.schritt(dt);
  toastSperre -= dt;
  for (const e of wirkung.update(dt)) {
    effekte.zeige(e);
    if (e.art === 'reaktion') {
      if (toastSperre <= 0) { ui.toast(e.text, e.farbe); toastSperre = 0.6; }
      if (!entdeckt.has(e.name) && !ALLES) { entdeckt.add(e.name); fortschritt.gibSplitter(2); ui.toast(`Neue Reaktion: ${e.text}  +2 ◆`, 0xffd77a); toastSperre = 1.2; ui.aktualisiere(); sichere(); }
    }
  }
  zauberer.position.set(caster.x, sim.festHoehe(caster.x, caster.z), caster.z); caster.y = zauberer.position.y;
  zauberer.userData.spitze.rotation.y = zeit * 3;
  ziele.update(dt, reaktionen);
  for (const z of ziele.brennende(reaktionen)) if (Math.random() < dt * 8) effekte.fx.funken({ x: z.pos.x, y: z.pos.y + 1.2, z: z.pos.z }, { farbe: 0xff8a2a, anzahl: 2, tempo: 0.8, dauer: 0.7, groesse: 0.9, schwerkraft: -3, streuung: 0.3 });
  welt.update(dt, zeit);
  effekte.update(dt, { hoehePx: renderer.domElement.height });
  renderer.render(szene, kamera);
  requestAnimationFrame(bild);
}
requestAnimationFrame(bild);
window.__zauberwerkstatt = { sim, wirkung, fortschritt, ziele, ui, wirke, berechne };
