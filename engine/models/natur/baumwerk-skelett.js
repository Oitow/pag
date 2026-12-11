/**
 * @modul    baumwerk-skelett
 * @zweck    Baumwerk-Kern: Asthierarchie (Skelett) mit Seed je Ast, Alter (welche Äste existieren, Röhrenmodell-Dicke), Wind-Gewichte, Kronenbox, Rausch-Helfer
 * @api      baueSkelett(art, { seed, alter, hoehe, dichte, breite, dicke, laub }) -> skelett ; erzeugeSkelett(art, S) ; setzeAlter(sk, alter) ; radiusAn(sp, ast, s) ; windAn(sp, ast, s) ; kronenBox(sk) ; kurveAn(ast, s) -> {p, d} ; baumHash(a, b) -> uint32 ; gitter(i, j, k, s) ; wertRauschen3(x, y, z, s) ; fbm2(x, z, s, o) ; kachelRauschen(x, y, px, py, s) ; kachelFbm(u, v, fx, fy, okt, s) ; zufallAus(seed)
 * @beispiel
 *   import { baueSkelett } from '../../engine/models/natur/baumwerk-skelett.js';
 *   const sk = baueSkelett('buche', { seed: 7, alter: 0.8 });   // sk.branches[i].ex = existiert bei diesem Alter
 * @tags     natur, baum, baumwerk, skelett, aeste, alter, wind
 * @version  1.1.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { rng } from '../../core/rng.js';
import { artVon, BAUMWERK_STANDARD } from './baumwerk-arten.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), XA = new V3(1, 0, 0);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Zufallsfolge aus Seed (mulberry32 aus core/rng, Seed 0 → 1). */
export const zufallAus = seed => rng((seed >>> 0) || 1);
const rngFrom = zufallAus;
/** Zwei Ganzzahlen → uint32 (Seeds für Kind-Äste, Texturen). */
export function baumHash(a, b) { let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul((b | 0) + 0x165667b1, 0x85ebca6b)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15; return h >>> 0; }
const hash2 = baumHash;
export const gitter = (i, j, k, s) => hash2(hash2(hash2(i, j), k), s) / 4294967296;
const lat = gitter;
const sm = t => t * t * (3 - 2 * t);
export function wertRauschen3(x, y, z, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), fx = sm(x - i), fy = sm(y - j), fz = sm(z - k), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(lat(i, j, k, s), lat(i + 1, j, k, s), fx), L(lat(i, j + 1, k, s), lat(i + 1, j + 1, k, s), fx), fy),
           L(L(lat(i, j, k + 1, s), lat(i + 1, j, k + 1, s), fx), L(lat(i, j + 1, k + 1, s), lat(i + 1, j + 1, k + 1, s), fx), fy), fz);
}
const vnoise3 = wertRauschen3;
export const fbm2 = (x, z, s, o = 3) => { let v = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise3(x, 0.5, z, s + i * 13); n += a; a *= 0.5; x *= 2.03; z *= 2.03; } return v / n; };
// kachelbares 2D-Rauschen für Texturen (Periode px × py Gitterzellen)
export function kachelRauschen(x, y, px, py, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j), m = (a, p) => ((a % p) + p) % p;
  const a = lat(m(i, px), m(j, py), 0, s), b = lat(m(i + 1, px), m(j, py), 0, s), c = lat(m(i, px), m(j + 1, py), 0, s), d = lat(m(i + 1, px), m(j + 1, py), 0, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function kachelFbm(u, v, fx, fy, oct, s) { let sum = 0, amp = 0.5, n = 0; for (let o = 0; o < oct; o++) { sum += amp * kachelRauschen(u * fx, v * fy, fx, fy, s + o * 17); n += amp; amp *= 0.5; fx *= 2; fy *= 2; } return sum / n; }
export function basis(d) { const a = Math.abs(d.y) < 0.9 ? UP : XA; const u = new V3().crossVectors(d, a).normalize(); return [u, new V3().crossVectors(d, u)]; }
function rotOut(d, phi, ang) { const [u, v] = basis(d); const p = u.multiplyScalar(Math.cos(phi)).addScaledVector(v, Math.sin(phi)); return d.clone().multiplyScalar(Math.cos(ang)).addScaledVector(p, Math.sin(ang)).normalize(); }

/** Punkt + Richtung auf einem Ast bei Bogenlänge s. */
export function kurveAn(b, s) {
  const n = b.pts.length - 1; s = clamp(s, 0, b.len); const fi = Math.min(n - 1e-6, s / b.seg), i = Math.floor(fi), f = fi - i;
  const p = b.pts[i].clone().lerp(b.pts[i + 1], f);
  const d = b.tans[i + 1].clone().lerp(b.tans[Math.min(n, i + 2)], f).normalize();
  return { p, d };
}

/** Skelett erzeugen – unabhängig vom Alter. Jeder Ast hat einen eigenen Seed (aus dem Elternast) und eine Geburtszeit. */
export function erzeugeSkelett(art, S) {
  const sp = artVon(art), spKey = sp.key, H = S.height || sp.H, branches = [];
  const bias = new V3(1, 0, 0.25).normalize();         // Lichtseite (Lichtung) → leicht asymmetrische Krone
  const root = { level: 0, seed: hash2(S.seed, 991), start: new V3(0, -0.35, 0), dir: new V3(0, 1, 0), len: sp.trunk(rngFrom(hash2(S.seed, 5)), H) + 0.35, parent: null, t: 0, birth: 0, kind: 'trunk' };
  const q = [root];
  for (let qi = 0; qi < q.length; qi++) {
    const b = q[qi]; b.id = branches.length; branches.push(b);
    const r = rngFrom(b.seed), L = sp.kindLv?.[b.kind + ':' + b.level] ? { ...sp.lv[b.level], ...sp.kindLv[b.kind + ':' + b.level] } : sp.lv[b.level];   // kindLv: Ebenen-Werte je Astart (z. B. Stelzwurzel-Bogen)
    const nSeg = Math.max(2, Math.ceil(b.len / L.seg)), seg = b.len / nSeg;
    const p = b.start.clone(), d = b.dir.clone(), pts = [p.clone()], tans = [d.clone()];
    for (let i = 0; i < nSeg; i++) {
      const w = L.wander; d.x += (r() - 0.5) * 2 * w; d.y += (r() - 0.5) * w; d.z += (r() - 0.5) * 2 * w;
      if (L.kink && r() < L.kink) { d.x += (r() - 0.5) * 2 * L.kinkAmt; d.z += (r() - 0.5) * 2 * L.kinkAmt; d.y += (r() - 0.5) * L.kinkAmt; }
      d.y += L.trop * (b.level >= 2 ? 1 + i / nSeg : 1);
      d.normalize(); p.addScaledVector(d, seg); pts.push(p.clone()); tans.push(d.clone());
    }
    b.pts = pts; b.tans = tans; b.seg = seg; b.cum = pts.map((_, i) => i * seg);
    b.phase = r() * 6.283; b.grow = sp.grow[b.level]; b.children = []; b.deadR = sp.tipR * (2 + r() * 1.5);
    if (b.level < sp.maxLevel) {
      const specs = []; sp.spawn(b, r, H, S, specs);
      specs.forEach((c, i) => {
        const at = kurveAn(b, c.t * b.len), dir = rotOut(at.d, c.phi, c.ang);
        const hd = new V3(dir.x, 0, dir.z), hl = hd.length(); let len = c.len;
        if (b.level + 1 <= 2 && hl > 0.01) { hd.divideScalar(hl); len *= 1 + sp.asym * hd.dot(bias); len *= 1 + (S.spread - 1) * hl; }
        const ch = { level: b.level + 1, seed: hash2(b.seed, i + 1), start: at.p.clone(), dir, len: Math.max(0.08, len), parent: b, t: c.t, kind: c.kind || '',
                     birth: b.birth + b.grow * c.t + sp.delay[b.level + 1] };
        b.children.push(ch); q.push(ch);
      });
    }
  }
  let maxEnd = 0; for (const b of branches) maxEnd = Math.max(maxEnd, b.birth + b.grow);
  const k = 0.985 / maxEnd; for (const b of branches) { b.birth *= k; b.grow *= k; }
  return { sp, spKey, S, branches, H };
}

/** Alter anwenden: welche Äste existieren, wie lang sind sie, wie dick (Röhrenmodell). Bestehende Äste behalten Form + Seed. */
export function setzeAlter(sk, A) {
  const { sp, branches } = sk, trunk = branches[0]; sk.A = A;
  for (const b of branches) {
    const p = b.parent;
    b.ex = A > b.birth && (!p || (p.ex && !p.dead)); b.dead = false;
    if (!b.ex) { b.cl = 0; continue; }
    b.f = Math.min(1, (A - b.birth) / b.grow); b.cl = Math.max(0.03, b.len * b.f);
    if (b.level === 1 && sp.prune) {   // untere Äste sterben ab (Kiefer/Birke putzen sich selbst)
      const pr = trunk.cl * sp.prune * sstep(0.3, 1, A);
      if (b.start.y < pr) { b.dead = true; b.cl = Math.min(b.cl, 0.25 + 0.35 * ((b.seed % 1000) / 1000)); }
    }
  }
  const e = sp.pipe;
  for (let i = branches.length - 1; i >= 0; i--) {
    const b = branches[i]; if (!b.ex) continue;
    b.kids = b.children.filter(c => c.ex && !c.dead).map(c => ({ s: c.t * b.len, re: Math.pow(c.rb, e) }));
    let sum = Math.pow(sp.tipR, e); for (const k of b.kids) sum += k.re;
    b.rb = b.dead ? b.deadR : Math.pow(sum, 1 / e);
  }
  return sk;
}
export function radiusAn(sp, b, s) {
  if (b.dead) return b.deadR * (1 - 0.5 * s / Math.max(0.05, b.cl));
  const e = sp.pipe; let sum = Math.pow(sp.tipR, e), last = 0;
  for (const k of b.kids) { sum += k.re * clamp((k.s - s) / 0.6 + 0.5, 0, 1); if (k.s > last) last = k.s; }
  let r = Math.pow(sum, 1 / e);
  if (s > last && b.cl > last) r *= 1 - 0.5 * Math.pow((s - last) / (b.cl - last), 1.6);
  if (b.level === 0) r *= 1 + sp.trunkTaper * 0.5 * (1 - s / b.cl);
  if (sp.dick && sp.dick[b.kind]) r *= sp.dick[b.kind];   // dick: Dicken-Faktor je Astart
  return r;
}
export function windAn(sp, b, s) {
  if (b.level === 0) return [0, 0];
  const f = Math.min(1, s / Math.max(b.cl, 0.05)), own = (b.level === 1 ? sp.wind[1] : sp.wind[2]) * 0.15 * Math.pow(f, 1.5) * b.cl;
  return b.level === 1 ? [own, 0] : [b.wb[0], b.wb[1] + own];
}
export function kronenBox(sk) {
  const box = new THREE.Box3(); let any = false;
  for (const b of sk.branches) {
    if (!b.ex || b.dead || b.level < 1) continue;
    for (let i = 0; i < b.pts.length; i++) if (b.cum[i] <= b.cl) { box.expandByPoint(b.pts[i]); any = true; }
    box.expandByPoint(kurveAn(b, b.cl).p);
  }
  if (!any) { const t = sk.branches[0]; box.expandByPoint(kurveAn(t, t.cl * 0.4).p); box.expandByPoint(kurveAn(t, t.cl).p); box.expandByScalar(0.3); }
  const c = box.getCenter(new V3()), rv = box.getSize(new V3()).multiplyScalar(0.5).max(new V3(0.5, 0.5, 0.5));
  return { c, rv, box };
}

/** Bequem: Skelett erzeugen + Alter anwenden. o: { seed, alter, hoehe, dichte, breite, dicke, laub } */
export function baueSkelett(art, o = {}) {
  const S = { ...BAUMWERK_STANDARD, species: art, seed: o.seed ?? BAUMWERK_STANDARD.seed, age: o.alter ?? 1, height: o.hoehe || null,
              dens: o.dichte ?? 1, spread: o.breite ?? 1, girth: o.dicke ?? 1, foliage: o.laub ?? 1 };
  return setzeAlter(erzeugeSkelett(art, S), S.age);
}
