// Natur am Boden: zeigt die gestreute Natur (natur-streu) als InstancedMesh – eine Gruppe je Art/Variante.
// Quellen: engine/models/natur – naturfundus, landschaftsgruppen, fundmodelle, natur-assets
// und engine/models/natur (natur-assets, echte Größen, Wind-Attribut). Bäume/Felsen/Büsche werfen Schatten.
// Bäume belegen genau eine Detailstufe, bis hin zum Impostor im Fernbereich.
// Wind wie engine/render/natur-material, aber für die Kugel: Windrichtung je Instanz in die Tangentialebene gelegt,
// Phase aus der echten Weltlage (wackelt nicht beim Laufen). Kleines blendet am Rand weich aus (schrumpft) statt zu ploppen.
// Floating Origin: Instanzen relativ zu einem Anker; der Anker springt bei jedem Neuaufbau zur Kamera.
import { MARKEN_BLENDE, MARKEN_INDEX, STREU_FERN, ZIEL_HOEHE } from './waldmassstab.js';
export { ZIEL_HOEHE } from './waldmassstab.js';
import * as THREE from 'three';
import { aktiviereNaturOberflaeche } from '../../../engine/render/natur-oberflaeche.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueNaturAsset } from '../../../engine/models/natur/naturfundus.js';
import { baueGruppe } from '../../../engine/models/natur/landschaftsgruppen.js';
import { baueFundmodell } from '../../../engine/models/natur/fundmodelle.js';
import { createAssetCache } from '../../../engine/models/natur/natur-assets.js';
import { baueAstbaum, baueAstbaumFern, kannAstbaum } from '../../../engine/models/natur/astbaum.js';
import { createBaumImpostor } from '../../../engine/render/baum-impostor.js?v=20261212-umriss';
import { uJahr, PHAENOLOGIE_GLSL, jzArt } from './jahreszeit.js';   // J2: Fotos folgen der Jahreszeit
import { UEBER_ZONE_VERT_KOPF, UEBER_FRAG_KOPF, UEBER_FRAG, ueberZone } from '../../../engine/render/ueberblenden.js';
import { STREU_ARTEN, STRIDE } from './natur-streu.js?v=20261211-j0';
import { kugelZuWuerfel } from './boden-netz.js';
import { bildPxProMeter, sichtgroessenStufe } from '../../../engine/render/sichtgroessen-lod.js';
import { planeLodBudget } from '../../../engine/render/lod-budget.js?v=20261211-k2';
import { baueWildgrundPalme } from './wald-palme.js';
import { waldAusblendMitte, waldDeckung, waldStufe } from './wald-lod.js';
import { NAH_AUS, WALD_BAUMWERK, WALD_ZONEN_BAEUME, waldBaumBasis, waldBaumSchnee, baueWaldBaum, waldBaumMaterial, waldBaumAufraeumen, waldBaumSchritt, waldBaumFertig, jzUniforms, JZ_VERT_KOPF, JZ_NATUR_VERT_KOPF, jzNaturKoerper, JZ_NATUR_FRAG } from './wald-baumwerk.js?v=20261212-j1';

const FUNDUS = new Set(['granitblock', 'schiefer', 'rohrkolben', 'seerose', 'steinpilz', 'forelle', 'barsch']);
const VOLL = [1.08, 1.25, 0.88];
const BLATT = [0.72, 0.80, 0.78];  // kleinere Blätter auch im groben Mesh, damit der Umriss fein bleibt
const astSeed = (v) => 31 + v * 977;
const astbaum = (art, v, detail, waldrand = false) => baueAstbaum(art, astSeed(v), { detail, dichte: VOLL[v], blattGroesse: BLATT[detail], waldrand });
const KRONENPROBE_ARTEN = new Set(['eiche', 'buche', 'ahorn']);
const GRUPPEN = new Set(['wollgras', 'pilzholz', 'flechtenbank']);   // engine/models/natur/landschaftsgruppen.js
const FUNDE = new Set(['erzbrocken', 'ammonit', 'quarzdruse']);       // engine/models/natur/fundmodelle.js
// Werfen Schatten (Gras, Moos, Blumen u. ä. nicht – kostet viel, sieht man kaum)
const WIRFT = (art) => BAUM.has(art) || MITTEL.has(art) || ['granitblock', 'schiefer', 'felsnadel', 'pilzholz', 'flechtenbank', 'rohrkolben', 'erzbrocken', 'quarzdruse'].includes(art);
const BAUM = new Set(['fichte', 'birke', 'kiefer', 'tanne', 'eiche', 'buche', 'ahorn', 'weide', 'tropenbaum', 'palme', 'akazie', 'olive', 'pinie', 'toterBaum', 'bambushorst', ...WALD_ZONEN_BAEUME]);
const NADEL = new Set(['fichte', 'tanne']);
const KLEIN = new Set(['heidekraut', 'bromelie', 'bluetenblaetter', 'ammonit', 'wollgras', 'pilzholz', 'farn', 'wedelfarn', 'zwergstrauch', 'moospolster', 'laubstreu', 'blume', 'pilz', 'steinpilz', 'seerose', 'rohrkolben']);
const MITTEL = new Set(['riesenblatt', 'termitenhuegel', 'schneehaufen', 'erzbrocken', 'quarzdruse', 'flechtenbank', 'busch', 'beerenbusch', 'ginster', 'busch_unterholz', 'kaktus', 'saeulenkaktus', 'agave', 'baumstumpf', 'liegenderStamm', 'geroell']);
// Pro Variante höchstens diese vielen nahen Detailmodelle. Weiter weg bleibt das bisherige Modell.
const WALDBODEN_NAH = { farn: [16, 8], moospolster: [12, 6], liegenderStamm: [22, 3] };
const FISCH = new Set(['forelle', 'barsch']);
const BW_STAMM = { birke: 0xcfcac0, buche: 0x7d7d78, tanne: 0x6f706d, mammutbaum: 0x8a4a30, baobab: 0x948a7c, kirsche: 0x5a3c34, urwaldriese: 0x9a9284 };   // Stammfarbe der einfachen Fernform (Baumwerk)
// Zielhöhe (m) je Art: jedes Asset wird beim Laden darauf gebracht – egal, wie groß es gebaut ist
// (Naturfundus und Engine dürfen ihre Modelle frei ändern). Ohne Eintrag: Größe des Assets bleibt.
// Sichtweiten (m): nah = volles Asset, fern = Fern-Form (nur Bäume)
function sicht(art) {
  // Schwellen für einen 18-m-Baum. Die tatsächliche Größe und das Geräteprofil steuern die Wahl.
  if (WALD_BAUMWERK.has(art)) return { nah: 12, mittel: 28, weit: 90, fern: STREU_FERN, varianten: WALD_ZONEN_BAEUME.has(art) ? 2 : 3 };   // Baumwerk: nah, mittel, weit, Foto
  if (NADEL.has(art)) return { nah: 12, mittel: 75, fern: STREU_FERN, varianten: 3 };
  if (art === 'palme') return { nah: 26, mittel: 82, fern: STREU_FERN, varianten: 3 };
  if (kannAstbaum(art)) return { nah: 13, mittel: 26, weit: 90, fern: STREU_FERN, varianten: 3 };
  if (BAUM.has(art)) return { nah: 20, mittel: 70, fern: STREU_FERN, varianten: 3 };
  if (art === 'grasbueschel') return { nah: 30, fern: 0, varianten: 3 };
  if (KLEIN.has(art)) return { nah: 45, fern: 0, varianten: 2 };
  if (MITTEL.has(art)) return { nah: 95, fern: 0, varianten: 2 };
  if (FISCH.has(art)) return { nah: 35, fern: 0, varianten: 1 };
  return { nah: 230, fern: 0, varianten: art === 'granitblock' ? 3 : 2 };          // Felsen
}

