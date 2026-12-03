import * as THREE from 'three';
import { createLichtbuehne } from './lichtbuehne.js';
import { PROFILE } from './sonnenprofil.js';
import { createTal } from './tal.js';

const $ = (id) => document.getElementById(id);
const stunde = $('stunde'), wolken = $('wolken'), dunst = $('dunst'), neutral = $('neutral');
const status = $('status'), blick = $('blick'), presets = [...document.querySelectorAll('[data-profil]')];
const ansichten = [
  { titel: 'Waldpfad', pos: [0, 4.3, 10], ziel: [-7, 9.5, -135] },
  { titel: 'Panorama', pos: [12, 31, 26], ziel: [-18, 19, -145] },
];
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('bild'), antialias: false, powerPreference: 'low-power' });
} catch {
  status.textContent = 'Die 3D-Vorschau braucht WebGL 2. Prüfe, ob dein Browser Hardwarebeschleunigung erlaubt.';
}
if (renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, 1, 0.2, 2200);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = false;
  const licht = createLichtbuehne(scene);
  const tal = createTal(scene);
  let profil = 'abend', ort = 0, geplant = 0, verloren = false;
  const groesseZuletzt = new THREE.Vector2();
  const e = { stunde: 0, wolken: 0, dunst: 0, neutral: false };

  function zeichne() {
    geplant = 0;
    if (verloren) return;
    const canvas = renderer.domElement;
    const b = canvas.clientWidth, h = canvas.clientHeight;
    if (!b || !h) return;
    // Das ganze Fenster darf auf dem Handy nicht in nativer Panelauflösung rendern.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1100000 / (b * h)));
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
    renderer.getSize(groesseZuletzt);
    if (groesseZuletzt.x !== b || groesseZuletzt.y !== h) renderer.setSize(b, h, false);
    camera.aspect = b / h;
    camera.fov = camera.aspect < 0.9 ? 61 : 54;
    camera.updateProjectionMatrix();
    camera.position.fromArray(ansichten[ort].pos);
    camera.lookAt(...ansichten[ort].ziel);
    e.stunde = +stunde.value;
    e.wolken = +wolken.value;
    e.dunst = +dunst.value;
    e.neutral = neutral.checked;
    licht.update(e, camera);
    renderer.render(scene, camera);
    const min = Math.round(e.stunde * 60) % 1440;
    $('uhr').textContent = [Math.floor(min / 60), min % 60].map((x) => String(x).padStart(2, '0')).join(':');
    $('wWert').textContent = Math.round(e.wolken * 100) + ' %';
    $('dWert').textContent = Math.round(e.dunst * 100) + ' %';
    status.textContent = renderer.info.render.calls + ' Draw Calls · 0 Schattenkarten · ' + canvas.width + ' × ' + canvas.height + ' px';
    $('modus').textContent = e.neutral ? 'Neutraler Vergleich' : (PROFILE[profil]?.titel ?? 'Eigenes Lichtprofil');
  }
  function neuZeichnen() {
    if (!geplant) geplant = requestAnimationFrame(zeichne);
  }
  function markiere() {
    presets.forEach((b) => b.setAttribute('aria-pressed', b.dataset.profil === profil));
  }
  function setze(name) {
    const p = PROFILE[name];
    if (!p) return;
    profil = name;
    stunde.value = p.stunde;
    wolken.value = p.wolken;
    dunst.value = p.dunst;
    neutral.checked = false;
    markiere();
    neuZeichnen();
  }
  presets.forEach((b) => b.addEventListener('click', () => setze(b.dataset.profil)));
  [stunde, wolken, dunst].forEach((el) => el.addEventListener('input', () => {
    profil = ''; markiere(); neuZeichnen();
  }));
  neutral.addEventListener('change', neuZeichnen);
  blick.addEventListener('click', () => {
    ort = (ort + 1) % ansichten.length;
    blick.textContent = 'Ansicht: ' + ansichten[ort].titel;
    neuZeichnen();
  });
  const canvas = renderer.domElement;
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault(); verloren = true; status.textContent = 'Grafikkontext unterbrochen …';
  });
  canvas.addEventListener('webglcontextrestored', () => { verloren = false; neuZeichnen(); });
  const groesse = new ResizeObserver(neuZeichnen);
  groesse.observe(canvas);
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    groesse.disconnect();
    cancelAnimationFrame(geplant);
    tal.dispose();
    licht.dispose();
    renderer.dispose();
  });
  const start = new URLSearchParams(location.search).get('profil');
  setze(Object.hasOwn(PROFILE, start) ? start : 'abend');
}
