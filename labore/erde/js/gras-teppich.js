// Gras-Teppich für Wildgrund: Gras überall, komplett auf der Grafikkarte – keine Instanz-Matrizen, kein Neuaufbau in JS.
//
// So geht es:
// 1) Höhenkarte: Die Gelände-Kacheln (Ebene 5) werden ab und zu von oben (Orthokamera) in zwei kleine Bilder gezeichnet:
//    A = Höhe (16 Bit in R+G, linear filterbar, weil hi·256+lo linear ist), Gras-Menge, Trockenheit · B = Bodenfarbe.
//    → Halme stehen genau auf dem GEZEICHNETEN Boden (auch an Böschungen, nach LOD-Wechsel), nicht unter Wasser, nicht in Gruben.
// 2) Halme: je Ring ein Gitter K×K um die Kamera (InstancedBufferGeometry, nur Zellennummern). Der Vertex-Shader legt
//    jede Zelle in ein weltfestes Raster (Anker A), würfelt Lage/Höhe/Neigung aus einem Ganzzahl-Hash, liest Höhe/Menge
//    aus Bild A und baut die Halme. Nah: feines Raster, mehr Halme, mehr Segmente; fern: grobes Raster, breitere Halme.
//    Ringe blenden mit Zufallsraster ineinander, am Rand schrumpft das Gras weg (Boden-Shader hat dort schon Grasfarbe).
// 3) Licht: MeshLambert (Sonne, Himmel, Schatten, Dunst wie alles andere) + Durchscheinen gegen die Sonne.
// Kosten je Bild: ein paar Uniforms. Höhenkarte: ein WebGL2-Durchgang mit zwei Farbausgaben alle ~20 m Bewegung bzw. wenn sich das Netz ändert.
// 4) Jahreszeiten J3: Der Höhenkarten-Durchgang rechnet die Phänologie je Gelände-Eckpunkt (jzKlima, uJahr): Welke → Trockenheit
//    (A.a, Halme gelb/strohig), Schnee → weniger Gras (A.b) und in B.a (kurze Halme mit weißen Spitzen). Bodenfarbe B wird strohig.
import * as THREE from 'three';
import { PHAENOLOGIE_GLSL, uJahr } from './jahreszeit.js';

export const GRAS_EBENE = 5;   // Layer der Gelände-Kacheln für den Höhenkarten-Durchgang

// Ringe je Stufe: abst = Raster (m), bis = Außenradius (m), halme je Zelle, seg = Segmente je Halm
export const GRAS_STUFEN = [
  null,                                                                                                    // 0: aus
  { res: 512,  ringe: [{ abst: 0.36, bis: 12, halme: 3, seg: 2 }, { abst: 1.18, bis: 32, halme: 3, seg: 1 }] },
  { res: 512,  ringe: [{ abst: 0.29, bis: 15, halme: 3, seg: 2 }, { abst: 0.8, bis: 38, halme: 3, seg: 1 }, { abst: 1.6, bis: 70, halme: 2, seg: 1 }] },
  { res: 1024, ringe: [{ abst: 0.23, bis: 19, halme: 3, seg: 2 }, { abst: 0.55, bis: 45, halme: 3, seg: 2 }, { abst: 1.15, bis: 90, halme: 3, seg: 1 }] },
  { res: 1024, ringe: [{ abst: 0.18, bis: 24, halme: 4, seg: 2 }, { abst: 0.45, bis: 55, halme: 3, seg: 2 }, { abst: 0.9, bis: 120, halme: 3, seg: 1 }] },
];

/** Jahreszeiten J3: grüne Bodenfarbe → Stroh/Braun bei gleicher Helligkeit (welk 0…1). Fels, Sand und Schnee sind nicht grün
 *  und bleiben. Gemeinsam für den Gelände-Shader (planet-oberflaeche.js) und die Bodenfarbe unter den Halmen. */
export const JZ_STROH_GLSL = /* glsl */`
vec3 jzStroh(vec3 c, float welk) {
  float gruen = smoothstep(-0.02, 0.04, c.g - c.r) * smoothstep(0.02, 0.08, c.g - c.b);
  return mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(1.38, 1.12, 0.5), gruen * welk);
}
`;

const H_BEREICH = 512;   // Höhe in Bild A: ±512 m um die Kamera (1,6 cm Schritte)

const KEILE = 8;   // Sektoren um die Kamera: nur die im Blickfeld werden gezeichnet