/** Fundus-Geometrie: Wind-Attribut nachrüsten (Pflanzen schwingen oben, Steine/Pilze/Fische starr). */
function mitWind(geo, art) {
  const pos = geo.attributes.position, n = pos.count, w = new Float32Array(n);
  geo.computeBoundingBox();
  const h = geo.boundingBox.max.y || 1;
  const schwingt = art === 'rohrkolben' || art === 'seerose' || art === 'wollgras';
  if (schwingt) for (let i = 0; i < n; i++) w[i] = Math.min(1, Math.max(0, pos.getY(i) / h)) ** 1.5 * (art === 'seerose' ? 0.2 : art === 'wollgras' ? 1 : 0.8);
  geo.setAttribute('wind', new THREE.BufferAttribute(w, 1));
  return geo;
}

// Dieselbe Palette für alle Mesh-Stufen und für die Fotos im Atlas. Blattlicht bleibt in den Vertexfarben.
function waldPalette(geo) {
  const col = geo.attributes.color;
  for (let i = 0; i < col.count; i++) {
    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    if (g > r && g > b) {
      const grau = r * 0.25 + g * 0.63 + b * 0.12;
      col.setXYZ(i, r * 0.75 + grau * 0.20, g * 0.69 + grau * 0.20, b * 0.78 + grau * 0.22);
    } else if (r > g && r > 1.22 * b) {
      col.setXYZ(i, r * 0.86, g * 0.98, b * 1.09);
    }
  }
}

/** Schlanke Fern-Form eines Baums aus dessen Geometrie: Maße + Durchschnittsfarbe der Krone. */
function fernForm(art, geo, farben = null) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, h = bb.max.y, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
  const pos = geo.attributes.position, col = geo.attributes.color;
  const krone = [0, 0, 0], stamm = [0, 0, 0];
  let nk = 0, ns = 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), achse = Math.hypot(pos.getX(i), pos.getZ(i));
    if (y > h * 0.55) { krone[0] += col.getX(i); krone[1] += col.getY(i); krone[2] += col.getZ(i); nk++; }
    else if (y < h * 0.3 && achse < r * 0.15) { stamm[0] += col.getX(i); stamm[1] += col.getY(i); stamm[2] += col.getZ(i); ns++; }
  }
  let kf = new THREE.Color(...krone.map((v) => v / Math.max(1, nk))), sf = ns ? new THREE.Color(...stamm.map((v) => v / ns)) : new THREE.Color(0x5a4330);
  if (farben) { kf = farben.krone; sf = farben.stamm; }   // texturierte Bäume: Vertexfarben sind nur Helligkeit
  const teile = [];
  const teil = (g, farbe, wind, x, y, z, sx, sy, sz) => {
    const t = g.index ? g.toNonIndexed() : g;
    t.deleteAttribute('uv'); t.scale(sx, sy, sz).translate(x, y, z); t.computeVertexNormals();
    const c = new Float32Array(t.attributes.position.count * 3), w = new Float32Array(t.attributes.position.count).fill(wind);
    for (let i = 0; i < c.length; i += 3) farbe.toArray(c, i);
    t.setAttribute('color', new THREE.BufferAttribute(c, 3));
    t.setAttribute('wind', new THREE.BufferAttribute(w, 1));
    teile.push(t);
  };
  const dicke = Math.max(0.12, r * 0.05);
  if (NADEL.has(art)) {
    teil(new THREE.CylinderGeometry(0.8, 1, 1, 5, 1, true), sf, 0, 0, h * 0.12, 0, dicke, h * 0.24, dicke);
    teil(new THREE.ConeGeometry(1, 1, 6), kf.clone().multiplyScalar(0.85), 0.4, 0, h * 0.5, 0, r * 0.95, h * 0.82, r * 0.95);
  } else {
    const flach = art === 'akazie' || art === 'pinie';
    teil(new THREE.CylinderGeometry(0.8, 1, 1, 5, 1, true), sf, 0, 0, h * 0.3, 0, dicke, h * 0.6, dicke);
    teil(new THREE.IcosahedronGeometry(1, 0), kf, 0.5, 0, h * (flach ? 0.85 : 0.65), 0, r * 0.85, h * (flach ? 0.15 : 0.33), r * 0.85);
  }
  const g = mergeGeometries(teile); teile.forEach((t) => t.dispose());
  return g;
}

// Wind/Ausblenden-Shader für die Kugel
const KOPF = `
uniform float kwZeit, kwStaerke, kwWeite;
uniform vec3 kwRicht, kwCam;
attribute float wind;
` + UEBER_ZONE_VERT_KOPF;
const KOERPER = `
#include <begin_vertex>
{
  mat4 kwM = modelMatrix * instanceMatrix;
  vec3 kwBasis = kwM[3].xyz;                       // Lage relativ zur Kamera (Floating Origin)
  vUeber = ueberZoneWert(length(kwBasis));         // LOD-Überblenden aus dem echten Abstand, jedes Bild neu
  if (wind > 0.0 && kwStaerke > 0.0) {
    float kwW = wind * wind;
    float kwT = kwZeit + dot(kwBasis + kwCam, vec3(0.173, 0.291, 0.211));
    mat3 kwR = transpose(mat3(kwM));
    vec3 kwDir = kwR * kwRicht; kwDir.y = 0.0; kwDir = normalize(kwDir + vec3(1e-4, 0.0, 0.0));
    vec3 kwSeite = vec3(-kwDir.z, 0.0, kwDir.x);
    float kwBoe = 0.5 + 0.5 * sin(kwT * 0.83) * sin(kwT * 0.31 + 2.0);
    float kwAus = kwStaerke * kwW * (max(position.y, 0.0) * 0.035 + 0.25);
    transformed += kwDir * kwAus * (0.55 * kwBoe + 0.35 * sin(kwT * 1.9 + position.y * 0.15));
    transformed += kwSeite * kwAus * 0.22 * sin(kwT * 2.7 + 1.3);
    transformed.y -= kwAus * kwAus * 0.15;
    transformed += vec3(0.6, 0.35, 0.6) * (0.035 * kwStaerke * kwW * sin(kwZeit * 9.0 + dot(position, vec3(5.1, 3.7, 4.3))));
  }
  if (kwWeite > 0.0) transformed *= 1.0 - smoothstep(kwWeite * 0.75, kwWeite, length(kwBasis));
  if (vUeber < 0.0) transformed = vec3(0.0);       // Stufe hier ganz ausgeblendet: nichts zeichnen
}
`;

const NEU_AB = 4;
const REFERENZ_PROJEKTION = bildPxProMeter(720, 65);
const dreieckeVon = ({ geo }) => (geo.index?.count ?? geo.attributes.position.count) / 3;
const KEINE = [0, 0, 0];   // ueberZone: immer sichtbar
const UEBERGABE_BREITE = +(new URLSearchParams(globalThis.location?.search ?? '').get('uebergabe') ?? 0.12);   // halbe Breite des Übergabebands 3D ↔ Foto, Anteil am Grenzabstand (?uebergabe=0: harter Wechsel, zum Messen)
const strHash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return h >>> 0; };

function streuGrenzen(daten) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < daten.length; i += STRIDE) for (let j = 0; j < 3; j++) {
    const wert = daten[i + j + 1];
    min[j] = Math.min(min[j], wert);
    max[j] = Math.max(max[j], wert);
  }
  return { min, max };
}

