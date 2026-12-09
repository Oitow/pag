# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Licht & Grafik G1 (09.12.)**, Plan `docs/plaene/LICHT-GRAFIK.md`: Sonnenabgewandte Hänge waren fast schwarz (Sonne : Himmel 6 : 1). Jetzt ≈ 2,3 : 1 plus warm-grünlicher Bodenreflex von sonnigem Gras; Schatten bleiben blaugrau-farbig. Fester Bildsatz `tools/bildsatz-wildgrund.mjs` (2 Seeds × Start/Gegenhang × Mittag/Abend/Bedeckt), vorher/nachher `docs/bilder/licht/g1-*.png`.
- **Oberfläche neu (09.12.)**, Plan `docs/plaene/UI-NEU.md`: eine CSS-Datei (`wildgrund-ui.css`), ein UI-Modul (`js/planet-ui.js`). Oben Status (Biom · °C · Uhr, ❤ 🍖 💧 als Balken) + Ziel-Pille, rechts 🕊/☰ + runde Karte; unten Werkzeug-Leiste (⛏ ⛰ 🪨 ✨ 🔨 …), großer runder ✋, ▲; Kontext-Knöpfe stapeln über ✋; Menü als Blatt (Spiel / Ansicht / Orte & Tests). Bilder `docs/bilder/ui-neu-*.png`.
- **Fundament F6 Großzauber (09.12.)**: ✨ Zauber-Fächer mit ☄ Meteor (Krater + Brocken), ⛰ Berg, 🧱 Erdwall, ⚡ Erdriss – zielen mit dem Fadenkreuz, Gelände ändert sich dauerhaft (Journal), Neuladen gleich, Bauten darüber stürzen ein.
- **Fundament F4 Bauen (09.12.)**: Neues Bauteil Pfosten; Boden und Dach brauchen zwei Träger. Fundamente ebnen den Boden darunter (Gelände-Journal). Pfosten abreißen oder Hütte untergraben → was nicht mehr hält, kippt um und zerfällt in Bretter, Steine, Späne; Bretter bleiben liegen (✋ Nehmen = +1 Holz). Testszene `?bautest=4` (Hütte am Hang + Unterstand auf 2 Pfosten).
- **Fundament F5 Uralte Welt (09.12.)**: Fundorte aus dem Seed – Menhire, Steinkreise, Turm- und Hausruinen, Riesenskelette, dazwischen alte Straßen aus verfallenem Pflaster (etwa ein Fundort je 500 m Weg). Hingehen → „Fundort entdeckt“ (gespeichert), Mauern haben Kollision. Kleinzeug überall zum Aufheben: Äste (= Stöcke für die Ziel-Zeile), Steine, Knochen, Scherben, alte Münzen. Engine: `fundorte.js`, `kugelraster.js`, Modelle Ruine/Menhir/Steinkreis/Riesenknochen/Kleinzeug.
- **Fundament F3 Leichtphysik (09.12.)**: Bäume fallen wirklich – Axt auf Baum, er kippt vom Spieler weg, schlägt auf, bleibt liegen; ✋ Nehmen am Stamm gibt Holz (`baumfall.js`, Engine `kippkoerper.js`). Gemeinsamer Physik-Dienst für Brocken und Späne mit Handy-Budget (30 Hz, 24 wach) und Messzeile „Physik“ im Debug-Panel; Testknopf `?einschlag=1` (Krater + 20 Brocken).
- **Fundament F2 + F1-Schnitt (09.12.)**: Ein Gelände-Journal (`engine/world/gelaende-journal.js`) für alles Graben, Aufschütten, Krater, entfernte Natur und Stollen – ein Spielstand-Feld `gelaende`, alte Stände werden übernommen. 200 Schläge + 10 Krater → nach Neuladen exakt gleich, Spielstand 15 KB. Gehphysik → `planet-gehen.js` (`planet.js` jetzt 1654 Zeilen).
- **Fundament F0 + F1 (09.12.)**, Plan `docs/plaene/FUNDAMENT.md` (Fundament vor Grafik, Goi: Ja): `engine/world/nahwelt.js` = flache Karte um den Spieler auf der Kugel → Engine-Physik läuft in Wildgrund. Erstes Beispiel `lose-dinge.js`: „🪨 Werfen“ (unter Werkzeuge), Steine rollen den echten Hang hinab, „Nehmen“ hebt sie auf, werden gespeichert. `planet.js` 2158 → 1785 Zeilen (Startorte → `planet-startorte.js`).

