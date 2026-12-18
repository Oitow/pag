/**
 * @modul    ps2-figur-koerper
 * @zweck    Körper der PS2-Figur als wenige Röhren mit weichen Gelenk-Gewichten: Rumpf mit Hals, Kopf mit Nase und Ohren, Arme, Fäustlinge mit abgesetztem Daumen, Beine mit Stiefelkante, Füße, Haarschale und Bart
 * @api      gelenkLagen(masse) -> { knochenName: [x,y,z] } ; baueKoerper(bau, spec, J) ; KOPF_RINGE
 * @beispiel
 *   import { gelenkLagen, baueKoerper } from '../../engine/models/character/ps2-figur-koerper.js';
 *   const J = gelenkLagen(masse);           // Ruhelage der Knochen (gleich wie character-rig)
 *   baueKoerper(bau, spec, J);              // bau aus createGeoBau
 * @tags     figur, körper, kopf, hände, lowpoly, ps2, skinning
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { GESICHT } from './ps2-figur-gesicht.js';
import { HOEHEN } from './ps2-figur-textur.js';

/** Weltlage jedes Knochens in Ruhe (Figur blickt +Z, links = +X) – dieselben Zahlen wie character-rig. */
export function gelenkLagen(m) {
  const tY = m.hueftHoehe + m.torsoAbstand, sY = tY + m.schulterY, hY = m.hueftHoehe - 0.02 * (m.hoehe / 1.75);
  const J = { basis: [0, 0, 0], becken: [0, m.hueftHoehe, 0], torso: [0, tY, 0], hals: [0, tY + m.torsoLaenge, 0], kopf: [0, tY + m.torsoLaenge + m.halsLaenge, 0] };
  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    J['schulter' + L] = [s * m.schulterX, sY, 0];
    J['ellbogen' + L] = [s * m.schulterX, sY - m.oberarm, 0];
    J['hand' + L] = [s * m.schulterX, sY - m.oberarm - m.unterarm, 0];
    J['huefte' + L] = [s * m.beckenBreite, hY, 0];
    J['knie' + L] = [s * m.beckenBreite, hY - m.oberschenkel, 0];
    J['fuss' + L] = [s * m.beckenBreite, hY - m.oberschenkel - m.unterschenkel, 0];
  }
  return J;
}

/** Kopfringe: [v, rx, rz, dz] – v wie im Gesichts-Streifen (0 Scheitel … 1 Kinn). */
export const KOPF_RINGE = Object.freeze([
  [0.06, 0.045, 0.055, -0.01], [0.18, 0.072, 0.086, -0.008], [0.32, 0.08, 0.097, -0.004], [GESICHT.auge, 0.079, 0.098, 0],
  [GESICHT.nase, 0.074, 0.094, 0.004], [GESICHT.mund, 0.066, 0.087, 0.008], [GESICHT.kiefer, 0.055, 0.076, 0.012], [1, 0.03, 0.04, 0.022],
]);

/** Kopfmaße aus J: oben = Scheitel, H = Höhe des Gesichts-Streifens. */
export const kopfMass = (J) => ({ oben: J.kopf[1] + 0.2366, H: 0.235, k: 1.06 });

