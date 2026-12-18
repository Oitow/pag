// Labor „Figur PS2“: Drehbühne für die PS2-Spielfigur (engine/models/character/ps2-figur.js).
// URL: ?outfit=wanderer|jaeger|schmied|magier  ?seed=7  ?anim=idle|gehen|…  ?ansicht=ganz|nah|spiel  ?lineup=1  ?vergleich=1  ?psx=1  ?test=1 (feste Zeit, kein Drehen)
import * as THREE from 'three';
import { createPs2Figur, PS2_OUTFIT_NAMEN } from '../../../engine/models/character/ps2-figur.js';
import { PS2_OUTFITS } from '../../../engine/models/character/ps2-figur-outfits.js';
import { PS2_ANIMATIONEN, ps2Pose } from '../../../engine/models/character/ps2-figur-anim.js';
import { wendeAn } from '../../../engine/models/character/character-pose.js';
import { createAusruestung } from '../../../engine/models/character/character-ausruestung.js';
import { createMeshBuilder, standardMaterial } from '../../../engine/render/mesh-builder.js';
import { createPsx } from '../../../engine/render/psx.js';

const P = new URLSearchParams(location.search);
const TEST = P.has('test');
const $ = (id) => document.getElementById(id);
const zustand = {
  outfit: PS2_OUTFITS[P.get('outfit')] ? P.get('outfit') : 'wanderer',
  seed: Number(P.get('seed') ?? 7) || 0,
  anim: PS2_ANIMATIONEN.includes(P.get('anim')) ? P.get('anim') : 'idle',
  ansicht: ['ganz', 'nah', 'spiel'].includes(P.get('ansicht')) ? P.get('ansicht') : 'ganz',
  lineup: P.get('lineup') === '1', vergleich: P.get('vergleich') === '1', psx: P.get('psx') === '1', drehen: !TEST,
};

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const szene = new THREE.Scene();
szene.background = new THREE.Color(0x9cb8cc);
szene.fog = new THREE.Fog(0x9cb8cc, 18, 60);
const kamera = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
szene.add(new THREE.HemisphereLight(0xdfeaf5, 0x5a5040, 1.6));
const sonne = new THREE.DirectionalLight(0xfff0d8, 2.4);
sonne.position.set(3, 6, 4);
sonne.castShadow = true;
sonne.shadow.mapSize.set(1024, 1024);
Object.assign(sonne.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 });
szene.add(sonne);
const boden = new THREE.Mesh(new THREE.CircleGeometry(30, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6f7f4a }));
boden.receiveShadow = true;
szene.add(boden);
const buehne = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, 0.06, 24), new THREE.MeshLambertMaterial({ color: 0x8a7458 }));
buehne.position.y = -0.03; buehne.receiveShadow = true;
szene.add(buehne);
const psx = createPsx({ an: zustand.psx, zeilen: 240 });

// Eimer (einfach, nur fürs Labor – Requisiten kommen aus Bereich 6)
function eimer() {
  const b = createMeshBuilder({ seed: 3, jitter: 0 });
  b.lathe([[0.0, -0.3], [0.1, -0.3], [0.12, -0.04], [0.125, -0.03]], 0x8a6a44, {}, 8);
  b.torus(0.124, 0.008, 0x6a6a70, { y: -0.08, rx: Math.PI / 2 }, 3, 8);
  b.torus(0.12, 0.006, 0x5a5a60, { y: -0.03, rz: Math.PI / 2, ry: Math.PI / 2 }, 3, 8, Math.PI);
  const m = b.mesh(standardMaterial());
  m.castShadow = true;
  m.rotation.y = Math.PI / 2;
  return m;
}

let figuren = [], vergleichsFigur = null, requisiten = [];
const schilder = $('schilder');
function schild(text) { const d = document.createElement('div'); d.className = 'schild'; d.textContent = text; schilder.append(d); return d; }

