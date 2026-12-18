// Ersatz-Simulation für die Zauberwerkstatt: kleines Raster mit Boden, Sand, Wasser, Eis, Feuer und Brennstoff.
// Erfüllt die Simulations-Schnittstelle aus engine/gameplay/runen-welt.js (Vertrag „Physik-Kern“ in docs/plaene/SCHWARM-1812.md),
// damit später der echte engine/physik/-Kern (createWasserFeld + createSandFeld) eingesteckt werden kann.
// Bewusst einfach: Wasser gleicht Höhen aus (Fluss zu Nachbarn), Sand rutscht über den Schüttwinkel (nass steiler),
// Feuer brennt Brennstoff ab und springt über, Wasser löscht, Frost macht aus Wasser Eis (zählt dann als fester Boden).
import { rng } from '../../../engine/core/rng.js';

export function createErsatzSimulation({ breite = 28, tiefe = 28, zelle = 0.5, boden = () => 0, sand = () => 0, brennstoff = () => 0, wasserSpiegel = null, seed = 1 } = {}) {
  const nx = Math.round(breite / zelle), nz = Math.round(tiefe / zelle), n = nx * nz, x0 = -breite / 2, z0 = -tiefe / 2, fl = zelle * zelle;
  const B = new Float32Array(n), S = new Float32Array(n), W = new Float32Array(n), E = new Float32Array(n);
  const F = new Float32Array(n), K = new Float32Array(n), N = new Float32Array(n), V = new Float32Array(n), D = new Float32Array(n);
  const zuf = rng(seed);
  const cx = (i) => x0 + ((i % nx) + 0.5) * zelle, cz = (i) => z0 + (Math.floor(i / nx) + 0.5) * zelle;
  for (let i = 0; i < n; i++) {
    const x = cx(i), z = cz(i);
    B[i] = boden(x, z); S[i] = Math.max(0, sand(x, z)); K[i] = Math.max(0, Math.min(1, brennstoff(x, z)));
    if (wasserSpiegel != null) { const t = wasserSpiegel(x, z) - B[i] - S[i]; if (t > 0) { W[i] = t; N[i] = 1; } }
  }
  const zelleVon = (x, z) => {
    const ix = Math.floor((x - x0) / zelle), iz = Math.floor((z - z0) / zelle);
    return ix < 0 || iz < 0 || ix >= nx || iz >= nz ? -1 : iz * nx + ix;
  };
  /** Ruft fn(i, gewicht 0…1) für alle Zellen im Kreis (mindestens die Mittelzelle). */
  function kreis(x, z, r, fn) {
    const rr = Math.max(r, zelle * 0.5), a = Math.floor((x - rr - x0) / zelle), b = Math.floor((x + rr - x0) / zelle);
    const c = Math.floor((z - rr - z0) / zelle), d = Math.floor((z + rr - z0) / zelle);
    let treffer = 0;
    for (let iz = Math.max(0, c); iz <= Math.min(nz - 1, d); iz++) for (let ix = Math.max(0, a); ix <= Math.min(nx - 1, b); ix++) {
      const i = iz * nx + ix, dist = Math.hypot(cx(i) - x, cz(i) - z);
      if (dist <= rr) { fn(i, 1 - dist / (rr + zelle * 0.5)); treffer++; }
    }
    if (!treffer) { const i = zelleVon(x, z); if (i >= 0) fn(i, 1); }
  }
  const fest = (i) => B[i] + S[i] + E[i];
  const impulse = [];
  let stand = 0;

  function wasserHinzu(x, z, liter) {
    const i0 = zelleVon(x, z); if (i0 < 0 || liter <= 0) return;
    const m3 = liter / 1000, ix = i0 % nx, iz = Math.floor(i0 / nx);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const jx = ix + dx, jz = iz + dz; if (jx < 0 || jz < 0 || jx >= nx || jz >= nz) continue;
      const j = jz * nx + jx, g = dx === 0 && dz === 0 ? 0.4 : dx === 0 || dz === 0 ? 0.1 : 0.05;
      W[j] += (m3 * g) / fl; F[j] = 0; N[j] = 1;
    }
    stand++;
  }
  function entziehe(arr, x, z, r, liter, nurFrei) {
    const zellen = []; let summe = 0;
    kreis(x, z, r, (i, g) => { if (arr[i] > 0 && !(nurFrei && E[i] > 0.02)) { zellen.push([i, g]); summe += arr[i] * g; } });
    if (summe <= 0 || liter <= 0) return 0;
    const ziel = liter / 1000 / fl, k = Math.min(1, ziel / summe);
    let weg = 0;
    for (const [i, g] of zellen) { const d = arr[i] * g * k; arr[i] -= d; weg += d; }
    stand++;
    return weg * fl * 1000;
  }
  function auftragen(x, z, r, liter) {
    if (liter <= 0) return;
    const zellen = []; let summe = 0;
    kreis(x, z, r, (i, g) => { const w = g * g + 0.05; zellen.push([i, w]); summe += w; });
    const m = liter / 1000 / fl;
    for (const [i, w] of zellen) S[i] += (m * w) / summe;
    stand++;
  }

  function wasserFluss() {
    D.fill(0);
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const i = iz * nx + ix, hi = fest(i) + W[i];
      for (const j of [ix + 1 < nx ? i + 1 : -1, iz + 1 < nz ? i + nx : -1]) {
        if (j < 0) continue;
        const dh = hi - fest(j) - W[j];
        if (dh > 0) { const q = Math.min(dh * 0.24, W[i] * 0.24); D[i] -= q; D[j] += q; }
        else if (dh < 0) { const q = Math.min(-dh * 0.24, W[j] * 0.24); D[j] -= q; D[i] += q; }
      }
    }
    for (let i = 0; i < n; i++) { W[i] = Math.max(0, W[i] + D[i]); if (W[i] < 1e-5) W[i] = 0; }
  }
  function sandRutschen() {
    for (let iz = 0; iz < nz; iz++) for (let ix = 0; ix < nx; ix++) {
      const i = iz * nx + ix;
      for (const j of [ix + 1 < nx ? i + 1 : -1, iz + 1 < nz ? i + nx : -1]) {
        if (j < 0) continue;
        const grenze = zelle * ((N[i] + N[j]) * 0.5 > 0.5 ? 1.1 : 0.7), dh = B[i] + S[i] - B[j] - S[j];
        if (dh > grenze && S[i] > 0 && E[i] < 0.02) { const m = Math.min(S[i], (dh - grenze) * 0.25); S[i] -= m; S[j] += m; }
        else if (-dh > grenze && S[j] > 0 && E[j] < 0.02) { const m = Math.min(S[j], (-dh - grenze) * 0.25); S[j] -= m; S[i] += m; }
      }
    }
  }
  function feuer(dt) {
    for (let i = 0; i < n; i++) {
      if (W[i] > 0.004) N[i] = 1; else if (N[i] > 0) N[i] = Math.max(0, N[i] - dt / 90);
      if (F[i] <= 0) continue;
      if (W[i] > 0.01 || E[i] > 0.02) { F[i] = 0; continue; }
      F[i] -= dt;
      if (K[i] > 0.02) { const b = Math.min(K[i], dt * 0.12); K[i] -= b; V[i] = Math.min(1, V[i] + b * 2.5); F[i] = Math.max(F[i], 0.6); }
      else V[i] = Math.min(1, V[i] + dt * 0.1);
      if (K[i] > 0.05 && zuf() < dt * 1.2) {        // Überspringen auf trockenen Brennstoff
        const ix = i % nx, iz = Math.floor(i / nx), r = Math.floor(zuf() * 4);
        const jx = ix + [1, -1, 0, 0][r], jz = iz + [0, 0, 1, -1][r];
        if (jx >= 0 && jz >= 0 && jx < nx && jz < nz) { const j = jz * nx + jx; if (K[j] > 0.15 && W[j] < 0.004 && N[j] < 0.3 && F[j] <= 0) F[j] = 1.5 + K[j] * 4; }
      }
    }
  }

  let rest = 0;
  return {
    nx, nz, zelle, x0, z0, B, S, W, E, F, K, N, V, impulse,
    get stand() { return stand; },
    zelleVon, mitteX: cx, mitteZ: cz,
    schritt(dt) {
      rest += Math.min(dt, 0.1);
      let k = 0;
      while (rest >= 1 / 60 && k++ < 4) { rest -= 1 / 60; wasserFluss(); wasserFluss(); sandRutschen(); feuer(1 / 60); }
      stand++;
    },
    // --- Vertrag ---
    wasserHinzu,
    wasserEntziehen: (x, z, r, liter) => entziehe(W, x, z, r, liter, true),
    abtragen: (x, z, r, liter) => entziehe(S, x, z, r, liter, true),
    auftragen,
    impuls(x, y, z, r, kraft) { impulse.push({ x, y, z, r, kraft }); },
    entzuenden(x, z, r) { let c = 0; kreis(x, z, r, (i) => { if (W[i] < 0.01 && E[i] < 0.02) { F[i] = Math.max(F[i], 2.5 + K[i] * 6); c++; } }); return c; },
    // --- optional (Wunsch an den Physik-Kern) ---
    frieren(x, z, r) { let c = 0; kreis(x, z, r, (i) => { if (W[i] > 0.005) { E[i] += W[i]; W[i] = 0; F[i] = 0; c++; } }); if (c) stand++; return c * fl; },
    tauen(x, z, r) { let c = 0; kreis(x, z, r, (i) => { if (E[i] > 0) { W[i] += E[i]; E[i] = 0; c++; } }); if (c) stand++; return c * fl; },
    loeschen(x, z, r) { kreis(x, z, r, (i) => { F[i] = 0; N[i] = Math.max(N[i], 0.6); }); },
    tiefeAn: (x, z) => { const i = zelleVon(x, z); return i < 0 ? 0 : W[i]; },
    eisAn: (x, z) => { const i = zelleVon(x, z); return i < 0 ? 0 : E[i]; },
    brenntAn: (x, z) => { const i = zelleVon(x, z); return i >= 0 && F[i] > 0; },
    festHoehe: (x, z) => { const i = zelleVon(x, z); return i < 0 ? 0 : fest(i); },
    bodenHoehe: (x, z) => { const i = zelleVon(x, z); return i < 0 ? 0 : fest(i) + W[i]; },
    gesamtLiter: () => { let s = 0; for (let i = 0; i < n; i++) s += W[i] + E[i]; return s * fl * 1000; },
    sandLiter: () => { let s = 0; for (let i = 0; i < n; i++) s += S[i]; return s * fl * 1000; },
  };
}
