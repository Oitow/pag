// Klingenprobe – Labor für den Klingen-Kampf: Abprallen, Steckenbleiben, Schneiden, Abtrennen.
// Wischen = Schlagrichtung, Tempo der Geste = Wucht. Desktop: Maus ziehen oder Pfeiltasten (Umschalt = fest, F = flach).
// ?test=1 (ohne Hinweis) · ?ort=stroh|holz|stein|ruestung|gegner · ?demo=1 (automatische Schläge) · ?stopp=N&nach=s (Bild anhalten)
import * as THREE from 'three';
import { createKlinge } from '../../../engine/gameplay/klinge-treffer.js';
import { KLINGE_MATERIAL } from '../../../engine/gameplay/klinge-material.js';
import { createAusdauer } from '../../../engine/gameplay/ausdauer.js';
import { createTeilePool } from '../../../engine/render/klinge-teile.js';
import { createFunken } from '../../../engine/render/klinge-funken.js';
import { createPsx } from '../../../engine/render/psx.js';
import { rng } from '../../../engine/core/rng.js';
import { strohpuppe, holzpfahl, steinblock, aktualisiereKapseln } from './ziele.js';
import { ruestungspuppe, gliedergegner } from './figuren.js';
import { createSchwung } from './schwung.js';
import { baueSchwert, createKerben, createKlang } from './ansicht.js';
import { DEMO } from './demo.js';
import { mat } from './texturen.js';

const Q = new URLSearchParams(location.search);
const TEST = Q.has('test'), DEMO_AN = Q.get('demo') === '1';
const STOPP = +Q.get('stopp') || 0, NACH = Q.has('nach') ? +Q.get('nach') : 0.07;
const ORTE = ['stroh', 'holz', 'stein', 'ruestung', 'gegner'];
const ZIEL_Z = -0.95, ABSTAND = 4;

// ---------- Bühne ----------
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
const szene = new THREE.Scene();
szene.background = new THREE.Color(0x9cb4c8);
szene.fog = new THREE.Fog(0x9cb4c8, 6, 22);
const kamera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
szene.add(new THREE.HemisphereLight(0xdfe8f0, 0x5a4a38, 1.5));
const sonne = new THREE.DirectionalLight(0xfff0d8, 2.0);
sonne.position.set(-3, 6, 4);
szene.add(sonne);
const boden = new THREE.Mesh(new THREE.PlaneGeometry(60, 24).rotateX(-Math.PI / 2), mat('erde', { wdh: [60, 24] }));
boden.position.set(8, 0, -4);
szene.add(boden);
const psx = createPsx({ raster: 0, farbtiefe: 6, dither: 0.5, zeilen: 420, kontrast: 1.06, saettigung: 0.95 });

// ---------- Systeme ----------
const r = rng(4242);
const pool = createTeilePool({ szene, max: 30 });
const funken = createFunken({ szene, seed: 9 });
const deckelMats = {};
const deckel = (name) => deckelMats[name] || (deckelMats[name] = name === 'stroh' ? mat('strohDeckel') : name === 'holz' ? mat('holzRinge')
  : name === 'fleisch' ? mat('wunde') : new THREE.MeshLambertMaterial({ color: KLINGE_MATERIAL[name]?.deckel ?? 0x888888, flatShading: true }));
const ctx = { szene, pool, funken, r, deckel };
const bauer = { stroh: strohpuppe, holz: holzpfahl, stein: steinblock, ruestung: ruestungspuppe, gegner: gliedergegner };
const ziele = ORTE.map((id, i) => bauer[id](ctx, i * ABSTAND, ZIEL_Z));
for (const z of ziele) szene.add(z.root);

const klinge = createKlinge({ waffe: 'schwert' });
const schwung = createSchwung(kamera);
const schwert = baueSchwert(); szene.add(schwert);
const kerben = createKerben(szene);
const klang = createKlang();
const ausdauer = createAusdauer({ max: 100, erholung: 22, verzoegerung: 0.8,
  kosten: { schlag: { art: 'einmal', menge: 9, sperrbar: false }, abprall: { art: 'einmal', menge: 14, sperrbar: false } } });

