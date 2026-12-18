// Physik des Spielplatzes: Boden mit Senken, Sand (ganzer Platz, Kasten mit Rahmen), Wanne, Rutsche, zwei Eimer.
// Nur Logik, kein three.js. Maße in Metern (Platz 10×10 m, Mitte 0/0).
import { createWasserFeld } from '../../../engine/physik/wasser-feld.js';
import { createSandFeld } from '../../../engine/physik/sand-feld.js';
import { createGefaess } from '../../../engine/physik/gefaess.js';
import { createStrahl } from '../../../engine/physik/strahl.js';

export const WANNE = { x: -1.6, z: 0.5, innenB: 1.1, innenT: 0.5, wand: 0.05, boden: 0.08, rand: 0.45, fuellung: 0.21 };
export const KASTEN = { x0: 0.6, x1: 3.6, z0: -3.2, z1: -0.2, brett: 0.08, rand: 0.3, sand: 0.2 };
const ra = { x: -3.4, y: 1.25, z: -2.9 }, rb = { x: -3.4, y: 0.45, z: -0.05 };
const rl = Math.hypot(rb.y - ra.y, rb.z - ra.z), ru = { x: 0, y: (rb.y - ra.y) / rl, z: (rb.z - ra.z) / rl };
export const RUTSCHE = { a: ra, b: rb, laenge: rl, radius: 0.14, achse: ru, normale: { x: 0, y: ru.z, z: -ru.y } };
export const EIMER_MASS = { radiusOben: 0.14, radiusUnten: 0.11, hoehe: 0.17, griff: 0.6, maxRate: 4 };

/** Gewachsener Boden: zwei flache Senken (Pfützen sammeln sich) und etwas Unebenheit. */
export function bodenHoehe(x, z) {
  return -0.05 * Math.exp(-((x + 3.3) ** 2 + (z - 0.75) ** 2) / 0.5)
    - 0.035 * Math.exp(-((x - 0.3) ** 2 + (z - 2.6) ** 2) / 0.9)
    + 0.004 * Math.sin(x * 3.1 + z * 1.7) + 0.003 * Math.sin(z * 4.3 - x * 2.2);
}
const inWanne = (x, z, rand = 0) => Math.abs(x - WANNE.x) < WANNE.innenB / 2 + rand && Math.abs(z - WANNE.z) < WANNE.innenT / 2 + rand;
const imKasten = (x, z, rand = 0) => x > KASTEN.x0 - rand && x < KASTEN.x1 + rand && z > KASTEN.z0 - rand && z < KASTEN.z1 + rand;
export { inWanne, imKasten };

