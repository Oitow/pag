// Ein brauchbarer Ort in der echten Welt, keine platzierten Startgegenstände.
import { streuKacheln, streueKachel, streuStufe, STREU_ARTEN, STRIDE } from './natur-streu.js?v=20261210-urwald1';
import { ernte } from './ernte.js';

const STICK = new Set(['busch', 'busch_unterholz', 'ginster']);
const TREES = new Set(['fichte', 'birke', 'kiefer', 'tanne', 'eiche', 'buche', 'ahorn', 'weide', 'tropenbaum', 'palme', 'akazie', 'olive', 'pinie']);
const MAX_KACHELN = 28;
const norm = (v) => { const l = Math.hypot(...v); return l > 0 ? v.map(n => n / l) : null; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const plus = (a, b, t = 1) => a.map((v, i) => v + b[i] * t);
const mul = (a, t) => a.map(v => v * t);
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function fundeIn(k, R) {
  const funde = [[], [], []];
  for (let i = 0; i < k.anzahl; i++) {
    const o = i * STRIDE, art = STREU_ARTEN[k.daten[o]];
    const s = art === 'geroell' ? 1 : STICK.has(art) ? 0 : TREES.has(art) ? 2 : -1;
    if (s < 0) continue;
    if (s !== 2 && !ernte(art, k.daten[o + 4], {}).gibt.some(([id, n]) => id === ['stoecke', 'steine'][s] && n >= 2)) continue;
    const p = k.mitte.map((v, j) => v + k.daten[o + 1 + j]), d = norm(p);
    if (d) funde[s].push({ p, aufKugel: mul(d, R) });
  }
  return funde;
}

/** Start und Wege ohne Wasser, Lava oder steile Stufen. Kein Ersatz für Navigation über lange Strecken. */
function bodenprobe(planet, d, abstand = 0.05) {
  const p = planet.probe(...d, 1);
  return p.wasser > p.h - abstand || p.lava > 0.08 || p.vulkan > 0.48 ? null : p.h;
}
function begehbar(planet, a, b, hVorher) {
  const L = dist(a, b), n = Math.max(2, Math.ceil(L / 4));
  for (let i = 1; i <= n; i++) {
    const d = norm(mixed(a, b, i / n));
    const h = bodenprobe(planet, d);
    if (h == null || Math.abs(h - hVorher) > (L / n) * 0.52 + 0.18) return false;
    hVorher = h;
  }
  return true;
}

function suche(planet, richtung, funde, steinFunde) {
  const R = planet.radius, mitte = mul(richtung, R);
  const ankerNahe = (a, b) => dist(a.aufKugel, mitte) - dist(b.aufKugel, mitte);
  const [holzer, steine, baeume] = funde.map((g, i) => g.slice().sort(ankerNahe).slice(0, i === 2 ? 80 : 35));
  const kandidaten = [];
  for (const stock of holzer) for (const stein of steine) {
    const L = dist(stock.aufKugel, stein.aufKugel);
    if (L > 54) continue;
    const d = norm(mixed(stock.aufKugel, stein.aufKugel, 0.5)), m = mul(d, R);
    const baum = baeume.map(b => ({ b, ab: dist(b.aufKugel, m) })).filter(b => b.ab > 5 && b.ab < 54).sort((a, b) => a.ab - b.ab).slice(0, 4);
    if (baum.length) kandidaten.push({ stock, stein, L, d, m, baum, score: L + dist(m, mitte) * 0.12 + baum[0].ab * 0.19 });
  }
  kandidaten.sort((a, b) => a.score - b.score);
  for (const k of kandidaten.slice(0, 30)) {
    const delta = plus(k.stein.aufKugel, k.stock.aufKugel, -1), seit = norm(cross(k.d, delta));
    if (!seit) continue;
    for (const versatz of [0, 5, -5, 9, -9]) {
      const d = norm(plus(k.m, seit, versatz)), start = mul(d, R);
      const h = bodenprobe(planet, d, 0.30);
      if (h == null || dist(k.stock.aufKugel, start) < 3.2 || dist(k.stein.aufKugel, start) < 3.2 ||
          baeume.some(b => dist(b.aufKugel, start) < 2.0)) continue;
      const seiten = [seit, cross(d, seit)];
      if (seiten.some(q => [-1, 1].some(v => {
        const h1 = bodenprobe(planet, norm(plus(start, q, 2 * v)), 0.20);
        return h1 == null || Math.abs(h1 - h) > 0.84;
      }))) continue;
      if (!begehbar(planet, start, k.stock.aufKugel, h) || !begehbar(planet, start, k.stein.aufKugel, h)) continue;
      const baum = k.baum.find(b => begehbar(planet, start, b.b.aufKugel, h));
      if (!baum) continue;
      let steinorte;
      if (steinFunde > 1) {
        const erreichbar = [k.stein];
        for (const fund of steine.slice().sort((a,b)=>dist(start,a.aufKugel)-dist(start,b.aufKugel))) {
          if (erreichbar.length >= steinFunde) break;
          if (!erreichbar.includes(fund) && dist(start,fund.aufKugel) <= 55 &&
              begehbar(planet,start,fund.aufKugel,h)) erreichbar.push(fund);
        }
        if (erreichbar.length < steinFunde) continue;
        steinorte = erreichbar.map(f => f.p);
      }
      const ziel = dist(k.stock.aufKugel, start) < dist(k.stein.aufKugel, start) ? k.stock.aufKugel : k.stein.aufKugel;
      const vorn = norm(plus(ziel, d, -dot(ziel, d)));
      if (vorn) return { richtung: d, vorn, boden: h, funde: { stoecke: k.stock.p, steine: k.stein.p, baum: baum.b.p, ...(steinorte ? { steinorte } : {}) } };
    }
  }
  return null;
}

/** anker = bevorzugte Erd-Orte als Liste von Einheitsvektoren, z. B. Fluss, Waldrand, Küste. */
export function findeWildstart({ planet, anker, waldboden = true, steinFunde = 1 }) {
  const R = planet.radius, L = streuStufe(R), fertig = new Map(), zaehler = [];
  for (const ort of anker) {
    const d = ort && norm(ort);
    if (!d || d.some(x => !Number.isFinite(x))) continue;
    const ks = streuKacheln(d, R, L, 170).slice(0, 9);
    zaehler.push({ d, ks, pos: 0, funde: [[], [], []] });
  }
  // Erst pro Landschaft wenige nahe Kacheln ansehen, danach einmal auf die Nachbarkacheln erweitern.
  for (const max of [4, 9]) for (const a of zaehler) {
    for (; a.pos < Math.min(max, a.ks.length); a.pos++) {
      const k = a.ks[a.pos];
      let f = fertig.get(k.key);
      if (!f && fertig.size < MAX_KACHELN) {
        f = fundeIn(streueKachel(k, planet, { waldboden }), R);
        fertig.set(k.key, f);
      }
      if (f) for (let i = 0; i < 3; i++) a.funde[i].push(...f[i]);
    }
    const start = suche(planet, a.d, a.funde, steinFunde);
    if (start) return start;
  }
  return null;
}
