# Gefährliche Nacht · Bauplan (12.12.2026)

> Goi: „Nutze Agents und mache monumentalen Fortschritt.“ Kurzbrief: *Hardcore ohne Regelballast: Natur und knappe Vorräte,
> **Nacht und Gegner**, spürbare Folgen* · Dragon's Dogma: *große Begegnungen und gefährliche Nächte, die Vorbereitung und Routenwahl verändern.*

## 1 · Was wird für den Spieler besser?
Heute ist die Nacht in Wildgrund nur kalt. Danach verändert sie Entscheidungen:
- **Im Dunkeln lauern Schemen.** Zuerst siehst du zwei blasse Augen am Waldrand, dann kommen sie näher, wenn du kein Licht hast.
- **Licht schützt.** Lagerfeuer und Fackel halten sie auf Abstand. Das bestehende „Am Feuer warten“ bekommt einen Grund.
  Mit der Fackel kannst du nachts weitergehen, aber sie brennt nur eine Weile.
- **Du kannst dich wehren:** Schlag (halten = schwerer Schlag), Block und Ausweichen, mit Ausdauer. Treffer sind spürbar.
- **An alten Steinkreisen schläft ein Steinwächter.** Nachts erwacht er: ein 11 m hoher Riese, der die Erde aufreißt
  (dauerhafte Krater über das Journal). Nach dem Faustschlag kniet er kurz, dann ist die Rune auf seiner Brust erreichbar.
  Besiegt zerfällt er in Felsbrocken und lässt einen Runenstein zurück.

**Entschieden (Goi 13.12.):** Nachtwesen sind vorerst standardmäßig **aus**; `?nachtwesen=an` schaltet sie ein (`test`/`still` wie bisher).
Das Tagebuch-Ziel „Schatten vertreiben“ erscheint nur mit eingeschalteten Nachtwesen (Dienst `welt.dienste.nachtwesen`).
Weiter offen (Goi): Was passiert beim Tod? Bis dahin bleiben die Strafen unverändert.

## 2 · Pakete (je ein Agent, je eigene Dateien)
| Paket | Dateien (nur diese) | Testschalter |
|---|---|---|
| **N1 Schemen** | `engine/models/kreaturen/schemen.js` (+ `.test.mjs`), `labore/erde/js/nachtwesen-regeln.js`, `labore/erde/js/nachtwesen.js`, `tests/erde-nachtwesen.test.mjs` | Standard aus (Goi 13.12.) · `?nachtwesen=an` · `?nachtwesen=test` (2 Schemen 14 m vorn, auch am Tag, verbrennen nicht) |
| **N2 Fackel & Licht** | `labore/erde/js/fackel.js`, `labore/erde/js/fackel-regeln.js`, `tests/erde-fackel.test.mjs` | `?fackel=1` (3 Fackeln in die Tasche) |
| **N3 Kampf zu Fuß** | `labore/erde/js/kampf-zufuss.js`, `labore/erde/js/kampf-regeln.js`, `tests/erde-kampf.test.mjs`; in `tiere.js` nur: Tiere als Kampfziele anmelden + Bisse über `kampf.angriff` | `?kampf=aus` · `?kampf=puppe` (Übungspuppe 4 m vorn) |
| **N4 Steinwächter** | `engine/models/kreaturen/steinwaechter.js` (+ `.test.mjs`), `labore/erde/js/steinwaechter-regeln.js`, `labore/erde/js/steinwaechter.js`, `tests/erde-steinwaechter.test.mjs` | `?riese=aus` · `?riese=test` (wach, 35 m vorn, auch am Tag) |

Schon im Vertrags-Commit (Hauptmodell, nicht ändern): `labore/erde/js/nacht-regeln.js` (+ Test), `welt.dienste.figur` in
`spielerfigur.js`, die vier Platzhalter-Dateien und ihre Zeilen in `erweiterungen.js`, die Namen `schattenstaub` und `runenstein`
in `herstellen-daten.js`. Das Fackel-Rezept gibt es schon (`fackel`: 1 Stock + 2 Fasern → 2 Fackeln).

## 3 · Verträge
Koordinaten immer **absolut** in Planetenmetern (wie `welt.anker`, `welt.hindernisQuellen`). Jeder Dienstaufruf ist optional:
`welt.dienste.kampf?.angriff?.(…) ?? welt.dienste.ueberleben?.schaden?.(n, grund)`.

**Nacht und Licht (`nacht-regeln.js`, fertig):** `dunkelheit(sonne·oben) → 0…1` · `istNacht(welt)` (ab `NACHT_AB` = 0,6) ·
`hellAn(p, quellen) → 0…1` (bis 0,6·r voll, weich bis r) · `randPunkt(p, quellen, abstand)` (aus allen Lichtkreisen hinaus).

**`welt.dienste.licht` (N2):**
- `quellen() → [{ x, y, z, r, art }]`: `art` ist `'fackel'` (gehalten oder gesteckt, r 9 m), `'feuer'` (Handfeuer in Flamme oder Glut,
  r 12 / 6 m, aus `welt.dienste.handfeuer.info`) oder `'lager'` (Lagerfeuer-Bauteil, r 12 m, aus `welt.dienste.bau` lesen, nichts dort ändern).
  Die Liste ist höchstens 0,25 s alt und wird nicht jedes Bild neu gebaut.
- `hell(p) → 0…1` (= `hellAn(p, quellen())`) · `spieler → 0…1` (Licht am Spieler) · `fackel → { brennt, gehalten, rest }` (rest in Spielminuten) oder null.
- `schwinge() → bool`: Fackel-Schlag (N3 ruft das bei einem Schlag mit Fackel). Schemen im Umkreis von 4 m vor dem Spieler fliehen.
  Sie lesen dafür `licht.stoss → { x, y, z, r, t }` (t = `performance.now()`) oder null.