/** istWeg(kachelKey, index) → true: Stück wurde entfernt (gefällt, abgebaut, ausgegraben). */
// bodenRadius(dx,dy,dz) → Radius (m) des gezeichneten Bodens oder NaN: setzt jedes Stück genau aufs sichtbare Gelände-Netz
// (sonst stecken Pflanzen an Klippen/Böschungen im Boden oder schweben, weil das Netz gröber ist als die echte Höhe).
// bodenNetz (boden-netz.js) statt bodenRadius: Würfellage je Stück wird einmal gemerkt, Höhe nur neu, wenn sich das Netz ändert
// (vorher: bei jedem Neuaufbau für ALLE Stücke Newton + Text-Schlüssel → 10 fps beim Hinunterfliegen).
// Bildschirmfotos: ?atlas=sofort nimmt alle Fernbaum-Fotos im ersten Bild auf (Spiel normal: wenige je Bild, ruckelfrei).
const ATLAS_SOFORT = new URLSearchParams(globalThis.location?.search ?? '').get('atlas') === 'sofort';
const FERN_UMRISS = new URLSearchParams(globalThis.location?.search ?? '').get('umriss') === '0' ? 0 : 8;   // enger Umriss je Aufnahme (baum-impostor 1.9); ?umriss=0 = altes Rechteck zum Vergleichen
// Vergleichsbilder: ?lodstufe=foto|3d zwingt alle Bäume aufs Foto bzw. die letzte 3D-Stufe davor (ohne Dreiecksbudget).
const LOD_ZWANG = { foto: 0, '3d': 1 }[new URLSearchParams(globalThis.location?.search ?? '').get('lodstufe')] ?? -1;

