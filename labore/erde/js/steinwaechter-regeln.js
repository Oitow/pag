// Steinwächter – reine Regeln (ohne THREE). Plan: docs/plaene/NACHT-GEGNER.md (N4). Test: tests/erde-steinwaechter.test.mjs
// Koordinaten: Meter in der Bodenebene RELATIV zum Startpunkt (Steinkreis); Kurs = Richtung (cos k, sin k) in (x, z).
//
// createWaechter({ seed, wach, tagEgal }) → w
//   w.s        Zustand: { zustand, t, x, z, kurs, leben, phase, zielX, zielZ, wurfX, wurfZ, halte }
//   w.step(dt, { sx, sz, dunkel }) → Ereignisse [{ typ: 'erwacht' | 'aufprall' | 'stampfen' | 'wurf' | 'besiegt', x, z, r? }]
//              sx/sz = Spieler relativ zum Start, dunkel = nacht-regeln.dunkelheit (0 Tag … 1 Nacht)
//   w.schade(n) → { treffer, tot }   wirkt nur, solange er kniet (Brust-Rune)
//   w.verwundbar · w.zwinge(zustand, t, halte) (Prüfungen/Bilder)
// Zustände: schlaf → erwachen → jagen → ausholen → schlag → knien → aufstehen → jagen …; stampfen · werfen · heimkehr · tot
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { NACHT_AB } from './nacht-regeln.js';

export const K = {
  LEBEN: 40, WECK: 35, LEINE: 70, TAG: 0.3,
  ERWACHEN: 3, JAGEN_V: 1.6, HEIM_V: 3, DREH: 0.5, HOLEN: 1.4, SCHLAG: 0.35, KNIEN: 2.8, AUFSTEHEN: 1.5,
  REICH: 4.9, AUFPRALL_R: 3.5, STAMPF_R: 7, STAMPF_T: 0.7, STAMPF_DAUER: 1.1, WURF_T: 1.4, WURF_DAUER: 2.2, WURF_FLUG: 1.6,
  SCHNELL_AB: 0.3, WUT_AB: 0.6, WURF_NAH: 12, WURF_FERN: 45, HEILEN: 3, SCHADEN_FAUST: 35, SCHADEN_STAMPF: 15, SCHADEN_WURF: 20,
};

/** Hat dieser Steinkreis einen Wächter? Etwa jeder zweite, nur aus Weltseed und Fundort-id. */
export function hatWaechter(weltSeed, id) { return (hashSeed(weltSeed, id, 'steinwaechter') >>> 5) % 2 === 0; }

const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Startgeschwindigkeit eines Wurfs von (a) nach (b) in `flug` s (g = 9,81): { vx, vy, vz } */
export function wurfBahn(a, b, flug = K.WURF_FLUG, g = 9.81) {
  return { vx: (b.x - a.x) / flug, vz: (b.z - a.z) / flug, vy: (b.y - a.y + 0.5 * g * flug * flug) / flug };
}

