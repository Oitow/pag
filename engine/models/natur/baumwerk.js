/**
 * @modul    baumwerk
 * @zweck    Realistische Bäume (EIN Baum-Generator): Rinde als Röhren mit Parallel-Transport-Rahmen + Laub als Blattgruppen-Karten mit Kugel-Normalen, kohärente Wind-Attribute, 2 LOD-Stufen
 * @api      baueBaumwerk(art, seed, { lod 0|1|2 (nah|mittel|weit), detail 0.3–1 (Laub), rinde 0–1 (Rinden-Detail Nahstufe), alter, hoehe, stil, dichte, breite, dicke, laub }) -> { rinde, laub, info, skelett } ; baueGeometrie(skelett, { stil, lod, detail }) -> { bark, leaves, info } ; netzAus(P, N, UV, C, WW, WP, I) ; LAUB_SECHSECK ; LAUB_VIERECK
 * @beispiel
 *   import { baueBaumwerk } from '../../engine/models/natur/baumwerk.js';
 *   import { baumwerkLook } from '../../engine/models/natur/baumwerk-texturen.js';
 *   const b = baueBaumwerk('eiche', 7, { lod: 0, detail: 0.6 }), m = baumwerkLook('eiche', 'natural');
 *   scene.add(new THREE.Mesh(b.rinde, m.bark), new THREE.Mesh(b.laub, m.leaf));   // pro Frame BAUMWERK_U.uTime.value = t
 * @tags     natur, baum, baumwerk, wald, lod, wind, rinde, laub, prozedural
 * @version  1.3.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { BAUMWERK_STILE } from './baumwerk-arten.js';
import { baueSkelett, kurveAn as sampleCurve, radiusAn as radiusAt, windAn as windAt, kronenBox as crownBounds, basis, baumHash as hash2,
         zufallAus as rngFrom, wertRauschen3 as vnoise3, clamp, sstep } from './baumwerk-skelett.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), STYLES = BAUMWERK_STILE;
export const LAUB_SECHSECK = [[-0.1, 0], [0.1, 0], [0.5, 0.38], [0.42, 0.97], [-0.42, 0.97], [-0.5, 0.38]];   // eng an die Blattgruppe geschnitten → weniger Overdraw
export const LAUB_VIERECK = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]];
const HEX = LAUB_SECHSECK, QUAD = LAUB_VIERECK;
/** Attribute → BufferGeometry (position, normal, uv, color, aWindW vec4, aWindP vec3). */
export function netzAus(P, N, UV, C, WW, WP, I) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('aWindW', new THREE.Float32BufferAttribute(WW, 4)); g.setAttribute('aWindP', new THREE.Float32BufferAttribute(WP, 3));
  g.setIndex(I); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

