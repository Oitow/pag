// Wildgrund-Bäume aus dem Baukasten „Baumwerk“ (engine/models/natur/baumwerk*.js, Plan docs/plaene/BAUMWERK.md B2).
// Rinde + Laub sind EINE Geometrie mit zwei Gruppen (zwei Materialien) → natur.js behandelt sie wie jeden anderen Topf
// (ein InstancedMesh, ein Schattenmaterial: nur Laub-Pixel brauchen den Alpha-Test, Attribut `laubig`).
// Wind: Baumwerk-Wind (Äste schwingen zusammen) mit den Kugelwind-Uniforms aus natur.js; Überblenden wie dort.
// Jahreszeit (J1, docs/plaene/JAHRESZEITEN.md): Laub fällt kartenweise, färbt sich je Baum, treibt hell aus, blüht; Schnee obenauf.
// Die GLSL-Teile (JZ_*) nutzt auch natur.js material() für Büsche, Kraut und Fels.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueBaumwerk } from '../../../engine/models/natur/baumwerk.js';
import { rindenTextur, laubAtlas, datenTextur } from '../../../engine/models/natur/baumwerk-texturen.js';
import { BAUMWERK_WIND_FN, BAUMWERK_SCHNEE_GLSL } from '../../../engine/render/baumwerk-material.js';
import { UEBER_ZONE_VERT_KOPF, UEBER_FRAG_KOPF, UEBER_FRAG } from '../../../engine/render/ueberblenden.js';
import { uJahr, jzArt, PHAENOLOGIE_GLSL } from './jahreszeit.js';

// Klimazonen (labore/erde/js/klimazonen.js): Varianten = gleiche Form wie die Grundart, anderes Laub (Herbst) oder Schnee obendrauf.
const VARIANTE = {
  ahornHerbst: { art: 'ahorn', palette: 'herbst' }, birkeHerbst: { art: 'birke', palette: 'herbst' }, bucheHerbst: { art: 'buche', palette: 'herbst' },
  fichteSchnee: { art: 'fichte', schnee: 1 }, tanneSchnee: { art: 'tanne', schnee: 1 }, kieferSchnee: { art: 'kiefer', schnee: 1 },
};
/** Bäume, die nur in Klimazonen wachsen (2 statt 3 Varianten: spart Atlas und Startzeit). */
export const WALD_ZONEN_BAEUME = new Set(['mammutbaum', 'urwaldriese', 'baumfarn', 'mangrove', 'kirsche', 'baobab', 'krueppelkiefer', ...Object.keys(VARIANTE)]);
export const WALD_BAUMWERK = new Set(['eiche', 'buche', 'ahorn', 'birke', 'kiefer', 'fichte', 'tanne', 'weide', ...WALD_ZONEN_BAEUME]);
/** Baumwerk-Grundart einer Streu-Art (Variante → Grundart). */
export const waldBaumBasis = (art) => VARIANTE[art]?.art ?? art;
/** Schnee 0…1 einer Streu-Art (Schnee-Varianten der Schneetaiga). */
export const waldBaumSchnee = (art) => VARIANTE[art]?.schnee ?? 0;
// Stufen: nah = volle Form mit wenig Laub-/Rindendetail (Handy), mittel = Baumwerk-LOD 1, weit = Stamm + Hauptäste + große Laubkarten
const STUFE = { nah: { lod: 0, detail: 0.35, rinde: 0.3 }, mittel: { lod: 1 }, weit: { lod: 2 } };
const HOEHE_ZU_H = 1.13;   // Baumwerk-Bäume werden ~13 % höher als ihr H → so passt die Zielhöhe fast ohne Nachskalieren

