// Labor P3: begehbare Gebäude aus dem Bauplan-Generator. Figur läuft rein, Treppe hoch; drinnen blenden Dach + obere Geschosse aus.
// Sprungmarken: ?ort=huette|haus|taverne|turm|ruine &seed=7 &stil=holz|fachwerk|stein &blick=aussen|innen|oben &test=1
import * as THREE from 'three';
import { erzeugeBauplan } from '../../engine/world/bauplan.js';
import { createBauGebaeude } from '../../engine/models/bau/bau-gebaeude.js';
import { createKollisionsWelt } from '../../engine/world/kollision.js';
import { createCharacter } from '../../engine/gameplay/character.js';
import { createMoveInput, zuAbsicht } from '../../engine/input/move-input.js';
import { createFollowCamera } from '../../engine/camera/follow-camera.js';
import { randomLook } from '../../engine/models/character/character-look.js';
import { starteInteraktion } from './interaktion.js';   // P5 (Requisiten, Tür, Truhe, Licht)
import { starteZerstoerung } from './zerstoerung.js';   // P4 (Treffer, Einsturz, Trümmer)

const ARTEN = { huette: 'hütte', haus: 'haus', taverne: 'taverne', turm: 'turm', ruine: 'ruine' };
const NAMEN = { huette: 'Hütte', haus: 'Haus', taverne: 'Taverne', turm: 'Turm', ruine: 'Ruine' };
const GESCHOSS = ['EG', '1. OG', '2. OG', '3. OG', '4. OG'];

export function starteGebaeude({ ansicht, info, q }) {
  const ort = ARTEN[q.get('ort')] ? q.get('ort') : 'haus';
  const seed = Number.isFinite(+q.get('seed')) && q.get('seed') !== null ? Math.trunc(+q.get('seed')) : 7;
  const stil = ['holz', 'fachwerk', 'stein'].includes(q.get('stil')) ? q.get('stil') : undefined;
  const blick = q.get('blick') ?? 'aussen';

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  ansicht.append(renderer.domElement);
  const szene = new THREE.Scene();
  szene.background = new THREE.Color('#b4bfae');
  szene.fog = new THREE.Fog('#b4bfae', 35, 90);
  szene.add(new THREE.HemisphereLight('#fff4df', '#5f6c4e', 1.7));
  const sonne = new THREE.DirectionalLight('#ffe9c8', 2.9);
  sonne.position.set(-14, 22, 11);
  sonne.castShadow = true;
  sonne.shadow.mapSize.set(2048, 2048);
  Object.assign(sonne.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
  sonne.shadow.normalBias = 0.03;
  szene.add(sonne, sonne.target);
  const grund = new THREE.Mesh(new THREE.CircleGeometry(90, 48), new THREE.MeshStandardMaterial({ color: '#6f7f5c', roughness: 1 }));
  grund.rotation.x = -Math.PI / 2; grund.receiveShadow = true; szene.add(grund);

  const kollision = createKollisionsWelt({ welt: { bodenHoehe: () => 0, wasserHoehe: () => null } });
  const plan = erzeugeBauplan({ seed, art: ARTEN[ort], stil });
  const geb = createBauGebaeude({ plan, kollision });
  szene.add(geb.gruppe);
  // Trampelpfad zur Tür: zeigt, wo der Eingang ist
  const pfad = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 7), new THREE.MeshStandardMaterial({ color: '#8a7a5c', roughness: 1 }));
  pfad.rotation.x = -Math.PI / 2; pfad.position.set(plan.eingang.x, 0.01, plan.eingang.z + 4.2); pfad.receiveShadow = true;
  szene.add(pfad);

  const start = startLage(blick, plan, geb, +q.get('kamera') || 0);
  const figur = createCharacter({ look: randomLook(seed), seed, welt: kollision, pos: { x: start.x, y: start.y, z: start.z }, yaw: start.yaw });
  szene.add(figur.root);
  const kamera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
  const mich = figur.motor.kollisionsId;
  const cam = createFollowCamera({
    kamera, distanz: 7, pitch: 0.42, maxDistanz: 20,
    bodenHoehe: () => 0,
    // Draußen prallt die Kamera am Haus ab; drinnen ignoriert sie das Haus (Dach, obere Geschosse, Wand zur Kamera sind aus)
    hindernis(von, nach) {
      const d = { x: nach.x - von.x, y: nach.y - von.y, z: nach.z - von.z }, l = Math.hypot(d.x, d.y, d.z);
      const t = kollision.strahl(von, d, l, { boden: false, ausser: mich, filter: k => geschoss < 0 ? geb.sichtbar(k.daten) : !k.daten?.gebaeude });
      return t ? t.distanz : null;
    },
  });
  cam.yaw = start.yaw; cam.pitch = start.pitch; cam.distanz = start.distanz;
  const eingabe = createMoveInput({ element: renderer.domElement, vibration: true });
  const absicht = {};

  // Andockstelle für die Labor-Module (P4/P5). Vertrag: start(ctx) → { update(dt), dispose() }.
  const extraHud = new Map();
  const ctx = {
    THREE, szene, kamera, renderer, kollision, plan, geb, figur, eingabe, cam, q,
    /** Zusatzzeile im Fuß (je Modul ein Schlüssel; '' löscht). */
    hud(schluessel, text) { if (text) extraHud.set(schluessel, text); else extraHud.delete(schluessel); },
    /** Knopf in der Kopfleiste (nur Gebäude-Modus). */
    knopf(text, aktion) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', aktion);
      document.querySelector('#seed').before(b); return b;
    },
  };
  const module = [starteInteraktion(ctx), starteZerstoerung(ctx)];
  ctx.treffer = (punkt, radius) => { for (const m of module) m.treffer?.(punkt, radius); };   // Einschlag an alle Module

  let geschoss = -2, aussen = { pitch: cam.pitch, distanz: cam.distanz };
  const uhr = new THREE.Clock();
  function bild() {
    const dt = Math.min(0.05, uhr.getDelta());
    const e = eingabe.lesen(dt);
    cam.drehen(e.kameraX, e.kameraY);
    if (e.zoom) cam.zoomen(e.zoom);
    zuAbsicht(e, cam.blickYaw(), absicht);
    figur.update(dt, absicht);
    for (const mod of module) mod.update(dt);
    const z = figur.zustand;
    const g = geb.update(z.pos, kamera.position);
    if (g !== geschoss) {
      // Drinnen steiler und näher von oben (Schnitt-Ansicht), draußen wieder wie vorher
      if (geschoss < 0 && g >= 0) {
        aussen = { pitch: cam.pitch, distanz: cam.distanz };
        cam.pitch = Math.max(cam.pitch, 0.95); cam.distanz = Math.min(cam.distanz, innerHeight > innerWidth ? 10 : 8);
      } else if (geschoss >= 0 && g < 0) { cam.pitch = aussen.pitch; cam.distanz = aussen.distanz; }
      geschoss = g;
    }
    cam.update(dt, z.pos, { tempo: z.tempo, sprintet: z.sprintet, yaw: z.yaw, amBoden: z.amBoden, augenHoehe: figur.model.masse.augenHoehe });
    sonne.position.set(z.pos.x - 14, z.pos.y + 22, z.pos.z + 11); sonne.target.position.set(z.pos.x, z.pos.y, z.pos.z);
    renderer.render(szene, kamera);
    const wo = g < 0 ? 'draußen' : 'drinnen: ' + (GESCHOSS[g] ?? g + '. OG');
    const text = `${NAMEN[ort]} · Seed ${seed} · ${plan.stil} · ${plan.breite}×${plan.tiefe} Felder, ${plan.geschosse} Geschoss${plan.geschosse > 1 ? 'e' : ''}`
      + ` · ${geb.dreiecke} Dreiecke · ${renderer.info.render.calls} Draw Calls · ${wo}` + [...extraHud.values()].map(t => ' · ' + t).join('');
    if (info.textContent !== text) info.textContent = text;
  }
  function groesse() {
    kamera.aspect = Math.max(0.1, ansicht.clientWidth / Math.max(1, ansicht.clientHeight));
    kamera.updateProjectionMatrix(); renderer.setSize(ansicht.clientWidth, ansicht.clientHeight, false);
  }
  new ResizeObserver(groesse).observe(ansicht);
  groesse();
  renderer.setAnimationLoop(bild);
  const zurTuer = () => { const s = startLage('aussen', plan, geb); figur.teleport({ x: s.x, y: s.y, z: s.z }, s.yaw); cam.yaw = s.yaw; };
  window.__bau = { plan, geb, figur, cam, kollision, zurTuer, ctx, module };
  return { zurTuer };
}