let ortIndex = Math.max(0, ORTE.indexOf(Q.get('ort') || 'stroh'));
const kamPos = new THREE.Vector3(), kamZiel = new THREE.Vector3(), wackel = new THREE.Vector3();
let wackeln = 0, stopp = 0, angehalten = false, trefferZahl = 0, stoppIn = -1;
const verlauf = [];
window.__klinge = { verlauf, pool, funken };

function ortSetzen(i, sofort = false) {
  ortIndex = (i + ORTE.length) % ORTE.length;
  const z = ziele[ortIndex];
  kamPos.set(z.root.position.x, 1.62, 0.4);
  kamZiel.copy(z.blick).add(z.root.position);
  if (sofort) { kamera.position.copy(kamPos); kamera.lookAt(kamZiel); }
  document.querySelectorAll('[data-ort]').forEach((b) => b.classList.toggle('an', b.dataset.ort === ORTE[ortIndex]));
  document.getElementById('zielName').textContent = z.name;
}

function neuAufbauen() {
  const i = ortIndex;
  const alt = ziele[i];
  szene.remove(alt.root);
  ziele[i] = bauer[ORTE[i]](ctx, i * ABSTAND, ZIEL_Z);
  szene.add(ziele[i].root);
  pool.leere(); kerben.leere();
  if (klinge.steckt) { klinge.herausziehen(); schwung.ziehen(); }
  psx.wendeAn(szene);
}

// ---------- Schlag ----------
const strahl = new THREE.Raycaster(), ebene = new THREE.Plane(new THREE.Vector3(0, 0, 1), -ZIEL_Z), P = new THREE.Vector3();
let flach = false, beruehrt = false;               // vibrieren erst nach einer Berührung (Browser-Regel)
const ruettle = (m) => { if (beruehrt) try { navigator.vibrate?.(m); } catch {} };

function schlage(richtung2, ziel, kraft, opts = {}) {
  if (klinge.steckt) { ziehe(); return; }
  const muede = ausdauer.erschoepft;
  const ok = schwung.starte(richtung2, ziel, muede ? kraft * 0.4 : kraft, { flach: opts.flach ?? flach });
  verlauf.push({ schlag: ORTE[ortIndex], ok, phase: schwung.phase });
  if (!ok) return;
  ausdauer.zahle('schlag', 0.5 + kraft);
  klinge.neuerSchwung();
  klinge.setzePose(schwung.aus.griff, schwung.aus.spitze, schwung.aus.schneide);
  klang.wusch(kraft);
}

function ziehe() {
  if (!klinge.steckt) return;
  const p = klinge.steckt.punkt;
  klinge.herausziehen(); schwung.ziehen();
  funken.spruehe('splitter', p, { x: 0, y: 0.3, z: 1 }, 0.6);
  klang.treffer('holz', 0.4);
  zeige('Herausgezogen', 'Klinge ist wieder frei.');
}

/** Bildschirm-Wischer → Schlag. Punkt in Pixeln (Mitte der Geste), Richtung normiert, Tempo in Bildschirmhöhen je Sekunde. */
function wischSchlag(mitteX, mitteY, dx, dy, tempo) {
  const nx = (mitteX / innerWidth) * 2 - 1, ny = -(mitteY / innerHeight) * 2 + 1;
  strahl.setFromCamera({ x: nx, y: ny }, kamera);
  if (!strahl.ray.intersectPlane(ebene, P)) P.copy(kamera.position).addScaledVector(strahl.ray.direction, 1.4);
  const l = Math.hypot(dx, dy) || 1;
  schlage({ x: dx / l, y: dy / l }, P, Math.max(0, Math.min(1, (tempo - 0.6) / 2.6)));
}

// ---------- Treffer-Rückmeldung ----------
const NAMEN = { abprall: 'Abprall', schnitt: 'Schnitt', abtrennung: 'Abgetrennt', stecken: 'Steckt fest' };
function zeige(titel, text) {
  document.getElementById('ergTitel').textContent = titel;
  document.getElementById('ergText').textContent = text;
}

