/**
 * @modul    planet-speicher
 * @zweck    Wildgrund-Spielstand über engine/core/speicher: verzögert sichern, beim Verlassen sofort sichern, Fehler melden
 * @api      createPlanetSpeicher({seed,radius,laden,aus,hole,beiFehler,verzoegerung,storage,fenster}) -> {stand, merke(), jetzt(), loesche(), exportText(), importText(text), fluechtig, dispose()}
 * @version  1.0.0
 * @three    nein
 *
 * Früher: eigener localStorage-Schlüssel `erde-<seed>-<radius>` (ohne Version) → wird beim ersten Laden übernommen
 * und nach dem ersten erfolgreichen Speichern entfernt.
 */
import { createSpeicher } from '../../../engine/core/speicher.js';

export const SPEICHER_VERSION = 1;

export function createPlanetSpeicher(opts = {}) {
  const {
    seed = 7, radius = 100000, laden = true, aus = false, hole = () => ({}),
    beiFehler = () => {}, verzoegerung = 800, fenster = globalThis,
  } = opts;
  let storage = opts.storage;
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const sp = createSpeicher({ schluessel: 'wildgrund', version: SPEICHER_VERSION, storage });
  const slot = `${seed}-${radius}`;
  const ALT = `erde-${seed}-${radius}`;

  let stand = null;
  if (laden) {
    stand = sp.lade(slot);
    if (!stand) { try { stand = JSON.parse(storage?.getItem(ALT) || 'null'); } catch { stand = null; } }
  }

  let timer = null, offen = false, fehlerGemeldet = false;
  function jetzt() {
    clearTimeout(timer); timer = null;
    if (aus) return true;
    const daten = hole();                 // null = Welt noch nicht fertig → nichts sichern
    if (daten == null) return false;
    offen = false;
    let ok = false;
    try { ok = sp.speichere(slot, daten); } catch { ok = false; }
    if (ok) {
      fehlerGemeldet = false;
      try { storage?.removeItem(ALT); } catch { /* egal */ }
    } else if (!fehlerGemeldet) { fehlerGemeldet = true; beiFehler(); }
    return ok;
  }
  /** Nach einer Änderung aufrufen: speichert gebündelt nach `verzoegerung` ms. */
  function merke() {
    if (aus) return;
    offen = true;
    clearTimeout(timer);
    timer = setTimeout(jetzt, verzoegerung);
  }
  // App-Wechsel / Tab zu: sofort sichern (Android beendet Hintergrund-Tabs ohne Vorwarnung)
  const beimVerlassen = () => { if (!aus && (offen || timer)) jetzt(); };
  const beiSicht = () => { if (fenster.document?.hidden) jetzt(); };
  fenster.addEventListener?.('pagehide', beimVerlassen);
  fenster.document?.addEventListener?.('visibilitychange', beiSicht);

  return {
    stand, merke, jetzt,
    loesche() { clearTimeout(timer); timer = null; offen = false; sp.loesche(slot); try { storage?.removeItem(ALT); } catch { /* egal */ } },
    exportText: () => sp.exportText(slot),
    importText: (text) => sp.importText(slot, text),
    get fluechtig() { return sp.fluechtig; },
    dispose() {
      clearTimeout(timer);
      fenster.removeEventListener?.('pagehide', beimVerlassen);
      fenster.document?.removeEventListener?.('visibilitychange', beiSicht);
    },
  };
}
