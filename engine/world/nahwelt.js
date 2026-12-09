/**
 * @modul    nahwelt
 * @zweck    Flache Karte um den Spieler auf einem Kugelplaneten: lokale Meter (x Ost, y Höhe über dem Meer radial, z Nord – rechtshändig wie three.js) ↔ Planetenkoordinaten. Erfüllt den Welt-Vertrag (bodenHoehe, wasserHoehe, hindernisse, strahl), damit kollision, koerper, character-motor und grosszauber unverändert auf der Kugel laufen; der Mittelpunkt wandert mit dem Spieler mit
 * @api      createNahwelt({radius,mitte,hoehe,wasser?,boden?,hindernisse?,zelle,stufe,umsetzenAb}) -> {zuLokal(wx,wy,wz,aus?)->{x,y,z},zuWelt(x,y,z,aus?)->[wx,wy,wz],oben(x,z,aus?)->[ux,uy,uz],rahmen()->{ursprung,x,y,z},bodenHoehe(x,z,y?),wasserHoehe(x,z)->m|null,normale(x,z,aus?)->{x,y,z},hindernisse(x,z,r,filter?)->{x,z}|null,strahl(von,richtung,weite)->{distanz,x,y,z}|null,folge(wx,wy,wz)->bool,umsetzen(wx,wy,wz),onUmsetzen(fn)->ab(),invalidiere(),mitte,version,dispose()}
 * @beispiel
 *   import { createNahwelt } from '../../engine/world/nahwelt.js';
 *   import { createKoerperWelt } from '../../engine/gameplay/koerper.js';
 *   const nah = createNahwelt({ radius: 100_000, mitte: [0, 1, 0], hoehe: (dx, dy, dz) => planet.oberflaeche(dx, dy, dz, 0.5) });
 *   const physik = createKoerperWelt({ welt: nah });                 // rechnet flach, liegt aber auf der Kugel
 *   const stein = physik.neu({ pos: { x: 3, z: -2 }, radius: 0.2 });
 *   // je Bild: nah.folge(...spielerWelt); physik.update(dt); mesh.position.fromArray(nah.zuWelt(stein.pos.x, stein.pos.y, stein.pos.z));
 *   nah.onUmsetzen((neu) => { for (const k of physik.alle()) neu(k.pos); });   // Mittelpunkt gewandert → Lagen umrechnen
 * @tags     welt, planet, kugel, koordinaten, adapter, physik, kollision, lokal, floating-origin, nahzone
 * @version  2.0.0
 * @status   entwurf
 * @three    nein
 *
 * Quellen (alle in Planetenkoordinaten, Meter, Planetenmitte = 0):
 *   hoehe(dx,dy,dz)        Pflicht: Bodenhöhe über dem Meer (m) in Einheitsrichtung d
 *   wasser(dx,dy,dz)       Wasserspiegel über dem Meer (m) oder null/−Infinity
 *   boden(wx,wy,wz)        begehbare Fläche (Bau, Deck) unter dem Fußpunkt w → Höhe über dem Meer oder null
 *   hindernisse(wx,wy,wz,r) → Liste von Listen mit { x, y, z, r, h? } (Fußpunkt absolut). Gleiche Liste (Identität) = gleiche Umrechnung.
 * Höhe und Wasser werden in einem Raster (`zelle` m, 0 = aus) zwischengespeichert und bilinear gelesen → invalidiere() nach Graben/Kachelwechsel.
 * Abweichung durch die Krümmung: Abstände bis 1,5 km auf wenige cm genau; Höhe ist radial, also exakt.
 * Rahmen: x, y, z sind rechtshändig in Weltkoordinaten (x × y = z) → `makeBasis(r.x, r.y, r.z)` ist eine echte Drehung, kein Spiegel.
 * 2.0.0: z zeigt nach Norden (1.0.0: Süd → linkshändig, gespiegelte Würfe/Drehungen).
 */
import { createKugelRegion } from './kugel-region.js';

const GRAD = 180 / Math.PI;
const VERSATZ = 1 << 20;                        // Raster-Schlüssel: (i + V) * 2^21 + (j + V)
const MAX_ZWISCHEN = 40000;                     // Raster-Punkte, danach wird geleert