function halmGeometrie(z, halme, segmente) {
  // Ein Grasbüschel = `halme` Halme; Halm = seg Segmente (Paare links/rechts) + Spitze. halm = (Nummer, t 0…1, Seite −1/0/1)
  const h = [], idx = [];
  for (let b = 0; b < halme; b++) {
    // Zwei lange, geschwungene Halme und kurze, gerade Austriebe dazwischen.
    const seg = b < 2 ? segmente : 1;
    const s0 = h.length / 3;
    for (let k = 0; k < seg; k++) { const t = k / seg; h.push(b, t, -1, b, t, 1); }
    h.push(b, 1, 0);
    for (let k = 0; k < seg - 1; k++) { const a = s0 + k * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    const a = s0 + (seg - 1) * 2; idx.push(a, a + 1, a + 2);
  }
  const g = new THREE.InstancedBufferGeometry();
  const n = h.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));   // Pflicht für THREE, Lage kommt aus dem Shader
  g.setAttribute('halm', new THREE.BufferAttribute(new Float32Array(h), 3));
  g.setIndex(idx);
  g.setAttribute('zelle', new THREE.InstancedBufferAttribute(z, 2));
  g.instanceCount = z.length / 2;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return g;
}

const GRAS_VERT_KOPF = /* glsl */`
attribute vec3 halm; attribute vec2 zelle;
uniform sampler2D uKarteA, uKarteB;
uniform vec3 uU, uT1, uT2, uRef, uWindRicht;
uniform vec2 uCamGitter, uRefGitter;
uniform float uS, uAbst, uVon, uVonBand, uBis, uBisBand, uBreite, uHoehe, uZeit, uWind, uAus, uNahform, uLetzter;
varying float vT;
uint grHash(uvec2 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u;
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v ^= v >> 16u; return v.x ^ v.y;
}
float grBits(uint h, uint sh, uint m) { return (float((h >> sh) & m) + 0.5) / float(m + 1u); }   // Zufall 0…1 aus einem Bitfeld des Hashes
float grFleck(vec2 p) { return 0.5 + 0.25 * sin(p.x * 1.3 + 1.7 * sin(p.y * 0.9)) + 0.25 * sin(p.y * 1.1 - p.x * 0.7 + 2.0); }   // billige Flecken ohne Hash
`;

