import { bugreport } from './bugreport.js?v=waldsicht1';
import { erstelleTalprofil } from "./talprofil.js";
import { bildstil } from './bildsprache.js';
import { zeichenEinrichten } from './bildsprache-zeichen.js';
import { createWeltElemente } from './elemente-welt.js';
import { elementLeiste, kuestenBlick } from './elemente-leiste.js';
import { createPlanetMessung } from './planet-messung.js';
import { createPlanetSpeicher } from './planet-speicher.js?v=20261212-s1';
import { createKontextWache } from './planet-kontext.js';
import { createPlanetHud } from './planet-hud-text.js?v=bericht1';
import { createPlanetMenue } from './planet-menue.js?v=20261209-ui';
import { createErwWelt } from './planet-erwwelt.js?v=20261212-berg1';
import { createPlanetGrafik } from './planet-grafik.js';
import { createPlanetEingabe } from './planet-eingabe.js';
import { richteStartEin } from './planet-startorte.js?v=profil1';
import { createPlanetGelaende } from './planet-gelaende.js?v=bio1';
import { createPlanetMaterialien } from './planet-materialien.js';
import { createPlanetKacheln } from './planet-kacheln.js?v=waldsicht1';
import { sichteFernpunkte } from './planet-fernwald.js?v=waldsicht1';
import { createGehen } from './planet-gehen.js?v=20261212-s2';
// Erde-Labor: erfundener Planet mit Detailstufen, nahtlos vom Orbit bis zum Boden – und zu Fuß begehbar.
// Würfel-Kugel + Quadtree-Kacheln (planet-baum), Geologie/Klima/Gestein einmal beim Start (geologie),
// Höhe/Farbe je Punkt (planet-hoehe), Natur aus dem Naturfundus (natur-streu → natur),
// Kachelbau + Streuung im Worker (kachel-worker, Rückfall: Hauptthread), Kamera bleibt im Ursprung (Floating Origin).
import * as THREE from 'three';
import { createPlanetHoehe } from './planet-hoehe.js?v=20261212-funde';
import { ladeGeologie, sucheGratMassiv, spieleStandNach } from './planet-welt.js?v=abend1';
import { createNatur } from './natur.js?v=20261212-umriss';
import { installiereDunst, aktualisiereDunst } from './dunst.js?v=20261212-dunst2';
import { DAEMMER_FERN, daemmerFaktor, findeDaemmerHain } from './daemmerwald-ort.js';
import { createMond } from '../../../engine/render/mond.js';
import { createEingriffe } from './eingriffe.js';
import { verbindeGelaende } from './gelaende-arten.js';
import { createZeitWetter } from './zeit-wetter.js';
import { setzeJahr, startTag, JAHR_ZWANG } from './jahreszeit.js';
import { createInventar } from '../../../engine/gameplay/inventar.js';
import { maxStufeFuer } from './planet-baum.js';
import { ZELLEN } from './kachel-bau.js?v=waldsicht1';
import { createErweiterungen } from './erweiterungen.js?v=trag1';
import { createVulkanRauch } from './vulkan-rauch.js';
import { createWolken } from './wolken.js';
import { createPlanetNacht } from './planet-nacht.js?v=20261212-berg1';
import { createPlanetAktionen } from './planet-aktionen.js?v=abend1';
import { createErsteStunde } from './erste-stunde.js';
import { createFernSchatten } from './fernschatten.js?v=20261210-perf1';
import { createGrasTeppich } from './gras-teppich.js?v=waldsicht1';
import { createGrabFeld } from './graben-feld.js';
import { MARKEN_BLENDE, STREU_FERN } from './waldmassstab.js';
import { WALD_UEBERGANG } from './wald-lod.js';
import { findeOrte, createOrteWahl } from './planet-orte.js';
import { createPlanetLicht } from './planet-licht.js';
import { wildgrundLicht } from './planet-lichtstil.js?v=20261209-g1b';
import { KLIMAZONEN } from './klimazonen.js?v=20261211-k0';
import { WALDRAND_METER } from './waldrand.js';
import { kuestenDunst } from './kuestenlicht.js';
import { BODEN_PER, SCHICHT_PER } from './planet-oberflaeche.js?v=20261212-ufer';
import { createPlanetMinikarte } from './planet-minikarte.js?v=20261210-perf1';
import { createAutoAufloesung, ZIELE } from './leistung.js?v=20261212-s2';
import { createPlanetMesslauf } from './planet-messlauf.js';
import { createSchattenCache } from './schatten-cache.js';
import { createPlanetTurm } from './planet-turm.js?v=waldsicht1';
import { createPlanetKamera } from './planet-kamera.js?v=trag1';
import { createPlanetProben } from './planet-proben.js';
import { createPlanetSteuerung } from './planet-steuerung.js';

import { P, SCHALTER } from './planet-schalter.js';
const { TALDEMO, HOFTEST, GEBIRGSPILOT, GRAT, GRATBLICK, BERGAUF, BERGHOEHLE, FLUSSKEHRE, FLUSSRAST, SZENEN_SCHALTER, ERSTE_STUNDE, WILDSTART, ERSTNACHT, FEUERHAND, GRIFFPROBE, CLUTTER, PILOT, DAEMMERTEST, DAEMMER_AN, HOFFLUG, HANGAUSSCHNITT, HANGBILD, KUESTEN_LICHT, LICHTPROBE, WALDRAND, WALDSTIL, WALDERDE, LICHTSTIL, SEED, R, ATMO } = SCHALTER;
const ersteStunde = ERSTE_STUNDE ? createErsteStunde() : null;
const lichtWerte = {};
// Zustand der Proben/Startorte (planet-startorte.js liest und setzt ihn über dasselbe Objekt)
const S = { griffprobe: null, handfeuer: null, wildgrundClutter: null, clutterTasche: null, berghoehle: null, hoehlenpfad: null, hoehleBetreten: false, bergauf: null, bergpfad: null, bergFrei: null,
  gebirgspilot: null, flusskehre: null, flussZiel: 0, wildstartFunde: null, daemmerwald: null, daemmerLaden: false, hofprobe: null, hoflauf: null, hofFliegt: false,
  waldrandRoute: null, waldrandMeter: null, waldrandLaeuft: false, kuestenSonne: null, taldemo: undefined };