export function createNahwelt({
  radius, mitte = [0, 1, 0], hoehe, wasser = null, boden = null, hindernisse = null,
  zelle = 0.25, stufe = 0.45, umsetzenAb = 1500,
} = {}) {
  if (!(radius > 0)) throw new Error('createNahwelt: radius fehlt');
  if (typeof hoehe !== 'function') throw new Error('createNahwelt: hoehe(dx,dy,dz) fehlt');
  const R = radius;
  let region = null, version = 0, M = [0, 1, 0];
  const hoehen = new Map(), wasserMap = new Map(), hoerer = new Set();
  const umgerechnet = new WeakMap();            // Quell-Liste → { stand, liste lokal }
  const d0 = [0, 0, 0], w0 = [0, 0, 0], schub = { x: 0, z: 0 };

  function setzeMitte(wx, wy, wz) {
    const l = Math.hypot(wx, wy, wz) || 1;
    M = [wx / l, wy / l, wz / l];
    region = createKugelRegion({ radius: R, breite: Math.asin(Math.max(-1, Math.min(1, M[1]))) * GRAD, laenge: Math.atan2(M[2], M[0]) * GRAD });
  }
  setzeMitte(mitte[0], mitte[1], mitte[2]);

  // --- Koordinaten (kugel-region zählt z nach Süden → hier umgedreht, damit der Rahmen rechtshändig ist) ---
  const richtung = (x, z, aus) => region.richtung(x, -z, aus);
  function zuLokal(wx, wy, wz, aus = { x: 0, y: 0, z: 0 }) {
    const r = Math.hypot(wx, wy, wz) || 1;
    d0[0] = wx / r; d0[1] = wy / r; d0[2] = wz / r;
    const p = region.position(d0) ?? { x: 0, z: -Math.PI * R };
    aus.x = p.x; aus.y = r - R; aus.z = -p.z;
    return aus;
  }
  function zuWelt(x, y, z, aus = [0, 0, 0]) {
    richtung(x, z, aus);
    const s = R + y;
    aus[0] *= s; aus[1] *= s; aus[2] *= s;
    return aus;
  }
  const oben = (x, z, aus = [0, 0, 0]) => richtung(x, z, aus);
  /** Achsen am Mittelpunkt (Einheitsvektoren in Weltkoordinaten) + Ursprung (Meereshöhe) – für Meshes in lokalen Metern. */
  function rahmen() {
    const o = zuWelt(0, 0, 0), ax = zuWelt(1, 0, 0), y = M.slice();
    const c = ax.map((k, i) => k - o[i]), cy = c[0] * y[0] + c[1] * y[1] + c[2] * y[2];   // Sehne → Tangente (senkrecht zu y)
    const t = c.map((k, i) => k - cy * y[i]), l = Math.hypot(...t), x = t.map((k) => k / l);
    return { ursprung: o, x, y, z: [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]] };
  }

  // --- Höhe und Wasser (Raster-Zwischenspeicher, bilinear) ---
  function roh(x, z, wasserFrage) {
    richtung(x, z, d0);
    if (!wasserFrage) return +hoehe(d0[0], d0[1], d0[2]) || 0;
    const w = wasser ? wasser(d0[0], d0[1], d0[2]) : null;
    return w === null || w === undefined || !Number.isFinite(w) ? NaN : w;
  }
  function punkt(map, i, j, wasserFrage) {
    const k = (i + VERSATZ) * 2097152 + (j + VERSATZ);
    let v = map.get(k);
    if (v === undefined) {
      if (map.size >= MAX_ZWISCHEN) map.clear();
      v = roh(i * zelle, j * zelle, wasserFrage);
      map.set(k, v);
    }
    return v;
  }
  function lies(map, x, z, wasserFrage) {
    if (!(zelle > 0)) return roh(x, z, wasserFrage);
    const fx = x / zelle, fz = z / zelle, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const a = punkt(map, i, j, wasserFrage), b = punkt(map, i + 1, j, wasserFrage);
    const c = punkt(map, i, j + 1, wasserFrage), d = punkt(map, i + 1, j + 1, wasserFrage);
    if (wasserFrage && (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(c) || Number.isNaN(d))) {
      const n = u < 0.5 ? (v < 0.5 ? a : c) : (v < 0.5 ? b : d);   // Uferkante: nächster Punkt statt Mischung mit „kein Wasser“
      return n;
    }
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function bodenHoehe(x, z, y) {
    const h = lies(hoehen, x, z, false);
    if (!boden || y === undefined || !Number.isFinite(y)) return h;
    zuWelt(x, y, z, w0);
    const b = boden(w0[0], w0[1], w0[2]);
    return b !== null && b !== undefined && Number.isFinite(b) && b <= y + stufe ? Math.max(h, b) : h;
  }
  function wasserHoehe(x, z) {
    if (!wasser) return null;
    const w = lies(wasserMap, x, z, true);
    return Number.isNaN(w) ? null : w;
  }
  function normale(x, z, aus = { x: 0, y: 1, z: 0 }) {
    const e = Math.max(zelle, 0.1);
    const nx = bodenHoehe(x - e, z) - bodenHoehe(x + e, z), ny = 2 * e, nz = bodenHoehe(x, z - e) - bodenHoehe(x, z + e);
    const l = Math.hypot(nx, ny, nz);
    aus.x = nx / l; aus.y = ny / l; aus.z = nz / l;
    return aus;
  }

  // --- Hindernisse: stehende Zylinder aus den Quellen, lokal umgerechnet ---
  function lokalListe(quelle) {
    let e = umgerechnet.get(quelle);
    if (e && e.stand === version) return e.liste;
    const liste = new Array(quelle.length), p = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < quelle.length; i++) {
      const o = quelle[i];
      zuLokal(o.x, o.y, o.z, p);
      liste[i] = { x: p.x, y0: p.y, z: p.z, r: +o.r || 0.3, h: o.h ?? 12 };
    }
    e = { stand: version, liste };
    umgerechnet.set(quelle, e);
    return liste;
  }
  function hindernisseLokal(x, z, r = 0.3, filter) {
    if (!hindernisse) return null;
    const fy = filter?.y, fh = filter?.hoehe ?? 1.75;
    zuWelt(x, Number.isFinite(fy) ? fy : bodenHoehe(x, z), z, w0);
    const quellen = hindernisse(w0[0], w0[1], w0[2], r);
    if (!quellen) return null;
    schub.x = 0; schub.z = 0;
    let getroffen = false;
    for (const q of quellen) {
      if (!q || !q.length) continue;
      for (const c of lokalListe(q)) {
        const dx = x + schub.x - c.x, dz = z + schub.z - c.z, min = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 >= min * min) continue;
        if (Number.isFinite(fy) && (fy > c.y0 + c.h || fy + fh < c.y0 - 0.5)) continue;   // darüber oder darunter
        const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
        schub.x += nx * (min - d); schub.z += nz * (min - d);
        getroffen = true;
      }
    }
    return getroffen ? schub : null;
  }

  // --- Strahl gegen das Gelände (Schritte + Halbieren) ---
  function strahl(von, richtung, weite = 50) {
    const l = Math.hypot(richtung.x, richtung.y, richtung.z) || 1;
    const dx = richtung.x / l, dy = richtung.y / l, dz = richtung.z / l, schritt = Math.max(zelle, 0.25) * 2;
    const ueber = (t) => von.y + dy * t - bodenHoehe(von.x + dx * t, von.z + dz * t);
    if (ueber(0) < 0) return { distanz: 0, x: von.x, y: von.y, z: von.z };
    for (let t = schritt; t <= weite + 1e-9; t += schritt) {
      if (ueber(t) > 0) continue;
      let a = t - schritt, b = t;
      for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (ueber(m) > 0) a = m; else b = m; }
      return { distanz: b, x: von.x + dx * b, y: von.y + dy * b, z: von.z + dz * b };
    }
    return null;
  }

  // --- Mittelpunkt wandert mit ---
  function invalidiere() { hoehen.clear(); wasserMap.clear(); version++; }
  function umsetzen(wx, wy, wz) {
    const alt = region, w = [0, 0, 0], p = { x: 0, y: 0, z: 0 };
    setzeMitte(wx, wy, wz);
    const neuRegion = region;
    /** Punkt {x,y,z} (alte lokale Meter) an Ort und Stelle in neue lokale Meter umrechnen. */
    const neu = (q) => {
      region = alt; zuWelt(q.x, q.y, q.z, w);
      region = neuRegion; zuLokal(w[0], w[1], w[2], p);
      q.x = p.x; q.y = p.y; q.z = p.z;
      return q;
    };
    invalidiere();
    for (const fn of hoerer) fn(neu);
  }
  function folge(wx, wy, wz) {
    const p = zuLokal(wx, wy, wz);
    if (Math.hypot(p.x, p.z) <= umsetzenAb) return false;
    umsetzen(wx, wy, wz);
    return true;
  }

  return {
    zuLokal, zuWelt, oben, rahmen, bodenHoehe, wasserHoehe, normale, hindernisse: hindernisseLokal, strahl,
    folge, umsetzen, invalidiere,
    onUmsetzen(fn) { hoerer.add(fn); return () => hoerer.delete(fn); },
    get mitte() { return M.slice(); },
    get version() { return version; },
    get radius() { return R; },
    dispose() { hoerer.clear(); hoehen.clear(); wasserMap.clear(); },
  };
}
