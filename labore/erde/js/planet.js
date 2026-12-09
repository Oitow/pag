import { createPlanetMessung } from './planet-messung.js';
import { createPlanetSpeicher } from './planet-speicher.js';
import { createKontextWache } from './planet-kontext.js';
import { createHudTakt } from './planet-hud.js';
import { createPlanetMenue } from './planet-menue.js';
import { createPlanetGrafik } from './planet-grafik.js';
import { createPlanetEingabe } from './planet-eingabe.js';
// Erde-Labor: erfundener Planet mit Detailstufen, nahtlos vom Orbit bis zum Boden – und zu Fuß begehbar.
// Würfel-Kugel + Quadtree-Kacheln (planet-baum), Geologie/Klima/Gestein einmal beim Start (geologie),
// Höhe/Farbe je Punkt (planet-hoehe), Natur aus dem Naturfundus (natur-streu → natur),
// Kachelbau + Streuung im Worker (kachel-worker, Rückfall: Hauptthread), Kamera bleibt im Ursprung (Floating Origin).
import * as THREE from 'three';
import { createPlanetHoehe } from './planet-hoehe.js?v=20261208-pegel';
import { berechneGeologie, GESTEIN_NAME } from './geologie.js';
import { biom, BIOM_NAME, tempAm, waldDichte } from './klima.js';
import { streuKacheln, streueKachel, streuStufe, STREU_ARTEN, STRIDE } from './natur-streu.js';
import { createNatur, ZIEL_HOEHE } from './natur.js?v=20261206-weltkern';
import { installiereDunst, aktualisiereDunst } from './dunst.js';
import { DAEMMER_FERN, daemmerFaktor, findeDaemmerHain } from './daemmerwald-ort.js';
import { createMond } from '../../../engine/render/mond.js';
import { createNahwelt } from '../../../engine/world/nahwelt.js';
import { createEingriffe } from './eingriffe.js';
import { createVoxelErde, LOCH_MAX } from './voxel-erde.js';
import { createStollen, STOLLEN_GLSL } from './stollen.js?v=20261206-gebirgshoehle';
import { createZeitWetter } from './zeit-wetter.js';
import { createAktionen, gegenstandName, GRAB_RADIUS } from './aktionen.js';
import { waechstHier } from './wachstum.js';
import { STOFFE } from './boden.js';
import { kachelMitte } from './planet-baum.js';
import { createInventar } from '../../../engine/gameplay/inventar.js';
import { createGeoGitter } from './geo-gitter.js';
import { waehleKacheln, maxStufeFuer } from './planet-baum.js';
import { baueKachel, ZELLEN } from './kachel-bau.js';
import { createKachelStrom } from './kachel-strom.js';
import { createKachelDispatch } from './kachel-dispatch.js';
import { laenge } from './mass.js';
import { createErweiterungen } from './erweiterungen.js?v=20261209-nahwelt';
import { createVulkanRauch } from './vulkan-rauch.js';
import { createWolken } from './wolken.js';
import { WERKZEUGE } from './herstellen-daten.js';
import { createErsteNacht, NACHT_TEMPO } from './erste-nacht.js';
import { createErsteStunde } from './erste-stunde.js';
import { createFernSchatten } from './fernschatten.js';
import { createBodenNetz } from './boden-netz.js';
import { createGehboden } from './planet-gehboden.js';
import { createGrasTeppich, GRAS_EBENE } from './gras-teppich.js';
import { createGrabFeld } from './graben-feld.js';
import { baueFernmarken, createPlanetFernwald } from './planet-fernwald.js';
import { MARKEN_BLENDE, MARKEN_INDEX, STREU_FERN, waldmarken } from './waldmassstab.js';
import { WALD_UEBERGANG } from './wald-lod.js';
import { findeKuestenpanorama } from './planet-panoramen.js';
import { createPlanetLicht } from './planet-licht.js';
import { lichtProbe, wildgrundLicht } from './planet-lichtstil.js';
import { findeWaldrand, WALDRAND_METER, waldrandSchalter } from './waldrand.js';
import { kuestenLichtModus, kuestenSonnenvektor, kuestenDunst } from './kuestenlicht.js';
import { BODEN_PER, createPlanetOberflaeche, SCHICHT_PER } from './planet-oberflaeche.js?v=20261208-pegel';
import { createPlanetMinikarte } from './planet-minikarte.js';
import { findePlanetSpawn, landepunktVon, leseLandepunkt, planetSpawn } from './planet-spawn.js';
import { createAutoAufloesung, ZIELE } from './leistung.js';
import { createMessfahrt } from './messfahrt.js';
import { createSchattenCache } from './schatten-cache.js';
import { createAussichtsturm, TURM_HOEHE } from './aussichtsturm.js';
import { bildPxProMeter } from '../../../engine/render/sichtgroessen-lod.js';

const P = new URLSearchParams(location.search);
const UI_NEU = P.get('ui') !== 'alt' && P.get('ort') !== 'talflug';
document.documentElement.classList.toggle('wildgrund-hud-kompakt',UI_NEU || P.get('hud') === 'kompakt');
const TALDEMO = P.get('ort') === 'talflug';
const HOFTEST = P.get('ort') === 'hofprobe';
const GEBIRGSPILOT = P.get('ort') === 'gebirgspilot';
const GRAT = GEBIRGSPILOT && P.get('grat') === 'schulter';
const GRATBLICK = GEBIRGSPILOT && P.get('panorama') === '1' && P.get('gratblick') === '1';
const BERGAUF = GEBIRGSPILOT && (GRAT || P.get('aufstieg') === '1') && P.get('panorama') !== '1';
const BERGHOEHLE = BERGAUF && !GRAT && P.get('hoehlenweg') === '1' && P.get('hoehlen') !== 'aus' && P.get('voxel') !== '1';
const FLUSSKEHRE = P.get('ort') === 'flusskehre';
const FLUSSRAST = FLUSSKEHRE && P.get('fundort') === 'rastplatz' && P.get('panorama') !== '1';
// Standardstart (ohne ?ort / ?landung): „Die erste Stunde“ – Wildstart am Boden mit Feuer von Hand, Nacht und Spielstand.
// Plan: docs/plaene/TASKFORCE-ERSTE-STUNDE.md. Der Turm bleibt über ?ort=turm und das Ortsmenü erreichbar.
const SZENEN_SCHALTER = ['landung', 'lichtprobe', 'abend', 'feuer', 'panorama', 'grabtest', 'stollentest', 'hoehle', 'zeige', 'ueber',
  'gleiter', 'bautest', 'feldtest', 'schmiedetest', 'waldpunkt', 'waldgang', 'licht', 'hangwetter', 'mess'];   // Proben, die ihren eigenen Start brauchen
const ERSTE_STUNDE = (!P.get('ort') || P.get('ort') === 'start') && !SZENEN_SCHALTER.some((k) => P.has(k));
const WILDSTART = P.get('ort') === 'wildstart' || ERSTE_STUNDE;
const ERSTNACHT = WILDSTART && P.get('abend') === '1';
const FEUERHAND = WILDSTART && !ERSTNACHT && (P.get('feuer') === 'hand' || ERSTE_STUNDE);
document.documentElement.classList.toggle('wildgrund-handfeuer',FEUERHAND);
document.documentElement.classList.toggle('wildgrund-erste-stunde',ERSTE_STUNDE);
const GRIFFPROBE = WILDSTART && P.get('physik') === 'griff' && !ERSTNACHT && !FEUERHAND;
let griffprobe = null;
let handfeuer=null;
const CLUTTER = WILDSTART && !ERSTNACHT && P.get('clutter') === '1';
let wildgrundClutter=null, clutterTasche=null;
let nachtProbe = ERSTNACHT || ERSTE_STUNDE ? createErsteNacht() : null;
let nachtTempoVorher = null, nachtHerkunft = null, nachtKnopf = null, nachtStatus = '';
const ersteStunde = ERSTE_STUNDE ? createErsteStunde() : null;
let flussBesucht = null, flussNass = null, stundeT = 0;   // erste Stunde: wo der Spieler den Fluss erreicht hat / hineingewatet ist (absolut)
const PILOT = FLUSSKEHRE || (WILDSTART && !ERSTE_STUNDE) || GEBIRGSPILOT;   // Proben ohne Spielstand; die erste Stunde speichert
let berghoehle = null, hoehlenpfad = null, hoehleBetreten = false, bergauf = null, bergpfad = null, bergFrei = null, gebirgspilot = null, flusskehre = null, flussZiel = 0, flussHinweis = '', wildstartFunde = null;
const DAEMMERTEST = P.get('ort') === 'daemmerwald';
const DAEMMER_AN = P.get('daemmer') !== '0';
let daemmerwald = null, daemmerLaden = false;
const HOFFLUG = HOFTEST && P.get('hofflug') === '1';
let hofprobe = null, hoflauf = null, hofFliegt = false;
const HANGAUSSCHNITT = GEBIRGSPILOT && P.get('panorama') === '1' && P.get('hangausschnitt') === '1';
const HANGBILD = HANGAUSSCHNITT && P.get('hangbild') === 'neu';
const KUESTEN_LICHT = kuestenLichtModus(P);
const LICHTPROBE = lichtProbe(P);
const WALDRAND = waldrandSchalter(P);
const WALDSTIL = WALDRAND.probe && P.get('waldstil') === 'neu';
const WALDERDE = WALDRAND.probe && (P.get('bodenbild') === 'wald' || WALDSTIL);
if ((WALDRAND.probe || PILOT) && !P.has('person')) P.set('person', '1');
let waldrandRoute = null, waldrandMeter = null, waldrandLaeuft = false;
// Alte Küstenprobe behält ihre eigene Referenz. Für Wildgrund ist die gemeinsame Lichtkurve der Standard.
const LICHTSTIL = P.get('lichtstil') !== 'alt' && !KUESTEN_LICHT;
const lichtWerte = {};
let kuestenSonne = null;
let taldemo;
const SEED = +(P.get('seed') || 7);
const R = (+(P.get('r') || 100)) * 1000;          // Radius in m (Standard 100 km)
const ATMO = R * 0.25;                             // Dicke der Lufthülle (Himmel wird ab ~6 km dunkler)
const SONNE = new THREE.Vector3(0.75, 0.45, 0.48).normalize();
const MAX_STUFE = maxStufeFuer(R, ZELLEN, 1.0);    // feinste Kacheln: ~1 m Punktabstand
// Geologie einmal beim Start (Platten, Erosion, Flüsse, Seen), danach Feinheiten je Kachel
const ladeText = document.querySelector('#load div');
ladeText.textContent = 'Berechne Geologie…';
await new Promise((r) => setTimeout(r, 30));
const tGeo = performance.now();
const GITTER = createGeoGitter(192);
const geo = berechneGeologie({ seed: SEED, radius: R, G: GITTER });
const geoMs = performance.now() - tGeo;
ladeText.textContent = 'Erschaffe Planet…';
// Spielstand (Graben, Gefälltes, Inventar, Uhr) je Seed im Browser – ?neu=1 fängt frisch an
// Testflug und automatische Tests sind temporär (aus). Speichern: planet-speicher.js (engine/core/speicher, sofort beim App-Wechsel).
const spielstand = createPlanetSpeicher({
  storage: GRAT || GRATBLICK ? null : undefined,
  seed: SEED, radius: R, laden: !GRAT && !GRATBLICK && !GRIFFPROBE && !DAEMMERTEST && !HOFTEST && !KUESTEN_LICHT && !LICHTPROBE && !WALDRAND.probe && !PILOT && !TALDEMO && !P.has('neu') && !P.has('test'), aus: GRAT || GRATBLICK || GRIFFPROBE || DAEMMERTEST || HOFTEST || !!KUESTEN_LICHT || !!LICHTPROBE || WALDRAND.probe || PILOT || TALDEMO || !!P.get('test'),
  hole: () => spielstandDaten(),
  beiFehler: () => melde('Spielstand nicht gesichert – Browser-Speicher voll oder gesperrt', false),
});
const stand = spielstand.stand;
const eingriffe = createEingriffe({ radius: R, zustand: stand?.eingriffe });
// Graben = feines Höhenfeld (graben-feld.js, 0,2 m), Tunnel = Stollen (stollen.js) – Voxel-Gruben nur noch zum Ausprobieren mit ?voxel=1
const VOXEL_MODUS = P.get('voxel') === '1';
let planet = null;
const feld = createGrabFeld({ radius: R, basis: (x, y, z) => { const p = planet.probe(x, y, z, 1); return p.h - p.feld; } });
planet = createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, eingriffe, feld });
let massiv = null;
if (GRAT) {
  const { findeGebirgspilot } = await import('./gebirgspilot.js');
  gebirgspilot = findeGebirgspilot({planet, geo, gitter: GITTER});
  if (gebirgspilot) {
    const { beschreibeMassiv } = await import('./gratmassiv.js');
    massiv = beschreibeMassiv(gebirgspilot,R,planet);
    planet = createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, eingriffe, feld, massiv });
  }
}
{ // alter Spielstand mit Voxel-Gruben → als Gruben ins Höhenfeld übernehmen
  let fz = stand?.feld;
  if (!fz && stand?.voxel?.ops?.length && !VOXEL_MODUS) fz = { ops: stand.voxel.ops.flatMap((o) => {
    const l = Math.hypot(o.x, o.y, o.z), h = l - R, d = [o.x / l, o.y / l, o.z / l];
    if (h < planet.oberflaeche(d[0], d[1], d[2], 1) - 3.5) return [];   // tief im Berg (Tunnel): geht im Höhenfeld nicht
    return [{ typ: o.typ, d, r: o.r * 1.15, ziel: o.typ === 'weg' ? h - o.r * 0.8 : h + o.r * 0.8 }];
  }) };
  if (fz) feld.lade(fz);
}

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: P.get('logtiefe') !== 'aus' });   // ?logtiefe=aus nur zum Messen (Tiefenfehler!)
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// Kontextverlust (Android beim App-Wechsel): sofort sichern, Hinweis mit „Weiter“/„Neu laden“ statt schwarzem Bild
createKontextWache({ canvas: renderer.domElement, sichern: () => spielstand.jetzt(), gesichert: !(GRIFFPROBE || DAEMMERTEST || HOFTEST || KUESTEN_LICHT || LICHTPROBE || WALDRAND.probe || PILOT || TALDEMO || P.get('test')) });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Filmische Tonwerte: helle Sonne ohne ausgebrannte Flächen, satte Schatten (Himmel-Hintergrund bleibt unberührt)
renderer.toneMapping = P.get('ton') === 'aus' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = +(P.get('belichtung') || 1.15);   // 1,3 wirkte am Handy blass/ausgewaschen
renderer.info.autoReset = false; // Zählung über Hauptszene + Niederschlag (Reset je Bild in der Schleife)
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const STANDARD_FERNE = 5e8;
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.2, STANDARD_FERNE);
const sonne = new THREE.DirectionalLight(0xfff1dc, 2.4);
sonne.position.copy(SONNE);
// Schatten der Sonne: Kasten ±SCHATTEN m um den Spieler, folgt der Kamera in Texel-Schritten (kein Flimmern)
const SCHATTEN = 40, SCHATTEN_KARTE = Math.min(innerWidth, innerHeight) < 700 ? 1024 : 2048;
let SCHATTEN_TEXEL = (2 * SCHATTEN) / SCHATTEN_KARTE;   // ändert sich mit der Grafik-Einstellung
sonne.castShadow = true;
sonne.shadow.autoUpdate = false;
sonne.shadow.mapSize.set(SCHATTEN_KARTE, SCHATTEN_KARTE);
Object.assign(sonne.shadow.camera, { left: -SCHATTEN, right: SCHATTEN, top: SCHATTEN, bottom: -SCHATTEN, near: 1, far: 700 });
sonne.shadow.camera.updateProjectionMatrix();
sonne.shadow.bias = -0.0004;
sonne.shadow.normalBias = 0.06;
const himmelLicht = new THREE.HemisphereLight(0xa8ccff, 0x3b3424, 0.7);
const hellBlau = new THREE.Color(0xa8ccff);
const luftBlau = new THREE.Color(0xaabfdf), wolkenGrau = new THREE.Color(0xcfd4d9);
const sonnenWeiss = new THREE.Color(1, 0.96, 0.89), sonnenWarm = new THREE.Color(1, 0.65, 0.36);
// Fernschatten (Berge über Täler, ~1,6 km): zweites, dunkles Richtungslicht direkt nach der Sonne (Schattenindex 1)
const fern = createFernSchatten({ renderer });
// Schatten-Cache: ruhende Sonnenschatten nur bei Bedarf neu, Figur/Tiere jedes Bild obendrauf (schatten-cache.js)
const schatten = createSchattenCache({ renderer, sonne, scene, camera });
schatten.aus = P.get('schattencache') === 'aus';
scene.add(sonne, sonne.target, fern.licht, fern.licht.target, himmelLicht, new THREE.AmbientLight(0x404858, 0.25));
installiereDunst(); // vor dem ersten Material: Nebel-Bausteine ersetzen
scene.fog = new THREE.FogExp2(0x9cc4ec, 0);

// Loch-Maske: wo das Höhenfeld im Hohlraum liegt, wirft der Bodenshader es weg. Standard: Stollen-Mundlöcher (stollen.js, Kapseln
// kamerarelativ, exakt). ?voxel=1: Voxel-Säulen (Grabstellen) – Mitte/Achsen kommen kamerarelativ aus voxel-erde.js
const LOCH_GLSL = !VOXEL_MODUS ? STOLLEN_GLSL : `uniform vec4 uLochM[${LOCH_MAX}]; uniform vec4 uLochA[${LOCH_MAX}]; uniform vec4 uLochB[${LOCH_MAX}]; uniform int uLochN;
varying vec3 vRelW;
bool imLoch(vec3 p) {
  for (int i = 0; i < ${LOCH_MAX}; i++) {
    if (i >= uLochN) break;
    vec3 q = p - uLochM[i].xyz;
    if (abs(dot(q, uLochA[i].xyz)) < 1.0 && abs(dot(q, uLochB[i].xyz)) < 1.0 && dot(q, q) < 3600.0) return true;
  }
  return false;
}
`;
const planetLicht = createPlanetLicht(scene, camera);
const { material: bodenMat, uniforms: wasserU } = createPlanetOberflaeche({ lochGlsl: LOCH_GLSL, licht: planetLicht.uniforms, walderde: WALDERDE, walderdeStil: WALDSTIL, hangbild: HANGAUSSCHNITT ? HANGBILD : null, planetRadius: R });
// Schattenbild der Kacheln: dieselbe Loch-Maske (sonst wirft der unsichtbare alte Boden Schatten in die Grube)
const bodenTiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
bodenTiefe.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, wasserU);
  sh.vertexShader = 'varying vec3 vRelW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRelW = (modelMatrix * vec4(position, 1.0)).xyz;');
  sh.fragmentShader = LOCH_GLSL + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (imLoch(vRelW)) discard;');
};
bodenTiefe.customProgramCacheKey = () => 'erde-boden-tiefe-loch';
// Voxel-Meshes (Grabstellen): gleiches Bodenmaterial (Licht, Körnung, Farben) ohne Loch-Maske, beidseitig
const voxelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
voxelMat.defines = { VOXEL: 1 };
voxelMat.shadowSide = THREE.BackSide;   // Schattenbild aus den Rückseiten: kein Selbstschatten-Flimmern (Akne) auf der Grabfläche
voxelMat.onBeforeCompile = bodenMat.onBeforeCompile;
voxelMat.customProgramCacheKey = () => 'erde-boden-voxel';
// Stollen-Wände: wie Voxel, aber was über dem Gelände liegt (Attribut ueber, m), wirft der Shader weg → das Mundloch passt genau
const stollenMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
stollenMat.defines = { VOXEL: 1 };
stollenMat.onBeforeCompile = (sh, r) => {
  bodenMat.onBeforeCompile(sh, r);
  sh.vertexShader = 'attribute float ueber;\nvarying float vUeber;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvUeber = ueber;');
  // 0,2 m: lieber eine schmale Kante über dem Gelände als ein Spalt (das gezeichnete Netz weicht um Zentimeter ab)
  sh.fragmentShader = 'varying float vUeber;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vUeber > 0.2) discard;');
};
stollenMat.customProgramCacheKey = () => 'erde-boden-stollen';
const stufenMat = []; // Debug: jede Stufe eigene Farbe
for (let i = 0; i <= MAX_STUFE; i++) stufenMat.push(new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL((i * 0.13) % 1, 0.6, 0.55), roughness: 1 }));
let stufenFarben = false;