/** Startlage je Blick: vor dem Haus (&kamera=Winkel um die Mitte, 0 = Tür), in der Türzelle oder im obersten Geschoss. */
function startLage(blick, plan, geb, winkel = 0) {
  const e = geb.eingang;
  const nah = innerHeight > innerWidth ? 10 : 8;
  if (blick === 'innen') return { x: plan.eingang.x, y: 0.6, z: plan.eingang.z - 1.5, yaw: Math.PI, pitch: 0.95, distanz: nah };
  const tr = geb.treppen.at(-1);
  if (blick === 'oben' && tr) {
    const [fi, fj] = [[0, 1], [1, 0], [0, -1], [-1, 0]][tr.dreh];
    return { x: tr.x - fi * 3, y: tr.y + 3.3, z: tr.z - fj * 3, yaw: Math.atan2(-fi, -fj), pitch: 0.95, distanz: nah };
  }
  const hoehe = 0.5 + plan.geschosse * 3 + 1.4 * Math.min(plan.breite, plan.tiefe), breite = Math.max(plan.breite, plan.tiefe) * 3;
  const weit = Math.min(20, Math.max(9, hoehe * 1.25, breite * 1.05) * (innerHeight > innerWidth ? 1.35 : 1));
  if (!winkel) return { x: e.x, y: 0, z: e.z + 4, yaw: e.winkel, pitch: 0.38, distanz: weit };
  const r = Math.max(plan.breite, plan.tiefe) * 1.5 + 4, x = Math.sin(winkel) * r, z = Math.cos(winkel) * r;
  return { x, y: 0, z, yaw: Math.atan2(-x, -z), pitch: 0.38, distanz: weit };
}