export function baueKoerper(bau, S, J) {
  const b = S.breite, ob = HOEHEN.oberteil, vO = (y) => (ob[0] - y) / (ob[0] - ob[1]);
  const achsel = (st) => (t) => 1 - st * Math.max(0, Math.abs(Math.sin(t))) ** 6;
  // Rumpf + Hals: ein Rohr, 10 Seiten
  const rumpf = [
    [0.84, 0.15, 0.105, 0, { becken: 1 }, 0.62], [0.92, 0.165, 0.112, 0, { becken: 1 }, 0.85],
    [1.005, 0.15, 0.1, 0.005, { becken: 0.5, torso: 0.5 }, 0.75], [1.12, 0.152, 0.104, 0.01, { torso: 0.85, becken: 0.15 }, 0.95],
    [1.24, 0.168, 0.114, 0.015, { torso: 1 }, achsel(0.25)], [1.34, 0.178, 0.112, 0.01, { torso: 1 }, achsel(0.4)],
    [1.415, 0.17, 0.1, 0, { torso: 1 }, 1], [1.455, 0.11, 0.08, -0.005, { torso: 1 }, 1],
    [1.48, 0.064, 0.06, -0.008, { torso: 0.6, hals: 0.4 }, 0.72], [1.56, 0.058, 0.056, 0, { hals: 0.7, kopf: 0.3 }, 0.8],
  ].map(([y, rx, rz, dz, w, ao]) => ({ c: [0, y, dz], r: [rx * (y < 1.45 ? b : 1), rz * (y < 1.45 ? (1 + (b - 1) * 0.6) : 1)], w, ao, v: vO(y) }));
  bau.rohr(rumpf, { region: 'oberteil', seiten: 10, deckel: { unten: { ao: 0.5 } } });

  // Kopf: 12 Seiten, vorn abgeflacht (eck < 1)
  const { oben, H, k: K } = kopfMass(J), kiefer = 1 + (S.variante - 0.5) * 0.12;
  const kopf = KOPF_RINGE.map(([v, rx, rz, dz]) => ({
    c: [0, oben - v * H, dz * K], r: [rx * K * (v > 0.7 ? kiefer : 1), rz * K], eck: 0.82, w: { kopf: 1 }, v,
    ao: v > 0.95 ? 0.6 : v > 0.8 ? 0.85 : 1,
  }));
  bau.rohr(kopf, { region: 'kopf', seiten: 12, deckel: { unten: { v: 0, spitze: [0, 0.012, -0.012] }, oben: { v: 1, ao: 0.55 } } });
  // Nase: zwei schräge Flächen
  const yv = (v) => oben - v * H, front = (v) => (0.098 + (v - GESICHT.auge) * -0.03) * K;
  const nl = 0.016 + S.variante * 0.006;
  const wurzel = [0, yv(0.43), front(0.43) - 0.004], spitze = [0, yv(0.6), front(0.6) + nl], unten = [0, yv(0.635), front(0.635) + 0.009];
  for (const s of [1, -1]) {
    const fluegel = [s * 0.015, yv(0.635), front(0.635) + 0.002];
    const ecken = s > 0 ? [wurzel, spitze, unten, fluegel] : [spitze, wurzel, fluegel, unten];
    bau.karte(ecken, 'nase', [0, 0, 1, 1], { kopf: 1 }, { doppelt: false, aussen: [s, 0.2, 1], ao: [1, 1, 0.75, 0.85] });
  }
  // Ohren: Karten, leicht nach hinten gestellt
  for (const s of [1, -1]) {
    const x = 0.077 * K;
    bau.karte([[s * x, yv(0.38), 0.012], [s * (x + 0.012), yv(0.38), -0.024], [s * (x + 0.008), yv(0.66), -0.014], [s * (x - 0.002), yv(0.64), 0.008]],
      'ohr', [0, 0, 1, 1], { kopf: 1 }, { aussen: [s, 0, -0.3], ao: [1, 1, 0.9, 0.9] });
  }

  for (const [s, L] of [[1, 'L'], [-1, 'R']]) {
    const sch = J['schulter' + L], ell = J['ellbogen' + L], hand = J['hand' + L];
    const sw = 'schulter' + L, ew = 'ellbogen' + L, hw = 'hand' + L;
    // Arm: Schulterkuppe → Handgelenk, gespiegelt (u 0,25 = Innenseite)
    const oben = sch[1] + 0.025, lang = oben - hand[1], x = sch[0] + s * 0.01 * (b - 1);
    const arm = [
      [0.025, 0.03, 0.035, { torso: 0.5, [sw]: 0.5 }, 1], [0.0, 0.056 * b, 0.058, { [sw]: 0.7, torso: 0.3 }, 1],
      [-0.05, 0.058 * b, 0.058, { [sw]: 1 }, (t) => 1 - 0.4 * Math.max(0, -Math.sin(t))], [-0.14, 0.05 * b, 0.052, { [sw]: 1 }, (t) => 1 - 0.2 * Math.max(0, -Math.sin(t))],
      [ell[1] - sch[1] + 0.008, 0.043, 0.045, { [sw]: 0.5, [ew]: 0.5 }, 0.95], [ell[1] - sch[1] - 0.06, 0.046 * b, 0.048, { [ew]: 1 }, 1],
      [hand[1] - sch[1] + 0.08, 0.036, 0.038, { [ew]: 1 }, 1], [hand[1] - sch[1] + 0.005, 0.029, 0.033, { [ew]: 0.5, [hw]: 0.5 }, 0.9],
    ].map(([dy, rx, rz, w, ao]) => ({ c: [x, sch[1] + dy, dy < -0.3 ? 0.006 : 0], r: [rx, rz], w, ao, v: (oben - sch[1] - dy) / lang }));
    bau.rohr(arm, { region: 'aermel', seiten: 8, spiegel: s, deckel: { unten: { v: 0, spitze: [0, 0.01, 0] } } });
    // Fäustling: flach, Finger leicht zum Körper gekrümmt; Daumen vorn abgesetzt
    const hx = hand[0], hy = hand[1];
    const faust = [
      [0, 0.023, 0.035, 0, 0, { [ew]: 0.3, [hw]: 0.7 }], [-0.032, 0.024, 0.044, 0, 0.003, { [hw]: 1 }], [-0.062, 0.025, 0.049, -0.003, 0.006, { [hw]: 1 }],
      [-0.092, 0.021, 0.046, -0.009, 0.006, { [hw]: 1 }], [-0.116, 0.015, 0.036, -0.016, 0.002, { [hw]: 1 }],
    ].map(([dy, rx, rz, dx, dz, w], i) => ({ c: [hx + s * dx * 1.1, hy + dy * 1.1, dz * 1.1], r: [rx * 1.15, rz * 1.12], w, v: i / 4, ao: i === 0 ? 0.85 : 1 }));
    bau.rohr(faust, { region: 'hand', seiten: 6, spiegel: s, deckel: { oben: { v: 1 } } });
    const daumen = [[-0.03, 0.013, -0.004, 0.034], [-0.062, 0.012, -0.01, 0.056], [-0.086, 0.008, -0.013, 0.064]]
      .map(([dy, r, dx, dz], i) => ({ c: [hx + s * dx * 1.1, hy + dy * 1.1, dz * 1.15], r: [r * 1.15, r * 1.15], w: { [hw]: 1 }, v: 0.3 + i * 0.3 }));
    bau.rohr(daumen, { region: 'hand', seiten: 5, spiegel: s, u: [0.42, 0.58], deckel: { oben: { v: 1 } } });
    // Bein: Hüfte → Knöchel, Stiefelkante als Stufe
    const hu = J['huefte' + L], hW = 'huefte' + L, kW = 'knie' + L, fW = 'fuss' + L, bv = HOEHEN.bein;
    const vB = (y) => (bv[0] - y) / (bv[0] - bv[1]), st = HOEHEN.stiefel;
    const bein = [
      [0.95, 0.088, 0.095, 0, { becken: 0.6, [hW]: 0.4 }, 0.8], [0.86, 0.088, 0.092, 0, { [hW]: 0.85, becken: 0.15 }, (t) => 1 - 0.3 * Math.max(0, -Math.sin(t))],
      [0.72, 0.075, 0.08, 0.005, { [hW]: 1 }, 1], [0.56, 0.058, 0.064, 0.008, { [hW]: 1 }, 1],
      [hu[1] - 0.42, 0.054, 0.058, 0.012, { [hW]: 0.5, [kW]: 0.5 }, 1], [0.4, 0.056, 0.062, -0.005, { [kW]: 1 }, 1],
      [st + 0.006, 0.053, 0.058, -0.004, { [kW]: 1 }, 0.8], [st - 0.004, 0.062, 0.068, -0.002, { [kW]: 1 }, 1],
      [0.2, 0.05, 0.055, 0, { [kW]: 1 }, 1], [0.08, 0.046, 0.05, 0.005, { [kW]: 0.5, [fW]: 0.5 }, 1],
    ].map(([y, rx, rz, dz, w, ao]) => ({ c: [hu[0] - s * (0.95 - y) * 0.02, y, dz], r: [rx * (y > 0.7 ? b : 1), rz], w, ao, v: vB(y) }));
    bau.rohr(bein, { region: 'bein', seiten: 8, spiegel: s });
    // Fuß: entlang +Z, eckig, Sohle unten
    const fx = s * (Math.abs(hu[0]) - 0.016);
    const fuss = [[-0.055, 0.04, 0.045, 0.048], [-0.01, 0.048, 0.064, 0.066], [0.06, 0.052, 0.05, 0.05], [0.13, 0.05, 0.034, 0.035], [0.178, 0.034, 0.02, 0.026]]
      .map(([z, rx, ry, cy], i) => ({ c: [fx, cy, z], r: [rx, ry], eck: 0.7, w: i < 2 ? { [fW]: 0.6, [kW]: 0.4 } : { [fW]: 1 }, v: 0.5 + i * 0.12, ao: i === 0 ? 0.8 : 1 }));
    bau.rohr(fuss, { region: 'stiefel', seiten: 6, achse: 'z', spiegel: s, deckel: { oben: { v: 0.98 }, unten: { v: 0.5 } } });
  }
  baueHaar(bau, S, J);
}

