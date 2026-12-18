/**
 * @modul    ps2-figur-anim
 * @zweck    Prozedurale Animationen der PS2-Figur als reine Posen (Format character-pose): idle (Atmen, Standbein), gehen (Gewichtsverlagerung, Becken-Drehung, Gegenschwung), laufen, tragen (Eimer rechts), giessen (Eimer kippen), schlagen (Schwerthieb), zaubern – Füße bleiben über eine Bodenkorrektur am Boden
 * @api      PS2_ANIMATIONEN ; ps2Pose(name, t, masse, out?) -> pose ; ps2AnimDauer(name) -> s ; bodenVersatz(pose, masse) -> m
 * @beispiel
 *   import { ps2Pose } from '../../engine/models/character/ps2-figur-anim.js';
 *   import { wendeAn } from '../../engine/models/character/character-pose.js';
 *   wendeAn(figur.rig, ps2Pose('gehen', zeit, figur.masse));
 * @tags     figur, animation, pose, gehen, laufen, schlagen, zaubern, giessen, ps2
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { leerePose } from './character-pose.js';

export const PS2_ANIMATIONEN = Object.freeze(['idle', 'gehen', 'laufen', 'tragen', 'giessen', 'schlagen', 'zaubern']);
const DAUER = { idle: 3.6, gehen: 1.05, laufen: 0.68, tragen: 1.2, giessen: 3.2, schlagen: 1.3, zaubern: 2.4 };
/** Länge eines Zyklus in Sekunden. */
export const ps2AnimDauer = (name) => DAUER[name] || 1;

const TAU = Math.PI * 2;
const glatt = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ab = (p, a, b) => glatt((p - a) / (b - a));
const mix = (a, b, t) => a + (b - a) * t;
const pos = (x) => Math.max(0, x);
const setze = (P, k, x = 0, y = 0, z = 0) => { P[k].x = x; P[k].y = y; P[k].z = z; };

/** So weit muss die basis sinken (negativ), damit der tiefere Fuß den Boden berührt. Berücksichtigt Hüft-, Knie- und Beckenkippung. */
export function bodenVersatz(P, m) {
  const o = m.oberschenkel, u = m.unterschenkel, bb = m.beckenBreite, kipp = Math.sin(P.becken.z);
  let hoechst = -Infinity;
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const h = P['huefte' + L].x + P.becken.x, k = P['knie' + L].x, quer = Math.cos(P['huefte' + L].z);
    hoechst = Math.max(hoechst, (o * Math.cos(h) + u * Math.cos(h + k)) * quer - s * bb * kipp);
  }
  return hoechst - (o + u);
}

/** Beine + Becken eines Gangzyklus. A = Hüftausschlag, K = Kniebeuge, quer = seitliche Verlagerung. */
function gang(P, phi, A, K, quer, dreh) {
  for (const [L, ph] of [['L', phi], ['R', phi + Math.PI]]) {
    const h = -A * Math.sin(ph);
    const k = 0.05 + K * pos(Math.cos(ph + 0.3)) ** 1.5 + 0.1 * pos(Math.sin(ph)) * pos(-Math.cos(ph));
    const zehen = 0.35 * pos(-Math.sin(ph)) * pos(Math.cos(ph + 1.1));
    setze(P, 'huefte' + L, h, 0, 0);
    setze(P, 'knie' + L, k);
    setze(P, 'fuss' + L, -(h + k) * 0.85 + zehen - 0.12 * pos(Math.cos(ph - 0.9)));
  }
  P.basisPos.x = -quer * Math.cos(phi);
  setze(P, 'becken', 0, -dreh * Math.sin(phi), 0.045 * Math.cos(phi));
}

function arme(P, phi, schwung, beuge, spreiz) {
  setze(P, 'schulterL', schwung * Math.sin(phi), 0, spreiz);
  setze(P, 'schulterR', -schwung * Math.sin(phi), 0, -spreiz);
  setze(P, 'ellbogenL', -beuge - 0.2 * pos(-Math.sin(phi)));
  setze(P, 'ellbogenR', -beuge - 0.2 * pos(Math.sin(phi)));
}

