/**
 * @modul    ps2-figur-kleidung
 * @zweck    Kleidung und Ausrüstung der PS2-Figur als wenige klare Silhouetten-Flächen: Gürtel mit Schnalle, Kittel/Robe (folgt den Beinen), Kutte, Kapuze, Stehkragen, Umhang, Tasche, Köcher mit Federn, Armschienen, Stiefelstulpen, Lederschürze, weite Ärmel, Spitzhut
 * @api      baueKleidung(bau, spec, J)
 * @beispiel
 *   import { baueKleidung } from '../../engine/models/character/ps2-figur-kleidung.js';
 *   baueKleidung(bau, ps2Spec({ outfit: 'magier' }), gelenkLagen(masse));
 * @tags     figur, kleidung, ausrüstung, lowpoly, ps2, skinning
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { HOEHEN } from './ps2-figur-textur.js';
import { kopfMass } from './ps2-figur-koerper.js';

const klemm = (x) => Math.min(1, Math.max(0, x));

/** Gewichte für Stoff unterhalb der Taille: oben Becken, nach unten zunehmend das Bein seiner Seite (unter dem Knie auch das Knie). */
function rockGewicht(oben, unten) {
  return (t, p) => {
    const tief = klemm((oben - p[1]) / (oben - unten)), L = klemm(p[0] / 0.16 * 0.5 + 0.5), bein = 0.85 * tief;
    const k = klemm((0.47 - p[1]) / 0.35) * 0.6;
    return { becken: 1 - bein, huefteL: bein * L * (1 - k), knieL: bein * L * k, huefteR: bein * (1 - L) * (1 - k), knieR: bein * (1 - L) * k };
  };
}

