/**
 * @modul    baum-impostor
 * @zweck    Ferne Bäume als „Foto“ des echten Modells: jede Art wird aus N Richtungen und 2 Höhen (seitlich, 40° von oben) in einen Atlas (Farbe + Normale) gerendert und fern als EIN Quad (2 Dreiecke) gezeigt, das sich zur Kamera dreht; Licht aus der gebackenen Normale → sieht aus wie der nahe Baum, kostet fast nichts
 * @api      createBaumImpostor({ renderer, baeume: [{ art, geometrie, karten?: [Textur|null je Gruppe], mittelFarbe?: THREE.Color, schnee?: 0…1 (Schnee nach Normale·oben in die Kartenfarbe backen, wie baumwerk-material) }], richtungen = 8, px = 128, streulicht = 0.28, alphaTest = 0.42, spalten = 1, zone = false, saum = 0.25, mipAlpha = 0, normalStaerke = 1, schrittweise = false, eng = true }) · huelle(p, cy, S, richtungen, rand) → [x0, x1, y0, y1] (Instanz-Attribut `ueber` optional, engine/render/ueberblenden, mit Option zone das Attribut `ueberZone` und Abstand im Shader, mit Option spalten liegen Einträge nebeneinander im Atlas, z. B. Varianten – `art` ist nur ein Schlüssel) -> { material, geometrie(art) -> BufferGeometry (Quad, für InstancedMesh), hat(art), weiter(maxBilder = 8) -> fertig, fertig, dispose() }
 * @beispiel
 *   import { createBaumImpostor } from '../../engine/render/baum-impostor.js';
 *   const imp = createBaumImpostor({ renderer, baeume: [{ art: 'eiche', geometrie: eicheGeo }] });
 *   const fern = new THREE.InstancedMesh(imp.geometrie('eiche'), imp.material, 500);   // Instanz-Matrix: Fußpunkt, +Y = oben, Drehung, Skala
 * @tags     render, baum, impostor, billboard, atlas, lod, fern, wald, performance, handy
 * @version  1.7.2
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { aktiviereNaturOberflaeche } from './natur-oberflaeche.js';
import { BAUMWERK_SCHNEE_GLSL } from './baumwerk-material.js';
import { UEBER_VERT_KOPF, UEBER_VERT, UEBER_FRAG_KOPF, UEBER_FRAG, UEBER_ZONE_VERT_KOPF } from './ueberblenden.js';

// Schnee in die Aufnahme backen (Farbpass, Mesh steht im Ursprung → Objekt-Normale = Welt-Normale, oben = +Y); gleiche Maske wie nah
function schneeMaterial(m, schnee, rinde) {
  const alt = m.onBeforeCompile, k0 = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, rd) => {
    alt.call(m, sh, rd);
    sh.uniforms.bwSchnee = { value: schnee };
    sh.vertexShader = 'varying vec3 bwUp; varying vec3 bwP; varying vec3 bwN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbwP = position; bwUp = vec3(0.0, 1.0, 0.0); bwN = normal;');
    sh.fragmentShader = BAUMWERK_SCHNEE_GLSL.fragKopf + 'varying vec3 bwN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ float bwM = bwSchneeMaske(dot(normalize(bwN), bwUp), bwP, ${rinde ? '1.0' : '0.0'}); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.76, 0.84), bwM); }`);   // dunkler als nah: Fotos bekommen zusätzlich Streulicht
  };
  m.customProgramCacheKey = () => k0 + '-schnee' + (rinde ? 'r' : 'l');
  return m;
}

const HOCH = 40 * Math.PI / 180;   // zweite Aufnahme-Höhe (Blick von schräg oben, z. B. Gleiter)

const vertKopf = (zone) => (zone ? UEBER_ZONE_VERT_KOPF : UEBER_VERT_KOPF) + `
attribute float impZeile, impSpalte;
attribute vec2 impUv;
attribute float impMitte;
uniform float impRichtungen, impZeilen, impSpalten;
varying vec2 vImpUv;
varying vec3 vImpSeite, vImpOben, vImpZu;
`;
// Quad steht im Fußpunkt der Instanz, dreht sich um deren +Y zur Kamera; Bild = die Aufnahme aus der passenden Richtung
const vertProjekt = (zone) => (zone ? '' : UEBER_VERT) + `
mat4 iM = modelMatrix * instanceMatrix;
vec3 iBasis = iM[3].xyz;
${zone ? 'vUeber = ueberZoneWert(length(iBasis));' : ''}
float iS = length(iM[1].xyz);
vec3 iOben = iM[1].xyz / iS;
vec3 iMitte = iBasis + iOben * impMitte * iS;
vec3 iBlick = normalize(cameraPosition - iMitte);
vec3 iFlach = iBlick - iOben * dot(iBlick, iOben);
float iL = length(iFlach);
vec3 iZuH = iL > 1e-4 ? iFlach / iL : normalize(iM[2].xyz);
float iWinkel = atan(dot(iZuH, normalize(iM[0].xyz)), dot(iZuH, normalize(iM[2].xyz)));
float iBild = mod(floor(iWinkel / 6.2831853 * impRichtungen + 0.5), impRichtungen);
float iHoch = dot(iBlick, iOben) > 0.34 ? 1.0 : 0.0;          // ab ~20° von oben: Aufnahme von schräg oben
// Blickrichtung des gewählten Bildes (wie bei der Aufnahme) → Quad steht senkrecht dazu, um die Baummitte
float iE = iHoch * ${HOCH.toFixed(4)};
vec3 iZu = normalize(iZuH * cos(iE) + iOben * sin(iE));
vec3 iSeite = normalize(cross(iOben, iZuH));
vec3 iAuf = cross(iZu, iSeite);
vImpUv = vec2((impSpalte * impRichtungen + iBild + impUv.x) / (impRichtungen * impSpalten), (impZeile * 2.0 + iHoch + impUv.y) / impZeilen);
vImpSeite = iSeite; vImpOben = iAuf; vImpZu = iZu;
vec4 mvPosition = viewMatrix * vec4(iMitte + (iSeite * position.x + iAuf * position.y) * iS, 1.0);
gl_Position = projectionMatrix * mvPosition;
${zone ? 'if (vUeber < 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);' : ''}
`;

/** Rechteck (x0, x1, y0, y1) in der Bildebene, das den Baum in ALLEN Aufnahmen umschließt (Punkte p wie bei der Aufnahme
 *  projiziert: Kamera-Achsen von lookAt mit oben = +Y), plus Rand, höchstens ±S. */