function rueckmeldung(e, dt) {
  trefferZahl++;
  verlauf.push({ art: e.art, ziel: e.ziel, teil: e.teil, material: e.material, wucht: +e.wucht.toFixed(1) });
  if (STOPP && trefferZahl === STOPP) stoppIn = NACH;
  const st = e.wucht / 12;
  stopp = 0.04 + 0.04 * Math.min(1, e.wucht / 18);              // Treffer-Stopp 40–80 ms
  funken.spruehe(e.partikel, e.punkt, e.normale, st * (e.art === 'abtrennung' ? 1.6 : 1), e.richtung);
  if (e.art === 'abprall' && e.funken) funken.spruehe('staub', e.punkt, e.normale, 0.5);
  klang.treffer(e.klang, Math.min(1, st), e.art);
  if (e.art === 'abprall') {
    wackeln = 0.035 + 0.03 * Math.min(1, st);
    ausdauer.zahle('abprall', 0.5 + Math.min(1, st));
    ruettle(e.funken ? 40 : 20);
  } else {
    wackeln = e.art === 'abtrennung' ? 0.03 : 0.015;
    ruettle(e.art === 'abtrennung' ? [20, 30, 25] : 15);
    if (e.art !== 'abtrennung') kerben.setze(e, ziele.find((z) => z.id === e.ziel)?.kapseln[e.kapsel]?.raum);
  }
  schwung.reagiere(e, dt);
  const z = ziele.find((x) => x.id === e.ziel);
  const teil = e.teil ? e.teil.replace('_', ' ') : '';
  const zusatz = e.art === 'abprall' ? ` · Rückstoß ${Math.round(e.rueckstoss * 100)} %${e.qualitaet < 0.4 ? ' · flach getroffen' : ''}`
    : e.art === 'stecken' ? ' · tippen = herausziehen' : ` · Tiefe ${Math.round(e.tiefe * 100)} cm`;
  zeige(NAMEN[e.art], `${z?.name ?? ''} ${teil} · ${e.material}${e.ruestung ? ' (Rüstung)' : ''} · Wucht ${e.wucht.toFixed(1)}${zusatz}`);
}

// ---------- Eingabe ----------
let zug = null;
canvas.addEventListener('pointerdown', (ev) => { beruehrt = true; zug = { x: ev.clientX, y: ev.clientY, t: performance.now(), id: ev.pointerId }; klang.wecke(); });
addEventListener('pointerup', (ev) => {
  if (!zug || ev.pointerId !== zug.id) return;
  const dx = ev.clientX - zug.x, dy = ev.clientY - zug.y, l = Math.hypot(dx, dy), dt = Math.max(0.03, (performance.now() - zug.t) / 1000);
  const z = zug; zug = null;
  if (l < 24) { ziehe(); return; }                                // Tippen: aus dem Holz ziehen
  wischSchlag(z.x + dx / 2, z.y + dy / 2, dx, dy, l / innerHeight / dt);
});
addEventListener('pointercancel', () => { zug = null; });
const TASTEN = { ArrowLeft: [-1, 0.15], ArrowRight: [1, 0.15], ArrowDown: [0.1, 1], ArrowUp: [-0.1, -1], a: [-1, 0.15], d: [1, 0.15], s: [0.1, 1], w: [-0.1, -1] };
addEventListener('keydown', (ev) => {
  klang.wecke();
  if (ev.key === 'f' || ev.key === 'F') { setzeFlach(!flach); return; }
  if (ev.key === ' ') { ziehe(); return; }
  const t = TASTEN[ev.key] || TASTEN[ev.key.toLowerCase?.()];
  if (!t) return;
  const z = ziele[ortIndex];
  schlage({ x: t[0], y: t[1] }, P.copy(z.blick).add(z.root.position), ev.shiftKey ? 1 : 0.55);
});
function setzeFlach(an) { flach = an; document.getElementById('flach').classList.toggle('an', flach); }
document.querySelectorAll('[data-ort]').forEach((b) => b.addEventListener('click', () => ortSetzen(ORTE.indexOf(b.dataset.ort))));
document.getElementById('neu').addEventListener('click', neuAufbauen);
document.getElementById('flach').addEventListener('click', () => setzeFlach(!flach));
if (TEST) document.getElementById('hinweis').hidden = true;