**`welt.dienste.kampf` (N3):**
- `ziel(quelle) → abmelden()`. `quelle()` gibt eine Liste `[{ id, art, x, y, z, r, schade(n, { stoss: {x,y,z}, schwer, waffe }) → { tot, kein? } }]` zurück.
  `kein: true` heißt „kein Schaden“, zum Beispiel Stein: N3 zeigt Funken.
  Der Schlag trifft das nächste Ziel im Kegel vor dem Spieler (Reichweite der Waffe + r). Höhe zählt: Ziele über Reichweite nicht treffbar.
- `angriff(n, { von: {x,y,z}, grund, art: 'biss'|'kralle'|'wucht', stoss? }) → { schaden, abgewehrt: null|'block'|'parade'|'ausweichen' }`.
  Gegner rufen das statt `ueberleben.schaden`. N3 rechnet Block, Parade und Ausweichen und gibt den Rest an `ueberleben.schaden(n, grund)`.
  Wucht (Steinwächter) lässt sich nur durch Ausweichen vermeiden. Block halbiert sie nur.
- `info → { ausdauer 0…1, phase, blockt, rollt, schlaege, treffer }` · `waffe → { id, name, schaden, reichweite }`.
- Waffen aus der Tasche (`tiere-regeln.js` `waffe(hat)` ist die Quelle). Fackel in der Hand zählt als Waffe `fackel` (Schaden 1, ruft `licht.schwinge()`).

**`welt.dienste.figur` (fertig, `spielerfigur.js`):** `befestigen(hand, obj)`, `loesen(obj)`, `spiele(clip, o) → { dauer, trefferBei }`,
`stoppe(clip)`, `treffer(…)`, `umfallen(…)`, `aufstehen(s)`, `blickNachVorn(sek)`, `axtAus`, `sichtbar`, `huelle`.
Clips: `schlagen`, `hacken`, `stossen`, `schildBlocken`, `ausweichenL|R|Zurueck`, `trefferVorn|Hinten`, `kampfbereit`, `zauberBoden`.
Hände: `handL` (N2: Fackel), `handR` (Axt/Waffe).

**Schemen (N1) melden sich bei:** `kampf.ziel(…)` (Leben 5, Axt 2 → 3 Treffer) · greifen über `kampf.angriff(6, { art: 'kralle' })` an, alle 1,4 s.
**Steinwächter (N4) meldet:** Körper als Ziele mit `kein: true`, die Brustrune `{ id: 'rune' }` nur, solange er kniet. Wucht über `kampf.angriff`.
Krater über `welt.verformeViele` (Journal, dauerhaft), Brocken über `welt.dienste.physik.brocken`/`einschlag`.

**Spielstand:** jedes Modul über `zustand()`/`lade()` (Erweiterungs-Vertrag). N1: gesehene Nächte, getötete Schemen.
N2: brennende/gesteckte Fackeln (Rest). N3: nichts Pflicht. N4: besiegte Wächter-ids (`fundort.id`), Krater stehen ohnehin im Journal.

## 4 · Budgets und Abnahme (je Paket)
- **Kosten:** N1 ≤ 4 Draw-Calls für alle Schemen (instanziert, Augen leuchten unbeleuchtet), ≤ 2 000 Dreiecke je Schemen, höchstens 4 aktiv am Handy (grober Zeiger) und 6 am PC.
  N2 ≤ 3 Draw-Calls (Fackel, Flamme, Lichtschein am Boden). N4 ≤ 12 Draw-Calls, ≤ 15 000 Dreiecke. CPU je Modul ≤ 0,5 ms je Bild headless.
  Nichts davon kostet am Tag etwas, wenn nichts in der Nähe ist.
- **Reine Logik** mit höchstens 5 Tests je Paket: Determinismus per Seed, Grenzen, Verträge. Engine-Modelle bekommen einen Kopf im Katalog-Format.
- **Bilder** (Ort `erde`, nicht `labore/erde`): je Paket höchstens 3, angesehen, gespeichert unter `docs/bilder/nacht/`. Nachtblick z. B.
  `node tools/bild.mjs erde --query "?seed=1337&grafik=Mittel&test=1&uhr=23&<schalter>" --warte 60000 --name nacht-x`.
- **Ehrlich melden:** was nicht geprüft wurde (Handy, echtes Spielgefühl).

## 5 · Stand
- 12.12.: Plan und Vertrags-Commit (nacht-regeln + Test, Figur-Dienst, Platzhalter). Agents N1–N4 gestartet.
- 13.12.: N1–N4 zusammengeführt, `npm test` grün (1237 + Smoke 33 Orte). Gemessen: Schemen 4 Draw-Calls, 568 Dreiecke, 0,1–0,4 ms;
  Fackel 0,12 ms, 2 PointLights immer in der Szene; Kampf 0,11–0,24 ms; Steinwächter 11 Draw-Calls (+2), ~4 100 Dreiecke, 0,3 ms im Kampf,
  Krater −0,70 m. Zusammenführ-Fixes: Schemen kommen auf 1,5 m (vorher außer Faust-Reichweite), schieben sich auseinander;
  Testaufstellung des Wächters mit Sichtprüfung. Abweichungen: Fackel brennt 150 Spielminuten (≈ 2,5 min echt), Waffen-Reichweiten
  aus den Engine-Waffen (Faust 1,6 / Axt 2,1 / Speer 3,4 m). Wünsche an `nahkampf.js`: Ausdauer je Schlag und Taumeln in der Engine.
