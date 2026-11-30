# Lebende Welt – Testplan

Ziel: riesige Welt (Elden Ring / Dragon's Dogma / Valheim / Enshrouded), PS2-bis-Red-Dead-Look, minimal KB, alles aus einem Seed.
Je Technik ein Labor, gemessen auf Gois Android. Bestanden = stabile 30 fps (besser 60). Gewinner → „Lebende Welt v2“ (4 × 4 km).

| # | Labor | Frage | Ordner | Stand |
|---|---|---|---|---|
| 0 | Gerätecheck | WebGPU (Weg A, Compute) oder nur WebGL2 (Weg B)? | `labore/fernsicht/` | Gois Handy (Mali): **Weg B**, WebGL2 + Float-RT |
| 1 | PS2-Look | Wie viel Leistung spart 640×448 + Dithering + 15-Bit-Farbe? | `labore/fernsicht/` | Voll 12 fps → PS2 35 fps: **PS2-Auflösung ist Standard** |
| 2 | Fernsicht | 5–10 km Sicht: GPU-Terrain aus Seed (Clipmaps / Raymarching) | `labore/fernsicht/` | Grundlage drin |
| 3 | Weltgedächtnis | Erosion, Flüsse, Klima auf 512² → Biome, Wege, Orte | offen | |
| 4 | Vegetation | 1 Mio. Pflanzen: nah Modelle, fern Impostors, Gras instanziert | offen | |
| 5 | Licht | Höhenfeld-Schatten + AO, Tageszeit | offen | |
| 6 | Lebende Zone GPU | Sand/Wasser aus `labore/lebendes-tal` in Shader (Ping-Pong) | `labore/lebende-zone/` | gebaut (256²/512² à 25 cm) + Werkzeuge/Regler, Stein/Holz mit Auftrieb |
| 7 | Mikro-Voxel nah | Graben → feine Voxel im kleinen Radius | offen | |
| 8 | Speichern | nur Änderungsliste speichern | offen | |

Messregeln: feste Kamerafahrt, HUD mit fps/ms, „Ergebnis kopieren“ → Text an Claude schicken.