## Läuft / kaputt
- G1: Bildsatz gemessen (Bildmitte, 0–255): Gegenhang mittags 97 → 108, dunkelste 5 % 32 → 48; Abend 62 → 83; Bedeckt 112 → 122 (nicht ausgewaschen). Kosten 0 (nur Lichtwerte). **Nicht geprüft**: echtes Handy (Helligkeit im Sonnenlicht draußen). **Offen für G2**: Fels ist neutral grau und die sonnige Steppe wirkt fast weiß-gebleicht.
- F6 + UI: `npm test` grün (Smoke 33 Orte), Durchlauf GRÜN; headless Seed 1337: 4 Zauber ändern die Höhe am Ziel (−2,8 / +7,5 / +3,9 / −2,1 m), Neuladen gleich, teuerster Stoß ≤ 5 ms JS; Zauber-Fächer mit echten Knöpfen geprüft. **Nicht geprüft**: echtes Handy (Bildrate beim Zaubern, Bedienung der neuen Leiste), Querformat, A−/A+, Safari/Firefox. **Nicht gebaut**: Senke fluten, Steinbrücke, Engine-Großzauber (Welle/Sturm) über die Nahwelt; Zauber kosten nichts. **Bekannt**: Meteor-Einschlag = große helle Kuppel (Grafik später); Durchlauf war beim UI-Bau einmal rot (Feuer zielen, Seed 1337) – danach grün.
- F4: `npm test` grün (Smoke 33 Orte), Durchlauf Seeds 7 + 1337 GRÜN, headless Seed 1337 `?bautest=4`: Pfosten weg → Dach stürzt ein, Grube → ganze Hütte stürzt ein (25 Bretter, 18 Steine), Neuladen gleich. **Nicht geprüft**: echtes Handy, Bauen von Hand mit Pfosten im Spiel. **Nicht gebaut**: Baustoffe aus `boden.js`, gemeinsamer Stützgraph mit `engine/world/bauplan.js`. **Achtung**: neue Dächer auf nur einer Wand gehen nicht mehr (2 Träger).
- F5: `npm test` grün (1141, Smoke 33 Orte), Abnahme `tests/erde-fundorte.test.mjs` (Seeds 7 + 1337: ≥ 3 Fundorte auf 10 min Weg in 3 von 4 Richtungen), headless Seed 1337: entdecken, aufheben, Kollision, Neuladen OK; Kleinzeug auf „Niedrig“ +6–7 Draw-Calls, +4 % Dreiecke, < 0,05 ms. **Nicht geprüft**: echtes Handy (Bildrate), Fundorte in Wüste/Schnee im Bild. **Bekannt**: Steine im Gegenlicht fast schwarz (Licht später).
- Erste Stunde: Start, Ziel-Zeile und Feuerknopf headless geprüft (Seeds 7, 1337, 42). **Nicht geprüft**: kompletter Durchlauf bis zum Fluss, Furt bei Regen im Spiel, Spielgefühl der Kälte, Tod in der Nacht.
- Pegel-Bild nur mit erzwungenem Wert geprüft, nicht über echten Regen im Spiel. Strömung ist geschätzt (Flussnetz liefert nur ja/nein).
- Durchlauf testet beide Wege (umgangen + Furt durchwatet) und die Regenfolge (Furt 0,5 m → 1,3–1,7 m, Gefahr 0 → 1). Seeds 7 + 1337 GRÜN.
- Bildsatz Abnahme 4 (`docs/bilder/erste-stunde-abnahme-*`, Hochformat): Wald (Seed 7) stimmig. Steppe bei tiefer Sonne war zu dunkel → Fülllicht bei tiefer klarer Sonne +0.2 (`planet-lichtstil.js`), Vordergrund +28 % heller (`erste-stunde-abendlicht-vorher-nachher.png`). Bäume in der Steppe wirken noch spielzeughaft. Niedrig vs. Mittel kaum verschieden.
- Echte Handy-Bildrate fehlt weiterhin (Wolken-Pixelkosten, Teilung 0.95 beim Gehen: Aufpoppen?).

## Nächster Schritt
- Goi: https://oitow.github.io/pag/labore/erde/?seed=1337&neu=1 → zum Talhang östlich vom Start laufen (mittags / abends): Schattenseite lesbar statt schwarz?
- Danach: G2 Farbe & Material (Fels/Boden je Geologie, Steppe nicht gebleicht, Vegetation mit Farbstreuung).

## Ideen-Parkplatz
- Smoke-Test merkt kaputten Kachel-Worker nicht (Syntaxfehler in `kachel-bau.js` blieb grün) → Worker-Fehler im Smoke abfangen
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
- Startwahl Region + Jahreszeit beim ersten Öffnen (Kurzbrief)
