// Nacht und Licht – reine Regeln (ohne THREE), gemeinsam für Nachtwesen, Fackel, Steinwächter und Kampf.
// Plan: docs/plaene/NACHT-GEGNER.md (Verträge §3). Test: tests/erde-nacht-regeln.test.mjs
//
// dunkelheit(sDot)   sDot = Sonnenrichtung · Ortsnormale (= sin Sonnenhöhe). 0 = Tag, 1 = tiefe Nacht.
//                    Sonne ≥ +2° → 0, ≤ −8° → 1, dazwischen weich (Dämmerung).
// istNacht(welt)     true ab NACHT_AB (≈ Sonne −3°); liest welt.zw.sonne und welt.oben.
// hellAn(p, quellen) 0…1: wie hell ein Punkt durch Lichtquellen ist. quellen = [{ x, y, z, r }] absolut in m.
//                    Bis 0,6·r voll (1), dann weich bis r (0). Mehrere Quellen: die hellste zählt.
// randPunkt(...)     nächster Punkt knapp außerhalb aller Lichtkreise (für Wesen, die am Lichtrand lauern).

export const NACHT_AB = 0.6;
export const LICHT_VOLL = 0.6;   // Anteil von r, bis zu dem eine Quelle voll schützt

const S_TAG = Math.sin(2 * Math.PI / 180), S_NACHT = Math.sin(-8 * Math.PI / 180);
const glatt = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

export function dunkelheit(sDot) {
  return glatt((S_TAG - sDot) / (S_TAG - S_NACHT));
}

export function istNacht(welt) {
  const s = welt?.zw?.sonne, o = welt?.oben;
  return s && o ? dunkelheit(s.x * o.x + s.y * o.y + s.z * o.z) >= NACHT_AB : false;
}

export function hellAn(p, quellen) {
  let best = 0;
  if (!quellen) return 0;
  for (let i = 0; i < quellen.length; i++) {
    const q = quellen[i];
    const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= q.r) continue;
    const w = d <= LICHT_VOLL * q.r ? 1 : glatt(1 - (d - LICHT_VOLL * q.r) / ((1 - LICHT_VOLL) * q.r));
    if (w > best) best = w;
  }
  return best;
}

/** Schiebt p radial aus jedem Lichtkreis heraus, in dem er liegt (abstand = Extra-Meter hinter r). Ändert und gibt p zurück. */
export function randPunkt(p, quellen, abstand = 1.5) {
  if (!quellen) return p;
  for (let runde = 0; runde < 3; runde++) {
    let bewegt = false;
    for (const q of quellen) {
      const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz), soll = q.r + abstand;
      if (d >= soll) continue;
      const f = d > 1e-6 ? soll / d : 0;
      if (f === 0) { p.x = q.x + soll; continue; }
      p.x = q.x + dx * f; p.y = q.y + dy * f; p.z = q.z + dz * f; bewegt = true;
    }
    if (!bewegt) break;
  }
  return p;
}
