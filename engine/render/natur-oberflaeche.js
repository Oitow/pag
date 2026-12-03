/**
 * @modul    natur-oberflaeche
 * @zweck    Gemeinsam genutzte, prozedural gebackene Texturen für Rindenrelief und Nadelkonturen in Farbe, Schatten und Baum-Impostors
 * @api      aktiviereNaturOberflaeche(material, { farbe = true }) -> material
 * @beispiel
 *   aktiviereNaturOberflaeche(material);
 *   aktiviereNaturOberflaeche(tiefenMaterial, { farbe: false });
 * @tags     natur, baum, nadeln, rinde, shader, render
 * @version  1.1.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { hash2, hashSeed, range, rng } from '../core/rng.js';

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const satt = (x) => Math.min(1, Math.max(0, x));
const glatt = (a, b, x) => {
  const t = satt((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const modulo = (a, m) => ((a % m) + m) % m;

// Kachelbares Wertrauschen für breite, weiche Übergänge zwischen Rindenplatten.
function rauschen(u, v, nx, ny, seed) {
  const px = u * nx, py = v * ny;
  const x = Math.floor(px), y = Math.floor(py);
  const dx = glatt(0, 1, px - x), dy = glatt(0, 1, py - y);
  const x0 = modulo(x, nx), x1 = (x0 + 1) % nx;
  const y0 = modulo(y, ny), y1 = (y0 + 1) % ny;
  return mix(mix(hash2(x0, y0, seed), hash2(x1, y0, seed), dx),
    mix(hash2(x0, y1, seed), hash2(x1, y1, seed), dx), dy);
}

function rindeBacken(size) {
  const relief = new Float32Array(size * size);
  const ausgabe = new Uint8Array(relief.length);
  const seed = hashSeed('nadelholz-rinde');
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const fasern = u * 36 + (rauschen(u, v, 14, 11, seed) - 0.5) * 1.14;
      const spalte = Math.floor(fasern), s = modulo(spalte, 36);
      const laengs = Math.min(fasern - spalte, spalte + 1 - fasern);
      const saetze = v * 13 + hash2(s, 1, seed) + (rauschen(u, v, 27, 16, seed + 1) - 0.5) * 0.56;
      const reihe = Math.floor(saetze), z = modulo(reihe, 13);
      const quer = Math.min(saetze - reihe, reihe + 1 - saetze);
      const platte = glatt(0.016, 0.22, laengs) * mix(0.54, 1, glatt(0.025, 0.17, quer));
      const schuppen = rauschen(u, v, 78, 64, seed + 2);
      const faser = rauschen(u, v, 101, 19, seed + 3);
      relief[y * size + x] = platte * (0.50 + 0.24 * hash2(s, z, seed + 4)) + 0.15 * schuppen + 0.10 * faser;
    }
  }
  // Relief und seitliche Kantenlichter sind bereits eingebacken. Die Farbschattierung braucht einen Texturzugriff.
  const hoehe = (x, y) => relief[modulo(y, size) * size + modulo(x, size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const licht = 0.55 + (relief[i] - 0.61) * 0.63
        + (hoehe(x - 1, y) - hoehe(x + 1, y)) * 0.42
        + (hoehe(x, y - 1) - hoehe(x, y + 1)) * 0.19
        + (hash2(x, y, seed + 5) - 0.5) * 0.18;
      ausgabe[i] = Math.round(satt(licht) * 255);
    }
  }
  return ausgabe;
}

function nadelnBacken(breite, hoehe) {
  // R = Deckung, G = deckungsgewichtetes Licht. Mipmaps mitteln damit auch die ausgeschnittenen Nadeln richtig.
  const pixel = new Uint8Array(breite * hoehe * 2);
  const r = rng(hashSeed('nadelholz-triebe'));
  const male = (x, y, deckung, licht) => {
    const i = 2 * (y * breite + x);
    const a = Math.round(deckung * 255);
    if (a <= pixel[i]) return;
    pixel[i] = a;
    pixel[i + 1] = Math.round(a * licht);
  };
  for (const seite of [-1, 1]) {
    for (let i = 0; i < 33; i++) {
      const start = (i + range(r, -0.29, 0.29)) / 32 - 0.12;
      const laenge = range(r, 0.73, 1.13) * mix(1, 0.7, glatt(0.58, 0.96, start));
      const biegung = range(r, 0.19, 0.31);
      const staerke = range(r, 0.0085, 0.0145);
      const ton = range(r, 0.24, 0.68);
      for (let y = 0; y < hoehe; y++) {
        const v = (2 * (y + 0.5) / hoehe - 1) * seite;
        if (v < 0 || v >= laenge) continue;
        const t = v / laenge;
        const mitte = (start + biegung * t * (0.54 + 0.46 * t)) * breite - 0.5;
        const radius = breite * staerke * (1 - 0.94 * t ** 1.7);
        const x0 = Math.max(0, Math.ceil(mitte - radius - 1));
        const x1 = Math.min(breite - 1, Math.floor(mitte + radius + 1));
        for (let x = x0; x <= x1; x++) {
          const abstand = Math.abs(x - mitte);
          const deckung = satt(radius - abstand + 0.55);
          const licht = satt(ton + t * 0.19 + 0.24 * (1 - satt(abstand / radius)));
          male(x, y, deckung, licht);
        }
      }
    }
  }
  for (let y = 0; y < hoehe; y++) {
    const v = Math.abs(2 * (y + 0.5) / hoehe - 1);
    for (let x = 0; x < breite; x++) {
      const u = (x + 0.5) / breite;
      const deckung = 1 - glatt(0.02, 0.095, v + u * 0.044);
      male(x, y, deckung, 0.32 + 0.29 * u);
    }
  }
  return pixel;
}

function textur(daten, breite, hoehe, format, rand) {
  const tex = new THREE.DataTexture(daten, breite, hoehe, format);
  tex.wrapS = tex.wrapT = rand;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

let texturen, nutzer = 0;
function oberflaechen() {
  return texturen ??= {
    rinde: { value: textur(rindeBacken(256), 256, 256, THREE.RedFormat, THREE.RepeatWrapping) },
    nadeln: { value: textur(nadelnBacken(256, 64), 256, 64, THREE.RGFormat, THREE.ClampToEdgeWrapping) },
  };
}

const PIXEL = /* glsl */`
varying vec4 vNaturOberflaeche;
uniform sampler2D naturNadelTextur;
#ifdef NATUR_FARBE
uniform sampler2D naturRindenTextur;
#endif
`;