export function createNatur(scene, { istWeg = () => false, renderer = null, bodenRadius = null, bodenNetz = null, kleinerAtlas = false, freihalten = null, waldboden = false, kronenprobe = false, kronenfilter = true } = {}) {
  const gruppe = new THREE.Group();
  scene.add(gruppe);
  const wind = { kwZeit: { value: 0 }, kwStaerke: { value: 1 }, kwRicht: { value: new THREE.Vector3(1, 0.3, 0.6).normalize() }, kwCam: { value: new THREE.Vector3() } };
  let weiteF = 1; // Grafik-Stufe: Sichtweiten der Natur × weiteF
  let letztesBudget = 0;
  const materialien = new Map(); // Stil+weite+Jahreszeit-Werte → Material (+ .tiefe für den Schatten: gleicher Wind, gleiches Ausblenden)
  // weich = Astbaum: runde Normalen, Blätter beidseitig, Normalen nicht umdrehen (Krone von außen beleuchtet)
  // art: Jahreszeit je Art (wald-baumwerk.js jzUniforms) – gleiche Werte teilen ein Material, alle Arten einen Shader je Stil
  // krone: einfache Fernform (Krone = Teile mit Wind), damit auch goldene/rosa Kronen im Winter kahl werden
  const material = (weite, weich = false, nadel = false, palme = false, art = '', krone = false) => {
    const schl = (krone ? 'k' : '') + (weich ? 'w' : nadel ? 'n' : palme ? 'p' : '') + weite;
    const jz = jzUniforms(art), jzSchl = schl + '|' + jz.schluessel;
    if (materialien.has(jzSchl)) return materialien.get(jzSchl);
    const tiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    tiefe.customProgramCacheKey = () => 'kugelwind-tiefe2-jz-' + (krone ? 'k' : '') + weite;
    if (palme) tiefe.side = THREE.DoubleSide;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !weich, roughness: 0.9, metalness: 0, side: weich || palme ? THREE.DoubleSide : THREE.FrontSide });
    m.tiefe = tiefe;
    m.userData.weite = weite;
    m.userData.u = { kwWeite: { value: weite * weiteF } };
    tiefe.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, wind, m.userData.u, jz);
      sh.vertexShader = KOPF + JZ_VERT_KOPF + JZ_NATUR_VERT_KOPF + sh.vertexShader.replace('#include <begin_vertex>', KOERPER + jzNaturKoerper(false, krone));   // gefallenes Laub wirft keinen Schatten
      sh.fragmentShader = UEBER_FRAG_KOPF + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG);
    };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, wind, m.userData.u, jz);
      sh.vertexShader = KOPF + JZ_VERT_KOPF + JZ_NATUR_VERT_KOPF + sh.vertexShader.replace('#include <begin_vertex>', KOERPER + jzNaturKoerper(true, krone));
      // Streulicht durch Laub und vom Boden: Schatten- und Rückseiten nicht schwarz
      sh.fragmentShader = UEBER_FRAG_KOPF + JZ_NATUR_FRAG.kopf + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.28;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + NAH_AUS)   // Büsche/Blumen vor der Kamera und zwischen Kamera und Figur ausdünnen
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + JZ_NATUR_FRAG.farbe)                  // Herbst, Stroh, frisches Laub, Blüte
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + JZ_NATUR_FRAG.schnee);   // Schnee obenauf
      if (weich) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;');
    };
    m.customProgramCacheKey = () => 'kugelwind-jz-' + schl;
    if (nadel) {
      aktiviereNaturOberflaeche(m);
      aktiviereNaturOberflaeche(tiefe, { farbe: false });
    }
    materialien.set(jzSchl, m);
    return m;
  };

  const engine = createAssetCache({ varianten: 3, detail: 1, seed: 17 });
  const bodenDetail = waldboden ? createAssetCache({ varianten: 3, detail: 1, seed: 17, opts: { waldboden: true } }) : null;
  const bodennaheToepfe = {};
  const engineGrob = createAssetCache({ varianten: 3, detail: 0, seed: 17 });   // gleiche Varianten wie nah → gleiche Form in jeder Stufe
  const nadelNah = createAssetCache({ varianten: 3, detail: 2, seed: 17 });
  const aufZiel = (art, geo) => { // auf Zielhöhe bringen (einmal, an der Geometrie) → Faktor
    geo.computeBoundingBox();
    const h = geo.boundingBox.max.y, s0 = ZIEL_HOEHE[art] && h > 0.01 ? ZIEL_HOEHE[art] / h : 1;
    if (s0 !== 1) { geo.scale(s0, s0, s0); geo.computeBoundingBox(); }
    return s0;
  };
  const MITTEL_T = {}, WEIT_T = {}, bwMaterialien = [];
  const toepfe = []; // { art, geo, mat, mesh, n, kap }
  const NAH = {}, FERN = {}, CFG = {};
  for (const art of STREU_ARTEN) {
    const cfg = { ...sicht(art) };
    NAH[art] = [];
    const bw = WALD_BAUMWERK.has(art), nadel = !bw && NADEL.has(art), ast = !bw && kannAstbaum(art), palme = art === 'palme';
    const bwMat = bw ? waldBaumMaterial(art, wind) : null;
    if (bwMat) bwMaterialien.push(bwMat);
    if (nadel) cfg.radien = [];
    const skalierung = [];
    let erste = null;
    for (let v = 0; v < cfg.varianten; v++) {
      let geo, stammRadius, atlasGeo = null;
      if (FUNDE.has(art)) {
        const { positions, colors } = baueFundmodell(art, 310 + v * 53);
        geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        geo.setAttribute('wind', new THREE.BufferAttribute(new Float32Array(positions.length / 3), 1));
      } else if (FUNDUS.has(art) || GRUPPEN.has(art)) {
        const m = (GRUPPEN.has(art) ? baueGruppe : baueNaturAsset)(art, 11 + v * 977);
        m.material.dispose(); geo = mitWind(m.geometry, art);
      }
      else if (bw) {
        const a = baueWaldBaum(art, v, 'nah', ZIEL_HOEHE[art]);
        geo = a.geo; stammRadius = a.stammRadius;
      }
      else if (ast) {
        const a = astbaum(art, v, 2);
        geo = a.geometrie;
        stammRadius = a.stammRadius;
        if (kronenprobe && KRONENPROBE_ARTEN.has(art)) {
          atlasGeo = geo; // Höhe, Kollision und Atlas bleiben beim bewährten Modell.
          geo = astbaum(art, v, 2, true).geometrie;
        }
      }
      else {
        const a = palme ? baueWildgrundPalme(v, 2) : (nadel ? nadelNah : engine).holen(art, v);
        geo = a.geometrie;
        stammRadius = a.stammRadius;
      }
      const s0 = aufZiel(art, atlasGeo ?? geo);
      if (atlasGeo) {
        if (s0 !== 1) geo.scale(s0, s0, s0);
        geo.computeBoundingBox();
        waldPalette(atlasGeo);
      }
      skalierung.push(s0);
      if (BAUM.has(art) && !bw) waldPalette(geo);
      if (nadel || bw) (cfg.radien ??= [])[v] = stammRadius * s0;
      if (v === 0) { cfg.s0 = s0; cfg.stamm = stammRadius; }
      erste ??= atlasGeo ?? geo;
      const weite = BAUM.has(art) && cfg.fern ? 0 : cfg.nah;
      NAH[art].push({ art, geo, atlasGeo, mat: bwMat ?? material(weite, ast, nadel, palme, art), mesh: null, n: 0, kap: 0, stufe: 'nah' });
    }
    toepfe.push(...NAH[art]);
    if (bodenDetail && WALDBODEN_NAH[art]) {
      bodennaheToepfe[art] = NAH[art].map((t, v) => {
        const g = bodenDetail.holen(art, v).geometrie;
        aufZiel(art, g);
        return { art, geo: g, mat: t.mat, mesh: null, n: 0, kap: 0, stufe: 'waldboden' };
      });
      toepfe.push(...bodennaheToepfe[art]);
    }
    // Jede Stufe hat dieselben Varianten (gleicher Seed, gleiche Fülle) → ein Baum behält beim Näherkommen seine Form
    const V = cfg.varianten;
    if (cfg.mittel) {
      MITTEL_T[art] = [];
      for (let v = 0; v < V; v++) {
        const g = bw ? baueWaldBaum(art, v, 'mittel', ZIEL_HOEHE[art]).geo : ast ? astbaum(art, v, 1).geometrie : palme ? baueWildgrundPalme(v, 1).geometrie : engineGrob.holen(art, v).geometrie;
        g.scale(skalierung[v], skalierung[v], skalierung[v]);
        if (!bw) waldPalette(g);
        MITTEL_T[art].push({ art, geo: g, mat: bwMat ?? material(0, ast, nadel, palme, art), mesh: null, n: 0, kap: 0, stufe: 'mittel' });
      }
      toepfe.push(...MITTEL_T[art]);
    }
    if (cfg.weit) {   // Zwischenstufe: Astgerüst + grobe Blätter (statt gleich Klumpen)
      WEIT_T[art] = [];
      for (let v = 0; v < V; v++) {
        const g = bw ? baueWaldBaum(art, v, 'weit', ZIEL_HOEHE[art]).geo : astbaum(art, v, 0).geometrie;
        g.scale(skalierung[v], skalierung[v], skalierung[v]);
        if (!bw) waldPalette(g);
        WEIT_T[art].push({ art, geo: g, mat: bwMat ?? material(0, true, false, false, art), mesh: null, n: 0, kap: 0, stufe: 'weit' });
      }
      toepfe.push(...WEIT_T[art]);
    }
    if (cfg.fern && ast) {   // Fern-Form aus demselben Astgerüst, auf die Höhe des nahen Baums (nur ohne Impostor)
      FERN[art] = [];
      for (let v = 0; v < V; v++) {
        const g = baueAstbaumFern(art, astSeed(v)); g.scale(skalierung[v], skalierung[v], skalierung[v]);
        waldPalette(g);
        FERN[art].push({ art, geo: g, mat: material(0, true, false, false, art), mesh: null, n: 0, kap: 0, stufe: 'fern' });
      }
      toepfe.push(...FERN[art]);
    } else if (cfg.fern && palme) {
      FERN[art] = NAH[art].map((_, v) => {
        const geo = baueWildgrundPalme(v, 0).geometrie;
        geo.scale(skalierung[v], skalierung[v], skalierung[v]);
        waldPalette(geo);
        return { art, geo, mat: material(0, false, false, true, art), mesh: null, n: 0, kap: 0, stufe: 'fern' };
      });
      toepfe.push(...FERN[art]);
    } else if (cfg.fern) {
      const farben = bwMat ? { krone: bwMat.avg.clone().multiplyScalar(0.62), stamm: new THREE.Color(BW_STAMM[waldBaumBasis(art)] ?? 0x5a4a3c) } : null;
      FERN[art] = [{ art, geo: fernForm(art, erste, farben), mat: material(0, false, false, false, art, true), mesh: null, n: 0, kap: 0, stufe: 'fern' }]; toepfe.push(...FERN[art]);
    }
    // Kollisionsradius bei Skala 1 (Geh-Modus): Fundus von Hand, Engine aus dem Asset
    cfg.kolli = ({ granitblock: 0.85, schiefer: 0.8 }[art] ?? (FUNDUS.has(art) ? 0 : cfg.stamm || 0)) * cfg.s0;
    cfg.hoehe = erste.boundingBox ? erste.boundingBox.max.y : 1;
    cfg.groesse = erste.boundingBox ? Math.max(0.3, (erste.boundingBox.max.x - erste.boundingBox.min.x) * 0.25) : 0.5; // fürs Antippen
    CFG[art] = cfg;
  }
  // Die Welt startet mit einfachen Fernmodellen. Fotos werden nach dem ersten Bild in kleinen Schritten gerendert.
  const fernErsatz = { ...FERN };
  // Baumwerk: Fotos mit Rinden- und Laubtextur, aus der Mittelstufe (gleiches Skelett, ~4× weniger Dreiecke → Aufnahme ruckelt nicht)
  // Fotos: jede Variante bekommt ihr eigenes Foto – sonst wechselt ein Baum beim Übergang Foto → 3D seine Form.
  const atlasFormen = (art) => NAH[art].length;
  const atlasBaeume = Object.keys(FERN).flatMap(art => NAH[art].slice(0, atlasFormen(art)).map((t, v) => ({
    art: art + '#' + v, geometrie: t.atlasGeo ?? (t.mat.karten && MITTEL_T[art] ? MITTEL_T[art][v].geo : t.geo),
    ...(t.mat.karten ? { karten: t.mat.karten, mittelFarbe: t.mat.avg } : {}),
    ...(waldBaumSchnee(art) ? { schnee: waldBaumSchnee(art) } : {}),
  })));
  // Jahreszeit der Fotos (Plan JAHRESZEITEN J2): Art je Eintrag (jzArt) + Farbe der kahlen Äste in der Krone
  // (Zweige sind dunkler als der Stamm: auch die weiße Birke steht im Winter mit graubrauner Krone da)
  const zweigFarbe = new THREE.Color(0x4a3f36);
  const atlasJahreszeit = Object.fromEntries(atlasBaeume.map(({ art: schl }) => {
    const art = schl.split('#')[0];
    return [schl, { ...jzArt(art), rinde: new THREE.Color(BW_STAMM[waldBaumBasis(art)] ?? 0x5a4a3c).lerp(zweigFarbe, 0.65).toArray() }];
  }));
  let impostor = null, atlasFehler = false, letzteBildzeit = 0;
  function setzeFernformen(art, neue) {
    if (FERN[art] === neue) return;
    for (const alt of FERN[art]) {
      if (alt.mesh) { gruppe.remove(alt.mesh); alt.mesh.dispose(); alt.mesh = null; alt.kap = 0; }
      toepfe.splice(toepfe.indexOf(alt), 1);
    }
    FERN[art] = neue;
    if (STUFEN[art]) {
      STUFEN[art].at(-1).pot = neue;
      budgetVariantenNeu(art);
    }
    toepfe.push(...neue);
    schmutzig = true;
  }
  function fernAtlasSchritt() {
    if (!renderer || atlasFehler || impostor?.fertig || !atlasBaeume.length || !waldBaumFertig() || renderer.getContext().isContextLost()) return;
    try {
      if (!impostor) {
        impostor = createBaumImpostor({
          renderer, baeume: atlasBaeume, spalten: 4, px: kleinerAtlas ? 80 : 112, richtungen: kleinerAtlas ? 6 : 8,
          zone: true, saum: 0.85, mipAlpha: 0.18, normalStaerke: 0.7, kantenfarbe: kronenfilter, streulicht: 0.32, schrittweise: true, umriss: FERN_UMRISS,
          jahreszeit: { glsl: PHAENOLOGIE_GLSL, uJahr, arten: atlasJahreszeit },   // Laub, Herbst, Blüte, Schnee wie die 3D-Bäume
        });
        impostor.material.defines = { ...impostor.material.defines, FERN_EINFACH: '' };   // Bergschatten: 4 statt 16 Abfragen (fernschatten.js)
        impostor.material.roughness = 0.66;   // wie das 3D-Laub (0.62): gleiche Glanzlichter → kein Helligkeitssprung beim Wechsel
      }
      if (!impostor.weiter(ATLAS_SOFORT ? Infinity : kleinerAtlas ? 4 : 8) || renderer.getContext().isContextLost()) return;
      for (const art of Object.keys(fernErsatz)) {
        const neue = NAH[art].map((_, v) => ({
          art, geo: impostor.geometrie(art + '#' + (v % atlasFormen(art))), mat: impostor.material, mesh: null, kap: 0, impostor: true, stufe: 'fern',
        }));
        setzeFernformen(art, neue);
      }
    } catch (fehler) {
      atlasVerworfen();
      atlasFehler = !renderer.getContext().isContextLost();
      if (atlasFehler) console.warn('Wildgrund verwendet einfache Fernbäume:', fehler);
    }
  }
  function atlasVerworfen() {
    for (const art of Object.keys(fernErsatz)) setzeFernformen(art, fernErsatz[art]);
    impostor?.dispose();
    impostor = null;
    atlasFehler = false;
  }

  // Stufen je Baumart (nah → mittel → weit → fern) mit Grenzen in m; nah steht für alle Varianten
  const STUFEN = {}, BUDGET_VARIANTEN = {};
  // Mesh und Dreieckskosten pro Art/Variante sind bis zum nächsten Atlaswechsel konstant.
  function budgetVariantenNeu(art) {
    const st = STUFEN[art];
    BUDGET_VARIANTEN[art] = Array.from({ length: CFG[art].varianten }, (_, v) => {
      const toepfe = st.map(({ pot }) => pot[v % pot.length]);
      return { toepfe, kosten: toepfe.map(dreieckeVon) };
    });
  }
  for (const art of STREU_ARTEN) {
    if (!BAUM.has(art)) continue;
    const c = CFG[art], st = [];
    if (c.nah) st.push({ pot: NAH[art], bis: c.nah });
    if (c.mittel && MITTEL_T[art]) st.push({ pot: MITTEL_T[art], bis: c.mittel });
    if (c.weit && WEIT_T[art]) st.push({ pot: WEIT_T[art], bis: c.weit });
    if (c.fern && FERN[art]) st.push({ pot: FERN[art], bis: c.fern });
    if (st.length > 1) {
      STUFEN[art] = st;
      budgetVariantenNeu(art);
      c.grenzen = st.slice(0, -1).map((s) => s.bis);
      c.pixelGrenzen = c.grenzen.map((meter) => 18 * REFERENZ_PROJEKTION / meter);
    }
  }
  const geoBesitzer = new WeakMap(); // Instanz-Attribute hängen an der Geometrie → jeder Topf braucht seine eigene
  const kapazitaet = (t, n) => {
    if (t.mesh && t.kap >= n) return;
    if (t.mesh) { gruppe.remove(t.mesh); t.mesh.dispose(); }
    if ((geoBesitzer.get(t.geo) ?? t) !== t) t.geo = t.geo.clone();
    geoBesitzer.set(t.geo, t);
    t.kap = Math.max(32, 1 << Math.ceil(Math.log2(n + 1)));
    if (STUFEN[t.art]) { t.ueber = new THREE.InstancedBufferAttribute(new Float32Array(t.kap * 3), 3); t.ueber.setUsage(THREE.DynamicDrawUsage); t.geo.setAttribute('ueberZone', t.ueber); }
    // Klima je Instanz für die Jahreszeiten (jahreszeit.js): tMittel am Ort (°C), Feuchte, sin Breite
    t.jz = new THREE.InstancedBufferAttribute(new Float32Array(t.kap * 3), 3); t.jz.setUsage(THREE.DynamicDrawUsage); t.geo.setAttribute('jzKlima', t.jz);
    t.mesh = new THREE.InstancedMesh(t.geo, t.mat, t.kap);
    t.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    t.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    t.mesh.frustumCulled = false;
    t.mesh.receiveShadow = t.stufe !== 'fern';
    t.mesh.castShadow = WIRFT(t.art) && (!t.stufe || t.stufe === 'nah');   // nur Nahes wirft (Schattenkasten ±40 m)
    if (t.mat.tiefe) t.mesh.customDepthMaterial = t.mat.tiefe;
    gruppe.add(t.mesh);
  };

  const waldSpeicher = new WeakMap(), datenWald = new WeakMap(); // Kachel → Wald-Daten; Datenfeld → dieselben (Klima beim Schreiben)
  const anker = new THREE.Vector3(), letzteKamera = new THREE.Vector3(1e12, 0, 0), letzterBlick = new THREE.Vector3(0, 0, 1);
  const teuer = new Map(); // Art → Dreiecke (fürs HUD: wo geht die Leistung hin?)
  let schmutzig = true, fische = [], hindernisse = [], nahe = [], dreiecke = 0, anzahl = 0, top = '';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qd = new THREE.Quaternion(), oben = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3(), skal = new THREE.Vector3(), farbe = new THREE.Color();
  const tan = new THREE.Vector3(), tan2 = new THREE.Vector3(), vor = new THREE.Vector3(), lokX = new THREE.Vector3(), kreuz = new THREE.Vector3();

  function lage(ax, ay, az, dreh, s) {
    oben.set(ax, ay, az).normalize();
    q.setFromUnitVectors(Y, oben);
    qd.setFromAxisAngle(Y, dreh);
    q.multiply(qd);
    pos.set(ax - anker.x, ay - anker.y, az - anker.z);
    skal.setScalar(s);
    return m4.compose(pos, q, skal);
  }

  // Netz-Höhe je Stück merken: Würfellage (fest) + Abstand zum Netz (neu, wenn bodenNetz.stand sich ändert)
  const netzSpeicher = new Map();
  const wue = { f: 0, u: 0, v: 0 };
  function netzKorrektur(k, i, ax, ay, az, r, tiefer) {
    let c = netzSpeicher.get(k.key);
    if (!c || c.daten !== k.daten) {
      c = { daten: k.daten, f: new Int8Array(k.anzahl).fill(-1), u: new Float32Array(k.anzahl), v: new Float32Array(k.anzahl), dr: new Float32Array(k.anzahl), stand: new Int32Array(k.anzahl).fill(-1) };
      netzSpeicher.set(k.key, c);
    }
    c.benutzt = bauNr;
    if (c.f[i] < 0) { kugelZuWuerfel(ax / r, ay / r, az / r, wue); c.f[i] = wue.f; c.u[i] = wue.u; c.v[i] = wue.v; }
    const st = bodenNetz.stand;
    if (c.stand[i] !== st) {
      const rb = bodenNetz.radiusUV(c.f[i], c.u[i], c.v[i]);
      const dr = rb - tiefer - r;   // > 0: Netz liegt höher (Stück steckt drin) · < 0: Netz tiefer (Stück schwebt)
      c.dr[i] = dr > -8 && dr < 8 ? dr : 0;
      c.stand[i] = st;
    }
    return c.dr[i];
  }
  const lodEinstellung = kleinerAtlas ? 0.80 : 1;
  // Ein Baum im Übergabeband: 3D-Stufe blendet aus, Foto blendet ein (gleiche Instanzlage, Gegen-Raster → kein Loch, kein Doppel).
  function zwilling(wahl, t3, tf, [dB, hb], ax, ay, az, o, d) {
    t3.n++; wahl.push(t3, ax, ay, az, o, d, ueberZone(dB, hb, 'aus'));
    tf.n++; wahl.push(tf, ax, ay, az, o, d, ueberZone(dB, hb, 'ein'));
  }
  let bauNr = 0, bauZeit = -1e9;

  /** Neu aufbauen, wenn neue Streu-Kacheln da sind oder die Kamera > NEU_AB m weiter ist. kacheln = Array/Map mit {mitte, daten, anzahl}.
   *  hoehe = Kamera über Boden (m): hoch oben reicht seltener Neuaufbau (nichts ist nah).
   *  blick = { dir: Blickrichtung (Einheitsvektor), cos: Kegel-Grenze } → Mittel-/Fern-Stufen hinter/neben der Kamera weglassen
   *  (InstancedMesh zeichnet sonst ALLE Stücke, auch die im Rücken). Nahe Bäume bleiben (Schatten). Neuaufbau bei Drehung > ~20°. */
  function update(cam, kacheln, zeit, aktiv, hoehe = 0, blick = null) {
    gruppe.visible = aktiv;
    if (!aktiv) return;
    // Baumwerk-Rinden fertig rechnen (Platzhalterfarbe bis dahin): 10 % der letzten Bildzeit, mind. 5 ms
    // → am Handy (16–33 ms) kaum spürbar, auf langsamen Geräten trotzdem nach wenigen Bildern fertig
    const jetzt = performance.now(), bildMs = letzteBildzeit ? jetzt - letzteBildzeit : 16;
    letzteBildzeit = jetzt;
    if (!waldBaumFertig()) waldBaumSchritt(Math.max(5, Math.min(120, bildMs * 0.1)));
    wind.kwZeit.value = zeit;
    wind.kwCam.value.copy(cam);
    const neuAb = NEU_AB + Math.max(0, hoehe - 4) * 0.3;
    // neue Kacheln: höchstens alle paar Bilder (beim Fliegen kommen sie im Sekundentakt) – Bewegung zählt sofort
    const gedreht = blick && blick.dir.dot(letzterBlick) < 0.94;
    if ((schmutzig && zeit - bauZeit > 0.25) || cam.distanceTo(letzteKamera) > neuAb || gedreht) {
      schmutzig = false;
      if (blick) letzterBlick.copy(blick.dir);
      bauZeit = zeit; bauNr++;
      letzteKamera.copy(cam);
      anker.copy(cam);
      for (const t of toepfe) t.n = 0;
      const wahl = [], waldKandidaten = [];
      // Art-Nummer → Einstellungen als Feld (statt CFG[art]/STUFEN[art] mit Text-Schlüssel in der heißen Schleife: war der teuerste Teil)
      const cfgNr = STREU_ARTEN.map((a) => CFG[a]), stNr = STREU_ARTEN.map((a) => STUFEN[a]);
      fische = []; hindernisse = []; nahe = [];
      const detail = lodEinstellung * Math.min(1, weiteF);
      const reichweite = STREU_FERN * weiteF + 10;
      for (const k of kacheln.values()) {
        if (!k.anzahl) continue;
        const d = k.daten, [mx, my, mz] = k.mitte;
        let wald = waldSpeicher.get(k);
        if (!wald) {
          wald = {
            ...streuGrenzen(d), hash: strHash(String(k.key)), r: Math.hypot(mx, my, mz),
            baumwahl: new Uint8Array(k.anzahl), stufen: new Uint8Array(k.anzahl), klima: k.klima ?? null,
          };
          waldSpeicher.set(k, wald); datenWald.set(d, wald);
        }
        const x = cam.x - mx, y = cam.y - my, z = cam.z - mz, { min, max } = wald;
        const bx = Math.max(0, min[0] - x, x - max[0]), by = Math.max(0, min[1] - y, y - max[1]), bz = Math.max(0, min[2] - z, z - max[2]);
        if (bx * bx + by * by + bz * bz > reichweite * reichweite) continue;
        for (let i = 0; i < k.anzahl; i++) {
          if (k.waldbodenMaske?.[i]) continue;
          const marke = i === k.markePos, idIndex = marke ? MARKEN_INDEX : i;
          const o = i * STRIDE, nr = d[o], art = STREU_ARTEN[nr], cfg = cfgNr[nr], st = stNr[nr];
          let ax = mx + d[o + 1], ay = my + d[o + 2], az = mz + d[o + 3];
          const dx = ax - cam.x, dy = ay - cam.y, dz = az - cam.z;
          const grenze = Math.max(60, (cfg.fern || cfg.nah) * weiteF) + 10;
          if (dx * dx + dy * dy + dz * dz > grenze * grenze || istWeg(k.key, idIndex)) continue;
          const hash = Math.imul(wald.hash ^ Math.imul(i + 1, 0x9e3779b1), 0x85ebca6b);
          const zuf = (hash >>> 0) / 4294967296;
          let v = Math.floor(zuf * 977) % cfg.varianten;
          if (st && !marke && (art !== 'weide' || k.waldKueste?.[i])) {
            if (!wald.baumwahl[i]) {
              const wurf = (Math.imul(hash ^ 0x7f4a7c15, 0x27d4eb2d) >>> 0) / 4294967296;
              const f = wald.r / Math.hypot(ax, ay, az);
              const kueste = 1 - (k.waldKueste?.[i] || 0) / 255;
              const deckung = art === 'weide' ? 1 : waldDeckung(ax * f, ay * f, az * f);
              if (art === 'eiche') {
                // Variante einmal je Standort speichern; weiche Grenzen erhalten die Mischung.
                const dichte = deckung + (zuf - 0.5) * 0.28;
                v = dichte < 0.38 ? 0 : dichte > 0.65 ? 2 : 1;
              }
              // 0 = unbekannt, 255 = freie Stelle, sonst Variantenindex + 1.
              wald.baumwahl[i] = wurf < deckung * kueste ? v + 1 : 255;
            }
            // Streudaten und damit gespeicherte IDs bleiben stabil. Freie Stellen sind auch für Kollision und Ernte frei.
            if (wald.baumwahl[i] === 255) continue;
            v = wald.baumwahl[i] - 1;
          }
          if ((bodenNetz || bodenRadius) && !FISCH.has(art) && art !== 'seerose') {
            const r = Math.hypot(ax, ay, az);
            let dr;
            if (bodenNetz) dr = netzKorrektur(k, i, ax, ay, az, r, d[o + 9]);
            else { dr = bodenRadius(ax / r, ay / r, az / r) - d[o + 9] - r; if (!(dr > -8 && dr < 8)) dr = 0; }
            if (dr) { const f = (r + dr) / r; ax *= f; ay *= f; az *= f; }
          }
          if (freihalten?.(ax, ay, az, art)) continue;
          const abW = Math.hypot(ax - cam.x, ay - cam.y, az - cam.z), ab = abW / weiteF;
          const kolli = cfg.radien?.[v] ?? cfg.kolli;
          if (ab < 60) {
            const id = k.key + '#' + idIndex;
            const sk = d[o + 4];
            nahe.push({ id, art, x: ax, y: ay, z: az, s: sk, fest: kolli > 0, h: cfg.hoehe * sk, v, dreh: d[o + 5], farbe: [d[o + 6], d[o + 7], d[o + 8]],
              r: BAUM.has(art) ? Math.max(0.45, kolli * sk * 1.6) : Math.max(0.25, cfg.groesse * sk) });
          }
          // im Rücken? (nur ab 12 m; Kegel mit Rand für Drehen bis zum nächsten Neuaufbau)
          const aussen = blick && abW > 12 && ((ax - cam.x) * blick.dir.x + (ay - cam.y) * blick.dir.y + (az - cam.z) * blick.dir.z) < blick.cos * abW;
          if (st) {
            if (kolli && ab < 60) hindernisse.push({ x: ax, y: ay, z: az, r: kolli * d[o + 4] });
            const letzte = st.length - 1;
            const mitte = marke ? STREU_FERN - MARKEN_BLENDE / 2 : waldAusblendMitte(zuf);
            const breite = marke ? MARKEN_BLENDE / 2 : 12;
            if (ab >= mitte + breite + neuAb / weiteF) continue;
            const baumHoehe = cfg.hoehe * d[o + 4];
            // Beim Überfliegen zählt der Abstand zur Krone, beim Gehen der Abstand zum Stamm.
            const radial = ((cam.x - ax) * ax + (cam.y - ay) * ay + (cam.z - az) * az) / wald.r;
            const krone = Math.min(baumHoehe * 0.60, Math.max(0, radial));
            const lodAb = Math.sqrt(Math.max(0, abW * abW - krone * (2 * radial - krone)));
            const kronenPixel = blick?.projektion
              ? baumHoehe * blick.projektion * detail * (0.90 + 0.20 * zuf) / Math.max(1, lodAb)
              : 0;
            // Weiche Übergabe 3D ↔ Foto: im Band um die Grenze stehen beide, der Shader blendet nach echtem Abstand (Raster).
            let band = null;
            if (blick?.projektion && LOD_ZWANG < 0 && letzte > 0 && UEBERGABE_BREITE > 0) {
              const dB = baumHoehe * blick.projektion * detail * (0.90 + 0.20 * zuf) / cfg.pixelGrenzen[letzte - 1] + (abW - lodAb);
              const hb = UEBERGABE_BREITE * dB;
              if (Math.abs(abW - dB) < hb + neuAb) band = [dB, hb];
            }
            const bisher = wald.stufen[i] - 1;
            const s = LOD_ZWANG >= 0 ? letzte - LOD_ZWANG : blick?.projektion ? sichtgroessenStufe(kronenPixel, cfg.pixelGrenzen, bisher)
              : waldStufe(lodAb, baumHoehe, zuf, cfg.grenzen, bisher, detail);
            wald.stufen[i] = s + 1;
            if (aussen && s > 0 && abW > baumHoehe) continue;
            // Das Bildschirmraster greift erst an der Übergabe an den Fernwald.
            const fernZone = ab + neuAb / weiteF >= mitte - breite
              ? ueberZone(mitte * weiteF, breite * weiteF, 'aus') : KEINE;
            if (blick?.waldBudget && LOD_ZWANG < 0) {
              const { toepfe, kosten } = BUDGET_VARIANTEN[art][v];
              waldKandidaten.push({
                id: hash >>> 0, prioritaet: kronenPixel, wunsch: s, kosten,
                toepfe, ax, ay, az, o, d, fernZone, band,
              });
            } else {
              // Bis die Fotos fertig sind, bleiben die Äste im sichtbaren Mittelgrund erhalten.
              const pool = (marke || abW < 85) && s === letzte && !impostor?.fertig
                ? (WEIT_T[art] ?? MITTEL_T[art] ?? st[s].pot) : st[s].pot;
              if (band && s >= letzte - 1 && fernZone === KEINE && impostor?.fertig) { zwilling(wahl, st[letzte - 1].pot[v % st[letzte - 1].pot.length], st[letzte].pot[v % st[letzte].pot.length], band, ax, ay, az, o, d); continue; }
              const t = pool[v % pool.length];
              t.n++;
              wahl.push(t, ax, ay, az, o, d, s === letzte ? fernZone : KEINE);
            }
            continue;
          }
          if (ab >= cfg.nah || (aussen && abW > 25)) continue;
          const boden = bodennaheToepfe[art]?.[v];
          const lim = boden && WALDBODEN_NAH[art];
          const t = lim && abW < lim[0] * Math.min(1, weiteF) && boden.n < lim[1] ? boden : NAH[art][v];
          t.n++;
          wahl.push(t, ax, ay, az, o, d, KEINE);
          if (kolli && ab < 60) hindernisse.push({ x: ax, y: ay, z: az, r: kolli * d[o + 4] });
        }
      }
      if (waldKandidaten.length) {
        letztesBudget = blick.waldBudget;
        const { eintraege } = planeLodBudget(waldKandidaten, blick.waldBudget * (UEBERGABE_BREITE > 0 ? 0.93 : 1), { breit: true });   // Reserve fürs Übergabeband; breit: erst alle Nahen als einfacher 3D-Baum, dann Details
        for (const { objekt, stufe } of eintraege) {
          const { toepfe, ax, ay, az, o, d, fernZone, band, wunsch } = objekt;
          const n = toepfe.length;
          if (band && stufe >= n - 2 && wunsch >= n - 2 && fernZone === KEINE) { zwilling(wahl, toepfe[n - 2], toepfe[n - 1], band, ax, ay, az, o, d); continue; }
          const t = toepfe[stufe];
          t.n++;
          wahl.push(t, ax, ay, az, o, d, stufe === toepfe.length - 1 ? fernZone : KEINE);
        }
      }
      if (netzSpeicher.size > (kacheln.size ?? kacheln.length) + 16) for (const [key, c] of netzSpeicher) if (c.benutzt !== bauNr) netzSpeicher.delete(key);
      for (const t of toepfe) {
        if (t.n) kapazitaet(t, t.n);
        if (t.mesh) { t.mesh.count = 0; t.mesh.visible = t.n > 0; }
      }
      dreiecke = 0; anzahl = 0; teuer.clear();
      for (let w = 0; w < wahl.length; w += 7) {
        const t = wahl[w], ax = wahl[w + 1], ay = wahl[w + 2], az = wahl[w + 3], o = wahl[w + 4], d = wahl[w + 5];
        const i = t.mesh.count++;
        if (t.ueber) t.ueber.array.set(wahl[w + 6], i * 3);
        const wd = datenWald.get(d), r = Math.hypot(ax, ay, az), kl = wd?.klima;
        t.jz.array[i * 3] = kl ? kl[0] - 0.0065 * Math.max(0, r - wd.r) : 12;
        t.jz.array[i * 3 + 1] = kl ? kl[1] : 0.5;
        t.jz.array[i * 3 + 2] = ay / r;
        t.mesh.setMatrixAt(i, lage(ax, ay, az, d[o + 5], d[o + 4]));
        t.mesh.setColorAt(i, farbe.setRGB(d[o + 6], d[o + 7], d[o + 8]));
        if (FISCH.has(t.art)) fische.push({ t, i, ax, ay, az, dreh: d[o + 5], s: d[o + 4] });
      }
      for (const t of toepfe) {
        if (!t.n) continue;
        for (const a of [t.mesh.instanceMatrix, t.mesh.instanceColor, t.ueber, t.jz]) {
          if (!a) continue;
          a.clearUpdateRanges();
          a.addUpdateRange(0, t.n * a.itemSize);
          a.needsUpdate = true;
        }
        const dr = t.n * (t.geo.index?.count ?? t.geo.attributes.position.count) / 3;
        dreiecke += dr;
        teuer.set(t.art, (teuer.get(t.art) || 0) + dr);
        anzahl += t.mesh.count;
      }
      top = [...teuer].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([a, n]) => `${a} ${Math.round(n / 1000)}k`).join(', ');
    }
    // Fische schwimmen kleine Kreise unter der Wasseroberfläche
    for (const f of fische) {
      oben.set(f.ax, f.ay, f.az).normalize();
      tan.set(0.3, 1, 0.2).cross(oben).normalize(); tan2.crossVectors(oben, tan);
      const w = zeit * (0.5 + 0.15 * f.s) + f.dreh, r = 1.5 * f.s;
      const x = f.ax + (tan.x * Math.cos(w) + tan2.x * Math.sin(w)) * r;
      const y = f.ay + (tan.y * Math.cos(w) + tan2.y * Math.sin(w)) * r;
      const z = f.az + (tan.z * Math.cos(w) + tan2.z * Math.sin(w)) * r;
      // Blickrichtung = Bahntangente; Fisch schaut nach +X. Erst Grundlage (Drehung 0) → lokale X-Achse, dann Winkel dazu.
      lage(x, y, z, 0, f.s);
      vor.copy(tan).multiplyScalar(-Math.sin(w)).addScaledVector(tan2, Math.cos(w));
      lokX.set(1, 0, 0).applyQuaternion(q);
      const winkel = Math.atan2(kreuz.crossVectors(lokX, vor).dot(oben), lokX.dot(vor)) + Math.sin(zeit * 9 + f.dreh) * 0.12;
      f.t.mesh.setMatrixAt(f.i, lage(x, y, z, winkel, f.s));
      f.t.mesh.instanceMatrix.addUpdateRange(f.i * 16, 16);
      f.t.mesh.instanceMatrix.needsUpdate = true;
    }
    gruppe.position.set(anker.x - cam.x, anker.y - cam.y, anker.z - cam.z);
  }

  /** Stämme/Felsen in der Nähe (Weltkoordinaten) – für Kollision im Geh-Modus. */
  const naheHindernisse = () => hindernisse;
  /** Nächstes Natur-Stück an Punkt p (Weltkoordinaten): stehender Zylinder (Radius r, Höhe h) um jedes Stück,
   *  p höchstens `weite` m vom Mantel entfernt. → { id, art, s, fest, r, h, x, y, z } | null */
  function finde(p, weite = 1) {
    let best = null, bd = Infinity;
    for (const o of nahe) {
      const dx = p.x - o.x, dy = p.y - o.y, dz = p.z - o.z;
      const l = Math.hypot(o.x, o.y, o.z), hoch = (dx * o.x + dy * o.y + dz * o.z) / l;
      if (hoch < -0.6 || hoch > o.h + 0.4) continue;
      const quer = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - hoch * hoch)) - o.r;
      if (quer < weite && quer < bd) { bd = quer; best = o; }
    }
    return best;
  }
  /** Alle kleinen Stücke (Gras, Blumen, Pilze, Steinchen; r ≤ rMax) im Umkreis um p (Graben/Aufschütten räumt sie mit weg). */
  function kleineIm(p, umkreis, rMax = 0.5) {
    const raus = [];
    for (const o of nahe) {
      if (o.r > rMax || o.fest) continue;
      if (Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < umkreis + o.r) raus.push(o);
    }
    return raus;
  }
  /** Alle Stücke (auch Bäume/Felsen) im Umkreis um p – z. B. was über einem Höhleneingang in der Luft stünde. */
  /** Detaillierteste Form einer Baumart/Variante (Nah-Topf): { geo, mat, tiefe } oder null – Geometrie gehört natur, nie disposen. */
  function form({ art, v = 0 }) {
    const t = STUFEN[art] ? STUFEN[art][0].pot[v % STUFEN[art][0].pot.length] : NAH[art]?.[v];
    return t?.geo && t.mat ? { geo: t.geo, mat: t.mat, tiefe: t.mat.tiefe ?? null } : null;
  }
  function alleIm(p, umkreis) { return nahe.filter((o) => Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < umkreis + o.r); }
  /** Wind: staerke 0 (still) … 2 (Sturm), richtung = Weltvektor (wird je Pflanze in den Boden gelegt). */
  function setzeWind(staerke, richtung) { wind.kwStaerke.value = staerke; wind.kwRicht.value.copy(richtung); }

  function dispose() {
    renderer?.domElement.removeEventListener('webglcontextlost', atlasVerworfen);
    atlasVerworfen();
    for (const t of toepfe) {
      if (t.mesh) { gruppe.remove(t.mesh); t.mesh.dispose(); }
      t.atlasGeo?.dispose();
      if (FUNDUS.has(t.art) || GRUPPEN.has(t.art) || FUNDE.has(t.art) || kannAstbaum(t.art) || WALD_BAUMWERK.has(t.art) || t.art === 'palme' || t.stufe === 'fern') t.geo.dispose();
    }
    engine.dispose(); engineGrob.dispose(); nadelNah.dispose(); bodenDetail?.dispose();
    for (const m of materialien.values()) { m.tiefe.dispose(); m.dispose(); }
    for (const m of bwMaterialien) m.dispose();
    waldBaumAufraeumen();
    scene.remove(gruppe);
  }
  renderer?.domElement.addEventListener('webglcontextlost', atlasVerworfen);

  /** Sichtweiten-Faktor (Grafik-Stufe), 0.5 … 1 */
  function setzeWeite(f) { weiteF = f; schmutzig = true; for (const m of materialien.values()) { if (m.userData.u) m.userData.u.kwWeite.value = m.userData.weite * f; } }
  /** Fehlersuche: Instanzen je Stufe (nah/mittel/weit/fern) und das letzte Dreiecksbudget. */
  function stufenZahl() {
    const z = { budget: letztesBudget };
    for (const t of toepfe) if (t.mesh && t.stufe) z[t.stufe] = (z[t.stufe] ?? 0) + t.mesh.count;
    return z;
  }
  return { gruppe, update, fernAtlasSchritt, stufenZahl, naheHindernisse, finde, kleineIm, alleIm, form, setzeWind, setzeWeite, neu: () => { schmutzig = true; }, dispose, get info() {
    return { anzahl, dreiecke: Math.round(dreiecke), top, atlasFertig: impostor?.fertig ?? false,
      atlasStand: impostor ? (impostor.fertig ? 'fertig' : 'nimmt auf') : atlasFehler ? 'fehler' : waldBaumFertig() ? 'wartet' : 'rinden', atlasEintraege: atlasBaeume.length, atlasTexturen: impostor?.atlas ?? null };
  } };
}
