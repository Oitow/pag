# PAG · Projektstruktur

**Wildgrund** ist der gemeinsame spielbare Einstieg für Welterkundung, Survival-Systeme und neue Technik. Der bestehende Pfad `labore/erde/` ist die Adresse der Welt. Die Startseite und die Doku nennen sie durchgehend **Wildgrund**.

| Pfad | Aufgabe |
|---|---|
| `index.html` | Pages-Startseite mit Wildgrund, Talflug und aktuellem Release |
| `projekt/` | Pages-Katalog für Labore und Archiv |
| `labore/erde/` | Wildgrund, mit Planet, Terrain-Streaming, Wald, Überleben und Talflug |
| `engine/` | Wiederverwendbare Module für Rendering, Welt, Figuren und Kampf |
| `labore/` | Isolierte Versuche und Vergleiche, zum Beispiel Wald-LOD und Atmosphärenlicht |
| `testfeld/` | Gemeinsames Engine-Testfeld für Integrationsarbeit |
| `erlenwacht/` | Eigenständiges RPG, das die Engine nutzt |
| `spiele/` | Eigenständige Prototypen und ältere Spielstände |
| `tests/`, `tools/` | Logiktests, Browser-Smoke-Tests, Build und Katalog |
| `docs/plaene/` | Fahrpläne und Entwürfe |

## Zusammenführung in v0.3.0

| Quelle | In Wildgrund spielbar | Im Katalog |
|---|---|---|
| Wildgrund | Aussichtsturm, Fernsicht, Geologie, Höhlen und Survival-Systeme | Baumgalerie und Technikdoku im Weltordner |
| Wald-LOD | Auswahl nach projizierter Baumgröße und Dreiecksbudget in der Hauptwelt und im Talflug. `waldpixel=0` ermöglicht den Vergleich. | Referenzlabor mit isolierter Messung |
| Atmosphärenlicht | Vier Ortszeit- und Wetterkombinationen im Talflug, gerendert mit Wildgrunds Himmel | Separater Lichtvergleich mit eigener Beleuchtungsabstimmung |
| Großzauber und Gegner | Zauberwerkstatt am aktuellen Standort mit Engine-Zauberbuch, Boden- und Zielreaktionen, Erdriss, Engine-Horde, Tornado, Erdwall und Flutwelle, dazu Explosion und Meteor mit Kratern im Planeten-Höhenfeld | Siebenteiliger Feldzug, eigenes Stufen- und Ausrüstungssystem, vollständiger Prototyp-Zauberkatalog und 1.500–12.000 Gegner der eigenständigen Zauber-Sandbox |
| Lebende Welt, Lebende Zone, Lebendes Tal, Gigantwelt | Weltstudien mit eigenen Renderern und Terrainmodellen | Archiv mit bisherigen URLs |

Die Duplikate im Menü sind aufgelöst. Die vier alten Zauber-Varianten und die Vollfassung stehen zusammen im Archiv. Alte URLs bleiben gültig, damit gespeicherte Links, Modulimporte und Testpfade weiter funktionieren.

## Versionsstände auf Pages

Die Version von Wildgrund steht mit Datum im Kopf der Startseite. Beim nächsten Wildgrund-Release beide Angaben dort gemeinsam aktualisieren. Für jede Labor- und Archivseite stehen Build-Kürzel und Datum des letzten Commits im jeweiligen Ordner daneben. Die Werte nach sachlichen Änderungen aus Git übernehmen, etwa mit `TZ=Europe/Copenhagen git log -1 --date=short-local --format='%cd %h' -- labore/figuren`.

Neue Experimente als Modul oder Labor verlinken. Systeme, die zusammenpassen, im vorhandenen Wildgrund testen. Dabei [Modulvertrag](MODULE.md) und [Wildgrund-Fahrplan](plaene/SUPERWORLD.md) beachten.