const GRAS_VERT = /* glsl */`
vec3 grasPos = vec3(0.0), grasNorm = uU;
vT = halm.y;
{
  ivec2 zi = ivec2(floor(uCamGitter / uAbst) + zelle);
  uvec2 zu = uvec2(zi);
  uint b = uint(halm.x + 0.5);
  uint h1 = grHash(zu);                                                    // Zellwerte: 6 Bit Lage x/y, Sicht, Menge · 8 Bit Rispe
  vec2 gP = (vec2(zi) + vec2(grBits(h1, 0u, 63u), grBits(h1, 6u, 63u))) * uAbst;   // Büschel-Mitte, weltfest (Anker-Ebene)
  vec2 rel = gP - uCamGitter;
  float d = length(rel);
  vec2 refP = gP - uRefGitter;
  vec2 uv = 0.5 + refP / uS;
  // Ring: innen einblenden (wo der feinere Ring ausblendet), außen ausblenden – erst danach Bild lesen (spart die meisten Zugriffe)
  float wIn = uVonBand > 0.0 ? smoothstep(uVon - uVonBand, uVon, d) : 1.0;
  float wAus = 1.0 - smoothstep(uBis - uBisBand, uBis, d);
  // Weltfester Zeitpunkt je Horst. Um diesen Wert wachsen die Halme aus dem Boden,
  // statt als fertige Dreiecke zu springen. Volle Höhe außerhalb der Übergänge.
  float rang = 0.82 * grBits(h1, 12u, 63u);
  float wechsel = smoothstep(rang, rang + 0.18, wIn * wAus);
  float sicht = step(0.001, wechsel) * step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.495) * step(uAus, 0.99);
  // hinter der Kamera (Höhe grob = Augenhöhe): weglassen – spart rund die Hälfte der Arbeit
  vec4 vGrob = viewMatrix * vec4(uRef + uT1 * refP.x + uT2 * refP.y, 1.0);
  sicht *= step(vGrob.z, 2.5 + uAbst * 2.0);
  vec4 A = vec4(0.0);
  float horst = 0.0;
  if (sicht > 0.5) {
    A = textureLod(uKarteA, uv, 0.0);
    // Zusammenhängende Horste mit niedrigen Säumen und höheren Halmen in der Mitte.
    horst = grFleck(gP * 0.72);
    float menge = A.b * (0.27 + 0.78 * grFleck(gP * 0.16) + 0.74 * horst);
    sicht = step(grBits(h1, 18u, 63u), menge);
  }
  float hRel = (A.r * 65280.0 + A.g * 255.0) / 65535.0 * ${(2 * H_BEREICH).toFixed(1)} - ${H_BEREICH.toFixed(1)};
  if (sicht > 0.5) {
    uint h2 = grHash(uvec2(zu.x * 2654435761u + b * 40503u + 17u, zu.y + 0x68e31da4u));        // Halmwerte: Richtung, Abstand, Höhe, Neigung
    uint h3 = grHash(uvec2(zu.y * 2246822519u + b * 61561u + 5u, zu.x + 0x2f0b4a27u));         // Breite, Zitterfrequenz, -phase, Helligkeit
    vec4 bodenB = textureLod(uKarteB, uv, 0.0);                              // rgb = Bodenfarbe, a = Schnee der Jahreszeit
    float imSchnee = smoothstep(0.15, 0.6, bodenB.a);
    float ang = grBits(h2, 0u, 255u) * 6.2832;
    vec2 aus2 = vec2(cos(ang), sin(ang));
    vec3 vor = uT1 * aus2.x + uT2 * aus2.y;                                  // Büschel fächert nach außen: Halm neigt sich vom Büschelmittelpunkt weg
    vec3 seit = cross(uU, vor);                                              // Breitenrichtung quer dazu
    refP += aus2 * (grBits(h2, 8u, 255u) * uAbst * 0.32);
    // Innen und außen gleiche Wuchshöhe. Nur am letzten Ring ins flache Wiesenbild auslaufen.
    float rand = 1.0 - smoothstep(uBis - uBisBand * 2.0, uBis, d) * uLetzter;
    float hoehe = uHoehe * (0.5 + 0.85 * grBits(h2, 16u, 255u)) * (0.55 + 0.6 * A.b) * (0.35 + 0.65 * rand) * (1.0 - uAus);   // uAus: beim Hochfliegen sanft einziehen
    hoehe *= (0.69 + 0.85 * horst) * (1.0 - 0.6 * imSchnee);                                           // im Schnee schauen nur kurze Spitzen heraus
    float breite = uBreite * 1.6 * (0.7 + 0.6 * grBits(h3, 0u, 255u));
    // Neigung: Fächer nach außen + Wind (große Böen-Wellen übers Feld + Zittern)
    vec3 wd = uWindRicht - uU * dot(uWindRicht, uU);
    float boe = 0.5 + 0.5 * sin(uZeit * 1.3 - dot(gP, vec2(0.23, 0.17)) * (1.0 + 0.3 * sin(uZeit * 0.11)));
    float zittern = sin(uZeit * (5.0 + 3.0 * grBits(h3, 8u, 255u)) + grBits(h3, 16u, 255u) * 6.28) * 0.12;
    vec3 neig = vor * (0.12 + 0.6 * grBits(h2, 24u, 255u)) + wd * uWind * (0.15 + 0.65 * boe * boe) + seit * zittern * uWind;
    float t = halm.y;
    float biege = t * t;
    // Schleppende, schmalere Halme mit unterschiedlich hohen Spitzen.
    float bogenF = 1.0;
    float band = 1.0 - t * 0.7;
    if (uNahform > 0.0) {
      hoehe *= mix(0.60, 1.04, grBits(h3, 10u, 63u));
      breite *= mix(0.54, 0.77, grBits(h2, 14u, 31u));
      bogenF = 1.18;
      band = 0.84 + 0.25 * t - 0.94 * t * t;
    }
    if (b >= 2u && uNahform > 0.0) {
      hoehe *= 0.76;
      breite *= 1.24;
    }
    hoehe *= wechsel;
    breite *= 0.35 + 0.65 * wechsel;
    vec3 fuss = uRef + uT1 * refP.x + uT2 * refP.y + uU * (hRel - 0.03 - 0.06 * uAbst);
    grasPos = fuss + uU * hoehe * t * (1.0 - 0.3 * biege * min(1.0, length(neig))) + neig * hoehe * biege * bogenF
            + seit * breite * halm.z * band;
    // Rundung: Normale über die Halmbreite kippen → Licht/Schatten-Verlauf im Halm
    grasNorm = normalize(uU + 0.45 * normalize(neig + vor * 0.3) + 0.35 * halm.z * seit);
    // Farbe: unten dunkel/satt, Spitze heller und gelblich; je Büschel blaugrün ↔ gelblich; ~3 % Büschel mit Samenrispen
    vec3 boden = bodenB.rgb;
    float fl = grFleck(gP * 0.07 + 3.0);
    vec3 gras = mix(vec3(0.072, 0.158, 0.055), vec3(0.37, 0.275, 0.108), clamp(A.a + 0.3 * (fl - 0.5), 0.0, 1.0));
    vec3 c = mix(boden, gras, 0.66) * mix(vec3(1.17, 1.05, 0.83), vec3(0.81, 0.98, 1.12), horst) * (0.82 + 0.36 * grBits(h3, 24u, 255u));
    // Mit der Entfernung nähert sich das Gras der im selben Durchgang erfassten Bodenfarbe.
    c = mix(c, boden, (1.0 - rand) * 0.65);
    vec3 spitze = c * vec3(1.42, 1.32, 1.06) + vec3(0.037, 0.033, 0.008);
    c *= mix(0.3, 1.0, smoothstep(0.0, 0.6, t));
    c = mix(c, spitze, smoothstep(0.45, 1.0, t));
    if (t > 0.99 && grBits(h1, 24u, 255u) > 0.97) c = mix(spitze, vec3(0.76, 0.57, 0.27), 0.68);   // Samenrispe (nur oberste Vertexreihe)
    c = mix(c, vec3(0.86, 0.88, 0.92), imSchnee * smoothstep(0.35, 1.0, t));   // Schnee auf den Spitzen
    vColor = c;
  } else vColor = vec3(0.0);
}
`;

