/**
 * @modul    requisiten-bauer
 * @zweck    Low-Poly-Bauer für texturierte PS2-Requisiten: Drehkörper (auch Bögen/Sektoren, oval, verbeult), Kästen, Balken, Rohrbögen, Vierecke – mit Atlas-UV, Vertexfarben als Verdeckung (Innen/Boden dunkler, Kanten heller) und Brocken-Gruppen fürs Zerbrechen
 * @api      createRequisitenBauer({ seed, jitter, bodenAo }) -> { teil(k), ring(profil,o), kasten(w,h,d,o), balken(a,b,w,d,o), bogen(R,rr,a0,a1,o), viereck(p0,p1,p2,p3,o), geometrie(), brocken(), dreiecke }
 * @beispiel
 *   import { createRequisitenBauer } from '../../engine/models/requisiten/requisiten-bauer.js';
 *   import { FELD } from '../../engine/models/requisiten/requisiten-textur.js';
 *   const b = createRequisitenBauer({ seed: 3 });
 *   b.teil(0).ring([[0.1, 0], [0.12, 0.2]], { seg: 10, feld: FELD.dauben, uK: 4 });
 *   const geo = b.geometrie();   // position, normal, uv, color
 * @tags     requisiten, mesh, lowpoly, ps2, uv, atlas, vertexfarben, verdeckung, brocken, zerbrechen
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 *
 * Gemeinsame Optionen o: { feld (FELD.*), farbe ('#fff' = Textur pur), t (Lage wie tMatrix), hell (Helligkeitsfaktor) }.
 * Ring-Profil [[radius, y], …]: außen von unten nach oben, dann innen von oben nach unten → Normalen zeigen von selbst richtig.
 */
import * as THREE from 'three';
import { rng, hash2 } from '../../core/rng.js';
import { tMatrix } from '../../render/mesh-builder.js';
import { feldUV } from './requisiten-textur.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(),
  _nm = new THREE.Matrix3(), _col = new THREE.Color(), _q = new THREE.Quaternion(), _y = new THREE.Vector3(0, 1, 0);
const lerp = (a, b, t) => a + (b - a) * t;