const POSEN = {
  idle(P, t) {
    const atem = Math.sin(TAU * t / DAUER.idle), blick = Math.sin(t * 0.37) * glatt(Math.abs(Math.sin(t * 0.19)) * 1.4);
    setze(P, 'becken', 0, 0.04, -0.035);
    setze(P, 'torso', 0.025 + 0.012 * atem, -0.03, 0.03);
    setze(P, 'hals', -0.02, 0, -0.01);
    setze(P, 'kopf', 0.02 - 0.01 * atem, 0.28 * blick, 0);
    setze(P, 'schulterL', 0.04, 0, 0.1 + 0.012 * atem); setze(P, 'schulterR', 0.02, 0, -0.11 - 0.012 * atem);
    setze(P, 'ellbogenL', -0.14); setze(P, 'ellbogenR', -0.18);
    setze(P, 'handL', 0, 0.2, 0); setze(P, 'handR', 0, -0.2, 0);
    setze(P, 'huefteL', -0.06, 0.12, 0.05); setze(P, 'knieL', 0.16); setze(P, 'fussL', -0.1);
    setze(P, 'huefteR', 0.02, -0.05, -0.01); setze(P, 'knieR', 0.02); setze(P, 'fussR', -0.03);
    P.basisPos.x = -0.022;
  },
  gehen(P, t) {
    const phi = TAU * t / DAUER.gehen;
    gang(P, phi, 0.42, 0.72, 0.026, 0.13);
    arme(P, phi, 0.34, 0.18, 0.08);
    setze(P, 'torso', 0.06, 0.17 * Math.sin(phi), -0.02 * Math.cos(phi));
    setze(P, 'kopf', -0.03 + 0.015 * Math.cos(2 * phi), -0.05 * Math.sin(phi), 0);
  },
  laufen(P, t) {
    const phi = TAU * t / DAUER.laufen;
    gang(P, phi, 0.62, 1.35, 0.018, 0.17);
    arme(P, phi, 0.6, 1.2, 0.1);
    setze(P, 'torso', 0.2, 0.22 * Math.sin(phi), 0);
    setze(P, 'kopf', -0.15, -0.08 * Math.sin(phi), 0);
    P.basisPos.y = 0.04 * pos(Math.sin(2 * phi - 0.6));   // Flugphase (wird zur Bodenkorrektur addiert)
  },
  tragen(P, t) {
    const phi = TAU * t / DAUER.tragen;
    gang(P, phi, 0.32, 0.6, 0.03, 0.08);
    arme(P, phi, 0.25, 0.15, 0.3);
    setze(P, 'schulterR', 0.03 * Math.sin(phi), 0, -0.2);           // Eimer zieht den Arm gerade nach unten, etwas vom Körper weg
    setze(P, 'ellbogenR', -0.04); setze(P, 'handR', 0, 0, 0.12);
    setze(P, 'torso', 0.05, 0.08 * Math.sin(phi), 0.09);              // Oberkörper lehnt gegen die Last
    setze(P, 'hals', 0, 0, -0.05); setze(P, 'kopf', 0, 0, -0.03);
    P.basisPos.x += 0.012;
  },
  giessen(P, t) {
    const p = (t % DAUER.giessen) / DAUER.giessen, heben = ab(p, 0.02, 0.25) * (1 - ab(p, 0.82, 0.98)), kipp = ab(p, 0.3, 0.65) * (1 - ab(p, 0.72, 0.85));
    setze(P, 'huefteL', -0.2, 0, 0.02); setze(P, 'knieL', 0.18); setze(P, 'fussL', 0.02);
    setze(P, 'huefteR', 0.14, 0, -0.03); setze(P, 'knieR', 0.06); setze(P, 'fussR', -0.2);
    setze(P, 'torso', 0.05 + 0.16 * heben + 0.08 * kipp, 0.12 * heben, 0);
    setze(P, 'kopf', 0.1 * heben + 0.1 * kipp);
    setze(P, 'schulterR', mix(0.02, -0.95, heben), 0, mix(-0.2, -0.05, heben));
    setze(P, 'ellbogenR', mix(-0.05, -0.55, heben));
    setze(P, 'handR', -1.15 * kipp, 0, 0.12 * (1 - heben));          // Handgelenk kippt den Eimer nach vorn
    setze(P, 'schulterL', mix(0.05, -0.75, heben), 0, mix(0.1, -0.25, heben));
    setze(P, 'ellbogenL', mix(-0.15, -1.15, heben));
  },
  schlagen(P, t) {
    const p = (t % DAUER.schlagen) / DAUER.schlagen;
    const hoch = ab(p, 0.0, 0.33) * (1 - ab(p, 0.35, 0.46)), hieb = ab(p, 0.36, 0.48) * (1 - ab(p, 0.7, 0.98));
    setze(P, 'schulterR', -0.5 - 2.0 * hoch + 0.25 * hieb, 0.2 * hoch, -0.15 - 0.25 * hoch + 0.45 * hieb);
    setze(P, 'ellbogenR', -1.0 - 0.35 * hoch + 0.85 * hieb);
    setze(P, 'handR', -0.25 + 0.5 * hoch - 0.35 * hieb);
    setze(P, 'schulterL', -0.3 + 0.45 * hieb, 0, 0.35 + 0.15 * hoch);
    setze(P, 'ellbogenL', -0.8 + 0.3 * hieb);
    setze(P, 'torso', 0.04 - 0.1 * hoch + 0.25 * hieb, -0.45 * hoch + 0.4 * hieb, 0.05 * hoch);
    setze(P, 'kopf', 0.05 * hoch - 0.1 * hieb, 0.3 * hoch - 0.3 * hieb, 0);
    setze(P, 'becken', 0, -0.25 * hoch + 0.2 * hieb, 0);
    setze(P, 'huefteL', -0.35 - 0.15 * hieb, 0, 0.06); setze(P, 'knieL', 0.3 + 0.25 * hieb); setze(P, 'fussL', 0.05 - 0.1 * hieb);
    setze(P, 'huefteR', 0.3 + 0.08 * hieb, 0, -0.06); setze(P, 'knieR', 0.12); setze(P, 'fussR', -0.42 - 0.1 * hieb);
    P.basisPos.z = -0.03 + 0.06 * hieb;
  },
  zaubern(P, t) {
    const p = (t % DAUER.zaubern) / DAUER.zaubern, sammeln = ab(p, 0.02, 0.4) * (1 - ab(p, 0.42, 0.52)), stoss = ab(p, 0.44, 0.56) * (1 - ab(p, 0.8, 0.98));
    const zittern = 0.03 * Math.sin(t * 40) * sammeln;
    for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
      setze(P, 'schulter' + L, -0.7 * sammeln - 1.45 * stoss + zittern, 0, s * (0.12 - 0.42 * sammeln + 0.05 * stoss));
      setze(P, 'ellbogen' + L, -0.15 - 1.5 * sammeln + 0.05 * stoss);
      setze(P, 'hand' + L, -0.5 * stoss, s * 0.3 * sammeln, 0);
      setze(P, 'huefte' + L, 0.04 * s, 0, s * 0.09); setze(P, 'knie' + L, 0.12 + 0.12 * sammeln); setze(P, 'fuss' + L, -0.12);
    }
    setze(P, 'torso', -0.08 * sammeln + 0.16 * stoss);
    setze(P, 'kopf', 0.18 * sammeln - 0.12 * stoss);
  },
};

/**
 * Pose einer Animation zur Zeit t (Sekunden, läuft als Schleife). masse = koerperMasse/figur.masse (für die Bodenkorrektur).
 * out wird wiederverwendet (keine Garbage pro Bild), unbekannte Namen → idle.
 */
export function ps2Pose(name, t, masse, out) {
  const P = out || leerePose();
  for (const k of Object.keys(P)) { P[k].x = 0; P[k].y = 0; P[k].z = 0; }
  (POSEN[name] || POSEN.idle)(P, t);
  if (masse) P.basisPos.y += bodenVersatz(P, masse);
  return P;
}
