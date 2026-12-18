// Automatische Abläufe (?demo=giessen|ziehen|rutsche): Schlüsselbilder für den gehaltenen Eimer, linear überblendet.
// Jedes Bild: [Sekunde, { x, z, hoehe (m), kipp (Grad), gier (rad) }]. Fehlende Werte bleiben wie im Bild davor.
const R = Math.PI / 2;
export const DEMOS = {
  // Schöpfen in der Wanne, über die Wand heben, zu Eimer B tragen und rübergießen.
  giessen: [
    [0, { x: -1.6, z: 0.5, hoehe: 0.5, kipp: 0, gier: R }], [1.2, { hoehe: 0.5, kipp: 20 }], [2.4, { hoehe: 0, kipp: 25 }],
    [4.2, { hoehe: 0, kipp: 10 }], [5.2, { hoehe: 0.6, kipp: 0 }], [7.2, { x: -0.86, z: 0.5, hoehe: 0.32 }],
    [8.2, { kipp: 45 }], [12.5, { kipp: 120 }], [14.5, { kipp: 120 }], [15.5, { kipp: 0, hoehe: 0.5 }],
  ],
  // Eimer in den Sand drücken und quer durchziehen: Mulde + Wall, Sand im Eimer.
  ziehen: [
    [0, { x: 1.1, z: -0.9, hoehe: 0.3, kipp: 0, gier: 0 }], [1, { hoehe: -0.11 }], [4.5, { x: 3.0, z: -1.5, hoehe: -0.11 }],
    [5.5, { hoehe: 0.45 }], [6.5, { x: 2.0, z: -2.5 }], [8.5, { kipp: 145 }], [10, { kipp: 145 }],
  ],
  // Oben in die Rutsche gießen.
  rutsche: [
    [0, { x: -3.4, z: -2.58, hoehe: 1.32, kipp: 0, gier: Math.PI }], [1, { kipp: 30 }], [5, { kipp: 125 }], [8, { kipp: 125 }],
  ],
};

export function createDemo(name) {
  const bilder = DEMOS[name];
  if (!bilder) return null;
  // Lücken auffüllen, damit jedes Bild alle Werte trägt.
  let voll = {};
  const liste = bilder.map(([t, w]) => [t, voll = { ...voll, ...w }]);
  let zeit = 0;
  return {
    name,
    get zeit() { return zeit; },
    get fertig() { return zeit > liste[liste.length - 1][0]; },
    /** Liefert die Sollwerte für die aktuelle Zeit. */
    schritt(dt) {
      zeit += dt;
      let i = 0;
      while (i < liste.length - 1 && liste[i + 1][0] <= zeit) i++;
      const [t0, a] = liste[i], [t1, b] = liste[Math.min(i + 1, liste.length - 1)];
      const f = t1 > t0 ? Math.min(1, (zeit - t0) / (t1 - t0)) : 1;
      const out = {};
      for (const k of Object.keys(a)) out[k] = a[k] + (b[k] - a[k]) * f;
      return out;
    },
  };
}
