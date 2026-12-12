# Bauplan: Funde aus der Community (Dezember 2026)

> Goi (12.12.): „Geh auf Reddit (proceduralgeneration, …), dort sind in den letzten Wochen gute Sachen mit GitHub gepostet.
> Mach einen Plan und lass 3 Agents dran arbeiten.“
> **Ehrlich vorweg:** Reddit sperrt KI-Zugriffe komplett (Abruf und Suche). Gesucht wurde deshalb direkt auf GitHub nach
> Projekten, die seit Oktober 2026 neu sind oder bearbeitet wurden, zu denselben Themen (Gelände, Erosion, Planeten, Bäume,
> Fernbäume, Wasser, Wolken, Three.js/WebGL2). Dorthin verlinken die Reddit-Beiträge ohnehin.

## 1 · Funde (nur freie Lizenzen übernehmen, Quelle im Code nennen)
| Projekt | Lizenz | Was es kann | Nutzen für Wildgrund |
|---|---|---|---|
| [omid3098/tangram-impostors](https://github.com/omid3098/tangram-impostors) (04.12.) | MIT | Fernbaum-Fotos (Impostoren) mit eng angepasstem Umriss aus 3–6 Dreiecken je Blickrichtung statt Rechteck; 1 Dreieck ganz fern | **Weniger durchsichtige Pixel** bei Fernwald → Handy-GPU entlastet (Paket A) |
| [gokayfem/glsl-studies](https://github.com/gokayfem/glsl-studies) (27.11.) | MIT | 572 WebGL2-Shaderstudien, davon **67 Geländeformen** mit Höhenfunktion in Metern (Turmkarst, Basaltsäulen, Tepui, Drumlins, Einschlagkrater …), dazu Rinden, Eis, Flechten | Neue **Landmarken-Formen** für den Geländeformen-Baukasten (Paket B); Material-Vorlagen später |
| [IanCadle/Ultra-Water](https://github.com/IanCadle/ultra-water) (28.10.) | MIT | FFT-Ozean für Three.js/WebGL2: Brandung, Schaum, Spülsaum, Glitzern, Kaustik, Auftrieb; **am Handy gemessen** (Adreno 732, 60 fps) | Küsten und Seen lebendiger, ohne zusätzliche Render-Durchläufe (Paket C) |
| [ZyFou/ProceduralTerrains](https://github.com/ZyFou/ProceduralTerrains) / [ProceduralPlanets](https://github.com/ZyFou/ProceduralPlanets) | MIT (Terrains), Planets ungeprüft | Three.js-Planet mit Quadtree-LOD, Volumenwolken, Atmosphäre | Vergleich für Himmel/Wolken – geparkt |
| [Fishypants/cloudscape](https://github.com/Fishypants/cloudscape) · [Ahmet-Dedeler/weather-study](https://github.com/Ahmet-Dedeler/weather-study) | MIT | Volumenhimmel im Browser · WebGL2-Wetter mit verzweigten Blitzen | Gewitter/Wolken – geparkt |
| [hxtnv/citygen](https://github.com/hxtnv/citygen) | MIT | Straßennetze und Blöcke für Three.js | Alte Straßen/Ruinen (Fundament F5) – geparkt |
| [IanCadle/ultra-elements](https://github.com/IanCadle/ultra-elements) | MIT | 39 Zauber-Effekte für Three.js/WebGL2 | Magie kommt später – geparkt |
| [xr843/insect-world](https://github.com/xr843/insect-world) | MIT | 63 Insekten komplett aus Code | Kleinleben (Glühwürmchen, Falter) – geparkt |
| [SkyeShark/SeedThree](https://github.com/SkyeShark/SeedThree) | MIT | Baum-/Pflanzengenerator (WebGPU) | Ideen für Baumwerk – geparkt |

Nicht übernehmen (Lizenz fehlt/unklar, nur ansehen): `koerye/foliage-mass-prototype`, `Leonxlnx/open-water`, `EX3D/treelab`, `billpwchan/sakura-fantasy`.
Fremdcode wird **nachgebaut, nicht kopiert**; wo Formeln/Shaderzeilen übernommen sind: Kopfzeile „nach <Projekt> (MIT, © Autor)“
und Eintrag in [`docs/FREMDCODE.md`](../FREMDCODE.md).

## 2 · Drei Pakete (je ein Agent, eigener Worktree, keine gemeinsamen Dateien)
| # | Paket | Dateien (nur diese) | Spieler merkt | Abnahme |
|---|---|---|---|---|
| **A** | **Tangram-Fernbäume** | `engine/render/impostor-umriss.js` (neu, reine Logik) + Test, `engine/render/baum-impostor.js` (Option `umriss`, 1.9.0) + Test | Fernwald ruckelt weniger am Handy, Bild gleich | Umriss-Fläche ≤ 70 % des bisherigen Rechtecks (Fichte, Eiche), kein abgeschnittener Baum (Pixeltest), Bild vorher/nachher gleich, Impostor-Zeit gemessen |
| **B** | **Neue Geländeformen** (Turmkarst, Basaltsäulen, Tafelberge, Drumlins) | `labore/erde/js/gelaendeformen/{turmkarst,basaltsaeulen,tafelberge,drumlins}.js` (neu), Eintrag in `index.js`, `gelaendeformen.test.mjs` | Neue Landmarken, die man von weitem erkennt und als Ziel wählt | Vertragstests grün, ms/Kachel +≤ 10 %, je Form ein Bild (Seed 7 oder 1337) angesehen |
| **C** | **Lebendige Küste** (Glitzern, Spülsaum, klares Flachwasser, Schaum altert) | `engine/render/wasser-ufer.js` (neu, GLSL-Bausteine) + Test, Haken im Wasserteil von `labore/erde/js/planet-oberflaeche.js` | Wasser glitzert in der Sonne, Wellen laufen den Strand hoch und hinterlassen nassen Sand | Bild Küste vorher/nachher (gleicher Seed + Kamera, Mittag + tiefe Sonne), kein neuer Render-Durchlauf, Bildzeit ±5 % |

**Verträge**
- A: `umrissPolygon(punkte2d, { ecken = 8, rand, grenze: S }) → Float32Array [x0,y0,…]` – konvexe Hülle, gierig auf ≤ `ecken` reduziert, umschließt
  alle Punkte (konservativ), liegt in ±S. Atlas: je Art × Blickrichtung ein Polygon in einer Datentextur; Vertex-Shader wählt das Polygon
  der gewählten Aufnahme (`iBild`, `iHoch`). `umriss: 0` = altes Rechteck. Geometrie: 8 Ecken (Fächer, 6 Dreiecke).
- B: jede Form `{ name, welle, gewicht(ort), dh(x, y, z, ort, feinste) }` wie die vorhandenen; billige Ablehnung zuerst; Gestein über
  `swVon(ort)` [Sandstein, Kalk, Granit, Schiefer, Basalt]. Neue Formen dürfen `entwurf: true` tragen, bis ihr Bild angesehen ist.
- C: `WASSER_UFER_GLSL` (Funktionen) + `wasserUferUniforms()`; JS-Spiegel der Wellenphase für einen Test. Nur Pixelrechnung, keine Textur-Durchläufe.

## 3 · Ablauf
1. Plan + `ARBEIT.md` (Hauptmodell) → 2. drei Agents parallel in Worktrees → 3. Hauptmodell führt zusammen, `npm test`,
Bilder ansehen (gucker), `STAND.md`, Push → 4. Goi testet am Handy.

## 4 · Stand
12.12.: Alle drei Pakete gebaut, zusammengeführt, `npm test` grün. A hat das Hauptmodell selbst gebaut (Agent durfte im Hintergrund keine Shell nutzen).
- **A** fertig: Fläche ~60 % (Buche 49 % … Mammutbaum 74 %), fern Gehrung +2 Bildpunkte (sonst wirkten ferne Kronen dünner – Mip-Saum), Bild gleich.
- **B** Turmkarst + Tafelberge aktiv; Basaltsäulen (Stufen nur 0,3–0,8 m) und Drumlins (zu schwach) bleiben `entwurf`.
- **C** Flachwasser + Schaum gesehen; Glitzern nur in einer Testszene, Spülsaum im Spiel nicht gesehen.