export function createWelt({ seed = 1 } = {}) {
  const sand = createSandFeld({
    breite: 10, tiefe: 10, zelle: 0.05,
    grundHoehe: (x, z) => (imKasten(x, z, KASTEN.brett) && !imKasten(x, z) ? KASTEN.rand : bodenHoehe(x, z)),
    dicke: (x, z) => (imKasten(x, z) ? KASTEN.sand - bodenHoehe(x, z) : 0),
  });
  const bodenWasser = () => createWasserFeld({
    breite: 10, tiefe: 10, zelle: 0.1, takt: 30,
    boden: (x, z) => (inWanne(x, z, WANNE.wand + 0.05) ? 2 : sand.hoeheAn(x, z)),
    versickerungFaktor: (x, z) => (imKasten(x, z) ? 30 : 1),
  });
  const wasser = bodenWasser();
  const wanne = createWasserFeld({
    breite: WANNE.innenB, tiefe: WANNE.innenT, zelle: 0.05, mitte: WANNE, boden: WANNE.boden, takt: 60, filmMm: 0, reibung: 1.2,
    verdunstung: { mmProStunde: 0.3, versickerungMmProStunde: 0 },
  });
  { const r = wanne.raster;
    for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++)
      wanne.wasserHinzu(r.x0 + (i + 0.5) * r.zelle, r.z0 + (j + 0.5) * r.zelle, WANNE.fuellung * r.zelle * r.zelle * 1000); }
  const strahl = createStrahl({ max: 600, seed });
  const eimer = ['A', 'B'].map((name, i) => ({
    name, g: createGefaess(EIMER_MASS),
    x: -0.6 + i * 0.45, z: 0.75 + i * 0.3, y: 0, gier: -0.6, kipp: 0, vx: 0, vz: 0,
    gehalten: i === 0, hoehe: 0.5, ziel: { x: -0.6, z: 0.75 },
  }));
  let wanneSand = 0, sandVersion = -1, koppelRest = 0;
  const zeit = { spielSek: 10 * 3600, zeitraffer: 1 };

  // Fester Untergrund unter einem Punkt: Wannenboden, Wannenrand, Kastenrand, Sand/Erde.
  function untergrund(x, z) {
    if (inWanne(x, z)) return { art: 'wanne', y: WANNE.boden };
    if (inWanne(x, z, WANNE.wand)) return { art: 'rand', y: WANNE.rand };
    if (imKasten(x, z)) return { art: 'sand', y: KASTEN.sand, oben: sand.hoeheAn(x, z) };
    return { art: 'boden', y: sand.hoeheAn(x, z) };
  }

  // Eimerlage: Drehpunkt am Griff (60 % Höhe), Gier um y, Kippung um die lokale x-Achse (Ausguss +z).
  function nachWelt(e, lx, ly, lz) {
    const c = Math.cos(e.kipp), s = Math.sin(e.kipp), cg = Math.cos(e.gier), sg = Math.sin(e.gier);
    const y0 = ly - EIMER_MASS.hoehe * EIMER_MASS.griff;
    const y1 = y0 * c - lz * s, z1 = y0 * s + lz * c;
    return { x: e.x + lx * cg + z1 * sg, y: e.y + y1, z: e.z - lx * sg + z1 * cg };
  }

  function stellen(e, dt) {
    const H = EIMER_MASS.hoehe, r = EIMER_MASS.radiusUnten;
    if (e.gehalten) {
      const a = 1 - Math.exp(-12 * dt), nx = e.x + (e.ziel.x - e.x) * a, nz = e.z + (e.ziel.z - e.z) * a;
      const vx = (nx - e.x) / dt, vz = (nz - e.z) / dt;
      e.beschl = ((vx - e.vx) * Math.sin(e.gier) + (vz - e.vz) * Math.cos(e.gier)) / dt;
      const altX = e.x, altZ = e.z;
      e.vx = vx; e.vz = vz; e.x = nx; e.z = nz;
      // Höhe über dem Untergrund; ganz im Sand darf der Eimer bis 14 cm einsinken.
      let basis = -Infinity, allesSand = true;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const u = untergrund(e.x + dx, e.z + dz);
        basis = Math.max(basis, u.y); if (u.art !== 'sand') allesSand = false;
      }
      const h = Math.max(e.hoehe, allesSand ? -0.14 : 0);
      e.y = basis + h + H * EIMER_MASS.griff;
      const unten = Math.min(nachWelt(e, 0, 0, EIMER_MASS.radiusUnten).y, nachWelt(e, 0, 0, -EIMER_MASS.radiusUnten).y);
      if (unten < basis + Math.min(0, h)) e.y += basis + Math.min(0, h) - unten;
      if (allesSand && e.kipp < 0.6) graben(e, altX, altZ, basis + h);
    } else {
      e.kipp *= Math.exp(-10 * dt); e.vx = e.vz = 0; e.beschl = 0;
      const u = untergrund(e.x, e.z);
      e.y = (u.art === 'sand' ? u.oben : u.y) + H * EIMER_MASS.griff;
    }
  }

  // Eimer durch den Sand: Rinne bis zur Eimerunterkante, ein Teil landet im Eimer.
  function graben(e, altX, altZ, unterkante) {
    const frei = e.g.kapazitaet - e.g.sand - e.g.wasser * 0.2;
    const l = sand.ziehen(altX, altZ, e.x, e.z, EIMER_MASS.radiusUnten * 2.2, 0, { unterkante, anteil: 0.45, maxLiter: Math.max(0, frei) });
    if (l > 0) e.g.nimm(l, 'sand');
  }

  // Eintauchen: tiefster Randpunkt unter dem Wasserspiegel → schöpfen (Wanne oder Pfütze).
  function schoepfen(e, dt) {
    const lip = nachWelt(e, 0, EIMER_MASS.hoehe, EIMER_MASS.radiusOben);
    const feld = inWanne(lip.x, lip.z) ? wanne : wasser;
    const tiefe = feld.hoeheAn(lip.x, lip.z) - lip.y;
    if (tiefe <= 0 || feld.tiefeAn(lip.x, lip.z) < 0.003) return;
    const rein = e.g.schoepfen(tiefe, feld.gesamtLiter(), dt);
    if (rein > 0) e.g.wasser -= rein - feld.wasserEntziehen(lip.x, lip.z, 0.35, rein);
  }

  function ausgiessen(e, aus, tempo, art) {
    const lip = nachWelt(e, 0, EIMER_MASS.hoehe, EIMER_MASS.radiusOben + 0.012);
    const dx = Math.sin(e.gier), dz = Math.cos(e.gier), v = tempo * 0.75;
    strahl.ausstoss(lip, { x: dx * v + e.vx, y: -0.25 - Math.max(0, e.kipp - 1.6) * 0.6, z: dz * v + e.vz }, aus, art);
  }

  // Wohin fällt ein Partikel? Wanne, Sand, Boden-Wasser.
  function landen(p) {
    if (inWanne(p.x, p.z)) { if (p.art === 'wasser') wanne.wasserHinzu(p.x, p.z, p.liter); else wanneSand += p.liter; return; }
    if (p.art === 'sand') { if (!sand.auftragen(p.x, p.z, 0.07, p.liter)) wanneSand += p.liter; return; }
    let rest = p.liter;
    if (sand.dickeAn(p.x, p.z) > 0.02) rest -= sand.befeuchten(p.x, p.z, 0.08, rest * 0.85);
    if (rest > 0) wasser.wasserHinzu(p.x, p.z, rest);
  }

  const rutschFlaeche = {
    normale: RUTSCHE.normale, punkt: RUTSCHE.a, reibung: 0.06, rinne: { a: RUTSCHE.a, b: RUTSCHE.b, kraft: 80 },
    grenzen(x, y, z) {
      const t = ((y - ra.y) * ru.y + (z - ra.z) * ru.z) / rl;
      return t > -0.03 && t < 1 && Math.abs(x - ra.x) < RUTSCHE.radius;
    },
  };
  const strahlWelt = {
    flaechen: [rutschFlaeche], gefaesse: [], landen,
    bodenHoehe(x, z) {
      if (inWanne(x, z)) return wanne.hoeheAn(x, z);
      if (inWanne(x, z, WANNE.wand)) return WANNE.rand;
      return Math.max(sand.hoeheAn(x, z), wasser.hoeheAn(x, z));
    },
  };

  // Pfützen auf dem Sandkasten ziehen ein und machen ihn nass; neuer Sand ändert den Boden fürs Wasser.
  function koppeln(dt) {
    koppelRest += dt;
    if (koppelRest < 0.4) return;
    koppelRest = 0;
    const r = wasser.raster;
    for (let j = 0; j < r.nz; j++) for (let i = 0; i < r.nx; i++) {
      const k = j * r.nx + i;
      if (r.tiefe[k] <= 0) continue;
      const x = r.x0 + (i + 0.5) * r.zelle, z = r.z0 + (j + 0.5) * r.zelle;
      if (sand.dickeAn(x, z) < 0.02) continue;
      const l = Math.min(r.tiefe[k] * r.zelle * r.zelle * 1000, 0.05);
      wasser.wasserEntziehen(x, z, 0.01, sand.befeuchten(x, z, 0.06, l));
    }
    if (sand.version !== sandVersion && sand.ruht) { sandVersion = sand.version; wasser.bodenAktualisieren(); }
  }

  function schritt(dt) {
    zeit.spielSek += dt * zeit.zeitraffer;
    wasser.zeitraffer = wanne.zeitraffer = sand.zeitraffer = zeit.zeitraffer;
    strahlWelt.gefaesse.length = 0;
    for (const e of eimer) {
      stellen(e, dt);
      schoepfen(e, dt);
      e.g.kippung = e.kipp;
      const { ausWasser, ausSand, tempo } = e.g.schritt(dt, { lage: { beschleunigung: e.beschl || 0 } });
      if (ausWasser > 0) ausgiessen(e, ausWasser, tempo, 'wasser');
      if (ausSand > 0) ausgiessen(e, ausSand, tempo, 'sand');
      if (e.kipp < 0.7) {
        const o = nachWelt(e, 0, EIMER_MASS.hoehe, 0);
        strahlWelt.gefaesse.push({ x: o.x, y: o.y, z: o.z, r: EIMER_MASS.radiusOben * 0.95, nimm: (l, art) => e.g.nimm(l, art) });
      }
    }
    strahl.schritt(dt, strahlWelt);
    wasser.schritt(dt); wanne.schritt(dt); sand.schritt(dt);
    koppeln(dt);
  }

  const bilanz = () => ({
    wasser: wasser.gesamtLiter() + wanne.gesamtLiter() + strahl.unterwegsLiter('wasser') + eimer.reduce((s, e) => s + e.g.wasser, 0),
    pfuetze: wasser.gesamtLiter(), wanne: wanne.gesamtLiter(), wanneSand,
  });

  return { sand, wasser, wanne, strahl, eimer, zeit, schritt, nachWelt, untergrund, bilanz, rutsche: rutschFlaeche };
}
