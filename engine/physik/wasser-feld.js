/**
 * @modul    wasser-feld
 * @zweck    Flaches Wasser auf einem Raster (virtuelle Rohre): fließt bergab, sammelt sich in Senken, verdunstet und versickert, Nässe trocknet nach
 * @api      createWasserFeld({breite,tiefe,zelle,boden,mitte,takt,filmMm,reibung,verdunstung,naesseMinuten,versickerungFaktor}) -> {schritt(dt),wasserHinzu(x,z,liter),wasserEntziehen(x,z,radius,liter),hoeheAn(x,z),tiefeAn(x,z),naesseAn(x,z),bodenAktualisieren(),gesamtLiter(),bilanz(),raster,verdunstung,zeitraffer,dispose()}
 * @beispiel
 *   import { createWasserFeld } from '../../engine/physik/wasser-feld.js';
 *   const feld = createWasserFeld({ breite: 10, tiefe: 10, zelle: 0.1, boden: (x, z) => 0.02 * Math.sin(x) });
 *   feld.wasserHinzu(1, 2, 8);           // Eimer auskippen
 *   feld.zeitraffer = 120;               // 1 h Verdunstung in 30 s
 *   feld.schritt(1 / 60);
 * @tags     physik, wasser, pfuetze, flachwasser, verdunstung, versickerung
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Einheiten: Meter, Liter, Sekunden. Ursprung des Rasters = mitte (Zellmitten bei x0 + (i+0.5)·zelle).
 * Ränder sind geschlossen (Wanne). Wasser dünner als filmMm bleibt als Haftfilm liegen und fließt nicht –
 * so endet eine Pfütze bei ~1–2 mm statt unendlich dünn. Fluss in Echtzeit, Verdunstung/Versickerung/Nässe
 * laufen mal `zeitraffer`. Unterschritte nach Wellengeschwindigkeit halten das Verfahren stabil.
 */
import { clamp, numOr } from '../core/math.js';

const G = 9.81;

