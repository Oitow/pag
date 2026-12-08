# Taskforce „Die erste Stunde“ · Wildgrund als ein Spiel

> Stand 08.12.2026 · **Welle 0 + 1 erledigt**, **Welle 2 zum Großteil**: Pegel sichtbar (Attribut `flut`, nur Flüsse), Standort übersteht Neuladen, Browser-Durchlauf `npm run durchlauf` (material → angekommen + Neuladen). Offen: Furt-Durchwaten im Durchlauf, Handy-Messung (Goi).
> Ziel: ein neuer Spieler öffnet https://oitow.github.io/pag/labore/erde/ **ohne URL-Schalter**
> und erlebt die erste Stunde aus dem Kurzbrief. Keine neuen Showcases, keine neuen Proben – **zusammenführen und vertiefen**.

## Befund (warum genau das)
- Die Bausteine der ersten Stunde gibt es schon, aber nur als **getrennte Proben** hinter Schaltern:
  `?ort=wildstart` (ohne Werkzeug, Steinaxt), `&feuer=hand` (Feuer ohne Menü), `&abend=1` (erste Nacht),
  `?ort=flusskehre` (Weg zum Fluss), `&fundort=rastplatz`, `&clutter=1` (Fundgruppen). `planet.js` liest ~70 Schalter.
- Der normale Start ist der 280-m-Aussichtsturm – Ausblick statt Überleben.
- Das Kernbeispiel des Kurzbriefs (Furt vs. Regen vs. trockener Rücken) existiert als Mechanik noch nicht.
- Leistung: Gelände-Kacheln sind der größte Posten (~390 000 Dreiecke auf „Niedrig“), nicht der Wald (`docs/TESTEN.md`, 07.12.).

## Abnahme (gilt erst als fertig, wenn alles stimmt)
1. Standardstart, Seed zufällig oder gewählt: In ~30 Minuten ohne Anleitung von außen möglich:
   Material sammeln → Steinaxt → Feuer → erste Nacht überstehen → am Morgen einen Fluss überqueren **oder** bewusst umgehen.
2. Die Entscheidung am Fluss hat Folgen aus denselben Grundregeln (Wasserstand, Nässe, Kälte, Zeit) – keine Sondermechanik nur für Furten.
3. Kompaktes HUD, keine Entwickler-Overlays, Handy-Hochformat bedienbar. Spielstand übersteht Neuladen.
4. Bilder: 2 Regionen × (tiefe Sonne, bedeckt) × (Niedrig, Mittel), gleiche Kamera/Seed vorher/nachher, angesehen.
5. Messung am Xiaomi 14T (Goi, 10 min): Messfahrt Mittel, p95 ≤ 33 ms beim Gehen als Ziel – Ergebnis notieren, nichts versprechen.
6. `npm test` grün, Smoke ok. Alte Proben-Links funktionieren weiter.

## Spielablauf-Vertrag (gemeinsam für alle Agenten)
Zustände der ersten Stunde, verwaltet von **einem** Modul `erste-stunde.js` (T1), andere Module melden nur Ereignisse:
`ausgesetzt → material → werkzeug → feuer → nacht → morgen → fluss → angekommen`
- Ereignisse über `welt.dienste` (Vertrag `erweiterungen.js`): `gesammelt(art,n)`, `hergestellt(ding)`, `feuer(an|aus, ort)`,
  `uhr(stunde)`, `wasser(tiefe, stroemung)`, `zustand(waerme, naesse, leben)`.
- HUD zeigt nur **ein** aktuelles Ziel als kurzen Satz („Such zwei Steine“), keine Checklisten.
- Tod: vorerst wie heute. Strafen sind eine offene Designfrage (Kurzbrief) und **nicht** Teil der Taskforce.

## Wellen und Agenten
**Welle 0 · Fundament (Hauptmodell, seriell, zuerst)**
- W0.1 Inventar aller Schalter in `planet.js`: Tabelle „wird Standard / bleibt Probe / weg“ (`sucher`).
- W0.2 Messbasis: Messfahrt + Bildsatz vom aktuellen `main` festhalten (Vergleichsgrundlage für alles danach).
- W0.3 Andock-Punkte in `planet.js` für T1–T4 anlegen (je eine Import- + Aufrufzeile), danach fasst kein Agent `planet.js` an.

**Welle 1 · parallel (je ein Agent `bauer`, eigener Branch, nur eigene Dateien)**
| Team | Auftrag | Dateien | Abnahme |
|---|---|---|---|
| T1 Ablauf | Wildstart + Handfeuer + Erste Nacht + Rastplatz zu einem Standardpfad; Ziel-Satz im HUD; Spielstand | `wildstart.js`, `handfeuer*.js`, `erste-nacht.js`, `wildgrund-flussrast.js`, neu `erste-stunde.js` | Zustandsfolge als Test (reine Logik), Bild je Zustand |
| T2 Fluss & Furt | Pegel steigt mit Regen und sinkt danach; Tiefe + Strömung → Nässe, Abdrift, Zeitverlust; Furtstellen aus Flussnetz | neu `fluss-pegel.js` (+ Test), `flusskehre.js` | gleicher Ort trocken/Regen: Pegel und Folgen messbar verschieden |
| T3 Wärme & Nacht | Nässe, Kälte, Feuer, Nacht greifen zusammen (Nässe trocknet am Feuer, Kälte nachts ohne Feuer gefährlich) | Überlebens-Module (`ueberleben*.js`, `handfeuer-regeln.js` nur lesen) | Regeltests: Nacht ohne Feuer + nass = gefährlich, mit Feuer = sicher |
| T4 Leistung | Kachelbudget je Grafikstufe (größter Posten), Wolken-Pixelkosten auf Niedrig, Zeit bis steuerbar | `kachel-*.js`, `wolken.js`, `planet-grafik.js` | Messfahrt Niedrig: −25 % Dreiecke ohne sichtbare Löcher (Bild) |

Codi-Bereiche (Dämmerwald-Region, Waldsilhouetten) bleiben unberührt.

**Welle 2 · Zusammenführen (Hauptmodell)**
- Standardstart umstellen (nach Gois Entscheidung zum Einstieg), Proben bleiben als Links erhalten.
- `gucker`: Bildsatz aus der Abnahme; `pruefer` über den Gesamt-Diff; `tester`: `npm test`.
- Pages-Link + 10-Minuten-Handy-Checkliste für Goi. Ergebnis in `docs/STAND.md`.

## Regeln für jeden Agenten
- Lesen: `AGENTS.md`, diese Datei, `labore/erde/README.md` (Zeilenbereiche). Sonst grep.
- Höchstens 5 Tests, höchstens 2 Bilder je Auftrag. Keine Wegwerf-Skripte. Nicht committen – das Hauptmodell committet je Team.
- Bericht ≤ 8 Zeilen: Dateien, Tests, **nicht geprüft**, Wünsche an andere Teams.
