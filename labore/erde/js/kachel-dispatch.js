// Aufträge bleiben sortier- und löschbar, bis ein Worker frei ist. Kein langer FIFO im Worker.
export function createKachelDispatch() {
  const warten = new Map();
  let bodenSeitNatur = 0, verworfen = 0, erneut = 0, gesendet = 0;
  const einfuegen = (key, k, art, wieder = false) => {
    if (wieder) erneut++;
    warten.set(key, { key, k, art });
  };
  function streiche(key) {
    if (!warten.delete(key)) return false;
    verworfen++;
    return true;
  }
  function nimm() {
    let boden = null, natur = null;
    // Maximal die wenigen offenen Aufträge aus Kachelstrom und Streuplanung, nicht der gesamte Planet.
    for (const a of warten.values()) {
      if (a.art === 'bau') {
        if (!boden || (a.k.prio ?? -a.k.dist) > (boden.k.prio ?? -boden.k.dist)) boden = a;
      } else if (!natur || a.k.dist < natur.k.dist) natur = a;
    }
    const a = boden && (!natur || bodenSeitNatur < 3) ? boden : natur;
    if (!a) return null;
    warten.delete(a.key);
    if (a.art === 'bau') bodenSeitNatur = Math.min(3, bodenSeitNatur + 1);
    else bodenSeitNatur = 0;
    gesendet++;
    return a;
  }
  return {
    einfuegen, streiche, nimm,
    prioritaet(key, k) { const a = warten.get(key); if (a) a.k = k; },
    bericht() { return { wartend: warten.size, verworfen, erneut, gesendet }; },
  };
}
