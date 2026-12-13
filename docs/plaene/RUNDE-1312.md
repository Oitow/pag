# Runde 13.12. – „Alles, nutze Agents“

Goi wollte nach P3 (begehbare Gebäude) alle fünf Vorschläge auf einmal. Fünf Bau-Agents arbeiten parallel, je ein Paket,
eigener Worktree und eigener Branch, **keine gemeinsamen Dateien**. Dazu prüft ein weiterer Agent die offenen PRs, nur lesend.
Das Hauptmodell (Branch `claude/runde-1312`) hat die Verträge vorher festgelegt und führt danach zusammen.

## Für jeden Agent
1. Worktree vorbereiten: `ln -s /home/claude/pag/node_modules node_modules` (three 0.170, playwright, esbuild liegen dort; kein Netz für npm).
2. Branch aus dem aktuellen Stand anlegen (Name unten). Zuerst `AGENTS.md` (Regeln) und nur den eigenen Abschnitt hier lesen.
3. **Nur die eigenen Dateien** ändern. Nie: `docs/STAND.md`, `docs/ARBEIT.md`, `engine/CHANGELOG.md`, `README.md`, `index.html` (Wurzel),
   `engine/spiel/module-register.js`, `engine/models/bau/bau-gebaeude.js`, `labore/bauwerk/{gebaeude,main}.js`, `labore/bauwerk/index.html`.
   Braucht man dort etwas → als „Wunsch“ in den Bericht.
4. `engine/KATALOG.md`: lokal `npm run katalog` (damit `npm test` grün ist), aber **nicht committen** (`git checkout engine/KATALOG.md`).
5. Tests: `npm run test:schnell` bzw. `npm test 2>&1 | tail -30`. Höchstens ~5 neue Tests je Paket, nur echte Logik.
6. Bilder: `node tools/bild.mjs <ort> --query "…&test=1" [--hoch] --name <name>` und **ansehen**. Rechner hat 2 Kerne und
   SwiftShader, andere Agents laufen parallel → höchstens ~6 Bilder, Wildgrund braucht `--warte 45000`.
7. Nach jedem fertigen Schritt committen + `git -c push.negotiate=true push -u origin <branch>`. Bei HTTP 429: 10 s warten, höchstens 3 Versuche.
8. Bericht (≤ 15 Zeilen): Branch · Dateien · Was · Geprüft (Tests, Bildpfade) · Nicht geprüft · Wünsche an das Hauptmodell.

## A · Requisiten & Interaktion (P5) – Branch `claude/bau-requisiten`
**Dateien:** `engine/models/bau/requisiten.js` (+ Test), Requisiten-Auswahl in `engine/world/bauplan.js` (nur `req`-Listen und
Platzierung, Minor-Version), `labore/bauwerk/interaktion.js`.
**Vertrag:** `createRequisit({ art, seed, stil, variante })` → Asset wie `bau-basis.asset` (geometrie, kollision, anker.interaktion,
bruchstuecke). Arten: alle aus den `req`-Listen (truhe, bett, tisch, kamin, theke, fass, kiste, laterne) + Ergänzungen je Art
(Taverne: Theke, Fässer, Bänke; Turm: Waffenständer o. Ä.). `createTuerBlatt({ stil })` für 1.1 × 2.2 m (Drehpunkt an der Angel).
≤ 400 Dreiecke je Requisit. Bauplan: keine Requisiten auf den Treppen-Antritt (Zelle vor dem Fuß, siehe `geb.treppen`) und nicht
zwischen Tür und Raum.
**Labor:** `starteInteraktion(ctx)` stellt die Requisiten an `ctx.geb.anker` (Mesh als Kind von `ctx.geb.geschosse[a.g]` in `a.lokal`,
Kollision in Weltlage `a.welt`), Türblätter an die `tuer`-Anker. Knopf „Benutzen“ (`ctx.knopf`) + Taste E: nächster Anker ≤ 1.6 m →
Tür auf/zu (Kollision mit), Truhe auf (Inhalt per `behaelter.js`/`beute.js` im HUD), Laterne/Kamin an/aus (`bau-licht.js`, höchstens
4 Punktlichter, keine Punktlicht-Schatten), Fass/Kiste zerschlagen (Beute), Bett = „Gespeichert“. `&nacht=1`: Szene abdunkeln
(Lichter über `ctx.szene` dimmen), damit das Laternenlicht wirkt.
**Abnahme:** Test (jede Art baut, Budget, Kollision, Determinismus); jede Interaktion einmal ausgelöst (z. B. per `__bau.module[0]`);
Bild innen mit `&nacht=1` angesehen.

## B · Grobe Zerstörung (P4) – Branch `claude/bau-zerstoerung`
**Dateien:** `engine/gameplay/zerstoerung.js` (+ Test), `engine/render/truemmer.js` (+ Test), `labore/bauwerk/zerstoerung.js`.
**Vertrag:** `createZerstoerung({ plan, lp? })` ohne THREE → `trefferAn(punkt, radius, schaden, { art, mitte(id) })` →
`{ kaputt: [ids], wellen: [[ids], …] }` (Welle 0 = getroffen, danach Einsturz über `einsturz()` aus `world/bauplan`, höchstens 3 Wellen),
`zustand()` / `laden(z)` = `{ kaputt, lp }`. LP: Holz 60, Fachwerk 100, Stein 200; Feuer ×1.5 auf Holz/Fachwerk; Fundament nie kaputt;
Schaden fällt mit dem Abstand ab; gleicher Treffer = gleiches Ergebnis.
`createTruemmer({ szene, material, max = 40, bodenHoehe })` → `{ fuege(geometrien, { von, kraft }), update(dt), anzahl, dispose() }`:
einfache Starrkörper (Schwerkraft, Boden, Drehung), nach Ruhe/30 s einfrieren, über `max` frieren die ältesten sofort ein.
**Labor:** `starteZerstoerung(ctx)`: Knopf „☄ Meteor“ und Tippen auf das Haus (Raycast auf `ctx.geb.gruppe`). Ablauf je Welle (0.2 s Versatz):
`ctx.geb.bruchstuecke(id)` → Trümmer, dann `ctx.geb.setzeKaputt(ids)`. Staub-/Einschlag-Puff billig (z. B. `gauss-wolke.js`, sonst
Partikel), Knack über `audio/klang.js`, wenn einfach. `&meteor=N` löst N Treffer beim Start aus (für Bilder).
**Abnahme:** Tests (Determinismus, Dach fällt ohne Wände, Fundament bleibt, Trümmer-Obergrenze); Bilder vorher/nachher (Haus, Turm).

