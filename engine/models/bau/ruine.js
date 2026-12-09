/**
 * @modul    ruine
 * @zweck    Verfallene Steinbauten (Ruine, Turmstumpf) als Low-Poly-Asset aus dem Bauplan: Abbruchkanten, Trümmerhaufen, Moos am Fuß
 * @api      createRuine({ seed = 1, art = 'ruine' | 'turm', verfall = 0.5, bauplan: { erzeugeBauplan, einsturz, SOCKEL } }) -> asset { geometrie, kollision [{ form, x, z, radius, r, y0, hoehe }], dreiecke, masse, kaputt [ids], dispose }
 * @beispiel
 *   import { createRuine } from '../../engine/models/bau/ruine.js';
 *   import * as bauplan from '../../engine/world/bauplan.js';   // Schicht: models darf world nicht importieren → der Aufrufer reicht es herein
 *   const r = createRuine({ seed: 3, art: 'turm', verfall: 0.7, bauplan });   // Fuß im Ursprung, y oben, Meter
 * @tags     bau, ruine, turm, verfall, bauplan, trümmer, asset, lowpoly, uralt
 * @version  1.0.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { createMeshBuilder } from '../../render/mesh-builder.js';
import { rng, hashSeed, range, int, pick, chance, shuffle } from '../../core/rng.js';
import { FARBEN as F, kreis, asset } from './bau-basis.js';

const H = 3, D = 0.5, BUDGET = 4700, SOCKEL = 0.5;   // SOCKEL wie engine/world/bauplan.js
const MOOS = ['#5e7a43', '#6f8650', '#4f6a3c'];
const FLECHTE = ['#6f8450', '#7e8a58', '#5d7545'];
const STEIN = [F.stein, F.steinDunkel, F.stein, F.steinHell];

export function createRuine({ seed = 1, art = 'ruine', verfall = 0.5, bauplan } = {}) {
  if (!bauplan?.erzeugeBauplan || !bauplan?.einsturz) throw new TypeError('createRuine: bauplan ({ erzeugeBauplan, einsturz }) aus engine/world/bauplan.js fehlt');
  const { erzeugeBauplan, einsturz } = bauplan;
  const v = Math.min(1, Math.max(0, verfall));
  const r = rng(hashSeed('ruine', seed, art));
  const plan = erzeugeBauplan({ seed, art });
  const kap = new Set(kaputtBestimmen(plan, r, art, v, einsturz));
  const b = createMeshBuilder({ seed: hashSeed('ruine-b', seed, art), jitter: 0.1 });
  const idx = new Map();
  for (const p of plan.teile) idx.set(`${p.typ}:${p.i},${p.j},${p.g}:${p.seite || ''}`, p);
  const dachWeg = plan.teile.some(p => p.typ === 'dach' && kap.has(p.id));
  const kollision = [];

  for (const p of plan.teile) {
    if (kap.has(p.id)) continue;
    const lb = lokalBox(b, p);
    if (p.typ === 'fundament') {
      b.box(3, SOCKEL, 3, F.steinDunkel, { x: p.x, y: SOCKEL / 2, z: p.z });
      if (chance(r, 0.5)) b.box(range(r, 0.8, 1.6), 0.04, range(r, 0.8, 1.6), pick(r, MOOS), { x: p.x + range(r, -0.9, 0.9), y: SOCKEL + 0.01, z: p.z + range(r, -0.9, 0.9), ry: r() * 3, jitter: 0.12 });
    } else if (p.typ === 'boden') b.box(3, 0.3, 3, F.steinDunkel, { x: p.x, y: p.y - 0.15, z: p.z });
    else if (p.typ === 'wand') {
      const oben = idx.get(`wand:${p.i},${p.j},${p.g + 1}:${p.seite}`);
      const hoehe = wandBauen(lb, p, oben ? kap.has(oben.id) : dachWeg, r, v, plan);
      if (p.g === 0) wandKollision(kollision, p, hoehe);
    } else if (p.typ === 'stuetze') {
      const oben = idx.get(`stuetze:${p.i},${p.j},${p.g + 1}:`);
      const kappe = oben ? kap.has(oben.id) : dachWeg;
      const h = kappe ? H * (0.3 + 0.7 * r() ** (0.5 + v)) : H;
      b.box(0.5, h, 0.5, pick(r, STEIN), { x: p.x, y: p.y + h / 2, z: p.z });
      if (p.g === 0) kollision.push({ ...kreis(p.x, p.z, 0.3, h, { y0: SOCKEL }), r: 0.3 });
    } else if (p.typ === 'treppe') {
      for (let k = 0; k < 6; k++) lb(-0.7, 0.7, 0, 0.5 * (k + 1), k % 2 ? F.steinHell : F.stein, 0.5, 1.25 - 0.5 * k);
    } else if (p.typ === 'dach') dachBauen(b, p);
  }

  // Trümmerhaufen: je kaputtem Teil 2–5 Blöcke am Boden in der Nähe, solange Budget da ist
  const halbB = plan.breite * 1.5, halbT = plan.tiefe * 1.5;
  for (const p of shuffle(r, plan.teile.filter(q => kap.has(q.id) && q.typ !== 'requisit'))) {
    const n = p.typ === 'dach' ? 1 : int(r, 2, 5), streu = 1.2 + 0.4 * p.g;
    for (let k = 0; k < n && b.dreiecke + 12 <= BUDGET; k++) {
      const s = range(r, 0.3, 0.7), x = p.x + range(r, -streu, streu), z = p.z + range(r, -streu, streu);
      const sy = s * range(r, 0.6, 1.1), innen = Math.abs(x) < halbB && Math.abs(z) < halbT;
      b.box(s * range(r, 0.8, 1.4), sy, s * range(r, 0.8, 1.3), chance(r, 0.2) ? pick(r, MOOS) : pick(r, STEIN),
        { x, y: (innen ? SOCKEL : 0) + sy * 0.4, z, ry: r() * 3, rx: (r() - 0.5) * 0.5, rz: (r() - 0.5) * 0.5 });
    }
  }

  const geometrie = b.geometry();
  geometrie.computeBoundingBox();
  const bb = geometrie.boundingBox;
  const a = asset({ name: art === 'turm' ? 'turmruine' : 'ruine', geometrie, kollision,
    masse: { breite: bb.max.x - bb.min.x, tiefe: bb.max.z - bb.min.z, hoehe: bb.max.y } });
  return { ...a, kaputt: [...kap].sort((x, y) => x - y) };
}

/** Welche Teile sind kaputt: Ruine = Plan-Vorgabe, durch verfall verschoben; Turm = Dach weg, oben eher kaputt. Plus alles ohne Halt. */
function kaputtBestimmen(plan, r, art, v, einsturz) {
  const G = plan.geschosse, hoch = p => (G > 1 ? p.g / (G - 1) : 0);
  let basis;
  if (art === 'turm') {
    basis = plan.teile.filter(p => p.typ === 'dach' || (p.typ === 'wand' && chance(r, v * (0.1 + 0.8 * hoch(p))))
      || (p.typ === 'boden' && chance(r, v * (0.15 + 0.7 * hoch(p)))) || (p.typ === 'stuetze' && chance(r, v * 0.6 * hoch(p)))).map(p => p.id);
  } else {
    const alt = new Set(plan.kaputt), weich = p => p.typ === 'wand' || p.typ === 'boden';
    basis = plan.teile.filter(p => (p.typ === 'dach' && alt.has(p.id))
      || (weich(p) && alt.has(p.id) && !(v < 0.5 && chance(r, (0.5 - v) * 1.6)))
      || (weich(p) && !alt.has(p.id) && v > 0.5 && chance(r, (v - 0.5) * 1.2))).map(p => p.id);
  }
  return [...basis, ...einsturz(plan, basis)];
}

