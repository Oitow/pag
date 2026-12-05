// Wildgrund-Palme: über alle Stufen dasselbe Skelett, dieselbe Kronenlage und derselbe Seed.
// Nah ist der Blattrand fein gefiedert, mittel gröber, fern nur die gebogene Grundform.
import { hashSeed, rng } from '../../../engine/core/rng.js';
import { art as artVon } from '../../../engine/models/natur/baum-arten.js';
import { baueSkelett } from '../../../engine/models/natur/baum-skelett.js';
import { createTeile, roehre, farbe, mische } from '../../../engine/models/natur/natur-basis.js';

const ART = artVon('palme');
const TAU = Math.PI * 2;
const RINDE = farbe('#84705a'), HELL = farbe('#ae997c');
const LAUB = ART.laub.farben.map(farbe), SPITZE = farbe('#819b44');
const GOLDWINKEL = Math.PI * (3 - Math.sqrt(5));

export function baueWildgrundPalme(variante, detail) {
  const seed = hashSeed(17, 'palme', variante);
  const sk = baueSkelett(ART, seed, { detail: 1 });
  const a = sk.aeste[0], top = sk.spitze;
  const r = rng(hashSeed(seed, 'krone'));
  const sammler = createTeile({ seed, jitter: 0.027, ao: (_x, y, _z, ny) =>
    (0.93 + 0.07 * ny) * (0.82 + 0.18 * Math.min(1, Math.max(0, y))) });
  const indizes = detail === 0 ? [0, 2, 4, 6, 8] : a.punkte.map((_, i) => i);
  roehre(sammler, indizes.map(i => a.punkte[i]), indizes.map(i => a.radien[i]), {
    seiten: [4, 5, 7][detail], wind: indizes.map(i => a.wind[i]), spitze: false,
    farbeFn: (i, j) => mische(RINDE, HELL, 0.11 + 0.045 * ((j + i) % 3) + i * 0.014),
  });
  const winkel0 = r() * TAU, n = [6, 8, 11][detail], segmente = [3, 4, 12][detail];
  for (let i = 0; i < n; i++) {
    // Die ersten, breit verteilten Wedel bleiben in jeder Stufe erhalten.
    const az = winkel0 + i * GOLDWINKEL + (r() - 0.5) * 0.17;
    const dx = Math.cos(az), dz = Math.sin(az);
    const L = sk.laub[0].groesse * (0.78 + 0.34 * r());
    const hub = i < 6 ? 0.45 + 0.23 * r() : 0.62 + 0.27 * r();
    const durchhang = i < 6 ? 0.9 + 0.16 * r() : 0.67 + 0.2 * r();
    const t0 = 0.14;  // freier Wedelstiel
    const basis = [top[0] + dx * 0.08, top[1] - (i < 6 ? 0.11 : 0), top[2] + dz * 0.08];
    const rippe = t => [basis[0] + dx * t * L, basis[1] + L * (hub * t - durchhang * t * t), basis[2] + dz * t * L];
    const f0 = LAUB[i % LAUB.length];
    const schritt = 1 / segmente;
    for (let j = 0; j < segmente; j++) {
      const t = j * schritt, u = (j + 1) * schritt, p = rippe(t), q = rippe(u);
      const wind = t => 0.32 + 0.64 * t;
      const rand = (t, s, j) => {
        if (j === segmente) return rippe(1);
        const zahn = detail === 2 ? (j % 2 ? 1 : 0.57) : 1;
        const b = L * (0.004 + 0.113 * Math.sin(Math.PI * t ** 0.66) * zahn);
        const k = rippe(Math.min(1, t + (j ? 0.065 * (1 - 0.6 * t) : t0 * 0.2)));
        return [k[0] - dz * s * b, k[1] - b * 0.59, k[2] + dx * s * b];
      };
      for (const s of [1, -1]) {
        const x = rand(t, s, j), y = rand(u, s, j + 1);
        const f = mische(f0, SPITZE, 0.4 * u + (s === 1 ? 0.09 : 0));
        if (s > 0) sammler.dreieck(p, x, q, f, wind(t), wind(t), wind(u));
        else sammler.dreieck(p, q, x, f, wind(t), wind(u), wind(t));
        if (j + 1 < segmente) {
          if (s > 0) sammler.dreieck(x, y, q, f, wind(t), wind(u), wind(u));
          else sammler.dreieck(x, q, y, f, wind(t), wind(u), wind(u));
        }
      }
    }
  }
  return { geometrie: sammler.geometrie(), stammRadius: sk.stammRadius };
}
