# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **KI-Arbeitsweise (07.12.)**: `AGENTS.md` mit 6 Kernregeln, „Mit Goi arbeiten“ (Ergebnis zuerst, eine Frage, Ideen parken) und Lernliste. Claude-Hooks: `tools/ki/sitzung.mjs` (Stand beim Start), `tools/ki/waechter.mjs` (sperrt `main`, `--force`, `dist/`, Katalog). Skills `/parken`, `/lernen` neu. Spickzettel: `docs/KI-SPICKZETTEL.md`.
- **Wildgrund v0.3.0 (04.12.)** – Zauberwerkstatt im laufenden Spiel, Elementreaktionen, Urgewalten und fünf Bannstein-Wellen. Bildgrößen-LOD gilt auch im freien Spiel. Die Feuerprobe lässt sich mit laufender p95-Messung öffnen.
- **Wildgrund v0.2.0 (04.12.)**: Pages priorisiert Wildgrund und Talflug. Katalog mit Datum und Build für die Labore, Archiv für ältere Prototypen und Zauber-Varianten. Pfadübersicht und Integration in [STRUKTUR.md](STRUKTUR.md).
- **Talflug**: Geführte Route in einem prozedural gewählten Flusstal mit Pause, Freiflug und Feuerprobe. 192 Gegner, Explosion, Meteor, Tornado, Erdwall und Flutwelle. Krater laufen durch das Höhenfeld und den Kachel-Worker. Vier Lichtstimmungen.
- **Wald im Talflug**: Bildschirmgröße mit Hysterese, Dreiecksbudget nach Grafikprofil. Vergleich über `&waldpixel=0`, freies Erkunden mit dem neuen Modus über `?waldpixel=1`.
- **Zauber-Sandbox (02.12.)**: Eigenständige Fassung mit 22 Zaubern und Belagerung. Im Archiv referenziert.

## Läuft / kaputt
- Talflug: Chromium im Hochformat mit Touch-Eingaben geprüft. Geführter Flug, Pause, Feuerprobe, zwei Horden, alle sechs Aktionen, zwei Krater und separater Spielstand. Aufnahmen von Welt, Feuerprobe und Pages angesehen. Echte Android-Bildrate und Touch-Gefühl stehen aus.
- Zauber-Sandbox: Alle 22 Zauber und große Horden waren separat headless geprüft. Großhorde, Zauberbuch und Elementketten bleiben eigene Systeme der Sandbox.
- Turbo und Wald: Messfahrt und Qualitätsregler gehören zur Welt. Vergleich am echten Gerät steht aus.

## Nächster Schritt
- Wildgrund als Hauptwelt testen. Auf dem Handy dieselbe Talflug-Strecke mit und ohne neuen Wald-LOD messen, danach die Grafikbudgets abstimmen.
- Zauber und Gegner im Wildgrund weiterentwickeln. Als Nächstes Reaktionen auf Gelände und Vegetation aus dem separaten Zauber-Prototyp am gemeinsamen Weltadapter testen.
- Offene ältere PRs für Himmel, Wasser und Kacheln gegen die aktuelle Engine prüfen. Stand und Einstieg je Bereich im Projektkatalog nachführen.

## Ideen-Parkplatz
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
