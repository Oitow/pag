# Stand

> Wird von `/ende` überschrieben und von `/start` gelesen. Höchstens 35 Zeilen. Dauerhafte Festlegungen: `docs/ENTSCHEIDUNGEN.md`.

## Zuletzt gemacht
- **Zauber-Sandbox Feldzug (03.12. nachts, `claude/zaubersandbox-feldzug`)**: Menü „Feldzug: Die Wichtflut“ in `spiele/zaubersandbox/gesamt/` (Abschnitt `// === FELDZUG`). 7 Kapitel mit Geschichte und Ziel: Koboldsenke → Waldrandlager → Truhe der Wächter → Burghof-Troll → **Bannstein in der Burgruine halten** (4 Horden-Wellen) → **Aschetroll** am Vulkan (Boss) → **Finale: Dorf-Bannstein gegen die Flut aus allen 4 Pässen + 2 Trolle**. Ziel oben rechts mit Pfeil + Entfernung, Lichtsäule über dem Ziel, Raute auf der Karte, Balken „Bannstein“. Fällt der Stein: Kapitel neu. Eigene Figur + Kapitel gespeichert (Fortsetzen im Menü). URL: `?modus=feldzug&kapitel=1..7&test=1&ort=bannstein|ziel`, auch `?modus=frei|belagerung`
- **Hindernis-Raster (1 m)**: stehende Bauteile (Hütte, Turm, Zaun, Brunnen, Burgmauern) sperren Horde und Kobolde/Orks (Gleiten an der Wand, Flussfeld meidet verstellte Zellen); Eingestürztes sperrt nicht mehr – behebt „Gegner laufen durch Hütten“
- Horde 02.12.: bis 1 500/4 000/9 000 Gegner (Niedrig/Mittel/Hoch), Flussfeld 4 m, 5 Draw-Calls; Superworld Turbo 01.12.: Auto-Auflösung, Messfahrt, Schatten-Cache

## Läuft / kaputt
- Feldzug 03.12.: headless alle 7 Kapitel bis „Das Tal ist gerettet“ durchgespielt (Ziele per Testhaken erfüllt), Bannstein-Fall → Kapitel neu geprüft, Menü/Pause/Fortsetzen, getrennte Spielstände. Bilder (Hochformat) angesehen: Geschichtskarte, Ziel-HUD + Pfeil, Bannstein leuchtet, Horde umringt ihn im Burghof, Dorf-Finale, Aschetroll mit Bossbalken. 0 von 1 520 Wichten in Hindernissen. Belagerung + freier Modus mit Horde ohne Fehler
- NICHT geprüft: echtes Handy (Bildrate im Finale mit ~3 000 Wichten auf Mittel), **Balance** (Bannstein 350/600 Leben, Wellengrößen, Aschetroll ~1 500 Leben – nur geschätzt, nie von Hand gespielt), Lauf­wege zu Fuß zwischen den Kapiteln
- Smoke: 6 Orte (naturstimmungen, autobattler, planet, sammelspiel, siedlung, voxel-tiere) scheitern in der Cloud nur an fehlendem Netz (CDN) – nicht angefasst
- Ältere offene Punkte: Turbo/Horde/Wildgrund-Gras/Graben nie am echten Handy gemessen (siehe Messfahrt)

## Nächster Schritt
- Goi: Feldzug am Handy spielen – https://oitow.github.io/pag/spiele/zaubersandbox/gesamt/ (nach dem Merge) – und sagen: zu leicht/schwer? Wo langweilig? Bildrate im Finale?
- Danach Balance in `FZC` (Abschnitt `// === FELDZUG`, Spalte `P`: Sekunde, Anteil, Richtungen, Troll) und `def.max` anpassen
- Ausbau: Kapitel für Frostsee und Sumpf (dritter/vierter Bannstein), Bannstein-Licht als echtes Licht, Wichte zerlegen Zäune statt nur davor zu stehen
- Weiter offen: Welt 512 m → mehrere km mit Fernsicht aus Wildgrund; Log-Tiefe in `labore/erde/js/planet.js` ersetzen; Kollision für Assets (`docs/plaene/SUPERWORLD.md`)

## Ideen-Parkplatz
- Feldzug: Begleiter (gerettete Dorfbewohner), Belagerungsgeräte der Wichte, Nacht-Kapitel mit Fackel-Wichten
- SDF-Kreaturen und -Zauber, Splat-LOD nach Entfernung, Koloss-Silhouette fern zwischen den Stämmen
- Sammelspiel mit den Voxel-Tieren; Händler in Erlenwacht; Dungeons
