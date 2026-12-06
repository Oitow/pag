// Prüfseite für den Asset-Baukasten: Baupläne (P2/P3) als ganze Gebäude, dazu Musterhütte und Einzelteile (P1).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { standardMaterial } from '../../engine/render/mesh-builder.js';
import { createHofDetails } from './hof-details.js';
import { erzeugeBauplan } from '../../engine/world/bauplan.js';
import { createGebaeude } from '../../engine/models/bau/gebaeude.js';
import { createWand, createBoden, createDach, createTreppe, createStuetze, createGelaender, createFundament } from '../../engine/models/bau/modul-teile.js';

const ort = document.querySelector('#objekt'), stil = document.querySelector('#stil'), form = document.querySelector('#form');
const ansicht = document.querySelector('#ansicht'), info = document.querySelector('#info'), varianteKnopf = document.querySelector('#variante');
const deko = document.querySelector('#deko'), dachKnopf = document.querySelector('#dach');
const PLAENE = { haus: 'haus', huette: 'hütte', taverne: 'taverne', turm: 'turm', ruine: 'ruine' };
let gebaeude = null, dachMesh = null;
let variante = 0;
const start = new URLSearchParams(location.search).get('ort') || 'haus';
if ([...ort.options].some(o => o.value === start)) ort.value = start;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.24;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
ansicht.append(renderer.domElement);
const szene = new THREE.Scene();
szene.background = new THREE.Color('#a9b5a1');
szene.fog = new THREE.Fog('#a9b5a1', 18, 30);
szene.add(new THREE.HemisphereLight('#fff4df', '#687655', 2.0));
const sonne = new THREE.DirectionalLight('#fff1d3', 2.7);
sonne.position.set(-5.4, 9.3, 5.2);
sonne.castShadow = true;
sonne.shadow.mapSize.set(512, 512);
sonne.shadow.normalBias = 0.025;
szene.add(sonne);
const kamera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
const steuer = new OrbitControls(kamera, renderer.domElement);
steuer.enablePan = false; steuer.minDistance = 2.4; steuer.maxDistance = 48; steuer.maxPolarAngle = Math.PI * 0.51;
const grund = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: '#728263' }));
grund.rotation.x = -Math.PI / 2; grund.position.y = -0.035; grund.receiveShadow = true; szene.add(grund);
const gruppe = new THREE.Group(), material = standardMaterial();
szene.add(gruppe);
const dekogruppe = new THREE.Group(); szene.add(dekogruppe);
let assets = [], hof = null, zusammen = '';
let frame = 0;
function zeichne() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    dekogruppe.visible = Boolean(hof && deko.checked);
    if (dachMesh) dachMesh.visible = dachKnopf.checked;
    if (hof) {
      const ab = steuer.getDistance();
      if (ab > 12.8) hof.klein.visible = false;
      else if (ab < 11.7) hof.klein.visible = true;
    }
    renderer.render(szene, kamera);
    const calls = renderer.info.render.calls;
    const zusatz = dekogruppe.visible ? ` · ${hof.anzahl} Requisiten + Bodendetails` : '';
    const bericht = `${zusammen}${zusatz} · ${calls} Draw Calls · Ziehen zum Drehen, Pinch zum Zoomen`;
    if (info.textContent !== bericht) info.textContent = bericht;
  });
}
steuer.addEventListener('change', zeichne);
function resize() {
  kamera.aspect = Math.max(0.1, ansicht.clientWidth / Math.max(1, ansicht.clientHeight));
  kamera.updateProjectionMatrix(); renderer.setSize(ansicht.clientWidth, ansicht.clientHeight, false);
  zeichne();
}
new ResizeObserver(resize).observe(ansicht);