/** Geometrie einer Variante in einer Stufe. Gleiche Art + v → gleiches Skelett in jeder Stufe. → { geo, stammRadius } */
// Herbst-/Schnee-Varianten haben die Form der Grundart: deren Geometrie einmal kopieren statt neu rechnen (spart ~0,8 s Start).
// Nur Varianten 0 und 1 (Zonen-Arten haben 2); jede Kopie wird genau einmal abgeholt und dann vergessen.
const VARIANTEN_BASIS = new Set(Object.values(VARIANTE).map((x) => x.art));
const formKopien = new Map();
export function baueWaldBaum(art, v, stufe, zielHoehe) {
  const basis = waldBaumBasis(art), schluessel = `${basis}|${v}|${stufe}|${zielHoehe ?? ''}`;
  if (basis !== art && formKopien.has(schluessel)) {
    const k = formKopien.get(schluessel);
    formKopien.delete(schluessel);
    return k;
  }
  const fertig = baueWaldBaumNeu(basis, v, stufe, zielHoehe);
  if (basis === art && v < 2 && VARIANTEN_BASIS.has(art)) formKopien.set(schluessel, { geo: fertig.geo.clone(), stammRadius: fertig.stammRadius });
  return fertig;
}
function baueWaldBaumNeu(art, v, stufe, zielHoehe) {
  // Drei vorhandene Eichenformen für lichte, gemischte und dichte Bestände.
  const wuchs = art === 'eiche' ? { breite: [1.12, 1, 0.83][v] ?? 1, dichte: v === 0 ? 0.82 : 1 } : {};
  const b = baueBaumwerk(art, 31 + v * 977, { ...STUFE[stufe], ...wuchs, hoehe: zielHoehe ? zielHoehe / HOEHE_ZU_H : null });
  b.rinde.setAttribute('laubig', new THREE.BufferAttribute(new Float32Array(b.rinde.attributes.position.count), 1));
  b.laub.setAttribute('laubig', new THREE.BufferAttribute(new Float32Array(b.laub.attributes.position.count).fill(1), 1));
  const geo = mergeGeometries([b.rinde, b.laub], true);
  b.rinde.dispose(); b.laub.dispose();
  return { geo, stammRadius: b.info.trunkR };
}

const KOPF = `
uniform float kwZeit, kwStaerke, kwWeite;
uniform vec3 kwRicht, kwCam;
attribute float laubig;
varying float vLaubig;
` + UEBER_ZONE_VERT_KOPF + BAUMWERK_WIND_FN + '\n';
const KOERPER = `
#include <begin_vertex>
{
  mat4 kwM = modelMatrix * instanceMatrix;
  vec3 kwBasis = kwM[3].xyz;                       // Lage relativ zur Kamera (Floating Origin)
  vUeber = ueberZoneWert(length(kwBasis));
  vLaubig = laubig;
  bool jzWeg = jzRechne(laubig, jzHash(aWindP.z * 7.31 + aWindP.x * 1.37), jzHash(aWindP.z * 3.17 + 0.5));   // aWindP.z = Phase je Blattkarte
//SCHNEE
  if (kwStaerke > 0.0) {
    vec3 wd = transpose(mat3(kwM)) * kwRicht; wd.y = 0.0; wd = normalize(wd + vec3(1e-4, 0.0, 0.0));
    float ph0 = dot(kwBasis + kwCam, vec3(0.11, 0.07, 0.09));
    transformed += baumwerkWind(wd, ph0, kwZeit, kwStaerke * 0.6, 2.0);
  }
  if (kwWeite > 0.0) transformed *= 1.0 - smoothstep(kwWeite * 0.75, kwWeite, length(kwBasis));
  if (vUeber < 0.0 || jzWeg) transformed = vec3(0.0);   // abgefallene Karte: alle Ecken auf einen Punkt → kein Pixel, kein Schatten
}
`;

