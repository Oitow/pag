/**
 * @modul    sichtgroessen-lod
 * @zweck    Wählt die Modellstufe nach projizierter Größe auf dem Bildschirm. Hysterese bremst Wechsel bei kleinen Kamerabewegungen.
 * @api      bildPxProMeter(hoehePx, fovGrad) -> Projektionsfaktor ; sichtgroessenStufe(pixel, grenzen, bisher = -1, hysterese = 0.15) -> stufe
 * @beispiel
 *   const pixel = kronenDurchmesser * bildPxProMeter(800, 54) / kameraTiefe;
 *   const stufe = sichtgroessenStufe(pixel, [150, 56], letzteStufe);
 * @tags     render, lod, vegetation, performance, projektion
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */

/** Pixel bei einem Meter Kameratiefe. CSS-Pixel verwenden, wenn Render-Skalierung die Stufe nicht beeinflussen soll. */
export function bildPxProMeter(hoehePx, fovGrad) {
  return hoehePx / (2 * Math.tan(fovGrad * Math.PI / 360));
}

/** Absteigende Grenzen, Stufe 0 ist am feinsten. -1 startet ohne Hysterese. */
export function sichtgroessenStufe(pixel, grenzen, bisher = -1, hysterese = 0.15) {
  if (bisher < 0 || bisher > grenzen.length) {
    const stufe = grenzen.findIndex((grenze) => pixel >= grenze);
    return stufe < 0 ? grenzen.length : stufe;
  }

  let stufe = bisher;
  while (stufe > 0 && pixel >= grenzen[stufe - 1] * (1 + hysterese)) stufe--;
  while (stufe < grenzen.length && pixel < grenzen[stufe] * (1 - hysterese)) stufe++;
  return stufe;
}