export function baueKleidung(bau, S, J) {
  const T = S.teile, b = S.breite, bz = 1 + (b - 1) * 0.6, PI = Math.PI;
  // Gürtel mit abgeschrägten Kanten + Schnalle
  const gy = HOEHEN.guertel, gh = T.guertelBreit ? 0.05 : 0.032, grx = 0.158 * b, grz = 0.108 * bz;
  bau.rohr([[gh, -0.005, 0], [gh - 0.005, 0, 0.12], [-gh + 0.005, 0, 0.88], [-gh, -0.005, 1]]
    .map(([dy, dr, v]) => ({ c: [0, gy + dy, 0.006], r: [grx + dr, grz + dr], w: { becken: 0.5, torso: 0.5 }, v, ao: v === 1 ? 0.7 : 1 })),
  { region: 'guertel', seiten: 10 });
  if (S.outfit !== 'magier') bau.quader([0, gy, grz + 0.012], [0.02, gh * 0.75, 0.005], 'metall', { becken: 0.5, torso: 0.5 });
  else bau.karte([[0.05, gy, grz + 0.004], [0.075, gy - 0.02, grz], [0.065, gy - 0.22, grz + 0.03], [0.04, gy - 0.2, grz + 0.03]], 'guertel', [0, 0, 0.3, 1],
    [{ becken: 1 }, { becken: 1 }, { becken: 0.4, huefteL: 0.6 }, { becken: 0.4, huefteL: 0.6 }]);   // Schärpen-Ende

  // Rock: Kittel bis zum Oberschenkel oder Robe bis zum Knöchel
  if (T.rock === 'kittel') {
    const saum = S.outfit === 'jaeger' ? 0.74 : 0.7;
    bau.rohr([[gy - 0.01, 0.158, 0.108, 0], [0.88, 0.18, 0.126, 0.45], [saum, 0.195, 0.138, 1]]
      .map(([y, rx, rz, v]) => ({ c: [0, y, 0.006], r: [rx * b, rz * bz], v, w: rockGewicht(gy, saum), ao: v === 0 ? 0.75 : 1 })),
    { region: 'rock', seiten: 10, doppelt: true, innen: 'innen' });
  } else if (T.rock === 'robe') {
    bau.rohr([[gy - 0.01, 0.156, 0.106, 0], [0.8, 0.19, 0.14, 0.25], [0.5, 0.22, 0.17, 0.55], [0.25, 0.24, 0.19, 0.8], [0.07, 0.255, 0.2, 1]]
      .map(([y, rx, rz, v]) => ({ c: [0, y, 0.004], r: [rx * b, rz], v, w: rockGewicht(gy, 0.07), ao: v === 0 ? 0.75 : 1 })),
    { region: 'rock', seiten: 12, doppelt: true, innen: 'innen' });
  }

  // Kragen
  const { oben } = kopfMass(J);
  if (T.kragen === 'kutte') {
    bau.rohr([[1.385, 0.2, 0.152, -0.012, 1, { torso: 1 }], [1.45, 0.15, 0.128, -0.01, 0.5, { torso: 0.8, hals: 0.2 }], [1.5, 0.086, 0.085, -0.008, 0, { torso: 0.4, hals: 0.6 }]]
      .map(([y, rx, rz, dz, v, w]) => ({ c: [0, y, dz], r: [rx * b, rz * bz], v, w, ao: v === 1 ? 0.7 : 1 })),
    { region: 'kragen', seiten: 12, doppelt: true, innen: 'innen' });
  } else if (T.kragen === 'stehkragen') {
    bau.rohr([{ c: [0, 1.445, 0], r: [0.086, 0.08], v: 1, w: { torso: 0.6, hals: 0.4 }, ao: 0.8 }, { c: [0, 1.535, -0.006], r: [0.098, 0.092], v: 0, w: { hals: 1 } }],
      { region: 'kragen', seiten: 10, doppelt: true, innen: 'innen', bogen: [0.35, 2 * PI - 0.35] });
  } else if (T.kragen === 'kapuze') {
    bau.rohr([
      [1.39, 0.2 * b, 0.155, -0.02, 1, { torso: 1 }], [1.5, 0.118, 0.118, -0.015, 0.8, { torso: 0.4, hals: 0.6 }],
      [1.6, 0.096, 0.118, -0.004, 0.6, { hals: 0.3, kopf: 0.7 }], [1.7, 0.1, 0.124, 0.004, 0.4, { kopf: 1 }],
      [1.785, 0.094, 0.116, 0.004, 0.2, { kopf: 1 }], [oben + 0.035, 0.05, 0.07, -0.03, 0.04, { kopf: 1 }],
    ].map(([y, rx, rz, dz, v, w]) => ({ c: [0, y, dz], r: [rx, rz], v, w })),
    { region: 'kragen', seiten: 10, doppelt: true, innen: 'innen', bogen: [0.6, 2 * PI - 0.6], deckel: { oben: { v: 0 } } });
  }

  if (T.umhang) {   // kurzer Umhang als offener Bogen über den Rücken
    bau.rohr([[1.43, 0.19, 0.135, -0.005, 0, { torso: 1 }], [1.24, 0.225, 0.17, -0.02, 0.5, { torso: 1 }], [1.0, 0.25, 0.2, -0.04, 1, { torso: 0.6, becken: 0.4 }]]
      .map(([y, rx, rz, dz, v, w]) => ({ c: [0, y, dz], r: [rx * b, rz * bz], v, w })),
    { region: 'umhang', seiten: 6, bogen: [PI - 1.25, PI + 1.25], doppelt: true, innen: 'innen' });
  }
  if (T.tasche) bau.quader([0.205 * b, 0.9, 0.03], [0.032, 0.075, 0.085], 'extra', { becken: 0.7, huefteL: 0.3 }, { rect: [0, 0, 1, 0.5], dreh: 0.15 });
  if (T.koecher) {
    bau.rohr([[-0.07, 1.02, -0.14, 0.045, 0.95], [0.02, 1.27, -0.16, 0.048, 0.5], [0.1, 1.5, -0.17, 0.05, 0.08]]
      .map(([x, y, z, r, v]) => ({ c: [x, y, z], r: [r, r * 0.8], v: v * 0.5, w: { torso: 1 } })),
    { region: 'extra', seiten: 6, deckel: { unten: { v: 0.5 } } });
    for (let k = 0; k < 3; k++) {   // Pfeilfedern ragen über die Schulter
      const x = 0.1 + (k - 1) * 0.022, z = -0.17 + (k - 1) * 0.012, h = 0.11;
      bau.karte([[x - 0.004 + 0.03, 1.5 + h, z], [x + 0.03 + 0.016, 1.5 + h, z], [x + 0.016, 1.49, z], [x - 0.004, 1.49, z]], 'hut', [k * 0.25, 0, k * 0.25 + 0.22, 1], { torso: 1 });
    }
  }
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const ell = J['ellbogen' + L], hand = J['hand' + L], ew = 'ellbogen' + L, x = ell[0];
    if (T.armschienen) {
      bau.rohr([[ell[1] - 0.07, 0.05, 0], [ell[1] - 0.085, 0.054, 0.1], [hand[1] + 0.035, 0.043, 0.9], [hand[1] + 0.025, 0.039, 1]]
        .map(([y, r, v]) => ({ c: [x, y, 0.005], r: [r, r * 1.06], v: 0.5 + v * 0.5, w: { [ew]: 1 } })),
      { region: 'extra', seiten: 8, spiegel: s });
    }
    if (T.weiteAermel) {
      bau.rohr([[ell[1] + 0.04, 0.054, 0.5], [ell[1] - 0.12, 0.075, 0.75], [hand[1] - 0.02, 0.1, 1]]
        .map(([y, r, v]) => ({ c: [x, y, 0.01], r: [r, r * 1.05], v, w: { [ew]: 1 } })),
      { region: 'aermel', seiten: 8, spiegel: s, doppelt: true, innen: 'innen' });
    }
    if (S.outfit === 'wanderer' || S.outfit === 'jaeger') {   // Stiefelstulpe: umgeschlagene Kante
      const hu = J['huefte' + L], st = HOEHEN.stiefel, cx = hu[0] - s * (0.95 - st) * 0.02;
      bau.rohr([[st + 0.035, 0.07, 0.074, 0], [st - 0.03, 0.066, 0.071, 0.5]].map(([y, rx, rz, v]) => ({ c: [cx, y, -0.002], r: [rx, rz], v, w: { ['knie' + L]: 1 } })),
        { region: 'stiefel', seiten: 8, spiegel: s, doppelt: true, innen: 'innen' });
    }
  }
  if (T.schuerze) {   // Lederschürze vorn als offener Bogen
    bau.rohr([[1.36, 0.15, 0.13, 0.012, 0], [gy, 0.17, 0.125, 0.02, 0.35], [0.78, 0.185, 0.14, 0.022, 0.65], [0.55, 0.19, 0.15, 0.02, 1]]
      .map(([y, rx, rz, dz, v]) => ({ c: [0, y, dz], r: [rx * b, rz * bz], v, w: y > gy ? { torso: 1 } : rockGewicht(gy, 0.4) })),
    { region: 'umhang', seiten: 6, bogen: [-1.05, 1.05], doppelt: true, innen: 'innen' });
    for (const s of [1, -1]) bau.karte([[s * 0.06, 1.47, 0.04], [s * 0.08, 1.47, 0.03], [s * 0.14, 1.36, 0.1], [s * 0.12, 1.36, 0.11]], 'extra', [0.1, 0.1, 0.2, 0.4], { torso: 1 });
  }
  if (T.hut) {
    const ring = (y, r, dz, v) => ({ c: [0, y, dz], r: [r, r * 1.04], v, w: { kopf: 1 } });
    bau.rohr([ring(oben - 0.028, 0.22, -0.005, 1), ring(oben - 0.012, 0.104, -0.008, 0.8)], { region: 'hut', seiten: 12, doppelt: true, innen: 'hut' });
    bau.rohr([ring(oben - 0.012, 0.104, -0.008, 0.8), ring(oben + 0.11, 0.072, -0.025, 0.5), ring(oben + 0.22, 0.04, -0.07, 0.25), ring(oben + 0.29, 0.012, -0.13, 0.05)],
      { region: 'hut', seiten: 10, deckel: { oben: { v: 0 } } });
  }
}
