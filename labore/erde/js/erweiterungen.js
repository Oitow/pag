// Erweiterungen: Spiel-Module, die sich ins Erde-Labor einklinken (Überleben, Bauen, Tiere, Herstellen …).
// planet.js baut das Objekt `welt` und ruft createErweiterungen(welt, stand) einmal auf.
//
// Vertrag für ein Modul (Datei labore/erde/js/<name>.js, Fabrik createX(welt) → Objekt):
//   name                       eindeutiger Kurzname (Schlüssel im Spielstand)
//   update(dt)                 je Bild (dt in echten Sekunden; Spielzeit: welt.zw.uhr, Zeitraffer welt.zw.tempo)
//   bewegung?(dt, eingabe)    eingabe = { vor, seit, hoch (−1…1), tempo (Faktor) }; → true, wenn das Modul den Spieler in diesem Bild
//                              selbst bewegt (welt.cam verschieben; Laufen/Springen/Schwerkraft entfallen, Boden-Grenze bleibt)
//   aktion?(was, ziel)         Knopf gedrückt ('nehmen' | 'graben' | 'bauen' | eigener Knopf-Name);
//                              → { ok, text } wenn das Modul die Aktion übernimmt, sonst null (dann das nächste Modul / Standard)
//   hud?()                     → eine kurze Textzeile fürs HUD (oder '')
//   zustand?() / lade?(z)      Spielstand (JSON); lade wird gleich nach dem Erzeugen aufgerufen, falls etwas gespeichert ist
//   dispose()
// Module reden nur über welt.dienste miteinander (alle Aufrufe optional: welt.dienste.bau?.waermeBei?.(p) ?? 0).
// Siehe docs/plaene/ERDE-UEBERLEBEN.md für Dienste, Gegenstände und Aufgabenteilung.
//
// `welt` (von planet.js):
//   THREE, scene, R (Radius m), seed
//   anker        THREE.Group, wird jedes Bild auf −cam gesetzt: Kinder mit ABSOLUTEN Planetenkoordinaten (m) hineinhängen
//   cam, oben, vorn, blick   THREE.Vector3 (nur lesen): Augenpunkt absolut, Ortsnormale, Blick waagerecht, Blickstrahl
//   planet       probe(x,y,z,s) → { h, wasser, … } und oberflaeche(x,y,z,s) → m über R (x,y,z = Einheitsrichtung)
//   bodenPunkt(dir, out?)       → absoluter Punkt auf Boden/Wasser in Richtung dir; bodenHoehe(dir) → m über R
//   ansicht()    → 1 | 3 (Ich-Sicht oder Kamera hinter der Figur)
//   spieler()    → { gehen, schwimmt, amBoden, fallV }, setzeFall(v) (senkrechte Geschwindigkeit m/s beim Zurückgeben),
//                drehe(w) (Blick um die Ortsnormale drehen, Bogenmaß, + = links)
//   inventar (engine/gameplay/inventar), zw (Uhr, Wetter, tJetzt °C), natur, eingriffe
//   melde(text, gut), knopf(id, text, onklick, { gruppe }?) → Element in der Werkzeug-Leiste ('zauber' → Zauber-Fächer), speichern()
//   verforme(d, r, dh) / verformeViele([[d, r, dh], …]) / ebne(d, r, ziel): Gelände übers Journal ändern (dauerhaft)
//   dienste      {} – gemeinsames Brett der Module
//   regionen     Fantasy-Regionen oder null (nur ?regionen=1): am(x,y,z) → { id, typ, w, kern }, weltbaeume, zellen

import { createUeberleben } from './ueberleben.js?v=20261206-handfeuer';
import { createBauen } from './bauen.js?v=20261212-fels1';
import { createTiere } from './tiere.js';
import { createHerstellen } from './herstellen.js?v=bio1';
import { createBiomreise } from './biomreise.js';
import { createRucksack } from './rucksack.js';
import { createErzzeichen } from './erzzeichen.js';
import { createGleiter } from './gleiter.js';
import { createFelder } from './felder.js';
import { createTagebuch } from './tagebuch.js?v=20261212-nacht';
import { createSpielerfigur } from './spielerfigur.js?v=20261212-nacht';
import { createKlangKulisse } from './klang.js';
import { createVoegel } from './voegel.js';
import { createGluehen } from './gluehen.js';
import { createFlussFurt } from './fluss-furt.js';
import { createBaumfall } from './baumfall.js?v=20261209-baumfall';
import { createLoseDinge } from './lose-dinge.js?v=elm1';
import { createKleinzeug } from './kleinzeug.js?v=20261209-fundorte';
import { createFundorteErw } from './fundorte.js?v=20261209-fundorte';
import { createGrosszauberErw } from './grosszauber.js?v=elm1';
import { createWeltbaum } from './wunder/weltbaum.js?v=20261210-regionen4';
import { createRegionAnzeige } from './regionen/regionen-anzeige.js?v=20261210-regionen5';
// Gefährliche Nacht (docs/plaene/NACHT-GEGNER.md): je Paket eine Datei, Dienste welt.dienste.kampf / .licht / .figur
import { createKampfZuFuss } from './kampf-zufuss.js?v=20261212-nacht';
import { createFackel } from './fackel.js?v=20261212-nacht';
import { createNachtwesen } from './nachtwesen.js?v=20261212-nacht';
import { createSteinwaechter } from './steinwaechter.js?v=20261212-nacht';

// Reihenfolge = Reihenfolge bei aktion(): wer zuerst kommt, darf zuerst übernehmen
// flussFurt vor Überleben: wasserAmSpieler steht so schon im selben Bild bereit.
const LISTE = [createWeltbaum, createRegionAnzeige, createKampfZuFuss, createFackel, createTiere, createNachtwesen, createSteinwaechter, createBaumfall, createLoseDinge, createKleinzeug, createFundorteErw, createGrosszauberErw, createBauen, createFelder, createHerstellen, createFlussFurt, createUeberleben, createGleiter, createTagebuch, createSpielerfigur, createKlangKulisse, createVoegel, createGluehen, createBiomreise, createRucksack, createErzzeichen];

export function createErweiterungen(welt, stand = {}) {
  const module = [];
  for (const fabrik of LISTE) {
    try {
      const m = fabrik(welt);
      if (stand?.[m.name] && m.lade) m.lade(stand[m.name]);
      module.push(m);
    } catch (e) { console.warn('Erweiterung fehlgeschlagen:', fabrik.name, e); }
  }
  return {
    module,
    /** uhr (optional, Messfahrt): Stoppuhr aus messfahrt.js – misst dann jedes Modul einzeln. */
    update(dt, uhr = null) {
      if (!uhr?.an) { for (const m of module) m.update(dt); return; }
      for (const m of module) { const t0 = performance.now(); m.update(dt); uhr.modul(m.name, performance.now() - t0); }
    },
    bewegung(dt, e) { for (const m of module) if (m.bewegung?.(dt, e)) return true; return false; },
    aktion(was, ziel) { for (const m of module) { const r = m.aktion?.(was, ziel); if (r) return r; } return null; },
    hud() { return module.map((m) => m.hud?.() || '').filter(Boolean); },
    zustand() { const z = {}; for (const m of module) if (m.zustand) z[m.name] = m.zustand(); return z; },
    dispose() { for (const m of module) m.dispose(); },
  };
}