export function createWaechter({ seed = 1, wach = false, tagEgal = false } = {}) {
  const zf = rng(hashSeed(seed, 'waechter'));
  const s = { zustand: wach ? 'jagen' : 'schlaf', t: 0, x: 0, z: 0, kurs: zf() * Math.PI * 2, leben: K.LEBEN, phase: 0, zielX: 0, zielZ: 0, wurfX: 0, wurfZ: 0,
    halte: false, hinten: 0, stampfSperre: 0, wurfSperre: 3, gestampft: false, gewurfen: false, tempo: 0 };
  const ev = [];
  const setze = (z) => { s.zustand = z; s.t = 0; s.gestampft = false; s.gewurfen = false; };
  const fak = () => (s.leben <= K.LEBEN * K.SCHNELL_AB ? 1.4 : 1);
  const drehe = (ziel, rate, dt) => { const d = wrap(ziel - s.kurs); s.kurs = wrap(s.kurs + Math.max(-rate * dt, Math.min(rate * dt, d))); };
  const gehe = (v, dt) => { s.x += Math.cos(s.kurs) * v * dt; s.z += Math.sin(s.kurs) * v * dt; s.phase += v * dt * 0.45; s.tempo = v; };

  function step(dt, { sx = 0, sz = 0, dunkel = 0 } = {}) {
    const aus = ev.splice(0);
    if (s.halte) return aus;
    s.t += dt; s.tempo = 0; s.stampfSperre -= dt; s.wurfSperre -= dt;
    const dx = sx - s.x, dz = sz - s.z, dist = Math.hypot(dx, dz), diff = wrap(Math.atan2(dz, dx) - s.kurs), f = fak();
    const zurueck = () => (!tagEgal && dunkel < K.TAG) || Math.hypot(s.x, s.z) > K.LEINE || dist > 110;
    switch (s.zustand) {
      case 'schlaf':
        s.leben = Math.min(K.LEBEN, s.leben + K.HEILEN * dt);
        if (dunkel >= NACHT_AB && Math.hypot(sx, sz) <= K.WECK) { setze('erwachen'); aus.push({ typ: 'erwacht', x: s.x, z: s.z }); }
        break;
      case 'erwachen':
        if (!tagEgal && dunkel < K.TAG) setze('heimkehr'); else if (s.t >= K.ERWACHEN) setze('jagen');
        break;
      case 'jagen': {
        if (zurueck()) { setze('heimkehr'); break; }
        drehe(Math.atan2(dz, dx), K.DREH * f, dt);
        s.hinten = dist < K.STAMPF_R - 1 && Math.abs(diff) > 2.1 ? s.hinten + dt : Math.max(0, s.hinten - dt);
        if (s.stampfSperre <= 0 && (s.hinten > 0.5 || dist < 3.5)) { setze('stampfen'); s.stampfSperre = 5; s.hinten = 0; break; }
        if (dist < K.REICH + 1.5 && dist > 3.5 && Math.abs(diff) < 0.35) {
          setze('ausholen'); s.zielX = s.x + Math.cos(s.kurs) * K.REICH; s.zielZ = s.z + Math.sin(s.kurs) * K.REICH; break;
        }
        if (s.leben <= K.LEBEN * K.WUT_AB && s.wurfSperre <= 0 && dist > K.WURF_NAH && dist < K.WURF_FERN && Math.abs(diff) < 0.6) { setze('werfen'); s.wurfX = sx; s.wurfZ = sz; break; }
        if (dist > K.REICH - 0.5) gehe(K.JAGEN_V * f, dt);
        break;
      }
      case 'ausholen': if (s.t >= K.HOLEN / f) setze('schlag'); break;
      case 'schlag':
        if (s.t >= K.SCHLAG) { aus.push({ typ: 'aufprall', x: s.zielX, z: s.zielZ, r: K.AUFPRALL_R }); setze('knien'); }
        break;
      case 'knien': if (s.t >= K.KNIEN / f) setze('aufstehen'); break;
      case 'aufstehen': if (s.t >= K.AUFSTEHEN / f) setze('jagen'); break;
      case 'stampfen':
        if (!s.gestampft && s.t >= K.STAMPF_T / f) { s.gestampft = true; aus.push({ typ: 'stampfen', x: s.x, z: s.z, r: K.STAMPF_R }); }
        if (s.t >= K.STAMPF_DAUER / f) setze('jagen');
        break;
      case 'werfen':
        drehe(Math.atan2(s.wurfZ - s.z, s.wurfX - s.x), K.DREH * 2 * f, dt);
        if (!s.gewurfen && s.t >= K.WURF_T / f) { s.gewurfen = true; aus.push({ typ: 'wurf', x: s.x, z: s.z, zx: s.wurfX, zz: s.wurfZ }); }
        if (s.t >= K.WURF_DAUER / f) { setze('jagen'); s.wurfSperre = 9; }
        break;
      case 'heimkehr': {
        s.leben = Math.min(K.LEBEN, s.leben + 4 * dt);
        const d0 = Math.hypot(s.x, s.z);
        if (d0 < 2) { s.x = 0; s.z = 0; setze('schlaf'); break; }
        drehe(Math.atan2(-s.z, -s.x), 1.2, dt); gehe(K.HEIM_V, dt);
        break;
      }
      default: break;
    }
    return aus;
  }

  return {
    s, step,
    get verwundbar() { return s.zustand === 'knien'; },
    get wach() { return s.zustand !== 'schlaf' && s.zustand !== 'tot'; },
    schade(n) {
      if (s.zustand !== 'knien') return { treffer: false, tot: false };
      s.leben = Math.max(0, s.leben - n);
      if (s.leben <= 0) { setze('tot'); ev.push({ typ: 'besiegt', x: s.x, z: s.z }); return { treffer: true, tot: true }; }
      return { treffer: true, tot: false };
    },
    zwinge(zustand, t = 0, halte = false) {
      setze(zustand); s.t = t; s.halte = halte;
      if (zustand === 'ausholen' || zustand === 'schlag') { s.zielX = s.x + Math.cos(s.kurs) * K.REICH; s.zielZ = s.z + Math.sin(s.kurs) * K.REICH; }
    },
  };
}