## C · Dorf in Wildgrund (Teil von P6) – Branch `claude/wildgrund-dorf`
**Dateien:** `labore/erde/js/dorfprobe.js`, `labore/erde/js/dorfprobe-plan.js` (reine Logik) + `tests/erde-dorfprobe.test.mjs`;
in `planet-schalter.js`, `planet.js`, `planet-gehen.js`, `planet-proben.js` **nur** die Haken-Zeilen nach dem Muster von `hofprobe`.
**Ziel:** `?ort=dorf` → kleines Dorf am Startort: 4–6 Bauplan-Gebäude (Haus, Hütte, Taverne, Turm, eine Ruine) um einen Platz,
Wege zur Tür, auf geebnetem Grund bzw. mit `sockel` (Option von `createBauGebaeude`). Begehbar wie die Hofprobe
(`bodenUnter`/`schiebe` über eine `kollision.js`-Welt in der lokalen Tangentialebene): durch die Tür, Treppe hoch.
In der Ich-Sicht kein Dach-Ausblenden. Wildgrund ist eine Kugel – Lage/Orientierung wie in `hofprobe.js`.
**Abnahme:** Test der Platzierung (keine Überlappung, Türen zum Platz, Hangneigung begrenzt); Bilder: Anflug/Überblick, Gasse, drinnen;
reingelaufen (Skript oder Testschalter).

## D · Zauber-Effekte – Branch `claude/zauber-fx`
**Dateien:** `engine/render/zauber-fx*.js` (je ≤ 300 Zeilen, + Test der reinen Teile), neues Labor `labore/zauberfx/`
(`index.html`, `spiel.json` für Smoke, eigenes JS).
**Ziel:** 6 Effekte, frei nachgebaut (Anregung `IanCadle/ultra-elements`, MIT – nichts kopieren; übernommene Formeln mit Kopfzeile
und Eintrag in `docs/FREMDCODE.md`): Feuerball mit Schweif, Feuer-Einschlag (Explosion, Funken, Rauch), Eis-Nova, Kettenblitz
(verzweigt zwischen Punkten), Heilung, Meteor (Fall + Einschlag). Vertrag: `createZauberFx({ szene, max = 2000 })` →
`{ starte(name, { von, nach, farbe? }), update(dt), aktiv, dispose() }`. Handy: je Effektart ein Draw-Call (Instanzen/Points),
additiv, keine Nachbearbeitung.
**Abnahme:** Test (Lebensdauer, Obergrenze, Determinismus); Labor mit Knopf je Effekt, `?effekt=<name>&zeit=0.4&test=1` friert den
Moment für Bilder ein; Bild je Effekt angesehen.

## E · Wildgrund: Gewitter & Kleinleben – Branch `claude/wildgrund-gewitter-leben`
Vorhanden: `?wetter=gewitter` mit Himmelsblitz (`W.blitz` in `planet.js`, `zeit-wetter.js`), Glühwürmchen (`gluehen.js`, 32 Punkte).
**Dateien:** neu `labore/erde/js/blitzbahn.js`, `labore/erde/js/falter.js` (+ `tests/erde-kleinleben.test.mjs` für die Regeln);
Haken in `zeit-wetter.js`/`planet.js` nur als einzelne Zeilen; `gluehen.js` darf dichter/zonenabhängig werden.
**Ziel:** Sichtbare, verzweigte Blitzbahn zum Himmelsblitz (Wolke → Boden, kurz, additiv), Donner mit Verzögerung nach Entfernung
(`klang`); Falter/Schmetterlinge am Tag auf Wiesen und im Blütenhain (instanziert, ≤ 150, ein Draw-Call), nicht bei Regen, Schnee
oder im Winter; Glühwürmchen nach Zone/Jahreszeit.
**Abnahme:** Regel-Test (Zeit/Jahreszeit/Wetter → an/aus/Anzahl); Bilder: Gewitter mit Blitzbahn, Wiese am Tag mit Faltern, Nacht mit Glühwürmchen.

## F · Offene PRs sichten (nur lesen) – kein Branch
Für jeden offenen PR: Nummer, Branch, Titel, Alter, letzter Commit, `mergeable`, geänderte Dateien, ob `main` die Arbeit schon
überholt hat. Empfehlung je PR: mergen · schließen (überholt) · Goi fragen. **Nichts mergen oder schließen.**

## Danach (Hauptmodell)
Branches A–E in `claude/runde-1312` zusammenführen, `npm run katalog`, Tests, Bilder ansehen, Verknüpfung (Meteor-Effekt aus D im
Bauwerk-Labor, Zerstörung trifft Requisiten), STAND/ARBEIT, ein PR. Die PR-Liste aus F geht als eine Frage an Goi.
