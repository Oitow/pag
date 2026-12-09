# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Fundament F3 Leichtphysik (09.12.)**: Bäume fallen wirklich – Axt auf Baum, er kippt vom Spieler weg, schlägt auf, bleibt liegen; ✋ Nehmen am Stamm gibt Holz (`baumfall.js`, Engine `kippkoerper.js`). Gemeinsamer Physik-Dienst für Brocken und Späne mit Handy-Budget (30 Hz, 24 wach) und Messzeile „Physik“ im Debug-Panel; Testknopf `?einschlag=1` (Krater + 20 Brocken).
- **Fundament F2 + F1-Schnitt (09.12.)**: Ein Gelände-Journal (`engine/world/gelaende-journal.js`) für alles Graben, Aufschütten, Krater, entfernte Natur und Stollen – ein Spielstand-Feld `gelaende`, alte Stände werden übernommen. 200 Schläge + 10 Krater → nach Neuladen exakt gleich, Spielstand 15 KB. Gehphysik → `planet-gehen.js` (`planet.js` jetzt 1654 Zeilen).
- **Fundament F0 + F1 (09.12.)**, Plan `docs/plaene/FUNDAMENT.md` (Fundament vor Grafik, Goi: Ja): `engine/world/nahwelt.js` = flache Karte um den Spieler auf der Kugel → Engine-Physik läuft in Wildgrund. Erstes Beispiel `lose-dinge.js`: „🪨 Werfen“ (unter Werkzeuge), Steine rollen den echten Hang hinab, „Nehmen“ hebt sie auf, werden gespeichert. `planet.js` 2158 → 1785 Zeilen (Startorte → `planet-startorte.js`).
- **Erste Stunde, Welle 2 (08.12.)**: Flusspegel sichtbar (Ufer flutet bei Regen, nur Flüsse; Attribut `flut`), Standort übersteht Neuladen, Browser-Durchlauf `npm run durchlauf` (Seeds 7 + 1337 GRÜN: material → angekommen, Neuladen behält Schritt/Rucksack/Ort).
- **Taskforce „Die erste Stunde“ (07.12.)**, Plan `docs/plaene/TASKFORCE-ERSTE-STUNDE.md`: Wildgrund startet ohne `?ort` am Boden, ohne Werkzeug, am Nachmittag. Ziel-Zeile 🧭 (`erste-stunde.js`): Material → Steinaxt → Feuer von Hand → Nacht → Fluss. Spielstand wird gesichert. Turm über `?ort=turm`.
- **Fluss & Furt**: `fluss-pegel.js` (Pegel steigt verzögert bei Regen), `fluss-furt.js` (Tiefe, Strömung, Bremsen, Abdrift → `dienste.wasserAmSpieler`). Waten macht nass, Kälte nachts ohne Feuer gefährlich (`ueberleben-regeln.js`).
- **Grafikbudget**: Wolkenkugel 65k → 16k Dreiecke; Gelände „Niedrig“ `teilung` 0.95 → −31 % Dreiecke, −41 % Draw-Calls. Wald-LOD ist kein Engpass (`docs/TESTEN.md`).
- **KI-Arbeitsweise**: `AGENTS.md` (Kernregeln, „Mit Goi arbeiten“, Lernliste), Hooks `tools/ki/sitzung.mjs` + `tools/ki/waechter.mjs`, Skills `/parken`, `/lernen`, `docs/KI-SPICKZETTEL.md`.
- Davor: Wildgrund v0.3.0 (Zauberwerkstatt, Bannstein-Wellen), Talflug, Zauber-Sandbox.

## Läuft / kaputt
- F3: `npm test` grün (1126, Smoke 33 Orte), Abnahme Seed 7: 20 Brocken ruhen, Physik ≤ 0,9 ms/Bild, Neuladen gleich. **Nicht geprüft**: echtes Handy (Bildrate, Physik-ms), Baumfall auf flachem Boden im Bild (nur Hang), Fallen während Nahwelt-Umsetzen.
- F2: `npm test` grün (1121, Smoke 33 Orte), Durchlauf Seed 7 GRÜN, 26 Startpfade ohne Seitenfehler, Journal-Probe (200 Schläge + 10 Krater + Stollen → Neuladen gleich). **Nicht geprüft**: echtes Handy, Neuladen eines alten Spielstands im Browser (nur Node-Test).
- F1: `npm test` grün (1114), Durchlauf Seed 7 (vor Umbau) + 1337 (nach Umbau) GRÜN, 26 Startpfade ohne Seitenfehler. **Nicht geprüft**: Steine am echten Handy (Bildrate, Knopf), Steine in Stollen.
- Erste Stunde: Start, Ziel-Zeile und Feuerknopf headless geprüft (Seeds 7, 1337, 42). **Nicht geprüft**: kompletter Durchlauf bis zum Fluss, Furt bei Regen im Spiel, Spielgefühl der Kälte, Tod in der Nacht.
- Pegel-Bild nur mit erzwungenem Wert geprüft, nicht über echten Regen im Spiel. Strömung ist geschätzt (Flussnetz liefert nur ja/nein).
- Durchlauf testet beide Wege (umgangen + Furt durchwatet) und die Regenfolge (Furt 0,5 m → 1,3–1,7 m, Gefahr 0 → 1). Seeds 7 + 1337 GRÜN.
- Bildsatz Abnahme 4 (`docs/bilder/erste-stunde-abnahme-*`, Hochformat): Wald (Seed 7) stimmig. Steppe bei tiefer Sonne war zu dunkel → Fülllicht bei tiefer klarer Sonne +0.2 (`planet-lichtstil.js`), Vordergrund +28 % heller (`erste-stunde-abendlicht-vorher-nachher.png`). Bäume in der Steppe wirken noch spielzeughaft. Niedrig vs. Mittel kaum verschieden.
- Echte Handy-Bildrate fehlt weiterhin (Wolken-Pixelkosten, Teilung 0.95 beim Gehen: Aufpoppen?).

## Nächster Schritt
- Goi: https://oitow.github.io/pag/labore/erde/?einschlag=1&debug=1 → mit Axt einen Baum fällen, ✋ Nehmen am liegenden Stamm; Werkzeuge → „☄ Einschlag“; Debug-Zeile „Physik … ms“ ablesen. 8 alte PRs (#8, #9, #11, #52, #70, #77, #88, #106) schließen.
- Danach: F5 Uralte Welt (Kleinzeug + Fundorte) oder F4 Bauen auf dem Fundament (Stützgraph, Einsturz → Trümmer).

## Ideen-Parkplatz
- Smoke-Test merkt kaputten Kachel-Worker nicht (Syntaxfehler in `kachel-bau.js` blieb grün) → Worker-Fehler im Smoke abfangen
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
- Startwahl Region + Jahreszeit beim ersten Öffnen (Kurzbrief)