const cache = new Map();   // Art → { rinde, rindeNormal, laub, avg } – modulweit: es gibt nur EINE Natur je Seite (dispose räumt alles)
const offen = [];          // Rinden, die noch gerechnet werden (halbe Auflösung, schrittweise: kein Startruckler)
// Beim ersten Bild steht eine kleine, gemaserte Rinde bereit. Nur Arten,
// die vor der fertigen Rinde gezeichnet werden, brauchen diese Zwischenstufe.
function ersteRinde(r) {
  const basis = r.grundton, daten = new Uint8Array(32*64*4);
  for (let x=0; x<32; x++) for (let y=0; y<64; y++) {
    const i=4*(y*32+x), v=Math.PI*y/32;
    const rippe = Math.abs(Math.sin(Math.PI*x*9/32 + .44*Math.sin(v + x*Math.PI/8)));
    const k = .57 + .52*rippe + .1*Math.cos(3*v + x*Math.PI*5/16);
    for(let c=0;c<3;c++) daten[i+c]=Math.min(255,basis[c]*k);
    daten[i+3]=255;
  }
  return datenTextur(daten,32,64,true);
}
function texturen(art) {
  if (!cache.has(art)) {
    const va = VARIANTE[art];
    if (va) {   // Variante: Rinde der Grundart teilen; Schnee teilt auch das Laub, Herbst bekommt eigenes
      const t = texturen(va.art), l = va.palette ? laubAtlas(va.art, 'natural', { palette: va.palette }) : null;
      cache.set(art, l ? { ...t, laub: l.tex, avg: l.avg } : t);
    } else {
      const r = rindenTextur(art, 'natural', { klein: true, schrittweise: true }), l = laubAtlas(art);
      r.grundton = r.map.image.data.slice(0,3);
      offen.push(r);
      cache.set(art, { auftrag: r, rinde: r.map, rindeNormal: r.normal, laub: l.tex, avg: l.avg });
    }
  }
  return cache.get(art);
}
/** true, wenn alle Rinden fertig sind (erst dann Impostor-Fotos aufnehmen, sonst steht die Platzhalterfarbe darin). */
export const waldBaumFertig = () => offen.length === 0;
/** Je Bild aufrufen: rechnet offene Rindentexturen höchstens ms Millisekunden weiter. */
export function waldBaumSchritt(ms = 3) {
  const t0 = performance.now();
  while (offen.length && performance.now() - t0 < ms) if (offen[0].weiter(ms - (performance.now() - t0))) offen.shift();
}

// Laub gerastert ausblenden, wo es die Sicht versperrt: direkt vor der Kamera (unter 0,7 m weg, ab 2,4 m voll)
// und in einem Schlauch um die Sichtlinie Kamera → Figur (Figur = Szenen-Ursprung, gleitender Ursprung).
// Sonst steckt die Kamera im Weidenvorhang oder hinter Fichtenzweigen und die Figur ist verdeckt.
export const NAH_AUS = `
float nahF = clamp((length(vViewPosition) - 0.7) / 1.7, 0.0, 1.0);
vec3 spV = viewMatrix[3].xyz, frV = -vViewPosition;
float spL2 = dot(spV, spV);
if (spL2 > 1.0) {
  float st = clamp(dot(frV, spV) / spL2, 0.0, 1.0);
  nahF = min(nahF, max(clamp((length(frV - spV * st) - 0.5) / 0.9, 0.0, 1.0), smoothstep(0.82, 1.0, st)));
}
if (nahF < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > nahF) discard;
`;
// Testhilfe: ?schnee=1 → alle Natur-Materialien mit Mindest-Schnee 1 (Schneetaiga: Schnee-Varianten der Arten)
const TEST_SCHNEE = +(new URLSearchParams(globalThis.location?.search ?? '').get('schnee') ?? 0) || 0;

