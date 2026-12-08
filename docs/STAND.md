# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Erste Stunde, Welle 2 (08.12.)**: Flusspegel sichtbar (Ufer flutet bei Regen, nur Flüsse; Attribut `flut`), Standort übersteht Neuladen, Browser-Durchlauf `npm run durchlauf` (Seeds 7 + 1337 GRÜN: material → angekommen, Neuladen behält Schritt/Rucksack/Ort).
- **Taskforce „Die erste Stunde“ (07.12.)**, Plan `docs/plaene/TASKFORCE-ERSTE-STUNDE.md`: Wildgrund startet ohne `?ort` am Boden, ohne Werkzeug, am Nachmittag. Ziel-Zeile 🧭 (`erste-stunde.js`): Material → Steinaxt → Feuer von Hand → Nacht → Fluss. Spielstand wird gesichert. Turm über `?ort=turm`.
- **Fluss & Furt**: `fluss-pegel.js` (Pegel steigt verzögert bei Regen), `fluss-furt.js` (Tiefe, Strömung, Bremsen, Abdrift → `dienste.wasserAmSpieler`). Waten macht nass, Kälte nachts ohne Feuer gefährlich (`ueberleben-regeln.js`).
- **Grafikbudget**: Wolkenkugel 65k → 16k Dreiecke; Gelände „Niedrig“ `teilung` 0.95 → −31 % Dreiecke, −41 % Draw-Calls. Wald-LOD ist kein Engpass (`docs/TESTEN.md`).
- **KI-Arbeitsweise**: `AGENTS.md` (Kernregeln, „Mit Goi arbeiten“, Lernliste), Hooks `tools/ki/sitzung.mjs` + `tools/ki/waechter.mjs`, Skills `/parken`, `/lernen`, `docs/KI-SPICKZETTEL.md`.
- Davor: Wildgrund v0.3.0 (Zauberwerkstatt, Bannstein-Wellen), Talflug, Zauber-Sandbox.

## Läuft / kaputt
- Erste Stunde: Start, Ziel-Zeile und Feuerknopf headless geprüft (Seeds 7, 1337, 42). **Nicht geprüft**: kompletter Durchlauf bis zum Fluss, Furt bei Regen im Spiel, Spielgefühl der Kälte, Tod in der Nacht.
- Pegel-Bild nur mit erzwungenem Wert geprüft, nicht über echten Regen im Spiel. Strömung ist geschätzt (Flussnetz liefert nur ja/nein).
- Durchlauf testet beide Wege (umgangen + Furt durchwatet) und die Regenfolge (Furt 0,5 m → 1,3–1,7 m, Gefahr 0 → 1). Seeds 7 + 1337 GRÜN.
- Bildsatz Abnahme 4 (`docs/bilder/erste-stunde-abnahme-*`, Hochformat): Wald (Seed 7) stimmig. Steppe bei tiefer Sonne war zu dunkel → Fülllicht bei tiefer klarer Sonne +0.2 (`planet-lichtstil.js`), Vordergrund +28 % heller (`erste-stunde-abendlicht-vorher-nachher.png`). Bäume in der Steppe wirken noch spielzeughaft. Niedrig vs. Mittel kaum verschieden.
- Echte Handy-Bildrate fehlt weiterhin (Wolken-Pixelkosten, Teilung 0.95 beim Gehen: Aufpoppen?).

## Nächster Schritt
- Goi: https://oitow.github.io/pag/labore/erde/?neu=1 am Handy 10 Minuten spielen (Steine, Axt, Feuer, Nacht). Dann Grafik ⚙ → Messfahrt auf „Niedrig“, Ergebnis kopieren.
- Danach: PR der Taskforce „Erste Stunde“ prüfen und mergen.

## Ideen-Parkplatz
- Smoke-Test merkt kaputten Kachel-Worker nicht (Syntaxfehler in `kachel-bau.js` blieb grün) → Worker-Fehler im Smoke abfangen
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
- Startwahl Region + Jahreszeit beim ersten Öffnen (Kurzbrief)