async function aufbauen() {
  for (const f of figuren) f.figur.dispose();
  if (vergleichsFigur) { vergleichsFigur.modell.dispose(); vergleichsFigur = null; }
  figuren = []; requisiten = []; schilder.innerHTML = '';
  const namen = zustand.lineup ? PS2_OUTFIT_NAMEN : [zustand.outfit];
  namen.forEach((outfit, i) => {
    const figur = createPs2Figur({ seed: zustand.seed, outfit });
    const x = zustand.lineup ? (i - (namen.length - 1) / 2) * 0.85 : zustand.vergleich ? -0.45 : 0;
    figur.gruppe.position.x = x;
    szene.add(figur.gruppe);
    figuren.push({ figur, x, schild: schild(`${PS2_OUTFITS[outfit].name} · ${figur.dreiecke} ▲`) });
  });
  if (zustand.vergleich && !zustand.lineup) {
    try {
      const [{ createCharacterModel }, { VORLAGEN }] = await Promise.all([
        import('../../../engine/models/character/character-model.js'), import('../../../engine/models/character/character-look.js')]);
      const modell = createCharacterModel({ look: VORLAGEN.wanderer, seed: 7, schatten: true, mimik: true, koerper: 'organisch' });
      modell.root.position.x = 0.45;
      szene.add(modell.root);
      let dreiecke = 0, netze = 0;
      modell.root.traverse((o) => { if (o.isMesh) { netze++; dreiecke += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
      vergleichsFigur = { modell, x: 0.45, schild: schild(`Wildgrund jetzt · ${Math.round(dreiecke)} ▲ · ${netze} Netze`) };
    } catch (e) { zeigeFehler('Vergleichsfigur: ' + e.message); }
  }
  // Requisit passend zur Animation
  for (const { figur } of figuren) {
    let r = null;
    if (zustand.anim === 'tragen' || zustand.anim === 'giessen') r = figur.befestigen('handR', eimer());
    else if (zustand.anim === 'schlagen') r = figur.befestigen('handR', createAusruestung('schwert', { masse: figur.masse }));
    else if (zustand.anim === 'zaubern' && figur.spec.outfit === 'magier') r = figur.befestigen('handR', createAusruestung('zauberstab', { masse: figur.masse }));
    if (r) requisiten.push(r);
  }
  if (zustand.psx) psx.wendeAn(szene);
  infoText();
}

// Kamera: Kugelkoordinaten um ein Ziel; Ziehen dreht, Drehbühne dreht langsam von selbst
let az = TEST ? 0.55 : 0.4, ziehen = null;
function kameraSetzen() {
  const hoch = innerHeight > innerWidth, aspekt = innerWidth / innerHeight;
  let r, ziel, hoehe;
  if (zustand.vergleich && zustand.ansicht === 'spiel') {   // beide aus Spielkamera-Abstand (im Hochformat weiter weg, damit beide ins Bild passen)
    r = Math.max(4.2, 1.0 / (Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2)) * aspekt)); ziel = 1.0; hoehe = 0.36;
  }
  else if (zustand.lineup || zustand.vergleich) {
    const breite = zustand.lineup ? 3.6 : 1.9, tanH = Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2));
    r = Math.max(breite / 2 / (tanH * aspekt), 1.25 / tanH) * 1.05; ziel = 0.95; hoehe = 0.15;
  } else if (zustand.ansicht === 'nah') { r = hoch ? 1.05 : 0.8; ziel = 1.55; hoehe = 0.05; }
  else if (zustand.ansicht === 'spiel') { r = 4; ziel = 1.2; hoehe = 0.42; }
  else { r = hoch ? 4.4 : 3.2; ziel = 0.95; hoehe = 0.12; }
  const a = zustand.lineup || zustand.vergleich ? 0.25 * Math.sin(az) : az;
  kamera.position.set(Math.sin(a) * r * Math.cos(hoehe), ziel + Math.sin(hoehe) * r, Math.cos(a) * r * Math.cos(hoehe));
  kamera.lookAt(0, ziel, 0);
}
addEventListener('pointerdown', (e) => { if (e.target === $('c')) ziehen = e.clientX; });
addEventListener('pointermove', (e) => { if (ziehen !== null) { az -= (e.clientX - ziehen) * 0.01; ziehen = e.clientX; } });
addEventListener('pointerup', () => { ziehen = null; });