const SONNE = new THREE.Vector3(0.75, 0.45, 0.48).normalize();
const MAX_STUFE = maxStufeFuer(R, ZELLEN, 1.0);    // feinste Kacheln: ~1 m Punktabstand
// Fantasy-Regionen: im Aufbau nur mit ?regionen=1 (docs/plaene/FANTASY-REGIONEN.md)
const { ladeText, GITTER, geo, geoMs, regionen } = await ladeGeologie({ SEED, R, regionenAn: new URLSearchParams(location.search).get('regionen') === '1' });
// Spielstand (Graben, Gefälltes, Inventar, Uhr) je Seed im Browser – ?neu=1 fängt frisch an
// Testflug und automatische Tests sind temporär (aus). Speichern: planet-speicher.js (engine/core/speicher, sofort beim App-Wechsel).
const AUSBRUCH = P.get('ort') === 'ausbruch', ELEMENTE = P.get('ort') === 'elemente';
const KARREN = P.get('ort') === 'karren';
const WASSERFAHRT = P.get('ort') === 'wasserfahrt';
const TRAGEN = P.get('ort') === 'hardcore';
if (TRAGEN) P.set('person','3');
const ELEMENTTEST = TRAGEN || AUSBRUCH || ELEMENTE || KARREN || WASSERFAHRT;
if (ELEMENTTEST && !P.has('sicht')) P.set('sicht','4');
const spielstand = createPlanetSpeicher({
  storage: ELEMENTTEST || GRAT || GRATBLICK ? null : undefined,
  seed: SEED, radius: R, laden: !ELEMENTTEST && !GRAT && !GRATBLICK && !GRIFFPROBE && !DAEMMERTEST && !HOFTEST && !KUESTEN_LICHT && !LICHTPROBE && !WALDRAND.probe && !PILOT && !TALDEMO && !P.has('neu') && !P.has('test'), aus: ELEMENTTEST || GRAT || GRATBLICK || GRIFFPROBE || DAEMMERTEST || HOFTEST || !!KUESTEN_LICHT || !!LICHTPROBE || WALDRAND.probe || PILOT || TALDEMO || P.has('test'),
  hole: () => spielstandDaten(),
  beiFehler: (grund) => melde(grund === 'konflikt' ? 'Anderer Tab hat gespeichert – bitte neu laden' :
    grund === 'unlesbar' ? 'Spielstand nicht lesbar – Überschreiben gesperrt' : 'Spielstand nicht gesichert – Browser-Speicher voll oder gesperrt', false),
});
const stand = spielstand.stand;
const eingriffe = createEingriffe({ radius: R });   // Inhalt (wie feld, stollen) kommt aus dem Gelände-Journal, s. u.
// Graben = feines Höhenfeld (graben-feld.js, 0,2 m), Tunnel = Stollen (stollen.js) – Voxel-Gruben nur noch zum Ausprobieren mit ?voxel=1
const VOXEL_MODUS = P.get('voxel') === '1';
let planet = null;
const feld = createGrabFeld({ radius: R, basis: (x, y, z) => { const p = planet.probe(x, y, z, 1); return p.h - p.feld; } });
// Gelände-Journal: jeder Eingriff (Graben, Aufschütten, Krater, entfernte Natur, Stollen) läuft hierüber – ein Spielstand-Feld `gelaende`
const journal = verbindeGelaende({ eingriffe, feld });
planet = createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, eingriffe, feld });
let massiv = null;
if (GRAT) {
  const grat = await sucheGratMassiv({ planet, geo, GITTER, SEED, R, eingriffe, feld });
  ({ planet, massiv } = grat); S.gebirgspilot = grat.gebirgspilot;
}
spieleStandNach({ stand, journal, planet, VOXEL_MODUS, R });
// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: P.get('logtiefe') !== 'aus' });   // ?logtiefe=aus nur zum Messen (Tiefenfehler!)
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// Kontextverlust (Android beim App-Wechsel): sofort sichern, Hinweis mit „Weiter“/„Neu laden“ statt schwarzem Bild
createKontextWache({ canvas: renderer.domElement, sichern: () => spielstand.jetzt(), gesichert: !(ELEMENTTEST || GRIFFPROBE || DAEMMERTEST || HOFTEST || KUESTEN_LICHT || LICHTPROBE || WALDRAND.probe || PILOT || TALDEMO || P.get('test')) });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Filmische Tonwerte: helle Sonne ohne ausgebrannte Flächen, satte Schatten (Himmel-Hintergrund bleibt unberührt)
renderer.toneMapping = P.get('ton') === 'aus' ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = +(P.get('belichtung') || 1.15);   // 1,3 wirkte am Handy blass/ausgewaschen
bildstil(renderer, P, document.getElementById('bBildstil'));
zeichenEinrichten(document);
renderer.info.autoReset = false; // Zählung über Hauptszene + Niederschlag (Reset je Bild in der Schleife)
renderer.setSize(innerWidth, innerHeight);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
const STANDARD_FERNE = 5e8;
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.2, STANDARD_FERNE);
// Vor der Startwahl registrieren, damit die Welt auch nach dem Drehen im Menü den Bildschirm füllt.
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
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
// K5: Stimmung der Klimazone am Spieler (alle 0,5 s abgefragt, dann weich nachgeführt)
const stimmung = { w: 0, farbe: new THREE.Color(), dichte: 1, waerme: 0, ziel: null, uhr: 0 };
const _zFarbe = new THREE.Color();
function zonenStimmung(dt, oben, hoeheBoden) {
  if ((stimmung.uhr -= dt) <= 0) {
    stimmung.uhr = 0.5;
    const z = hoeheBoden < 900 && planet.zone ? planet.zone(oben.x, oben.y, oben.z) : null;
    stimmung.ziel = z && z.i >= 0 ? { zo: KLIMAZONEN[z.i], w: z.w } : null;
  }
  const a = Math.min(1, dt * 0.7), zi = stimmung.ziel;
  if (zi) {
    _zFarbe.setRGB(...zi.zo.dunst.farbe, THREE.SRGBColorSpace);
    if (stimmung.w < 0.01) stimmung.farbe.copy(_zFarbe);
    stimmung.farbe.lerp(_zFarbe, a);
    stimmung.dichte += (zi.zo.dunst.dichte - stimmung.dichte) * a;
    stimmung.waerme += (zi.zo.licht.waerme - stimmung.waerme) * a;
  }
  stimmung.w += ((zi ? zi.w : 0) - stimmung.w) * a;
}
const BODEN_REFLEX = new THREE.Color().setRGB(0.55, 0.50, 0.28);   // G1: von sonnigem Gras/Erde zurückgeworfenes Licht (linear)
const sonnenWeiss = new THREE.Color(1, 0.94, 0.83), sonnenWarm = new THREE.Color(1, 0.65, 0.36);   // K5: Mittagssonne etwas wärmer (war 1/0.96/0.89)
// Fernschatten (Berge über Täler, ~1,6 km): zweites, dunkles Richtungslicht direkt nach der Sonne (Schattenindex 1)
const fern = createFernSchatten({ renderer });
// Schatten-Cache: ruhende Sonnenschatten nur bei Bedarf neu, Figur/Tiere jedes Bild obendrauf (schatten-cache.js)
const schatten = createSchattenCache({ renderer, sonne, scene, camera });
schatten.aus = P.get('schattencache') === 'aus';
scene.add(sonne, sonne.target, fern.licht, fern.licht.target, himmelLicht, new THREE.AmbientLight(0x404858, 0.25));
installiereDunst(); // vor dem ersten Material: Nebel-Bausteine ersetzen
scene.fog = new THREE.FogExp2(0x9cc4ec, 0);

const planetLicht = createPlanetLicht(scene, camera);
const { LOCH_GLSL, bodenMat, wasserU, bodenTiefe, voxelMat, stollenMat, stufenMat } = createPlanetMaterialien({ VOXEL_MODUS, WALDERDE, WALDSTIL, HANGAUSSCHNITT, HANGBILD, R, MAX_STUFE, planetLicht });
let stufenFarben = false;
// ---------- Kacheln: Meshes, Worker, Streu-Kacheln → planet-kacheln.js ----------
const kachel = createPlanetKacheln({
  scene, R, SEED, geo, MAX_STUFE, WALDERDE, WALDRAND, eingriffe, feld, wasserU, bodenMat, bodenTiefe, stufenMat,
  get planet() { return planet; }, get massiv() { return massiv; }, get voxel() { return voxel; }, get stollen() { return stollen; },
  get grasTeppich() { return grasTeppich; }, get stufenFarben() { return stufenFarben; },
});
const { z: kz, welt, fernU, fernMat, markenMat, markenMeshes, markenAktualisieren, bodenNetz, fussHoehe, dispatch, STREU_L, streuDa, betroffen } = kachel;
const natur = createNatur(scene, {
  istWeg: eingriffe.istWeg, renderer, bodenNetz, waldboden: WALDRAND.neu, kronenfilter: P.get('kronenfilter') !== 'alt', kronenprobe: WALDRAND.probe && WALDSTIL && P.get('kronen') !== 'alt',
  freihalten: TRAGEN || WASSERFAHRT || AUSBRUCH || HOFTEST || DAEMMER_AN || BERGAUF ? (x,y,z,art) => S.eimer?.frei(x,y,z,art) || S.zugwagen?.freiHalten(x,y,z,art) || S.ausbruch?.frei(x,y,z) || S.hofprobe?.frei(x,y,z) || S.daemmerwald?.frei(x,y,z,art) || S.bergFrei?.(x,y,z,art) : null,
  kleinerAtlas: navigator.maxTouchPoints > 0 || innerWidth < 700 || P.get('grafik') === 'Niedrig',
});

