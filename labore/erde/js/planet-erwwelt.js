// Planet-Erweiterungswelt (Erde-Labor): das Objekt `erwWelt`, das alle Erweiterungen (Überleben, Bauen, Tiere, Herstellen, Zauber)
// bekommen – Kamera, Boden, Planet, Inventar, Zeit/Wetter, Natur, Gelände-Journal – plus die Nahwelt (Engine-Physik und -Kollision
// auf einer flachen Karte um den Spieler). Vertrag der Erweiterungen: erweiterungen.js.
import * as THREE from 'three';
import { createNahwelt } from '../../../engine/world/nahwelt.js';
import { createPlanetHoehe } from './planet-hoehe.js?v=20261212-funde';
import { createPlanetUi } from './planet-ui.js?v=20261209-ui';

/**
 * k: { scene, R, SEED, WILDSTART, anker, cam, oben, vorn, blick, inventar, zw, natur, eingriffe, spieler, boden, geo, GITTER, schatten, AUGE, melde, speichern,
 *      verforme, verformeViele, ebne, aktionen, journal, fussHoehe, setzeGehen, aufTurm, Getter: planet, massiv, heimat, MENUE, daemmerwald }
 */
export function createErwWelt(k) {
  const { scene, R, SEED, WILDSTART, anker, cam, oben, vorn, blick, inventar, zw, natur, eingriffe, spieler, boden, geo, GITTER, regionen = null, schatten, AUGE, melde, speichern,
    verforme, verformeViele, ebne, aktionen, journal, fussHoehe, setzeGehen } = k;
  let urPlanet = null;
  const ui = createPlanetUi();
const erwWelt = {
  THREE, scene, R, seed: SEED, anker, cam, oben, vorn, blick, planet: k.planet, inventar, zw, natur, eingriffe, dienste: {}, ohneStartgeschenke: WILDSTART,
  regionen,   // Fantasy-Regionen (null ohne ?regionen=1): am(x,y,z) → { id, typ, w, kern }, weltbaeume, zellen
  stollen: k.stollen,
  bodenHoehe: (d) => boden(d),
  bodenPunkt(d, out = new THREE.Vector3()) {
    out.copy(d).normalize();
    const pr = k.planet.probe(out.x, out.y, out.z, 0.5);
    return out.multiplyScalar(R + Math.max(pr.h, pr.wasser));
  },
  spieler: () => ({ gehen: spieler.gehen, schwimmt: spieler.schwimmt, amBoden: spieler.amBoden, fallV: spieler.fallV }),
  bewegt: (obj) => schatten.bewegt(obj),   // Figur, Tiere: kommen jedes Bild frisch in die Sonnenschattenkarte
  ansicht: () => (k.MENUE.person === 1 ? 1 : 3),
  setzeFall: (v) => { spieler.fallV = v; },
  drehe: (w) => { vorn.applyAxisAngle(oben, w); },   // Blick um die Ortsnormale drehen (Bogenmaß, + = links)
  melde: (t, gut = true) => melde(t, gut),
  speichern: () => speichern(),
  // Planet ohne Eingriffe (Fundorte, Startorte: Gruben verschieben nichts) – erst beim ersten Zugriff gebaut
  get urPlanet() { return urPlanet ??= createPlanetHoehe({ seed: SEED, radius: R, geo, G: GITTER, massiv: k.massiv }); },
  hindernisQuellen: [],   // Erweiterungen: (p, r) → [{x,y,z,r}] (absolut, stabile Liste) – Spieler und Nahwelt-Körper stoßen sich daran
  // nach dem Tod: zurück zum Startplatz (Ort beim Start bzw. letzter Sprung), zu Fuß
  aufwachen() {
    if (k.aufTurm()) return;
    const d = k.heimat.clone();
    cam.copy(d).multiplyScalar(R + boden(d) + AUGE); spieler.fallV = 0;
    if (!spieler.gehen) setzeGehen(true);
  },
  knopf: (id, text, onklick, opt) => ui.knopf(id, text, onklick, opt),   // Leistenfeld / Zauber-Fächer / Kontext-Knopf (planet-ui.js)
};
// Nahwelt: flache Karte um den Spieler → Engine-Physik und -Kollision laufen auf der Kugel (docs/plaene/FUNDAMENT.md F1)
const nahAuge = new THREE.Vector3();
const nahwelt = createNahwelt({
  radius: R, mitte: (cam.lengthSq() > 0 ? cam : k.heimat).toArray(),
  hoehe: (dx, dy, dz) => fussHoehe(dx, dy, dz, k.planet.probe(dx, dy, dz, 0.5)),
  wasser: (dx, dy, dz) => { const pr = k.planet.probe(dx, dy, dz, 0.5); return pr.wasser > pr.h + 0.02 ? pr.wasser : null; },
  // Bau-Dienste fragen mit dem Augenpunkt (Fuß + 1,7 m)
  boden: (wx, wy, wz) => { const bau = erwWelt.dienste.bau; if (!bau?.bodenUnter) return null; nahAuge.set(wx, wy, wz); return bau.bodenUnter(nahAuge.setLength(nahAuge.length() + AUGE)); },
  hindernisse: (wx, wy, wz) => {
    const bau = erwWelt.dienste.bau; nahAuge.set(wx, wy, wz);
    return [natur.naheHindernisse(), bau?.hindernisse ? bau.hindernisse(nahAuge.setLength(nahAuge.length() + AUGE), 12) : null, k.daemmerwald?.hindernisse ?? null,
      ...erwWelt.hindernisQuellen.map((q) => q(nahAuge, 12))];
  },
});
erwWelt.nahwelt = nahwelt;
erwWelt.journal = journal;   // Gelände-Journal für Erweiterungen (Zauber, Bauen): journal.setze(typ, daten) / registriere(typ, art)
erwWelt.verforme = verforme;   // (d Einheitsrichtung [x,y,z], r m, dh m): grobe Mulde/Hügel über das Journal + Kacheln/Gras neu
erwWelt.verformeViele = verformeViele;   // [[d, r, dh], …] auf einmal (Großzauber F6): ein Neubau, einmal sichern
erwWelt.ebne = ebne;   // (d, r m, ziel m über R): ebene Fläche (feines Grabfeld, abtragen + aufschütten) – Fundament am Hang
erwWelt.werkzeug = () => aktionen.werkzeug();   // { axt: Stufe 0…3, schaufel, hacke } – für Ernte-Regeln (ernte.js)
  return { erwWelt, nahwelt, ui };
}
