# Lebende Welt – Nebenprojekt

Ziel: eine durch und durch physikalische Welt im Browser (Handy, WebGL2, PS2-Look): Sand, Wasser, Fels, Holz folgen denselben Regeln,
riesig wie Valheim/Enshrouded, aber lebendig. Gois Handy: **Weg B** (WebGL2 + Float-Rendertargets, kein WebGPU), Standard-Auflösung **PS2 640×448 Pixelzahl**.

## Stand (Labore)
| # | Labor | Ergebnis |
|---|---|---|
| 0/1 | `labore/fernsicht/` Gerätecheck + PS2-Look | Mali, nur WebGL2 · Voll 12 fps → PS2 35 fps |
| – | `labore/lebendes-tal/` CPU-Prototyp | bestätigt: Sand rutscht, Wasser verdrängt |
| 6 | `labore/lebende-zone/` GPU-Physik + Werkzeuge | läuft flüssig auf Gois Handy (256², 25 cm) |

## Nebenprojekt `labore/lebende-welt/` (Module, ES-Module, Build per spiel.json)
Gemeinsamer Zustand auf der GPU: Textur **A** = (Fels, Sand, Wasser, Nässe), Textur **F** = Fluss (L,R,B,T), Textur **M** (ab Phase 2) = (Material-ID, Zusammenhalt, frei, frei). Alle Längen in Metern, Mensch 1.8 m.

| Datei | Aufgabe | Vertrag (Kurzform) | Zuständig |
|---|---|---|---|
| `js/kontext.js` | WebGL2, Programme, Float-Rendertargets, Vollbild-Pass | `createKontext(canvas)` → `{gl, prog(vs,fs), rt(N,data), pass(p,dst,setup), vollbildVS}` | Kern |
| `js/welt-gen.js` | Seed → Tal (Erosion, Teich, Becken, Dünen, Bäume) | `erzeugeWelt({seed,N,CS})` → `{A, RA, baeume, spawn, quelle}` (rein, ohne GL) + Test | Kern → Größe |
| `js/sim.js` | Ablauf der Physik-Pässe, Hindernisse, Pinsel, Rücklesen, Bilanz | `createSim(ktx,{N,CS})` → `{start(A), schritt(p), hindernisse(liste), pinsel(b), lese(), boden(x,z), oberflaeche(x,z), zelle(x,z), bilanz, texA}` | Kern → Größe |
| `js/sim-wasser.js` | Shader Fluss + Wasser + Sedimenttransport | exportiert GLSL-Strings `FLUSS`, `WASSER` | Kern → Materialien |
| `js/sim-sand.js` | Shader Sand/Schüttwinkel + Pinsel + Fußtritt | exportiert GLSL-String `SAND` | Kern → Materialien |
| `js/render.js` | Gelände, Wasser, Meshes, Nachbearbeitung PS2 | `createRender(ktx,{N,CS})` → `{bild(szene)}` | Kern → Schönheit |
| `js/objekte.js` | Körper: Masse, Auftrieb, Rollen, Strömung | `createObjekte({boden,oberflaeche})` → `{neu(o), schritt(dt), liste}` (rein) + Test | Kern → Partikel/Körper |
| `js/spieler.js` | Laufen, Springen, Rutschen, Fußtritt | `createSpieler(welt)` → `{schritt(dt,eingabe), pos}` (rein) | Kern |
| `js/eingabe.js`, `js/ui.js` | Joystick, Kamera, Werkzeuge, Regler | DOM, keine Physik | Kern |
| `js/main.js` | Verdrahtung + Schleife | nur Aufrufe | nur Hauptmodell |

## Phasen (parallel nach Phase 1, je ein Branch, nur eigene Dateien)
1. **Kern** – `lebende-zone` 1:1 in Module zerlegen, gleiche Optik/Physik, `?test=1`. *(Branch `claude/lebende-welt-kern`)*
2. **Schönheit** (`render.js`, neu `js/himmel.js`, `js/gras.js`): Sonne + weiche Schatten aus Höhenfeld, Umgebungsverdeckung, Wasser mit Tiefe/Schaum/Glanz, Himmel mit Tageszeit, instanziertes Gras das sich beim Laufen biegt. Budget: ≥30 fps PS2 auf Gois Handy.
3. **Materialien** (`sim-sand.js`, `sim-wasser.js`, Textur M): Materialtabelle Fels/Erde/Sand/Kies/Schlamm mit Dichte, Schüttwinkel, Zusammenhalt; Erde + Wasser → Schlamm; nasser Sand hält Wände; Werkzeug „Erde“, „Kies“.
4. **Partikel & Körper** (`objekte.js`, neu `js/partikel.js`): GPU-Partikel (Spritzer, Brocken, Staub) die landen und ins Gitter zurückfallen (Hybrid); Baumstämme als Kapseln, Stapeln, Aufheben/Werfen.
5. **Größe** (`welt-gen.js`, `sim.js`, neu `js/fern.js`): Welt 2 × 2 km aus Seed; Physikzone 256² wandert mit (Gitter verschieben, Ränder aus Seed + Änderungsliste nachladen); fernes Gelände als Ringe mit abnehmender Auflösung; Zeit-LOD für ferne Flüsse.
6. **Zusammenführen** – Hauptmodell: `main.js`, Werkzeuge der Phasen in die UI, Messung auf dem Handy.

Messregel: jede Phase liefert Bildschirmfoto + HUD-fps (headless) und bleibt bei 256² flüssig. Was nicht auf dem Handy geprüft ist, steht im PR unter „Nicht geprüft“.
