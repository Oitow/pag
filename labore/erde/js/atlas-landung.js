// Geografische Koordinaten: +X ist 0°, +Z ist 90° Ost, +Y ist Norden.
const GRAD = Math.PI / 180;

export function leseLandepunkt(text) {
  const teile = text?.split(',');
  if (teile?.length !== 2 || teile.some(teil => !/^-?\d+(\.\d+)?$/.test(teil))) return null;
  const [breite, laenge] = teile.map(Number);
  if (Math.abs(breite) > 90 || Math.abs(laenge) > 180) return null;
  return { breite: Number(breite.toFixed(5)), laenge: Number(laenge.toFixed(5)) };
}

export function richtungVon({ breite, laenge }) {
  const lat = breite * GRAD, lon = laenge * GRAD;
  const cos = Math.cos(lat);
  return [cos * Math.cos(lon), Math.sin(lat), cos * Math.sin(lon)];
}

export function landepunktVon({ x, y, z }) {
  return {
    breite: Math.atan2(y, Math.hypot(x, z)) / GRAD,
    laenge: Math.atan2(z, x) / GRAD,
  };
}

export function kartenPosition({ breite, laenge }) {
  return { x: ((laenge + 360) % 360) / 360, y: 0.5 - breite / 180 };
}

export function punktAufKarte(x, y) {
  const laenge = x * 360;
  return { breite: (0.5 - y) * 180, laenge: laenge > 180 ? laenge - 360 : laenge };
}

export function pruefeLandepunkt(planet, punkt) {
  const d = richtungVon(punkt);
  // probe() verwendet einen wiederverwendeten Puffer; die Werte vor weiteren Abfragen sichern.
  const { h, wasser, temp, feuchte, gestein, lava } = planet.probe(...d, 0.5);
  const daten = { d, hoehe: h, temp, feuchte, gestein };
  if (wasser > h + 0.02) return { ...daten, grund: 'Der Punkt liegt im Wasser.' };
  if (lava > 0) return { ...daten, grund: 'Der Punkt liegt in der Lava.' };

  // Radius von zwei Metern in den beiden Tangentenrichtungen, auch an den Polen.
  const lat = punkt.breite * GRAD, lon = punkt.laenge * GRAD;
  const ost = [-Math.sin(lon), 0, Math.cos(lon)];
  const nord = [-Math.sin(lat) * Math.cos(lon), Math.cos(lat), -Math.sin(lat) * Math.sin(lon)];
  for (const achse of [ost, nord]) {
    for (const vorzeichen of [-1, 1]) {
      const p = d.map((wert, i) => wert + achse[i] * vorzeichen * 2 / planet.radius);
      const l = Math.hypot(...p);
      const neben = planet.probe(p[0] / l, p[1] / l, p[2] / l, 0.5);
      if (Math.abs(neben.h - h) > 1.25) return { ...daten, grund: 'Der Hang ist zum Landen zu steil.' };
      if (neben.wasser > neben.h + 0.02) return { ...daten, grund: 'Der Punkt liegt zu nah am Wasser.' };
      if (neben.lava > 0) return { ...daten, grund: 'Der Punkt liegt zu nah an der Lava.' };
    }
  }
  return daten;
}
