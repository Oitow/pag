/**
 * @modul    wasser-ufer
 * @zweck    Lebendige Küste nur mit Pixelrechnung (kein Extra-Durchlauf, keine Render-Targets): Sonnenglitzern aus endlich vielen Facetten, Spülsaum mit nassem Sand, sandig-grünes Flachwasser und alternder Schaum. Techniken nach IanCadle/Ultra-Water (MIT, © 2026 Humpalumps)
 * @api      WASSER_UFER_GLSL (alles) ; GLITZERN_GLSL ; SPUELSAUM_GLSL ; FLACHWASSER_GLSL ; SCHAUM_ALTER_GLSL ; wasserUferUniforms({an,glitzer}) -> {uUferAn,uUferGlitz} ; hochlaufHoehe(zeit,phase,amp) ; hochlauf(tiefe,zeit,phase,amp) ; UFER
 * @beispiel
 *   import { WASSER_UFER_GLSL, wasserUferUniforms } from '../../engine/render/wasser-ufer.js';
 *   Object.assign(shader.uniforms, wasserUferUniforms());
 *   shader.fragmentShader = WASSER_UFER_GLSL + shader.fragmentShader;
 *   // im Fragment: uGlUV/uGlFw setzen, dann spuelsaum(…), flachwasser(…), glitzern(…), schaumAlter(…) aufrufen
 * @tags     wasser, ufer, kueste, strand, schaum, glitzern, shader, glsl, welt
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */

/** Gemeinsame Zahlen. Die Wellenfrequenz muss zu den Tiefenkonturen-Wellen im Gelände-Shader passen. */
export const UFER = Object.freeze({
  omega: 1.9,            // rad/s der zum Strand laufenden Wellen (wZeit * 1.9)
  tiefenFrequenz: 155,   // rad je Tiefeneinheit (vNass * 155)
  nullTiefe: 0.502,      // vNass an der Uferlinie (Byte 128 / 255)
  meterProTiefe: 6.375,  // Meter je vNass-Einheit (255 / 40 Stufen)
  abschnittPhase: 1.8,   // Phasenversatz je Küstenabschnitt
  ampMin: 0.18,          // kleinster Hochlauf in m
  ampMax: 0.56,          // größter Hochlauf in m
});
const TAU = Math.PI * 2;
const STRAND_PHASE = UFER.tiefenFrequenz * UFER.nullTiefe - Math.PI / 2;   // Welle erreicht die Uferlinie bei s = 0

/** Höhe (m über der Uferlinie), bis zu der das Wasser gerade den Sand hinaufläuft. Periode = 2π/omega. */
export function hochlaufHoehe(zeit, phase = 0, amp = 0.4) {
  const x = (zeit * UFER.omega + phase + STRAND_PHASE) / TAU;
  const s = x - Math.floor(x);
  const e = s < 0.3 ? Math.sin((s / 0.3) * Math.PI / 2) : Math.cos(((s - 0.3) / 0.7) * Math.PI / 2);
  return amp * e;
}

/** Wassertiefe (m) des Films an einer Stelle `tiefe` m über der Uferlinie; 0 = trocken. */
export function hochlauf(tiefe, zeit, phase = 0, amp = 0.4) {
  return Math.max(0, hochlaufHoehe(zeit, phase, amp) - Math.max(0, tiefe));
}

const f = (x) => Number.isInteger(x) ? x.toFixed(1) : String(x);

const HELFER = /* glsl */`
float ufHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float ufRausch(vec2 p) {
  vec2 i = floor(p), fr = fract(p); fr = fr * fr * (3.0 - 2.0 * fr);
  return mix(mix(ufHash(i), ufHash(i + vec2(1.0, 0.0)), fr.x), mix(ufHash(i + vec2(0.0, 1.0)), ufHash(i + vec2(1.0, 1.0)), fr.x), fr.y);
}
`;