// ---------- Jahreszeiten (docs/plaene/JAHRESZEITEN.md, J1): Laub fällt, färbt sich, treibt aus, blüht; Schnee obenauf ----------
// Phänologie je Ecke im Vertex-Shader aus jzKlima (Instanz) + uJahr, als varying weiter. Keine Texturen, keine Draw-Calls.
// jzArtA = (sommergrün, Umfärben im Herbst [0: Textur ist schon Herbstlaub], Kraut [Grün → Stroh], Rest-Laub [Büsche behalten so viel])
// jzArtB = (minHerbst, minSchnee [−1: nie Schnee], Schnee-Rinde 0…1 [natur.js], Blüte-Anteil [0: keine Blüte]) · jzBlueteF = Blütenfarbe
// vJz = (Umfärben, frisches Laub, Blüte, Schnee) · vJzZiel = Zielfarbe (Herbstfarbe je Baum zwischen Gelb und Rot, bzw. Stroh)
// Fehlt das Attribut jzKlima (liest dann 0,0,0), bleibt alles wie im Sommer.
export const JZ_VERT_KOPF = PHAENOLOGIE_GLSL + /* glsl */`
attribute vec3 jzKlima;
uniform float uJahr;
uniform vec4 jzArtA, jzArtB;
varying vec4 vJz;
varying vec3 vJzZiel;
float jzHash(float x) { return fract(sin(x) * 43758.5453); }
// blatt: 1 = Laub, 0 = Holz/Stein · karte, karte2: Zufall 0…1, gleich für alle Ecken einer Blattkarte → true: Karte ist abgefallen
bool jzRechne(float blatt, float karte, float karte2) {
  vec3 k = jzKlima;
  vec4 p = vec4(1.0, 0.0, 0.0, 0.0);
  float gruen = 1.0, frisch = 0.0, baum = 0.5;
#ifdef USE_INSTANCING_COLOR
  baum = jzHash(dot(instanceColor, vec3(12.9898, 78.233, 37.719)) + k.z * 4321.7);   // Zufall je Baum (Tönung + Lage)
#endif
  if (k.y > 0.0 || k.x != 0.0) {
    p = jzPhaeno(k, uJahr);
    if (jzArtA.z > 0.5) gruen = jzGruen(k, uJahr);
    float s = jzSeite(k), ph = 6.2831853 * (uJahr - 0.06);
    // frisches Laub: im Frühling bis kurz vor Mittsommer, nur wo es einen echten Winter gibt
    frisch = (1.0 - jzGlatt(0.25, -0.25, cos(ph) * s)) * jzGlatt(0.75, 0.2, sin(ph) * s) * jzGlatt(9.0, 3.0, k.x - jzAmp(k));
  }
  float sg = jzArtA.x * blatt, wechsel = 1.2 * p.x * (1.0 - p.x);   // Bäume färben/fallen nicht alle am selben Tag
  float herbst = max(clamp(p.y + (baum - 0.5) * 1.2 * p.y * (1.0 - p.y), 0.0, 1.0), jzArtB.x);
  vJz.x = sg * jzArtA.y * herbst + jzArtA.z * blatt * (1.0 - gruen);
  vJz.y = sg * jzArtA.y * frisch * p.x;
  vJz.z = blatt * float(karte2 < p.z * jzArtB.w);
  vJz.w = jzArtB.y < 0.0 ? 0.0 : max(p.w, jzArtB.y);
  vJzZiel = jzArtA.z > 0.5 ? vec3(0.62, 0.55, 0.32) : mix(vec3(0.86, 0.60, 0.10), vec3(0.72, 0.20, 0.06), baum);
  return sg > 0.5 && karte > max(clamp(p.x + (baum - 0.5) * wechsel, 0.0, 1.0), jzArtA.w);
}
`;
export const JZ_FRAG_KOPF = /* glsl */`
varying vec4 vJz;
varying vec3 vJzZiel;
uniform vec3 jzBlueteF;
float jzLum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
// Herbst/Stroh: Farbton der Zielfarbe, Helligkeit der Textur (leicht angehoben) · frisch: heller, gelbgrün · Blüte: Blütenfarbe
vec3 jzFarbe(vec3 c) {
  float l = jzLum(c);
  c = mix(c, vJzZiel * (min(l, 0.3) * 1.15 / jzLum(vJzZiel)), vJz.x);
  c *= 1.0 + vec3(0.2, 0.14, -0.3) * vJz.y;
  return mix(c, jzBlueteF * (0.3 + 0.8 * min(l, 0.4)), vJz.z);
}
`;
/** Nach color_fragment: Laubfarbe zur Jahreszeit. */
export const JZ_FRAG_FARBE = 'diffuseColor.rgb = jzFarbe(diffuseColor.rgb);\n';
// Rest-Laub: Büsche ohne Äste (Laubballen) würden im Winter verschwinden – junge Büsche behalten trockenes Laub (wie Buchen-Jungwuchs).
const JZ_REST = { busch: 0.3, beerenbusch: 0.3, busch_unterholz: 0.35, zwergstrauch: 1 };
const JZ_OHNE_SCHNEE = new Set(['forelle', 'barsch', 'seerose']);   // unter/auf dem Wasser
// Schnee-Rinde (natur.js): 1 = nur auf flachen Oberseiten (Fels, Holz), 0 = auch an Flanken (Laub, Kraut)
const JZ_SCHNEE_RINDE = (a) => (a.typ === 'ohne' ? 1 : a.typ === 'kraut' ? 0.15 : 0.4);
/** Jahreszeit-Uniforms einer Streu-Art (jzArt aus jahreszeit.js) + .schluessel (gleiche Werte → Material teilen). */
export function jzUniforms(art) {
  const a = jzArt(art);
  const u = {
    uJahr,
    jzArtA: { value: new THREE.Vector4(a.typ === 'sommergruen' ? 1 : 0, VARIANTE[art]?.palette === 'herbst' ? 0 : 1, a.typ === 'kraut' ? 1 : 0, JZ_REST[art] ?? 0) },
    jzArtB: { value: new THREE.Vector4(a.minHerbst, JZ_OHNE_SCHNEE.has(art) ? -1 : Math.max(a.minSchnee, waldBaumSchnee(art), TEST_SCHNEE), JZ_SCHNEE_RINDE(a), a.bluete ? 0.5 : 0) },
    jzBlueteF: { value: new THREE.Vector3(...(a.bluete ?? [1, 1, 1])) },
  };
  Object.defineProperty(u, 'schluessel', { value: [...u.jzArtA.value.toArray(), ...u.jzArtB.value.toArray(), ...u.jzBlueteF.value.toArray()].join(',') });
  return u;
}

