// Ferne Baumkronen aus den vorhandenen, an Geländekacheln gebundenen Punkten.
// Ein Punkt je Baum oder Baumgruppe, mit Silhouetten statt zusätzlicher Geometrie.
// Jahreszeit (Plan JAHRESZEITEN J2): Phänologie je Punkt aus jzKlima + uJahr (jahreszeit.js). Laub-Punkte werden kahl
// (dünner, graubraun, durchsichtiger) und im Herbst bunt, Nadeln im Winter weißlich. Ohne jzKlima (Attribut fehlt): Sommer.
import * as THREE from 'three';
import { DUNST_GLSL, DUNST_U } from './dunst.js?v=20261212-dunst2';
import { UEBER_FRAG_KOPF } from '../../../engine/render/ueberblenden.js';
import { uJahr, PHAENOLOGIE_GLSL } from './jahreszeit.js';
import { WALD_UEBERGANG, waldAusblendMitte } from './wald-lod.js';

const ende = (waldAusblendMitte(1) + 12) / WALD_UEBERGANG;

const vertexShader = `
attribute float groesse;
attribute float art;
attribute vec3 farbe;
attribute vec3 jzKlima;
uniform float uPixel, uLodPixel, uNah, uMarkeNah, uMarkeBlende, uJahr;
uniform vec3 uPlanetCam;
varying vec3 vFarbe, vRicht, vProfil, vOben;
varying vec4 vJz;
${PHAENOLOGIE_GLSL}
#ifdef WALDMARKEN
attribute vec3 markeMitte;
varying vec2 vBild;
#else
attribute float reichweite;
#endif
#include <common>
#include <logdepthbuf_pars_vertex>

void main() {
  #ifdef WALDMARKEN
  vec3 mitte = markeMitte;
  #else
  vec3 mitte = position;
  #endif
  vec4 mv = modelViewMatrix * vec4(mitte, 1.0);
  // Instanzen und CPU-Auswahl messen ab dem Spieler. Die Schulterkamera
  // darf den Wechsel bei einem Schwenk nicht um mehrere Meter verschieben.
  vec3 relativ = (modelMatrix * vec4(mitte, 1.0)).xyz;
  float abstand = length(relativ);
  #ifndef WALDMARKEN
  // Die logische Bildhöhe bleibt auch beim Umschalten der Auto-Auflösung gleich.
  if (abstand > reichweite * uLodPixel) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }
  #endif
  vec3 senkrecht = normalize(relativ + uPlanetCam);
  vec3 oben = mat3(viewMatrix) * senkrecht;
  // Beim Überflug muss wie bei den Nahbäumen der Stammfuß die Übergabe auslösen.
  float fussAbstand = length(relativ - senkrecht * groesse * 0.45);
  #ifdef WALDMARKEN
  float variante = fract(dot(senkrecht, vec3(1901.71, 3837.69, 5871.37)));
  float deckung = smoothstep(uMarkeNah - uMarkeBlende, uMarkeNah, fussAbstand);
  #else
  // Die lokale Position springt bei einer Kachelteilung, Höhe und Färbung bleiben.
  float variante = fract(groesse * 0.3791 + farbe.g * 23.17);
  float deckung = smoothstep(uNah, uNah * ${ende.toFixed(7)}, fussAbstand);
  #endif
  #ifdef WALDMARKEN
  if (fract(variante * 97.31 + 0.137) > smoothstep(1.2, 3.0, groesse * uLodPixel / max(abstand, 1.0))) deckung = 0.0;
  #endif
  if (deckung < 0.015) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    return;
  }

  // Projektion des radialen Wuchses: Am Hang bleibt der Stamm senkrecht,
  // beim Überfliegen verkürzt er sich und die Krone bleibt sichtbar.
  vec2 achse = oben.xy + mv.xy * (oben.z / max(1.0, -mv.z));
  float laenge = length(achse);
  vec2 bildOben = mix(vec2(0.0, 1.0), achse / max(0.001, laenge), smoothstep(0.07, 0.2, laenge));
  bildOben = length(bildOben) > 0.01 ? normalize(bildOben) : vec2(0.0, 1.0);
  vOben = vec3(bildOben, clamp(laenge, 0.0, 1.0));
  vProfil = vec3(variante, art, deckung);
  // Jahreszeit je Punkt: (laub, herbst, –, schnee); nur Laub-Punkte (art 1) werfen Laub ab und färben sich
  vec4 jzP = dot(jzKlima, jzKlima) < 1e-8 ? vec4(1.0, 0.0, 0.0, 0.0) : jzPhaeno(jzKlima, uJahr);
  float jzLw = art > 0.5 && art < 1.5 ? 1.0 : 0.0;
  // nicht alle Bäume am selben Tag (wie die 3D-Bäume, Zufall = variante)
  float jzL = clamp(jzP.x + (variante - 0.5) * 1.2 * jzP.x * (1.0 - jzP.x), 0.0, 1.0);
  float jzH = clamp(jzP.y + (variante - 0.5) * 1.2 * jzP.y * (1.0 - jzP.y), 0.0, 1.0);
  vJz = vec4(mix(1.0, jzL, jzLw), jzH * jzLw, 0.0, jzP.w);
  // Die ganze Krone teilt die Farbe. Herbsttönung nur einmal pro Baum auswerten.
  if (art < 0.5) {
    vFarbe = farbe * vec3(0.89, 0.98, 1.05);
  } else {
    vec3 blaetter = farbe * mix(vec3(0.85, 0.95, 1.06), vec3(1.08, 0.93, 0.82), variante);
    // Herbst: Ton je Baum zwischen Gelb und Rot (wie die Fotos, hier im Ausgaberaum), Helligkeit bleibt; kahl: graubraune Zweige
    vec3 herbstTon = pow(mix(vec3(0.86, 0.60, 0.10), vec3(0.72, 0.20, 0.06), variante), vec3(0.4545));
    blaetter = mix(blaetter, herbstTon * (dot(blaetter, vec3(0.2126, 0.7152, 0.0722)) / dot(herbstTon, vec3(0.2126, 0.7152, 0.0722))), vJz.y * smoothstep(0.0, 0.06, blaetter.g - blaetter.r));   // nur grünes Laub
    blaetter = mix(vec3(0.27, 0.245, 0.215), blaetter, vJz.x);
    vFarbe = blaetter;
  }
  vRicht = mv.xyz;
  #ifdef WALDMARKEN
  // Quads behalten auch nahe der Überblendzone ihre volle Größe. Punkt-Sprites sind auf 64 Pixel begrenzt.
  vBild = position.xy;
  mv.xy += position.xy * groesse;
  #else
  // Größe wie beim Quad aus der Kameratiefe. Sonst schrumpfen Bäume am Bildrand beim Schwenk.
  gl_PointSize = clamp(groesse * uPixel / max(1.0, -mv.z), 1.0, 64.0);
  #endif
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;

const fragmentShader = `
uniform vec3 uLicht, uNebelFarbe, uSonneV, uSonneFarbe;
uniform float uNebelDichte;
uniform vec4 uDunstU;
varying vec3 vFarbe, vRicht, vProfil, vOben;
varying vec4 vJz;
#include <logdepthbuf_pars_fragment>
${DUNST_GLSL}
#ifdef WALDMARKEN
varying vec2 vBild;
${UEBER_FRAG_KOPF}
#endif

