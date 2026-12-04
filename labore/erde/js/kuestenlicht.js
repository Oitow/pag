// Seitenlicht und Luftperspektive für den reproduzierbaren Vergleich im Küstenlabor.
export function kuestenLichtModus(params) {
  const ort = params.get('ort'), modus = params.get('licht');
  if (params.get('landung') || (ort !== 'fjord' && ort !== 'kueste')) return null;
  return modus === 'alt' || modus === 'kueste' ? modus : null;
}

// Links und etwas hinter der Startkamera: Seitenflächen bleiben erkennbar, statt im Gegenlicht zu verschwinden.
// vorn liegt in der Tangentialebene, auf steht senkrecht darauf. Die Welt-Sonne folgt nicht der Blickdrehung.
export function kuestenSonnenvektor(auf, vorn) {
  const { x, y, z } = auf, v = vorn;
  const seitlich = [y * v.z - z * v.y, z * v.x - x * v.z, x * v.y - y * v.x]; // oben × vorn = links
  const seit = Math.sqrt(1 - 0.34 ** 2);
  const a = 21 * Math.PI / 180;
  const c = Math.cos(a), h = Math.sin(a);
  return [x * h + c * (seit * seitlich[0] - 0.34 * v.x),
    y * h + c * (seit * seitlich[1] - 0.34 * v.y),
    z * h + c * (seit * seitlich[2] - 0.34 * v.z)];
}

// Zusatz zur vorhandenen Nebeldichte. Nah bleibt der Effekt schwach, höhere Aussichtspunkte verlieren weniger Sicht.
export function kuestenDunst(ueberMeer) {
  return 1 / (9500 + 5 * Math.max(0, ueberMeer));
}
