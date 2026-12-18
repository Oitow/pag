/**
 * @modul    sand-feld
 * @zweck    Sand als Höhenfeld mit Schüttwinkel (trocken flacher, nass steiler): abtragen, auftragen, mit dem Eimer ziehen (Mulde + Wall), Feuchte trocknet
 * @api      createSandFeld({breite,tiefe,zelle,mitte,grundHoehe,dicke,winkelTrocken,winkelNass,trockenMinuten,takt}) -> {schritt(dt),hoeheAn(x,z),dickeAn(x,z),abtragen(x,z,radius,liter),auftragen(x,z,radius,liter),ziehen(vonX,vonZ,nachX,nachZ,breite,tiefe,opts),befeuchten(x,z,radius,liter),feuchte(x,z),gesamtLiter(),raster,zeitraffer,version,ruht,dispose()}
 * @beispiel
 *   import { createSandFeld } from '../../engine/physik/sand-feld.js';
 *   const sand = createSandFeld({ breite: 3, tiefe: 3, zelle: 0.05, dicke: 0.2 });
 *   const imEimer = sand.ziehen(-1, 0, 1, 0, 0.26, 0.08);   // Mulde + Wall, Rest in den Eimer
 *   sand.schritt(1 / 60);                                    // rutscht auf den Schüttwinkel
 * @tags     physik, sand, schuettwinkel, hoehenfeld, graben, feuchte
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Höhe = grundHoehe (fest, z. B. Boden oder Kastenrand) + dicke (Sand, beweglich). grundHoehe/dicke: Zahl oder (x,z)=>m.
 * Rutschen nur im „schmutzigen“ Bereich (seit der letzten Änderung), daher auch auf 10×10 m mit 5 cm billig.
 * Alle Operationen erhalten das Volumen: was abgetragen wird, kommt zurück oder landet als Wall daneben.
 */
import { clamp, numOr } from '../core/math.js';

const RAD = Math.PI / 180;
const NACHBARN = [[1, 0], [0, 1], [1, 1], [-1, 1]];