// ---------- Demo ----------
const demo = { schritte: [], i: 0, warte: 1.0 };
if (DEMO_AN) {
  const nur = Q.get('ort');
  for (const id of ORTE) if (!nur || nur === id) for (const s of DEMO[id]) demo.schritte.push({ ...s, ort: id });
}
function demoSchritt(dt) {
  if (!demo.schritte.length || (demo.warte -= dt) > 0) return;
  if (demo.i >= demo.schritte.length) {                          // Runde vorbei: alles neu aufbauen, von vorn
    const jetzt = ortIndex;
    for (let i = 0; i < ORTE.length; i++) { ortIndex = i; neuAufbauen(); }
    ortIndex = jetzt; demo.i = 0; demo.warte = 1.2; return;
  }
  const s = demo.schritte[demo.i];
  const oi = ORTE.indexOf(s.ort);
  if (oi !== ortIndex) { ortSetzen(oi); demo.warte = 0.8; return; }   // erst hingehen, dann schlagen
  const z = ziele[oi];
  if (s.ziehen) ziehe();
  else schlage({ x: s.s[0], y: s.s[1] }, P.set(...s.p).add(z.root.position), s.kraft, { flach: !!s.flach });
  demo.i++; demo.warte = s.warte ?? 1.3;
}

// ---------- Schleife ----------
function groesse() {
  const w = innerWidth, h = innerHeight;
  kamera.aspect = w / h; kamera.fov = w < h ? 70 : 58; kamera.updateProjectionMatrix();
  psx.aufloesung(renderer, w, h, { pixelRatio: Math.min(2, devicePixelRatio) });
}
addEventListener('resize', groesse);
groesse(); ortSetzen(ortIndex, true); psx.wendeAn(szene);

const uhr = new THREE.Clock();
const bar = document.getElementById('ausdauer');
function bild() {
  requestAnimationFrame(bild);
  const echt = Math.min(uhr.getDelta(), 1 / 20);
  if (angehalten) return;
  if (stoppIn >= 0 && (stoppIn -= echt) < 0) angehalten = true;
  let dt = echt;
  if (stopp > 0) { stopp -= echt; dt = 0; }                     // Treffer-Stopp: Welt friert kurz ein
  demoSchritt(echt);
  for (const z of ziele) z.update?.(dt);
  for (const z of ziele) aktualisiereKapseln(z.kapseln);
  if (dt > 0) {
    const pruefen = schwung.update(dt);
    const a = schwung.aus;
    if (pruefen) {
      const e = klinge.bewege(a.griff, a.spitze, a.schneide, dt, ziele);
      if (e) rueckmeldung(e, dt);
    } else if (!klinge.steckt) klinge.setzePose(a.griff, a.spitze, a.schneide);
  }
  pool.update(dt); funken.update(dt); ausdauer.update(echt);
  // Kamera: weich zum Ort, kleiner Wackler bei Treffern
  kamera.position.lerp(kamPos, 1 - Math.exp(-6 * echt));
  wackeln = Math.max(0, wackeln - echt * 0.25);
  wackel.set(r() - 0.5, r() - 0.5, 0).multiplyScalar(wackeln * (stopp > 0 ? 1 : 0.5));
  kamera.position.add(wackel);
  kamera.lookAt(kamZiel);
  // Schwert an die Klinge
  const a = schwung.aus;
  schwert.position.copy(a.hand);
  const x = a.schneide, y = a.richtung, zv = new THREE.Vector3().crossVectors(x, y);
  schwert.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, zv));
  bar.style.width = `${Math.round(ausdauer.anteil * 100)}%`;
  bar.classList.toggle('leer', ausdauer.erschoepft);
  psx.update(echt, szene);
  renderer.render(szene, kamera);
}
bild();
