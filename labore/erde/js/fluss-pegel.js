// Flusspegel + Furt-Regeln – reine Logik ohne THREE.
// Regen füllt einen Einzugsspeicher, der Fluss folgt ihm verzögert (steigt über Stunden) und sinkt danach langsam.
// Furt: Mensch = 1.8 m. Knietief (≤ 0.5 m) gehbar, hüfttief langsam + Abdrift, ab ~1.1 m bei Strömung nicht gehbar.
// Alle Zeiten in Spielstunden.

const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const glatt = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Pegel: update(dtStunden, regen 0…1); anstieg = m über Normalpegel (0…maxAnstieg). */
export function createFlussPegel({ speicherStunden = 6, maxAnstieg = 1.2 } = {}) {
  let speicher = 0;   // 0…1: Wasser im Einzugsgebiet
  let pegel = 0;      // 0…1: Anteil von maxAnstieg
  function schritt(h, regen) {
    speicher = klemme(speicher + regen * h * 0.35 - speicher * h / speicherStunden * 0.5, 0, 1);
    pegel = klemme(pegel + (speicher - pegel) * Math.min(1, h / speicherStunden), 0, 1);
  }
  return {
    update(dtStunden, regen = 0) {
      let rest = Math.max(0, +dtStunden || 0);
      const r = klemme(+regen || 0, 0, 1);
      while (rest > 1e-9) { const h = Math.min(rest, 0.25); schritt(h, r); rest -= h; }
    },
    get anstieg() { return pegel * maxAnstieg; },
    zustand() { return { speicher, pegel }; },
    lade(z) { if (!z) return; speicher = klemme(+z.speicher || 0, 0, 1); pegel = klemme(+z.pegel || 0, 0, 1); },
  };
}

/** Furt-Regeln für Wassertiefe (m über Boden) und Strömung 0…1. */
export function furt({ tiefe = 0, stroemung = 0 } = {}) {
  const t = Math.max(0, tiefe), s = klemme(stroemung, 0, 1);
  if (t < 0.02) return { gehbar: true, nass: 0, tempo: 1, abdrift: 0, gefahr: 0 };
  const gehbar = t < 1.1 || (t < 1.5 && s < 0.25);   // ab Brusthöhe nur bei schwacher Strömung
  const tempo = klemme(1 - 0.65 * glatt(0.2, 1.1, t) - 0.2 * s * glatt(0.3, 1.1, t), 0.1, 1);
  const abdrift = 1.8 * s * glatt(0.2, 1.1, t);
  const gefahr = klemme(glatt(0.5, 1.3, t) * (0.2 + 0.8 * s) + (gehbar ? 0 : 0.3), 0, 1);
  return { gehbar, nass: glatt(0, 1.2, t), tempo, abdrift, gefahr };
}