function groesse() {
  kamera.aspect = innerWidth / innerHeight;
  kamera.updateProjectionMatrix();
  if (zustand.psx) psx.aufloesung(renderer, innerWidth, innerHeight); else renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', groesse);

// Oberfläche
for (const n of PS2_OUTFIT_NAMEN) $('outfit').add(new Option(PS2_OUTFITS[n].name, n));
for (const n of PS2_ANIMATIONEN) $('anim').add(new Option(n, n));
$('outfit').value = zustand.outfit; $('anim').value = zustand.anim; $('seed').value = zustand.seed;
const knoepfe = () => {
  $('ansicht').textContent = { ganz: 'Ganz', nah: 'Nah', spiel: '4 m' }[zustand.ansicht];
  for (const k of ['lineup', 'vergleich', 'psx', 'drehen']) $(k).classList.toggle('an', zustand[k]);
};
$('outfit').onchange = (e) => { zustand.outfit = e.target.value; zustand.lineup = false; knoepfe(); aufbauen(); };
$('anim').onchange = (e) => { zustand.anim = e.target.value; aufbauen(); };
$('seed').onchange = (e) => { zustand.seed = Number(e.target.value) || 0; aufbauen(); };
$('wuerfel').onclick = () => { zustand.seed = Math.floor(Math.random() * 9999); $('seed').value = zustand.seed; aufbauen(); };
$('ansicht').onclick = () => { zustand.ansicht = { ganz: 'nah', nah: 'spiel', spiel: 'ganz' }[zustand.ansicht]; zustand.lineup = false; if (zustand.ansicht !== 'spiel') zustand.vergleich = false; knoepfe(); aufbauen(); };
$('lineup').onclick = () => { zustand.lineup = !zustand.lineup; zustand.vergleich = false; knoepfe(); aufbauen(); };
$('vergleich').onclick = () => { zustand.vergleich = !zustand.vergleich; zustand.lineup = false; knoepfe(); aufbauen(); };
$('psx').onclick = () => { zustand.psx = !zustand.psx; psx.setze({ an: zustand.psx }); if (zustand.psx) psx.wendeAn(szene); knoepfe(); groesse(); };
$('drehen').onclick = () => { zustand.drehen = !zustand.drehen; knoepfe(); };
knoepfe();

let fps = 60;
function infoText() {
  const f = figuren[0]?.figur;
  if (!f) return;
  $('info').innerHTML = `<b>${f.spec.name}</b> · Seed ${zustand.seed} · <b>${f.dreiecke}</b> Dreiecke · 1 Netz, 1 Textur 256² · ` +
    `Szene: ${renderer.info.render.calls} Draw-Calls, ${renderer.info.render.triangles} ▲ · ${fps.toFixed(0)} fps`;
}
function zeigeFehler(t) { $('fehler').hidden = false; $('fehler').textContent += t + '\n'; }
addEventListener('error', (e) => zeigeFehler(e.message));

const v = new THREE.Vector3();
function schildSetzen(el, x) {
  v.set(x, 2.05, 0).project(kamera);
  el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`; el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  el.style.display = zustand.lineup || zustand.vergleich ? '' : 'none';
}

let zeit = TEST ? 0.4 : 0, letzte = performance.now(), infoUhr = 0, vPose = null;
function bild(jetzt) {
  const dt = Math.min(0.05, (jetzt - letzte) / 1000); letzte = jetzt;
  if (!TEST) zeit += dt;
  if (zustand.drehen && ziehen === null) az += dt * 0.35;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  for (const { figur, schild: s, x } of figuren) { figur.animiere(zustand.anim, zeit); schildSetzen(s, x); }
  if (vergleichsFigur) {
    vPose = ps2Pose(zustand.anim, zeit, vergleichsFigur.modell.masse, vPose);
    wendeAn(vergleichsFigur.modell.rig, vPose);
    vergleichsFigur.modell.updateGesicht?.(dt);
    schildSetzen(vergleichsFigur.schild, vergleichsFigur.x);
  }
  kameraSetzen();
  if (zustand.psx) psx.update(dt, szene);
  renderer.render(szene, kamera);
  if ((infoUhr += dt) > 0.5) { infoUhr = 0; infoText(); }
  requestAnimationFrame(bild);
}

groesse();
aufbauen().then(() => requestAnimationFrame(bild));
globalThis.__figurPs2 = { zustand, get figuren() { return figuren; } };