// ---------- Zeit, Wetter, Inventar, Aktionen ----------
const zw = createZeitWetter({ seed: SEED, zustand: stand?.zeit, startTag: startTag() });
if (JAHR_ZWANG != null) zw.uhr.setze({ tag: startTag() });   // ?jahr= gewinnt auch gegen den Spielstand
// Startwahl (J4): nur beim allerersten Öffnen (Standardstart, kein Spielstand, keine Probe/?test/?jahr/?neu). ?start=<jahreszeit> stellt nur den Starttag (ohne Spielstand).
{
  const sw = await import('./startwahl.js?v=abend1');
  const frei = ERSTE_STUNDE && !stand && !PILOT && !GRIFFPROBE && !KUESTEN_LICHT && !LICHTPROBE && !WALDRAND.probe && !['test', 'jahr', 'neu', 'start'].some((k) => P.has(k));
  if (!stand && P.get('start')) zw.uhr.setze({ tag: sw.startTagFuer(P.get('start')) });
  else if (frei) await new Promise((fertig) => sw.zeigeStartwahl({ zonen: KLIMAZONEN, beiWahl: ({ jahreszeit, region }) => {
    const tag = sw.startTagFuer(jahreszeit), ort = sw.ortFuer(region, Math.random, KLIMAZONEN);
    if (ort) { const q = new URLSearchParams(location.search); q.set('ort', ort); q.set('seed', String(SEED)); q.set('start', jahreszeit === 'zufall' ? ['fruehling', 'sommer', 'herbst', 'winter'][Math.floor(Math.random() * 4)] : jahreszeit); location.replace('?' + q); }
    else { zw.uhr.setze({ tag }); fertig(); }   // mit Region: Neuladen über den vorhandenen ?ort=zone-<key>-Weg
  } }));
}
const inventar = createInventar({ plaetze: 48, stapel: 999 });
if (stand?.inventar) inventar.lade(stand.inventar);
else if (!WILDSTART && !TRAGEN) for (const w of ['axt', 'schaufel', 'spitzhacke']) inventar.gib(w, 1);
let erw = null, speicherBereit = false;
// Erste Stunde: letzter sicherer Standort zu Fuß (Kamera, Blick, Aufwach-Platz) – übersteht Neuladen
let letzterOrt = ERSTE_STUNDE ? stand?.ort ?? null : null, ortBereit = false;
// Beim Speichern frisch lesen (App-Wechsel sichert sofort) – erst nach dem Wiederherstellen, sonst ginge der alte Standort verloren
function ortJetzt() {
  if (ortBereit && spieler.gehen && spieler.amBoden && !spieler.schwimmt && !erwWelt.dienste.ueberleben?.tot) letzterOrt = { cam: cam.toArray(), vorn: vorn.toArray(), heimat: heimat.toArray() };
  return letzterOrt ?? undefined;
}
// Daten erst liefern, wenn alle Teile stehen (sonst würde ein früher App-Wechsel halbe Stände sichern)
function spielstandDaten() {
  if (!speicherBereit) return null;
  return { gelaende: journal.export(), voxel: VOXEL_MODUS ? voxel.zustand() : stand?.voxel, inventar: inventar.zustand(), zeit: zw.zustand(), erw: erw?.zustand(), stunde: ersteStunde && { ...ersteStunde.zustand(), fluss: ns.flussBesucht?.toArray(), nass: ns.flussNass?.toArray() }, ort: ERSTE_STUNDE ? ortJetzt() : undefined };
}
const speichern = () => spielstand.merke();
// ---------- Voxel-Nahzone: Gruben, Tunnel – ausgelagert nach planet-gelaende.js (docs/plaene/ERDE-FUNDAMENT.md) ----------
let fleckT = 0, naturRaeumT = 0;   // Bildzähler für hoehleFleckenNah / hoehleNaturRaeumen (Hauptschleife)
const gelaende = createPlanetGelaende({
  planet, scene, voxelMat, stollenMat, VOXEL_MODUS, stand, P, SEED, R, natur, eingriffe, feld, journal, inventar, wasserU, betroffen, speichern, markenMeshes, markenAktualisieren,
  get cam() { return cam; },   // cam wird erst später angelegt
  get worker() { return kz.worker; },
  get wi() { return kz.wi; }, set wi(v) { kz.wi = v; },
  get strom() { return strom; },
  get grasTeppich() { return grasTeppich; },
  get kachelVersion() { return kz.kachelVersion; }, set kachelVersion(v) { kz.kachelVersion = v; },
});
const { voxel, stollen, loch, aktionen, feldGeaendert, hoehleFleckenNah, hoehleNaturRaeumen, stollenFlecken, verforme, verformeViele, ebne, fleckWarte } = gelaende;
// Gras-Teppich: Gras überall (GPU), liest Höhe/Menge aus einer Höhenkarte der gezeichneten Kacheln; Grabstellen bleiben frei
let lochAlt = -1;
const naturBlick = { dir: new THREE.Vector3(0, 0, 1), cos: 0 };
var grasTeppich = createGrasTeppich({ renderer, scene, camera, waldboden: WALDRAND.neu, loch: { uniforms: loch.uniforms, glsl: LOCH_GLSL } });