const KONTUR = /* glsl */`
vec2 naturNadelwert = vec2(1.0, 0.5);
if (vNaturOberflaeche.w < -0.5) {
  vec2 uvNadel = vec2(vNaturOberflaeche.x, 0.5 + 0.5 * vNaturOberflaeche.y);
  naturNadelwert = texture2D(naturNadelTextur, uvNadel).rg;
  if (naturNadelwert.r < 0.29) discard;
}
`;

const FARBE = /* glsl */`
#include <color_fragment>
if (vNaturOberflaeche.w < -0.5) {
  float licht = naturNadelwert.g / naturNadelwert.r;
  diffuseColor.rgb *= mix(vec3(0.66, 0.73, 0.68), vec3(1.25, 1.22, 1.12), licht);
} else if (vNaturOberflaeche.w > 0.5) {
  vec3 p = vNaturOberflaeche.xyz;
  // Der Winkel springt an der Naht um eine Umdrehung. Die Mip-Wahl braucht die kurze Strecke darüber.
  vec2 uvRinde = vec2(atan(p.y, p.x) * 0.15915494, p.z * 0.57);
  vec2 dx = dFdx(uvRinde), dy = dFdy(uvRinde);
  dx.x -= round(dx.x);
  dy.x -= round(dy.x);
  float licht = textureGrad(naturRindenTextur, uvRinde, dx, dy).r - 0.5;
  float ast = mix(0.42, 1.0, step(1.5, vNaturOberflaeche.w));
  diffuseColor.rgb *= 1.0 + 1.22 * ast * licht;
}
`;

export function aktiviereNaturOberflaeche(material, { farbe = true } = {}) {
  const vorher = material.onBeforeCompile.bind(material);
  const schluessel = material.customProgramCacheKey();
  material.defaultAttributeValues = { ...material.defaultAttributeValues, naturOberflaeche: [0, 0, 0] };
  material.customProgramCacheKey = () => schluessel + (farbe ? '-naturstruktur' : '-nadelkontur');
  let belegt = false;
  material.addEventListener('dispose', () => {
    if (!belegt) return;
    belegt = false;
    if (--nutzer === 0) {
      texturen.rinde.value.dispose();
      texturen.nadeln.value.dispose();
    }
  });
  material.onBeforeCompile = (shader, renderer) => {
    vorher(shader, renderer);
    const { rinde, nadeln } = oberflaechen();
    if (!belegt) { belegt = true; nutzer++; }
    shader.uniforms.naturNadelTextur = nadeln;
    if (farbe) shader.uniforms.naturRindenTextur = rinde;
    shader.vertexShader = /* glsl */`
attribute vec3 naturOberflaeche;
varying vec4 vNaturOberflaeche;
` + shader.vertexShader.replace('void main() {', /* glsl */`void main() {
vNaturOberflaeche = vec4(naturOberflaeche.z > 0.5 ? position.xz : naturOberflaeche.xy, position.y, naturOberflaeche.z);
`);
    shader.fragmentShader = (farbe ? '#define NATUR_FARBE\n' : '') + PIXEL
      + shader.fragmentShader.replace('void main() {', `void main() {\n${KONTUR}`);
    if (farbe) shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', FARBE);
  };
  return material;
}