function baue() {
  gruppe.clear(); for (const a of assets) a.dispose(); assets = [];
  dekogruppe.clear(); hof?.dispose(); hof = null; gebaeude?.dispose(); gebaeude = null; dachMesh = null;
  deko.disabled = ort.value !== 'muster'; dachKnopf.disabled = !PLAENE[ort.value];
  const opts = { seed: 7, stil: stil.value, variante, form: form.value };
  varianteKnopf.textContent = 'Variante ' + (variante + 1) + '/5';
  const dazu = (factory, x = 0, y = 0, z = 0, a = 0, extra = {}) => {
    const asset = factory({ ...opts, ...extra });
    assets.push(asset);
    const mesh = new THREE.Mesh(asset.geometrie, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, y, z); mesh.rotation.y = a; gruppe.add(mesh);
  };
  if (PLAENE[ort.value]) {
    const art = PLAENE[ort.value];
    const plan = erzeugeBauplan({ seed: 7 + variante, art, stil: art === 'turm' || art === 'ruine' ? undefined : stil.value });
    gebaeude = createGebaeude({ plan });
    const k = new THREE.Mesh(gebaeude.koerper, material); dachMesh = new THREE.Mesh(gebaeude.dach, material);
    for (const m of [k, dachMesh]) { m.castShadow = m.receiveShadow = true; gruppe.add(m); }
    zusammen = `${plan.art} ${plan.breite * 3}×${plan.tiefe * 3} m, ${plan.geschosse} Geschoss(e), ${plan.stil} · ${plan.teile.length - plan.kaputt.length} Teile · ${gebaeude.dreiecke} Dreiecke · ${gebaeude.kollision.length} Kollisionskästen`;
  } else if (ort.value === 'muster') {
    dazu(createFundament);
    gruppe.children[0].scale.set(1.11, 1, 1.11);
    dazu(createBoden, 0, 0.50);
    dazu(createWand, 0, 0.70, 1.5, 0, { oeffnung: 'tuer' });
    dazu(createWand, 0, 0.70, -1.5, Math.PI);
    for (const s of [-1, 1]) dazu(createWand, s * 1.5, 0.70, 0, s * Math.PI / 2, { oeffnung: 'fenster' });
    dazu(createDach, 0, 3.70);
    hof = createHofDetails(opts.seed + variante); dekogruppe.add(hof.props, hof.klein);
  } else {
    const typen = { wand: createWand, fenster: createWand, dach: createDach, treppe: createTreppe,
      boden: createBoden, stuetze: createStuetze, gelaender: createGelaender, fundament: createFundament };
    dazu(typen[ort.value], 0, 0, 0, 0, { oeffnung: ort.value === 'wand' ? 'tuer' : ort.value === 'fenster' ? 'fenster' : null });
  }
  if (!gebaeude) zusammen = `${assets.length} Teil${assets.length > 1 ? 'e' : ''} · ${assets.reduce((sum, a) => sum + a.dreiecke, 0)} Bauteil-Dreiecke`;
  const m = new THREE.Box3().setFromObject(gruppe);
  const c = m.getCenter(new THREE.Vector3()), s = m.getSize(new THREE.Vector3());
  const dist = Math.max(2.4, Math.max(s.x, s.z) / Math.min(1, kamera.aspect), s.y) * 1.85;
  szene.fog.near = dist * 1.2; szene.fog.far = dist * 2.6;
  sonne.shadow.camera.left = sonne.shadow.camera.bottom = -Math.max(6, s.x, s.z); sonne.shadow.camera.right = sonne.shadow.camera.top = Math.max(6, s.x, s.z); sonne.shadow.camera.far = 80; sonne.shadow.camera.updateProjectionMatrix();
  steuer.target.copy(c); kamera.position.copy(c).add(new THREE.Vector3(0.56, 0.40, 0.72).normalize().multiplyScalar(dist));
  steuer.update(); zeichne();
}
for (const el of [ort, stil, form]) el.addEventListener('change', baue);
deko.addEventListener('change', zeichne); dachKnopf.addEventListener('change', zeichne);
varianteKnopf.addEventListener('click', () => { variante = (variante + 1) % 5; baue(); });
resize(); baue();