// ---------- Kacheln ----------
const welt = new THREE.Group();
scene.add(welt);
// ---------- Fernwald: Bäume als Punkte (Silhouette im Shader), hängen an ihrer Gelände-Kachel ----------
const fernU = { uPixel: { value: 600 }, uNah: { value: 270 }, uMarkeNah: { value: STREU_FERN }, uMarkeBlende: { value: MARKEN_BLENDE }, uLicht: { value: new THREE.Color(1, 1, 1) }, uNebelDichte: { value: 0 }, uNebelFarbe: { value: new THREE.Color() }, uSonneV: { value: new THREE.Vector3(0, 1, 0) }, uSonneFarbe: { value: new THREE.Color() }, uPlanetCam: wasserU.wasserCam };
const fernMat = createPlanetFernwald(fernU);
const markenMat = createPlanetFernwald(fernU, { marken: true });
const markenMeshes = new Set();
function markenAktualisieren(mesh) {
  const { keys, hoehen } = mesh.userData;
  const g = mesh.geometry.attributes.groesse;
  for (let i = 0; i < keys.length; i++) g.setX(i, eingriffe.istWeg(keys[i], MARKEN_INDEX) ? 0 : hoehen[i]);
  g.data.needsUpdate = true;
}
function erzeuge(d) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(d.col, 3, true));
  geo.setAttribute('nass', new THREE.BufferAttribute(d.nass, 1, true));
  geo.setAttribute('flut', new THREE.BufferAttribute(d.flut, 1));   // Flusspegel-Shader: 0 = kein Fluss, 1 = Fluss, sonst Höhe über Flussspiegel
  geo.setAttribute('land', new THREE.BufferAttribute(d.land, 3, true));
  geo.setAttribute('hohl', new THREE.BufferAttribute(d.hohl, 1, true));
  if (WALDERDE) geo.setAttribute('walderde', new THREE.BufferAttribute(d.walderde ?? new Uint8Array(d.hohl.length), 1, true));
  geo.setAttribute('gras', new THREE.BufferAttribute(d.gras, 2, true));   // Gras-Teppich: Menge, Trockenheit
  geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
  if (d.kugel) geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.kugel[0], d.kugel[1], d.kugel[2]), d.kugel[3]); else geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, stufenFarben ? stufenMat[d.L] : bodenMat);
  m.receiveShadow = true;
  m.customDepthMaterial = bodenTiefe;
  m.layers.enable(GRAS_EBENE);   // Höhenkarte des Gras-Teppichs liest nur die Gelände-Kacheln
  m.castShadow = true;   // nah: feine Kacheln (Böschungen, Grubenränder); fern: Berge in die Fernschatten-Karte
  m.userData = { mitte: d.mitte, L: d.L, netz: netzDaten(d) };
  m.visible = false;
  if (d.baeume) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.baeume.pos, 3));
    const ga = new THREE.InterleavedBuffer(d.baeume.groesse, 2);
    g.setAttribute('groesse', new THREE.InterleavedBufferAttribute(ga, 1, 0));
    g.setAttribute('art', new THREE.InterleavedBufferAttribute(ga, 1, 1));
    g.setAttribute('farbe', new THREE.BufferAttribute(d.baeume.farbe, 3, true));
    g.computeBoundingSphere();
    const punkte = new THREE.Points(g, fernMat);
    m.add(punkte);
  }
  if (d.marken) {
    const mMarken = baueFernmarken(d.marken, markenMat);
    mMarken.userData.keys = d.marken.keys;
    mMarken.userData.hoehen = d.marken.keys.map((_, i) => d.marken.groesse[i * 2]);
    markenAktualisieren(mMarken);
    markenMeshes.add(mMarken);
    m.add(mMarken);
  }
  welt.add(m);
  return m;
}
// Boden-Netz: welche Kachel gerade gezeichnet wird → Natur sitzt genau auf dem sichtbaren Boden (boden-netz.js)
const bodenNetz = createBodenNetz({ N: ZELLEN, maxStufe: MAX_STUFE + 2 });   // +2: feinere Kacheln an Grabstellen
const fussHoehe = createGehboden({ planet, bodenNetz, minStufe: Math.max(0, MAX_STUFE - 1) });
let netzNeu = false, netzT = 0;
function netzDaten(d) {
  const [f, L, ix, iy] = String(d.key).split('/').map(Number), M = ZELLEN + 1, radien = d.radien ?? new Float32Array(M * M);
  if (!d.radien) for (let v = 0; v < M * M; v++) radien[v] = Math.hypot(d.pos[v * 3] + d.mitte[0], d.pos[v * 3 + 1] + d.mitte[1], d.pos[v * 3 + 2] + d.mitte[2]);
  return { key: d.key, k: { f, L, ix, iy }, radien, nass: d.nass.subarray(0, M * M) };
}
const zeige = (m, an) => {
  if (!m) return;
  m.visible = an;
  const n = m.userData.netz;
  if (an) bodenNetz.setze(n.key, n.k, n.radien, n.nass); else bodenNetz.weg(n.key);
  netzNeu = true;
  if (an) grasTeppich?.neu();
};
const entsorge = (m) => {
  if (m.visible) zeige(m, false);
  welt.remove(m);
  m.geometry.dispose();
  for (const c of m.children) {
    markenMeshes.delete(c);
    c.geometry.dispose();
  }
};

// Worker-Pool; bei file:// oder Fehler: Bau im Hauptthread mit Zeitbudget
const dispatch = createKachelDispatch();
let worker = [], wi = 0; // eigener Rundlauf für Voxel und Stollen
let bauMs = 0, bauN = 0;
function workerVerloren(w) {
  if (!worker.includes(w)) return;
  worker = worker.filter(x => x !== w);
  voxel?.verloren(); stollen?.verloren();
  // Auch bei nur einem verlorenen Worker gehen seine Aufträge an die noch lebenden Worker zurück.
  for (const [key, a] of w.offen) {
    if (a.art === 'streu' && !streuWunsch.has(a.k.key)) streuLaeuft.delete(a.k.key);
    else dispatch.einfuegen(key, a.k, a.art, true);
  }
  w.offen.clear();
  w.terminate();
}
function starteWorker() {
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < n; i++) try {
    const w = new Worker(new URL('./kachel-worker.js?v=20261208-pegel', import.meta.url), { type: 'module' });
    w.offen = new Map();
    w.onmessage = ({ data: d }) => {
      if (!worker.includes(w)) return;
      if (d.typ === 'voxel') { voxel.fertig(d); return; }
      if (d.typ === 'stollen') { stollen.fertig(d); return; }
      if (d.typ === 'hoehle') { stollen.hoehleFertig(d.key, d.h); return; }
      if (d.typ === 'streu') {
        w.offen.delete('s:' + d.key);
        streuFertig(d);
        dispatchBau(0); // freien Slot füllen, auch wenn gerade ein langes Renderbild läuft
        return;
      }
      w.offen.delete(d.key); bauMs += d.ms; bauN++; strom.fertigGebaut(d.key, d);
      dispatchBau(0);
    };
    w.onerror = () => workerVerloren(w);
    worker.push(w);
    w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
  } catch { break; }
}
function bauen(k) { dispatch.einfuegen(k.key, k, 'bau'); }
function dispatchBau(budgetMs) {
  if (worker.length) {
    for (const w of worker) {
      if (w.offen.size) continue;
      const a = dispatch.nimm();
      if (!a) break;
      w.offen.set(a.key, a);
      try { w.postMessage({ art: a.art, k: a.k, walderde: WALDERDE, waldboden: WALDRAND.neu }); }
      catch { workerVerloren(w); }
    }
    return;
  }
  // Ohne Worker wird dieselbe Wunschliste mit einem knappen Bildzeitbudget verarbeitet.
  const t0 = performance.now();
  let a;
  while (performance.now() - t0 < budgetMs && (a = dispatch.nimm())) {
    if (a.art === 'streu') streuFertig(streueKachel(a.k, planet, { waldboden: WALDRAND.neu }));
    else {
      const t = performance.now(), d = baueKachel(a.k, planet, ZELLEN, WALDERDE);
      bauMs += performance.now() - t; bauN++;
      strom.fertigGebaut(a.k.key, d);
    }
  }
}
// ---------- Natur: Streu-Kacheln (~80 m) rund um die Kamera ----------
const STREU_L = streuStufe(R);
const streuDa = new Map(), streuLaeuft = new Set();
let streuWunsch = new Map(), naturNeuSeit = null;
function streuFertig(d) {
  streuLaeuft.delete(d.key);
  if (!streuWunsch.has(d.key)) return;
  streuDa.set(d.key, d);
  naturNeuSeit ??= performance.now();
}
function streuen(wunsch) {
  streuWunsch = new Map(wunsch.map(k => [k.key, k]));
  for (const key of streuLaeuft) {
    const k = streuWunsch.get(key);
    if (k) dispatch.prioritaet('s:' + key, k);
    else if (dispatch.streiche('s:' + key)) streuLaeuft.delete(key);
  }
  for (const k of wunsch) {
    if (streuDa.has(k.key) || streuLaeuft.has(k.key)) continue;
    if (streuLaeuft.size >= 8) break;
    streuLaeuft.add(k.key);
    dispatch.einfuegen('s:' + k.key, k, 'streu');
  }
  if (streuDa.size > 500) {
    for (const key of streuDa.keys()) if (!streuWunsch.has(key) && streuDa.size > 300) streuDa.delete(key);
  }
}
const natur = createNatur(scene, {
  istWeg: eingriffe.istWeg, renderer, bodenNetz, waldboden: WALDRAND.neu, kronenfilter: P.get('kronenfilter') !== 'alt', kronenprobe: WALDSTIL && P.get('kronen') !== 'alt',
  freihalten: HOFTEST || DAEMMER_AN || BERGAUF ? (x,y,z,art) => hofprobe?.frei(x,y,z) || daemmerwald?.frei(x,y,z,art) || bergFrei?.(x,y,z,art) : null,
  kleinerAtlas: navigator.maxTouchPoints > 0 || innerWidth < 700 || P.get('grafik') === 'Niedrig',
});

