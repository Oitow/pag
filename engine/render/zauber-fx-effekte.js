/**
 * @modul    zauber-fx-effekte
 * @zweck    Reine Drehbücher der 6 Zauber-Effekte (Feuerball, Einschlag, Eis-Nova, Kettenblitz, Heilung, Meteor) + Blitzbahn – erzeugen nur Partikel-Beschreibungen
 * @api      EFFEKTE[name] = { pool, dauer(e) -> s, schritt(e, dt, ctx) } ; blitzBahn(a, b, r, { tiefe = 4, versatz = 0.16 }) -> [[x,y,z],…] ; farbeVonHex(hex, dunkel = 0.25) -> { f0, f1 }
 * @beispiel
 *   const e = { t: 0, acc: {}, von: [0,1,0], nach: [8,1,0], staerke: 1, farbe: null };
 *   EFFEKTE.feuerball.schritt(e, 1 / 60, { emit: (pool, o) => true, r: rng(1), starte() {} });
 * @tags     effekt, zauber, feuer, eis, blitz, meteor, heilung
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 * Frei nachgebaut, angeregt von IanCadle/ultra-elements (MIT) – kein Code übernommen (docs/FREMDCODE.md).
 */

const TAU = Math.PI * 2;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const lerp3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];

export function farbeVonHex(hex, dunkel = 0.25) {
  const f0 = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  return { f0, f1: f0.map((c) => c * dunkel) };
}
/** Anzahl Partikel dieses Bildes bei `rate`/s (Rest wird gemerkt → framerate-unabhängig). */
function takt(e, k, dt, rate) { const a = (e.acc[k] || 0) + rate * dt; const n = Math.floor(a); e.acc[k] = a - n; return n; }
const zuf = (r, a, b) => a + (b - a) * r();
function kugelDir(r) { const z = zuf(r, -1, 1), a = r() * TAU, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a)]; }

/** Zickzack-Blitz zwischen a und b (Mittelpunkt-Verschiebung, deterministisch über r). */
export function blitzBahn(a, b, r, { tiefe = 4, versatz = 0.16 } = {}) {
  let pts = [a, b], v = len(sub(b, a)) * versatz;
  for (let s = 0; s < tiefe; s++, v *= 0.55) {
    const neu = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const m = lerp3(pts[i - 1], pts[i], 0.5);
      neu.push([m[0] + zuf(r, -v, v), m[1] + zuf(r, -v, v), m[2] + zuf(r, -v, v)], pts[i]);
    }
    pts = neu;
  }
  return pts;
}

function funkenBlock(e, ctx, pool, pos, n, tempo, f0, f1, grav = 14) {
  for (let i = 0; i < n; i++) {
    const d = kugelDir(ctx.r); d[1] = Math.abs(d[1]) * 0.8 + 0.2; const s = tempo * zuf(ctx.r, 0.4, 1);
    ctx.emit(pool, { pos, vel: [d[0] * s, d[1] * s, d[2] * s], leben: zuf(ctx.r, 0.5, 1.1), gr0: 0.16, gr1: 0.03, farbe0: f0, farbe1: f1, grav, daempf: 0.4 });
  }
}

const FEUER = { f0: [1, 0.62, 0.18], f1: [0.35, 0.04, 0] };
const kopfPos = (e, tempo) => { const d = sub(e.nach, e.von), L = len(d) || 1; return { L, p: lerp3(e.von, e.nach, Math.min(1, e.t * tempo / L)), dir: d.map((c) => c / L) }; };

