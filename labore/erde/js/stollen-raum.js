// Weltkoordinaten in allen drei Achsen: auch an den Polen und tief im Berg.
// Jeder Würfel und jeder Eingang gehört genau einer Zelle. Die genaue
// Reichweitenprüfung bleibt beim Verbraucher. Keine Generation im Suchpfad.
const BREITE = 160;
const zelle = x => Math.floor(x / BREITE);
const key = (x,y,z) => x + '/' + y + '/' + z;

export function createStollenRaum() {
  const raster = new Map();
  return {
    merke(x,y,z,wert) {
      const id = key(zelle(x), zelle(y), zelle(z));
      let gruppe = raster.get(id);
      if (!gruppe) raster.set(id, gruppe = new Set());
      gruppe.add(wert);
    },
    *nah(x,y,z,r) {
      for (let i = zelle(x-r); i <= zelle(x+r); i++)
        for (let j = zelle(y-r); j <= zelle(y+r); j++)
          for (let k = zelle(z-r); k <= zelle(z+r); k++) {
            const gruppe = raster.get(key(i,j,k));
            if (gruppe) yield* gruppe;
          }
    },
  };
}