/** Geometrie bauen. o = { style, lod: 0 (voll) | 1 (Mitteldistanz) | 2 (weit: Stamm, Hauptäste, große Vierecke), detail: Laub-Detail 0.3–1, rinde: Rinden-Detail 0–1 (nur lod 0) } */
export function baueGeometrie(sk, o) {
  const { sp, branches, H, S } = sk, st = STYLES[o.style] || STYLES.natural, lod = o.lod | 0, detail = o.detail ?? 1, A = sk.A;
  const rd = lod ? 0 : clamp(o.rinde ?? 1, 0, 1), grob = !lod && rd < 0.6;   // Rinden-Detail der Nahstufe: grob = keine Feinzweige, halbe Ringe
  const M = sp.K * S.girth * (0.72 + 0.28 * A) * st.girth, paint = o.style === 'painterly';
  for (const b of branches) {             // Wind-Gewichte: Kinder erben Phase + Auslenkung ihres Elternasts → kohärente Bewegung
    if (!b.ex) continue;
    if (!b.parent) { b.wb = [0, 0]; b.p1 = 0; b.p2 = 0; }
    for (const c of b.children) { if (!c.ex) continue; c.wb = windAt(sp, b, c.t * b.len); c.p1 = b.level === 0 ? c.phase : b.p1; c.p2 = b.level <= 1 ? c.phase : b.p2; c.parR = radiusAt(sp, b, c.t * b.len) * M; }
  }
  // ---- Rinde: Röhren mit Parallel-Transport-Rahmen, UV v folgt dem Ast (Maserung entlang des Asts) ----
  const P = [], N = [], UV = [], C = [], WW = [], WP = [], I = [];
  let vtx = 0, tris = 0; const B = new V3(), dv = new V3();
  for (const b of branches) {
    if (!b.ex) continue;
    if (b.level >= 3 && (lod > 0 || grob || !st.L3)) continue;
    const rBase = radiusAt(sp, b, 0) * M;
    if (lod > 0 && b.level >= 2 && rBase < 0.09) continue;
    if (lod >= 2 && (b.level >= 2 || (b.level === 1 && (sp.blatt.typ === 'nadel' || rBase < 0.05)))) continue;   // weit: Stamm + Hauptäste (Nadelbäume: nur Stamm)
    if (grob && b.level >= 2 && rBase < 0.03) continue;
    let rad = lod >= 2 ? (b.level ? 3 : 5) : Math.max(3, Math.round(sp.lv[b.level].rad * st.rad * (lod ? 0.5 : 0.45 + 0.55 * rd))); if (rBase < 0.012) rad = 3;
    const ss = [], stride = st.ringStride * (lod >= 2 ? 3 : lod || grob ? 2 : 1);
    for (let i = 0; i < b.cum.length; i += stride) if (b.cum[i] < b.cl) ss.push(b.cum[i]);
    if (b.level === 0 && lod === 0 && !grob) for (const x of [0.12, 0.25, 0.4, 0.6, 0.85, 1.15, 1.6]) if (x + 0.35 < b.cl) ss.push(x + 0.35);
    if (b.level > 0 && lod === 0 && !grob && b.cl > 0.2) ss.push(Math.min(b.cl * 0.5, (b.parR || 0.05) * 1.2));
    ss.push(b.cl); ss.sort((a, c) => a - c);
    const ring = ss.filter((s, i) => i === 0 || s - ss[i - 1] > 0.015);
    const uRep = Math.max(1, Math.round(2 * Math.PI * rBase / (sp.rinde?.kachel ?? 0.5))),   // kachel = Rindenkachel-Breite in m (größer = im Spiel lesbarer)
      vScale = 1 / (2 * Math.PI * rBase / uRep * 2);
    // Unterseite kräftiger Eichengabeln: Maserung und Kragen folgen dem tragenden Stamm.
    const gabel = sk.spKey === 'eiche' && lod === 0 && b.level === 1 && !b.dead
      ? sampleCurve(b.parent, b.t * b.parent.len).d : null;
    let Nn = null; const start = vtx;
    for (const s of ring) {
      const at = sampleCurve(b, s), T = at.d;
      if (!Nn) Nn = basis(T)[0].clone(); else Nn.addScaledVector(T, -Nn.dot(T)).normalize();
      B.crossVectors(T, Nn);
      let r = radiusAt(sp, b, s) * M;
      if (b.level > 0 && !b.dead) r *= 1 + 0.35 * Math.exp(-s / ((b.parR || 0.05) * 1.4 + 0.02));   // Astkragen am Ansatz
      const y = at.p.y, fl = b.level === 0 ? sp.flare * Math.exp(-Math.max(0, y) / ((sp.flareH || 0.055) * H)) : 0;   // flareH: Höhe der Stammfuß-Verbreiterung (Anteil an H)
      if (b.level === 0 && sp.profil) r *= sp.profil(s / b.cl);   // optionales Stammprofil (Flaschen-/Tonnenstamm)
      let cr = 1, cg = 1, cb = 1;
      const ton = sp.rindeTon && sp.rindeTon(b, s, y, H); if (ton) { cr = ton[0]; cg = ton[1]; cb = ton[2]; }
      const ao = b.level === 0 ? 0.5 + 0.5 * sstep(-0.3, 1.8, y) : 0.92 - 0.07 * b.level;
      if (b.dead) { cr = cg = cb = 0.62; }
      if (paint) { cr *= 1.02; cg *= 0.95; cb *= 1.05; }
      const w = windAt(sp, b, s), w0 = sp.wind[0] * H * Math.pow(Math.max(0, y) / H, 2);
      for (let j = 0; j <= rad; j++) {
        const th = j / rad * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
        dv.set(Nn.x * cs + B.x * sn, Nn.y * cs + B.y * sn, Nn.z * cs + B.z * sn);
        const achsel = gabel ? Math.max(0, -dv.dot(gabel)) * Math.exp(-s / (2 * rBase + 0.01)) : 0;
        const rr = (1 + 0.48 * achsel) * r * (1 + fl * (0.65 + 0.55 * Math.cos(sp.lobes * th + b.phase) + 0.2 * Math.cos((sp.lobes + 3) * th)));
        P.push(at.p.x + dv.x * rr, at.p.y + dv.y * rr, at.p.z + dv.z * rr); N.push(dv.x, dv.y, dv.z);
        UV.push(j / rad * uRep, (s - achsel * rBase * 0.55) * vScale); C.push(cr * ao, cg * ao, cb * ao);
        WW.push(w0, w[0], w[1], 0); WP.push(b.p1, b.p2, 0);
      }
      vtx += rad + 1;
    }
    for (let k = 0; k < ring.length - 1; k++) for (let j = 0; j < rad; j++) { const a = start + k * (rad + 1) + j, c = a + rad + 1; I.push(a, a + 1, c, a + 1, c + 1, c); tris += 2; }
  }
  if (sp.lianen && lod < 2) {   // optionale hängende Lianen (Urwaldriese): dünne, leicht durchhängende Röhren von den Hauptästen bis fast zum Boden
    const li = sp.lianen, r = rngFrom(hash2(S.seed, 777)), cand = branches.filter(b => b.ex && !b.dead && b.level === 1 && b.cl > 3);
    const n = Math.min(cand.length ? 99 : 0, li.n[0] + Math.floor(r() * (li.n[1] - li.n[0] + 1))), seg = lod ? 3 : 6, sides = lod ? 3 : 5;
    for (let q = 0; q < n; q++) {
      const b = cand[Math.floor(r() * cand.length)], s0 = b.cl * (0.45 + 0.5 * r()), at = sampleCurve(b, s0), top = at.p, w = windAt(sp, b, s0);
      const hang = Math.max(2, top.y - (li.boden ?? 1.2)), sx = (r() - 0.5) * 0.8, sz = (r() - 0.5) * 0.8, ph = r() * 6;
      const base = vtx, rr = li.dicke ?? 0.035;
      for (let k = 0; k <= seg; k++) {
        const f = k / seg, sag = Math.sin(f * Math.PI) * 0.35;
        const cx = top.x + sx * f + Math.sin(ph + f * 3) * 0.12 + sag, cy = top.y - hang * f, cz = top.z + sz * f, rad2 = rr * (1.25 - 0.45 * f);
        for (let j = 0; j <= sides; j++) {
          const th = j / sides * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th);
          P.push(cx + c * rad2, cy, cz + sn * rad2); N.push(c, 0, sn); UV.push(j / sides * 0.5, f * hang * 0.5);
          C.push(0.5, 0.55, 0.3); WW.push(0, w[0] * (1 - 0.6 * f), w[1] * 0.3 * f, 0); WP.push(b.p1, b.p2, ph);
        }
        vtx += sides + 1;
      }
      for (let k = 0; k < seg; k++) for (let j = 0; j < sides; j++) { const a = base + k * (sides + 1) + j, c = a + sides + 1; I.push(a, a + 1, c, a + 1, c + 1, c); tris += 2; }
    }
  }
  const bark = netzAus(P, N, UV, C, WW, WP, I);
  // ---- Laub: Blattgruppen (Sprays) entlang der Zweige, mit Lücken aus 3D-Rauschen ----
  const cr = crownBounds(sk), LP = [], LN = [], LUV = [], LC = [], LWW = [], LWP = [], LI = [];
  let lv = 0, ltris = 0, cards = 0;
  const quad = st.quad || lod >= 2, shape = quad ? QUAD : HEX;   // weit: wenige große Vierecke
  const cnt = st.cardN * (lod >= 2 ? 0.022 : lod ? 0.075 : detail) * S.foliage, sizeMul = st.card * (lod >= 2 ? 4.6 : lod ? 2.7 : 1 / Math.sqrt(Math.max(0.2, detail)));
  const out = new V3(), upv = new V3(), side = new V3(), nn = new V3(), rnd = new V3(), pv = new V3(), nv = new V3();
  for (const b of branches) {
    if (!b.ex || b.dead) continue;
    let ok = b.level >= Math.min(1, sp.leafMin); if (b.level === 0) ok = b.cl < 6; if (!ok) continue;
    let lastKid = 0; for (const k of b.kids) lastKid = Math.max(lastKid, k.s);
    let s0;
    if (b.level === 0) s0 = 0.35 * b.cl;
    else if (sp.leafAlong) s0 = (b.level === sp.maxLevel ? 0.05 : 0.35) * b.cl;
    else s0 = b.level === sp.maxLevel ? 0.08 * b.cl : Math.max(0.3 * b.cl, Math.min(lastKid * 0.85, b.cl * 0.85));
    const span = b.cl - s0; if (span <= 0.02) continue;
    const r = rngFrom(hash2(b.seed, 4242)), ex = span / sp.spray * cnt; let n = Math.floor(ex); if (r() < ex - n) n++;
    for (let i = 0; i < n; i++) {
      const u = [r(), r(), r(), r(), r(), r(), r(), r()];
      const s = s0 + span * (i + 0.15 + 0.7 * u[0]) / n, at = sampleCurve(b, s);
      if (sp.laubAb && at.p.y < sp.laubAb * H) continue;   // z. B. Weide: Vorhang endet über Kopfhöhe
      if (vnoise3(at.p.x * sp.gapScale, at.p.y * sp.gapScale, at.p.z * sp.gapScale, (S.seed * 7 + 3) | 0) < sp.gap) continue;
      out.subVectors(at.p, cr.c).divide(cr.rv); const inner = out.length(); if (inner < 1e-4) out.copy(UP); out.normalize();
      upv.copy(at.d).multiplyScalar(0.5).addScaledVector(out, 0.65); upv.x += (u[1] - 0.5) * 0.9; upv.y += (u[2] - 0.5) * 0.5 + sp.cardUp - sp.droop; upv.z += (u[3] - 0.5) * 0.9; upv.normalize();
      rnd.set(u[4] - 0.5, u[5] - 0.5, u[6] - 0.5); if (sk.spKey === 'tanne') {
        // Nadeltriebe folgen dem Ast in flachen, leicht gegeneinander geneigten Fächern.
        upv.set(at.d.x + 0.32 * out.x, 0.40 * at.d.y + 0.22 * (u[2] - 0.5), at.d.z + 0.32 * out.z).normalize();
        rnd.set((u[4] - 0.5) * 0.75, 1, (u[6] - 0.5) * 0.75);
      }
      side.crossVectors(upv, rnd); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize(); nn.crossVectors(side, upv);
      if (nn.dot(out) + 0.4 * nn.y < 0) { side.negate(); nn.negate(); }
      const size = sp.card * (0.75 + 0.5 * u[7]) * sizeMul, tile = Math.floor(u[0] * 97) % 4, col = tile % 2, row = tile >> 1;
      const aoMin = sp.laubAo ?? 0.5, ao = aoMin + (1 - aoMin) * sstep(0.15, 0.95, inner);   // innen dunkler, aber nicht schwarz
      let tr = 0.93 + 0.14 * u[4], tg = 0.93 + 0.14 * u[5], tb = 0.9 + 0.12 * u[6];
      if (sp.laubTon) { tr *= sp.laubTon[0]; tg *= sp.laubTon[1]; tb *= sp.laubTon[2]; }   // optionale Tönung (Kirsche: Schattenseite nicht grau)
      if (paint) { const h = clamp((at.p.y - cr.c.y) / cr.rv.y * 0.5 + 0.5, 0, 1); tr *= 0.78 + 0.42 * h; tg *= 0.95 + 0.1 * h; tb *= 1.12 - 0.42 * h; }
      const wB = windAt(sp, b, s), ph = u[5] * 6.283, fold = sp.fold * st.fold * size;
      const verts = quad ? shape.map(v => [v[0], v[1], 0]) : [[0, 0.5, 1], ...shape.map(v => [v[0], v[1], 0])];
      const base = lv;
      for (const [lx, ly, c] of verts) {
        pv.copy(at.p).addScaledVector(side, lx * size).addScaledVector(upv, ly * size).addScaledVector(nn, c ? fold : -0.06 * size * Math.abs(lx));
        nv.subVectors(pv, cr.c).divide(cr.rv).normalize().multiplyScalar(0.68).addScaledVector(nn, 0.32).normalize();
        LP.push(pv.x, pv.y, pv.z); LN.push(nv.x, nv.y, nv.z);
        LUV.push((col + 0.5 + lx * 0.98) / 2, (row + 1 - (0.01 + ly * 0.98)) / 2);
        const a = ao * (0.9 + 0.1 * ly); LC.push(tr * a, tg * a, tb * a);
        LWW.push(sp.wind[0] * H * Math.pow(Math.max(0, pv.y) / H, 2), wB[0], wB[1], sp.wind[3] * ly * size); LWP.push(b.p1, b.p2, ph);
        lv++;
      }
      if (quad) { LI.push(base, base + 1, base + 2, base, base + 2, base + 3); ltris += 2; }
      else { for (let k = 0; k < 6; k++) LI.push(base, base + 1 + k, base + 1 + (k + 1) % 6); ltris += 6; }
      cards++;
    }
  }
  const leaves = netzAus(LP, LN, LUV, LC, LWW, LWP, LI);
  const bb = new THREE.Box3().copy(bark.boundingBox).union(leaves.boundingBox.isEmpty() ? bark.boundingBox : leaves.boundingBox);
  const trunk = branches[0];
  return { bark, leaves, info: { tris: tris + ltris, barkTris: tris, leafTris: ltris, cards, branches: branches.filter(b => b.ex).length,
    height: bb.max.y, box: bb, crownC: cr.c, crownR: Math.max(cr.rv.x, cr.rv.z), trunkR: radiusAt(sp, trunk, Math.min(trunk.cl, 1.35)) * M } };
}

/** Bequem: Art + Seed → fertige Geometrien. Rinde und Laub getrennt (Laub braucht Alpha-Test + eigenes Tiefenmaterial). */
export function baueBaumwerk(art, seed, o = {}) {
  const sk = baueSkelett(art, { ...o, seed });
  const g = baueGeometrie(sk, { style: o.stil || 'natural', lod: o.lod | 0, detail: o.detail ?? 1, rinde: o.rinde ?? 1 });
  return { rinde: g.bark, laub: g.leaves, info: g.info, skelett: sk };
}