// natur.js-Materialien (Vertexfarben, ohne laubig/aWindP): Laub = Grün überwiegt; „Blattkarte“ = je 6 Ecken (Sammler-Geometrie ohne Index:
// Vorder- und Rückseite eines Blattdreiecks liegen hintereinander). Kraut färbt ganz. Nach dem Wind-/Ausblend-Block einsetzen.
// krone: einfache Fernform (natur.js fernForm) – Krone = alles mit Wind (Stamm hat 0), auch wenn sie golden oder rosa ist.
export const JZ_NATUR_VERT_KOPF = `#if !defined(USE_COLOR) && !defined(USE_COLOR_ALPHA)
attribute vec3 color;
#endif
` + BAUMWERK_SCHNEE_GLSL.vertKopf;
export const jzNaturKoerper = (schnee, krone = false) => `
{
  float jzId = float(gl_VertexID / 6);
  bool jzWeg = jzRechne(${krone ? 'float(wind > 0.3)' : 'max(jzArtA.z, float(color.g > color.r && color.g > color.b))'}, jzHash(jzId * 1.618 + 0.37), jzHash(jzId * 2.718 + 0.11));
  ${schnee ? BAUMWERK_SCHNEE_GLSL.vert('mat3(viewMatrix) * (modelMatrix * instanceMatrix)[1].xyz') : ''}
  if (jzWeg) transformed = vec3(0.0);
}
`;
/** Fragment-Teile für natur.js: Kopf (vor den Shader) und Einsätze nach color_fragment / normal_fragment_maps. */
export const JZ_NATUR_FRAG = {
  kopf: BAUMWERK_SCHNEE_GLSL.fragKopf + JZ_FRAG_KOPF + 'uniform vec4 jzArtB;\n',
  farbe: JZ_FRAG_FARBE,
  schnee: BAUMWERK_SCHNEE_GLSL.frag('jzArtB.z', true, 'vJz.w'),
};

