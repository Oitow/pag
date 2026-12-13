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

  // Auch ein alter Hintergrund-Tab bekommt beim Schließen ein Speicherereignis.
  // Nur den zuletzt selbst gelesenen oder geschriebenen Stand ersetzen.
  const key = 'wildgrund:' + slot;
  let basis, gesperrt = false;
  try { basis = storage?.getItem(key); } catch { gesperrt = true; }
  let stand = null;
  if (laden) {
    stand = sp.lade(slot);
    if (basis != null && stand == null) gesperrt = true; // beschädigt oder neuere Version
    if (basis == null) {
      try { stand = JSON.parse(storage?.getItem(ALT) || 'null'); } catch { gesperrt = true; }
    }
  }

  let timer = null, offen = false, fehlerGemeldet = false;
  function fehler(grund) {
    if (!fehlerGemeldet) { fehlerGemeldet = true; beiFehler(grund); }
    return false;
  }
  function aktuell() {
    if (sp.fluechtig) return fehler();
    if (gesperrt) return fehler('unlesbar');
    try { return storage.getItem(key) === basis || fehler('konflikt'); }
    catch { return fehler(); }
  }
  function jetzt() {
    clearTimeout(timer); timer = null;
    if (aus) return true;
    try {
      const daten = hole();
      if (daten == null || !aktuell()) return false;
      if (!sp.speichere(slot, daten)) return fehler();
      basis = storage.getItem(key);
      offen = false;
      fehlerGemeldet = false;
      try { storage.removeItem(ALT); } catch { /* alter Stand bleibt als Reserve */ }
      return true;
    } catch { return fehler(); }
  }
  /** Nach einer Änderung aufrufen: speichert gebündelt nach `verzoegerung` ms. */
  function merke() {
    if (aus) return;
    offen = true;
    // Dauergraben darf das Sichern nicht endlos verschieben.
    timer ??= setTimeout(jetzt, verzoegerung);
  }
  // App-Wechsel / Tab zu: sofort sichern (Android beendet Hintergrund-Tabs ohne Vorwarnung)
  const beimVerlassen = () => { if (!aus && (offen || timer)) jetzt(); };
  const beiSicht = () => { if (fenster.document?.hidden) jetzt(); };
  fenster.addEventListener?.('pagehide', beimVerlassen);
  fenster.document?.addEventListener?.('visibilitychange', beiSicht);

  return {
    stand, merke, jetzt,
    loesche() {
      if (aus || !aktuell()) return false;
      clearTimeout(timer); timer = null; offen = false;
      try {
        storage.removeItem(ALT);
        sp.loesche(slot);
        if (storage.getItem(key) != null) return fehler();
        basis = null;
        return true;
      } catch { return fehler(); }
    },
    exportText: () => sp.exportText(slot),
    importText(text) {
      if (aus || !aktuell() || !sp.importText(slot, text)) return false;
      // Bis zum Neuladen darf die alte Szene den Import nicht überschreiben.
      clearTimeout(timer); timer = null; offen = false;
      return true;
    },
    get fluechtig() { return sp.fluechtig; },
    dispose() {
      clearTimeout(timer);
      fenster.removeEventListener?.('pagehide', beimVerlassen);
      fenster.document?.removeEventListener?.('visibilitychange', beiSicht);
    },
  };
}
