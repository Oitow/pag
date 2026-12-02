// Wildgrund-Leistung: Bildrate-Ziel mit automatischer Auflösung („Auto-Auflösung“) und erkanntem Bildschirm-Takt.
// Die Automatik selbst ist engine/render/qualitaet.js (Hysterese, kein Hin-und-her); hier nur: Stufen = Pixelverhältnisse,
// Takt erkennen (60/90/120/144 Hz …) und das Ergebnis auf den Renderer anwenden.
// Ziel „max“ = so schnell wie der Bildschirm kann: am Anschlag wird die Auflösung vorsichtig erhöht, bei Einbruch gesenkt.
import { createQualitaet } from '../../../engine/render/qualitaet.js';

export const ZIELE = ['aus', 30, 60, 90, 120, 'max'];
const TAKTE = [60, 72, 90, 120, 144, 165, 240];
export const MIN_PIXEL = 0.6;   // kleinste Auflösung (× CSS-Pixel); darunter wird es zu matschig

/** Bildschirm-Takt aus Bildabständen (ms): schnellstes Zehntel, auf übliche Takte gerundet. Reine Logik. */
export function erkenneTakt(abstaende) {
  const ok = abstaende.filter((a) => a > 2 && a < 100);
  if (ok.length < 30) return 60;
  ok.sort((a, b) => a - b);
  const hz = 1000 / ok[Math.floor(ok.length * 0.1)];
  let best = 60;
  for (const t of TAKTE) if (hz >= t * 0.92) best = t;
  return best;
}

/** Auflösungsstufen (Pixelverhältnis) von max in ~12-%-Schritten bis min. Stufe 0 = schärfste. Reine Logik. */
export function aufloesungsStufen(max, min = MIN_PIXEL) {
  if (!(max > min)) return [{ pixel: +max.toFixed(3) }];
  const st = [];
  for (let p = max; p > min * 1.06; p /= 1.12) st.push({ pixel: +p.toFixed(3) });
  st.push({ pixel: min });
  return st;
}

/** renderer = THREE.WebGLRenderer; dpr = Geräte-Pixelverhältnis; ziel = Eintrag aus ZIELE. */
export function createAutoAufloesung({ renderer, dpr = globalThis.devicePixelRatio || 1, ziel = 'max', min = MIN_PIXEL } = {}) {
  let maxPixel = Math.min(dpr, 1.5), takt = 60, q = null, pause = false, pixel = 0;
  const abst = [];
  let abstI = 0, taktUhr = 0, warm = 0;

  const zielHz = () => (ziel === 'max' ? takt : Math.min(+ziel, takt));
  function wende(p) {
    if (Math.abs(p - pixel) < 1e-3) return;
    pixel = p;
    renderer.setPixelRatio(p);   // setzt die Zeichenfläche neu (setSize mit gleicher CSS-Größe)
  }
  function neu() {
    const stufen = aufloesungsStufen(maxPixel, Math.min(min, maxPixel));
    // möglichst bei der jetzigen Schärfe weitermachen (kein Sprung beim Umschalten)
    let start = 0;
    if (pixel) for (let i = 0; i < stufen.length; i++) if (stufen[i].pixel >= pixel - 1e-3) start = i;
    const amAnschlag = zielHz() >= takt * 0.97;
    q = createQualitaet({ ziel: 1 / zielHz(), stufen, start, schlechtNach: 1.2, besserNach: 3,
      schlechtAb: amAnschlag ? 1.12 : 1.1, besserAb: amAnschlag ? 1.04 : 0.8 });
    if (ziel === 'aus' || pause) q.fest(true);
    wende(ziel === 'aus' || pause ? maxPixel : q.stufe.pixel);
  }

  return {
    get pixel() { return pixel; },
    get takt() { return takt; },
    get ziel() { return ziel; },
    get maxPixel() { return maxPixel; },
    /** Grafik-Regler „Auflösung“ = schärfste erlaubte Stufe (wird auf das Geräte-Pixelverhältnis begrenzt). */
    setzeMax(p) {
      const m = Math.max(0.3, Math.min(dpr, p));
      if (q && Math.abs(m - maxPixel) < 1e-3) return;   // andere Regler geändert: Automatik läuft weiter
      maxPixel = m; pixel = 0; neu();
    },
    setzeZiel(z) { ziel = ZIELE.includes(z) ? z : 'max'; neu(); },
    /** Für Messfahrten: Automatik anhalten und feste, schärfste Auflösung (vergleichbar). */
    pausiere(an) { pause = !!an; neu(); },
    /** Jedes Bild mit der echten Bildzeit (ms); 0 = nicht werten (z. B. solange die Welt noch lädt). */
    bild(dtMs) {
      if (dtMs > 0 && dtMs < 200) { abst[abstI] = dtMs; abstI = (abstI + 1) % 240; }
      taktUhr += dtMs;
      if (taktUhr > 2000) {   // Takt nur nach oben korrigieren (schwere Bilder verfälschen sonst)
        taktUhr = 0;
        const t = erkenneTakt(abst);
        if (t > takt) { takt = t; neu(); }
      }
      if (!q || pause || ziel === 'aus') return;
      if (warm < 3000) { warm += dtMs; return; }   // erste Sekunden nach dem Laden ruckeln (Kacheln, Shader) – nicht werten
      const s = q.update(dtMs / 1000);
      if (s) wende(s.pixel);
    },
    text() {
      const p = pixel.toFixed(2).replace(/0$/, '') + '×';
      if (ziel === 'aus') return `fest ${p}`;
      return `Auto ${zielHz()} · ${p}`;
    },
  };
}
