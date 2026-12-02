# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Zauber-Sandbox Horde (02.12., `claude/zaubersandbox-horde`)**: statt 40 jetzt bis zu 1 500/4 000/9 000 Gegner (Niedrig/Mittel/Hoch, `?horde=N` bis 12 000) in `spiele/zaubersandbox/gesamt/` (Abschnitt `// === HORDE`). Datenfelder statt Objekte, Flussfeld 4 m (Dijkstra über mehrere Bilder verteilt, Wege um Wasser/Steilhang/Bäume, Eis begehbar), Nachbar-Raster 2 m, ferne Gegner nur jedes 2./3. Bild. Zeichnen: 2 Modelle × nah/fern, Bewegung im Vertex-Shader, Fackelträger leuchten, Kontaktschatten – 5 Draw-Calls. Alle Zauber, Trümmer und Elemente (Brand springt über, Kettenblitz durch Nasse, Eis zerspringt) treffen die Horde. Belagerung: jede Welle zusätzlich Horde über 1–4 Pässe (40·n^1,45); freier Modus: Knopf „Horde“ / Taste H
- **Superworld Turbo (01.12. nachts, `claude/superworld-turbo`)**: Bildrate-Ziel mit Auto-Auflösung (`labore/erde/js/leistung.js`, engine `qualitaet` 1.1 mit `besserAb`/`schlechtAb` für den Bildschirm-Anschlag), erkennt 60/90/120/144 Hz; Messfahrt/Benchmark (`messfahrt.js`, Grafik ⚙ oder `?mess=1`: Gehen → Umsehen → Tiefflug → Abstieg, Ø/1-%-tief-fps, Ruckler, Draw-Calls, GPU-Zeit, Kopieren); Schatten-Cache (`schatten-cache.js`): ruhende Sonnenschatten nur bei Bedarf neu, Figur/Tiere jedes Bild obendrauf, Licht-Sparen im Shader (Lichter ohne Helligkeit rechnen nichts); FPS im Kurz-HUD
- Messung SwiftShader (nur Vergleich, Mittel, 360×640): GPU 543 → 446 ms/Bild (−18 %), Draw-Calls 310 → 245, Dreiecke 924k → 736k. `?logtiefe=aus` (nur Messen) spart weitere ~9 %
- **Wildgrund Wald-Leistung (26.11. nachts)**: Regenwald 983k → 586k Dreiecke (Mittel): Astbäume-Stufen enger (18/36/62 m), Mittel-/Fern-Natur hinter der Kamera weg (Blickkegel, Neuaufbau bei Drehung > 20°), Baum-Fotos ohne dun…
- **Wildgrund Graben neu (26.11. abends)**: Graben/Aufschütten als feines Höhenfeld (`labore/erde/js/graben-feld.js`, 0,2 m, Gruben mit flachem Boden und ~60°-Wänden) statt Voxel-Säulen – keine Nähte/Stufen, keine Loch-Maske, K…

## Läuft / kaputt
- Horde 02.12.: headless geprüft (keine Konsolenfehler, alle 22 Zauber gegen 500 Gegner, Marsch 4 000 Gegner über 4 Pässe – nach 60 s ~75 % am Ziel, keiner hängt; Belagerung Welle 1–7, Lager-Schaden, Wellenende). Logik ~4,4 ms/Bild für 3 800 Gegner (Desktop-CPU), Flussfeld 5–6 ms verteilt. NICHT geprüft: echtes Handy (Bildrate Mittel 4 000), Gegner laufen noch durch Hütten/Zäune (nur Umweg-Kosten)
- Turbo 01.12.: Tests grün (Engine 890, `tests/erde-leistung`), Messfahrt headless komplett durchgelaufen, Schattenkarte geprüft (gespeicherte Karte = volle Karte, Würfel auf Bewegt-Ebene erscheint, unter Bäumen korrekt verdeckt). NICHT geprüft: echtes Handy (Auto-Auflösung pendelt? Takt 120/144 erkannt? Schatten-Zeichnen alle ~0,3 s spürbar?), Ultra (PCFSoft)
- Superworld-Küstenpanorama (30.11.): Seed-Suche und Wasser-/Fels-/Fernwald-Rendering im Chromium-Hochformat geprüft. Bildrate und Touch-Steuerung auf einem echten Handy stehen aus.
- Superworld-Gehboden (30.11.): Kontakt mit Feinkachel und Rückfall bei fehlendem Netz in Chromium geprüft. Die Sichtprüfung an einer 3D-Grabkante und ein Handytest stehen aus.
- Superworld-Direktstart (30.11.): Start zu Fuß, Positionspfeil und Kartenknopf in Chromium im Hochformat geprüft. Offen sind die Sichtprüfung der vollständigen 3D-Szene und der Test auf einem echten Handy.
- Erde Graben 26.11.: Erde-Tests grün, Bilder Grube (quer/hoch) ohne Konsolenfehler. NICHT geprüft: echtes Handy (Bildrate beim Graben, Ruckler beim ersten Schlag in einen neuen 19-m-Fleck ~20–40 ms), Tunnel gibt es vorerst nicht
- Erde Gras 26.11.: Erde-Tests grün, Bilder Wiese/Ufer/Küste ohne Konsolenfehler. NICHT geprüft: echte Bildrate am Handy (Gras Mittel ≈ 150k, Hoch ≈ 700k Dreiecke max.), Fliegen von oben nach unten am echten Gerät

## Nächster Schritt
- Vorschlag Fokus: Zauber-Sandbox = Flaggschiff. Nächste Stufen: (1) Horde am Handy messen, (2) Welt 512 m → mehrere km mit Fernsicht aus Wildgrund, (3) Pässe/Burgen als Verteidigungspunkte, (4) Geschichte/Ziele statt endloser Wellen
- Goi: Messfahrt am Handy laufen lassen (Grafik ⚙ → Messfahrt) und das Ergebnis schicken → danach gezielt optimieren
- Log-Tiefe ersetzen (Early-Z zurück, am Handy vermutlich mehr als die 9 % aus SwiftShader): zwei Tiefen-Durchgänge nah/fern statt `logarithmicDepthBuffer` in `labore/erde/js/planet.js`
- Superworld-Fahrplan weiter: Kollisionsabfragen für Assets (`docs/plaene/SUPERWORLD.md`)
- Goi entscheidet: welche Module zurück auf Stufe `testfeld` (alle 12 stehen noch auf `spiel`, damit Erlenwacht gleich bleibt); alte Branches/PRs #8 #9 #11 löschen?
- Am Handy spielen: Tutorial bis Brandt, Bildrate + Touch melden

## Ideen-Parkplatz
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