/** Schaum, der vergeht: alter 0 = geschlossen, 0.5 = Löcher, 1 = Spitzenmuster. p = Weltposition in der Fläche (m). */
export const SCHAUM_ALTER_GLSL = /* glsl */`
float schaumAlter(vec2 p, float alter) {
  float n = ufRausch(p) * 0.65 + ufRausch(p * 2.3 + 7.1) * 0.35;
  float dicht = smoothstep(alter * 0.9 - 0.06, alter * 0.9 + 0.10, n);
  float ader = 1.0 - smoothstep(0.0, 0.11, abs(n - 0.5));
  return mix(dicht, ader, smoothstep(0.55, 0.9, alter)) * (1.0 - 0.35 * alter);
}
`;

/** Sandig-grünes Flachwasser: aufgewirbelter Sand statt milchigem Weiß. */
export const FLACHWASSER_GLSL = /* glsl */`
vec3 flachwasser(vec3 wasserFarbe, vec3 grund, float flach, float vN, vec2 p, float zeit, float distanz) {
  float kante = 1.0 - smoothstep(0.518, 0.70, vN);
  float wolke = ufRausch(p * 0.35 + vec2(zeit * 0.05, 0.0)) * 0.6 + ufRausch(p * 0.9 - zeit * 0.08) * 0.4;
  float aufwirbel = kante * smoothstep(0.25, 0.8, wolke) * (1.0 - smoothstep(150.0, 500.0, distanz));
  float lum = dot(grund, vec3(0.3, 0.5, 0.2));
  vec3 sandGruen = vec3(0.50, 0.64, 0.42) * (0.55 + 1.1 * lum);
  return mix(wasserFarbe, sandGruen, aufwirbel * 0.5 * flach);
}
`;

/** Spülsaum: Welle läuft den Sand hoch, dünner Film mit Schaumkante, dahinter nasser Sand, der trocknet. Nur Land (vN < 0.5). */
export const SPUELSAUM_GLSL = /* glsl */`
float uNassGlanz;
float spuelHoehe(float s, float amp) { return amp * (s < 0.3 ? sin(s / 0.3 * 1.5707963) : cos((s - 0.3) / 0.7 * 1.5707963)); }
void spuelsaum(float vN, float zeit, float abschnitt, float klippe, float distanz, vec2 p, inout vec3 farbe) {
  uNassGlanz = 0.0;
  float h = (${f(UFER.nullTiefe)} - vN) * ${f(UFER.meterProTiefe)};
  float weite = (1.0 - smoothstep(250.0, 400.0, distanz)) * klippe;
  if (h > 1.0 || weite < 0.01) return;
  float flecken = smoothstep(-0.3, 0.75, abschnitt);
  float amp = mix(${f(UFER.ampMin)}, ${f(UFER.ampMax)}, flecken);
  float s = fract((zeit * ${f(UFER.omega)} + ${f(UFER.tiefenFrequenz * UFER.nullTiefe - Math.PI / 2)} + abschnitt * ${f(UFER.abschnittPhase)}) / 6.2831853);
  float eta = spuelHoehe(s, amp);
  float nassH = s < 0.3 ? max(0.45 * amp, eta) : amp * (1.0 - 0.55 * smoothstep(0.3, 1.0, s));
  float nass = smoothstep(nassH, nassH - 0.12, h) * (1.0 - 0.45 * smoothstep(0.3, 1.0, s) * step(0.3, s));
  nass = max(nass, 1.0 - smoothstep(0.0, 0.07, h));
  float dicke = eta - h;
  float film = smoothstep(0.0, 0.02, dicke);
  float kante = step(0.0, dicke) * (1.0 - smoothstep(0.0, 0.07, dicke));
  float alter = s < 0.3 ? 0.1 : 0.1 + 0.8 * (s - 0.3) / 0.7;
  float lace = schaumAlter(p * 1.6, alter);
  vec3 f0 = farbe;
  vec3 nassFarbe = f0 * mix(1.0, 0.66, nass);
  vec3 filmFarbe = f0 * vec3(0.74, 0.80, 0.80);
  vec3 c = mix(nassFarbe, filmFarbe, film * 0.85);
  c = mix(c, vec3(0.80, 0.88, 0.86), kante * lace * 0.9);
  farbe = mix(f0, c, weite);
  uNassGlanz = max(nass * 0.55, film) * weite;
}
`;

