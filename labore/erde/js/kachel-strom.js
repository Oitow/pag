// Kachel-Verwaltung für den Planeten (reine Logik, ohne THREE).
// - baut fehlende Kacheln (nächste zuerst), höchstens `parallel` gleichzeitig
// - puffert auf Wunsch Worker-Daten im selben Bau-Budget und erzeugt Meshes in update()
// - alte Kacheln bleiben sichtbar, bis ihr Bereich von fertigen neuen Kacheln bedeckt ist (keine Löcher, kein Doppel)
// - fertige, gerade nicht gebrauchte Kacheln bleiben im Zwischenspeicher (schneller zurück)
// - erneuere(): Kacheln nach einem Eingriff (Graben) neu bauen – die alte bleibt sichtbar, bis die neue da ist
import { enthaelt } from './planet-baum.js';

export function createKachelStrom({ bauen, erzeuge, zeige, entsorge, parallel = 2, speicher = 500, puffer = false }) {
  const fertig = new Map();     // key → { k, obj, zuletzt }
  const laufend = new Map();    // key → k (auch bei Daten im Ergebnispuffer)
  const ergebnisse = new Map(); // key → rohe Kacheldaten
  let angezeigt = new Map();    // key → k
  const nochmal = new Set();    // während des Baus oder im Puffer veraltet
  let wKeys = new Map();         // key → aktuell gewünschte Kachel
  let wartend = [];              // gewünscht, noch nicht gestartet (nächste zuerst)
  let zeit = 0;

  function uebernehme(key, daten) {
    const k = laufend.get(key);
    laufend.delete(key);
    if (nochmal.delete(key) || !wKeys.has(key)) return;
    const alt = fertig.get(key), obj = erzeuge(daten);
    const sichtbar = angezeigt.has(key);
    if (alt) {
      // Das Bodennetz registriert nach Kachelschlüssel. Alten Eintrag vor dem Einblenden entfernen.
      if (sichtbar) zeige(alt.obj, false);
      entsorge(alt.obj);
    }
    fertig.set(key, { k, obj, zuletzt: zeit, veraltet: false });
    if (sichtbar) zeige(obj, true);
  }

  function fertigGebaut(key, daten) {
    if (!laufend.has(key)) return;
    if (puffer) {
      ergebnisse.set(key, daten);
      return;
    }
    uebernehme(key, daten);
    nachschieben();
  }

  function verarbeite(max, budgetMs) {
    if (!ergebnisse.size) return;
    for (const [key] of ergebnisse) {
      if (!nochmal.has(key) && wKeys.has(key)) continue;
      ergebnisse.delete(key);
      laufend.delete(key);
      nochmal.delete(key);
    }
    if (!ergebnisse.size || max <= 0 || budgetMs <= 0) return;
    const start = performance.now();
    const reihe = [...ergebnisse.keys()].sort((a, b) => wKeys.get(a).dist - wKeys.get(b).dist);
    for (let i = 0; i < reihe.length && i < max; i++) {
      // Ein Mesh ist unteilbar. Nach dem ersten gilt das Zeitbudget für jeden weiteren Start.
      if (i > 0 && performance.now() - start >= budgetMs) break;
      const key = reihe[i], daten = ergebnisse.get(key);
      ergebnisse.delete(key);
      uebernehme(key, daten);
    }
  }

  function nachschieben() {
    while (laufend.size < parallel && wartend.length) {
      const n = wartend.shift();
      const e = fertig.get(n.key);
      if ((e && !e.veraltet) || laufend.has(n.key)) continue;
      laufend.set(n.key, n);
      bauen(n);
    }
  }

  /** Kacheln, für die betroffen(k) wahr ist, neu bauen (fertige und gerade laufende). */
  function erneuere(betroffen) {
    for (const [key, e] of fertig) if (betroffen(e.k)) e.veraltet = true;
    for (const [key, k] of laufend) if (betroffen(k)) nochmal.add(key);
  }

  function update(wunsch, meshMax = Infinity, meshMs = Infinity) {
    zeit++;
    wKeys = new Map(wunsch.map((k) => [k.key, k]));
    verarbeite(meshMax, meshMs);

    // 1) Bauaufträge: nächste zuerst
    const fehlt = wunsch.filter((k) => (!fertig.has(k.key) || fertig.get(k.key).veraltet) && !laufend.has(k.key)).sort((a, b) => a.dist - b.dist);
    wartend = fehlt;
    nachschieben();

    // 2) Was bleibt von den bisher angezeigten?
    const bleibt = new Map();
    for (const [key, o] of angezeigt) {
      if (wKeys.has(key)) continue;
      let vorfahr = false, vorfahrFertig = false, kinder = 0, kinderFertig = 0;
      for (const w of wunsch) {
        if (enthaelt(w, o)) { vorfahr = true; if (fertig.has(w.key)) vorfahrFertig = true; }
        else if (enthaelt(o, w)) { kinder++; if (fertig.has(w.key)) kinderFertig++; }
      }
      // bedeckt: fertiger Vorfahr, alle Kinder fertig, oder der Bereich wird gar nicht mehr gebraucht (hinter dem Horizont)
      const bedeckt = vorfahrFertig || (kinder > 0 && kinderFertig === kinder) || (kinder === 0 && !vorfahr);
      if (!bedeckt && fertig.has(key)) bleibt.set(key, o);
    }
    // 3) Neue Anzeige: gewünschte fertige Kacheln, sofern keine bleibende alte sie überlappt
    const neu = new Map(bleibt);
    for (const w of wunsch) {
      if (!fertig.has(w.key)) continue;
      let ueberlappt = false;
      for (const [, o] of bleibt) if (enthaelt(o, w) || enthaelt(w, o)) { ueberlappt = true; break; }
      if (!ueberlappt) neu.set(w.key, w);
    }
    for (const [key] of angezeigt) if (!neu.has(key)) zeige(fertig.get(key)?.obj, false);
    for (const [key] of neu) { const e = fertig.get(key); e.zuletzt = zeit; if (!angezeigt.has(key)) zeige(e.obj, true); }
    angezeigt = neu;

    // 4) veraltete, die gerade keiner braucht, weg (sonst kämen sie alt zurück)
    for (const [key, e] of fertig) if (e.veraltet && !angezeigt.has(key) && !wKeys.has(key)) { entsorge(e.obj); fertig.delete(key); }
    // 5) Speicher aufräumen: älteste unbenutzte zuerst
    if (fertig.size > speicher) {
      const frei = [...fertig].filter(([key]) => !angezeigt.has(key) && !wKeys.has(key)).sort((a, b) => a[1].zuletzt - b[1].zuletzt);
      for (let i = 0; i < frei.length && fertig.size > speicher; i++) { entsorge(frei[i][1].obj); fertig.delete(frei[i][0]); }
    }
    return { angezeigt: angezeigt.size, gebaut: fertig.size, laufend: laufend.size, offen: fehlt.length };
  }

  function* sichtbar() { for (const [key] of angezeigt) yield fertig.get(key).obj; }

  function dispose() {
    for (const e of fertig.values()) entsorge(e.obj);
    fertig.clear();
    laufend.clear();
    ergebnisse.clear();
    angezeigt.clear();
    nochmal.clear();
    wKeys.clear();
    wartend = [];
  }

  return {
    update, fertigGebaut, erneuere, sichtbar, dispose,
    get anzahl() { return angezeigt.size; },
    get hatErgebnisse() { return ergebnisse.size > 0; },
  };
}