export function createSandFeld(opts = {}) {
  const zelle = numOr(opts.zelle, 0.05);
  const nx = Math.max(2, Math.round(numOr(opts.breite, 3) / zelle));
  const nz = Math.max(2, Math.round(numOr(opts.tiefe, 3) / zelle));
  const x0 = numOr(opts.mitte?.x, 0) - nx * zelle / 2, z0 = numOr(opts.mitte?.z, 0) - nz * zelle / 2;
  const n = nx * nz, flaeche = zelle * zelle, takt = 1 / numOr(opts.takt, 30);
  const tanT = Math.tan(numOr(opts.winkelTrocken, 34) * RAD), tanN = Math.tan(numOr(opts.winkelNass, 45) * RAD);
  const trockenZeit = numOr(opts.trockenMinuten, 90) * 60;
  const grund = new Float32Array(n), dicke = new Float64Array(n), feucht = new Float32Array(n);
  const wert = (v, x, z) => (typeof v === 'function' ? numOr(v(x, z), 0) : numOr(v, 0));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + (i + 0.5) * zelle, z = z0 + (j + 0.5) * zelle;
    grund[j * nx + i] = wert(opts.grundHoehe, x, z);
    dicke[j * nx + i] = Math.max(0, wert(opts.dicke, x, z));
  }
  let rest = 0, trockRest = 0;
  let si0 = 0, si1 = nx - 1, sj0 = 0, sj1 = nz - 1, schmutz = true;
  const api = { zeitraffer: 1, version: 0 };

  function markiere(i0, i1, j0, j1) {
    i0 = Math.max(0, i0 - 1); i1 = Math.min(nx - 1, i1 + 1); j0 = Math.max(0, j0 - 1); j1 = Math.min(nz - 1, j1 + 1);
    if (!schmutz) { si0 = i0; si1 = i1; sj0 = j0; sj1 = j1; schmutz = true; } else {
      si0 = Math.min(si0, i0); si1 = Math.max(si1, i1); sj0 = Math.min(sj0, j0); sj1 = Math.max(sj1, j1);
    }
    api.version++;
  }

  // Ein Rutsch-Durchgang über den schmutzigen Bereich. Paare (Zelle, Nachbar) einmal je Richtung.
  function rutschen(rueckwaerts) {
    let a0 = nx, a1 = -1, b0 = nz, b1 = -1;
    for (let jj = sj0; jj <= sj1; jj++) {
      const j = rueckwaerts ? sj1 - (jj - sj0) : jj;
      for (let ii = si0; ii <= si1; ii++) {
        const i = rueckwaerts ? si1 - (ii - si0) : ii, k = j * nx + i;
        for (const [di, dj] of NACHBARN) {
          const i2 = i + di, j2 = j + dj;
          if (i2 < 0 || i2 >= nx || j2 >= nz) continue;
          const k2 = j2 * nx + i2, diff = grund[k] + dicke[k] - grund[k2] - dicke[k2];
          const tan = tanT + (tanN - tanT) * 0.5 * (feucht[k] + feucht[k2]);
          const erlaubt = tan * zelle * (di && dj ? Math.SQRT2 : 1);
          if (Math.abs(diff) <= erlaubt + 1e-6) continue;
          const von = diff > 0 ? k : k2, nach = diff > 0 ? k2 : k;
          const m = Math.min(dicke[von], (Math.abs(diff) - erlaubt) * 0.4);
          if (m <= 1e-7) continue;
          dicke[von] -= m; dicke[nach] += m;
          if (i < a0) a0 = i; if (i > a1) a1 = i; if (j < b0) b0 = j; if (j > b1) b1 = j;
          if (i2 < a0) a0 = i2; if (i2 > a1) a1 = i2; if (j2 > b1) b1 = j2;
        }
      }
    }
    if (a1 < 0) { schmutz = false; return; }
    si0 = Math.max(0, a0 - 1); si1 = Math.min(nx - 1, a1 + 1); sj0 = Math.max(0, b0 - 1); sj1 = Math.min(nz - 1, b1 + 1);
    api.version++;
  }

  api.schritt = function schritt(dt) {
    dt = clamp(numOr(dt, 0), 0, 0.25);
    rest += dt;
    let runden = 0;
    while (rest + 1e-9 >= takt) {
      rest -= takt;
      if (schmutz && runden < 3) { rutschen(false); if (schmutz) rutschen(true); runden++; }
    }
    // Feuchte trocknet langsam (Spielzeit); nur zweimal pro Sekunde über alles.
    trockRest += dt;
    if (trockRest >= 0.5) {
      const ab = trockRest * Math.max(0, numOr(api.zeitraffer, 1)) / trockenZeit;
      trockRest = 0;
      let geaendert = false;
      for (let k = 0; k < n; k++) if (feucht[k] > 0) { feucht[k] = Math.max(0, feucht[k] - ab); geaendert = true; }
      if (geaendert) api.version++;
    }
  };

  const index = (x, z) => {
    const i = Math.floor((x - x0) / zelle), j = Math.floor((z - z0) / zelle);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
  };
  function bilinear(x, z, f) {
    const fx = clamp((x - x0) / zelle - 0.5, 0, nx - 1), fz = clamp((z - z0) / zelle - 0.5, 0, nz - 1);
    const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(nz - 2, Math.floor(fz)), a = fx - i, b = fz - j, k = j * nx + i;
    return (f(k) * (1 - a) + f(k + 1) * a) * (1 - b) + (f(k + nx) * (1 - a) + f(k + nx + 1) * a) * b;
  }
  api.hoeheAn = (x, z) => bilinear(x, z, k => grund[k] + dicke[k]);
  api.dickeAn = (x, z) => { const k = index(x, z); return k < 0 ? 0 : dicke[k]; };
  api.feuchte = (x, z) => { const k = index(x, z); return k < 0 ? 0 : feucht[k]; };

  // Läuft über alle Zellen im Kreis und gibt Gewicht 1−(d/r)² an f(k, w) weiter.
  function kreis(x, z, r, f) {
    r = Math.max(r, zelle * 0.71);
    const i0 = Math.max(0, Math.floor((x - r - x0) / zelle)), i1 = Math.min(nx - 1, Math.floor((x + r - x0) / zelle));
    const j0 = Math.max(0, Math.floor((z - r - z0) / zelle)), j1 = Math.min(nz - 1, Math.floor((z + r - z0) / zelle));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + (i + 0.5) * zelle - x, dz = z0 + (j + 0.5) * zelle - z, q = (dx * dx + dz * dz) / (r * r);
      if (q < 1) f(j * nx + i, 1 - q);
    }
    if (i1 >= i0 && j1 >= j0) markiere(i0, i1, j0, j1);
  }

  /** Nimmt bis zu `liter` Sand im Radius weg (kegelförmig), gibt die genommene Menge zurück. */
  api.abtragen = function abtragen(x, z, radius, liter) {
    let will = numOr(liter, 0) / 1000, genommen = 0;
    for (let runde = 0; runde < 3 && will > 1e-9; runde++) {
      let summe = 0;
      kreis(x, z, radius, (k, w) => { if (dicke[k] > 0) summe += w; });
      if (summe <= 0) break;
      const proZelle = will / summe / flaeche;
      kreis(x, z, radius, (k, w) => {
        const m = Math.min(dicke[k], proZelle * w);
        dicke[k] -= m; genommen += m * flaeche; will -= m * flaeche;
      });
    }
    return genommen * 1000;
  };

  /** Schüttet `liter` Sand im Radius auf (Häufchen). Gibt die abgelegte Menge zurück (0 außerhalb). */
  api.auftragen = function auftragen(x, z, radius, liter) {
    const l = numOr(liter, 0) / 1000;
    if (l <= 0) return 0;
    let summe = 0;
    kreis(x, z, radius, (k, w) => { summe += w; });
    if (summe <= 0) return 0;
    kreis(x, z, radius, (k, w) => { dicke[k] += l * w / summe / flaeche; });
    return l * 1000;
  };

  /**
   * Gefäß von „von“ nach „nach“ durch den Sand ziehen. Die Rinne (Breite, Tiefe unter der Oberfläche am Start
   * oder bis opts.unterkante) wird ausgehoben; opts.anteil (0.4) geht in den Eimer (höchstens opts.maxLiter),
   * der Rest wird seitlich zum Wall. Rückgabe: Liter für den Eimer.
   */
  api.ziehen = function ziehen(vonX, vonZ, nachX, nachZ, breite, tiefe, o = {}) {
    const r = Math.max(zelle, numOr(breite, 0.25) / 2);
    const basis = Number.isFinite(o.unterkante) ? o.unterkante : api.hoeheAn(vonX, vonZ) - numOr(tiefe, 0.05);
    const dx = nachX - vonX, dz = nachZ - vonZ, len2 = dx * dx + dz * dz;
    const wr = r * 1.9, aussen = r + wr;
    const i0 = Math.max(0, Math.floor((Math.min(vonX, nachX) - aussen - x0) / zelle));
    const i1 = Math.min(nx - 1, Math.floor((Math.max(vonX, nachX) + aussen - x0) / zelle));
    const j0 = Math.max(0, Math.floor((Math.min(vonZ, nachZ) - aussen - z0) / zelle));
    const j1 = Math.min(nz - 1, Math.floor((Math.max(vonZ, nachZ) + aussen - z0) / zelle));
    if (i1 < i0 || j1 < j0) return 0;
    let aus = 0, wallSumme = 0;   // aus/eimer/wall in Zellhöhen (·flaeche = m³)
    const abstand = (i, j) => {
      const px = x0 + (i + 0.5) * zelle - vonX, pz = z0 + (j + 0.5) * zelle - vonZ;
      const t = len2 > 0 ? clamp((px * dx + pz * dz) / len2, 0, 1) : 0;
      return Math.hypot(px - t * dx, pz - t * dz);
    };
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = abstand(i, j), k = j * nx + i;
      if (d < r) {
        const ziel = basis + (r - Math.sqrt(r * r - d * d)) * 0.7;
        const m = Math.min(dicke[k], grund[k] + dicke[k] - ziel);
        if (m > 0) { dicke[k] -= m; aus += m; }
      } else if (d < aussen) wallSumme += 1 - Math.abs(d - r - wr * 0.4) / (wr * 0.6 + 1e-9);
    }
    const eimer = Math.min(aus * clamp(numOr(o.anteil, 0.4), 0, 1), numOr(o.maxLiter, Infinity) / 1000 / flaeche);
    let wall = aus - eimer;
    if (wall > 0 && wallSumme > 0) {
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const d = abstand(i, j);
        if (d < r || d >= aussen) continue;
        const w = Math.max(0, 1 - Math.abs(d - r - wr * 0.4) / (wr * 0.6 + 1e-9));
        dicke[j * nx + i] += wall * w / wallSumme;
      }
      wall = 0;
    }
    if (wall > 0) api.auftragen(vonX, vonZ, r, wall * flaeche * 1000);   // kein Platz am Rand: zurück an den Start
    markiere(i0, i1, j0, j1);
    return eimer * flaeche * 1000;
  };

  /** Macht Sand nass (Wasser zieht in die Poren). Gibt die aufgenommenen Liter zurück (0, wo kein Sand liegt). */
  api.befeuchten = function befeuchten(x, z, radius, liter) {
    let aufgenommen = 0;
    const l = numOr(liter, 0) / 1000;
    if (l <= 0) return 0;
    let summe = 0;
    kreis(x, z, radius, (k, w) => { if (dicke[k] > 0.01) summe += w; });
    if (summe <= 0) return 0;
    kreis(x, z, radius, (k, w) => {
      if (dicke[k] <= 0.01) return;
      const poren = Math.min(dicke[k], 0.1) * flaeche * 0.3, teil = l * w / summe;
      feucht[k] = Math.min(1, feucht[k] + teil / poren);
      aufgenommen += teil;
    });
    return aufgenommen * 1000;
  };

  api.gesamtLiter = () => { let s = 0; for (let k = 0; k < n; k++) s += dicke[k]; return s * flaeche * 1000; };
  api.raster = { nx, nz, zelle, x0, z0, grund, dicke, feuchte: feucht };
  Object.defineProperty(api, 'ruht', { get: () => !schmutz });
  api.dispose = () => { schmutz = false; };
  return api;
}
