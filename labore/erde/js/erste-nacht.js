// Kleine Probe für den bestehenden Überlebens-Loop. Wärme und Sonne bleiben Weltzustand;
// der Warteschalter ändert nur die Uhrgeschwindigkeit, niemals Inventar oder Lebenswerte.
export const NACHT_TEMPO = 90;
const HORIZONT = 0.02;
const BEI_FEUR = 12;
const WARTELIMIT_H = 28;
const warm = ({ gehen, tot, feuer }) => gehen && !tot && feuer >= BEI_FEUR;

export function createErsteNacht() {
  let status = 'offen', dunkel = false, wartet = false, seit = 0;
  function warte(lage) {
    if (status !== 'offen' || !warm(lage)) return false;
    seit = lage.zeit;
    wartet = true;
    return true;
  }
  function stop() { wartet = false; }
  function bild(lage) {
    if (status !== 'offen') return status;
    if (lage.tot) { status = 'gescheitert'; stop(); return status; }
    const geschuetzt = warm(lage);
    if (wartet && (!geschuetzt || lage.zeit - seit >= WARTELIMIT_H)) stop();
    if (geschuetzt && lage.sonne <= -HORIZONT) dunkel = true;
    if (geschuetzt && dunkel && lage.sonne >= HORIZONT) { status = 'geschafft'; stop(); }
    return status;
  }
  return { warte, stop, bild, get status() { return status; }, get wartet() { return wartet; } };
}
