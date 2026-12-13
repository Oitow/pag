// Lokaler Querschnitt für Wildgrund. Nur bei einer Aktion auswerten.
// Misst Geometrie in Metern, keine Bruchlast. Alle Höhen relativ zum Augenpunkt.
export function felsprobe({ abstand, oberflaeche, pfosten = [] }) {
  // Erste Wand auf Augenhöhe, dann auf wenige Zentimeter eingrenzen.
  function rand(vorzeichen) {
    for (let i = 1; i <= 48; i++) {
      const x = vorzeichen * i / 4;
      if (abstand(x, 0) < 0) continue;
      let a = x - vorzeichen / 4, b = x;
      for (let j = 0; j < 5; j++) {
        const m = (a+b)/2;
        if (abstand(m, 0) < 0) a = m; else b = m;
      }
      return (a+b)/2;
    }
    return vorzeichen * 12;
  }
  if (!(abstand(0,0) < 0)) return null;
  const links = rand(-1), rechts = rand(1);
  // Drei Lotproben. Bei einem zweiten Gang darüber zählt nur die Trennschicht.
  let decke = Infinity;
  for (const x of [links * 0.65, 0, rechts * 0.65]) {
    const oben = oberflaeche(x);
    let y = 0;
    while (y < oben && y < 12 && abstand(x,y) < 0) y += 0.1;
    if (y >= oben) { decke = 0; break; }
    if (y >= 12) continue;
    let dicke = oben - y;
    for (let d = 0.1; d <= Math.min(3.01, dicke); d += 0.1) {
      if (abstand(x,y+d) < 0) { dicke = d; break; }
    }
    decke = Math.min(decke, dicke);
  }
  const auflager = pfosten.filter(x => x > links && x < rechts).sort((a,b) => a-b);
  let start = links, frei = 0;
  for (const x of [...auflager, rechts]) {
    frei = Math.max(frei, x-start);
    start = x;
  }
  return { frei, decke, stuetzen: auflager.length, begrenzt: links === -12 || rechts === 12 };
}

export function felsText(welt) {
  const { cam, vorn, stollen, planet, R } = welt;
  const oben = cam.clone().normalize(), quer = vorn.clone().cross(oben).normalize();
  const p = cam.clone();
  const punkt = (x,y) => p.copy(cam).addScaledVector(quer,x).addScaledVector(oben,y);
  const m = felsprobe({
    abstand(x,y) { punkt(x,y); return stollen.abstand(p.x,p.y,p.z); },
    oberflaeche(x) {
      punkt(x,0);
      const l = p.length();
      return R + planet.probe(p.x/l,p.y/l,p.z/l,0.5).h - l;
    },
    pfosten: welt.dienste.bau?.felsStuetzen?.(cam, quer) ?? [],
  });
  if (!m) return '';
  const meter = n => n.toFixed(1).replace('.', ',') + ' m';
  const dach = m.decke < 1 ? 'Dünne Decke!' : m.decke < 3 ? 'Decke ≈ ' + meter(m.decke) : Number.isFinite(m.decke) ? 'Decke ab ca. 3 m' : 'Decke außer Reichweite';
  return dach + ' · frei ' + (m.begrenzt ? '≥ ' : '≈ ') + meter(m.frei) + (m.stuetzen ? ' · ' + m.stuetzen + ' Pfosten' : '');
}