const strom = kachel.starte();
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
const orte = findeOrte({ geo, GITTER, R, planet });
// Goi 10.12.: Region auf dem Gelände OHNE Geländeformen suchen – sonst wandert der Dämmerwald (Seed 7) mitten auf den Spielstart.
const daemmerOrt = DAEMMER_AN || DAEMMERTEST ? findeDaemmerHain(
  createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, formen: false }),
  orte.wald.toArray(),
) : null;
const daemmerZentrum = daemmerOrt ? new THREE.Vector3(...daemmerOrt.mitte).multiplyScalar(R+planet.oberflaeche(...daemmerOrt.mitte,1)) : null;
const daemmerHimmel = new THREE.Color(0x788d89), daemmerLuft = new THREE.Color(0x7f9490);
const daemmerSonne = new THREE.Color(0xffc794);
function daemmerAnOrt(d,h) { return DAEMMER_AN ? daemmerFaktor(daemmerOrt?.mitte,d.x,d.y,d.z,R,h) : 0; }
function ladeDaemmerwald() {
  if (!DAEMMER_AN || !daemmerOrt || S.daemmerLaden) return;
  S.daemmerLaden = true;
  return import('./planet-daemmerwald.js').then(({ createPlanetDaemmerwald }) => {
    S.daemmerwald = createPlanetDaemmerwald(scene,daemmerOrt,planet,SEED);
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
const boden = (v) => { tmp.copy(v).normalize(); return Math.max(0, planet.oberflaeche(tmp.x, tmp.y, tmp.z, 0.5)); };

const { ORTE, BIOM_ORTE, setzeOrt } = createOrteWahl({
  cam, vorn, oben, boden, R, orte, geo, GITTER, sonneZu,
  get AUGE() { return AUGE; },   // steht erst weiter unten
  setzeGehen: (an) => setzeGehen(an),   // kommt erst weiter unten (planet-gehen.js)
  get planet() { return planet; }, get heimat() { return heimat; }, get taldemo() { return S.taldemo; },
  get neigung() { return neigung; }, set neigung(v) { neigung = v; },
  get auto() { return auto; }, set auto(v) { auto = v; },
  get hoflauf() { return S.hoflauf; }, set hoflauf(v) { S.hoflauf = v; },
  get waldrandMeter() { return S.waldrandMeter; }, set waldrandMeter(v) { S.waldrandMeter = v; },
});
let heimat = orte.kueste.clone().normalize();   // Aufwach-Platz nach dem Tod (letzter Sprung zu Fuß)
// ---------- Geh-Modus: Zustand hier, Physik (Schwerkraft, Springen, Schwimmen, Hindernisse) in planet-gehen.js ----------
const spieler = { gehen: false, fallV: 0, amBoden: false, schwimmt: false };
const AUGE = 1.7, GEH_TEMPO = 4.2;
function standHoehe(x,y,z,p) {
  const b=S.elemente?.basalt(x,y,z) || 0;
  if(b>0) return (p?.h ?? planet.hoehe(x,y,z,1))+b;
  return S.ausbruch?.stand(x,y,z,p) ?? fussHoehe(x,y,z,p);
}
const gehModul = createGehen({
  spieler, cam, oben, vorn, rechts, tmp, boden, natur, loch, stollen, VOXEL_MODUS, R, AUGE,
  fussHoehe: standHoehe,
  get planet() { return planet; },
  get erw() { return erw; },
  get erwWelt() { return erwWelt; },
  get turm() { return turmT.turm; },
  get hofprobe() { return S.hofprobe; },
  get daemmerwald() { return S.daemmerwald; },
  get taldemo() { return S.taldemo; }, set taldemo(v) { S.taldemo = v; },
  get hoflauf() { return S.hoflauf; }, set hoflauf(v) { S.hoflauf = v; },
  get auto() { return auto; }, set auto(v) { auto = v; },
  get neigung() { return neigung; }, set neigung(v) { neigung = v; },
  set landeAmp(v) { kamera.ka.landeAmp = v; }, set landeT(v) { kamera.ka.landeT = v; },
});
const { setzeGehen } = gehModul;

// ---------- Erweiterungen (Überleben, Bauen, Tiere, Herstellen): Vertrag in erweiterungen.js ----------
const anker = new THREE.Group();
scene.add(anker);
const rauch = createVulkanRauch(anker, { vulkane: geo.vulkane, planet, R });
const wolkenDecke = P.get('wolken') === 'aus' ? null : createWolken(scene, { R });
const { erwWelt, nahwelt, ui } = createErwWelt({
  scene, R, SEED, WILDSTART, anker, cam, oben, vorn, blick, inventar, zw, natur, eingriffe, spieler, boden, geo, GITTER, regionen, schatten, AUGE, melde, speichern,
  verforme, verformeViele, ebne, aktionen, journal, stollen: VOXEL_MODUS ? null : stollen, fussHoehe: standHoehe, setzeGehen,
  aufTurm: () => turmT.turmHeimat && sprungZumTurm(),   // Turm-Modul kommt weiter unten
  get planet() { return planet; }, get massiv() { return massiv; }, get heimat() { return heimat; }, get MENUE() { return MENUE; }, get daemmerwald() { return S.daemmerwald; },
});
S.elemente = erwWelt.dienste.elemente = createWeltElemente(erwWelt);
let nahStand = '';
// Erste Stunde / erste Nacht, gespeicherter Standort → planet-nacht.js
const nachtModul = createPlanetNacht({
  spieler, cam, oben, vorn, boden, R, stollen: VOXEL_MODUS ? null : stollen, zw, inventar, erwWelt, ersteStunde, ERSTE_STUNDE, ERSTNACHT, melde, speichern, sonneZu,
  setzeGehen: (an) => setzeGehen(an),   // kommt erst weiter unten (planet-gehen.js)
  get handfeuer() { return S.handfeuer; }, get heimat() { return heimat; }, get planet() { return planet; }, get AUGE() { return AUGE; }, get letzterOrt() { return letzterOrt; },
  get neigung() { return neigung; }, set neigung(v) { neigung = v; },
});
const { n: ns, nachtLage, nachtAktualisieren, stelleGespeichertenOrt } = nachtModul;
if (ELEMENTTEST) erwWelt.ohneStartgeschenke = true;   // Kein Saatgut-Hinweis vor dem Schlot
erw = createErweiterungen(erwWelt, stand?.erw);
nachtModul.richteKnopfEin();

if (WILDSTART && !(ERSTE_STUNDE && stand?.inventar)) inventar.leere();   // Startgeschenke weg – aber einen gespeicherten Rucksack behalten
nachtModul.ladeStunde(stand);
speicherBereit = true;
journal.onAenderung(speichern);   // Auch neue Eingriffsarten lösen eine gebündelte Sicherung aus.

// ---------- Aktionen zu Fuß (Blickstrahl, Nehmen/Graben/Bauen, Zeitraffer, Reset) → planet-aktionen.js ----------
const meldungEl = document.getElementById('meldung');
let meldungT = null;
function melde(text, gut = true) {
  meldungEl.textContent = text; meldungEl.style.opacity = 1; meldungEl.classList.toggle('schlecht', !gut);
  clearTimeout(meldungT); meldungT = setTimeout(() => { meldungEl.style.opacity = 0; }, 2200);
}
const aktionenHud = createPlanetAktionen({
  erwWelt,
  spieler, cam, blick, loch, natur, stollen, aktionen, inventar, zw, ns, spielstand, melde, speichern, nachtAktualisieren, VOXEL_MODUS, TALDEMO, PILOT: PILOT || ELEMENTTEST,
  get erw() { return erw; }, get clutterTasche() { return S.clutterTasche; }, get handfeuer() { return S.handfeuer; },
  set speicherBereit(v) { speicherBereit = v; },
});
const { h: ah, inventarText, zielAnzeigen } = aktionenHud;

// ---------- Menü: auf/zu, Größe, Info-Box (alles gespeichert) ----------
const { M: MENUE, zeigen: menueZeigen, sichern: menueSichern } = createPlanetMenue({ P, storage: ELEMENTTEST || GRIFFPROBE || WALDRAND.probe || PILOT ? null : undefined });
const bildzeiten = P.get('messung') === '1' ? createPlanetMessung() : null;
if (bildzeiten) document.addEventListener('visibilitychange', bildzeiten.pausieren);
if (P.get('debug') || bildzeiten) window.__erde = { get eimer(){return S.eimer;}, get zugwagen(){return S.zugwagen;}, get karren(){return S.karren;}, get elemente(){return S.elemente;}, get ausbruch(){return S.ausbruch;}, ui, gelaende, journal, natur, erweiterung: (n) => erw?.module.find((m) => m.name === n) ?? null, renderer, scene, grasTeppich, schatten, zw, camera, cam, blick, regionen, nahwelt, get loseDinge() { return erw?.module.find((m) => m.name === 'loseDinge') ?? null; }, get kacheln() { return info; }, get dispatch() { return { ...dispatch.bericht(), aktiv: kz.worker.reduce((n,w)=>n+w.offen.size,0), worker:kz.worker.length }; }, get hofprobe() { return S.hofprobe; }, get daemmerwald() { return S.daemmerwald?.info ?? null; },
  hofBlick: wert => { if (Number.isFinite(wert)) { S.hoflauf = null; hofBlick(wert); } },
  get hangbild() { return wasserU.uHangBild?.value === 1; }, schalteHangbild(neu,bedeckt) {
    if (!HANGAUSSCHNITT) return;
    wasserU.uHangBild.value = neu ? 1 : 0;
    zw.wetter.setze(bedeckt ? 'bewoelkt' : 'klar',true);
  }, get handfeuer() { return S.handfeuer?.info; }, get clutter() { return S.wildgrundClutter && { ...S.wildgrundClutter.info, tasche: S.clutterTasche?.info }; }, get gebirgspilot() { return S.gebirgspilot; }, get berghoehle() { return S.berghoehle && { ...S.berghoehle, marke: S.hoehlenpfad.ziel, amEingang: S.hoehlenpfad.erreicht, aktiv: stollen.mundAktivBei(S.berghoehle.hoehle.eingang), betreten: S.hoehleBetreten }; }, get bergauf() { return S.bergauf && { ...S.bergauf, marken: S.bergpfad.ziel, erreicht: S.bergpfad.erreicht }; }, get flusskehre() { return S.flusskehre; }, get ersteNacht() { return ns.nachtProbe ? { status: ns.nachtProbe.status, wartet: ns.nachtProbe.wartet, lage: nachtLage() } : null; }, get wildstart() { return WILDSTART ? { funde: S.wildstartFunde, inventar: inventar.zustand() } : null; },
  get messwerte() { return bildzeiten?.bericht(); }, schalteWalderde(an) { if (WALDERDE) wasserU.uWalderde.value = an ? 1 : 0; }, get waldrand() { return { meter: S.waldrandMeter, gefunden: !!S.waldrandRoute, aktiv: S.waldrandLaeuft, neu: WALDRAND.neu }; }, get lichtwerte() { return { neu: LICHTSTIL, sonne: sonne.intensity, himmel: himmelLicht.intensity, schatten: sonne.shadow.intensity }; },
  // Durchlauf-Test der ersten Stunde (tools/durchlauf-erste-stunde.mjs): Lage lesen und gezielt setzen
  inventar, orte, planet, get stunde() { return erwWelt.dienste.ersteStunde ?? null; }, get stundeZustand() { return ersteStunde?.zustand() ?? null; },
  get spieler() { return { gehen: spieler.gehen, amBoden: spieler.amBoden, schwimmt: spieler.schwimmt, tot: !!erwWelt.dienste.ueberleben?.tot, oben: oben.toArray(), vorn: vorn.toArray(), heimat: heimat.toArray(), wasser: erwWelt.dienste.wasserAmSpieler ?? null, flussAnstieg: erwWelt.dienste.flussAnstieg ?? 0 }; },
  springe(richtung, blickRichtung) { return stelleGespeichertenOrt({ cam: richtung, vorn: blickRichtung }); },
  sichere: () => spielstand.jetzt() };
// Hilfe-Text nur am Anfang
setTimeout(() => { const h = document.getElementById('hilfe'); if (h) h.style.transition = 'opacity 1s', h.style.opacity = 0; }, 12000);

// ---------- Grafik: Stufen + einzelne Regler (Handy: Mittel) → planet-grafik.js ----------
// Bildrate-Ziel: Auflösung passt sich an (leistung.js); „Auflösung“ im Grafik-Fenster ist die schärfste erlaubte Stufe
if (MENUE.fps == null) MENUE.fps = true;
const aufl = createAutoAufloesung({ renderer, ziel: P.get('ziel') ? (isNaN(+P.get('ziel')) ? P.get('ziel') : +P.get('ziel')) : MENUE.ziel ?? 60 });   // Standard 60 fps: „max“ = Bildschirmtakt (165 Hz) ist auf Handys unerreichbar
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

// ---------- Steuerung → planet-eingabe.js ----------
const eingabe = createPlanetEingabe({
  canvas: renderer.domElement, joyEl: document.getElementById('joy'), knopfEl: document.getElementById('knob'),
  hochEl: document.getElementById('hoch'), runterEl: document.getElementById('runter'),
  drehe: (gier, nick) => drehe(gier, nick), beiEingriff: () => { auto = null; },
});
const { tasten, stick } = eingabe;
function drehe(gier, nick) {
  if (gier || nick) { S.taldemo?.pause(); S.hoflauf = null; S.waldrandMeter = null; }
  oben.copy(cam).normalize();
  vorn.applyAxisAngle(oben, gier);
  neigung = THREE.MathUtils.clamp(neigung + nick, -1.55, 1.55);
}
const tempoEl = document.getElementById('tempo');

// ---------- Orbit-Test: automatisch vom All zum Boden und zurück ----------
let auto = null;
const steuerung = createPlanetSteuerung({
  R, cam, boden, welt, fernMat, markenMat, stufenMat, bodenMat, MENUE, menueZeigen, setzeOrt,
  sprungZumTurm: () => sprungZumTurm(), sprungZumTurmfuss: () => sprungZumTurmfuss(),   // Turm-Modul kommt weiter unten
  setzeGehen: (an) => setzeGehen(an),   // kommt erst weiter unten (planet-gehen.js)
  get auto() { return auto; }, set auto(v) { auto = v; },
  get stufenFarben() { return stufenFarben; }, set stufenFarben(v) { stufenFarben = v; },
});
const { sv, sichtPanel, sichtMessung } = steuerung;

// ---------- Start auf dem prozeduralen Planeten und Orientierung beim Gehen ----------
const turmModul = createPlanetTurm({
  R, SEED, orte, BIOM_ORTE, boden, anker, spieler, cam, oben, vorn, melde, sonneZu,
  setzeGehen: (an) => setzeGehen(an),   // kommt erst weiter unten (planet-gehen.js)
  get planet() { return planet; }, get heimat() { return heimat; }, get AUGE() { return AUGE; },
  get neigung() { return neigung; }, set neigung(v) { neigung = v; },
});
const { t: turmT, landeAufPlanet, sprungZumTurm, sprungZumTurmfuss } = turmModul;

const minikarte = createPlanetMinikarte({ container: document.getElementById('minikarte'), planet });
function aktualisiereMinikarte(jetzt) {
  minikarte.update({ sichtbar: spieler.gehen, oben, vorn, jetzt, version: feld.version + eingriffe.version });
}

// ---------- Messfahrt (Benchmark) → planet-messlauf.js ----------
const messlauf = createPlanetMesslauf({
  renderer, cam, vorn, R, spieler, zw, tempoEl, aufl, grafikWahl, boden, landeAufPlanet,
  setzeGehen: (an) => setzeGehen(an),   // kommt erst weiter unten (planet-gehen.js)
  get heimat() { return heimat; }, get neigung() { return neigung; }, set neigung(v) { neigung = v; },
  get auto() { return auto; }, set auto(v) { auto = v; },
});
const { mess } = messlauf;
let profil = TALDEMO && P.get("last") === "horde" && !P.has("mess") ? erstelleTalprofil(SEED) : null;

// ---------- Schleife ----------
const hud = createPlanetHud({
  R, SEED, MAX_STUFE, geo, geoMs, renderer, spieler, cam, oben, vorn, rechts, aktionen, natur, streuDa, kz, aufl, mess, schatten, zw, ns, ah,
  inventarText, erwWelt, MENUE, FLUSSKEHRE, bildzeiten, daemmerAnOrt,
  get planet() { return planet; }, get erw() { return erw; }, get flusskehre() { return S.flusskehre; },
  get flussZiel() { return S.flussZiel; }, set flussZiel(v) { S.flussZiel = v; },
});
const { klimaHier } = hud;
const nullPunkt = new THREE.Vector3();
const kamera = createPlanetKamera({
  camera, spieler, MENUE, erwWelt, cam, oben, blick, rechts, tmp, loch, stollen, VOXEL_MODUS, R, GEH_TEMPO,
  get planet() { return planet; }, get auto() { return auto; },
});
const grau = new THREE.Color(), abend = new THREE.Color(1, 0.55, 0.3);
const blau = new THREE.Color(0x8fbfea), nacht = new THREE.Color(0x0a1020), schwarz = new THREE.Color(0x01030a), himmel = new THREE.Color();
let cpuMs = 0;   // Hauptthread-Zeit je Bild (geglättet) – fürs Info-Feld: CPU- oder grafikgebunden?
let alt = performance.now(), fpsT = 0, fpsN = 0, fps = 0, info = { angezeigt: 0, gebaut: 0, laufend: 0, offen: 0 };
let unterTageZuletzt = false;
let geladen = false, tempoAnzeige = 0;
const ladeEl = document.getElementById('load');
let ladeBeginn, ladeFortschritt, ladeKacheln = -1;
const diagnose = bugreport(() => ({
  renderer, spieler, oben, cam, blick, info, natur, grasTeppich, zw, fps, cpuMs, aufl,
  physik: erwWelt.dienste.physik?.info, leben: erwWelt.dienste.ueberleben,
  ort: hud.ort, tempo: tempoAnzeige, worker: kz.worker.length, radius: R,
  grafik: grafikWahl, seed: SEED, person: MENUE.person,
  weite: cam.length() - R - boden(cam) < 4000 ? sv.sichtweite : 0
}));

function bild() {
  const jetzt = performance.now(), dtMs = jetzt - alt, dt = Math.min(0.1, dtMs / 1000);
  alt = jetzt;
  if (geladen && bildzeiten && !document.hidden && (!HOFFLUG || (S.hofFliegt && S.hoflauf !== null)) && (!WALDRAND.gang || (S.waldrandLaeuft && S.waldrandMeter !== null))) bildzeiten.bild(jetzt);
  aufl.bild(geladen ? dtMs : 0, unterTageZuletzt);   // Bildrate-Ziel: Auflösung anpassen (erst, wenn die Welt steht)
  fpsT += dtMs / 1000; fpsN++; if (fpsT > 0.5) { fps = fpsN / fpsT; fpsT = 0; fpsN = 0; }

  S.karren?.update(dt,geladen,dtMs);
  oben.copy(cam).normalize();
  const grund = boden(cam);
  let hoeheBoden = cam.length() - R - grund;

  // Bewegung
  vorn.projectOnPlane(oben).normalize();
  blick.copy(vorn).multiplyScalar(Math.cos(neigung)).addScaledVector(oben, Math.sin(neigung));
  rechts.crossVectors(vorn, oben).normalize();
  const imWasser = spieler.gehen && !spieler.schwimmt ? erwWelt.dienste.wasserAmSpieler : null;   // Furt: langsamer + Abdrift (fluss-furt.js)
  const tempo = spieler.gehen ? GEH_TEMPO * (spieler.schwimmt ? 0.45 : imWasser?.furt.tempo ?? erwWelt.dienste.biomreise?.tempo ?? 1) * 2 ** (+tempoEl.value) : Math.max(3, hoeheBoden * 1.2) * 2 ** (+tempoEl.value);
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
  if (S.karren) vor = seit = hoch = 0;
  if (vor || seit || hoch) { auto = null; S.taldemo?.pause(); S.hoflauf = null; S.waldrandMeter = null; }
  const altPos = cam.clone();
  const fallVAnfang = spieler.fallV, warAmBoden = spieler.amBoden;
  let kleben = 0;   // Bergab-Klebedistanz (m): >0 nur, wenn man zu Fuß am Boden lief und nicht springt
  if (spieler.gehen) {
    const gang = { vor, seit, hoch, tempo, imWasser, tempoFaktor: 2 ** (+tempoEl.value) };
    if (S.eimer) {
      gang.tempo = tempo * S.eimer.tempo / GEH_TEMPO;
      S.eimer.bewegung(gang);
      if (erwWelt.dienste.ueberleben.tot) gang.vor = gang.seit = gang.hoch = 0;
    }
    S.zugwagen?.bewegung(dt, gang);
    kleben = gehModul.zuFuss(dt, gang);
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
  if (geladen) S.taldemo?.flug(dt);
  probenLauf(dt, jetzt, geladen, info);
  S.zugwagen?.folge(dt);
  const { hoeheBoden: hoeheNeu, g2, unterTage } = gehModul.halteAmBoden(dt, { altPos, kleben, fallVAnfang, warAmBoden });
  unterTageZuletzt = unterTage;
  hoeheBoden = hoeheNeu;
  tempoAnzeige = THREE.MathUtils.lerp(tempoAnzeige, cam.distanceTo(altPos) / Math.max(dt, 1e-3), 0.1);

  // Die manuelle Grenze gilt beim Erkunden, der Orbit nutzt immer den natürlichen Horizont.
  const effektiveWeite = hoeheBoden < 4000 ? sv.sichtweite : 0;
  const fernEbene = effektiveWeite || STANDARD_FERNE;
  const sichtSignatur = `${effektiveWeite}/${effektiveWeite ? camera.aspect : 0}`;
  if (camera.far !== fernEbene) {
    camera.far = fernEbene;
    camera.updateProjectionMatrix();
    sterne.scale.setScalar(effektiveWeite ? fernEbene / 6e8 : 1);
  }

  const wk = kachel.waehle({ dt, dtMs, jetzt, hoeheBoden, g2, effektiveWeite, fernEbene, sichtSignatur, geladen, info, cam, oben, tmp, camera, naturBlick, G_OPT, natur, stufenFarben });
  info = wk.info;
  const naturAn = wk.naturAn;
  // Die Startzeit der Kacheln beginnt nach Geologie und Aufbau. Solange
  // die Ladetafel deckt, entfällt das Zeichnen des lückenhaften Geländes.
  if (!geladen) {
    ladeBeginn ??= jetzt;
    // Solange die Kacheln eintreffen, das schnelle Startbudget behalten.
    // Sonst bremst das Zeichnen einer halben Welt den restlichen Aufbau aus.
    if (info.angezeigt > ladeKacheln) {
      ladeKacheln = info.angezeigt;
      ladeFortschritt = jetzt;
    }
    const bereit = info.angezeigt > 0 && !info.offen && !info.laufend && !info.eingang;
    const baut = jetzt - ladeFortschritt < (ELEMENTTEST ? 18000 : 8000);
    if (!bereit && baut && jetzt - ladeBeginn < 40000) {
      ladeEl.querySelector('i').textContent = info.angezeigt ? 'Landschaft · ' + info.angezeigt : 'Gelände entsteht …';
      camera.up.copy(oben);
      camera.lookAt(blick);
      requestAnimationFrame(bild);
      return;
    }
  }
// Bei gemischtem Browser-Cache darf ein fehlender Atlas-Schritt die Bewegungsschleife nicht beenden.
if (geladen && info.angezeigt > 0 && naturAn) natur.fernAtlasSchritt?.();
natur.update(cam, naturAn ? streuDa : [], jetzt / 1000, naturAn, hoeheBoden, naturBlick);
S.wildgrundClutter?.update(cam,naturAn);
S.clutterTasche?.update(cam,naturAn,jetzt / 1000);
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
    if (m.userData.fernwald) sichteFernpunkte(m.userData.fernwald, m.position, fernU.uLodPixel.value, WALD_UEBERGANG * G_OPT.natur);
    const r = 120 + (m.geometry.boundingSphere?.radius ?? 0);
    if (m.position.lengthSq() < r * r) { nahZeichen = (nahZeichen + Math.imul(m.id, 2654435761)) >>> 0; nahN++; }
  }
  atmo.position.set(-cam.x, -cam.y, -cam.z);
  anker.position.set(-cam.x, -cam.y, -cam.z);
  S.hofprobe?.aktualisieren(cam);
  if (!S.daemmerLaden && daemmerZentrum && cam.distanceToSquared(daemmerZentrum) < (DAEMMER_FERN+235)**2) ladeDaemmerwald();
  S.daemmerwald?.update(cam);
  probenBerg(dt, geladen);
  const lochZahl = VOXEL_MODUS ? voxel.uniforms.uLochN.value : stollen.mundVersion;
  if (lochZahl !== lochAlt) { lochAlt = lochZahl; grasTeppich.neu(); }   // neue Grabstelle → Gras dort weg
  grasTeppich.update(dt, cam, { an: naturAn, aus: THREE.MathUtils.smoothstep(hoeheBoden, 45, 90), zeit: jetzt / 1000, wind: 0.25 + 1.1 * zw.wetter.wind, windRicht: zw.windWelt });
  S.griffprobe?.update(dt);
  S.handfeuer?.update(dt);
  const nahJetzt = `${bodenNetz.stand}/${feld.version}/${eingriffe.version}`;   // Gelände anders → Höhen-Zwischenspeicher der Nahwelt leeren
  if (nahJetzt !== nahStand) { nahStand = nahJetzt; nahwelt.invalidiere(); }
  erw.update(dt);
  S.zugwagen?.bild(dt);
  S.eimer?.bild(dt);
  S.taldemo?.update(dt, renderer.domElement.height);
  kamera.update(dt, tempoAnzeige);

  // Zeit & Wetter (Klima vom Ort, alle 0,3 s erneuert)
  zw.update(dt, oben, klimaHier);
  setzeJahr(zw.uhr.jahresAnteil);
  nachtAktualisieren();
  SONNE.copy(S.kuestenSonne ?? zw.sonne);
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
  aktualisiereDunst({ fog: scene.fog, himmel, hs, tag, raum, hoehe: hoeheBoden, W, R, camera, oben, hMeer: ueberMeer });
  // Auch bei klarem Wetter trennen Aerosole die Bergketten. In der Höhe dünnt die Luft aus.
  // G3: dichter (5300 → 2600 m), damit Nah (< 300 m klar), Mitte (1–3 km) und Ferne (> 5 km) als Ebenen lesbar werden.
  const talDunst = 1 / (2600 + Math.max(0, ueberMeer) * 3.0);
  scene.fog.density = (scene.fog.density + (talDunst + (S.kuestenSonne ? kuestenDunst(ueberMeer) : 0)) * (1 - raum)) * G_OPT.dunst;
  // K5 Stimmung der Klimazone (klimazonen.js): Dunstfarbe/-dichte und Sonnenwärme, weich übergeblendet, nur nah am Boden
  zonenStimmung(dt, oben, hoeheBoden);
  if (stimmung.w > 0.01) {
    const k = stimmung.w * (1 - raum) * (1 - THREE.MathUtils.smoothstep(hoeheBoden, 150, 900));
    scene.fog.color.lerp(stimmung.farbe, 0.45 * k * tag);
    scene.fog.density = Math.max(scene.fog.density * 0.4, scene.fog.density + (stimmung.dichte - 1) * k / 900);   // additiv: Nebelwald ~1/150 m
  }
  if (daemmer > 0) {
    scene.fog.color.lerp(daemmerLuft, daemmer * (tag * 0.58));
    scene.fog.density += daemmer * 0.0025 * G_OPT.dunst;
  }
  // Sonne: im Spiel aus der Uhr, im Küstenvergleich aus derselben festen Kamerabasis.
  sonne.intensity = 2.4 * THREE.MathUtils.smoothstep(hs, -0.03, 0.12) * (1 - 0.7 * wolken) + blitz * 2;
  sonne.color.setRGB(1, 0.95, 0.86).lerp(abend, (1 - THREE.MathUtils.smoothstep(hs, 0.02, 0.3)) * 0.8);
  if (S.kuestenSonne) sonne.color.lerp(abend, 0.19);
  if (licht) {
    sonne.intensity = licht.sonne + blitz * 2;
    sonne.color.copy(sonnenWeiss).lerp(sonnenWarm, licht.warm);
  }
  if (licht && stimmung.w > 0.01) sonne.color.lerp(sonnenWarm, 0.16 * stimmung.waerme * stimmung.w * (1 - raum));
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
  if (licht) himmelLicht.groundColor.lerp(BODEN_REFLEX, 0.85 * licht.reflex);   // G1: Bodenreflex
  const fuellLicht = S.kuestenSonne ? 0.45 : 0.5;
  himmelLicht.intensity = 0.12 + (fuellLicht * tag * (1 - 0.3 * wolken) + blitz) * (1 - raum);
  if (licht) {
    // Kühle Himmelsseite neben warmer Sonne, unter dichter Wolkendecke neutrales Streulicht.
    himmelLicht.color.lerp(luftBlau, 0.3 * tag * (1 - licht.decke)).lerp(wolkenGrau, 0.63 * tag * licht.decke);   // K5: 0.42 → 0.3, weniger kalt
    himmelLicht.intensity = licht.himmel + blitz * (1 - raum);
  }
  himmelLicht.intensity *= 1 - 0.45 * daemmer;
  wasserU.uFuell.value = licht?.wasserFuell ?? (0.05 + 0.3 * tag * (1 - 0.3 * wolken));
  // Schatten nur nah am Boden und wenn die Sonne scheint; Wolken machen sie weich/blass
  const schattenStaerke = licht?.schatten ?? (0.85 * (1 - 0.75 * wolken));
  const schattenAn = G_OPT.schatten > 0 && hoeheBoden < 300 && hs > -0.03 && (!licht || schattenStaerke > 0.001) && !stufenFarben;
  schatten.update(cam, SONNE, schattenAn, `${feld.version}/${eingriffe.version}/${nahZeichen}:${nahN}/${natur.info.anzahl}/${natur.info.dreiecke}/${erwWelt.dienste.bau?.version ?? 0}/${S.hofprobe?.signatur ?? 0}/${S.daemmerwald?.signatur ?? 0}`,
    schattenStaerke);
  // Bergschatten (bis 1,6 km): solange die Sonne über dem Horizont steht und man nicht hoch im Himmel ist
  const fernSchatten = licht?.fernSchatten ?? (0.8 * (1 - 0.75 * wolken) * THREE.MathUtils.smoothstep(hs, 0, 0.06));
  fern.update(dt, cam, SONNE, G_OPT.fern > 0 && hs > 0 && hoeheBoden < 4000 && (!licht || fernSchatten > 0.001) && !stufenFarben,
    fernSchatten, bodenNetz.stand);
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
  S.elemente.update(dt,fernU.uPixel.value);
  S.elementLeiste?.(dt);
  S.ausbruch?.update(dt, fernU.uPixel.value, geladen);
  rauch.update(dt, zw.windWelt, fernU.uPixel.value, fernU.uLicht.value);
  wolkenDecke?.update(dt, { cam, wetter: W, windWelt: zw.windWelt, sonne: SONNE, tag, licht: fernU.uLicht.value, himmel, raum });
  renderer.info.reset();
  mess.vorRender();
  renderer.render(scene, camera);
  const rendert = renderer.info.render;
  mess.nachRender(dtMs, rendert);
  if (profil && geladen && S.taldemo && profil(S.taldemo, dtMs, rendert, aufl.pixel)) profil = null;
  if (!sichtPanel.hidden && MENUE.auf === false && jetzt - sv.sichtMesszeit >= 300) {
    sv.sichtMesszeit = jetzt;
    const bereit = kz.kachelSicht === sichtSignatur && info.laufend + info.offen === 0;
    sichtMessung.textContent = [
      `${fps.toFixed(0)} FPS · ${rendert.calls} Draw Calls · ${rendert.triangles.toLocaleString('de-DE')} Dreiecke`,
      `${info.angezeigt} Geländekacheln · ${aufl.pixel.toFixed(2)}× Auflösung`,
      bereit ? (effektiveWeite === sv.sichtweite ? 'Gelände bereit' : 'Orbit · automatische Sichtweite') : 'Gelände lädt …',
    ].join('\n');
  }
  messlauf.autostart(jetzt, geladen);   // ?mess=1: 2,5 s nach dem Laden starten
  fern.nachRender();
  zw.zeichne(renderer, camera);
  aktualisiereMinikarte(jetzt);
  zielAnzeigen();

  if (!document.hidden) diagnose.bild(jetzt);
  if (!geladen) { geladen = true; ladeEl.remove(); if (!WALDRAND.gang) bildzeiten?.bereit(jetzt); }

  hud.bild(jetzt, dt, { geladen, hoeheBoden, g2, ueberMeer, tempoAnzeige, info, fps, cpuMs });
  cpuMs += (performance.now() - jetzt - cpuMs) * 0.05;
  requestAnimationFrame(bild);
}

const { hofBlick, waldrandBlick, lauf: probenLauf, berg: probenBerg } = createPlanetProben({
  S, cam, vorn, oben, R, AUGE, spieler, fussHoehe, stollen, bildzeiten, melde, streuDa, WALDRAND_METER,
  get planet() { return planet; }, get neigung() { return neigung; }, set neigung(v) { neigung = v; },
});
// Startorte, Testszenen und Zauberwerkstatt: ausgelagert nach planet-startorte.js (veränderliche let-Variablen gehen als Zugriffsfunktionen hinein)
await richteStartEin(Object.defineProperties(S, Object.getOwnPropertyDescriptors({
  AUGE, BERGAUF, BERGHOEHLE, CLUTTER, DAEMMERTEST, ERSTE_STUNDE, ERSTNACHT, FEUERHAND, FLUSSKEHRE, FLUSSRAST, GEBIRGSPILOT, GITTER, GRATBLICK, GRIFFPROBE, HANGAUSSCHNITT, HOFFLUG, HOFTEST, KUESTEN_LICHT, LICHTPROBE, MENUE, P, R, SEED, STREU_L, TALDEMO, VOXEL_MODUS, WALDRAND, WILDSTART, anker, betroffen, blick, boden, cam, daemmerOrt, eingriffe, erwWelt, feld, fussHoehe, geo, grasTeppich, inventar, ladeDaemmerwald, ladeText, landeAufPlanet, loch, melde, menueZeigen, natur, oben, orte, scene, setzeGehen, setzeOrt, sonneZu, speichern, sprungZumTurm, stand, stelleGespeichertenOrt, stollen, streuDa, strom, voxel, vorn, zw, hofBlick, waldrandBlick,
  verforme,
  get planet() { return planet; }, set planet(v) { planet = v; },
  get massiv() { return massiv; }, set massiv(v) { massiv = v; },
  get worker() { return kz.worker; }, set worker(v) { kz.worker = v; },
  get heimat() { return heimat; }, set heimat(v) { heimat = v; },
  get gehen() { return spieler.gehen; }, set gehen(v) { spieler.gehen = v; },
  get schwimmt() { return spieler.schwimmt; }, set schwimmt(v) { spieler.schwimmt = v; },
  get amBoden() { return spieler.amBoden; }, set amBoden(v) { spieler.amBoden = v; },
  get auto() { return auto; }, set auto(v) { auto = v; },
  get neigung() { return neigung; }, set neigung(v) { neigung = v; },
  get nachtHerkunft() { return ns.nachtHerkunft; }, set nachtHerkunft(v) { ns.nachtHerkunft = v; },
  get letzterOrt() { return letzterOrt; }, set letzterOrt(v) { letzterOrt = v; },
  get ortBereit() { return ortBereit; }, set ortBereit(v) { ortBereit = v; },
})));
// Der Wagen gehört zum normalen Gehmodus. Nur die Übungsfahrt setzt einen eigenen Startpunkt.
async function stelleWagen(ort) {
  const { createWeltwagen } = await import('./karren-welt.js');
  S.zugwagen = createWeltwagen({ welt: erwWelt, ort, menue: MENUE, klang: erw.module.find(m => m.name === 'klang') });
}
document.getElementById('bWasserfahrt').href = '?ort=wasserfahrt&seed=' + SEED + '&r=' + R / 1000;
const bWagen = document.getElementById('bZugwagen');
bWagen.hidden = ELEMENTTEST || GRIFFPROBE;
bWagen.onclick = async () => {
  MENUE.auf = false;
  menueZeigen();
  if (S.zugwagen) {
    if (S.zugwagen.zug || S.zugwagen.pumpt) melde('Erst den Wagen abstellen');
    else S.zugwagen.holen();
  } else {
    bWagen.disabled = true;
    try { await stelleWagen(null); } finally { bWagen.disabled = false; }
  }
};
document.getElementById('bTragen').href = '?ort=hardcore&seed=' + SEED + '&r=' + R / 1000;
if (TRAGEN) {
  const { findeLager } = await import('./eimer-ort.js');
  const ort = findeLager({ planet, R, orte });
  if (ort && erwWelt.dienste.ueberleben) {
    oben.copy(ort.start);
    vorn.copy(ort.vor);
    cam.copy(oben).multiplyScalar(R + boden(oben) + AUGE);
    heimat.copy(oben);
    setzeGehen(true);
    spieler.amBoden = true;
    neigung = -.19;
    auto = null;
    zw.stelleOrtszeit(oben.toArray(), 15);
    zw.wetter.setze('heiter', true);
    zw.tempo = 1.5;
    MENUE.auf = false;
    menueZeigen();
    const { createTragwasser } = await import('./eimer.js');
    S.eimer = createTragwasser(erwWelt,ort,MENUE,erw.module.find(m=>m.name==='klang'));
  } else {
    const link = document.getElementById('bTragen');
    link.textContent = 'Kein Lager gefunden · Mit Seed 7 starten';
    link.href = '?ort=hardcore&seed=7';
    MENUE.auf=true;
    menueZeigen();
  }
}
if (WASSERFAHRT) {
  const freiLink = document.getElementById('bWagenFrei');
  freiLink.href = '?ort=wald&test=1&seed=' + SEED + '&r=' + R / 1000;
  freiLink.hidden = false;
  const { findeWasserfahrt } = await import('./karren-ufer.js');
  const ort = findeWasserfahrt({ planet, orte, R });
  if (ort) {
    vorn.copy(ort.vor);
    cam.copy(ort.start).multiplyScalar(R + ort.hoehe).addScaledVector(vorn, 2.45);
    oben.copy(cam).normalize();
    cam.setLength(R + boden(oben) + AUGE);
    heimat.copy(oben);
    setzeGehen(true);
    spieler.amBoden = true;
    neigung = -.24;
    auto = null;
    zw.stelleOrtszeit(oben.toArray(), Number(P.get('uhr') || 14.4));
    zw.wetter.setze(P.get('wetter') || 'heiter', true);
    MENUE.auf = false;
    menueZeigen();
    await stelleWagen(ort);
  } else melde('Kein geeigneter Uferweg. Anderen Seed wählen.');
}
const karrenLink = document.getElementById('bKarren');
if (karrenLink) karrenLink.href = '?ort=karren&seed=' + SEED + '&r=' + R / 1000;
if (KARREN) {
  const { createKarren } = await import('./karren.js');
  S.karren = createKarren({ canvas: renderer.domElement, klang: erw.module.find(m => m.name === 'klang'), R, cam, oben, vorn, planet, zw, SEED, anker, P, geo, orte, setzeOrt, melde, setzeGehen,
    MENUE, menueZeigen, set neigung(v) { neigung = v; }, set auto(v) { auto = v; } });
}
const vulkanLink = document.getElementById('bAusbruch');
if (vulkanLink) vulkanLink.href = '?ort=ausbruch&seed=' + SEED + '&r=' + R / 1000;
if (AUSBRUCH) {
  const { createAusbruch } = await import('./ausbruch.js?v=elm1');
  S.ausbruch = erwWelt.dienste.ausbruch = createAusbruch({ R, cam, spieler, erwWelt, oben, vorn, planet, zw, SEED, anker, P, geo, orte, setzeOrt, melde, setzeGehen, MENUE, menueZeigen, verformeViele, set neigung(v) { neigung = v; }, set auto(v) { auto = v; } });
}
if (ELEMENTE) kuestenBlick({ R,cam,oben,vorn,planet,zw,geo,orte,setzeGehen,setzeOrt,
  set neigung(v){neigung=v;}, set auto(v){auto=v;} });
S.elementLeiste = elementLeiste({ elemente:S.elemente,ausbruch:S.ausbruch,planet,zw,probe:ELEMENTE,MENUE,menueZeigen,
  get taldemo(){return S.taldemo;} });
aktualisiereMinikarte(performance.now());
requestAnimationFrame(bild);
