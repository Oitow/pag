/**
 * @modul    ps2-figur-geo
 * @zweck    Low-Poly-Netzbauer für gehäutete Figuren ohne THREE: Röhren aus Ringen (Gliedmaßen, Rumpf, Kopf, Kragen, offene Bögen), Karten (Haare, Umhang), Quader – mit Atlas-UV, Knochengewichten je Ring, eingebackener Verdeckung als Vertexfarbe und geglätteten Normalen über Nähte hinweg
 * @api      createGeoBau(knochen) -> { rohr(ringe, opts), karte(ecken, region, rect, gewichte, opts), quader(mitte, halb, region, gewichte, opts), dreiecke(), ergebnis() -> { position, normal, uv, color, skinIndex, skinWeight, index, dreiecke } }
 * @beispiel
 *   import { createGeoBau } from '../../engine/models/character/ps2-figur-geo.js';
 *   const bau = createGeoBau(['basis', 'becken', 'torso']);
 *   bau.rohr([{ c: [0, 1, 0], r: [0.15, 0.1], w: { becken: 1 }, v: 0 }, { c: [0, 1.4, 0], r: [0.17, 0.11], w: { torso: 1 }, v: 1 }],
 *            { region: 'oberteil', seiten: 10 });
 *   const daten = bau.ergebnis();   // → BufferAttributes (siehe ps2-figur)
 * @tags     figur, mesh, skinning, lowpoly, ps2, uv, geometrie
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { uvVon } from './ps2-figur-textur.js';

const fn = (x, ...a) => (typeof x === 'function' ? x(...a) : x);
const form = (x, e) => (e === 1 ? x : Math.sign(x) * Math.abs(x) ** e);

export function createGeoBau(knochen) {
  const kIndex = Object.fromEntries(knochen.map((n, i) => [n, i]));
  const P = [], UV = [], C = [], SI = [], SW = [], G = [], I = [];
  let gruppe = 0;

  function punkt(p, uv, w, ao, g) {
    const liste = Object.entries(w).filter(([n, x]) => x > 0 && n in kIndex).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const summe = liste.reduce((s, [, x]) => s + x, 0) || 1;
    for (let k = 0; k < 4; k++) { SI.push(liste[k] ? kIndex[liste[k][0]] : 0); SW.push(liste[k] ? liste[k][1] / summe : 0); }
    if (!liste.length) SW[SW.length - 4] = 1;
    P.push(p[0], p[1], p[2]); UV.push(uv[0], uv[1]); C.push(ao, ao, ao); G.push(g);
    return P.length / 3 - 1;
  }
  /** Dreieck so wenden, dass seine Normale zu hint zeigt. */
  function drei(a, b, c, hint) {
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2];
    const ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az;
    const vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-14) return;
    if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) I.push(a, c, b); else I.push(a, b, c);
  }
  const mitte = (ids) => { const m = [0, 0, 0]; for (const i of ids) for (let k = 0; k < 3; k++) m[k] += P[i * 3 + k] / ids.length; return m; };
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

  /**
   * Röhre aus Ringen. ring = { c:[x,y,z], r:[ra, rb], w: {knochen: gewicht} | (θ, p) => {...}, ao: 0..1 | (θ, p) => …, v: 0..1, eck: 1, versatz: (θ) => [dx,dy,dz] }
   * opts = { region, seiten = 8, achse = 'y' | 'z', spiegel = 1 (−1 = an X gespiegelt), u = [0, 1], bogen: [θa, θb] (offen),
   *          deckel: { oben, unten }, doppelt: false, innen: 'innen' }
   * θ = 0 zeigt nach vorn (+Z) bzw. bei achse 'z' nach oben; u = 0,5 liegt dort.
   */
  function rohr(ringe, o = {}) {
    const n = o.seiten || 8, s = o.spiegel || 1, [u0, u1] = o.u || [0, 1], achse = o.achse || 'y';
    const [ta, tb] = o.bogen || [-Math.PI, Math.PI];
    const seite = (innen) => {
      const g = ++gruppe, reg = innen ? (o.innen || o.region) : o.region, V = [];
      for (const ring of ringe) {
        const reihe = [];
        for (let j = 0; j <= n; j++) {
          const t = ta + (tb - ta) * j / n, e = ring.eck || 1, sx = form(Math.sin(t), e), cy = form(Math.cos(t), e);
          const p = achse === 'z'
            ? [ring.c[0] + s * ring.r[0] * sx, ring.c[1] + ring.r[1] * cy, ring.c[2]]
            : [ring.c[0] + s * ring.r[0] * sx, ring.c[1], ring.c[2] + ring.r[1] * cy];
          if (ring.versatz) { const d = ring.versatz(t); p[0] += s * d[0]; p[1] += d[1]; p[2] += d[2]; }
          const ao = fn(ring.ao ?? 1, t, p) * (innen ? 0.72 : 1);
          reihe.push(punkt(p, uvVon(reg, u0 + (u1 - u0) * j / n, ring.v), fn(ring.w, t, p), ao, g));
        }
        V.push(reihe);
      }
      const flip = innen ? -1 : 1;
      for (let i = 0; i + 1 < V.length; i++) {
        const achsMitte = ringe[i].c.map((x, k) => (x + ringe[i + 1].c[k]) / 2);
        for (let j = 0; j < n; j++) {
          const a = V[i][j], b = V[i][j + 1], c = V[i + 1][j + 1], d = V[i + 1][j];
          const h = minus(mitte([a, b, c, d]), achsMitte).map((x) => x * flip);
          drei(a, b, c, h); drei(a, c, d, h);
        }
      }
      // Deckel: Fächer zur Mitte (gleiche Glättungsgruppe → runde Kuppe)
      for (const [wo, i, vorher] of [['oben', V.length - 1, V.length - 2], ['unten', 0, 1]]) {
        const d = o.deckel?.[wo];
        if (!d || innen) continue;
        const ring = ringe[i], spitze = d.spitze || [0, 0, 0];
        const c = punkt([ring.c[0] + spitze[0], ring.c[1] + spitze[1], ring.c[2] + spitze[2]], uvVon(reg, (u0 + u1) / 2, d.v ?? ring.v), fn(ring.w, 0, ring.c), d.ao ?? fn(ring.ao ?? 1, 0, ring.c), g);
        const h = minus(ring.c, ringe[vorher].c);
        for (let j = 0; j < n; j++) drei(V[i][j], V[i][j + 1], c, h);
      }
    };
    seite(false);
    if (o.doppelt) seite(true);
  }

  /** Viereck (oben-links, oben-rechts, unten-rechts, unten-links). rect = [u0, v0, u1, v1] in der Region. gewichte: eins oder je Ecke. */
  function karte(ecken, region, rect = [0, 0, 1, 1], gewichte = {}, o = {}) {
    const [a0, b0, a1, b1] = rect, uvs = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
    const w = Array.isArray(gewichte) ? gewichte : [gewichte, gewichte, gewichte, gewichte];
    const ao = o.ao || [1, 1, 1, 0.8];
    const nrm = o.aussen || (() => { const u = minus(ecken[1], ecken[0]), v = minus(ecken[3], ecken[0]); return [u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]]; })();
    for (const seite of o.doppelt === false ? [1] : [1, -1]) {
      const g = ++gruppe, h = nrm.map((x) => x * seite);
      const ids = ecken.map((p, k) => punkt(p, uvVon(region, uvs[k][0], uvs[k][1]), w[k], (Array.isArray(ao) ? ao[k] : ao) * (seite < 0 ? 0.7 : 1), g));
      drei(ids[0], ids[1], ids[2], h); drei(ids[0], ids[2], ids[3], h);
    }
  }

  /** Quader mit flachen Seiten, optional um Y gedreht (o.dreh). */
  function quader(m, halb, region, gewichte, o = {}) {
    const cs = Math.cos(o.dreh || 0), sn = Math.sin(o.dreh || 0);
    const ecke = (x, y, z) => { const px = x * halb[0], pz = z * halb[2]; return [m[0] + px * cs + pz * sn, m[1] + y * halb[1], m[2] - px * sn + pz * cs]; };
    const seiten = [[[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]], [[1, 1, -1], [-1, 1, -1], [-1, -1, -1], [1, -1, -1]],
      [[1, 1, 1], [1, 1, -1], [1, -1, -1], [1, -1, 1]], [[-1, 1, -1], [-1, 1, 1], [-1, -1, 1], [-1, -1, -1]],
      [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]], [[-1, -1, 1], [1, -1, 1], [1, -1, -1], [-1, -1, -1]]];
    for (const f of seiten) {
      const e = f.map((k) => ecke(...k)), fm = [0, 1, 2].map((k) => e.reduce((s, p) => s + p[k], 0) / 4);
      karte(e, region, o.rect, gewichte, { doppelt: false, aussen: minus(fm, m), ao: o.ao ?? 1 });
    }
  }

  function ergebnis() {
    const nv = P.length / 3, N = new Float32Array(nv * 3), summe = new Map();
    const schl = (i) => `${G[i]}|${Math.round(P[i * 3] * 1e4)},${Math.round(P[i * 3 + 1] * 1e4)},${Math.round(P[i * 3 + 2] * 1e4)}`;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
      const u = [P[b * 3] - P[a * 3], P[b * 3 + 1] - P[a * 3 + 1], P[b * 3 + 2] - P[a * 3 + 2]];
      const v = [P[c * 3] - P[a * 3], P[c * 3 + 1] - P[a * 3 + 1], P[c * 3 + 2] - P[a * 3 + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      for (const i of [a, b, c]) { const k = schl(i), s = summe.get(k) || [0, 0, 0]; s[0] += n[0]; s[1] += n[1]; s[2] += n[2]; summe.set(k, s); }
    }
    for (let i = 0; i < nv; i++) {
      const s = summe.get(schl(i)) || [0, 1, 0], l = Math.hypot(...s) || 1;
      N[i * 3] = s[0] / l; N[i * 3 + 1] = s[1] / l; N[i * 3 + 2] = s[2] / l;
    }
    return {
      position: new Float32Array(P), normal: N, uv: new Float32Array(UV), color: new Float32Array(C),
      skinIndex: new Uint16Array(SI), skinWeight: new Float32Array(SW),
      index: nv > 65535 ? new Uint32Array(I) : new Uint16Array(I), dreiecke: I.length / 3,
    };
  }
  return { rohr, karte, quader, dreiecke: () => I.length / 3, ergebnis };
}