/** Box im Teil-Koordinatensystem: u entlang der Wand, y ab Teil-Fuß, zo = Versatz nach vorn. */
function lokalBox(b, p) {
  const w = (p.dreh || 0) * Math.PI / 2, c = Math.cos(w), s = Math.sin(w);
  return (u0, u1, y0, y1, farbe, dick = D, zo = 0) => {
    const um = (u0 + u1) / 2;
    b.box(u1 - u0, y1 - y0, dick, farbe, { x: p.x + um * c + zo * s, y: p.y + (y0 + y1) / 2, z: p.z - um * s + zo * c, ry: w });
  };
}

/** Wand mit Öffnung aus Blöcken; gekappt = oben offen: Stücke enden gestuft bei 30–100 %. Gibt höchste Höhe zurück. */
function wandBauen(lb, p, gekappt, r, v, plan) {
  const [dx, dz] = [Math.round(Math.cos((p.dreh || 0) * Math.PI / 2)), Math.round(-Math.sin((p.dreh || 0) * Math.PI / 2))];
  const ecke = n => !(p.i + dx * n >= 0 && p.i + dx * n < plan.breite && p.j + dz * n >= 0 && p.j + dz * n < plan.tiefe);
  const eck = p.dreh % 2 === 0;     // nur Wände entlang x schließen die Außenecke
  const u0 = eck && ecke(-1) ? -1.75 : -1.5, u1 = eck && ecke(1) ? 1.75 : 1.5;
  const op = p.oeffnung, ganz = !gekappt || (op && chance(r, 0.3 * (1 - v)));
  let maxH = 0;
  const stueck = (a, c, y0, y1) => {
    const n = ganz ? 1 : Math.max(1, Math.round((c - a) / 0.75));
    for (let k = 0; k < n; k++) {
      const ua = a + (c - a) * k / n, uc = a + (c - a) * (k + 1) / n;
      const top = ganz ? y1 : y0 + (y1 - y0) * (0.3 + 0.7 * r() ** (0.5 + v));
      // Lagen von ~1 m, abwechselnd leicht dicker: Fugen entstehen als Schattenkante
      const lagen = Math.max(1, Math.round((top - y0) / 1.0));
      for (let l = 0; l < lagen; l++) lb(ua, uc, y0 + (top - y0) * l / lagen, y0 + (top - y0) * (l + 1) / lagen, pick(r, STEIN), D + (l % 2) * 0.05);
      if (p.g === 0 && y0 === 0 && chance(r, 0.6)) lb(ua, uc, 0, 0.3, pick(r, MOOS), D + 0.1);
      if (top - y0 > 1.2 && chance(r, 0.35)) lb(ua + 0.1, uc - 0.1, y0 + (top - y0) * 0.45, y0 + (top - y0) * 0.45 + 0.35, pick(r, FLECHTE), D + 0.07);
      maxH = Math.max(maxH, top);
    }
  };
  if (!op) stueck(u0, u1, 0, H);
  else {
    const [ow, y0, y1] = op === 'tuer' ? [1.2, 0, 2.2] : [0.9, 1.0, 2.0];
    stueck(u0, -ow / 2, 0, H); stueck(ow / 2, u1, 0, H);
    if (y0 > 0) stueck(-ow / 2, ow / 2, 0, y0);
    if (ganz) { lb(-ow / 2, ow / 2, y1, H, pick(r, STEIN)); maxH = H; }
  }
  return maxH;
}

function wandKollision(liste, p, hoehe) {
  const w = (p.dreh || 0) * Math.PI / 2, c = Math.cos(w), s = Math.sin(w);
  for (const u of p.oeffnung === 'tuer' ? [-1.1, 1.1] : [-1, 0, 1]) {
    const x = p.x + u * c, z = p.z - u * s;
    liste.push({ ...kreis(x, z, 0.55, hoehe, { y0: SOCKEL }), r: 0.55 });
  }
}

/** Schlichtes Satteldach je Zelle: zwei geneigte Platten. */
function dachBauen(b, p) {
  const w = (p.dreh || 0) * Math.PI / 2;
  for (const sgn of [1, -1]) {
    const g = new THREE.BoxGeometry(3.05, 0.2, 1.95);
    const m = new THREE.Matrix4().makeTranslation(p.x, p.y + 0.5, p.z).multiply(new THREE.Matrix4().makeRotationY(w))
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, sgn * 0.8)).multiply(new THREE.Matrix4().makeRotationX(sgn * 0.5));
    g.applyMatrix4(m);
    b.add(g, F.dachSchiefer);
    g.dispose();
  }
}