export const EFFEKTE = {
  feuerball: {
    pool: 'feuerball',
    dauer: (e) => len(sub(e.nach, e.von)) / 16 + 0.7,
    schritt(e, dt, ctx) {
      const { f0, f1 } = e.farbe || FEUER, { L, p, dir } = kopfPos(e, 16), fliegt = e.t * 16 < L;
      const s = e.staerke;
      if (fliegt) {
        for (let i = takt(e, 'k', dt, 70); i > 0; i--) ctx.emit('feuerball', { pos: p, leben: 0.14, gr0: 0.95 * s, gr1: 0.5 * s, farbe0: [1, 0.95, 0.7], farbe1: f0 });
        for (let i = takt(e, 's', dt, 260); i > 0; i--) {
          const q = [p[0] + zuf(ctx.r, -.12, .12), p[1] + zuf(ctx.r, -.12, .12), p[2] + zuf(ctx.r, -.12, .12)];
          ctx.emit('feuerball', { pos: q, vel: [-dir[0] * 1.5 + zuf(ctx.r, -.5, .5), 0.6 + zuf(ctx.r, 0, 0.8), -dir[2] * 1.5 + zuf(ctx.r, -.5, .5)], leben: zuf(ctx.r, 0.4, 0.8), gr0: 0.5 * s, gr1: 0.06, farbe0: f0, farbe1: f1, daempf: 1 });
        }
        for (let i = takt(e, 'f', dt, 45); i > 0; i--) ctx.emit('feuerball', { pos: p, vel: [zuf(ctx.r, -2, 2), zuf(ctx.r, 0.5, 3), zuf(ctx.r, -2, 2)], leben: zuf(ctx.r, 0.4, 0.9), gr0: 0.12, gr1: 0.02, farbe0: [1, 0.9, 0.5], farbe1: f1, grav: 9 });
      } else if (!e.aus) { e.aus = true; if (e.einschlag) ctx.starte('einschlag', { von: e.nach, staerke: 0.7 * s }); }
    },
  },
  einschlag: {
    pool: 'einschlag',
    dauer: () => 2.2,
    schritt(e, dt, ctx) {
      const s = e.staerke, { f0, f1 } = e.farbe || FEUER, p = e.nach || e.von;
      if (e.t === 0 || !e.start) {
        e.start = true;
        ctx.emit('einschlag', { pos: [p[0], p[1] + 0.3, p[2]], leben: 0.22, gr0: 2.2 * s, gr1: 6 * s, farbe0: [1, 0.95, 0.75], farbe1: f0 });
        funkenBlock(e, ctx, 'einschlag', p, Math.round(90 * s), 11 * Math.sqrt(s), [1, 0.9, 0.5], f1);
        for (let i = 0; i < 36 * s; i++) { const d = kugelDir(ctx.r), v = zuf(ctx.r, 1, 3.5) * s; ctx.emit('einschlag', { pos: [p[0], p[1] + 0.2, p[2]], vel: [d[0] * v, Math.abs(d[1]) * v + 1.5, d[2] * v], leben: zuf(ctx.r, 0.5, 0.95), gr0: 1.1 * s, gr1: 2.3 * s, farbe0: f0, farbe1: f1, daempf: 2.5 }); }
        for (let i = 0; i < 28 * s; i++) { const d = kugelDir(ctx.r), v = zuf(ctx.r, 0.5, 2) * s; ctx.emit('einschlag', { pos: [p[0], p[1] + 0.4, p[2]], vel: [d[0] * v, Math.abs(d[1]) * v + 1.6, d[2] * v], leben: zuf(ctx.r, 1.2, 2), gr0: 0.9 * s, gr1: 3 * s, farbe0: [0.3, 0.27, 0.25], farbe1: [0.08, 0.08, 0.09], deck: 0.7, daempf: 1.1 }); }
        for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; ctx.emit('einschlag', { pos: [p[0], p[1] + 0.1, p[2]], vel: [Math.cos(a) * 9 * s, 0, Math.sin(a) * 9 * s], leben: 0.35, gr0: 0.35, gr1: 0.08, farbe0: f0, farbe1: f1, daempf: 3 }); }
      }
      for (let i = takt(e, 'g', dt, e.t < 1 ? 14 : 0); i > 0; i--) ctx.emit('einschlag', { pos: [p[0] + zuf(ctx.r, -.6, .6) * s, p[1] + 0.1, p[2] + zuf(ctx.r, -.6, .6) * s], vel: [0, zuf(ctx.r, 0.8, 2), 0], leben: 0.6, gr0: 0.35 * s, gr1: 0.05, farbe0: f0, farbe1: f1 });
    },
  },
  eisnova: {
    pool: 'eisnova',
    dauer: () => 2,
    schritt(e, dt, ctx) {
      const s = e.staerke, R = 6 * s, p = e.von, { f0, f1 } = e.farbe || { f0: [0.75, 0.97, 1], f1: [0.15, 0.45, 1] };
      if (!e.start) {
        e.start = true;
        for (let i = 0; i < 150; i++) { const a = i / 150 * TAU + zuf(ctx.r, 0, 0.04), v = R * 3.2 * zuf(ctx.r, 0.92, 1); ctx.emit('eisnova', { pos: [p[0], p[1] + 0.15, p[2]], vel: [Math.cos(a) * v, 0, Math.sin(a) * v], leben: 0.9, gr0: 0.4, gr1: 0.15, farbe0: f0, farbe1: f1, daempf: 3.2 }); }
        ctx.emit('eisnova', { pos: [p[0], p[1] + 0.1, p[2]], leben: 0.3, gr0: 1 * s, gr1: 3 * s, farbe0: [0.9, 1, 1], farbe1: f1 });
        for (let i = 0; i < 22; i++) { const a = r2(ctx), v = zuf(ctx.r, 0.5, 2.2) * s; ctx.emit('eisnova', { pos: [p[0], p[1] + 0.3, p[2]], vel: [Math.cos(a) * v, 0.6, Math.sin(a) * v], leben: zuf(ctx.r, 1.1, 1.8), gr0: 1.2, gr1: 3, farbe0: [0.55, 0.75, 0.9], farbe1: [0.3, 0.45, 0.7], deck: 0.3, daempf: 1 }); }
      }
      if (e.t < 0.4) for (let i = takt(e, 'z', dt, 140); i > 0; i--) { const a = r2(ctx), q = Math.sqrt(ctx.r()) * R * 0.95; ctx.emit('eisnova', { pos: [p[0] + Math.cos(a) * q, p[1], p[2] + Math.sin(a) * q], vel: [0, zuf(ctx.r, 3, 6.5), 0], leben: zuf(ctx.r, 0.5, 0.8), gr0: 0.26, gr1: 0.1, farbe0: [0.95, 1, 1], farbe1: f1, grav: 9 }); }
      if (e.t < 1.2) for (let i = takt(e, 'g', dt, 70); i > 0; i--) { const a = r2(ctx), q = ctx.r() * R; ctx.emit('eisnova', { pos: [p[0] + Math.cos(a) * q, p[1] + zuf(ctx.r, 0, 1.5), p[2] + Math.sin(a) * q], vel: [0, 0.4, 0], leben: zuf(ctx.r, 0.8, 1.5), gr0: 0.08, gr1: 0.03, farbe0: [1, 1, 1], farbe1: f0 }); }
    },
  },
  kettenblitz: {
    pool: 'kettenblitz',
    dauer: () => 0.6,
    schritt(e, dt, ctx) {
      const { f0, f1 } = e.farbe || { f0: [0.8, 0.9, 1], f1: [0.3, 0.4, 1] };
      if (!e.ziele) { // Kette: Start → Ziel → zwei weitere Sprünge, deterministisch
        e.ziele = [e.von, e.nach]; let q = e.nach;
        for (let i = 0; i < 2; i++) { const a = r2(ctx), d = zuf(ctx.r, 2.5, 4.5); q = [q[0] + Math.cos(a) * d, q[1] + zuf(ctx.r, -.3, .6), q[2] + Math.sin(a) * d]; e.ziele.push(q); }
      }
      const schlag = Math.floor(e.t / 0.09);
      if (schlag > (e.schlag ?? -1) && schlag < 5) {
        e.schlag = schlag;
        for (let k = 1; k < e.ziele.length; k++) {
          const bahn = blitzBahn(e.ziele[k - 1], e.ziele[k], ctx.r, { versatz: 0.2 * e.staerke });
          const emitBahn = (pts, kern) => { for (let i = 1; i < pts.length; i++) { const n = Math.max(1, Math.ceil(len(sub(pts[i], pts[i - 1])) / 0.07)); for (let j = 0; j < n; j++) { const pp = lerp3(pts[i - 1], pts[i], j / n); ctx.emit('kettenblitz', { pos: pp, leben: zuf(ctx.r, 0.12, 0.2), gr0: kern ? 0.26 : 0.6, gr1: kern ? 0.14 : 0.35, farbe0: kern ? [1, 1, 1] : f1.map((c) => c * 0.5), farbe1: kern ? f0 : f1 }); } } };
          emitBahn(bahn, true);
          for (let b = 0; b < 2; b++) { // Zweige
            const a0 = bahn[Math.floor(zuf(ctx.r, 2, bahn.length - 3))], d = kugelDir(ctx.r), l = zuf(ctx.r, 1, 2.2);
            emitBahn(blitzBahn(a0, [a0[0] + d[0] * l, a0[1] + d[1] * l * 0.5, a0[2] + d[2] * l], ctx.r, { tiefe: 3 }), true);
          }
          if (schlag === 0) funkenBlock(e, ctx, 'kettenblitz', e.ziele[k], 12, 5, [0.9, 0.95, 1], f1, 12);
          ctx.emit('kettenblitz', { pos: e.ziele[k], leben: 0.2, gr0: 1.4, gr1: 0.5, farbe0: f1.map((c) => c * 0.6), farbe1: f1 });
        }
      }
    },
  },
  heilung: {
    pool: 'heilung',
    dauer: () => 2.4,
    schritt(e, dt, ctx) {
      const p = e.von, { f0, f1 } = e.farbe || { f0: [0.6, 1, 0.55], f1: [0.1, 0.65, 0.4] };
      if (!e.start) {
        e.start = true;
        for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; ctx.emit('heilung', { pos: [p[0], p[1] + 0.1, p[2]], vel: [Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6], leben: 0.7, gr0: 0.22, gr1: 0.08, farbe0: f0, farbe1: f1, daempf: 2.2 }); }
        for (let i = 0; i < 5; i++) ctx.emit('heilung', { pos: [p[0], p[1] + 0.3 + i * 0.35, p[2]], vel: [0, 0.5, 0], leben: 1.2, gr0: 0.9, gr1: 1.7, farbe0: f1.map((c) => c * 0.35), farbe1: f1.map((c) => c * 0.1) });
      }
      if (e.t < 1.5) for (let i = takt(e, 'w', dt, 140); i > 0; i--) {
        const a = e.t * 5 + i * 2.1 + (e.acc.n = (e.acc.n || 0) + 1) * 0.9, rr = zuf(ctx.r, 0.5, 0.85);
        ctx.emit('heilung', { pos: [p[0] + Math.cos(a) * rr, p[1] + 0.05, p[2] + Math.sin(a) * rr], vel: [-Math.sin(a) * 0.8, zuf(ctx.r, 1.3, 2.4), Math.cos(a) * 0.8], leben: zuf(ctx.r, 0.8, 1.2), gr0: 0.3, gr1: 0.05, farbe0: [0.85, 1, 0.8], farbe1: f1, daempf: 0.3 });
      }
    },
  },
  meteor: {
    pool: 'meteor',
    dauer: (e) => 0.9 + 1.4,
    schritt(e, dt, ctx) {
      const FALL = 0.9, s = e.staerke, { f0, f1 } = e.farbe || FEUER;
      if (e.t - dt < FALL) {
        const u = Math.pow(Math.min(1, e.t / FALL), 1.6), p = lerp3(e.von, e.nach, u), d = sub(e.nach, e.von), L = len(d) || 1, dir = d.map((c) => c / L);
        if (e.t < FALL) {
          for (let i = takt(e, 'k', dt, 120); i > 0; i--) ctx.emit('meteor', { pos: p, leben: 0.12, gr0: 1.7 * s, gr1: 0.9 * s, farbe0: [1, 0.95, 0.75], farbe1: f0 });
          for (let i = takt(e, 's', dt, 480); i > 0; i--) ctx.emit('meteor', { pos: [p[0] + zuf(ctx.r, -.3, .3), p[1] + zuf(ctx.r, -.3, .3), p[2] + zuf(ctx.r, -.3, .3)], vel: [-dir[0] * 3 + zuf(ctx.r, -1, 1), -dir[1] * 3, -dir[2] * 3 + zuf(ctx.r, -1, 1)], leben: zuf(ctx.r, 0.5, 1), gr0: 0.9 * s, gr1: 0.1, farbe0: f0, farbe1: f1, daempf: 1.4 });
          for (let i = takt(e, 'r', dt, 90); i > 0; i--) ctx.emit('meteor', { pos: p, vel: [zuf(ctx.r, -1, 1), zuf(ctx.r, -1, 1), zuf(ctx.r, -1, 1)], leben: zuf(ctx.r, 1.2, 1.9), gr0: 0.8 * s, gr1: 2.4 * s, farbe0: [0.28, 0.25, 0.23], farbe1: [0.08, 0.08, 0.09], deck: 0.6, daempf: 0.8 });
          for (let i = takt(e, 'f', dt, 70); i > 0; i--) ctx.emit('meteor', { pos: p, vel: [zuf(ctx.r, -3, 3), zuf(ctx.r, -3, 3), zuf(ctx.r, -3, 3)], leben: zuf(ctx.r, 0.4, 0.9), gr0: 0.13, gr1: 0.02, farbe0: [1, 0.9, 0.5], farbe1: f1, grav: 8 });
        } else if (!e.aus) { e.aus = true; ctx.starte('einschlag', { von: e.nach, staerke: 1.8 * s, farbe: e.hex }); }
      }
    },
  },
};
function r2(ctx) { return ctx.r() * TAU; }