const KARTE_VERT = /* glsl */`
attribute float nass; attribute vec2 gras; attribute vec3 jzKlima;
uniform vec3 uU; uniform float uJahr;
varying float vH, vNass; varying vec2 vGras; varying vec3 vFarbe; varying vec3 vRelW; varying vec2 vJz;
${PHAENOLOGIE_GLSL}
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vRelW = w.xyz; vH = dot(w.xyz, uU); vNass = nass; vGras = gras;
  // Jahreszeit (wie planet-oberflaeche.js): x = Welke 0…1, y = Schnee 0…1
  vJz = vec2(smoothstep(0.0, 0.7, 1.0 - jzGruen(jzKlima, uJahr)), jzPhaeno(jzKlima, uJahr).w);
#ifdef USE_COLOR
  vFarbe = color;
#else
  vFarbe = vec3(0.5);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export function createGrasTeppich({ renderer, scene, camera = null, loch = null, waldboden = false }) {
  const gruppe = new THREE.Group();
  gruppe.frustumCulled = false;
  scene.add(gruppe);
  const lochU = loch?.uniforms || {}, lochGlsl = loch?.glsl || 'varying vec3 vRelW;\nbool imLoch(vec3 p) { return false; }\n';

  // --- Höhenkarte ---
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  ortho.layers.set(GRAS_EBENE);
  const kU = { uU: { value: new THREE.Vector3(0, 1, 0) }, uJahr };
  // WebGL2 schreibt beide Karten mit identischer Tiefe. Three r170 verwendet Ausgabe 0 für gl_FragColor.
  const kartenMaterial = new THREE.ShaderMaterial({
    uniforms: { ...kU, ...lochU }, vertexColors: true, vertexShader: KARTE_VERT,
    fragmentShader: /* glsl */`varying float vH, vNass; varying vec2 vGras; varying vec3 vFarbe; varying vec2 vJz;