export function huelle(p, cy, S, richtungen, rand = 0) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < richtungen * 2; k++) {
    const th = ((k % richtungen) / richtungen) * Math.PI * 2, e = k < richtungen ? 0 : HOCH;
    const wx = Math.sin(th) * Math.cos(e), wy = Math.sin(e), wz = Math.cos(th) * Math.cos(e);
    const l = Math.hypot(wz, wx), ax = wz / l, az = -wx / l;          // Bild-x = oben × w
    const bx = wy * az, by = wz * ax - wx * az, bz = -wy * ax;         // Bild-y = w × x
    for (let i = 0; i < p.length; i += 3) {
      const X = p[i] * ax + p[i + 2] * az, Y = p[i] * bx + (p[i + 1] - cy) * by + p[i + 2] * bz;
      if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
    }
  }
  if (!(x0 <= x1 && y0 <= y1)) return [-S, S, -S, S];
  return [Math.max(-S, x0 - rand), Math.min(S, x1 + rand), Math.max(-S, y0 - rand), Math.min(S, y1 + rand)];
}

/** Atlas bauen: Zeile = Art, Spalte = Richtung. Ursprung der Geometrien am Fußpunkt, +Y oben, Meter. */
// saum: Helligkeit der Randfarbe (× mittlere Kronenfarbe) – 1 = keine dunklen Umrisse in der Ferne (alt 0.25)
// normalStaerke: < 1 mischt die gebackene Normale mit „zur Kamera“ → keine dunklen Ränder an der Krone (1 = wie bisher)
// kantenfarbe: RGB und Normale nur aus bedeckten Atlas-Texeln mitteln, nicht mit dem leeren Rand.
// mipAlpha: Deckkraft mit der Entfernung (Mip-Stufe) anheben → Kronen bleiben geschlossen statt zu „Krümeln“ zu zerfallen
// eng: Anzeige-Quad nur so groß wie der Baum in irgendeiner Aufnahme (+3 Texel Rand) statt des ganzen Quadrats –
//      gleiches Bild, aber ~40–70 % weniger Pixel, die Atlas lesen und dann verworfen werden (Wald: Überzeichnen sinkt)
export function createBaumImpostor({ renderer, baeume, richtungen = 8, px = 128, streulicht = 0.28, alphaTest = 0.42, spalten = 1, zone = false, saum = 0.25, mipAlpha = 0, normalStaerke = 1, kantenfarbe = false, schrittweise = false, eng = true } = {}) {
  spalten = Math.max(1, Math.min(spalten | 0, baeume.length));
  const n = Math.max(1, Math.ceil(baeume.length / spalten));
  const limit = renderer.capabilities.maxTextureSize;
  px = Math.min(px, Math.floor(limit / Math.max(richtungen * spalten, n * 2)));
  if (px < 1) throw new RangeError('Baum-Atlas überschreitet die maximale Texturgröße.');
  const W = richtungen * px * spalten, H = n * 2 * px;
  const ziel = (srgb) => {
    const rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: true });
    rt.texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return rt;
  };
  const farbRT = ziel(true), normRT = ziel(false);
  const farbMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const normMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN;\nvoid main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vN;\nvoid main() { gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }',
  });
  // scharf (nur mit kantenfarbe, Laubgruppen): Alpha aus einer schärferen Mip-Stufe (Bias −2,5), Alpha-Test 0,5, bedeckt = Alpha 1.
  // In kleinen Aufnahmen mitteln sich feine Nadeln sonst unter 0,5 (Nadelbäume nur Stamm + Äste); Deckung per Blending
  // aufsummieren machte dagegen jede Krone zum lückenlosen Klumpen. Scharf bleiben Lücken und Zweigstruktur erhalten.
  const normKarte = (map, scharf = false) => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { map: { value: map } },
    vertexShader: 'varying vec3 vN; varying vec2 vUv;\nvoid main() { vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; varying vec3 vN; varying vec2 vUv;\nvoid main() { if (texture2D(map, vUv${scharf ? ', -2.5' : ''}).a < 0.5) discard; gl_FragColor = vec4(normalize(vN) * 0.5 + 0.5, 1.0); }`,
  });
  const kartenMat = (k, g, schnee) => {
    const scharf = kantenfarbe && g > 0;   // Gruppe 0 = Rinde, danach Laub
    const m = new THREE.MeshBasicMaterial({ map: k, alphaTest: 0.5, vertexColors: true, side: THREE.DoubleSide });
    if (scharf) {
      const k0 = m.customProgramCacheKey();
      m.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a = opacity * texture2D(map, vMapUv, -2.5).a;')
          .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a = 1.0;');
      };
      m.customProgramCacheKey = () => k0 + '-scharf';
    }
    return [schnee > 0 ? schneeMaterial(m, schnee, g === 0) : m, normKarte(k, scharf)];
  };
  aktiviereNaturOberflaeche(farbMat);
  aktiviereNaturOberflaeche(normMat, { farbe: false });
  const szene = new THREE.Scene(), cam = new THREE.OrthographicCamera(), mesh = new THREE.Mesh(undefined, farbMat);
  szene.add(mesh);
  const quads = new Map(), schwarz = new THREE.Color(0);

  // Iterator hält pro Baum Kamera und Aufnahmeposition. Der Atlas wird erst vollständig veröffentlicht.
  function* aufnahmen() {
    for (const [nr, { art, geometrie, karten, mittelFarbe, schnee = 0 }] of baeume.entries()) {
      const zeile = Math.floor(nr / spalten), spalte = nr % spalten, x0 = spalte * richtungen * px;
      geometrie.computeBoundingBox();
      const bb = geometrie.boundingBox, h = bb.max.y;
      let rxz = 0;
      const p = geometrie.attributes.position.array, c = geometrie.attributes.color.array, mittelF = [0, 0, 0];
      for (let i = 0; i < p.length; i += 3) {
        rxz = Math.max(rxz, Math.hypot(p[i], p[i + 2]));
        if (p[i + 1] > h * 0.5) { mittelF[0] += c[i]; mittelF[1] += c[i + 1]; mittelF[2] += c[i + 2]; }
      }
      if (mittelFarbe) { mittelF[0] = mittelFarbe.r; mittelF[1] = mittelFarbe.g; mittelF[2] = mittelFarbe.b; }
      // Texturierte Bäume (z. B. Baumwerk): je Geometrie-Gruppe eine Karte (oder null) → Farbe = Karte × Vertexfarbe, Alpha-Test 0.5
      const eigene = karten ? karten.map((k, g) => k ? kartenMat(k, g, schnee) : null) : null;
      const farbeMat = schnee > 0 && !eigene ? schneeMaterial(aktiviereNaturOberflaeche(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), schnee, false) : farbMat;
      const passMat = (basis, j) => eigene ? geometrie.groups.map((_, g) => eigene[g]?.[j] ?? basis) : basis;
      // Quadrat um den ganzen Baum (auch schräg von oben gesehen), Mitte in halber Höhe
      const cy = h * 0.5, S = Math.max(h * 0.5, rxz, 0.5 * (h * Math.cos(HOCH) + 2 * rxz * Math.sin(HOCH))) * 1.04;
      const D = S * 4;
      Object.assign(cam, { left: -S, right: S, top: S, bottom: -S, near: 0.1, far: D + S * 2 });
      cam.updateProjectionMatrix();
      mesh.geometry = geometrie;
      // Rand-Farbe = mittlere Kronenfarbe mit Alpha 0 → keine dunklen Säume in den Mipmaps
      const summe = Math.max(1e-6, (mittelF[0] + mittelF[1] + mittelF[2]) / 3) ;
      const rand = new THREE.Color(mittelF[0] / summe * saum, mittelF[1] / summe * saum, mittelF[2] / summe * saum);
      try {
      for (const [rt, mat, klar] of [[farbRT, passMat(farbeMat, 0), rand], [normRT, passMat(normMat, 1), new THREE.Color(0.5, 0.5, 1)]]) {
        mesh.material = mat;
        renderer.setRenderTarget(rt);
        for (let k = 0; k < richtungen * 2; k++) {
          const th = ((k % richtungen) / richtungen) * Math.PI * 2, e = k < richtungen ? 0 : HOCH, z2 = zeile * 2 + (k < richtungen ? 0 : 1);
          cam.position.set(Math.sin(th) * Math.cos(e) * D, cy + Math.sin(e) * D, Math.cos(th) * Math.cos(e) * D);
          cam.up.set(0, 1, 0);
          cam.lookAt(0, cy, 0);
          rt.viewport.set(x0 + (k % richtungen) * px, z2 * px, px, px);
          rt.scissor.set(x0 + (k % richtungen) * px, z2 * px, px, px);
          rt.scissorTest = true;
          renderer.setRenderTarget(rt);
          renderer.setClearColor(kantenfarbe ? schwarz : klar, 0);
          renderer.clear(true, true, false);
          renderer.render(szene, cam);
          yield;
        }
      }
      } finally { eigene?.forEach((paar) => paar?.forEach((m) => m.dispose())); if (farbeMat !== farbMat) farbeMat.dispose(); }   // auch bei Abbruch (dispose während der Aufnahme)
      // Anzeige-Quad (um die Baummitte: x quer, y hoch; impMitte = Höhe der Mitte)
      const [qx0, qx1, qy0, qy1] = eng ? huelle(p, cy, S, richtungen, 3 * (2 * S) / px) : [-S, S, -S, S];
      const u = (x) => (x + S) / (2 * S);
      const q = new THREE.BufferGeometry();
      q.setAttribute('position', new THREE.Float32BufferAttribute([qx0, qy0, 0, qx1, qy0, 0, qx1, qy1, 0, qx0, qy1, 0], 3));
      q.setAttribute('impMitte', new THREE.Float32BufferAttribute([cy, cy, cy, cy], 1));
      q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      q.setAttribute('impUv', new THREE.Float32BufferAttribute([u(qx0), u(qy0), u(qx1), u(qy0), u(qx1), u(qy1), u(qx0), u(qy1)], 2));
      q.setAttribute('impZeile', new THREE.Float32BufferAttribute([zeile, zeile, zeile, zeile], 1));
      q.setAttribute('impSpalte', new THREE.Float32BufferAttribute([spalte, spalte, spalte, spalte], 1));
      q.setIndex([0, 1, 2, 0, 2, 3]);
      q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), S * 1.5);
      quads.set(art, q);
    }

    // Three.js erzeugt Mipmaps nach renderer.render(). Erst nach der letzten Aufnahme
    // einschalten und je Textur einen leeren Renderdurchlauf auslösen.
    szene.remove(mesh);
    for (const rt of [farbRT, normRT]) {
      rt.scissorTest = false;
      rt.viewport.set(0, 0, W, H);
      rt.scissor.set(0, 0, W, H);
      rt.texture.generateMipmaps = true;
      renderer.setRenderTarget(rt);
      renderer.render(szene, cam);
    }
    farbMat.dispose(); normMat.dispose();
  }

  const arbeit = aufnahmen();
  let fertig = false, entsorgt = false;
  function weiter(maxBilder = 8) {
    if (fertig || entsorgt) return fertig;
    const ziel = renderer.getRenderTarget(), seite = renderer.getActiveCubeFace(), ebene = renderer.getActiveMipmapLevel();
    const autoClear = renderer.autoClear, alpha = renderer.getClearAlpha(), farbe = renderer.getClearColor(new THREE.Color());
    renderer.autoClear = false;
    try {
      for (let i = 0; i < maxBilder && !fertig; i++) fertig = arbeit.next().done;
      return fertig;
    } finally {
      renderer.setRenderTarget(ziel, seite, ebene);
      renderer.autoClear = autoClear;
      renderer.setClearColor(farbe, alpha);
    }
  }

  const material = new THREE.MeshStandardMaterial({ map: farbRT.texture, alphaTest, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  material.onBeforeCompile = (sh) => {
    sh.uniforms.impRichtungen = { value: richtungen };
    sh.uniforms.impZeilen = { value: n * 2 };
    sh.uniforms.impSpalten = { value: spalten };
    sh.uniforms.impNormal = { value: normRT.texture };
    sh.vertexShader = vertKopf(zone) + sh.vertexShader.replace('#include <project_vertex>', vertProjekt(zone));
    sh.fragmentShader = UEBER_FRAG_KOPF + 'uniform sampler2D impNormal;\nvarying vec2 vImpUv;\nvarying vec3 vImpSeite, vImpOben, vImpZu;\n' + sh.fragmentShader
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + UEBER_FRAG)
      .replace('#include <map_fragment>', `
vec4 impFarbe = texture2D(map, vImpUv);
${kantenfarbe ? `// Der Atlas speichert Alpha=1 für bedeckte und RGB=0/Alpha=0 für leere Texel.
  // Filterung liefert die Summe der bedeckten RGB-Werte; durch die rohe Deckung teilen.
  float impInvDeckung = 1.0 / max(impFarbe.a, 0.0001);
  impFarbe.rgb *= impInvDeckung;` : ''}
${mipAlpha > 0 ? `vec2 tg = vImpUv * vec2(textureSize(map, 0));
  float tm = max(0.0, 0.5 * log2(max(dot(dFdx(tg), dFdx(tg)), dot(dFdy(tg), dFdy(tg)))));
  impFarbe.a *= 1.0 + tm * ${mipAlpha.toFixed(3)};` : ''}
diffuseColor *= impFarbe;`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
{ vec3 iN = texture2D(impNormal, vImpUv).xyz${kantenfarbe ? ' * impInvDeckung' : ''} * 2.0 - 1.0;
  iN = normalize(mix(vec3(0.0, 0.35, 1.0), iN, ${normalStaerke.toFixed(3)}));
  normal = normalize((viewMatrix * vec4(normalize(vImpSeite * iN.x + vImpOben * iN.y + vImpZu * iN.z), 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${streulicht.toFixed(3)};`);
  };
  material.customProgramCacheKey = () => 'baum-impostor' + (zone ? '-zone' : '') + (mipAlpha > 0 ? '-mip' + mipAlpha : '') + (normalStaerke !== 1 ? '-n' + normalStaerke : '') + (kantenfarbe ? '-kantenfarbe' : '');

  const atlas = {
    material, weiter,
    get fertig() { return fertig; },
    geometrie: (art) => fertig ? quads.get(art) : undefined,
    hat: (art) => fertig && quads.has(art),
    /** Nur für Tests/Galerie: die Atlas-Texturen. */
    atlas: { farbe: farbRT.texture, normale: normRT.texture },
    dispose() {
      if (entsorgt) return;
      entsorgt = true;
      if (!fertig) { arbeit.return(); farbMat.dispose(); normMat.dispose(); }
      for (const q of quads.values()) q.dispose();
      quads.clear();
      material.dispose(); farbRT.dispose(); normRT.dispose();
    },
  };
  if (!schrittweise) {
    try { weiter(Infinity); }
    catch (fehler) { atlas.dispose(); throw fehler; }
  }
  return atlas;
}