function patche(m, wind, u, art, jz) {
  const tiefe = art === 'tiefe';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wind, u, jz);
    sh.vertexShader = KOPF + JZ_VERT_KOPF + (tiefe ? '' : BAUMWERK_SCHNEE_GLSL.vertKopf)
      + sh.vertexShader.replace('#include <begin_vertex>', KOERPER.replace('//SCHNEE', tiefe ? '' : BAUMWERK_SCHNEE_GLSL.vert('mat3(viewMatrix) * kwM[1].xyz')));   // „oben“ = Instanz-y (Kugelwelt!)
    let f = UEBER_FRAG_KOPF + 'varying float vLaubig;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG);
    if (tiefe) f = f.replace('#include <alphatest_fragment>', 'if (vLaubig > 0.5) {\n#include <alphatest_fragment>\n}');
    else f = f.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.28;');   // Streulicht wie natur.js
    if (art === 'laub') f = f.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + NAH_AUS)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + JZ_FRAG_FARBE)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb *= vec3(1.12, 1.18, 0.9);');   // hellere Blattunterseiten
    // Schnee (Jahreszeit bzw. Schnee-Variante als Mindestwert) auf nach oben zeigenden Zweigen und Ästen
    if (!tiefe) f = BAUMWERK_SCHNEE_GLSL.fragKopf + JZ_FRAG_KOPF + f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BAUMWERK_SCHNEE_GLSL.frag(art === 'rinde', true, 'vJz.w'));
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'wald-baumwerk-jz-' + art;
  return m;
}

/** Materialien einer Art: [rinde, laub] (Gruppen-Reihenfolge der Geometrie) + .tiefe (Schatten) + .karten (für Impostor-Fotos) + .avg (Laubfarbe). */
export function waldBaumMaterial(art, wind, u = { kwWeite: { value: 0 } }, { schnee = 0 } = {}) {
  const t = texturen(art);
  // Jahreszeit je Art (ein Shader für alle Arten); Schnee-Variante/?schnee= = Mindest-Schnee, live: mats.bwSchnee.value
  const jz = jzUniforms(art), B = jz.jzArtB.value;
  if (schnee > 0) B.y = Math.max(B.y, Math.min(1, schnee));
  const rinde = patche(new THREE.MeshStandardMaterial({ map: t.rinde, normalMap: t.rindeNormal, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.93, metalness: 0, vertexColors: true }), wind, u, 'rinde', jz);
  const laub = patche(new THREE.MeshStandardMaterial({ map: t.laub, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, vertexColors: true }), wind, u, 'laub', jz);
  // Die erste Verwendung zieht einen Auftrag genau einmal vor. Keine Arbeit
  // an abwesenden Arten auf Kosten der sichtbaren Stämme, keine neue Shader-Variante.
  const auftrag = t.auftrag;
  if (!auftrag.fertig) rinde.onBeforeRender = () => {
    if (auftrag.fertig) {
      rinde.map = auftrag.map;
      delete rinde.onBeforeRender;
      return;
    }
    if (!auftrag.vorschau) {
      auftrag.vorschau = ersteRinde(auftrag);
      const i = offen.indexOf(auftrag);
      if (i > 0) { offen.splice(i,1); offen.unshift(auftrag); }
    }
    rinde.map = auftrag.vorschau;
  };
  const mats = [rinde, laub];
  mats.tiefe = patche(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t.laub, alphaTest: 0.5 }), wind, u, 'tiefe', jz);
  mats.karten = [t.rinde, t.laub];
  mats.avg = t.avg;
  mats.jz = jz;
  mats.bwSchnee = { get value() { return B.y; }, set value(v) { B.y = v; } };
  mats.dispose = () => { rinde.dispose(); laub.dispose(); mats.tiefe.dispose(); };
  return mats;
}

/** Texturen freigeben (natur.dispose). */
export function waldBaumAufraeumen() {
  const karten = new Set();
  for (const t of cache.values()) for (const x of [t.rinde, t.rindeNormal, t.laub, t.auftrag.vorschau]) if (x) karten.add(x);
  for (const x of karten) x.dispose();
  cache.clear(); offen.length = 0; formKopien.clear();
}
