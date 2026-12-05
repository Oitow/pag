// Gemeinsame Bestandsstruktur für Nahbäume und Fernwald. Weltmeter halten sie über Kachelgrenzen zusammen.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function waldDeckung(x, y, z) {
  const muster = Math.sin(x * 0.045 - y * 0.061 + z * 0.035)
    + 0.65 * Math.sin(x * 0.093 + y * 0.042 - z * 0.085)
    + 0.30 * Math.sin(x * 0.14 - y * 0.17 - z * 0.053);
  const t = clamp((muster + 0.72) / 1.65, 0, 1);
  return 0.10 + 0.68 * t * t * (3 - 2 * t);
}

// Derselbe Baum wechselt beim Entfernen später und beim Annähern früher zurück.
// Die Schwellen streuen pro Baum und wachsen mit seiner projizierten Größe.
export function waldStufe(abstand, hoehe, zufall, grenzen, bisher, detail) {
  const groesse = clamp(Math.sqrt(hoehe / 18), 0.70, 2.45);
  const faktor = groesse * (0.90 + 0.20 * zufall) * detail;
  const ab = abstand / faktor;
  let stufe = 0;
  for (; stufe < grenzen.length; stufe++) {
    const hysterese = bisher < 0 ? 1 : bisher <= stufe ? 1.12 : 0.88;
    if (ab <= grenzen[stufe] * hysterese) break;
  }
  return stufe;
}

// Gleiches Fenster wie beim Einblenden der Fernwald-Punkte, mit leicht versetzten Baumgrenzen.
export const WALD_UEBERGANG = 270;
export const waldAusblendMitte = (zufall) => WALD_UEBERGANG + 12 + zufall * 25;

// Ferne Silhouetten sind repräsentativ, nicht die Standorte der Nahbäume. Palmen
// nur unter passenden Bedingungen und nicht als Platzhalter für ganze Wälder.
export function fernwaldTyp(nadel, palmenEignung, wald, buendel, wurf) {
  if (nadel) return 0;
  const anteil = 0.30 * palmenEignung * (1 - 0.65 * clamp(wald, 0, 1));
  return buendel <= 1.65 && wurf < anteil ? 2 : 1;
}