// ---------- Zeit, Wetter, Inventar, Aktionen ----------
const zw = createZeitWetter({ seed: SEED, zustand: stand?.zeit });
const inventar = createInventar({ plaetze: 30, stapel: 999 });
if (stand?.inventar) inventar.lade(stand.inventar);
else if (!WILDSTART) for (const w of ['axt', 'schaufel', 'spitzhacke']) inventar.gib(w, 1);
let erw = null, speicherBereit = false;
// Erste Stunde: letzter sicherer Standort zu Fuß (Kamera, Blick, Aufwach-Platz) – übersteht Neuladen
let letzterOrt = ERSTE_STUNDE ? stand?.ort ?? null : null, ortBereit = false;
// Beim Speichern frisch lesen (App-Wechsel sichert sofort) – erst nach dem Wiederherstellen, sonst ginge der alte Standort verloren
function ortJetzt() {
  if (ortBereit && gehen && amBoden && !schwimmt && !erwWelt.dienste.ueberleben?.tot) letzterOrt = { cam: cam.toArray(), vorn: vorn.toArray(), heimat: heimat.toArray() };
  return letzterOrt ?? undefined;
}
// Daten erst liefern, wenn alle Teile stehen (sonst würde ein früher App-Wechsel halbe Stände sichern)
function spielstandDaten() {
  if (!speicherBereit) return null;
  return { eingriffe: eingriffe.zustand(), feld: feld.zustand(), voxel: VOXEL_MODUS ? voxel.zustand() : stand?.voxel, stollen: VOXEL_MODUS ? stand?.stollen : stollen.zustand(), inventar: inventar.zustand(), zeit: zw.zustand(), erw: erw?.zustand(), stunde: ersteStunde && { ...ersteStunde.zustand(), fluss: flussBesucht?.toArray(), nass: flussNass?.toArray() }, ort: ERSTE_STUNDE ? ortJetzt() : undefined };
}
const speichern = () => spielstand.merke();
/** Kachel vom Eingriff e betroffen? (Mitte näher als halbe Diagonale + Radius) */
function betroffen(k, e) {
  const { d, kante } = kachelMitte(k, R);
  const cos = d[0] * e.d[0] + d[1] * e.d[1] + d[2] * e.d[2];
  return Math.acos(Math.min(1, cos)) * R < kante * 0.8 + e.r + 1;
}
// ---------- Voxel-Nahzone: Gruben, Tunnel (docs/plaene/ERDE-FUNDAMENT.md) ----------
const voxelGruppe = new THREE.Group();
scene.add(voxelGruppe);
const voxel = createVoxelErde({
  THREE, planet, gruppe: voxelGruppe, material: voxelMat, zustand: VOXEL_MODUS ? stand?.voxel : null,
  sende(job) { if (!worker.length) return false; worker[wi++ % worker.length].postMessage(job); return true; },
});
// Stollen (Standard): waagerecht in eine Wand graben → Kapsel-Tunnel, Höhenfeld bleibt (stollen.js)
const stollenGruppe = new THREE.Group();
scene.add(stollenGruppe);
const stollen = createStollen({
  THREE, planet, gruppe: stollenGruppe, material: stollenMat, auge: 1.7 /* = AUGE */, zustand: VOXEL_MODUS ? null : stand?.stollen,
  sende(job) { if (!worker.length) return false; worker[wi++ % worker.length].postMessage(job); return true; },
  // natürliche Höhlen (hoehlen.js): wenige, groß, Eingang am steilen Hang. ?hoehlen=aus schaltet sie ab, ?hoehle=1 springt hin.
  hoehlen: !VOXEL_MODUS && P.get('hoehlen') !== 'aus', seed: SEED,
  beiHoehle: (h) => { fleckWarte.push(...h.kapseln); },
});
// Flecken über Höhlen erst, wenn man näher als ~250 m kommt, und höchstens einer je Bild (jeder kostet einige ms)
const fleckWarte = [];
let fleckT = 0;
function hoehleFleckenNah() {
  for (let i = 0; i < fleckWarte.length; i++) {
    const k = fleckWarte[i];
    if (Math.hypot(k.a[0] - cam.x, k.a[1] - cam.y, k.a[2] - cam.z) > 250) continue;
    fleckWarte.splice(i, 1);
    hoehleFleck(k);
    return;
  }
}
// Natur über Mundlöchern (Höhlen, Stollen) stünde in der Luft: Stücke, deren Fuß im Hohlraum steht, weg (wie beim Graben)
let naturRaeumT = 0;
function hoehleNaturRaeumen() {
  let weg = 0;
  for (const m of stollen.muenderNah(cam, 60)) for (const o of natur.alleIm(m.p, m.r)) if (stollen.abstand(o.x, o.y, o.z) < 0.15) { eingriffe.entferne(o.id); weg++; }
  if (weg) { natur.neu(); speichern(); }
}
// Stollen-Shader gleich beim Start übersetzen (unsichtbares Dreieck): sonst stockt das Bild, wenn der erste Stollen/die erste
// Höhle ins Bild kommt (Programm-Link auf dem Handy: einige 100 ms)
{
  const g = new THREE.BufferGeometry(), z = (n) => new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(z(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(z(9), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(9), 3, true)); g.setAttribute('land', new THREE.BufferAttribute(new Uint8Array(9), 3, true));
  g.setAttribute('nass', new THREE.BufferAttribute(new Uint8Array(3), 1, true)); g.setAttribute('ueber', new THREE.BufferAttribute(z(3), 1));
  const m = new THREE.Mesh(g, stollenMat);
  m.frustumCulled = false;
  stollenGruppe.add(m);
  setTimeout(() => { stollenGruppe.remove(m); g.dispose(); }, 4000);
}
// Über einer Höhle Flecken anlegen (nicht gespeichert – die Höhle kommt jedes Mal gleich aus dem Seed): feine Kacheln, kurze Schürzen
function hoehleFleck(k) {
  const m = [(k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2, (k.a[2] + k.b[2]) / 2], l = Math.hypot(...m);
  const op = { typ: 'mark', d: m.map((v) => v / l), r: Math.hypot(k.b[0] - k.a[0], k.b[1] - k.a[1], k.b[2] - k.a[2]) / 2 + k.r + 2 };
  const betroffen = feld.stempel(op);
  if (betroffen.length) feldGeaendert({ op, betroffen });
}
const loch = VOXEL_MODUS ? voxel : stollen;   // schneidet das Höhenfeld aus, kennt Wände/Decken/Boden an Grabstellen
Object.assign(wasserU, loch.uniforms);
// Gras-Teppich: Gras überall (GPU), liest Höhe/Menge aus einer Höhenkarte der gezeichneten Kacheln; Grabstellen bleiben frei
let lochAlt = -1;
const naturBlick = { dir: new THREE.Vector3(0, 0, 1), cos: 0 };
var grasTeppich = createGrasTeppich({ renderer, scene, camera, waldboden: WALDRAND.neu, loch: { uniforms: loch.uniforms, glsl: LOCH_GLSL } });
let grobT = 0;
const grobOffen = [];
// Über dem Stollen Flecken anlegen: Gelände dort fein, Kachel-Schürzen kurz (sonst hängen sie als Wand in den Stollen)
function stollenFlecken(mund, d, db) {
  for (const [q, r] of [[db, 3], ...(mund ? [[d, 6]] : [])]) {
    const x = feld.setze({ typ: 'mark', d: q, r });
    if (x.betroffen.length) feldGeaendert(x);
  }
  speichern();
}
function feldGeaendert({ op, betroffen }) {
  for (const w of worker) w.postMessage({ art: 'feld', op });
  // je Schlag nur die feinen Kacheln (≤ ~40 m) sofort neu; grobe (bis ~1,2 km) gesammelt 2 s nach dem letzten Schlag
  strom.erneuere((k) => k.L >= 11 && feld.kachelTrifft(k, betroffen));
  grobOffen.push(...betroffen); clearTimeout(grobT);
  grobT = setTimeout(() => { const b = grobOffen.splice(0); strom.erneuere((k) => k.L >= 7 && k.L < 11 && feld.kachelTrifft(k, b)); kachelVersion = ''; }, 2000);   // '' → nächstes Bild wählt neu und baut sie
}
const aktionen = createAktionen({
  planet, eingriffe, natur, inventar, seed: SEED, voxel: VOXEL_MODUS ? voxel : null, feld: VOXEL_MODUS ? null : feld,
  beiVoxel: () => speichern(),
  beiFeld: (x) => {
    feldGeaendert(x);
    const d = x.op.d, h = R + feld.hoehe(d[0], d[1], d[2]);
    stollen.aufFeld([d[0] * h, d[1] * h, d[2] * h]);   // Grube an einem Stollen: Mundloch/Wände dort neu
    speichern();
  },
  stollen: VOXEL_MODUS ? null : stollen,
  beiStollen: ({ mund, d, db }) => stollenFlecken(mund, d, db),
  beiEingriff: (e) => { for (const w of worker) w.postMessage({ art: 'eingriff', e }); strom.erneuere((k) => betroffen(k, e)); speichern(); },
  beiEntfernen: () => {
    natur.neu();
    for (const mesh of markenMeshes) markenAktualisieren(mesh);
    speichern();
  },
});

starteWorker();
const strom = createKachelStrom({ bauen, erzeuge, zeige, entsorge, parallel: Math.max(3, worker.length * 3), budget: true, storniere: dispatch.streiche, prioritaet: dispatch.prioritaet });   // Meshes je Bild nach Budget (Sinkflug)

// ---------- Lufthülle von außen, Sterne ----------
const atmo = new THREE.Mesh(new THREE.SphereGeometry(R + ATMO, 160, 80), new THREE.ShaderMaterial({
  uniforms: { sonne: { value: SONNE }, innen: { value: R / (R + ATMO) } },
  vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz);
vW = normalize(normal); gl_Position = projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`,
  fragmentShader: `#include <logdepthbuf_pars_fragment>
uniform vec3 sonne; uniform float innen; varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
#include <logdepthbuf_fragment>
  float d = -dot(vN, vV);
  float rand = sqrt(max(0.0, 1.0 - innen*innen));      // dort beginnt der Planet
  float k = smoothstep(0.0, rand, d);
  float tag = clamp(dot(vW, sonne) + 0.3, 0.05, 1.0);
  gl_FragColor = vec4(vec3(0.32, 0.6, 1.0) * k * tag * 1.3, 1.0);
}`,
  side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
}));
scene.add(atmo);
const sterne = (() => {
  const a = [];
  for (let i = 0; i < 4000; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(3e8); a.push(v.x, v.y, v.z); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
  p.frustumCulled = false; return p;
})();
scene.add(sterne);

// ---------- Besondere Orte aus der Geologie (Berg, Küste, Fluss, See, Vulkan) ----------
const orte = (() => {
  const { hoehe: H, spiegel: F, flaeche: A, ab } = geo, { n, dir, nb } = GITTER;
  const D = (c) => new THREE.Vector3(dir[c * 3], dir[c * 3 + 1], dir[c * 3 + 2]);
  let berg = 0, fluss = -1, see = -1, seeT = 0;
  for (let c = 0; c < n; c++) {
    if (H[c] > H[berg]) berg = c;
    if (H[c] > 40 && F[c] <= H[c] + 1 && A[c] > geo.amin && (fluss < 0 || A[c] > A[fluss])) fluss = c;
    if (F[c] > 0 && F[c] - H[c] > seeT) { seeT = F[c] - H[c]; see = c; }
  }
  let kueste = berg, kBest = -2, meer = -1;
  for (let c = 0; c < n; c++) {
    if (H[c] < 3 || H[c] > 40) continue;
    let amMeer = -1;
    for (let k = 0; k < 8; k++) { const q = nb[c * 8 + k]; if (q >= 0 && H[q] < 0) amMeer = q; }
    if (amMeer < 0) continue;
    const s = D(c).dot(D(berg));
    if (s > kBest) { kBest = s; kueste = c; meer = amMeer; }
  }
  const v = geo.vulkane.reduce((a, b) => (b.hoch > a.hoch ? b : a));
  let wald = kueste, wBest = 0; // dichter Wald in mildem Tiefland, nahe der Küste
  for (let c = 0; c < n; c++) {
    if (H[c] < 30 || H[c] > 700 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const w = waldDichte(tempAm(geo.temp0[c], H[c]), geo.feuchte[c]) * (1 + 0.3 * D(c).dot(D(kueste)));
    if (w > wBest) { wBest = w; wald = c; }
  }
  // je Biom ein Beispielort: flaches Land, kein Wasser, möglichst nah an der Küsten-Startstelle
  const biome = BIOM_NAME.map(() => ({ c: -1, s: -2 }));
  for (let c = 0; c < n; c++) {
    if (H[c] < 20 || H[c] > 900 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const b = biome[biom(tempAm(geo.temp0[c], H[c]), geo.feuchte[c])];
    let rand = false;  // nicht am Biom-Rand
    for (let k = 0; k < 8; k++) { const q = nb[c * 8 + k]; if (q >= 0 && biom(tempAm(geo.temp0[q], H[q]), geo.feuchte[q]) !== biom(tempAm(geo.temp0[c], H[c]), geo.feuchte[c])) rand = true; }
    if (rand) continue;
    const sc = D(c).dot(D(kueste));
    if (sc > b.s) { b.s = sc; b.c = c; }
  }
  // je Gestein ein Ort (flach, trocken, nah an der Küste) – ?ort=gestein0…4
  const gst = GESTEIN_NAME.map(() => ({ c: -1, s: -2 }));
  for (let c = 0; c < n; c++) {
    if (H[c] < 40 || H[c] > 900 || F[c] > H[c] + 1 || A[c] >= geo.amin) continue;
    const g = gst[geo.gestein[c]], sc = D(c).dot(D(kueste));
    if (sc > g.s) { g.s = sc; g.c = c; }
  }
  // Tafelberge: trocken-warm, Sandstein/Kalk, kein Gebirge, mittlere Höhe – am liebsten mit Fluss (Schlucht) in der Nähe
  let tafel = kueste, tBest = -1;
  for (let c = 0; c < n; c++) {
    if (H[c] < 150 || H[c] > 1500 || geo.gestein[c] > 1 || geo.gebirge[c] > 0.12 || F[c] > H[c] + 1 || geo.feuchte[c] > 0.36 || geo.temp0[c] < 9) continue;
    const w = Math.min(1, (0.4 - geo.feuchte[c]) / 0.2) * Math.min(1, (geo.temp0[c] - 7) / 7) * (A[c] > geo.amin ? 1.5 : 1);
    if (w > tBest) { tBest = w; tafel = c; }
  }
  const biomOrte = {};
  gst.forEach((g, i) => { if (g.c >= 0) biomOrte['gestein' + i] = D(g.c); });
  biome.forEach((b, i) => { if (b.c >= 0) biomOrte['biom' + i] = D(b.c); });
  return { ...biomOrte, wald: D(wald), tafel: D(tafel),
    berg: D(berg), kueste: D(kueste), meer: D(meer >= 0 ? meer : kueste), fluss: D(fluss >= 0 ? fluss : kueste),
    flussAb: D(fluss >= 0 ? ab[ab[ab[fluss]] >= 0 ? ab[fluss] : fluss] : kueste),
    see: D(see >= 0 ? see : kueste), vulkan: new THREE.Vector3(...v.d), kraterWeg: (v.rad || 0.035) * R * 0.32,
  };
})();
const daemmerOrt = DAEMMER_AN || DAEMMERTEST ? findeDaemmerHain(
  stand?.eingriffe || stand?.feld ? createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER }) : planet,
  orte.wald.toArray(),
) : null;
const daemmerZentrum = daemmerOrt ? new THREE.Vector3(...daemmerOrt.mitte).multiplyScalar(R+planet.oberflaeche(...daemmerOrt.mitte,1)) : null;
const daemmerHimmel = new THREE.Color(0x788d89), daemmerLuft = new THREE.Color(0x7f9490);
const daemmerSonne = new THREE.Color(0xffc794);
function daemmerAnOrt(d,h) { return DAEMMER_AN ? daemmerFaktor(daemmerOrt?.mitte,d.x,d.y,d.z,R,h) : 0; }
function ladeDaemmerwald() {
  if (!DAEMMER_AN || !daemmerOrt || daemmerLaden) return;
  daemmerLaden = true;
  return import('./planet-daemmerwald.js').then(({ createPlanetDaemmerwald }) => {
    daemmerwald = createPlanetDaemmerwald(scene,daemmerOrt,planet,SEED);
    natur.neu();
  }).catch((e) => console.warn('Dämmerwald-Region konnte nicht geladen werden',e));
}
// Sonne so stellen, dass am Ort Vormittag ist (später: echte Tageszeit)
// Schatten-Kasten an der Kamera, in Texel-Schritten der Sonnen-Ebene eingerastet; Sonne 300 m davor
const sU = new THREE.Vector3(), sV = new THREE.Vector3(), sZiel = new THREE.Vector3();
function schattenZiel(s) {
  sU.set(0, 1, 0).cross(s); if (sU.lengthSq() < 1e-6) sU.set(1, 0, 0).cross(s); sU.normalize();
  sV.crossVectors(s, sU);
  const texel = SCHATTEN_TEXEL;
  const u = cam.dot(sU), v = cam.dot(sV);
  sZiel.copy(sU).multiplyScalar(Math.round(u / texel) * texel - u).addScaledVector(sV, Math.round(v / texel) * texel - v);
  sonne.target.position.copy(sZiel);
  sonne.position.copy(sZiel).addScaledVector(s, 300);
}
// Mond (engine/render/mond.js): umkreist den Planeten in 29,5 Tagen, Phase aus dem Winkel zur Sonne
const mond = createMond(scene, { abstand: 3000, schattenweite: 30, nachtseite: 'durchsichtig' });
const mondDir = new THREE.Vector3();
function mondRichtung(s, uhr) {
  const a = 2 * Math.PI * ((uhr.tag + uhr.stunde / 24) / 29.5 + 0.5);   // Tag 1 ≈ Vollmond
  const c = Math.cos(a), si = Math.sin(a);
  return mondDir.set(s.x * c - s.z * si, s.y * 0.6 + 0.08 * Math.sin(a * 0.5), s.x * si + s.z * c).normalize();
}
// Beim Springen an einen Ort: dort Vormittag (die Uhr läuft danach weiter, Sonne wandert)
function sonneZu(d) { zw.stelleOrtszeit([d.x, d.y, d.z], 9.5); }

// ---------- Kamera: Lage (m, Planetenmitte = 0), Blick nach vorn (tangential) + Neigung ----------
const cam = new THREE.Vector3();
const vorn = new THREE.Vector3();
let neigung = 0;
const oben = new THREE.Vector3(), blick = new THREE.Vector3(), rechts = new THREE.Vector3(), tmp = new THREE.Vector3();
const wandAlt = new THREE.Vector3(), schrittV = new THREE.Vector3();
const boden = (v) => { tmp.copy(v).normalize(); return Math.max(0, planet.oberflaeche(tmp.x, tmp.y, tmp.z, 0.5)); };
function gehOberflaeche(v) {
  if (VOXEL_MODUS) return boden(v);
  const sb = stollen.boden(v, AUGE);   // im/am Stollen: dessen flacher Boden
  if (sb !== null) return sb;
  tmp.copy(v).normalize();
  const probe = planet.probe(tmp.x, tmp.y, tmp.z, 0.5);
  return Math.max(0, probe.wasser, fussHoehe(tmp.x, tmp.y, tmp.z, probe));
}


const ORTE = {
  orbit:  { ziel: 'kueste', h: 900_000, nei: -89, blick: 'berg' },
  berg:   { ziel: 'berg', h: 7000, nei: -18, blick: 'berg', weg: 12000 },
  kueste: { ziel: 'kueste', h: 400, nei: -12, blick: 'berg' },
  boden:  { ziel: 'kueste', h: 1.8, nei: -3, blick: 'berg' },
  himmel: { ziel: 'kueste', h: 1.8, nei: 40, blick: 'berg' },
  fluss:  { ziel: 'fluss', h: 60, nei: -14, blick: 'flussAb', weg: 150 },
  ufer:   { ziel: 'fluss', h: 1.8, nei: -8, blick: 'fluss', weg: 35, gehen: true },
  see:    { ziel: 'see', h: 250, nei: -10, blick: 'see', weg: 2500 },
  vulkan: { ziel: 'vulkan', h: 2500, nei: -8, blick: 'vulkan', weg: 9000 },
  krater: { ziel: 'vulkan', h: 1500, nei: -55, blick: 'vulkan', weg: orte.kraterWeg },
  wald:   { ziel: 'wald', h: 1.8, nei: 2, blick: 'berg', gehen: true },
  strand: { ziel: 'kueste', h: 1.8, nei: -9, blick: 'meer', gehen: true },
  tafel:  { ziel: 'tafel', h: 120, nei: -10, blick: 'berg', weg: 900 },
};
const BIOM_ORTE = Object.keys(orte).filter((k) => k.startsWith('biom'));
for (const k of Object.keys(orte).filter((k) => k.startsWith('gestein'))) ORTE[k] = { ziel: k, h: 1.8, nei: -6, blick: 'berg', gehen: true, weg: 3 };
for (const k of BIOM_ORTE) ORTE[k] = { ziel: k, h: 1.8, nei: 2, blick: 'berg', gehen: true };
let biomWahl = -1;
document.getElementById('bBiom').onclick = (e) => {
  biomWahl = (biomWahl + 1) % BIOM_ORTE.length;
  setzeOrt(BIOM_ORTE[biomWahl]);
  e.currentTarget.textContent = '▸ ' + BIOM_NAME[+BIOM_ORTE[biomWahl].slice(4)];
};
let heimat = orte.kueste.clone().normalize();   // Aufwach-Platz nach dem Tod (letzter Sprung zu Fuß)
let kuestenpanorama;
function setzeOrt(name) {
  hoflauf = null; waldrandMeter = null;
  taldemo?.pause();
  if (name === 'fjord') {
    if (kuestenpanorama === undefined) kuestenpanorama = findeKuestenpanorama({ planet, geo, gitter: GITTER });
    if (kuestenpanorama) {
      const { richtung, vorn: vor, hoehe, neigung: nick } = kuestenpanorama;
      oben.fromArray(richtung);
      cam.copy(oben).multiplyScalar(R + Math.max(hoehe, boden(oben) + AUGE));
      vorn.fromArray(vor);
      neigung = nick;
      sonneZu(oben);
      auto = null;
      setzeGehen(false);
      return;
    }
    name = 'kueste';
  }
  const o = ORTE[name] || ORTE.orbit;
  const d = orte[o.ziel].clone().normalize();
  if (o.weg) { // ein Stück abseits stehen, damit das Ziel im Blick ist
    const quer = new THREE.Vector3(0.3, 1, 0.2).cross(d).normalize();
    d.applyAxisAngle(quer, o.weg / R);
  }
  cam.copy(d).multiplyScalar(R + boden(d) + o.h);
  if (o.gehen) heimat.copy(d);
  sonneZu(d);
  oben.copy(d);
  vorn.copy(orte[o.blick]).multiplyScalar(R).sub(cam).projectOnPlane(oben);
  if (vorn.lengthSq() < 1e-6) vorn.set(0, 1, 0).projectOnPlane(oben);
  vorn.normalize();
  neigung = THREE.MathUtils.degToRad(o.nei);
  auto = null;
  setzeGehen(!!o.gehen);
}

// ---------- Geh-Modus: Schwerkraft, Springen, Schwimmen, Bäume/Felsen sind fest ----------
let gehen = false, fallV = 0, amBoden = false, schwimmt = false;
const AUGE = 1.7, GEH_TEMPO = 4.2, SPRUNG = 5.2, G_ERDE = 9.81;
const bGehen = document.getElementById('bGehen');
function setzeGehen(an) {
  if (an) { taldemo?.pause(); hoflauf = null; }
  gehen = an; fallV = 0;
  document.getElementById('aktionen').style.display = an ? 'flex' : 'none';
  bGehen.textContent = an ? '🕊 Fliegen' : '🚶 Gehen';
  bGehen.classList.toggle('on', an);
  if (an) { auto = null; neigung = THREE.MathUtils.clamp(neigung, -0.6, 0.6); }
}
bGehen.onclick = () => {
  setzeGehen(!gehen);
  if (gehen) {
    const d = cam.clone().normalize();
    cam.setLength(R + (turm?.aufDeck(cam, AUGE) ?? boden(d)) + AUGE);
    amBoden = true;
  }
};

// ---------- Erweiterungen (Überleben, Bauen, Tiere, Herstellen): Vertrag in erweiterungen.js ----------
const anker = new THREE.Group();
scene.add(anker);
let turm, turmBasis, turmHeimat = false;
const rauch = createVulkanRauch(anker, { vulkane: geo.vulkane, planet, R });
const wolkenDecke = P.get('wolken') === 'aus' ? null : createWolken(scene, { R });
const erwWelt = {
  THREE, scene, R, seed: SEED, anker, cam, oben, vorn, blick, planet, inventar, zw, natur, eingriffe, dienste: {}, ohneStartgeschenke: WILDSTART,
  bodenHoehe: (d) => boden(d),
  bodenPunkt(d, out = new THREE.Vector3()) {
    out.copy(d).normalize();
    const pr = planet.probe(out.x, out.y, out.z, 0.5);
    return out.multiplyScalar(R + Math.max(pr.h, pr.wasser));
  },
  spieler: () => ({ gehen, schwimmt, amBoden, fallV }),
  bewegt: (obj) => schatten.bewegt(obj),   // Figur, Tiere: kommen jedes Bild frisch in die Sonnenschattenkarte
  ansicht: () => (MENUE.person === 1 ? 1 : 3),
  setzeFall: (v) => { fallV = v; },
  drehe: (w) => { vorn.applyAxisAngle(oben, w); },   // Blick um die Ortsnormale drehen (Bogenmaß, + = links)
  melde: (t, gut = true) => melde(t, gut),
  speichern: () => speichern(),
  // nach dem Tod: zurück zum Startplatz (Ort beim Start bzw. letzter Sprung), zu Fuß
  aufwachen() {
    if (turmHeimat && sprungZumTurm()) return;
    const d = heimat.clone();
    cam.copy(d).multiplyScalar(R + boden(d) + AUGE); fallV = 0;
    if (!gehen) setzeGehen(true);
  },
  knopf(id, text, onklick) {
    const el = document.createElement('div');
    el.className = 'b'; el.id = id; el.textContent = text;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); onklick(); });
    document.getElementById('werkzeuge').appendChild(el);
    return el;
  },
};
// Nahwelt: flache Karte um den Spieler → Engine-Physik und -Kollision laufen auf der Kugel (docs/plaene/FUNDAMENT.md F1)
const nahAuge = new THREE.Vector3();
const nahwelt = createNahwelt({
  radius: R, mitte: (cam.lengthSq() > 0 ? cam : heimat).toArray(),
  hoehe: (dx, dy, dz) => fussHoehe(dx, dy, dz, planet.probe(dx, dy, dz, 0.5)),
  wasser: (dx, dy, dz) => { const pr = planet.probe(dx, dy, dz, 0.5); return pr.wasser > pr.h + 0.02 ? pr.wasser : null; },
  // Bau-Dienste fragen mit dem Augenpunkt (Fuß + 1,7 m)
  boden: (wx, wy, wz) => { const bau = erwWelt.dienste.bau; if (!bau?.bodenUnter) return null; nahAuge.set(wx, wy, wz); return bau.bodenUnter(nahAuge.setLength(nahAuge.length() + AUGE)); },
  hindernisse: (wx, wy, wz) => {
    const bau = erwWelt.dienste.bau; nahAuge.set(wx, wy, wz);
    return [natur.naheHindernisse(), bau?.hindernisse ? bau.hindernisse(nahAuge.setLength(nahAuge.length() + AUGE), 12) : null, daemmerwald?.hindernisse ?? null];
  },
});
erwWelt.nahwelt = nahwelt;
let nahStand = '';
function nachtLage() {
  return { gehen, tot: !!erwWelt.dienste.ueberleben?.tot, feuer: Math.max(erwWelt.dienste.bau?.waermeBei(cam) ?? 0, handfeuer?.waermeBei(cam) ?? 0),
    sonne: zw.sonne.dot(nachtHerkunft ?? oben), zeit: zw.uhr.tag * 24 + zw.uhr.stunde };
}
// Erste Stunde: Lage aus Inventar, Feuer, Sonne und Fluss → ein Ziel-Satz (Tagebuch-Zeile liest dienste.ersteStunde)
function stundeAktualisieren() {
  if (!ersteStunde || !nachtHerkunft) return;
  const w = erwWelt.dienste.wasserAmSpieler;
  if ((stundeT += 1) % 15 === 0 && !flussBesucht) {   // ~4×/s: steht man in einer Flusszelle (auch trocken am Ufer)?
    const l = cam.length(), pr = planet.probe(cam.x / l, cam.y / l, cam.z / l, 1);
    if (pr.fluss) flussBesucht = cam.clone();
  }
  if (w && !flussBesucht) flussBesucht = cam.clone();
  if (w && w.tiefe >= 0.3 && !flussNass) { flussNass = cam.clone(); }
  const weg = flussBesucht ? cam.distanceTo(flussBesucht) : 0;
  // gequert: nach dem Waten an Land, weiter vom Lager weg als die Einstiegsstelle (nicht zurück zum Ausgangsufer)
  const gequert = !!flussNass && !w && cam.distanceTo(flussNass) > 15 && cam.distanceTo(heimat.clone().multiplyScalar(cam.length())) > flussNass.distanceTo(heimat.clone().multiplyScalar(cam.length())) + 10;
  const r = ersteStunde.bild({
    steine: inventar.zaehle('steine'), stoecke: inventar.zaehle('stoecke'), holz: inventar.zaehle('holz'), hatAxt: inventar.hat('axt', 1),
    feuerBrennt: ['flamme', 'glut'].includes(handfeuer?.info.phase) || (erwWelt.dienste.bau?.waermeBei(cam) ?? 0) > 0,
    sonne: zw.sonne.dot(oben), tot: !!erwWelt.dienste.ueberleben?.tot,
    amFluss: !!flussBesucht, flussGequert: gequert, flussUmgangen: !flussNass && weg > 400,
  });
  erwWelt.dienste.ersteStunde = r;
  if (r.neu) { melde(r.ziel); speichern(); }
  // Standort merken: zu Fuß, lebend, auf festem Boden; gesichert alle ~10 s, wenn man sich > 5 m bewegt hat
  if (stundeT % 600 === 0 && gehen && amBoden && !schwimmt) {
    const alt = letzterOrt && new THREE.Vector3().fromArray(letzterOrt.cam);
    if (!alt || alt.distanceTo(cam) > 5) speichern();   // spielstandDaten() liest den Standort frisch (ortJetzt)
  }
}
// Gespeicherten Standort wiederherstellen (nach dem Wildstart, damit Feuerplatz und Uhr schon stehen)
function stelleGespeichertenOrt(o) {
  if (!o || !Array.isArray(o.cam) || o.cam.length !== 3 || !o.cam.every(Number.isFinite)) return false;
  const d = new THREE.Vector3().fromArray(o.cam).normalize();
  oben.copy(d);
  cam.copy(d).multiplyScalar(R + boden(d) + AUGE);   // auf den heutigen Boden setzen (Eingriffe, Kacheln)
  if (Array.isArray(o.heimat) && o.heimat.every(Number.isFinite)) heimat.fromArray(o.heimat).normalize();
  const v = Array.isArray(o.vorn) ? new THREE.Vector3().fromArray(o.vorn).projectOnPlane(d) : null;
  if (v && v.lengthSq() > 1e-8) vorn.copy(v.normalize()); else vorn.projectOnPlane(d).normalize();
  neigung = -0.07;
  setzeGehen(true);
  amBoden = true;
  sonneZu(d);
  return true;
}
function nachtAktualisieren() {
  stundeAktualisieren();
  if (!nachtProbe || !nachtHerkunft) return;
  if (ERSTE_STUNDE && nachtProbe.status === 'gescheitert') nachtProbe = createErsteNacht();   // Standardspiel: nach dem Tod neue Chance
  const lage = nachtLage(), vorher = nachtProbe.status, status = nachtProbe.bild(lage);
  if (!nachtProbe.wartet && nachtTempoVorher !== null) { zw.tempo = nachtTempoVorher; nachtTempoVorher = null; }
  if (nachtKnopf) {
    const text = nachtProbe.wartet ? 'Warten beenden' : 'Am Feuer warten';
    if (nachtKnopf.textContent !== text) { nachtKnopf.textContent = text; nachtKnopf.classList.toggle('on', nachtProbe.wartet); }
  }
  if (status !== vorher) melde(status === 'geschafft' ? 'Die erste Nacht ist überstanden.' : ERSTE_STUNDE ? 'Die Nacht hat dich erwischt. Mach ein Feuer, bevor es dunkel wird.' : 'Erste Nacht gescheitert. Neu laden zum Wiederholen.', status === 'geschafft');
  if (ERSTE_STUNDE) { nachtStatus = ''; return; }   // im Standardspiel spricht nur die Ziel-Zeile
  nachtStatus =status === 'geschafft' ? 'Erste Nacht überstanden' : status === 'gescheitert' ? 'Erste Nacht gescheitert' :
    nachtProbe.wartet ? 'Warten am Feuer bis zum Morgen …' : lage.feuer >= 12 ? 'Am Feuer: warm · „Am Feuer warten“' :
    inventar.hat('holz', 3) ? 'Erste Nacht: 5 Steine + 3 Holz fürs Feuer' : 'Erste Nacht: sammeln → Steinaxt → Holz';
}
erw = createErweiterungen(erwWelt, stand?.erw);
if (nachtProbe) nachtKnopf = erwWelt.knopf('aNacht', 'Am Feuer warten', () => {
  if (nachtProbe.wartet) { nachtProbe.stop(); nachtAktualisieren(); return; }
  if (!nachtHerkunft || !erwWelt.dienste.ueberleben || !nachtProbe.warte(nachtLage())) {
    melde(nachtProbe.status === 'offen' ? 'Geh zu Fuß näher an ein Lagerfeuer.' : 'Diese Nacht ist beendet.', false);
    return;
  }
  nachtTempoVorher = zw.tempo;
  zw.tempo = NACHT_TEMPO;
});

if (WILDSTART && !(ERSTE_STUNDE && stand?.inventar)) inventar.leere();   // Startgeschenke weg – aber einen gespeicherten Rucksack behalten
if (ersteStunde && stand?.stunde) {
  ersteStunde.lade(stand.stunde);
  if (stand.stunde.fluss) flussBesucht = new THREE.Vector3().fromArray(stand.stunde.fluss);
  if (stand.stunde.nass) flussNass = new THREE.Vector3().fromArray(stand.stunde.nass);
}
speicherBereit = true;

// ---------- Aktionen zu Fuß: Blickstrahl findet Natur-Stück oder Boden ----------
let invText = '';
function inventarText() {
  const z = new Map();
  for (const p of inventar.plaetze) if (p && !WERKZEUGE.has(p.id)) z.set(p.id, (z.get(p.id) || 0) + p.anzahl);
  return z.size ? [...z].map(([id, n]) => `${gegenstandName(id)} ${n}`).join(' · ') : 'leer (graben, fällen, pflücken …)';
}
const zielP = new THREE.Vector3();
/** Was liegt im Blick (bis 7 m)? → { art: 'natur', o } | { art: 'boden', p } | null */
function zielSuchen() {
  const treffer = loch.strahl(cam, blick, 7);   // Stollenwände/Voxel an Grabstellen, sonst Höhenfeld
  const bis = treffer ? treffer.p.distanceTo(cam) : 7;
  for (let t = 0.4; t <= bis; t += 0.15) {
    zielP.copy(cam).addScaledVector(blick, t);
    if (t <= 4.5 && clutterTasche?.finde(zielP)) return { art: 'fundtasche' };
    const o = natur.finde(zielP, 0.05);
    if (o) return { art: 'natur', o, p: zielP.clone() };
  }
  return treffer ? { art: 'boden', p: treffer.p, richtung: blick.clone() } : null;
}
const meldungEl = document.getElementById('meldung'), zielEl = document.getElementById('ziel');
let meldungT = null;
function melde(text, gut = true) {
  meldungEl.textContent = text; meldungEl.style.opacity = 1; meldungEl.classList.toggle('schlecht', !gut);
  clearTimeout(meldungT); meldungT = setTimeout(() => { meldungEl.style.opacity = 0; }, 2200);
}
function handle(was) {
  if (!gehen) { melde('Erst „Gehen“ – dann graben, fällen, bauen', false); return; }
  const z = zielSuchen();
  if (z?.art === 'fundtasche') {
    if (was !== 'nehmen') { melde('Fundtasche: mit „Nehmen“ aufnehmen.',false); return; }
    const ok=clutterTasche.nehmen();
    melde(ok ? clutterTasche.info.meldung : 'Kein Platz in der Tasche.',ok);
    invText=inventarText();
    return;
  }
  const re = erw.aktion(was, z);
  if (re) { melde(re.text, re.ok); invText = inventarText(); speichern(); return; }
  if (!z) { melde('Nichts in Reichweite', false); return; }
  let r;
  if (was === 'nehmen') r = z.art === 'natur' ? aktionen.nehmen(z.o) : { ok: false, text: 'Hier ist nichts zum Nehmen – graben?' };
  else if (was === 'graben') r = z.art === 'natur' ? aktionen.nehmen(z.o) : aktionen.graben(z.p, z.richtung);
  else r = aktionen.bauen(z.p, z.richtung ?? blick.clone());
  melde(r.text, r.ok);
  invText = inventarText();
}
const nehmenEl = document.getElementById('aNehmen');
const werkzeuge = document.getElementById('werkzeuge');
const werkzeugTaste = document.getElementById('bWerkzeuge');
function werkzeugeZeigen(auf) {
  werkzeuge.classList.toggle('auf', auf);
  werkzeugTaste.setAttribute('aria-expanded', String(auf));
}
werkzeugTaste.onclick = () => werkzeugeZeigen(!werkzeuge.classList.contains('auf'));
werkzeuge.addEventListener('click', () => werkzeugeZeigen(false));
let zielT = 0;
function zielAnzeigen() {
  zielEl.style.display = gehen ? 'block' : 'none';
  if (!gehen || (zielT += 1) % 6) return; // nicht jedes Bild
  const z = zielSuchen();
  nehmenEl.classList.toggle('zielbar', z?.art === 'natur' || z?.art === 'fundtasche' || schwimmt);
  zielEl.classList.toggle('treffer', !!z);
  // Ziel-Text: zeigt vorab, ob ⛏ hier einen Stollen gräbt (waagerecht auf eine Wand mit Fels darüber) oder eine Grube
  let bodenText = 'Boden';
  if (z?.art === 'boden' && !VOXEL_MODUS) { const plan = stollen.plane(z.p, blick); if (plan) bodenText = plan.zuWeit ? 'Stollen – näher ran' : 'Stollen'; }
  zielEl.dataset.text = handfeuer?.zielt() ? 'Feuerstelle' : z ? (z.art === 'natur' ? z.o.art : z.art === 'fundtasche' ? 'Fundtasche' : bodenText) : '';
}
document.getElementById('aBenutzen').onclick = () => handle('nehmen');
document.getElementById('aNehmen').onclick = () => handle('nehmen');
document.getElementById('aGraben').onclick = () => handle('graben');
document.getElementById('aBauen').onclick = () => handle('bauen');
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyF') handle('nehmen');
  if (e.code === 'KeyG') handle('graben');
  if (e.code === 'KeyB') handle('bauen');
});
const ZEITRAFFER = [1, 20, 200];
document.getElementById('bZeit').onclick = (e) => {
  if (nachtProbe?.wartet) { nachtProbe.stop(); nachtAktualisieren(); }
  zw.tempo = ZEITRAFFER[(ZEITRAFFER.indexOf(zw.tempo) + 1) % ZEITRAFFER.length];
  e.currentTarget.textContent = `⏩ Zeit ${zw.tempo}×`;
};
document.getElementById('bReset').onclick = () => {
  if (TALDEMO || PILOT) { location.reload(); return; }
  if (!confirm('Gegrabenes, Gefälltes und Tasche zurücksetzen?')) return;
  spielstand.loesche();
  speicherBereit = false;   // beim Neuladen (pagehide) nicht wieder sichern
  location.reload();
};
setInterval(speichern, 15000); // Uhr/Wetter ab und zu sichern

// ---------- Menü: auf/zu, Größe, Info-Box (alles gespeichert) ----------
const { M: MENUE, zeigen: menueZeigen, sichern: menueSichern } = createPlanetMenue({ P, storage: GRIFFPROBE || WALDRAND.probe || PILOT ? null : undefined });
const bildzeiten = P.get('messung') === '1' ? createPlanetMessung() : null;
if (bildzeiten) document.addEventListener('visibilitychange', bildzeiten.pausieren);
if (P.get('debug') || bildzeiten) window.__erde = { natur, renderer, scene, grasTeppich, schatten, zw, camera, cam, nahwelt, get loseDinge() { return erw?.module.find((m) => m.name === 'loseDinge') ?? null; }, get kacheln() { return info; }, get dispatch() { return { ...dispatch.bericht(), aktiv: worker.reduce((n,w)=>n+w.offen.size,0), worker:worker.length }; }, get hofprobe() { return hofprobe; }, get daemmerwald() { return daemmerwald?.info ?? null; },
  hofBlick: wert => { if (Number.isFinite(wert)) { hoflauf = null; hofBlick(wert); } },
  get hangbild() { return wasserU.uHangBild?.value === 1; }, schalteHangbild(neu,bedeckt) {
    if (!HANGAUSSCHNITT) return;
    wasserU.uHangBild.value = neu ? 1 : 0;
    zw.wetter.setze(bedeckt ? 'bewoelkt' : 'klar',true);
  }, get handfeuer() { return handfeuer?.info; }, get clutter() { return wildgrundClutter && { ...wildgrundClutter.info, tasche: clutterTasche?.info }; }, get gebirgspilot() { return gebirgspilot; }, get berghoehle() { return berghoehle && { ...berghoehle, marke: hoehlenpfad.ziel, amEingang: hoehlenpfad.erreicht, aktiv: stollen.mundAktivBei(berghoehle.hoehle.eingang), betreten: hoehleBetreten }; }, get bergauf() { return bergauf && { ...bergauf, marken: bergpfad.ziel, erreicht: bergpfad.erreicht }; }, get flusskehre() { return flusskehre; }, get ersteNacht() { return nachtProbe ? { status: nachtProbe.status, wartet: nachtProbe.wartet, lage: nachtLage() } : null; }, get wildstart() { return WILDSTART ? { funde: wildstartFunde, inventar: inventar.zustand() } : null; },
  get messwerte() { return bildzeiten?.bericht(); }, schalteWalderde(an) { if (WALDERDE) wasserU.uWalderde.value = an ? 1 : 0; }, get waldrand() { return { meter: waldrandMeter, gefunden: !!waldrandRoute, aktiv: waldrandLaeuft, neu: WALDRAND.neu }; }, get lichtwerte() { return { neu: LICHTSTIL, sonne: sonne.intensity, himmel: himmelLicht.intensity, schatten: sonne.shadow.intensity }; },
  // Durchlauf-Test der ersten Stunde (tools/durchlauf-erste-stunde.mjs): Lage lesen und gezielt setzen
  inventar, orte, planet, get stunde() { return erwWelt.dienste.ersteStunde ?? null; }, get stundeZustand() { return ersteStunde?.zustand() ?? null; },
  get spieler() { return { gehen, amBoden, schwimmt, tot: !!erwWelt.dienste.ueberleben?.tot, oben: oben.toArray(), vorn: vorn.toArray(), heimat: heimat.toArray(), wasser: erwWelt.dienste.wasserAmSpieler ?? null, flussAnstieg: erwWelt.dienste.flussAnstieg ?? 0 }; },
  springe(richtung, blickRichtung) { return stelleGespeichertenOrt({ cam: richtung, vorn: blickRichtung }); },
  sichere: () => spielstand.jetzt() };
// Hilfe-Text nur am Anfang
setTimeout(() => { const h = document.getElementById('hilfe'); if (h) h.style.transition = 'opacity 1s', h.style.opacity = 0; }, 12000);

// ---------- Grafik: Stufen + einzelne Regler (Handy: Mittel) → planet-grafik.js ----------
// Bildrate-Ziel: Auflösung passt sich an (leistung.js); „Auflösung“ im Grafik-Fenster ist die schärfste erlaubte Stufe
if (MENUE.fps == null) MENUE.fps = true;
const aufl = createAutoAufloesung({ renderer, ziel: P.get('ziel') ? (isNaN(+P.get('ziel')) ? P.get('ziel') : +P.get('ziel')) : MENUE.ziel ?? 'max' });
const grafikWahl = createPlanetGrafik({ P, storage: GRIFFPROBE ? null : undefined, M: MENUE, menueSichern, aufl, ziele: ZIELE, messfahrt: () => mess.starte(), anwenden(g) {
  aufl.setzeMax(g.pixel);
  natur.setzeWeite(g.natur);
  grasTeppich.setzeStufe(P.get('gras') !== null ? +P.get('gras') : g.gras ?? 2);
  // Sonnenschatten nah: Kartengröße; 4096 = weich (PCFSoft, alle Materialien werden einmal neu übersetzt)
  if (g.schatten && sonne.shadow.mapSize.x !== g.schatten) {
    sonne.shadow.mapSize.set(g.schatten, g.schatten);
    if (sonne.shadow.map) { sonne.shadow.map.dispose(); sonne.shadow.map = null; }
    SCHATTEN_TEXEL = (2 * SCHATTEN) / g.schatten;
  }
  // PCFSoft interpoliert zwischen Schattentexeln. Das verhindert sichtbare Kästchen an nahen
  // Schattenkanten, ohne die Karte zu vergrößern oder einen Renderpass dazuzunehmen.
  const klassisch = P.get('schattenfilter') === 'alt' && g.schatten !== 4096;
  const typ = klassisch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  if (renderer.shadowMap.type !== typ) { renderer.shadowMap.type = typ; scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); }); bodenMat.needsUpdate = true; }
  fern.setzeGroesse(g.fern);
  wasserU.uHohl.value = g.hohl;
  wasserU.uWasserQ.value = g.wasser;
} });
const G_OPT = grafikWahl.opt;   // dasselbe Objekt für immer, Werte ändern sich
grafikWahl.anwenden(!P.get('grafik'));
if (UI_NEU) {
  try {
    const {richteWildgrundOptionenEin}=await import('./wildgrund-optionen.js?v=20261206-clutter');
    richteWildgrundOptionenEin();
  } catch (fehler) {
    console.warn('Wildgrund verwendet das bisherige Menü:',fehler);
  }
}

// ---------- Steuerung → planet-eingabe.js ----------
const eingabe = createPlanetEingabe({
  canvas: renderer.domElement, joyEl: document.getElementById('joy'), knopfEl: document.getElementById('knob'),
  hochEl: document.getElementById('hoch'), runterEl: document.getElementById('runter'),
  drehe: (gier, nick) => drehe(gier, nick), beiEingriff: () => { auto = null; },
});
const { tasten, stick } = eingabe;
function drehe(gier, nick) {
  if (gier || nick) { taldemo?.pause(); hoflauf = null; waldrandMeter = null; }
  oben.copy(cam).normalize();
  vorn.applyAxisAngle(oben, gier);
  neigung = THREE.MathUtils.clamp(neigung + nick, -1.55, 1.55);
}
const tempoEl = document.getElementById('tempo');

// ---------- Orbit-Test: automatisch vom All zum Boden und zurück ----------
let auto = null;
const AUTO_STUFEN = [1_500_000, 200_000, 20_000, 2_000, 200, 20, 2];
document.getElementById('bOrbit').onclick = () => {
  setzeOrt('kueste'); setzeGehen(false);
  const d = cam.clone().normalize();
  cam.copy(d).multiplyScalar(R + boden(d) + AUTO_STUFEN[0]);
  auto = { stufen: [...AUTO_STUFEN, ...AUTO_STUFEN.slice(0, -1).reverse()], pause: 0, punkt: d };
};
for (const [id, ort] of [['bAll', 'orbit'], ['bBerg', 'berg'], ['bKueste', 'kueste'], ['bFjord', 'fjord'], ['bBoden', 'boden'], ['bFluss', 'fluss'], ['bSee', 'see'], ['bVulkan', 'vulkan'], ['bWald', 'wald']])
  document.getElementById(id).onclick = () => setzeOrt(ort);
function ansichtFreigeben() {
  MENUE.auf = false;
  menueZeigen();
}
document.getElementById('bTurm').onclick = () => { sprungZumTurm(); ansichtFreigeben(); };
document.getElementById('bTurmFuss').onclick = () => { sprungZumTurmfuss(); ansichtFreigeben(); };
const sichtKnopf = document.getElementById('bSichttest');
const sichtPanel = document.getElementById('sichttest');
const sichtMessung = document.getElementById('sichtMessung');
document.getElementById('bFernwald').onclick = ({ currentTarget }) => {
  const aktiv = !fernMat.visible;
  fernMat.visible = markenMat.visible = aktiv;
  currentTarget.classList.toggle('on', aktiv);
  currentTarget.setAttribute('aria-pressed', String(aktiv));
  currentTarget.textContent = aktiv ? 'Fernwald an' : 'Fernwald aus';
};
const sichtOptionen = [...sichtPanel.querySelectorAll('[data-weite]')];
const sichtURL = +(P.get('sicht') || 0) * 1000;
let sichtweite = sichtOptionen.some(b => +b.dataset.weite === sichtURL) ? sichtURL : 0;
let sichtMesszeit = -Infinity;
function sichtPanelZeigen(auf) {
  sichtPanel.hidden = !auf;
  sichtKnopf.setAttribute('aria-expanded', String(auf));
  if (auf) ansichtFreigeben();
}
function markiereSichtweite() {
  for (const knopf of sichtOptionen) {
    const aktiv = +knopf.dataset.weite === sichtweite;
    knopf.classList.toggle('on', aktiv);
    knopf.setAttribute('aria-pressed', String(aktiv));
  }
}
markiereSichtweite();
sichtKnopf.onclick = () => sichtPanelZeigen(true);
document.getElementById('sichtZu').onclick = () => sichtPanelZeigen(false);
for (const knopf of sichtOptionen) knopf.onclick = () => {
  const weite = +knopf.dataset.weite;
  if (sichtweite === weite) return;
  sichtweite = weite;
  sichtMessung.textContent = 'Sichtweite wird geändert …';
  markiereSichtweite();
};
document.getElementById('bLod').onclick = (e) => {
  stufenFarben = !stufenFarben;
  e.currentTarget.classList.toggle('on', stufenFarben);
  welt.children.forEach((m) => { m.material = stufenFarben ? stufenMat[m.userData.L] : bodenMat; });
};
document.getElementById('bSeed').onclick = () => {
  const p = new URLSearchParams(location.search);
  p.set('seed', String(1 + Math.floor(Math.random() * 99999)));
  p.delete('landung');
  location.search = p.toString();
};

// ---------- Start auf dem prozeduralen Planeten und Orientierung beim Gehen ----------
function landeAufPlanet({ richtung, hoehe }) {
  oben.fromArray(richtung);
  heimat.copy(oben);
  cam.copy(oben).multiplyScalar(R + hoehe + AUGE);
  const lon = Math.atan2(oben.z, oben.x);
  vorn.set(-Math.sin(lon), 0, Math.cos(lon));
  neigung = -0.08;
  sonneZu(oben);
  setzeGehen(true);
}

function findeStartplatz() {
  const startAnker = [orte.wald, orte.kueste, ...BIOM_ORTE.map(id => orte[id])].map(landepunktVon);
  return findePlanetSpawn(planet, startAnker);
}
function turmPanorama(mitte, grund) {
  const d = new THREE.Vector3(), richtung = new THREE.Vector3();
  const vor = orte.berg.clone().projectOnPlane(mitte);
  if (vor.lengthSq() < 1e-8) vor.set(-mitte.z, 0, mitte.x);
  vor.normalize();
  const beste = vor.clone();
  let bestwert = -Infinity;
  // Richtungen mit freiem Blick ins Tal bevorzugen, mit Bergsilhouette in der Ferne.
  for (let i = 0; i < 16; i++) {
    richtung.copy(vor).applyAxisAngle(mitte, i * Math.PI / 8);
    let nah = -Infinity, fern = -Infinity;
    for (const distanz of [500, 1400, 3000, 6500]) {
      d.copy(mitte).addScaledVector(richtung, distanz / R).normalize();
      const horizont = (d.dot(mitte) * (R + boden(d)) - R - grund - TURM_HOEHE) / distanz;
      if (distanz <= 1400) nah = Math.max(nah, horizont);
      else fern = Math.max(fern, horizont);
    }
    const wert = -nah + 0.3 * Math.min(0.2, fern);
    if (wert > bestwert) { beste.copy(richtung); bestwert = wert; }
  }
  return beste;
}
function bereitTurm() {
  if (turm) return turm;
  turmBasis = findeStartplatz();
  if (!turmBasis) return null;
  const d = new THREE.Vector3().fromArray(turmBasis.richtung);
  const vor = turmPanorama(d, turmBasis.hoehe);
  turm = createAussichtsturm({ radius: R, richtung: turmBasis.richtung, grund: turmBasis.hoehe, blick: vor, seed: SEED });
  anker.add(turm.objekt);
  return turm;
}
function sprungZumTurm() {
  if (!bereitTurm()) return false;
  landeAufPlanet(turmBasis);
  turm.spawn(AUGE, cam);
  vorn.copy(turm.blick);
  neigung = -0.12;
  turmHeimat = true;
  amBoden = true;
  schwimmt = false;
  return true;
}
function sprungZumTurmfuss() {
  if (!bereitTurm()) return;
  const quer = new THREE.Vector3().crossVectors(turm.oben, turm.blick).normalize();
  const ankunft = [turm.blick, quer, turm.blick.clone().negate(), quer.clone().negate()].map(d =>
    landepunktVon(turm.oben.clone().addScaledVector(d, 56 / R)));
  const platz = findePlanetSpawn(planet, ankunft);
  if (!platz || turm.oben.distanceTo(new THREE.Vector3().fromArray(platz.richtung)) * R < 22) {
    melde('Kein ebener Platz am Turmfuß', false);
    return;
  }
  landeAufPlanet(platz);
  amBoden = true;
  schwimmt = false;
}

const minikarte = createPlanetMinikarte({ container: document.getElementById('minikarte'), planet });
if (!TALDEMO && document.documentElement.classList.contains('wildgrund-hud-kompakt') && matchMedia('(max-width:640px) and (any-pointer:coarse)').matches) {
  document.querySelector('#minikarte button[aria-expanded="true"]')?.click();
}
function aktualisiereMinikarte(jetzt) {
  minikarte.update({ sichtbar: gehen, oben, vorn, jetzt, version: feld.version + eingriffe.version });
}

// ---------- Messfahrt (Benchmark): feste Strecke ab dem Startplatz, danach zurück wie vorher ----------
let messVorher = null, messAuto = P.get('mess') === '1' ? 1 : 0;
const mess = createMessfahrt({
  renderer,
  start() {
    messVorher = { cam: cam.clone(), vorn: vorn.clone(), neigung, gehen, uhr: zw.uhr.zustand(), tempo: tempoEl.value, heimat: heimat.clone() };
    tempoEl.value = 0;
    aufl.pausiere(true);   // feste, schärfste Auflösung: Ergebnisse bleiben vergleichbar
    landeAufPlanet({ richtung: heimat.toArray(), hoehe: boden(heimat) });   // Startplatz, Blick wie beim Spielstart
    zw.stelleOrtszeit(heimat.toArray(), 10);
  },
  ende() {
    const v = messVorher; messVorher = null; auto = null;
    cam.copy(v.cam); vorn.copy(v.vorn); neigung = v.neigung; heimat.copy(v.heimat);
    setzeGehen(v.gehen); zw.uhr.lade(v.uhr); tempoEl.value = v.tempo;
    aufl.pausiere(false);
  },
  hoch(m) { setzeGehen(false); auto = null; const d = cam.clone().normalize(); cam.copy(d).multiplyScalar(R + boden(d) + m); },
  abstieg(m) { setzeGehen(false); const d = cam.clone().normalize(); cam.copy(d).multiplyScalar(R + boden(d) + m); auto = { stufen: [2], pause: 0, punkt: d }; },
  info() {
    const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return { grafik: grafikWahl.stufe, pixel: +aufl.pixel.toFixed(2), takt: aufl.takt, breite: renderer.domElement.width, hoehe: renderer.domElement.height,
      gpuName: String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 60) };
  },
});

// ---------- Schleife ----------
const hudTakt = createHudTakt({ el: document.getElementById('ortInfo'), hz: 4 });
const vital = document.getElementById('vital');
const vitalMeter = ['vLeben', 'vSatt', 'vWasser'].map(id => document.getElementById(id));
const nullPunkt = new THREE.Vector3();
const kamOff = new THREE.Vector3(), kamAbs = new THREE.Vector3(), kamZiel = new THREE.Vector3();
// Kamera-Lebendigkeit (nur Darstellung, die Physik-Position `cam` bleibt unberührt)
const WACKELN = P.get('wackeln') !== 'aus';
const FOV_BASIS = 65;
let wackelPhase = 0, wackelAmp = 0, landeAmp = 0, landeT = 1, fovExtra = 0, kamGlatt = null;
const daempf = (rate, dt) => 1 - Math.exp(-rate * dt);   // bildratenunabhängige Glättung
const grau = new THREE.Color(), abend = new THREE.Color(1, 0.55, 0.3);
const blau = new THREE.Color(0x8fbfea), nacht = new THREE.Color(0x0a1020), schwarz = new THREE.Color(0x01030a), himmel = new THREE.Color();
let alt = performance.now(), fpsT = 0, fpsN = 0, fps = 0, wahlT = 1, info = { angezeigt: 0, gebaut: 0, laufend: 0, offen: 0 };
// Die Kachelwahl hängt nur von Position, Geländehöhe und Einstellungen ab, auch beim Drehen im Stand.
const kachelFokus = new THREE.Vector3(Infinity, 0, 0);
const suchOptionen = { R, maxStufe: MAX_STUFE, hBoden: 0, teilung: 0, fein: (k) => feld.inFleck(k.f, k.L, k.ix, k.iy) };
let kachelWunsch = [], kachelVersion = '', kachelSicht = '';
let geladen = false, tempoAnzeige = 0, ortT = 1, ortText = '', schattenQuote = '–';
/** Was ist hier? Gestein, Biom/Gewässer, Temperatur, Feuchte – direkt aus der Geologie. */
const klimaHier = { tMittel: 10, feuchte: 0.5 };
let bodenText = '', waechstText = '';
function ortsInfo(d) {
  const p = planet.probe(d.x, d.y, d.z, 2);
  klimaHier.tMittel = p.temp; klimaHier.feuchte = p.feuchte;
  if (gehen) {
    const u = aktionen.untergrund(d.clone().multiplyScalar(R + p.h));
    let t = 0;
    bodenText = u.schichten.map((x) => { const s = `${STOFFE[x.stoff].name}${x.dicke < 1e9 ? ' ' + x.dicke.toFixed(1) + ' m' : ''}`; t += x.dicke; return s; }).join(' · ') + (u.tiefe > 0.05 ? ` (gegraben ${u.tiefe.toFixed(1)} m)` : '');
    const w = waechstHier(p.temp, p.feuchte);
    waechstText = w.length ? w.slice(0, 6).join(', ') : 'kaum etwas';
  }
  let was;
  if (p.wasser > p.h + 0.05) was = p.meer ? 'Meer' : p.fluss ? 'Fluss' : 'See';
  else was = daemmerAnOrt(d, cam.length() - R - p.h) > 0.60 ? 'Dämmerwald' : BIOM_NAME[biom(p.temp, p.feuchte)];
  const tiefe = p.wasser > p.h ? ` · ${Math.round(p.wasser - p.h)} m tief` : '';
  return `${was} · ${GESTEIN_NAME[p.gestein]} · ${p.temp.toFixed(0)} °C · Feuchte ${Math.round(p.feuchte * 100)} %${tiefe}${gehen ? (schwimmt ? ' · schwimmt' : ' · zu Fuß') : ''}`;
}
const ladeEl = document.getElementById('load');
let messwertText = '', letzteMessanzeige = 0;

function flussWegweiser() {
  const weg = flusskehre?.weg;
  if (!weg?.length) return '';
  const abstand = i => {
    const [x,y,z] = weg[i].richtung;
    return R * Math.hypot(x-oben.x,y-oben.y,z-oben.z);
  };
  if (abstand(flussZiel) < 11) flussZiel = Math.min(weg.length-1,flussZiel + 3);
  const d = abstand(flussZiel);
  if (flussZiel === weg.length-1 && d < 11) return 'Flussufer erreicht';
  const [x,y,z] = weg[flussZiel].richtung;
  const richtung = Math.atan2(x*rechts.x+y*rechts.y+z*rechts.z,x*vorn.x+y*vorn.y+z*vorn.z);
  const symbol = ['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(richtung*4/Math.PI)+8)%8];
  return `${symbol} Flusskehre · ${laenge(d)} zum nächsten Wegpunkt`;
}
function bild() {
  const jetzt = performance.now(), dtMs = jetzt - alt, dt = Math.min(0.1, dtMs / 1000);
  alt = jetzt;
  if (geladen && bildzeiten && !document.hidden && (!HOFFLUG || (hofFliegt && hoflauf !== null)) && (!WALDRAND.gang || (waldrandLaeuft && waldrandMeter !== null))) bildzeiten.bild(jetzt);
  aufl.bild(geladen ? dtMs : 0);   // Bildrate-Ziel: Auflösung anpassen (erst, wenn die Welt steht)
  fpsT += dtMs / 1000; fpsN++; if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }

  oben.copy(cam).normalize();
  const grund = boden(cam);
  let hoeheBoden = cam.length() - R - grund;

  // Bewegung
  vorn.projectOnPlane(oben).normalize();
  blick.copy(vorn).multiplyScalar(Math.cos(neigung)).addScaledVector(oben, Math.sin(neigung));
  rechts.crossVectors(vorn, oben).normalize();
  const imWasser = gehen && !schwimmt ? erwWelt.dienste.wasserAmSpieler : null;   // Furt: langsamer + Abdrift (fluss-furt.js)
  const tempo = gehen ? GEH_TEMPO * (schwimmt ? 0.45 : imWasser?.furt.tempo ?? 1) * 2 ** (+tempoEl.value) : Math.max(3, hoeheBoden * 1.2) * 2 ** (+tempoEl.value);
  let vor = -stick.y, seit = stick.x, hoch = eingabe.hochRunter;
  if (tasten.has('KeyW') || tasten.has('ArrowUp')) vor += 1;
  if (tasten.has('KeyS') || tasten.has('ArrowDown')) vor -= 1;
  if (tasten.has('KeyD')) seit += 1;
  if (tasten.has('KeyA')) seit -= 1;
  if (tasten.has('ArrowLeft')) drehe(1.5 * dt, 0);
  if (tasten.has('ArrowRight')) drehe(-1.5 * dt, 0);
  if (tasten.has('Space') || tasten.has('KeyE')) hoch += 1;
  if (tasten.has('ShiftLeft') || tasten.has('KeyQ')) hoch -= 1;
  const me = mess.eingabe(dt);   // Messfahrt fährt eine feste Strecke (Eingaben vom Spieler zählen dann nicht)
  if (me) { vor = me.vor; seit = me.seit; hoch = me.hoch; if (me.dreh) drehe(me.dreh * dt, 0); }
  if (vor || seit || hoch) { auto = null; taldemo?.pause(); hoflauf = null; waldrandMeter = null; }
  const altPos = cam.clone();
  const fallVAnfang = fallV, warAmBoden = amBoden;
  let kleben = 0;   // Bergab-Klebedistanz (m): >0 nur, wenn man zu Fuß am Boden lief und nicht springt
  if (gehen && erw.bewegung(dt, { vor, seit, hoch, tempo: 2 ** (+tempoEl.value) })) {
    // ein Modul (z. B. Gleiter) bewegt den Spieler selbst; Boden-Grenze unten gilt weiter
  } else if (gehen) {
    // waagerecht laufen (Blick hoch/runter ändert die Richtung nicht), Sprung mit ▲/Leertaste
    const l = Math.hypot(vor, seit);
    const schritt = schrittV.set(0, 0, 0).addScaledVector(vorn, vor).addScaledVector(rechts, seit);   // eigener Vektor: boden() benutzt tmp
    if (l > 1) schritt.multiplyScalar(1 / l);
    // Steile Wände (Grubenrand, Klippe) kann man nicht hinauflaufen: Schritt verwerfen, wenn der Boden vorn zu steil steigt
    if (amBoden && !schwimmt && l > 0) {
      wandAlt.copy(cam);
      const hAlt = gehOberflaeche(cam), weit = tempo * dt;
      cam.addScaledVector(schritt, weit);
      if ((gehOberflaeche(cam) - hAlt) / Math.max(weit, 0.02) > 2.4) cam.copy(wandAlt);   // steiler als ~67°: Wand (springen geht, Rampe graben auch)
    } else cam.addScaledVector(schritt, tempo * dt);
    if (amBoden && !schwimmt && hoch <= 0) kleben = 0.6 + tempo * dt * Math.min(l, 1) * 1.5;
    if (imWasser?.drift) cam.addScaledVector(imWasser.drift, imWasser.furt.abdrift * dt);   // vor der Kollision: Stämme/Ufer schieben zurück
    if (hoch > 0 && (amBoden || schwimmt)) { fallV = schwimmt ? 2.5 : SPRUNG; amBoden = false; }
    fallV -= G_ERDE * dt;
    cam.addScaledVector(oben, fallV * dt);
    // Kollision mit Stämmen und Felsen (waagerecht hinausschieben)
    for (const h of [...natur.naheHindernisse(), ...(erwWelt.dienste.bau?.hindernisse?.(cam, 12) ?? []), ...(daemmerwald?.hindernisse ?? [])]) {
      tmp.set(cam.x - h.x, cam.y - h.y, cam.z - h.z);
      const hoehe = tmp.dot(oben);
      if (hoehe > 12 || hoehe < -2) continue;
      tmp.addScaledVector(oben, -hoehe);
      const d = tmp.length(), r = h.r + 0.3;
      if (d < r && d > 1e-4) cam.addScaledVector(tmp, (r - d) / d);
    }
    hofprobe?.schiebe(cam, AUGE);
    // Grabstellen: Tunnelwände schieben, Decke stoppt den Sprung
    if (loch.schiebe(cam, oben, AUGE).decke && fallV > 0) fallV = 0;
  } else {
    const schritt = tmp.set(0, 0, 0).addScaledVector(blick, vor).addScaledVector(rechts, seit).addScaledVector(oben, hoch);
    cam.addScaledVector(schritt, tempo * dt);
  }

  if (auto) { // Orbit-Test
    const ziel = auto.stufen[0];
    const neu = Math.exp(THREE.MathUtils.lerp(Math.log(Math.max(hoeheBoden, 0.5)), Math.log(ziel), 1 - Math.exp(-dt * 0.9)));
    cam.copy(auto.punkt).multiplyScalar(R + grund + neu);
    neigung = -THREE.MathUtils.degToRad(THREE.MathUtils.lerp(6, 89, THREE.MathUtils.smoothstep(Math.log10(neu), 0.5, 4.8)));
    if (Math.abs(Math.log(neu / ziel)) < 0.04) { auto.pause += dt; if (auto.pause > 0.6) { auto.stufen.shift(); auto.pause = 0; if (!auto.stufen.length) auto = null; } }
  }
  // Nie unter den Boden (Augenhöhe 1,7 m), nie zu weit weg. Zu Fuß: im tiefen Wasser schwimmen (Kopf über Wasser).
  if (geladen) taldemo?.flug(dt);
  if (hoflauf !== null && (hofFliegt || (info.angezeigt > 0 && !info.offen && !info.laufend))) {
    if (!hofFliegt) { hofFliegt = true; bildzeiten?.bereit(jetzt); }
    hoflauf = Math.min(1, hoflauf + dt / 27);
    hofBlick(hoflauf);
    if (hoflauf === 1) hoflauf = null;
  }
  if (waldrandMeter !== null && (waldrandLaeuft || (geladen && info.angezeigt > 50 && info.offen < 8 && streuDa.size >= 8))) {
    if (!waldrandLaeuft) { waldrandLaeuft = true; bildzeiten?.bereit(jetzt); }
    waldrandMeter = Math.min(WALDRAND_METER, waldrandMeter + dt * 3);
    waldrandBlick(waldrandMeter);
    if (waldrandMeter >= WALDRAND_METER) waldrandMeter = null;
  }
  oben.copy(cam).normalize();
  const turmDeck = gehen ? turm?.aufDeck(cam, AUGE, altPos) ?? null : null;
  if (turmDeck !== null) oben.copy(cam).normalize();
  const pr = planet.probe(oben.x, oben.y, oben.z, 0.5);
  const gebauteHoehe = gehen ? erwWelt.dienste.bau?.bodenUnter?.(cam) ?? null : null;
  const hofHoehe = gehen ? hofprobe?.bodenUnter(cam, AUGE) ?? null : null;
  const fertigBau = hofHoehe === null ? gebauteHoehe : Math.max(hofHoehe, gebauteHoehe ?? -Infinity);
  const bau = turmDeck ?? fertigBau;   // Fundament, Boden, Treppe
  const vb = loch.boden(cam, AUGE);   // im Stollen (bzw. ?voxel=1 in einer Grabstelle): dessen Boden, sonst null
  const hG = vb ?? (gehen && !VOXEL_MODUS ? fussHoehe(oben.x, oben.y, oben.z, pr) : pr.h);
  const wasserH = !VOXEL_MODUS && vb !== null && cam.length() - R < pr.h ? -Infinity : pr.wasser;   // im Stollen unter dem Meeresspiegel: trocken
  const g2 = Math.max(vb === null ? 0 : -Infinity, hG, wasserH, fertigBau ?? -Infinity);
  schwimmt = gehen && bau === null && wasserH > hG + AUGE - 0.3 && cam.length() < R + wasserH + AUGE + 0.5;   // nicht hoch in der Luft über dem Meer
  const minR = R + (schwimmt ? wasserH + 0.3 : Math.max(hG, wasserH, bau ?? -Infinity) + AUGE), maxR = R + 3e7;
  const lc = cam.length();
  if (lc < minR) { cam.setLength(minR); if (fallV < 0) fallV = 0; amBoden = true; }
  else if (lc > maxR) cam.setLength(maxR);
  else if (gehen && kleben > 0 && !schwimmt && lc > minR + 0.05 && lc <= minR + kleben) { cam.setLength(minR); fallV = 0; amBoden = true; }   // bergab am Boden bleiben statt hüpfen
  else if (gehen && lc > minR + 0.05) amBoden = false;
  if (gehen && schwimmt && fallV < 0) fallV = Math.max(fallV, -1);
  hoeheBoden = cam.length() - R - g2;
  // Landestoß: Aufprallgeschwindigkeit merken (nur wenn man vorher in der Luft war)
  if (gehen && amBoden && !warAmBoden && !schwimmt && fallVAnfang < -3.5) { landeAmp = Math.min(0.28, -fallVAnfang * 0.014); landeT = 0; }
  tempoAnzeige = THREE.MathUtils.lerp(tempoAnzeige, cam.distanceTo(altPos) / Math.max(dt, 1e-3), 0.1);

  // Die manuelle Grenze gilt beim Erkunden, der Orbit nutzt immer den natürlichen Horizont.
  const effektiveWeite = hoeheBoden < 4000 ? sichtweite : 0;
  const fernEbene = effektiveWeite || STANDARD_FERNE;
  const sichtSignatur = `${effektiveWeite}/${effektiveWeite ? camera.aspect : 0}`;
  if (camera.far !== fernEbene) {
    camera.far = fernEbene;
    camera.updateProjectionMatrix();
    sterne.scale.setScalar(effektiveWeite ? fernEbene / 6e8 : 1);
  }

  // Kacheln wählen (10× pro Sekunde reicht)
  wahlT += dt;
  if (wahlT > 0.1) {
    wahlT = 0;
    const schritt = THREE.MathUtils.clamp(hoeheBoden * 0.03, 0.8, 20);
    const bodenHoehe = Math.max(0, g2);
    const version = `${feld.version}/${eingriffe.version}`;
    // Blickrichtung → Priorität je Kachel (was man sieht, kommt zuerst). Nur beim Neuwählen übernommen – nur fürs Umsehen neu
    // wählen kostete bei jedem 20°-Schwenk 1–3 ms (Handy), das bringt die Reihenfolge nicht wieder rein.
    const neuWaehlen = cam.distanceToSquared(kachelFokus) > schritt * schritt
      || Math.abs(bodenHoehe - suchOptionen.hBoden) > schritt || suchOptionen.teilung !== G_OPT.teilung || kachelSicht !== sichtSignatur || kachelVersion !== version;
    if (neuWaehlen) {
      kachelFokus.copy(cam);
      camera.getWorldDirection(tmp);
      suchOptionen.blick = [tmp.x, tmp.y, tmp.z];
      kachelVersion = version;
      kachelSicht = sichtSignatur;
      suchOptionen.hBoden = bodenHoehe;
      suchOptionen.teilung = G_OPT.teilung;
      suchOptionen.sichtweite = effektiveWeite ? fernEbene * Math.hypot(1, Math.tan(THREE.MathUtils.degToRad(75 / 2)) * Math.hypot(1, camera.aspect)) : Infinity;
      kachelWunsch = waehleKacheln([cam.x, cam.y, cam.z], suchOptionen).filter(k => !k.verdeckt);
    }
    if (neuWaehlen || info.laufend || info.offen) info = strom.update(kachelWunsch);
  }
  // Natur nur nah am Boden
  const naturAn = hoeheBoden < 1200 && !stufenFarben;
  if (wahlT === 0 && naturAn) {
    const streuRadius = Math.max(330, STREU_FERN * G_OPT.natur + 10);
    streuen(streuKacheln([cam.x, cam.y, cam.z], R, STREU_L, streuRadius));
  }
  if (!naturAn && streuWunsch.size) streuen([]);
  dispatchBau(geladen ? 8 : 30);
  const neuMeshes = strom.verarbeite(geladen ? 2.5 : 30, geladen ? 3 : 200);   // Kachel-Meshes: Bild-Budget, wichtigste zuerst
  bodenNetz.fokus(oben.x, oben.y, oben.z, 1500 / R);   // nur Netz-Änderungen nahe der Kamera betreffen die Natur
  netzT += dtMs / 1000;
  // Natur bevorzugt in freien Bildern aufbauen. Beim dauernden Nachladen das Warten begrenzen.
  if (naturNeuSeit !== null && (!neuMeshes || jetzt - naturNeuSeit > 500)) { naturNeuSeit = null; natur.neu(); }
  if (netzNeu && netzT > 0.6 && (!neuMeshes || netzT > 1.3)) { netzNeu = false; netzT = 0; natur.neu(); }
  { // Blickkegel für die Natur: halbe Bild-Diagonale + 30° Rand
  const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), diag = Math.atan(Math.hypot(tv, tv * camera.aspect));
  camera.getWorldDirection(naturBlick.dir);
  naturBlick.cos = Math.cos(Math.min(Math.PI * 0.95, diag + 0.52));
  if (P.get('waldpixel') !== '0') {
    naturBlick.projektion = bildPxProMeter(innerHeight, camera.fov);
    naturBlick.waldBudget = Math.round(300_000 * G_OPT.natur ** 2);
  }
}
// Bei gemischtem Browser-Cache darf ein fehlender Atlas-Schritt die Bewegungsschleife nicht beenden.
if (geladen && info.angezeigt > 0 && naturAn) natur.fernAtlasSchritt?.();
natur.update(cam, naturAn ? streuDa : [], jetzt / 1000, naturAn, hoeheBoden, naturBlick);
wildgrundClutter?.update(cam,naturAn);
clutterTasche?.update(cam,naturAn,jetzt / 1000);
  voxel.update(cam);
  stollen.update(cam, !info.offen && !info.laufend);   // Höhlen erst suchen, wenn die Kacheln fertig sind (gleiche Worker)
  if (!VOXEL_MODUS && (naturRaeumT += dt) > 1.5 && hoeheBoden < 400) { naturRaeumT = 0; hoehleNaturRaeumen(); }
  if (fleckWarte.length && ++fleckT % 15 === 0) hoehleFleckenNah();

  // Floating Origin: Kamera im Ursprung, Welt verschoben. Nebenbei: Zeichen der nahen Kacheln (ändert sich nur, wenn dort
  // neue/feinere Kacheln kommen → Schatten-Cache zeichnet neu; ferne Kacheln werfen nicht in den ±40-m-Kasten)
  let nahZeichen = 0, nahN = 0;
  for (const m of strom.sichtbar()) {
    const c = m.userData.mitte;
    m.position.set(c[0] - cam.x, c[1] - cam.y, c[2] - cam.z);
    const r = 120 + (m.geometry.boundingSphere?.radius ?? 0);
    if (m.position.lengthSq() < r * r) { nahZeichen = (nahZeichen + Math.imul(m.id, 2654435761)) >>> 0; nahN++; }
  }
  atmo.position.set(-cam.x, -cam.y, -cam.z);
  anker.position.set(-cam.x, -cam.y, -cam.z);
  hofprobe?.aktualisieren(cam);
  if (!daemmerLaden && daemmerZentrum && cam.distanceToSquared(daemmerZentrum) < (DAEMMER_FERN+235)**2) ladeDaemmerwald();
  daemmerwald?.update(cam);
  if (bergpfad) {
    const zuFuss = geladen && gehen && amBoden && !schwimmt;
    bergpfad.update(cam, dt, zuFuss);
    if (hoehlenpfad) {
      hoehlenpfad.update(cam, dt, zuFuss, bergpfad.erreicht);
      if (zuFuss && hoehlenpfad.erreicht && !hoehleBetreten && stollen.mundAktivBei(berghoehle.hoehle.eingang)) {
        const d=oben;
        if (cam.length()-R < planet.probe(d.x,d.y,d.z,0.5).h-0.35 && stollen.abstand(cam.x,cam.y,cam.z)<0) {
          hoehleBetreten=true;
          melde('Gebirgshöhle betreten. Der Rückweg führt durch denselben Eingang.');
        }
      }
    }
  }
  const lochZahl = VOXEL_MODUS ? voxel.uniforms.uLochN.value : stollen.mundVersion;
  if (lochZahl !== lochAlt) { lochAlt = lochZahl; grasTeppich.neu(); }   // neue Grabstelle → Gras dort weg
  grasTeppich.update(dt, cam, { an: naturAn, aus: THREE.MathUtils.smoothstep(hoeheBoden, 45, 90), zeit: jetzt / 1000, wind: 0.25 + 1.1 * zw.wetter.wind, windRicht: zw.windWelt });
  griffprobe?.update(dt);
  handfeuer?.update(dt);
  const nahJetzt = `${bodenNetz.stand}/${feld.version}/${eingriffe.version}`;   // Gelände anders → Höhen-Zwischenspeicher der Nahwelt leeren
  if (nahJetzt !== nahStand) { nahStand = nahJetzt; nahwelt.invalidiere(); }
  erw.update(dt);
  taldemo?.update(dt, renderer.domElement.height);
  camera.position.set(0, 0, 0);
  camera.up.copy(oben);
  if (gehen && MENUE.person !== 1) {
    // 3. Person: Kamera hinter und etwas über der Figur (über die rechte Schulter), nie im Boden
    const fliegt = !!erwWelt.dienste.gleiter?.fliegt?.();   // im Gleiter weiter weg, damit Schirm + Figur ins Bild passen
    kamOff.copy(blick).multiplyScalar(fliegt ? -9 : -4.6).addScaledVector(oben, fliegt ? 2.2 : 1.0).addScaledVector(rechts, fliegt ? 0 : 0.6);
    // weich nachziehen (Wunschversatz → geglätteter Versatz); bei Sprüngen (Ortswechsel, Modus) sofort
    if (!kamGlatt || kamGlatt.distanceTo(kamOff) > 6) kamGlatt = (kamGlatt ?? new THREE.Vector3()).copy(kamOff);
    else kamGlatt.lerp(kamOff, daempf(9, dt));
    kamOff.copy(kamGlatt);
    // Boden-Abstand an Kamera und Mitte zwischen Kamera und Figur prüfen (Hang: Kamera nicht in den Berg)
    let unter = 0;
    for (const f of [1, 0.5]) {
      kamAbs.copy(cam).addScaledVector(kamOff, f);
      const kd = tmp.copy(kamAbs).normalize(), kp = planet.probe(kd.x, kd.y, kd.z, 0.5);
      unter = Math.max(unter, R + Math.max(kp.h, kp.wasser) + 0.4 - kamAbs.length());
    }
    // In Grabstellen (Grube, Tunnel): Strahl vom Kopf zur Wunschkamera, bei Fels davor stehen bleiben – nicht hochheben
    if (loch.fest(cam.x, cam.y, cam.z) !== null) {
      // im Stollen: Kamera bleibt im Hohlraum (sonst schaut sie von draußen über den Rand des Mundlochs)
      const imHohl = !VOXEL_MODUS && stollen.abstand(cam.x, cam.y, cam.z) < 0;
      let frei = 1;
      for (let f = 0.05; f <= 1.001; f += 0.05) {
        kamAbs.copy(cam).addScaledVector(kamOff, f);
        let hart = imHohl ? stollen.abstand(kamAbs.x, kamAbs.y, kamAbs.z) > -0.25 : loch.fest(kamAbs.x, kamAbs.y, kamAbs.z);
        if (hart === null) { const kd = tmp.copy(kamAbs).normalize(), kp = planet.probe(kd.x, kd.y, kd.z, 0.5); hart = kamAbs.length() < R + Math.max(kp.h, kp.wasser) + 0.2; }
        if (hart) { frei = f - 0.1; break; }
      }
      kamOff.multiplyScalar(Math.max(0.04, frei));
    } else if (unter > 0) kamOff.addScaledVector(oben, unter);
    camera.position.copy(kamOff);
    camera.lookAt(kamZiel.copy(blick).multiplyScalar(12).addScaledVector(oben, fliegt ? 1.2 : -0.6));
  } else {
    kamGlatt = null;
    // 1. Person: Kopfwippen beim Gehen am Boden + Landestoß, nur als Darstellungsversatz
    const gleitet = !!erwWelt.dienste.gleiter?.fliegt?.();
    const laeuft = WACKELN && gehen && amBoden && !schwimmt && !gleitet && !auto;
    const v = Math.min(tempoAnzeige, GEH_TEMPO * 2.5);
    wackelAmp += ((laeuft && v > 0.6 ? 1 : 0) - wackelAmp) * daempf(8, dt);
    wackelPhase += dt * v * 1.9;   // ≈ 2 Schritte/s bei Gehtempo
    landeT = Math.min(1, landeT + dt / 0.25);
    const dip = WACKELN ? -landeAmp * Math.sin(Math.PI * landeT) * (1 - landeT) * 1.6 : 0;
    const bobY = Math.sin(wackelPhase * 2) * 0.035 * wackelAmp, bobX = Math.sin(wackelPhase) * 0.02 * wackelAmp;
    camera.position.set(0, 0, 0).addScaledVector(oben, bobY + dip).addScaledVector(rechts, bobX);
    camera.lookAt(tmp.copy(blick).add(camera.position));
  }
  // Blickfeld: schneller Gleitflug / Sprint weitet leicht, sonst normal
  const gl = !!erwWelt.dienste.gleiter?.fliegt?.();
  const fovZiel = !gehen ? 0 : gl ? 9 * THREE.MathUtils.smoothstep(tempoAnzeige, 14, 40) : 7 * THREE.MathUtils.smoothstep(tempoAnzeige, GEH_TEMPO * 1.25, GEH_TEMPO * 2);
  fovExtra += (fovZiel - fovExtra) * daempf(3, dt);
  if (Math.abs(camera.fov - (FOV_BASIS + fovExtra)) > 0.01) { camera.fov = FOV_BASIS + fovExtra; camera.updateProjectionMatrix(); }

  // Zeit & Wetter (Klima vom Ort, alle 0,3 s erneuert)
  zw.update(dt, oben, klimaHier);
  nachtAktualisieren();
  SONNE.copy(kuestenSonne ?? zw.sonne);
  schattenZiel(SONNE);
  natur.setzeWind(0.25 + 1.6 * zw.wetter.wind, zw.windWelt);
  // Himmel, Nebel, Licht nach Höhe und Tageszeit
  const ueberMeer = cam.length() - R;
  const raum = THREE.MathUtils.smoothstep(ueberMeer, ATMO * 0.25, ATMO * 1.3);
  const W = zw.wetter, hs = oben.dot(SONNE);
  const tag = THREE.MathUtils.smoothstep(hs, -0.2, 0.25);
  const wolken = W.wolken * (1 - raum), blitz = W.blitz * (1 - raum);
  const licht = LICHTSTIL ? wildgrundLicht(hs, wolken, raum, lichtWerte) : null;
  himmel.copy(nacht).lerp(blau, tag).lerp(grau.setRGB(0.55, 0.6, 0.65).multiplyScalar(0.25 + 0.75 * tag), wolken * 0.85).lerp(schwarz, raum);
  himmel.r += blitz * 0.5; himmel.g += blitz * 0.5; himmel.b += blitz * 0.55;
  const daemmer = daemmerAnOrt(oben, hoeheBoden);
  if (daemmer > 0) himmel.lerp(daemmerHimmel, daemmer * tag * 0.64);
  scene.background = himmel;
  aktualisiereDunst({ fog: scene.fog, himmel, hs, tag, raum, hoehe: hoeheBoden, W, R });
  // Auch bei klarem Wetter trennen Aerosole die Bergketten. In der Höhe dünnt die Luft aus.
  const talDunst = 1 / (5300 + Math.max(0, ueberMeer) * 4.0);
  scene.fog.density = (scene.fog.density + (talDunst + (kuestenSonne ? kuestenDunst(ueberMeer) : 0)) * (1 - raum)) * G_OPT.dunst;
  if (daemmer > 0) {
    scene.fog.color.lerp(daemmerLuft, daemmer * (tag * 0.58));
    scene.fog.density += daemmer * 0.0025 * G_OPT.dunst;
  }
  // Sonne: im Spiel aus der Uhr, im Küstenvergleich aus derselben festen Kamerabasis.
  sonne.intensity = 2.4 * THREE.MathUtils.smoothstep(hs, -0.03, 0.12) * (1 - 0.7 * wolken) + blitz * 2;
  sonne.color.setRGB(1, 0.95, 0.86).lerp(abend, (1 - THREE.MathUtils.smoothstep(hs, 0.02, 0.3)) * 0.8);
  if (kuestenSonne) sonne.color.lerp(abend, 0.19);
  if (licht) {
    sonne.intensity = licht.sonne + blitz * 2;
    sonne.color.copy(sonnenWeiss).lerp(sonnenWarm, licht.warm);
  }
  if (daemmer > 0) {
    sonne.intensity *= 1 - 0.67 * daemmer;
    sonne.color.lerp(daemmerSonne, 0.50 * daemmer);
  }
  planetLicht.update({ oben, sonne: SONNE, sonnenFarbe: sonne.color, sonnenStaerke: sonne.intensity, himmel, tag, wolken, raum });
  atmo.visible = ueberMeer > ATMO * 0.6;
  himmelLicht.position.copy(oben);
  // Himmelslicht in der Farbe des Himmels (abends warm, mittags blau), Bodenlicht = warmes Erdbraun, im Gras grünlich
  himmelLicht.color.copy(himmel).lerp(hellBlau, 0.35 * tag);
  { const m = Math.max(himmelLicht.color.r, himmelLicht.color.g, himmelLicht.color.b, 1e-3); himmelLicht.color.multiplyScalar(1 / m); }
  himmelLicht.groundColor.setRGB(0.26, 0.24, 0.15);
  const fuellLicht = kuestenSonne ? 0.45 : 0.5;
  himmelLicht.intensity = 0.12 + (fuellLicht * tag * (1 - 0.3 * wolken) + blitz) * (1 - raum);
  if (licht) {
    // Kühle Himmelsseite neben warmer Sonne, unter dichter Wolkendecke neutrales Streulicht.
    himmelLicht.color.lerp(luftBlau, 0.42 * tag * (1 - licht.decke)).lerp(wolkenGrau, 0.63 * tag * licht.decke);
    himmelLicht.intensity = licht.himmel + blitz * (1 - raum);
  }
  himmelLicht.intensity *= 1 - 0.45 * daemmer;
  wasserU.uFuell.value = licht?.wasserFuell ?? (0.05 + 0.3 * tag * (1 - 0.3 * wolken));
  // Schatten nur nah am Boden und wenn die Sonne scheint; Wolken machen sie weich/blass
  const schattenStaerke = licht?.schatten ?? (0.85 * (1 - 0.75 * wolken));
  const schattenAn = G_OPT.schatten > 0 && hoeheBoden < 300 && hs > -0.03 && (!licht || schattenStaerke > 0.001) && !stufenFarben;
  schatten.update(cam, SONNE, schattenAn, `${feld.version}/${eingriffe.version}/${nahZeichen}:${nahN}/${natur.info.anzahl}/${natur.info.dreiecke}/${erwWelt.dienste.bau?.version ?? 0}/${hofprobe?.signatur ?? 0}/${daemmerwald?.signatur ?? 0}`,
    schattenStaerke);
  // Bergschatten (bis 1,6 km): solange die Sonne über dem Horizont steht und man nicht hoch im Himmel ist
  const fernSchatten = licht?.fernSchatten ?? (0.8 * (1 - 0.75 * wolken) * THREE.MathUtils.smoothstep(hs, 0, 0.06));
  fern.update(dt, cam, SONNE, G_OPT.fern > 0 && hs > 0 && hoeheBoden < 4000 && (!licht || fernSchatten > 0.001) && !stufenFarben,
    fernSchatten);
  mond.update({ kamera: nullPunkt, richtung: mondRichtung(SONNE, zw.uhr), sonne: SONNE, oben, nacht: (1 - tag) * (1 - 0.8 * wolken), anker: sZiel, sichtbar: raum < 0.2 });
  renderer.shadowMap.autoUpdate = schattenAn || (tag < 0.5 && G_OPT.schatten > 0);
  sterne.visible = raum > 0.5 || (tag < 0.3 && wolken < 0.6);

  // Fernwald: Pixelmaßstab, Licht wie die Natur (Sonne + Himmel), Nebel wie die Szene
  fernU.uPixel.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  fernU.uNah.value = WALD_UEBERGANG * G_OPT.natur;
  fernU.uMarkeNah.value = STREU_FERN * G_OPT.natur;
  fernU.uMarkeBlende.value = MARKEN_BLENDE * G_OPT.natur;
  const lichtStaerke = 0.3 + 0.85 * THREE.MathUtils.smoothstep(hs, -0.05, 0.25) * (1 - 0.5 * wolken) + 0.1 * (1 - tag);
  fernU.uLicht.value.copy(sonne.color);
  if (licht) fernU.uLicht.value.lerp(himmelLicht.color, 0.30 + 0.52 * licht.decke).multiplyScalar(licht.fernLicht);
  else fernU.uLicht.value.multiplyScalar(lichtStaerke);
  fernU.uNebelDichte.value = scene.fog.density;
  fernU.uNebelFarbe.value.copy(scene.fog.color).convertLinearToSRGB(); // Punkt-Shader gibt ohne Farbraum-Baustein aus
  camera.updateMatrixWorld();
  fernU.uSonneV.value.copy(SONNE).transformDirection(camera.matrixWorldInverse);
  fernU.uSonneFarbe.value.copy(sonne.color).multiplyScalar(sonne.intensity);
  wasserU.wZeit.value = jetzt / 1000;
  if (wasserU.uFlussAnstieg) wasserU.uFlussAnstieg.value = erwWelt.dienste.flussAnstieg ?? 0;   // sichtbarer Flusspegel (fluss-furt.js)
  wasserU.wasserCam.value.copy(cam);
  { const md = (a, p) => ((a % p) + p) % p;
    wasserU.bodenVers.value.set(md(cam.x, BODEN_PER), md(cam.y, BODEN_PER), md(cam.z, BODEN_PER), md(cam.length(), SCHICHT_PER)); }
  wasserU.wWind.value = W.wind;
  rauch.update(dt, zw.windWelt, fernU.uPixel.value, fernU.uLicht.value);
  wolkenDecke?.update(dt, { cam, wetter: W, windWelt: zw.windWelt, sonne: SONNE, tag, licht: fernU.uLicht.value, himmel, raum });
  renderer.info.reset();
  mess.vorRender();
  renderer.render(scene, camera);
  const rendert = renderer.info.render;
  mess.nachRender(dtMs, rendert);
  if (!sichtPanel.hidden && MENUE.auf === false && jetzt - sichtMesszeit >= 300) {
    sichtMesszeit = jetzt;
    const bereit = kachelSicht === sichtSignatur && info.laufend + info.offen === 0;
    sichtMessung.textContent = [
      `${fps.toFixed(0)} FPS · ${rendert.calls} Draw Calls · ${rendert.triangles.toLocaleString('de-DE')} Dreiecke`,
      `${info.angezeigt} Geländekacheln · ${aufl.pixel.toFixed(2)}× Auflösung`,
      bereit ? (effektiveWeite === sichtweite ? 'Gelände bereit' : 'Orbit · automatische Sichtweite') : 'Gelände lädt …',
    ].join('\n');
  }
  if (messAuto === 1 && geladen) messAuto = jetzt;   // ?mess=1: 2,5 s nach dem Laden starten
  else if (messAuto > 1 && jetzt - messAuto > 2500) { messAuto = 0; mess.starte(); }
  fern.nachRender();
  zw.zeichne(renderer, camera);
  aktualisiereMinikarte(jetzt);
  zielAnzeigen();

  if (!geladen && (info.angezeigt > 0 && info.offen < 8 || jetzt > 8000)) { geladen = true; ladeEl.remove(); if (!WALDRAND.gang) bildzeiten?.bereit(jetzt); }
  else if (!geladen) ladeEl.querySelector('i').textContent = `${info.angezeigt} Kacheln`;

  const r = renderer.info.render;
  ortT += dt;
  if (ortT > 0.3) { ortT = 0; ortText = ortsInfo(oben); invText = inventarText(); schattenQuote = Math.round(100 * schatten.quote()) + ' %'; if (FLUSSKEHRE) flussHinweis = flussWegweiser(); }
  const kompakt = MENUE.info === 'kurz';
  const leben = erwWelt.dienste.ueberleben;
  vital.classList.toggle('aktiv', kompakt && gehen && !!leben);
  if (kompakt && gehen && leben) {
    const werte = [leben.leben, 100 * leben.satt, 100 * leben.wasser];
    for (let i = 0; i < werte.length; i++) {
      const wert = Math.round(werte[i]);
      if (vitalMeter[i].value !== wert) vitalMeter[i].value = wert;
    }
  }
  if (bildzeiten && geladen && jetzt - letzteMessanzeige >= 1000) {
    const m = bildzeiten.bericht();
    messwertText = ' · p95 ' + (m.p95Ms?.toFixed(1) ?? '–') + ' ms · Spitzen ' + m.spitzen;
    letzteMessanzeige = jetzt;
  }
  hudTakt.bild(jetzt, () => {
  const fpsText = MENUE.fps ? ` · ${fps.toFixed(0)} fps` : '';
  const zeitText = kompakt ? '' : zw.text(oben);
  return (mess.laeuft ? `${mess.text()}${fpsText}` : kompakt ?
    `${ortText.split(' · ', 1)[0]} · ${zw.tJetzt.toFixed(0)} °C · ${laenge(Math.max(0, hoeheBoden))}${fpsText}` :
    `Hier        ${ortText}\n` +
    `Zeit        ${zeitText} · Tempo ${zw.tempo}×\n` +
    (gehen ? `Boden       ${bodenText}\nWächst      ${waechstText}\nTasche      ${invText}\n` + erw.hud().map((z) => z + '\n').join('') : '') +
    `Höhe        ${laenge(Math.max(0, hoeheBoden))} über Boden\n` +
    `Meereshöhe  ${laenge(Math.max(0, g2))} Boden · ${laenge(Math.max(0, ueberMeer))} Kamera\n` +
    `Tempo       ${Math.round(tempoAnzeige * 3.6).toLocaleString('de-DE')} km/h\n` +
    `Kacheln     ${info.angezeigt} sichtbar · ${info.gebaut} gebaut · ${info.offen} offen · ${info.eingang} im Eingang\n` +
    `Bau         ${worker.length ? worker.length + ' Worker' : 'Hauptthread'} · ${(bauMs / Math.max(1, bauN)).toFixed(1)} ms/Kachel\n` +
    `Planet      R ${laenge(R)} · Seed ${SEED} · Stufen 0–${MAX_STUFE}\n` +
    `Natur       ${natur.info.anzahl.toLocaleString('de-DE')} Stück · ${natur.info.dreiecke.toLocaleString('de-DE')} Dreiecke (${natur.info.top}) · ${streuDa.size} Streu-Kacheln\n` +
    `Geologie    ${geo.platten.length} Platten · Land ${(geo.stat.land * 100).toFixed(0)} % · ${geo.stat.flussZellen} Fluss- · ${geo.stat.seeZellen} See-Zellen · ${(geoMs / 1000).toFixed(1)} s\n` +
    `Dreiecke    ${r.triangles.toLocaleString('de-DE')} · ${r.calls} Draw-Calls · ${fps.toFixed(0)} fps\n` +
    `Bildrate    ${aufl.text()} · Bildschirm ${aufl.takt} Hz · Schatten neu ${schattenQuote}`) + messwertText + (flussHinweis ? '\n' + flussHinweis : '') + (nachtStatus ? '\n' + nachtStatus : '');
  }, mess.laeuft || MENUE.info !== 'aus');   // Text 4×/s statt jedes Bild
  requestAnimationFrame(bild);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
const startOrt = P.get('ort');
const landepunkt = leseLandepunkt(P.get('landung'));
const gespeicherterSpawn = landepunkt && planetSpawn(planet, landepunkt);
function hofBlick(t) {
  hofprobe?.frame(t, cam, vorn, n => { neigung = n; });
}
function waldrandBlick(meter) {
  const d = oben.fromArray(waldrandRoute(meter));
  const bergauf = waldrandRoute(meter + 4);
  cam.copy(d).multiplyScalar(R + fussHoehe(d.x, d.y, d.z, planet.probe(d.x, d.y, d.z, 0.5)) + AUGE);
  vorn.fromArray(bergauf).projectOnPlane(d).normalize();
  neigung = -0.13;
  fallV = 0;
  amBoden = true;
}
function stellePilot(station) {
  const d = oben.fromArray(station.richtung);
  cam.copy(d).multiplyScalar(R + boden(d) + AUGE);
  heimat.copy(d);
  vorn.fromArray(station.vorn).projectOnPlane(d).normalize();
  neigung = station.neigung ?? -0.07;
  setzeGehen(true);
  amBoden = true;
  sonneZu(d);
}
// Feuer von Hand + (Standardspiel) erste Stunde: Uhr, Nacht-Bezug, Begrüßung
async function richteFeuerHandEin(richtung) {
  const {richteHandfeuerEin}=await import('./handfeuer.js?v=20261206-handfeuer');
  handfeuer=richteHandfeuerEin({THREE,scene,planet,seed:SEED,cam,blick,inv:inventar,knopf:document.getElementById('bHandfeuer'),
    spieler:()=>({gehen,schwimmt,tot:erwWelt.dienste.ueberleben?.tot,menue:MENUE.auf||document.getElementById('grafikBox').classList.contains('auf')}),
    regen:()=>zw.wetter.regen,tempo:()=>zw.tempo,bodenTreffer:()=>loch.strahl(cam,blick,4.4)?.p,melden:melde});
  erwWelt.dienste.handfeuer=handfeuer;
  if (ERSTE_STUNDE) {
    nachtHerkunft = oben.clone();
    // Neues Spiel oder alter Turm-Spielstand (ohne „stunde“): Nachmittag, damit niemand mitten in der Nacht ohne Feuer ankommt
    if (!stand?.stunde) { zw.stelleOrtszeit(richtung, 15.5); zw.wetter.setze('klar', true); }
    melde(stand?.stunde || stand?.inventar ? 'Weiter geht’s – das Ziel steht oben.' : 'Ausgesetzt, ohne Werkzeug. Bis zur Nacht bleiben ein paar Stunden.');
  } else {
    zw.stelleOrtszeit(richtung,17.1);
    zw.wetter.setze('klar',true);
    melde('Sammle zwei Steine und zwei Stöcke. Dann Boden anvisieren und Steinring legen.');
  }
}
if (GEBIRGSPILOT) {
  ladeText.textContent = 'Suche den Bergfuß…';
  const { findeGebirgspilot } = await import('./gebirgspilot.js');
  gebirgspilot ??= findeGebirgspilot({planet, geo, gitter: GITTER});
  if (gebirgspilot) {
    stellePilot(gebirgspilot);
    if (P.get('panorama') === '1') {
      if (GRATBLICK) {
        // Kamera und Blickziel allein aus dem ursprünglichen Bergfuß und Gipfel bestimmen.
        const m = massiv ?? (await import('./gratmassiv.js')).beschreibeMassiv(gebirgspilot,R,planet);
        const ort = (x,z,h) => new THREE.Vector3(...m.oben)
          .addScaledVector(new THREE.Vector3(...m.quer),x/R)
          .addScaledVector(new THREE.Vector3(...m.vorn),z/R).normalize().multiplyScalar(R+h);
        cam.copy(ort(2.6*m.breite,-.12*m.laenge,m.fuss+.48*m.anstieg));
        oben.copy(cam).normalize();
        const ziel = ort(0,.52*m.laenge,m.fuss+.50*m.anstieg).sub(cam).normalize();
        vorn.copy(ziel).projectOnPlane(oben).normalize();
        neigung = Math.asin(ziel.dot(oben));
      } else if (HANGAUSSCHNITT) {
        const ziel=new THREE.Vector3(...gebirgspilot.ziel);
        oben.lerp(ziel,0.59).normalize();
        cam.copy(oben).multiplyScalar(R + boden(oben) + 155);
        vorn.copy(ziel).projectOnPlane(oben).normalize();
        neigung = -0.04;
      } else {
        cam.setLength(cam.length() + 100);
        neigung = Math.max(-0.15, gebirgspilot.neigung - 0.1);
      }
      setzeGehen(false);
    } else if (BERGAUF) {
      const [{ findeBergaufstieg, aufstiegFreihalten }, { markiereBergpfad }] = await Promise.all([
        import('./bergaufstieg.js'), import('./bergpfad-marken.js?v=20261207-grat'),
      ]);
      bergauf = massiv ? (await import('./gratmassiv.js')).schulterweg(massiv,planet) : findeBergaufstieg(planet, gebirgspilot);
      if (bergauf) {
        bergFrei = aufstiegFreihalten(bergauf,R);
        if (BERGHOEHLE) {
          const { findeGebirgshoehle } = await import('./gebirgshoehle.js');
          berghoehle = findeGebirgshoehle(planet,bergauf,SEED);
          if (berghoehle) {
            stollen.hoehleFertig('gebirgspilot',berghoehle.hoehle);
            const bergOffen=bergFrei, hoehleOffen=aufstiegFreihalten(berghoehle.route,R);
            bergFrei=(...args)=>bergOffen(...args)||hoehleOffen(...args);
            hoehlenpfad=markiereBergpfad({ THREE, scene, route: berghoehle.route, R, boden, melde,
              genau: 1.65, fertigText: 'Höhleneingang erreicht. Geh geradeaus in den Berg hinein.' });
          }
        }
        const abSchulter=berghoehle && P.get('etappe')==='hoehle';
        bergpfad = markiereBergpfad({ THREE, scene, route: bergauf, R, boden, melde,
          weite: massiv ? massiv.laenge*1.2 : 360, statisch: !!massiv, genau: massiv ? 8 : 3.2, erledigt: !!abSchulter, fertigText: massiv ? 'Grat erreicht.' : berghoehle ? 'Bergschulter erreicht. Die nächsten Pfosten führen zur Höhle.' : null });
        if (abSchulter) stellePilot({ ...bergauf.punkte.at(-1), vorn: berghoehle.route.punkte[1].richtung });
        else {
          vorn.fromArray(bergauf.antritt);
          neigung = -0.07;
        }
      }
    }
    zw.stelleOrtszeit(gebirgspilot.richtung, 15.15);
    zw.wetter.setze('klar', true);
    if (BERGAUF) {
      melde(massiv ? 'Zum Grat: Folge den Markierungen auf der Schuttschulter. Die Felsrippe ist deutlich steiler.' : berghoehle && P.get('etappe')==='hoehle' ? 'Höhlenweg: Folge den Pfosten von der Bergschulter.' :
        BERGHOEHLE && !berghoehle && bergauf ? 'Kein geprüfter Höhlenzugang in diesem Seed. Der Bergpfad bleibt offen.' :
        bergauf ? 'Bergaufstieg: Folge den orangefarbenen Pfosten zu Fuß.' : 'In diesem Seed wurde hier keine geprüfte Fußroute gefunden.');
    } else melde('Bergfuß · ' + Math.round(gebirgspilot.relief) + ' m bis zum sichtbaren Grat (Höhenunterschied)');
  } else { setzeOrt('berg'); melde('Kein geeigneter Bergfuß im geprüften Bereich gefunden.', false); }
  MENUE.auf = false;
  menueZeigen();
} else if (FLUSSKEHRE) {
  const { findeFlusskehre } = await import('./flusskehre.js');
  flusskehre = findeFlusskehre({ planet, geo, gitter: GITTER });
  const halt = FLUSSRAST || P.get('halt') === '3' ? 2 : P.get('halt') === '2' ? 1 : 0;
  if (flusskehre) {
    const station = flusskehre.stationen[halt];
    stellePilot(station);
    if (P.get('panorama') === '1') {   // sichtbarer Maßstab, ohne den begehbaren Einstieg zu ändern
      cam.setLength(cam.length() + 105);
      setzeGehen(false);
      neigung = -0.31;
    }
    const d = station.richtung;
    let beste = -Infinity;
    for (let i=0;i<flusskehre.weg.length;i++) {
      const [x,y,z] = flusskehre.weg[i].richtung, nah = x*d[0]+y*d[1]+z*d[2];
      if (nah > beste) { beste = nah; flussZiel = i; }
    }
    if (FLUSSRAST) {
      const [{findeFlussrast,createFlussrast},{createFundtasche}]=await Promise.all([
        import('./wildgrund-flussrast.js?v=20261206-flussrast'),import('./wildgrund-fundtasche.js?v=20261206-flussrast'),
      ]);
      const ufernadel=flusskehre.landmarke.richtung, platz=findeFlussrast(planet,station,ufernadel);
      if(platz) {
        wildgrundClutter=createFlussrast({THREE,scene,planet,seed:SEED,platz,fluss:ufernadel});
        clutterTasche=createFundtasche({THREE,scene,anker:wildgrundClutter.trefferAnker,inventar,gegenstand:'holzkohle',
          meldung:'In der alten Tasche · Holzkohle +1',bodenHoehe:d=>R+fussHoehe(d.x,d.y,d.z,planet.probe(d.x,d.y,d.z,.5))});
        vorn.fromArray(platz.richtung).projectOnPlane(oben).normalize();
        neigung=-0.26;
        zw.stelleOrtszeit(station.richtung,14.2);
        zw.wetter.setze('heiter',true);
        melde('Verlassener Rastplatz. Nimm die Tasche neben der Feuerstelle.');
      } else melde('Kein trockener Rastplatz für diesen Seed gefunden.',false);
    } else melde(station.name + ' · Flusskehre · ' + Math.round(flusskehre.laenge) + ' m bis zum Ufer entlang des Hangs');
  } else { setzeOrt('fluss'); melde('Keine begehbare Flusskehre in diesem Seed', false); }
  MENUE.auf = false;
  menueZeigen();
} else if (WILDSTART) {
  const { findeWildstart } = await import('./wildstart.js');
  const anker = (ERSTNACHT || ERSTE_STUNDE ? ['wald','fluss','flussAb','kueste'] : ['fluss','flussAb','kueste','wald']).map(name=>orte[name].clone().normalize().toArray());
  let station = findeWildstart({ planet, anker, waldboden: WALDRAND.neu, steinFunde: ERSTNACHT || ERSTE_STUNDE ? 4 : 1 });
  if (!station && ERSTE_STUNDE) {   // zweiter Versuch: Fluss zuerst, dann mit weniger Geröll – lieber ein Platz als gar keiner
    const flussZuerst = ['fluss','flussAb','kueste','wald'].map(name=>orte[name].clone().normalize().toArray());
    station = findeWildstart({ planet, anker: flussZuerst, waldboden: WALDRAND.neu, steinFunde: 4 })
      ?? findeWildstart({ planet, anker, waldboden: WALDRAND.neu, steinFunde: 1 });
  }
  if (station) {
    stellePilot(station);
    wildstartFunde = station.funde;
    if (ERSTNACHT) {
      nachtHerkunft = oben.clone();
      zw.stelleOrtszeit(station.richtung, 15.5);
      zw.wetter.setze('klar', true);
      melde('Die erste Nacht: Steinaxt, Holz und ein Lagerfeuer.');
    } else if (GRIFFPROBE) {
      const { createGriffprobe, findeGriffplatz } = await import('./griffprobe.js');
      const probeStart = findeGriffplatz({ THREE, planet, oben, vorn });
      stellePilot({ ...station, richtung: probeStart.toArray() });
      MENUE.person = 1;
      neigung = -.78;
      griffprobe = createGriffprobe({ THREE, scene, cam, blick, oben, vorn, boden, radius: R,
        bodenziel: () => loch.strahl(cam, blick, 4)?.p, melde,
        aktiv: () => gehen && !MENUE.auf && !schwimmt && !erwWelt.dienste.ueberleben?.tot });
      zw.stelleOrtszeit(station.richtung, 12);
      zw.wetter.setze('klar', true);
    } else if (FEUERHAND) {
      await richteFeuerHandEin(station.richtung);
    } else if (CLUTTER) {
      const [{createWildgrundClutter},{createFundtasche}]=await Promise.all([
        import('./wildgrund-clutter.js?v=20261206-clutter'), import('./wildgrund-fundtasche.js?v=20261206-clutter'),
      ]);
      wildgrundClutter=createWildgrundClutter({THREE,scene,seed:SEED,richtung:oben.clone(),vorn:vorn.clone(),radius:R,planet});
      if(wildgrundClutter.trefferAnker) {
        clutterTasche=createFundtasche({THREE,scene,anker:wildgrundClutter.trefferAnker,inventar,
          bodenHoehe:d=>R+fussHoehe(d.x,d.y,d.z,planet.probe(d.x,d.y,d.z,.5))});
        const objekt=wildgrundClutter.trefferAnker;
        vorn.copy(objekt).projectOnPlane(oben).normalize();
        neigung=-0.29;
        melde('Fundgruppen: Geh näher und ziele auf die Ledertasche.');
      } else melde('Kein geeigneter Ort für eine Fundgruppe in diesem Seed.',false);
    } else melde('Leere Tasche. Such Stöcke im Gebüsch und Steine im Geröll.');
  } else {
    setzeOrt('ufer');
    melde('Freier Wildstart: Für diesen Seed ist kein geprüfter Fundplatz da.', false);
    if (ERSTE_STUNDE) await richteFeuerHandEin(oben.toArray());   // auch ohne geprüften Fundplatz: Feuer, Nacht und Ziele
  }
  if (ERSTE_STUNDE && letzterOrt && stelleGespeichertenOrt(letzterOrt)) melde('Weiter geht’s – dort, wo du warst.');
  ortBereit = true;
  MENUE.auf = false;
  menueZeigen();
} else if (WALDRAND.probe) {
  waldrandRoute = findeWaldrand(planet, orte.wald.clone().normalize().toArray());
  if (!waldrandRoute) setzeOrt('wald');
  else {
    setzeGehen(true);
    waldrandBlick(WALDRAND.meter);
    heimat.copy(oben);
    if (WALDRAND.gang) waldrandMeter = WALDRAND.meter;
  }
  MENUE.auf = false;
  menueZeigen();
} else if (DAEMMERTEST && daemmerOrt) {
  const d = new THREE.Vector3(...daemmerOrt.stand);
  cam.copy(d).multiplyScalar(R + boden(d) + AUGE);
  oben.copy(d); heimat.copy(d);
  vorn.fromArray(daemmerOrt.ziel).projectOnPlane(d).normalize();
  neigung = 0.015;
  setzeGehen(true);
  zw.stelleOrtszeit(d.toArray(),16.1);
  zw.tempo = 0; zw.wetter.setze('klar',true);
  MENUE.auf = false;
  menueZeigen();
  await ladeDaemmerwald();
} else if (DAEMMERTEST) setzeOrt('wald');
else if (HOFTEST) {
  const { createHofprobe } = await import('./hofprobe.js');
  hofprobe = createHofprobe(scene, planet, [orte.kueste, orte.fluss, orte.wald], { seed: SEED, details: P.get('clutter') !== '0' });
  if (hofprobe) {
    const t = Number(P.get('hofblick')) || 0;
    hofBlick(t);
    setzeGehen(false);
    zw.stelleOrtszeit(cam.clone().normalize().toArray(), 10.5);
    zw.wetter.setze('klar', true);
    zw.tempo = 0;
    if (HOFFLUG) hoflauf = Math.max(0, Math.min(1, t));
    MENUE.auf = false;
    menueZeigen();
  } else {
    setzeOrt('kueste');
    melde('Kein geeigneter Hofplatz in diesem Seed', false);
  }
} else if (gespeicherterSpawn || !startOrt || startOrt === 'start' || startOrt === 'turm') {
  if (gespeicherterSpawn) landeAufPlanet(gespeicherterSpawn);
  else if (!sprungZumTurm()) setzeOrt('strand');
  MENUE.auf = false;
  if (!P.has('info') && MENUE.info === 'voll') MENUE.info = 'kurz';
  menueZeigen();
} else setzeOrt(startOrt);
if (P.get('nei')) neigung = THREE.MathUtils.degToRad(+P.get('nei'));
if (P.get('ueber')) { setzeGehen(false); cam.setLength(R + boden(cam) + +P.get('ueber')); }   // Testschalter: so viele m über dem Boden schweben   // Testschalter: Blick-Neigung in Grad
// Testschalter: ?wetter=regen|schnee|gewitter|nebel|sturm|klar … und ?uhr=19 (Ortszeit)
if (P.get('wetter')) zw.wetter.setze(P.get('wetter'), true);
// Landmarken sind durch den Seed bekannt. Für andere Arten müssen erst Streu-Kacheln bereit sein.
function zeigeNatur(art) {
  let best = null, bd = Infinity, hoehe = 0;
  if (art === 'waldgigant') {
    const L = Math.max(0, STREU_L - 2);
    for (const k of streuKacheln([cam.x, cam.y, cam.z], R, L, 4500)) {
      if (k.dist - 300 > bd) break;
      for (const marke of waldmarken(k, planet)) {
        if (eingriffe.istWeg(marke.key, MARKEN_INDEX)) continue;
        const p = new THREE.Vector3(...marke.d).multiplyScalar(R + marke.boden);
        const d = p.distanceTo(cam);
        if (d < bd) { bd = d; best = p; hoehe = marke.hoehe; }
      }
    }
  } else {
    const ai = STREU_ARTEN.indexOf(art);
    for (const k of streuDa.values()) for (let i = 0; i < k.anzahl; i++) {
      const o = i * STRIDE;
      if (k.daten[o] !== ai || k.waldbodenMaske?.[i]) continue;
      if (eingriffe.istWeg(k.key, i === k.markePos ? MARKEN_INDEX : i)) continue;
      const p = new THREE.Vector3(k.mitte[0] + k.daten[o + 1], k.mitte[1] + k.daten[o + 2], k.mitte[2] + k.daten[o + 3]);
      const d = p.distanceTo(cam);
      if (d < bd) { bd = d; best = p; hoehe = (ZIEL_HOEHE[art] || 0) * k.daten[o + 4]; }
    }
  }
  if (!best) return;
  const auf = best.clone().normalize(), seite = new THREE.Vector3(0.3, 1, 0.2).cross(auf).normalize();
  const panorama = art === 'waldgigant';
  const abstand = hoehe ? hoehe * (panorama ? 1.4 : 0.95) : 1.6;
  cam.copy(best).addScaledVector(seite, abstand);
  cam.setLength(R + boden(cam.clone().normalize()) + (panorama ? hoehe * 0.68 : AUGE));
  vorn.copy(best).sub(cam).projectOnPlane(auf).normalize();
  neigung = panorama ? Math.atan2(best.length() + hoehe * 0.47 - cam.length(), abstand) : hoehe ? 0.37 : -0.75;
  if (panorama) { auto = null; setzeGehen(false); }
}
const zeigeArt = P.get('zeige');
if (zeigeArt === 'waldgigant') zeigeNatur(zeigeArt);
else if (zeigeArt) setTimeout(() => zeigeNatur(zeigeArt), 9000);
// Testschalter ?grabtest=1 (an den Rand einer 4-m-Grube mit Tunnel stellen) | 2 (im Tunnel stehen): Voxel-Graben ansehen
if ((P.get('grabtest') || P.get('stollentest')) && !VOXEL_MODUS) {
  // Feines Höhenfeld: Grube 3 m tief (2 × 4 m) mit Rampe, daneben ein Erdhügel – so wie ein Spieler es gräbt (Schlag für Schlag)
  const auf = cam.clone().normalize(), v = vorn.clone(), q = new THREE.Vector3().crossVectors(auf, v).normalize();
  const dir = (vor, quer) => auf.clone().multiplyScalar(R).addScaledVector(v, vor).addScaledVector(q, quer).normalize();
  const hier = (d) => feld.hoehe(d.x, d.y, d.z);
  const alle = [];
  const tiefSt = P.get('stollentest') ? 13 : 7;   // Stollen-Test: ~6 m tiefe Grube, damit Fels über dem Stollen liegt
  for (let t = 0; t < tiefSt; t++) for (let a = 0; a <= 4; a += 0.7) for (const b of [-0.7, 0, 0.7]) {
    const d = dir(6 + a, b);
    alle.push(...feld.setze({ typ: 'weg', d: [d.x, d.y, d.z], r: 0.95, ziel: hier(d) - 0.45 }).betroffen);
  }
  for (let a = 0; a < 3; a += 0.5) { const d = dir(6 - a * 0.9, 0); const ziel = hier(dir(6, 0)) + a; alle.push(...feld.setze({ typ: 'weg', d: [d.x, d.y, d.z], r: 0.9, ziel: Math.min(ziel, hier(d)) }).betroffen); }   // Rampe
  for (let t = 0; t < 4; t++) { const d = dir(8, 3.5); alle.push(...feld.setze({ typ: 'fest', d: [d.x, d.y, d.z], r: 1.3, ziel: hier(d) + 0.45 }).betroffen); }
  for (const w of worker) w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
  setzeGehen(true);
  cam.copy(dir(1.5, -1.2)).multiplyScalar(R + boden(dir(1.5, -1.2)) + AUGE);
  neigung = -0.45;
  // ?stollentest=1 (in der Grube vor dem Mundloch) | 2 (im Stollen) | 3 (von oben am Grubenrand) | 4 (im Stollen, Blick hinaus)
  // | 5 (nur Grube: am Grubenboden vor der Wand, selbst graben mit G / ⛏)
  const st = +P.get('stollentest');
  if (st) inventar.gib('eisenhacke', 1);   // Testszene: Fels (Granit, Basalt) muss gehen
  if (st === 5) { const b = hier(dir(8, 0)); cam.copy(dir(8.2, 0)).multiplyScalar(R + b + AUGE); neigung = -0.05; }
  else if (st) {
    const boden0 = hier(dir(8, 0));
    const achse = (vor, ab) => dir(vor, 0).multiplyScalar(R + boden0 + ab + 0.9);
    const kette = [[8.6, 0], [12.5, -0.4], [16.5, -1.0], [20.5, -1.5]];   // leicht abwärts: Fels darüber, auch wenn das Gelände fällt
    for (let i = 1; i < kette.length; i++) {
      const a = achse(...kette[i - 1]), b = achse(...kette[i]);
      stollen.eingriff({ a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], r: 1.3 });
    }
    const m = dir(11, 0);
    feld.setze({ typ: 'mark', d: [m.x, m.y, m.z], r: 6 });
    for (const [v] of kette) { const q = dir(v, 0); feld.setze({ typ: 'mark', d: [q.x, q.y, q.z], r: 3 }); }
    for (const w of worker) w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
    // Kleinzeug (Gras, Blumen) der alten Oberfläche schwebt sonst über der Test-Grube – sobald die Natur geladen ist, weg
    const mitte = dir(9, 0).multiplyScalar(R + boden0);
    const raeumen = (n) => { const l = natur.kleineIm(mitte, 9); for (const o of l) eingriffe.entferne(o.id); if (l.length) natur.neu(); else if (n) setTimeout(() => raeumen(n - 1), 1500); };
    setTimeout(() => raeumen(8), 3000);
    if (st === 1) { cam.copy(dir(6.6, 0)).multiplyScalar(R + boden0 + AUGE); neigung = -0.06; }
    else if (st === 2 || st === 4) { cam.copy(dir(15, 0)).multiplyScalar(R + boden0 - 0.7 + AUGE); neigung = -0.08; if (st === 4) vorn.negate(); }
    else { cam.copy(dir(2.6, 0.4)).multiplyScalar(R + boden(dir(2.6, 0.4)) + AUGE + 0.4); neigung = -0.32; }
  }
} else if (P.get('grabtest')) {
  const auf = cam.clone().normalize(), v = vorn.clone();
  const bei = (vor, tief) => { const d = auf.clone().multiplyScalar(R).addScaledVector(v, vor).normalize(); return d.multiplyScalar(R + boden(d) - tief); };
  for (let t = 0; t <= 4; t += 0.5) voxel.eingriff('weg', bei(7, t), 1.4);                 // Grube
  for (let w = 0; w <= 12; w += 0.5) voxel.eingriff('weg', bei(7 + w, 3.2), 1.25);       // Tunnel vom Grubenboden
  setzeGehen(true);
  const stelle = () => {
    if (P.get('grabtest') === '2') { cam.copy(bei(9.5, 3.2 + 1.25 - 0.1)); neigung = -0.1; }
    else { cam.copy(bei(3.2, -AUGE)); neigung = -0.55; }
    if (voxel.info().saeulen < 2) setTimeout(stelle, 400);   // erst wenn die Voxel stehen, sonst hebt der alte Boden einen heraus
  };
  stelle();
}
// ?hoehle=1: vor den Eingang der nächsten Höhle stellen (sucht Ring um Ring, bis ~7 km)
if (P.get('hoehle') && !VOXEL_MODUS) {
  const d = [cam.x / cam.length(), cam.y / cam.length(), cam.z / cam.length()];
  let h = null;
  for (let ring = 1; ring <= 6 && !h; ring++) h = stollen.hoehleBei(d, ring);
  if (h) {
    const e = new THREE.Vector3(...h.eingang), b = new THREE.Vector3(...h.blick), weg = +P.get('hoehle') > 1 ? -2 : 7;   // 2 = schon drin
    const stand0 = e.clone().addScaledVector(b, -weg);
    setzeGehen(true);
    cam.copy(stand0).normalize().multiplyScalar(R + boden(stand0) + AUGE);
    if (weg < 0) cam.setLength(R + stollen.boden(cam, AUGE) + AUGE);
    vorn.copy(b); neigung = weg > 0 ? Math.atan2(e.length() + 1.2 - cam.length(), weg) : -0.05;
  } else melde('Keine Höhle in der Nähe gefunden', false);
}
if (P.get('uhr')) zw.stelleOrtszeit([cam.x / cam.length(), cam.y / cam.length(), cam.z / cam.length()], +P.get('uhr'));
// Identische Zeit und Wetter für vorher/nachher am selben Ort, ohne gespeicherten Zustand.
if (WALDRAND.probe) {
  zw.stelleOrtszeit(cam.clone().normalize().toArray(), 13.8);
  zw.wetter.setze('heiter', true);
  zw.tempo = 0;
}
if (HANGAUSSCHNITT || GRATBLICK) {
  zw.stelleOrtszeit(cam.clone().normalize().toArray(), 15.3);
  zw.wetter.setze(P.get('hangwetter') === 'bedeckt' ? 'bewoelkt' : 'klar', true);
  zw.tempo = 0;
}
if (LICHTPROBE) {
  zw.stelleOrtszeit(cam.clone().normalize().toArray(), LICHTPROBE.stunde);
  zw.wetter.setze(LICHTPROBE.wetter, true);
  zw.tempo = 0;
}
if (KUESTEN_LICHT) {
  // Beide Varianten starten gleich: klare Luft, Vormittag als Referenz, kein laufender Spielstand.
  const auf = cam.clone().normalize();
  sonneZu(auf);
  zw.wetter.setze('klar', true);
  zw.tempo = 0;
  if (KUESTEN_LICHT === 'kueste') kuestenSonne = new THREE.Vector3(...kuestenSonnenvektor(auf, vorn));
}
const demoLink = document.getElementById('bTalflug');
const demoSuche = new URLSearchParams();
for (const name of ['seed', 'r']) if (P.has(name)) demoSuche.set(name, P.get(name));
demoSuche.set('ort', 'talflug');
demoLink.href = '?' + demoSuche;
async function oeffneZauberwerkstatt() {
  MENUE.auf = false;
  menueZeigen();
  if (taldemo) { taldemo.oeffne(); return; }
  document.body.classList.add('taldemo-aktiv');
  const { createTaldemo } = await import('./taldemo.js');
  if (taldemo) return;
  const normalSuche = new URLSearchParams(demoSuche);
  normalSuche.delete('ort');
  taldemo = createTaldemo({
    planet, geo, gitter: GITTER, seed: SEED, anker, cam, vorn, blick, start: orte.fluss, abfluss: orte.flussAb,
    testflug: TALDEMO,
    ruecklink: normalSuche.size ? '?' + normalSuche : './',
    setzeFlug() { auto = null; setzeGehen(false); },
    setzeNeigung(winkel) { neigung = winkel; },
    licht(stunde, wetter) {
      zw.stelleOrtszeit(cam.clone().normalize().toArray(), stunde);
      zw.wetter.setze(wetter, true);
    },
    verforme(d, r, dh) {
      const e = eingriffe.setze(d, r, dh);
      for (const w of worker) w.postMessage({ art: 'eingriff', e });
      strom.erneuere((k) => k.L >= 7 && betroffen(k, e));
      grasTeppich.neu();
      speichern();
    },
  });
  if (P.get('station') === '1') taldemo.feuerprobe();
}
document.getElementById('bZauber').onclick = oeffneZauberwerkstatt;
if (TALDEMO || P.get('werkstatt') === '1') await oeffneZauberwerkstatt();
aktualisiereMinikarte(performance.now());
requestAnimationFrame(bild);
