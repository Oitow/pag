// Voxel-Tiere für den Planeten. Laden/Normieren macht der gemeinsame Lader spiele/voxel-tiere/tier-laden.js
// (auch von Sammelspiel und Autobattler genutzt).
//
//   await ladeModell(id)   → THREE.Group, normiert: Füße bei y=0, mittig, Höhe/Größe ≈ 1.
//                            Ist ein gecachter Prototyp: für jede Instanz .clone() verwenden!
//   await ladeLebendig(id) → { gruppe, tick } eigene Instanz MIT Idle-Animation
//                            (tick() pro Frame aufrufen). Teurer – nur für Begleiter.
//   ladeTierDaten()        → Promise<TIERE> (Kampfwerte/Gruppen aus dem Autobattler)
//
// Blickrichtung der Modelle: die Tiere schauen ungefähr nach +Z.
export { ladeModell, ladeLebendig } from '../../voxel-tiere/tier-laden.js';

let datenPromise = null;
export function ladeTierDaten() {
  if (!datenPromise) {
    datenPromise = (window.TIERE ? Promise.resolve() : new Promise((ok, fehler) => {
      const s = document.createElement('script');
      s.src = '../autobattler/tiere-daten.js'; s.onload = ok; s.onerror = fehler;
      document.head.appendChild(s);
    })).then(() => window.TIERE);
  }
  return datenPromise;
}
