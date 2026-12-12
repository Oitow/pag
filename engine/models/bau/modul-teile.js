/**
 * @modul    modul-teile
 * @zweck    Raster-Bauteile für begehbare Gebäude: Geometrie, lokale Kollision, Öffnungsanker und Teilgeometrien
 * @api      RASTER ; createWand(opts) ; createBoden(opts) ; createDach({ …, form, spann, giebel }) ; createTreppe({ …, lauf }) ; createEcke(opts) ; createStuetze(opts) ; createGelaender(opts) ; createFundament(opts)
 * @beispiel
 *   import { createWand } from '../../engine/models/bau/modul-teile.js';
 *   const wand = createWand({ seed: 7, stil: 'fachwerk', oeffnung: 'tuer' });
 * @tags     bau, gebaeude, asset, modular, kollision
 * @version  1.1.0
 * @status   entwurf
 * @three    ja
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMeshBuilder } from '../../render/mesh-builder.js';
import { hashSeed, rng } from '../../core/rng.js';
import { FARBEN as F, asset, kasten } from './bau-basis.js';
import { giebel, pultdach, satteldach, strebe } from './bau-teile.js';

export const RASTER = 3;
const H = RASTER, R = RASTER / 2, D = 0.3;
const STILE = ['holz', 'fachwerk', 'stein'];
const HOLZ = [F.holz, '#80583a', '#96704d', '#745139', '#87694b'];
const STEIN = [F.stein, '#8e8d82', '#9c9385', '#a69e8c', '#898782'];
const PUTZ = [F.putz, '#d6c3a5', '#d2c9b3', '#c4b397', '#ddd1b8'];
const DACH = [F.dachRot, '#a15840', '#944735', '#8d4e39', '#9a5945'];
// Der bestehende kasten()-Helfer steht sonst absichtlich 30 cm im Boden. Rasterteile brauchen exakte Unterkanten.
const kol = (x, y, z, w, h, d, begehbar = false) => ({
  ...kasten(x, z, w / 2, d / 2, h, { y0: y, begehbar }), y0: y, hoehe: h,
});
const anker = (x, y, z, breite, hoehe) => ({ x, y, z, winkel: 0, breite, hoehe });

function teil(name, { seed = 1, variante = 0, stil = 'fachwerk' } = {}) {
  if (!STILE.includes(stil)) throw new RangeError('Unbekannter Baustil: ' + stil);
  if (!Number.isInteger(variante)) throw new RangeError('Variante muss ganzzahlig sein');
  const v = ((variante % 5) + 5) % 5;
  const r = rng(hashSeed(name, seed, v, stil));
  const gruppen = Array.from({ length: 4 }, (_, i) =>
    createMeshBuilder({ seed: hashSeed(name, seed, v, stil, i), jitter: 0.055 }));
  const c = { holz: HOLZ[v], stein: STEIN[v], putz: PUTZ[v] };
  return {
    c, r, gruppen, v, stil,
    fertig(kollision = [], a = {}) {
      // Die 2–4 Bruchstücke behalten den gemeinsamen Ursprung; ohne Versatz ergeben sie exakt das Original.
      const bruchstuecke = gruppen.filter(g => !g.leer).map(g => g.geometry());
      const geometrie = mergeGeometries(bruchstuecke);
      geometrie.computeBoundingBox();
      geometrie.computeBoundingSphere();
      const m = geometrie.boundingBox.getSize(new THREE.Vector3());
      const st = asset({ name, variante: v, geometrie, kollision, anker: a,
        masse: { breite: m.x, tiefe: m.z, hoehe: m.y } });
      const dispose = st.dispose;
      return { ...st, bruchstuecke, dispose() { dispose(); for (const g of bruchstuecke) g.dispose(); } };
    },
  };
}

export function createWand(opts = {}) {
  const { oeffnung = null } = opts;
  if (![null, 'tuer', 'fenster'].includes(oeffnung)) throw new RangeError('Unbekannte Wandöffnung');
  const t = teil('wand', opts), { gruppen: g, c, r } = t;
  const a = { tuer: null, fenster: [] }, k = [];
  const w = oeffnung === 'tuer' ? 1.1 : 1, y = oeffnung === 'fenster' ? 1 : 0;
  const h = oeffnung === 'tuer' ? 2.2 : 1, oben = y + h;

  function feld(i, x0, x1, y0, y1) {
    if (y1 <= y0) return;
    const b = g[i], w = x1 - x0, h = y1 - y0, x = (x1 + x0) / 2;
    k.push(kol(x, y0, 0, w, h, D));
    if (t.stil === 'stein') {
      const n = Math.ceil(h / 0.62), dy = h / n;
      b.box(w, h, D - 0.044, F.steinDunkel, { x, y: y0 + h / 2 });
      for (let j = 0; j < n; j++) {
        const yy = y0 + (j + 0.5) * dy;
        const split = w > 1.35 ? w * (0.32 + r() * 0.34) : w;
        b.box(split - 0.026, dy - 0.022, D - 0.006, j % 3 ? c.stein : F.steinHell,
          { x: x0 + split / 2, y: yy, z: (r() - 0.5) * 0.025 });
        if (split < w) b.box(w - split - 0.026, dy - 0.022, D - 0.008, c.stein,
          { x: x0 + split + (w - split) / 2, y: yy });
      }
    } else if (t.stil === 'holz') {
      const n = Math.ceil(w / 0.32), dx = w / n;
      b.box(w, h, D - 0.045, F.holzDunkel, { x, y: y0 + h / 2 });
      for (let j = 0; j < n; j++) b.box(dx - 0.014, h, D - 0.014, j % 4 === 2 ? F.holzHell : c.holz,
        { x: x0 + (j + 0.5) * dx, y: y0 + h / 2, z: (r() - 0.5) * 0.024 });
    } else {
      b.box(w, h, D - 0.02, c.putz, { x, y: y0 + h / 2 });
      for (const xx of [x0 + 0.065, x1 - 0.065]) b.box(0.13, h, D - 0.006, F.fachwerk, { x: xx, y: y0 + h / 2 });
      for (const yy of h > 1.05 ? [y0 + 0.064, y1 - 0.064] : []) b.box(w, 0.128, D - 0.013, c.holz, { x, y: yy });
      if (h > 1.05) for (const z of [-0.148, 0.148]) {
        const spiegel = (i + t.v) % 2;
        const kl = x0 + 0.20, kr = x1 - 0.20;
        // Beide Seiten tragen sichtbare Streben. Rotation bleibt im Feld und damit außerhalb der Öffnung.
        strebe({ box: (w, h, d, f, o) => b.box(w, h, d, f, { ...o, z }) },
          spiegel ? kr : kl, y0 + 0.17, spiegel ? kl : kr, y1 - 0.17, 0.07);
      }
    }
  }

  if (!oeffnung) { feld(0, -R, 0, 0, H); feld(1, 0, R, 0, H); }
  else {
    feld(0, -R, -w / 2, 0, H); feld(1, w / 2, R, 0, H);
    feld(2, -w / 2, w / 2, oben, H); feld(3, -w / 2, w / 2, 0, y);
    const b = g[2], f = t.stil === 'stein' ? F.steinHell : F.holzDunkel;
    // Rahmen nur außerhalb der lichten Breite/Höhe; +Z ist die Vorderseite.
    for (const s of [-1, 1]) b.box(0.11, h, D + 0.024, f, { x: s * (w / 2 + 0.057), y: y + h / 2 });
    b.box(w + 0.22, 0.13, D + 0.048, f, { y: oben + 0.067 });
    if (oeffnung === 'tuer') a.tuer = anker(0, y, D / 2, w, h);
    else {
      b.box(w + 0.24, 0.08, D + 0.19, f, { y: y - 0.042 });
      a.fenster.push(anker(0, y, D / 2, w, h));
    }
  }
  return t.fertig(k, a);
}

export function createBoden(opts = {}) {
  const t = teil('boden', opts), { gruppen: g, c, r } = t, h = 0.20, n = 10;
  for (let j = 0; j < n; j++) {
    const x = -R + (j + 0.5) * RASTER / n;
    g[j < n / 2 ? 0 : 1].box(RASTER / n - 0.008, h - r() * 0.022, RASTER,
      t.stil === 'stein' ? (j % 4 ? c.stein : F.steinHell) : (j % 4 ? c.holz : F.holzHell), { x, y: h / 2 });
  }
  return t.fertig([kol(0, 0, 0, RASTER, h, RASTER, true)]);
}

export function createDach(opts = {}) {
  const { form = 'sattel' } = opts, t = teil('dach', opts), { gruppen: g, c } = t;
  // spann: Felder quer zum First (nur Satteldach, gleiche Neigung) – ein Dach über die ganze Hausbreite statt Zickzack.
  // giebel: 'beide' | 'vorne' (+z) | 'hinten' (−z) | 'keine' – innere Stücke einer Dachreihe ohne Giebel und ohne Überstand.
  const spann = form === 'sattel' ? Math.max(1, Math.round(opts.spann ?? 1)) : 1, W = RASTER * spann, RS = W / 2;
  const seiten = opts.giebel ?? 'beide', vorn = seiten === 'beide' || seiten === 'vorne', hint = seiten === 'beide' || seiten === 'hinten';
  const ueber = 0.24, r = RS + ueber, h = 1.40 * spann, f = t.stil === 'stein' ? F.dachSchiefer : DACH[t.v];
  const uv = vorn ? ueber : 0, uh = hint ? ueber : 0, lang = RASTER + uv + uh, dz = (uv - uh) / 2;
  const k = [];
  if (form === 'sattel') {
    // Gleiche Traufe auf allen Seiten; Dachüberstand erzeugt keine negative Höhe.
    const tra = ueber * h / RS;
    satteldach({ box: (w, hh, d, ff, o = {}) => g[(o.x ?? 0) < 0 ? 0 : 1].box(w, hh, d, ff, { ...o, z: (o.z ?? 0) + dz }) },
      { w: W, d: lang - 2 * ueber, y: tra, h, ueber, farbe: f, farbe2: t.stil === 'stein' ? '#626973' : '#aa6450', reihen: 4 * spann });
    // Traufbalken auf der Wandkrone: schließt den Spalt zwischen Wand und Dachhaut an den Traufseiten.
    const balken = t.stil === 'stein' ? c.stein : t.stil === 'fachwerk' ? F.fachwerk : F.holzDunkel;
    for (const s of [-1, 1]) g[s < 0 ? 0 : 1].box(0.30, tra + 0.03, RASTER, balken, { x: s * RS, y: (tra + 0.03) / 2 });
    for (const [i, z] of [-R, R].entries()) {
      if (!(z > 0 ? vorn : hint)) continue;
      const kreuz = g[i + 2], hinter = t.stil === 'fachwerk' ? c.putz : t.stil === 'stein' ? c.stein : c.holz;
      kreuz.box(W, tra, 0.20, hinter, { y: tra / 2, z });
      giebel(kreuz, W, h, 0.20, hinter, { y: tra, z });
      if (t.stil === 'fachwerk') {
        kreuz.box(0.14, h, 0.22, F.fachwerk, { y: tra + h / 2, z });
        kreuz.box(W, 0.09, 0.23, F.fachwerk, { y: 0.07, z });
      }
      for (let j = 0; j < 8 * spann; j++) {
        const w = W / (8 * spann), x = -RS + (j + 0.5) * w;
        k.push(kol(x, 0, z, w, tra + h * (1 - (Math.abs(x) + w / 2) / RS), 0.20));
      }
    }
  } else if (form === 'pult') {
    for (let i = 0; i < 2; i++) pultdach(g[i], { x0: -r, x1: r, z0: i ? 0 : -r, z1: i ? r : 0,
      yHoch: h, yTief: 0, farbe: f, dick: 0.15 });
  } else if (form === 'zelt') {
    for (let i = 0; i < 4; i++) {
      const a = [r, 0, r], b = [-r, 0, r], o = [0, h, 0];
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...o, ...b, ...a, ...b, ...o], 3));
      g[i].add(geo, f, { ry: i * Math.PI / 2 }); geo.dispose();
      g[i].box(2 * r, 0.12, 0.12, c.holz, { x: Math.sin(i * Math.PI / 2) * r,
        z: Math.cos(i * Math.PI / 2) * r, y: 0.06, ry: i * Math.PI / 2 });
    }
  } else throw new RangeError('Unbekannte Dachform: ' + form);

  // Nur die Dachhaut angenähert, nicht das Dreieck unter dem Dach. An den Rasterrändern bleibt der Innenraum frei.
  const n = 8 * spann, dx = 2 * r / n, dachdicke = 0.18;
  for (let i = 0; i < n; i++) for (let j = 0; j < (form === 'zelt' ? n : 1); j++) {
    const x = -r + (i + 0.5) * dx, z = form === 'zelt' ? -r + (j + 0.5) * dx : form === 'sattel' ? dz : 0;
    const y = form === 'pult' ? h * (r - x) / (2 * r)
      : h * (1 - (form === 'zelt' ? Math.max(Math.abs(x), Math.abs(z)) : Math.abs(x)) / r)
        * (form === 'sattel' ? r / RS : 1);
    k.push(kol(x, y, z, dx, dachdicke, form === 'zelt' ? dx : form === 'sattel' ? lang : 2 * r));
  }
  return t.fertig(k);
}

export function createTreppe(opts = {}) {
  const t = teil('treppe', opts), { gruppen: g, c } = t;
  // lauf < RASTER: Treppe endet oben an der Zellkante, unten bleibt Platz (Antritt neben einer Wand); Standard = ganze Zelle.
  const lauf = Math.min(RASTER, Math.max(1.5, opts.lauf ?? RASTER)), z0 = lauf - R;
  const stufen = 16, dz = lauf / stufen, dy = H / stufen, w = 1.14, k = [];
  for (let i = 0; i < stufen; i++) {
    const z = z0 - (i + 0.5) * dz, y = (i + 1) * dy, b = g[Math.floor(i / 4)];
    const dicke = t.stil === 'stein' ? y : 0.10;                          // Stein: massiver Treppenblock statt schwebender Platten
    const farbe = t.stil === 'stein' ? (i % 4 ? c.stein : F.steinHell) : i % 4 ? c.holz : F.holzHell;
    b.box(w, dicke, dz + 0.016, farbe, { y: y - dicke / 2, z });
    k.push(kol(0, y - dicke, z, w, dicke, dz, true));
  }
  if (t.stil !== 'stein') for (const [i, x] of [-0.44, 0.44].entries()) g[i].box(0.12, 0.17, Math.hypot(H, lauf) - 0.1,
    F.holzDunkel, { x, y: H / 2 - 0.047, z: z0 - lauf / 2, rx: Math.atan2(H, lauf) });
  return t.fertig(k, { antritt: anker(0, 0, z0, w, H), austritt: anker(0, H, -R, w, H) });
}

export function createStuetze(opts = {}) {
  const t = teil('stuetze', opts), { gruppen: g, c, r } = t;
  g[0].box(0.60, 0.23, 0.60, F.steinDunkel, { y: 0.115 });
  g[0].box(0.51, 0.17, 0.51, c.stein, { y: 0.315 });
  g[1].box(0.35, 2.46, 0.35, t.stil === 'stein' ? c.stein : c.holz, { y: 1.63, rz: (r() - 0.5) * 0.026 });
  g[1].box(0.49, 0.14, 0.49, t.stil === 'stein' ? F.steinHell : F.holzDunkel, { y: 2.93 });
  return t.fertig([kol(0, 0, 0, 0.6, 0.4, 0.6), kol(0, 0.4, 0, 0.40, 2.46, 0.40),
    kol(0, 2.86, 0, 0.49, 0.14, 0.49)]);
}

export function createGelaender(opts = {}) {
  const t = teil('gelaender', opts), { gruppen: g, c, r } = t;
  const f = t.stil === 'stein' ? c.stein : c.holz;
  for (const s of [-1, 1]) {
    const b = g[s < 0 ? 0 : 1];
    b.box(R, 0.105, 0.14, F.holzDunkel, { x: s * R / 2, y: 0.93 });
    b.box(R, 0.08, 0.12, f, { x: s * R / 2, y: 0.37 });
    for (let i = 0; i < 4; i++) b.box(i === 3 ? 0.115 : 0.064, 0.97, i === 3 ? 0.115 : 0.075, f,
      { x: s * (0.17 + 0.42 * i), y: 0.485, rz: (r() - 0.5) * 0.045 });
  }
  return t.fertig([kol(0, 0, 0, RASTER, 0.98, 0.16)]);
}

/** Eckpfosten (0.34 m) für Außenecken: schließt die Fuge, wo zwei Rasterwände aufeinandertreffen. Stein = Eckquader im Verband. */
export function createEcke(opts = {}) {
  const t = teil('ecke', opts), { gruppen: g, c } = t, b = 0.34;
  if (t.stil === 'stein') for (let j = 0; j < 5; j++) g[j % 2].box(j % 2 ? b + 0.12 : b, H / 5 - 0.02, j % 2 ? b : b + 0.12,
    j % 2 ? F.steinHell : c.stein, { y: (j + 0.5) * H / 5 });
  else g[0].box(b, H, b, t.stil === 'fachwerk' ? F.fachwerk : F.holzDunkel, { y: H / 2 });
  return t.fertig([kol(0, 0, 0, b, H, b)]);
}

export function createFundament(opts = {}) {
  const t = teil('fundament', opts), { gruppen: g, c, r } = t;
  for (let x = 0; x < 3; x++) for (let z = 0; z < 3; z++) {
    const b = g[x * 2 + z > 3 ? 1 : 0];
    b.box(0.985, 0.42, 0.985, (x + z) % 3 ? c.stein : F.steinDunkel,
      { x: x - 1, y: 0.19, z: z - 1, ry: (r() - 0.5) * 0.045 });
  }
  g[1].box(RASTER, 0.10, RASTER, F.steinHell, { y: 0.45 });
  return t.fertig([kol(0, -0.02, 0, RASTER, 0.52, RASTER, true)]);
}
