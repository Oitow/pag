# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Erste Stunde, Welle 2 (08.12., 4 Agents)**: Spielerposition wird gespeichert (Neuladen = dort weiter). `npm run test:durchlauf` spielt die Zustandsfolge im Browser durch (grün, Ereignisse simuliert). Flusspegel färbt Flusswasser bei Hochwasser trüb (`&test=1&pegel=1.2`), Uferlinie steigt aber noch nicht (Bild `docs/bilder/erste-stunde/`).
- **Taskforce „Die erste Stunde“ (07.12.)**, Plan `docs/plaene/TASKFORCE-ERSTE-STUNDE.md`: Wildgrund startet ohne `?ort` am Boden, ohne Werkzeug, am Nachmittag. Ziel-Zeile 🧭 (`erste-stunde.js`): Material → Steinaxt → Feuer von Hand → Nacht → Fluss. Spielstand wird gesichert. Turm über `?ort=turm`.
- **Fluss & Furt**: `fluss-pegel.js` (Pegel steigt verzögert bei Regen), `fluss-furt.js` (Tiefe, Strömung, Bremsen, Abdrift → `dienste.wasserAmSpieler`). Waten macht nass, Kälte nachts ohne Feuer gefährlich (`ueberleben-regeln.js`).
- **Grafikbudget**: Wolkenkugel 65k → 16k Dreiecke; Gelände „Niedrig“ `teilung` 0.95 → −31 % Dreiecke, −41 % Draw-Calls. Wald-LOD ist kein Engpass (`docs/TESTEN.md`).
- **KI-Arbeitsweise**: `AGENTS.md` (Kernregeln, „Mit Goi arbeiten“, Lernliste), Hooks `tools/ki/sitzung.mjs` + `tools/ki/waechter.mjs`, Skills `/parken`, `/lernen`, `docs/KI-SPICKZETTEL.md`.
- Davor: Wildgrund v0.3.0 (Zauberwerkstatt, Bannstein-Wellen), Talflug, Zauber-Sandbox.

## Läuft / kaputt
- Erste Stunde: Start, Ziel-Zeile und Feuerknopf headless geprüft (Seeds 7, 1337, 42). **Nicht geprüft**: kompletter Durchlauf bis zum Fluss, Furt bei Regen im Spiel, Spielgefühl der Kälte, Tod in der Nacht.
- Hochwasser nur als Trübung sichtbar; Uferlinie wandert nicht (Wasser ist Teil der vorberechneten Gelände-Geometrie). Seen werden mit getrübt. Strömung ist geschätzt (Flussnetz liefert nur ja/nein).
- Position speichern: Neuladen headless geprüft (9 m Weg), Tod/Wasser nur per Unit-Test.
- Bildsatz vorher (Agent): Spielzeug-Bäume, bedeckter Himmel ohne Tiefe; mit `?test=1` verdeckt das Debug-Panel quer die halbe Mitte.
- Echte Handy-Bildrate fehlt weiterhin (Wolken-Pixelkosten, Teilung 0.95 beim Gehen: Aufpoppen?).

## Nächster Schritt
- Goi: https://oitow.github.io/pag/labore/erde/?neu=1 am Handy 10 Minuten spielen (Steine, Axt, Feuer, Nacht). Dann Grafik ⚙ → Messfahrt auf „Niedrig“, Ergebnis kopieren.
- Hochwasser echt sichtbar: Wasserfläche als eigenes, anhebbares Netz an Flüssen (statt nur Färbung). Danach Durchlauf-Test mit echten Aktionen.

## Ideen-Parkplatz
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
- Startwahl Region + Jahreszeit beim ersten Öffnen (Kurzbrief)