export function createRequisitenBauer({ seed = 1, jitter = 0.05, bodenAo = 0.18 } = {}) {
  const r = rng(seed);
  const gruppen = new Map();
  let akt = 0, dreiecke = 0;
  const ziel = () => { let g = gruppen.get(akt); if (!g) gruppen.set(akt, g = { pos: [], nor: [], uv: [], col: [] }); return g; };

  /** Vertices: { p:[x,y,z], n:[x,y,z], uv:[u,v] (feld-lokal), h: Helligkeit }. k = Farbfaktor (Zittern) für alle Dreiecke des Aufrufs. */
  function flaeche(verts, tris, o, m) {
    _nm.getNormalMatrix(m);
    _col.set(o.farbe ?? '#ffffff');
    const g = ziel(), k = 1 + (r() - 0.5) * 2 * jitter, feld = o.feld ?? 0;
    const w = verts.map((v) => {
      const p = new THREE.Vector3(...v.p).applyMatrix4(m), n = new THREE.Vector3(...v.n).applyMatrix3(_nm).normalize();
      return { p, n, uv: feldUV(feld, Math.min(1, Math.max(0, v.uv[0])), Math.min(1, Math.max(0, v.uv[1]))), h: v.h ?? 1 };
    });
    for (const [i0, i1, i2] of tris) {
      let a = w[i0], b = w[i1], c = w[i2];
      _a.subVectors(b.p, a.p); _b.subVectors(c.p, a.p); _c.crossVectors(_a, _b);
      if (_c.lengthSq() < 1e-14) continue;
      _n.copy(a.n).add(b.n).add(c.n);
      if (_c.dot(_n) < 0) { const t = b; b = c; c = t; }
      for (const v of [a, b, c]) {
        const boden = bodenAo > 0 ? 0.62 + 0.38 * Math.min(1, Math.max(0, v.p.y / bodenAo)) : 1;
        const f = k * v.h * (o.hell ?? 1) * boden;
        g.pos.push(v.p.x, v.p.y, v.p.z); g.nor.push(v.n.x, v.n.y, v.n.z); g.uv.push(v.uv[0], v.uv[1]);
        g.col.push(Math.min(1, _col.r * f), Math.min(1, _col.g * f), Math.min(1, _col.b * f));
      }
      dreiecke++;
    }
    return b;
  }

  const b = {
    /** Folgende Formen gehören zu Brocken k (fürs Zerbrechen). */
    teil(k) { akt = k; return b; },

    /**
     * Drehkörper um Y. o: { seg = 10 (Segmente im Bogen), bogen = [0, 2π], uK (Segmente je Feldbreite; Standard: Feld einmal rundum),
     * uStart, vB = [0, 1] (genutzter v-Bereich), hellUnten = 1, hellOben = 1, hellP (je Profilpunkt), weich, beule (radiales Rauschen),
     * planar (uv aus x/z, für Deckel und Böden) }.
     */
    ring(profil, o = {}) {
      const seg = o.seg ?? 10, [w0, w1] = o.bogen ?? [0, Math.PI * 2];
      const uK0 = Math.round(seg * Math.PI * 2 / (w1 - w0)), uK = o.uK ?? uK0, vB = o.vB ?? [0, 1];
      // Kantennormalen in der (r, y)-Ebene, Längen für v
      const kn = [], len = [0];
      for (let j = 0; j + 1 < profil.length; j++) {
        const dr = profil[j + 1][0] - profil[j][0], dy = profil[j + 1][1] - profil[j][1], l = Math.hypot(dr, dy) || 1;
        kn.push([dy / l, -dr / l]); len.push(len[j] + l);
      }
      const ges = len[len.length - 1] || 1, ext = profil.reduce((m, p) => Math.max(m, p[0]), 0.001);
      const verts = [], tris = [];
      for (let j = 0; j + 1 < profil.length; j++) {
        for (let i = 0; i < seg; i++) {
          const basis = verts.length;
          for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
            const ii = i + di, jj = j + dj, w = lerp(w0, w1, ii / seg), c = Math.cos(w), s = Math.sin(w);
            // Beule hängt nur von Winkel und Höhe ab → Nähte zwischen Sektoren und Teilprofilen bleiben dicht
            const gi = ((Math.round(w / (Math.PI * 2) * uK0) % uK0) + uK0) % uK0;
            const beule = o.beule ? 1 + (hash2(gi, Math.round(profil[jj][1] * 1000), seed) - 0.5) * 2 * o.beule : 1;
            const rr = profil[jj][0] * beule;
            let nr = kn[j][0], ny = kn[j][1];
            if (o.weich) {
              const nb = kn[dj ? Math.min(j + 1, kn.length - 1) : Math.max(j - 1, 0)];
              const ax = nr + nb[0], ay = ny + nb[1], l = Math.hypot(ax, ay) || 1; nr = ax / l; ny = ay / l;
            }
            const vv = len[jj] / ges;
            const uv = o.planar ? [0.5 + rr * c / ext * 0.5, 0.5 + rr * s / ext * 0.5]
              : [(((o.uStart ?? 0) + i) % uK + di) / uK, lerp(vB[0], vB[1], vv)];
            const h = o.hellP ? o.hellP[jj] : lerp(o.hellUnten ?? 1, o.hellOben ?? 1, vv);
            verts.push({ p: [rr * c, profil[jj][1], rr * s], n: [nr * c, ny, nr * s], uv, h });
          }
          tris.push([basis, basis + 1, basis + 2], [basis, basis + 2, basis + 3]);
        }
      }
      return flaeche(verts, tris, o, tMatrix(o.t));
    },

    /** Quader w×h×d um die Mitte. o.m = Meter je Feldbreite (kleine Flächen nutzen nur einen Teil des Felds), o.quer = Maserung quer. */
    kasten(w, h, d, o = {}, matrix = null) {
      const m = o.m ?? 0.6, verts = [], tris = [];
      const seiten = [ // normale, achse u, achse v, Maße
        [[1, 0, 0], [0, 0, -1], [0, 1, 0], d, h, w], [[-1, 0, 0], [0, 0, 1], [0, 1, 0], d, h, w],
        [[0, 1, 0], [1, 0, 0], [0, 0, -1], w, d, h], [[0, -1, 0], [1, 0, 0], [0, 0, 1], w, d, h],
        [[0, 0, 1], [1, 0, 0], [0, 1, 0], w, h, d], [[0, 0, -1], [-1, 0, 0], [0, 1, 0], w, h, d]];
      for (const [n, au, av, su, sv, tiefe] of seiten) {
        const fu = Math.min(1, su / m), fv = Math.min(1, sv / m), u0 = r() * (1 - fu), v0 = r() * (1 - fv);
        const h0 = n[1] > 0.5 ? (o.hellOben ?? 1.12) : n[1] < -0.5 ? 0.6 : 1, basis = verts.length;
        for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const p = [0, 1, 2].map((k) => n[k] * tiefe / 2 + au[k] * a * su / 2 + av[k] * c * sv / 2);
          const uu = u0 + (a + 1) / 2 * fu, vv = v0 + (c + 1) / 2 * fv;
          const hv = n[1] === 0 && o.hellUnten !== undefined ? lerp(o.hellUnten, 1, (c + 1) / 2) : 1;
          verts.push({ p, n, uv: o.quer ? [vv, uu] : [uu, vv], h: h0 * hv });
        }
        tris.push([basis, basis + 1, basis + 2], [basis, basis + 2, basis + 3]);
      }
      return flaeche(verts, tris, o, matrix ?? tMatrix(o.t));
    },

    /** Balken von a nach b ([x,y,z]), Querschnitt w (lokal x) × d; o.dreh = Drehung um die eigene Achse. Maserung längs. */
    balken(a, bb, w, d, o = {}) {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...bb), dir = B.clone().sub(A), l = dir.length();
      _q.setFromUnitVectors(_y, dir.normalize());
      const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
      if (o.dreh) m.multiply(new THREE.Matrix4().makeRotationY(o.dreh));
      return b.kasten(w, l, d, { quer: true, ...o }, m);
    },

    /** Rohrbogen (Henkel, Bügel, Haken) in der XY-Ebene um (0,0): Radius R, Rohrradius rr, Winkel a0…a1. o: { seg = 8, rs = 4 }. */
    bogen(R, rr, a0, a1, o = {}) {
      const seg = o.seg ?? 8, rs = o.rs ?? 4, verts = [], tris = [];
      for (let i = 0; i < seg; i++) for (let j = 0; j < rs; j++) {
        const basis = verts.length;
        for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const w = lerp(a0, a1, (i + di) / seg), v = (j + dj) / rs * Math.PI * 2 + Math.PI / rs;
          const cx = Math.cos(w), cy = Math.sin(w), n = [Math.cos(v) * cx, Math.cos(v) * cy, Math.sin(v)];
          verts.push({ p: [(R + rr * Math.cos(v)) * cx, (R + rr * Math.cos(v)) * cy, rr * Math.sin(v)], n,
            uv: [(i + di) / seg, (j + dj) / rs], h: 0.85 + 0.25 * Math.max(0, n[1]) });
        }
        tris.push([basis, basis + 1, basis + 2], [basis, basis + 2, basis + 3]);
      }
      return flaeche(verts, tris, o, tMatrix(o.t));
    },

    /** Freies Viereck p0…p3 (gegen den Uhrzeigersinn von vorn), uv-Ecken o.uv = [[u,v]×4]. */
    viereck(p0, p1, p2, p3, o = {}) {
      const P = [p0, p1, p2, p3].map((p) => new THREE.Vector3(...p));
      const n = new THREE.Vector3().subVectors(P[1], P[0]).cross(new THREE.Vector3().subVectors(P[2], P[0])).normalize().toArray();
      const uv = o.uv ?? [[0, 0], [1, 0], [1, 1], [0, 1]];
      return flaeche(P.map((p, i) => ({ p: p.toArray(), n, uv: uv[i], h: 1 })), [[0, 1, 2], [0, 2, 3]], o, tMatrix(o.t));
    },

    /** Alles → eine BufferGeometry (position, normal, uv, color). */
    geometrie() { return baueGeo([...gruppen.values()]); },
    /** Je Brocken-Gruppe eine Geometrie, um ihre Mitte verschoben: [{ geo, mitte: Vector3 }]. */
    brocken() {
      return [...gruppen.keys()].sort((x, y) => x - y).map((k) => {
        const geo = baueGeo([gruppen.get(k)]);
        geo.computeBoundingBox();
        const mitte = geo.boundingBox.getCenter(new THREE.Vector3());
        geo.translate(-mitte.x, -mitte.y, -mitte.z);
        geo.computeBoundingSphere(); geo.computeBoundingBox();
        return { geo, mitte };
      });
    },
    get dreiecke() { return dreiecke; },
  };
  return b;
}

function baueGeo(liste) {
  const geo = new THREE.BufferGeometry();
  for (const [name, k, n] of [['position', 'pos', 3], ['normal', 'nor', 3], ['uv', 'uv', 2], ['color', 'col', 3]]) {
    geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(liste.flatMap((g) => g[k])), n));
  }
  geo.computeBoundingSphere();
  return geo;
}
