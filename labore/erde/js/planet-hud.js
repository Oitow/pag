/**
 * @modul    planet-hud
 * @zweck    Info-Text gedrosselt schreiben: Text nur ein paar Mal pro Sekunde bauen und nur bei Änderung ins DOM (spart Müll + Layout je Bild)
 * @api      createHudTakt({el, hz}) -> {bild(jetztMs, bauText, an), sofort()}
 * @version  1.0.0
 * @three    nein
 */
export function createHudTakt({ el, hz = 4 } = {}) {
  const abstand = 1000 / hz;
  let zuletzt = -Infinity, alt = null;
  return {
    /** Jedes Bild aufrufen. bauText() läuft höchstens `hz`-mal pro Sekunde; an=false → nichts tun (Info aus). */
    bild(jetzt, bauText, an = true) {
      if (!an || jetzt - zuletzt < abstand) return false;
      zuletzt = jetzt;
      const text = bauText();
      if (text === alt) return false;
      alt = text;
      el.textContent = text;
      return true;
    },
    /** Nächstes bild() schreibt sicher (z. B. nach Umschalten der Info-Größe). */
    sofort() { zuletzt = -Infinity; },
  };
}