layout(location = 1) out vec4 bodenBild;
${JZ_STROH_GLSL}
${lochGlsl}
void main() {
  bodenBild = vec4(jzStroh(vFarbe, vJz.x), vJz.y);
  float menge = vGras.x * (1.0 - smoothstep(0.488, 0.5, vNass));   // 0.502 = Uferlinie: am Wasser kein Gras
  menge *= 1.0 - smoothstep(0.5, 0.9, vJz.y);                       // unter geschlossener Schneedecke kein Gras
  if (imLoch(vRelW)) menge = 0.0;
  float t = clamp((vH + ${H_BEREICH.toFixed(1)}) / ${(2 * H_BEREICH).toFixed(1)}, 0.0, 1.0) * 65535.0;
  float hi = floor(t / 256.0);
  gl_FragColor = vec4(hi / 255.0, (t - hi * 256.0) / 255.0, menge, 1.0 - (1.0 - vGras.y) * (1.0 - vJz.x));   // Trockenheit + Welke
}` });
  let ziel = null;

  // --- Halme ---
  const gemeinsam = {
    uKarteA: { value: null }, uKarteB: { value: null }, uU: kU.uU, uT1: { value: new THREE.Vector3(1, 0, 0) }, uT2: { value: new THREE.Vector3(0, 0, 1) },
    uRef: { value: new THREE.Vector3() }, uWindRicht: { value: new THREE.Vector3(1, 0, 0) }, uCamGitter: { value: new THREE.Vector2() },
    uRefGitter: { value: new THREE.Vector2() }, uS: { value: 256 }, uZeit: { value: 0 }, uWind: { value: 0.3 }, uAus: { value: 1 },
  };
  let ringe = [], stufe = 0, S = 256;
  function baueRinge(n) {
    const mats = new Set();
    for (const r of ringe) { gruppe.remove(r.mesh); r.mesh.geometry.dispose(); mats.add(r.mesh.material); }
    for (const m of mats) m.dispose();
    ringe = [];
    ziel?.dispose();
    ziel = null;
    hatKarte = false; // Auch bei stehender Kamera nach einem Profilwechsel sofort befüllen.
    gemeinsam.uKarteA.value = gemeinsam.uKarteB.value = null;
    stufe = n;
    const st = GRAS_STUFEN[n];
    if (!st) return;
    const bisMax = st.ringe[st.ringe.length - 1].bis;
    S = Math.ceil(((bisMax + 4) * 2) / 0.76);
    ziel = new THREE.WebGLRenderTarget(st.res, st.res, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    gemeinsam.uKarteA.value = ziel.textures[0]; gemeinsam.uKarteB.value = ziel.textures[1]; gemeinsam.uS.value = S;
    let von = 0, vonBand = 0;
    st.ringe.forEach((rg, ri) => {
      const band = Math.max(2.5, rg.bis * 0.14);
      const K = Math.ceil((2 * (rg.bis + rg.abst)) / rg.abst) + 2;
      const eigen = { uLetzter: { value: ri === st.ringe.length - 1 ? 1 : 0 }, uAbst: { value: rg.abst }, uVon: { value: von }, uVonBand: { value: vonBand }, uBis: { value: rg.bis }, uBisBand: { value: band },
        uBreite: { value: 0.018 * Math.pow(rg.abst / 0.26, 0.75) * (4 / (rg.halme + 1)) }, uHoehe: { value: 0.36 }, uNahform: { value: waldboden && ri === 0 && rg.seg > 1 ? 1 : 0 } };   // etwas zierlicher (Knöchel- bis Wadenhöhe)
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, gemeinsam, eigen);
        sh.vertexShader = GRAS_VERT_KOPF + sh.vertexShader
          .replace('#include <color_vertex>', '#include <color_vertex>\n' + GRAS_VERT)
          .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = grasNorm;')
          .replace('#include <begin_vertex>', 'vec3 transformed = grasPos;');
        sh.fragmentShader = 'varying float vT;\n' + sh.fragmentShader
          // beide Seiten gleich beleuchtet (Normale zeigt immer nach oben, nicht zur Kamera geklappt)
          .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;')
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{ // Gegenlicht: Sonne hinter dem Halm → Spitzen leuchten grün-gelb durch
  float tr = pow(max(dot(normalize(-vViewPosition), -directionalLights[0].direction), 0.0), 4.0);
  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.1, 1.25, 0.6) * directionalLights[0].color * tr * vT * vT * 0.45;
  // Glanz: schwacher Spekular + flache Aufhellung der Spitzen bei Sonne im Rücken der Kamera
  vec3 gV = normalize(vViewPosition), gL = directionalLights[0].direction;
  // (Lambert zählt directSpecular nicht mit → auf directDiffuse; ein pow reicht)
  float sp = pow(max(dot(normal, normalize(gL + gV)), 0.0), 16.0) * 0.25 + max(dot(gL, gV), 0.0) * 0.06;
  reflectedLight.directDiffuse += directionalLights[0].color * vec3(1.0, 0.95, 0.75) * sp * vT * vT;
}
#endif`);
      };
      mat.customProgramCacheKey = () => 'gras-teppich-3';
      // Nur Zellen im Ring (statt K×K-Quadrat), aufgeteilt in Keile (Blickrichtung) + Mitte (immer)
      const innen = Math.max(0, von - vonBand - 2 * rg.abst), aussen = rg.bis + 2 * rg.abst, mitte = Math.max(4, 6 * rg.abst);
      const h = K >> 1, teile = Array.from({ length: KEILE + 1 }, () => []);
      for (let j = -h; j <= h; j++) for (let i = -h; i <= h; i++) {
        const dd = Math.hypot(i, j) * rg.abst;
        if (dd < innen || dd > aussen) continue;
        const k = dd < mitte ? KEILE : Math.floor(((Math.atan2(j, i) / (2 * Math.PI)) + 1) * KEILE) % KEILE;
        teile[k].push(i, j);
      }
      teile.forEach((zellen, k) => {
        if (!zellen.length) return;
        // Ganzzahlige Rasterversätze (maximal ±136 auf Ultra) passen verlustfrei in 16 Bit.
        const mesh = new THREE.Mesh(halmGeometrie(new Int16Array(zellen), rg.halme, rg.seg), mat);
        mesh.frustumCulled = false;
        mesh.receiveShadow = ri < 2;   // nur die nahen Ringe bekommen Schatten (spart Fragmentarbeit)
        mesh.castShadow = false;
        mesh.matrixAutoUpdate = false;
        gruppe.add(mesh);
        ringe.push({ mesh, keil: k < KEILE ? k : -1, r0: Math.max(mitte, innen), r1: aussen, dreiecke: mesh.geometry.instanceCount * (mesh.geometry.index.count / 3) });
      });
      von = rg.bis; vonBand = band;
    });
  }

  // --- Lage ---
  const anker = new THREE.Vector3(), ref = new THREE.Vector3(), d = new THREE.Vector3();
  let hatAnker = false, hatKarte = false, karteT = 99, schmutzig = true;
  const altBg = { c: new THREE.Color() };
  function neuerAnker(cam) {
    anker.copy(cam); hatAnker = true; hatKarte = false;
    const U = kU.uU.value.copy(cam).normalize();
    const hilf = Math.abs(U.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    gemeinsam.uT2.value.crossVectors(U, hilf).normalize();
    gemeinsam.uT1.value.crossVectors(gemeinsam.uT2.value, U).normalize();   // = Bild-x der Orthokamera (up = T2, Blick −U)
  }
  const gitter = (p, out) => { d.subVectors(p, anker); return out.set(d.dot(gemeinsam.uT1.value), d.dot(gemeinsam.uT2.value)); };

  function zeichneKarte(cam) {
    ref.copy(cam);
    gitter(ref, gemeinsam.uRefGitter.value);
    const U = kU.uU.value;
    ortho.left = -S / 2; ortho.right = S / 2; ortho.top = S / 2; ortho.bottom = -S / 2;
    ortho.position.copy(U).multiplyScalar(1500);
    ortho.up.copy(gemeinsam.uT2.value);
    ortho.lookAt(0, 0, 0);
    ortho.updateProjectionMatrix(); ortho.updateMatrixWorld();
    const bg = scene.background, ov = scene.overrideMaterial, ziel0 = renderer.getRenderTarget();
    const sAuto = renderer.shadowMap.autoUpdate, sNeu = renderer.shadowMap.needsUpdate;
    renderer.getClearColor(altBg.c); const alpha = renderer.getClearAlpha();
    scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
    renderer.setClearColor(0x000000, 0);
    try {
      scene.overrideMaterial = kartenMaterial;
      renderer.setRenderTarget(ziel);
      if (!renderer.autoClear || !renderer.autoClearColor || !renderer.autoClearDepth) renderer.clear();
      renderer.render(scene, ortho);
    } finally {
      scene.overrideMaterial = ov; scene.background = bg; renderer.setRenderTarget(ziel0);
      renderer.setClearColor(altBg.c, alpha);
      renderer.shadowMap.autoUpdate = sAuto; renderer.shadowMap.needsUpdate = sNeu;
    }
    hatKarte = true; karteT = 0; schmutzig = false;
  }

  const tmp2 = new THREE.Vector2();
  /** Jedes Bild. cam = Weltlage (Kamera im Ursprung gezeichnet), an = Gras zeigen, aus 0…1 = einziehen (Höhe), wind 0…2, windRicht = Weltvektor. */
  function update(dt, cam, { an = true, aus = 0, zeit = 0, wind = 0.5, windRicht = null } = {}) {
    gruppe.visible = an && stufe > 0 && aus < 0.99;
    if (!gruppe.visible) return;
    if (!hatAnker || cam.distanceTo(anker) > 900) neuerAnker(cam);
    karteT += dt;
    gitter(cam, gemeinsam.uCamGitter.value);
    // Karte neu: wenn die Kamera aus der Mitte wandert, oder das Netz sich änderte (höchstens alle 0,4 s)
    const weg = hatKarte ? tmp2.copy(gemeinsam.uCamGitter.value).sub(gemeinsam.uRefGitter.value).length() : Infinity;
    if (!hatKarte || weg > S * 0.1 || (schmutzig && karteT > 0.4) || karteT > 4) zeichneKarte(cam);
    gemeinsam.uRef.value.subVectors(ref, cam);
    gemeinsam.uZeit.value = zeit;
    gemeinsam.uWind.value = wind;
    if (windRicht) gemeinsam.uWindRicht.value.copy(windRicht);
    gemeinsam.uAus.value = aus;
    keileWaehlen();
  }
  // Keile hinter/neben dem Blickfeld weglassen (der Shader verwirft dort zwar auch, aber erst nach der Vertex-Arbeit).
  // Getestet von der echten Kameralage aus (3rd-Person: Kamera steht hinter der Figur = Keil-Spitze).
  const blick = new THREE.Vector3();
  const winkel = (w) => Math.atan2(Math.sin(w), Math.cos(w));
  function keileWaehlen() {
    if (!camera) return;
    camera.getWorldDirection(blick);
    const T1 = gemeinsam.uT1.value, T2 = gemeinsam.uT2.value;
    const fx = blick.dot(T1), fy = blick.dot(T2), fz = blick.dot(kU.uU.value);
    const ox = camera.position.dot(T1), oy = camera.position.dot(T2);
    const alle = fz < -0.6 || Math.hypot(fx, fy) < 0.3;   // steil nach unten: alles nah sichtbar
    const a = Math.atan2(fy, fx), ca = Math.cos(a), sa = Math.sin(a);
    const halb = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect) + 0.15;
    const dw = 2 * Math.PI / KEILE;
    for (const r of ringe) {
      if (r.keil < 0 || alle) { r.mesh.visible = true; continue; }
      const w0 = r.keil * dw;
      let sicht = false;
      // Randpunkte des Keils im Blickkegel?
      for (let u = 0; u <= 2 && !sicht; u++) for (let v = 0; v <= 2 && !sicht; v++) {
        const w = w0 + dw * u / 2, rr = r.r0 + (r.r1 - r.r0) * v / 2;
        sicht = Math.abs(winkel(Math.atan2(rr * Math.sin(w) - oy, rr * Math.cos(w) - ox) - a)) < halb;
      }
      // Blickachse läuft durch den Keil (schmales Hochformat-Blickfeld)?
      for (let t = 2; t < r.r1 * 1.5 && !sicht; t *= 1.6) {
        const px = ox + ca * t, py = oy + sa * t, rr = Math.hypot(px, py);
        sicht = rr >= r.r0 && rr <= r.r1 && winkel(Math.atan2(py, px) - (w0 + dw / 2)) * 1 <= dw / 2 && winkel(Math.atan2(py, px) - (w0 + dw / 2)) >= -dw / 2;
      }
      r.mesh.visible = sicht;
    }
  }
  /** Gelände hat sich geändert (Kacheln getauscht, gegraben) → Höhenkarte bald neu. */
  const neu = () => { schmutzig = true; };
  function setzeStufe(n) { if (n !== stufe) baueRinge(n); }
  function dispose() { baueRinge(0); kartenMaterial.dispose(); scene.remove(gruppe); }
  return { update, neu, setzeStufe, dispose, gruppe, get info() {
    let dr = 0;
    let sicht = 0;
    for (const r of ringe) { dr += r.dreiecke; if (gruppe.visible && r.mesh.visible) sicht += r.dreiecke; }
    return { stufe, dreieckeMax: dr, dreieckeGezeichnet: sicht };
  } };
}