function baueHaar(bau, S, J) {
  const { oben, H, k: K } = kopfMass(J), st = S.haar.stil;
  if (st !== 'glatze') {
    const vorn = (t) => Math.max(0, Math.cos(t)), hinten = (t) => Math.max(0, -Math.cos(t));
    const schale = [
      { c: [0, oben + 0.016, -0.012], r: [0.032, 0.036], v: 0.02 },
      { c: [0, oben - 0.012, -0.01], r: [0.077, 0.092], v: 0.25 },
      { c: [0, oben - 0.052, -0.006], r: [0.092, 0.108], v: 0.55, versatz: (t) => [0, 0.012 * vorn(t) - 0.03 * hinten(t), 0] },
      { c: [0, oben - 0.1, -0.006], r: [0.089, 0.106], v: 0.98, versatz: (t) => [0, 0.05 * vorn(t) - (st === 'lang' ? 0.07 : 0.035) * hinten(t), -0.005 * hinten(t)] },
    ].map((r) => ({ ...r, r: [r.r[0] * K, r.r[1] * K], w: { kopf: 1 } }));
    bau.rohr(schale, { region: 'haar', seiten: 10, deckel: { unten: { v: 0 } } });
    if (st === 'lang') {
      bau.rohr([
        { c: [0, oben - 0.1, -0.012], r: [0.094, 0.11], w: { kopf: 1 }, v: 0.15 },
        { c: [0, oben - 0.27, -0.04], r: [0.12, 0.1], w: { kopf: 0.3, hals: 0.4, torso: 0.3 }, v: 0.6 },
        { c: [0, oben - 0.4, -0.06], r: [0.13, 0.09], w: { torso: 1 }, v: 0.98 },
      ], { region: 'haar', seiten: 6, bogen: [Math.PI - 1.5, Math.PI + 1.5], doppelt: true, innen: 'haar' });
    }
    if (st === 'zopf') {
      bau.rohr([[0.14, 0.022], [0.26, 0.018], [0.4, 0.012]].map(([d, r], i) => ({ c: [0, oben - d, -0.1 - i * 0.012], r: [r, r], w: i ? { hals: 0.5, kopf: 0.5 } : { kopf: 1 }, v: 0.2 + i * 0.35 })),
        { region: 'haar', seiten: 4, u: [0.3, 0.7], deckel: { oben: { v: 1 } } });
    }
  }
  const bt = S.bart.stil;
  if (bt === 'voll' || bt === 'lang') {
    const yv = (v) => oben - v * H;
    const ringe = [
      { c: [0, yv(0.69), 0.008], r: [0.074 * K, 0.094 * K], v: 0.02, w: { kopf: 1 } },
      { c: [0, yv(0.86), 0.016], r: [0.064 * K, 0.088 * K], v: 0.4, w: { kopf: 1 } },
      { c: [0, yv(1.02), 0.03], r: [0.046 * K, 0.074 * K], v: 0.75, w: { kopf: 1 } },
    ];
    if (bt === 'lang') ringe.push({ c: [0, yv(1.4), 0.06], r: [0.04, 0.05], v: 0.9, w: { kopf: 0.6, hals: 0.4 } }, { c: [0, yv(1.75), 0.08], r: [0.02, 0.02], v: 0.99, w: { hals: 0.3, torso: 0.7 } });
    else ringe.push({ c: [0, yv(1.12), 0.05], r: [0.03, 0.045], v: 0.98, w: { kopf: 1 } });
    bau.rohr(ringe, { region: 'bart', seiten: 8, bogen: [-1.55, 1.55] });
  }
}