/**
 * Sonnenglitzern als endliche Zahl spiegelnder Facetten je Zelle (Poisson-Zählung / erwartete Zahl, Mittel 1).
 * Zellen sind an die Welt geheftet (uGlUV) und an die Pixelgröße (uGlFw) gebunden; zwei Größenstufen blenden
 * ineinander, dichte Zellen (Ferne) ergeben exakt 1 → es bleibt nur der glatte Glanz, kein Flimmern.
 * Gibt nur den ZUSATZ zum glatten Glanz zurück (>= 0).
 */
export const GLITZERN_GLSL = /* glsl */`
vec2 uGlUV; float uGlFw;
float ufPoisson(float lam, float u) {
  float p = exp(-lam), c = p, n = 0.0;
  for (int i = 1; i < 7; i++) { if (u > c) { n += 1.0; p *= lam / float(i); c += p; } }
  return n;
}
vec3 glitzern(vec3 nV, vec3 zumAuge, vec3 sonneV, vec3 sonnenFarbe, float distanz, float zeit) {
  vec3 H = normalize(sonneV + zumAuge);
  float g = exp((max(dot(nV, H), 0.0) - 1.0) * 60.0);
  float wirk = smoothstep(6.0, 40.0, distanz) * uUferGlitz * smoothstep(0.0, 0.12, dot(nV, sonneV));
  if (g < 0.004 || wirk < 0.01) return vec3(0.0);
  float lf = log2(max(uGlFw, 1e-3)) + 1.0;
  float l0 = floor(lf);
  float m = 0.0;
  for (int j = 0; j < 2; j++) {
    float l = l0 + float(j), sz = exp2(l);
    vec2 zelle = floor(uGlUV / sz);
    float lam = 40.0 * g * sz * sz;
    float tt = zeit * 2.0 + ufHash(zelle + l * 17.17) * 64.0, it = floor(tt);
    float n0 = ufPoisson(lam, clamp(ufHash(zelle * 1.31 + it * 3.7), 1e-4, 0.9999));
    float n1 = ufPoisson(lam, clamp(ufHash(zelle * 1.31 + (it + 1.0) * 3.7), 1e-4, 0.9999));
    // Funkeln als runder Punkt an zufälliger Stelle der Zelle (Mittel bleibt 1): keine eckigen Kacheln
    vec2 loc = fract(uGlUV / sz) - (0.28 + 0.44 * vec2(ufHash(zelle + 3.1), ufHash(zelle + 8.7)));
    float punkt = (1.0 - smoothstep(0.10, 0.26, length(loc))) * 6.0;
    float v = min(mix(n0, n1, smoothstep(0.0, 1.0, tt - it)) / max(lam, 1e-4) * punkt, 14.0);
    v = mix(v, 1.0, smoothstep(5.0, 9.0, lam));
    m += (j == 0 ? 1.0 - (lf - l0) : lf - l0) * v;
  }
  return sonnenFarbe * g * max(m - 1.0, 0.0) * wirk * 2.0;
}
`;

/** Alles zusammen, vor den Fragment-Shader zu setzen (nach den Uniform-Deklarationen des Geländes). */
export const WASSER_UFER_GLSL = 'uniform float uUferAn;\nuniform float uUferGlitz;\n' + HELFER + SCHAUM_ALTER_GLSL + FLACHWASSER_GLSL + SPUELSAUM_GLSL + GLITZERN_GLSL;

/** Uniforms der Bausteine. an: false = alte Küste (Vergleich), glitzer: false = ohne Glitzern (Grafik „Niedrig“). */
export function wasserUferUniforms({ an = true, glitzer = true } = {}) {
  return { uUferAn: { value: an ? 1 : 0 }, uUferGlitz: { value: glitzer ? 1 : 0 } };
}
