/**
 * @modul    ps2-figur-outfits
 * @zweck    Daten der PS2-Spielfigur: vier Outfits (Wanderer, Jäger, Schmied, Magier) + Seed-Varianten (Hautton, Haar, Augen, Flicken) → ein fertiger Bauplan für Geometrie und Textur
 * @api      PS2_OUTFITS ; PS2_HAUT ; ps2Spec({ seed, outfit, haut, haar, bart, farben }) -> spec ; farbeRgb(c) -> [r,g,b]
 * @beispiel
 *   import { ps2Spec } from '../../engine/models/character/ps2-figur-outfits.js';
 *   const spec = ps2Spec({ seed: 3, outfit: 'jaeger', bart: 'voll' });   // spec.teile.kapuzeAuf === true
 * @tags     figur, charakter, ps2, outfit, kleidung, look, seed
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { rng, hashSeed, pick, range } from '../../core/rng.js';

/** '#rgb' | '#rrggbb' | 0xrrggbb | [r,g,b] → [r,g,b] (0..255). */
export function farbeRgb(c) {
  if (Array.isArray(c)) return c.slice(0, 3);
  if (typeof c === 'number') return [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  let s = String(c || '#808080').replace('#', '');
  if (s.length === 3) s = s.split('').map((z) => z + z).join('');
  const n = parseInt(s, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [128, 128, 128];
}

/** Hauttöne (hell → dunkel), per Seed gewählt, wenn haut fehlt. */
export const PS2_HAUT = Object.freeze(['#f0c8a8', '#e3b08c', '#d29c74', '#b27a52', '#8a5a3a', '#6a4430']);
const HAARFARBEN = ['#2a1e16', '#4a2e1a', '#6a4424', '#8a5a2a', '#b08040', '#3a3230', '#7a3a1e'];
const AUGEN = ['#3a5a7a', '#4a6a3a', '#5a3a22', '#2a2a30', '#6a7a8a'];

/**
 * Outfits. teile = welche Zusatzteile gebaut werden; farben = Stoffe; breite = Körperbreite (Rig + Geometrie).
 * kragen: 'kutte' (gerollte Kapuze/Kragen), 'kapuze' (aufgesetzte Kapuze), 'stehkragen'.
 */
export const PS2_OUTFITS = Object.freeze({
  wanderer: {
    name: 'Wanderer', breite: 1, haar: 'kurz', bart: 'stoppel',
    farben: { oberteil: '#5b6e78', akzent: '#9a7a4a', hose: '#5a4a38', stiefel: '#4a3222', guertel: '#3a2618', umhang: '#5d5442', leder: '#7a5232', metall: '#b8a070', hemd: '#c8b898' },
    teile: { kragen: 'kutte', umhang: true, tasche: true, rock: 'kittel', schnuerung: true, flicken: 2, guertelBreit: false },
  },
  jaeger: {
    name: 'Jäger', breite: 1, haar: 'kurz', bart: 'keiner',
    farben: { oberteil: '#5a6238', akzent: '#7a5a34', hose: '#4a4030', stiefel: '#3e2c1e', guertel: '#2e2014', umhang: '#4a5232', leder: '#7a5434', metall: '#a0a4a8', hemd: '#b0a890' },
    teile: { kragen: 'kapuze', koecher: true, armschienen: true, rock: 'kittel', riemen: true, flicken: 1 },
  },
  schmied: {
    name: 'Schmied', breite: 1.12, haar: 'glatze', bart: 'voll',
    farben: { oberteil: '#a89878', akzent: '#5a3a24', hose: '#3e3a36', stiefel: '#2e2218', guertel: '#2a1c12', umhang: '#6a4428', leder: '#6a4428', metall: '#9a9ea4', hemd: '#c8b898' },
    teile: { kragen: null, schuerze: true, kurzeAermel: true, rock: null, guertelBreit: true, flicken: 1 },
  },
  magier: {
    name: 'Magier', breite: 0.96, haar: 'lang', bart: 'lang',
    farben: { oberteil: '#3a3e6a', akzent: '#c8a848', hose: '#2e2a3a', stiefel: '#3a2a20', guertel: '#6a2a2a', umhang: '#2e3258', leder: '#5a3a24', metall: '#c8a848', hemd: '#d8d0c0' },
    teile: { kragen: 'stehkragen', robe: true, weiteAermel: true, hut: true, rock: 'robe', flicken: 0 },
  },
});

const stilVon = (x, std) => (typeof x === 'string' && !x.startsWith('#') ? x : x?.stil) || std;
const farbeVon = (x, std) => (typeof x === 'string' && x.startsWith('#') ? x : x?.farbe) || std;

/**
 * Bauplan aus Optionen. Gleicher Seed + gleiche Optionen → gleicher Bauplan.
 * haut: Farbe; haar/bart: Stil-Name, Farbe oder { stil, farbe }; farben: einzelne Stoffe überschreiben.
 */
export function ps2Spec({ seed = 1, outfit = 'wanderer', haut, haar, bart, farben = {} } = {}) {
  const o = PS2_OUTFITS[outfit] || PS2_OUTFITS.wanderer;
  const name = PS2_OUTFITS[outfit] ? outfit : 'wanderer';
  const r = rng(hashSeed('ps2-figur', seed, name));
  const hautFarbe = haut || pick(r, PS2_HAUT);
  const haarFarbe = farbeVon(haar, name === 'magier' ? pick(r, ['#c8c4bc', '#a8a4a0', '#d8d4cc']) : pick(r, HAARFARBEN));
  const augen = pick(r, AUGEN);
  // Flicken: Region, Mitte (0..1), Größe in Pixeln
  const flicken = [];
  for (let i = 0; i < (o.teile.flicken || 0); i++)
    flicken.push({ wo: pick(r, ['oberteil', 'bein', 'aermel']), u: range(r, 0.15, 0.85), v: range(r, 0.3, 0.8), w: Math.round(range(r, 7, 12)), h: Math.round(range(r, 6, 10)), ton: range(r, -0.25, 0.2) });
  const F = {};
  for (const [k, v] of Object.entries({ ...o.farben, ...farben })) F[k] = farbeRgb(v);
  return {
    outfit: name, name: o.name, seed, breite: o.breite,
    haut: farbeRgb(hautFarbe), augen: farbeRgb(augen),
    haar: { stil: stilVon(haar, o.haar), farbe: farbeRgb(haarFarbe) },
    bart: { stil: stilVon(bart, o.bart), farbe: farbeRgb(farbeVon(bart, haarFarbe)) },
    farben: F, teile: { ...o.teile }, flicken,
    narbe: r() < 0.3, sommersprossen: r() < 0.25,
    variante: r(),                      // 0..1 für kleine Formunterschiede (Nase, Kinn)
  };
}