export function createWasserFeld(opts = {}) {
  const zelle = numOr(opts.zelle, 0.1);
  const nx = Math.max(2, Math.round(numOr(opts.breite, 10) / zelle));
  const nz = Math.max(2, Math.round(numOr(opts.tiefe, 10) / zelle));
  const x0 = numOr(opts.mitte?.x, 0) - nx * zelle / 2, z0 = numOr(opts.mitte?.z, 0) - nz * zelle / 2;
  const n = nx * nz, flaeche = zelle * zelle;
  const takt = 1 / numOr(opts.takt, 30);
  const film = numOr(opts.filmMm, 1.5) / 1000;
  const reibung = numOr(opts.reibung, 1.6);
  const naesseZeit = numOr(opts.naesseMinuten, 30) * 60;
  const verdunstung = {
    mmProStunde: numOr(opts.verdunstung?.mmProStunde, 0.5),
    versickerungMmProStunde: numOr(opts.verdunstung?.versickerungMmProStunde, 1.0),
  };
  const boden = new Float32Array(n), tiefe = new Float64Array(n), naesse = new Float32Array(n);
  const sick = new Float32Array(n).fill(1);
  const fR = new Float64Array(n), fL = new Float64Array(n), fU = new Float64Array(n), fO = new Float64Array(n);
  let rest = 0, verdunstet = 0, versickert = 0, hinzu = 0, entzogen = 0, nassAktiv = false;

  const api = { zeitraffer: 1, verdunstung };

  function bodenAktualisieren() {
    const b = opts.boden, f = opts.versickerungFaktor;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * zelle, z = z0 + (j + 0.5) * zelle, k = j * nx + i;
      boden[k] = typeof b === 'function' ? numOr(b(x, z), 0) : numOr(b, 0);
      if (typeof f === 'function') sick[k] = Math.max(0, numOr(f(x, z), 1));
    }
  }
  bodenAktualisieren();

  const zelleVon = (x, z) => {
    const i = Math.floor((x - x0) / zelle), j = Math.floor((z - z0) / zelle);
    return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i;
  };

  // Ein Unterschritt des Rohrmodells: erst alle Abflüsse, dann Volumen verschieben.
  function fliessen(h) {
    const k1 = h * G * zelle, daempf = Math.exp(-reibung * h);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, d = tiefe[k];
      if (d <= film) { fR[k] = fL[k] = fU[k] = fO[k] = 0; continue; }
      const H = boden[k] + d;
      let r = i < nx - 1 ? Math.max(0, fR[k] * daempf + k1 * (H - boden[k + 1] - tiefe[k + 1])) : 0;
      let l = i > 0 ? Math.max(0, fL[k] * daempf + k1 * (H - boden[k - 1] - tiefe[k - 1])) : 0;
      let u = j < nz - 1 ? Math.max(0, fU[k] * daempf + k1 * (H - boden[k + nx] - tiefe[k + nx])) : 0;
      let o = j > 0 ? Math.max(0, fO[k] * daempf + k1 * (H - boden[k - nx] - tiefe[k - nx])) : 0;
      const summe = (r + l + u + o) * h, frei = (d - film) * flaeche;
      if (summe > frei) { const s = frei / summe; r *= s; l *= s; u *= s; o *= s; }
      fR[k] = r; fL[k] = l; fU[k] = u; fO[k] = o;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      let rein = 0;
      if (i > 0) rein += fR[k - 1];
      if (i < nx - 1) rein += fL[k + 1];
      if (j > 0) rein += fU[k - nx];
      if (j < nz - 1) rein += fO[k + nx];
      const raus = fR[k] + fL[k] + fU[k] + fO[k];
      if (rein || raus) tiefe[k] = Math.max(0, tiefe[k] + (rein - raus) * h / flaeche);
    }
  }

  // Verdunstung, Versickerung und nachtrocknende Nässe (Spielzeit = dt · zeitraffer).
  function trocknen(dt) {
    const t = dt * Math.max(0, numOr(api.zeitraffer, 1));
    const verd = verdunstung.mmProStunde / 1000 / 3600 * t, vers = verdunstung.versickerungMmProStunde / 1000 / 3600 * t;
    const nTrock = t / naesseZeit;
    let nochNass = false;
    for (let k = 0; k < n; k++) {
      const d = tiefe[k];
      if (d > 0) {
        const a = Math.min(d, verd), b = Math.min(d - a, vers * sick[k]);
        tiefe[k] = d - a - b; verdunstet += a * flaeche; versickert += b * flaeche;
        if (tiefe[k] < 1e-7) { verdunstet += tiefe[k] * flaeche; tiefe[k] = 0; }
        naesse[k] = Math.max(naesse[k], Math.min(1, tiefe[k] / 0.0004 + 0.6));
        nochNass = true;
      } else if (naesse[k] > 0) { naesse[k] = Math.max(0, naesse[k] - nTrock); nochNass = true; }
    }
    nassAktiv = nochNass;
  }

  api.schritt = function schritt(dt) {
    rest += clamp(numOr(dt, 0), 0, 0.25);
    while (rest + 1e-9 >= takt) {
      rest -= takt;
      if (!nassAktiv) continue;
      let dMax = 0;
      for (let k = 0; k < n; k++) if (tiefe[k] > dMax) dMax = tiefe[k];
      const teile = Math.min(16, Math.max(1, Math.ceil(takt * Math.sqrt(G * dMax) / (0.35 * zelle))));
      for (let s = 0; s < teile; s++) fliessen(takt / teile);
      trocknen(takt);
    }
  };

  api.wasserHinzu = function wasserHinzu(x, z, liter) {
    const k = zelleVon(x, z), l = numOr(liter, 0);
    if (k < 0 || l <= 0) return 0;
    tiefe[k] += l / 1000 / flaeche; hinzu += l / 1000; nassAktiv = true;
    return l;
  };

  /** Nimmt bis zu `liter` aus Zellen im Radius (anteilig nach Tiefe), gibt die genommene Menge zurück. */
  api.wasserEntziehen = function wasserEntziehen(x, z, radius, liter) {
    const r = Math.max(numOr(radius, 0), zelle * 0.5), will = numOr(liter, 0) / 1000;
    if (will <= 0) return 0;
    const i0 = Math.max(0, Math.floor((x - r - x0) / zelle)), i1 = Math.min(nx - 1, Math.floor((x + r - x0) / zelle));
    const j0 = Math.max(0, Math.floor((z - r - z0) / zelle)), j1 = Math.min(nz - 1, Math.floor((z + r - z0) / zelle));
    let vorrat = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + (i + 0.5) * zelle - x, dz = z0 + (j + 0.5) * zelle - z;
      if (dx * dx + dz * dz <= r * r) vorrat += tiefe[j * nx + i] * flaeche;
    }
    if (vorrat <= 0) return 0;
    const anteil = Math.min(1, will / vorrat);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = x0 + (i + 0.5) * zelle - x, dz = z0 + (j + 0.5) * zelle - z;
      if (dx * dx + dz * dz <= r * r) tiefe[j * nx + i] *= 1 - anteil;
    }
    const genommen = vorrat * anteil;
    entzogen += genommen;
    return genommen * 1000;
  };

  // Bilinear zwischen den Zellmitten, damit Eimer und Partikel keine Treppen sehen.
  function bilinear(x, z, f) {
    const fx = clamp((x - x0) / zelle - 0.5, 0, nx - 1), fz = clamp((z - z0) / zelle - 0.5, 0, nz - 1);
    const i = Math.min(nx - 2, Math.floor(fx)), j = Math.min(nz - 2, Math.floor(fz)), a = fx - i, b = fz - j;
    const k = j * nx + i;
    return (f(k) * (1 - a) + f(k + 1) * a) * (1 - b) + (f(k + nx) * (1 - a) + f(k + nx + 1) * a) * b;
  }
  api.hoeheAn = (x, z) => bilinear(x, z, k => boden[k] + tiefe[k]);
  api.tiefeAn = (x, z) => { const k = zelleVon(x, z); return k < 0 ? 0 : tiefe[k]; };
  api.naesseAn = (x, z) => { const k = zelleVon(x, z); return k < 0 ? 0 : naesse[k]; };
  api.bodenAktualisieren = () => { bodenAktualisieren(); nassAktiv = true; };
  api.gesamtLiter = () => { let s = 0; for (let k = 0; k < n; k++) s += tiefe[k]; return s * flaeche * 1000; };
  /** Literbilanz: hinzu − entzogen − verdunstet − versickert = gesamt. */
  api.bilanz = () => ({ hinzu: hinzu * 1000, entzogen: entzogen * 1000, verdunstet: verdunstet * 1000, versickert: versickert * 1000, gesamt: api.gesamtLiter() });
  api.raster = { nx, nz, zelle, x0, z0, boden, tiefe, naesse };
  Object.defineProperty(api, 'aktiv', { get: () => nassAktiv });
  api.dispose = () => { nassAktiv = false; };
  return api;
}