float kronenLappen(vec2 p, vec2 mitte, vec2 radius) {
  vec2 q = (p - mitte) / radius;
  return dot(q, q);
}

// Gefächerte, überhängende Wedel in der Punkt-Silhouette; keine zusätzlichen Vertices.
float palmWedel(vec2 p, float seite, float laenge, float bogen, float fall) {
  float t = p.x * seite / laenge;
  float mitte = t * (bogen - fall * t);
  float breite = (0.008 + 0.035 * sin(3.14159 * clamp(t, 0.0, 1.0))) * (1.0 - 0.7 * t);
  return step(0.0, t) * (1.0 - step(1.0, t)) * (1.0 - step(breite, abs(p.y - mitte)));
}

void main() {
  #ifdef WALDMARKEN
  if (ueberRaster() >= vProfil.z) discard;
  vec2 bild = vBild;
  #else
  if (vProfil.z < 0.995 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vProfil.z) discard;
  vec2 bild = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
  #endif
  vec2 rechts = vec2(vOben.y, -vOben.x);
  float x = dot(bild, rechts);
  float y = dot(bild, vOben.xy) / max(0.54, vOben.z) + 0.45;
  float variante = vProfil.x;
  float neigung = (variante - 0.5) * 0.19;
  float stammX = neigung * y;
  float laub;
  float relief;
  float schneeMuster = 0.3;   // wie viel der Krone der Schnee bedeckt
  float kahl = 1.0 - vJz.x;

  if (vProfil.y < 0.5) {
    // Gestaffelte Astkränze: von schmalen Fichten bis zu breiten, alten Tannen.
    float ast = y + abs(x - stammX) * (0.18 + 0.22 * variante) + 0.09 * x;
    float etage = 1.0 - abs(fract(ast * (5.0 + 3.0 * variante)) * 2.0 - 1.0);
    float breite = (1.0 - y) * (0.27 + 0.20 * variante) * (0.68 + 0.32 * etage);
    float rand = abs(x - stammX) / max(0.015, breite);
    laub = step(0.15 + 0.12 * variante, y) * (1.0 - step(0.98, y)) * (1.0 - step(1.0, rand));
    relief = 0.12 * etage + 0.1 * (1.0 - min(rand, 1.0));
    schneeMuster = 0.1 + 0.85 * smoothstep(0.45, 0.85, etage);   // Schnee oben auf den Astkränzen, darunter bleibt es grün
  } else if (vProfil.y < 1.5) {
    // Gestaffelte, asymmetrische Lappen statt einer annähernd runden Krone.
    vec2 p = vec2((x - stammX) * (0.90 + 0.25 * variante), y);
    float kopf = kronenLappen(p, vec2(-0.075 + 0.12 * variante, 0.74), vec2(0.20, 0.23));
    float links = kronenLappen(p, vec2(-0.22 + 0.07 * variante, 0.53 + 0.17 * variante), vec2(0.17, 0.12 + 0.06 * variante));
    float rechtsA = kronenLappen(p, vec2(0.20, 0.66 - 0.18 * variante), vec2(0.18, 0.18));
    // Tieferer Austrieb zwischen den seitlichen Ästen bindet die Krone an den Stamm.
    float innen = kronenLappen(p, vec2(0.0, 0.53), vec2(0.17, 0.18));
    float rand = min(min(kopf, innen), min(links, rechtsA));
    laub = 1.0 - step(1.0 - 0.22 * kahl, rand);   // kahl: Krone dünner …
    // … und durchsichtig (nur das Zweiggerüst bleibt, Raster wie das Überblenden)
    if (kahl > 0.01 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)) + 0.37)) > 1.0 - 0.55 * kahl) laub = 0.0;
    relief = 0.25 * (1.0 - min(rand, 1.0)) - 0.07;
    schneeMuster = 0.22;
  } else {
    vec2 p = vec2(x - neigung * 0.82, y - 0.80);
    laub = max(palmWedel(p, -1.0, 0.39, 0.31, 0.48), palmWedel(p, 1.0, 0.44, 0.23, 0.37));
    laub = max(laub, max(palmWedel(p, -1.0, 0.28, 0.52, 0.31), palmWedel(p, 1.0, 0.26, 0.62, 0.43)));
    laub = max(laub, 1.0 - step(1.0, kronenLappen(p, vec2(0.0, 0.025), vec2(0.08, 0.065))));
    relief = max(0.0, p.y) * 0.5;
  }

  bool palme = vProfil.y > 1.5;
  float stammHoehe = palme ? 0.81 : 0.51;
  float stammBreite = palme ? 0.59 : 1.0;
  bool stamm = y >= 0.0 && y < stammHoehe && abs(x - stammX) < mix(0.036, 0.021, y) * stammBreite && vOben.z > 0.45;
  if (laub < 0.5 && !stamm) discard;
  #include <logdepthbuf_fragment>

  float sonnenSeite = dot(uSonneV.xy, rechts);
  // Kühler Kronenfuß, helle Wipfel. Auch kleine Silhouetten behalten
  // die Lichtseite bei einem Kamerawechsel und werden nicht tiefschwarz.
  float gipfel = smoothstep(0.28, 0.94, y);
  float licht = 0.76 + 0.24 * gipfel + relief + 0.43 * x * sonnenSeite;
  vec3 farbe = laub > 0.5 ? vFarbe * licht : vec3(0.17, 0.153, 0.126);
  farbe *= mix(vec3(0.87, 0.96, 1.09), vec3(1.11, 1.035, 0.93), gipfel);
  if (laub > 0.5) farbe = mix(farbe, vec3(0.78, 0.84, 0.92) * (0.85 + 0.25 * y), vJz.w * schneeMuster);   // Winter: weißlich
  // gleiche Kurve wie das Gelände, MIT Höhenabnahme: sonst leuchten ferne Bäume vom Berg aus weiß über dem Boden (Regen)
  float nebel = dunstAnteil(dunstHoehe(uNebelDichte, uDunstU, vRicht), -vRicht.z);
  vec3 luft = uNebelFarbe + dunstGlanz(vRicht, uSonneV, uSonneFarbe, nebel);
  gl_FragColor = vec4(mix(farbe * uLicht, luft, nebel), 1.0);
}`;

export function createPlanetFernwald(uniforms, { marken = false } = {}) {
  uniforms.uJahr = uJahr;   // dasselbe Objekt (planet.js setzt es je Bild), nicht kopieren
  uniforms.uDunstU = { value: DUNST_U };   // dunst.js setzt es je Bild
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, defines: marken ? { WALDMARKEN: 1 } : {} });
  m.defaultAttributeValues = { ...m.defaultAttributeValues, jzKlima: [0, 0, 0] };   // fehlt das Klima (Fernmarken): Sommer
  return m;
}

export function baueFernmarken(daten, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const mitte = new THREE.InstancedBufferAttribute(daten.pos, 3);
  const groesse = new THREE.InstancedInterleavedBuffer(daten.groesse, 2);
  g.setAttribute('markeMitte', mitte);
  g.setAttribute('groesse', new THREE.InterleavedBufferAttribute(groesse, 1, 0));
  g.setAttribute('art', new THREE.InterleavedBufferAttribute(groesse, 1, 1));
  g.setAttribute('farbe', new THREE.InstancedBufferAttribute(daten.farbe, 3, true));
  if (daten.klima) g.setAttribute('jzKlima', new THREE.InstancedBufferAttribute(daten.klima, 3));   // Jahreszeit, sobald kachel-bau es liefert
  g.instanceCount = mitte.count;
  g.boundingSphere = new THREE.Box3().setFromBufferAttribute(mitte).getBoundingSphere(new THREE.Sphere());
  for (let i = 0, max = g.boundingSphere.radius; i < mitte.count; i++) {
    g.boundingSphere.radius = Math.max(g.boundingSphere.radius, max + daten.groesse[i * 2]);
  }
  return new THREE.Mesh(g, material);
}

// Ein fester, je Standort gestreuter Abbruch zwischen 1,2 und 3 CSS-Pixeln.
// Umkehrung von smoothstep als kleine Tabelle, einmalig beim Laden.
const schwelle = Float32Array.from({ length: 256 }, (_, i) =>
  1.2 + 1.8 * (0.5 - Math.sin(Math.asin(1 - 2 * (i + 0.5) / 256) / 3)));

export function baueFernpunkte(daten, material) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(daten.pos, 3));
  const ga = new THREE.InterleavedBuffer(daten.groesse, 2);
  g.setAttribute('groesse', new THREE.InterleavedBufferAttribute(ga, 1, 0));
  g.setAttribute('art', new THREE.InterleavedBufferAttribute(ga, 1, 1));
  g.setAttribute('farbe', new THREE.BufferAttribute(daten.farbe, 3, true));
  if (daten.klima) g.setAttribute('jzKlima', new THREE.BufferAttribute(daten.klima, 3));   // Jahreszeiten
  g.computeBoundingSphere();
  const punkte = new THREE.Points(g, material);
  // Nach Reichweite gruppierter Index. Die Kachel hat höchstens 32 × 32 × 3 Punkte.
  // Position, Klimadaten und Farbe behalten die Reihenfolge aus dem Worker.
  const n = g.attributes.position.count;
  const reichweite = new Float32Array(n);
  let max = 0, hoehe = 0;
  for (let i = 0; i < n; i++) {
    const h = daten.groesse[i * 2];
    hoehe = Math.max(hoehe, h);
    const wurf = h * 0.3791 + daten.farbe[i * 3 + 1] * (23.17 / 255);
    const zufall = (wurf - Math.floor(wurf)) * 97.31 + 0.137;
    reichweite[i] = h / schwelle[Math.floor(zufall * 256) & 255];
    max = Math.max(max, Math.floor(reichweite[i]));
  }
  const gruppen = new Uint16Array(max + 1), index = new Uint16Array(n);
  for (let i = 0; i < n; i++) gruppen[Math.floor(reichweite[i])]++;
  let start = 0;
  for (let i = max; i >= 0; i--) {
    const anzahl = gruppen[i];
    gruppen[i] = start;
    start += anzahl;
  }
  for (let i = 0; i < n; i++) index[gruppen[Math.floor(reichweite[i])]++] = i;
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute('reichweite', new THREE.BufferAttribute(reichweite, 1));
  punkte.userData.gruppen = gruppen;
  punkte.userData.fussRadius = g.boundingSphere.radius + hoehe * 0.45;
  return punkte;
}

// Nur bis zum vorderen Rand der Hüllkugel ausschließen. Der Shader prüft den Rest
// punktgenau. Keine Neusortierung und kein Puffer-Upload beim Flug.
export function sichteFernpunkte(punkte, versatz, lodPixel, nahwald = 0) {
  const g = punkte.geometry, { center, radius } = g.boundingSphere;
  const x = center.x + versatz.x, y = center.y + versatz.y, z = center.z + versatz.z;
  const abstand = Math.sqrt(x * x + y * y + z * z);
  const nah = Math.max(0, abstand - radius - 0.1);
  const innen = abstand + punkte.userData.fussRadius + 0.1 < nahwald;
  const anzahl = innen ? 0 : punkte.userData.gruppen[Math.floor(nah / lodPixel)] ?? 0;
  punkte.visible = anzahl > 0;
  g.setDrawRange(0, anzahl);
}
