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
Gemeinsamer Zustand auf der GPU (nur in der mitwandernden Physikzone N², Ursprung `ox,oz` in Weltzellen): Textur **A** = (Fels, lose Schicht, Wasser, Nässe), Textur **F** = Fluss (L,R,B,T), Textur **M** = (Material-ID, Zusammenhalt, frei, frei). Alle Längen in Metern, Mensch 1.8 m.
**Koordinaten:** nach außen immer Weltkoordinaten (Meter bzw. Weltzellen, Welt 2 × 2 km); innen lokale Zonenzellen. Shader, die Zonen-Texturen lesen, bekommen den Ursprung als Uniform `ZO` (Meter).

| Datei | Aufgabe | Vertrag (Kurzform) | Stand |
|---|---|---|---|
| `js/kontext.js` | WebGL2, Programme, Float-Rendertargets, Vollbild-Pass | `createKontext(canvas)` → `{gl, prog(vs,fs), rt(N,data), loesche, pass(p,dst,setup), bindTex, vollbildVS, leerVAO}` | Kern |
| `js/welt-gen.js` | Seed → Tal + Welt 2 × 2 km, Startmaterial | `erzeugeWelt({seed,N,CS})` → `{A, RA, M, baeume, spawn, quelle, rng}`; `createGrosseWelt({seed,N,CS})` → `{WELT, NG, saat(x,z,o,k,fein), saatM(x,z,o,k,fein), zone(ox,oz), zoneM(ox,oz), raZone, ht (Boden,lose,Wasser,Material), baeume, orte, quelle, …}`; `materialRegel(S,duene,ufer,hang)` (Dünen Sand, Hänge Erde, Flussbett/Ufer Kies) – rein + Test | Phase 3+5 ✔ |
| `js/aenderungen.js` | Weltänderungen je 16²-Kachel (A **und** M), Zone verschieben | `createAenderungen({K,saat,saatM})` → `{sichere(tx,tz,a,m), lade, ladeM, saatKachel, saatKachelM, anzahl, bytes}`; `zoneVerschieben(arr,N,ox,oz,dx,dz,aend,arrM)` → `[{lx,lz,daten,datenM}]` – rein + Test | Phase 5 ✔ |
| `js/sim.js` | Physik-Pässe, Zone mitwandern (Shift-Pass A/F/M), Hindernisse, Pinsel, Rücklesen, Bilanz | `createSim(ktx,{N,CS,K,WELT,abstand})` → `{start(A,p,{ox,oz,saat,saatM,M}), folge(px,pz), schritt(p), hindernisse, pinsel, ablage(tex), lese(), boden, oberflaeche, zelle, wasserstand, bilanz, daten, texA, texM, ox, oz, ursprung, zone, aend}` (alles Weltkoordinaten) | Phase 3–5 ✔ |
| `js/sim-wasser.js` | Shader Fluss + Wasser + Sediment (+ Material-Pass) | `FLUSS`, `WASSER`, `MAT_WASSER`; Kopf aus sim.js: `ld`, `randW(c,W)` (Zonenrand strebt zum Seed-Wasser), Materialtabelle, Textur M; Sediment `sOut(c,a,f)` je Material | Phase 3+5 ✔ |
| `js/sim-sand.js` | Shader Sand/Schüttwinkel je Material + Pinsel + Fußtritt | `SAND`, `MAT_SAND` (Pinsel-Modi graben/sand/fels/wasser/trocken/erde/kies) | Phase 3 ✔ |
| `js/material.js` | Materialtabelle Sand/Erde/Kies/Schlamm | `MATERIAL[id]`, `glslMaterial()`, `mische(teile,alt)` + Test | Phase 3 ✔ |
| `js/render.js` | Gelände (Material-Farbe, Schatten, AO), Wasser, Meshes, Stämme, PS2 | `createRender(ktx,{N,CS,oberflaeche,zufall})` → `{himmel, licht, neueWelt({RA,baeume}), ra(RA), bild(szene), pick(cx,cy)}`; `szene.zo` = Zonen-Ursprung, `szene.fern(setU)` | Phase 2+5 ✔ |
| `js/himmel.js` | Himmel, Tageszeit, gemeinsames Licht-GLSL | `createHimmel(ktx)` → `{zeit, berechne, setze(u), zeichne}`; `lichtGlsl(N,CS,SC,fogK)` (Uniform `ZO`, `schatten()` liest A in Zonenzellen) | Phase 2 ✔ |
| `js/gras.js` | Instanziertes Gras nahe der Figur | `createGras(ktx,{N,CS,licht})` → `{neueWelt(RA), zeichne(setup,texA,pl,TM)}` (pl Welt, setup setzt ZO) | Phase 2 ✔ |
| `js/fern.js` | Fernes Gelände, 4 Ringe bis ~1.6 km, Material-Farben, Tageslicht | `createFern(ktx,{V,WELT,NG,ht,saat,saatM,licht})` → `{aktualisiere(zone), zeichne(setup,zone)}` | Phase 5 ✔ |
| `js/partikel.js` | GPU-Partikel (Spritzer, Brocken, Staub), Masse über Ablage-Textur | `createPartikel(ktx,{N,CS,zufall,daten,ursprung})` → `{neu, schritt(dt,texA,px,pz), zeichne, ablageTex, luft, reset}` (Positionen in Weltmetern, `ZO` im Pass) | Phase 4 ✔ |
| `js/objekte.js` | Kugeln + Stämme (Kapseln), Auftrieb, Strömung, Kollision, Greifen/Werfen | `createObjekte({boden,oberflaeche,wasserstand,partikel,WORLD})` → `{neu, neuStamm, schritt(dt,sp), greife(sp), hindernisse(max), leeren, liste}` (rein) + Test | Phase 4 ✔ |
| `js/spieler.js` | Laufen, Springen, Rutschen, Fußtritt | `createSpieler({boden,zelle,wasserstand,zufall,partikel,WORLD,CS})` → `{schritt(dt,ein), pos, beginne, lande, koerper}` (Fuß in Weltzellen) | Kern ✔ |
| `js/eingabe.js`, `js/ui.js` | Joystick, Kamera, Werkzeuge (inkl. Erde, Kies, Stamm, Greifen), Regler (inkl. Tageszeit) | DOM, keine Physik | Kern ✔ |
| `js/main.js` | Verdrahtung + Schleife | nur Aufrufe; `?ort=tal|berg|fluss`, `?zeit=`, `?seed=`, `?n=512` | Zusammenführung ✔ |

## Phasen (parallel nach Phase 1, je ein Branch, nur eigene Dateien)
1. ✔ **Kern** – `lebende-zone` 1:1 in Module zerlegen, gleiche Optik/Physik, `?test=1`. *(Branch `claude/lebende-welt-kern`)*
2. ✔ **Schönheit** (`render.js`, neu `js/himmel.js`, `js/gras.js`): Sonne + weiche Schatten aus Höhenfeld, Umgebungsverdeckung, Wasser mit Tiefe/Schaum/Glanz, Himmel mit Tageszeit, instanziertes Gras das sich beim Laufen biegt. Budget: ≥30 fps PS2 auf Gois Handy.
3. ✔ **Materialien** (`sim-sand.js`, `sim-wasser.js`, Textur M): Materialtabelle Fels/Erde/Sand/Kies/Schlamm mit Dichte, Schüttwinkel, Zusammenhalt; Erde + Wasser → Schlamm; nasser Sand hält Wände; Werkzeug „Erde“, „Kies“.
4. ✔ **Partikel & Körper** (`objekte.js`, neu `js/partikel.js`): GPU-Partikel (Spritzer, Brocken, Staub) die landen und ins Gitter zurückfallen (Hybrid); Baumstämme als Kapseln, Stapeln, Aufheben/Werfen.
5. ✔ **Größe** (`welt-gen.js`, `sim.js`, neu `js/fern.js`): Welt 2 × 2 km aus Seed; Physikzone 256² wandert mit (Gitter verschieben, Ränder aus Seed + Änderungsliste nachladen); fernes Gelände als Ringe mit abnehmender Auflösung; Zeit-LOD für ferne Flüsse.
6. **Zusammenführen** – Hauptmodell: `main.js`, Werkzeuge der Phasen in die UI *(Branch `claude/lebende-welt-zusammen`, Phasen 2–5 vereint)*; offen: Messung auf dem Handy, Zeit-LOD für ferne Flüsse.

Messregel: jede Phase liefert Bildschirmfoto + HUD-fps (headless) und bleibt bei 256² flüssig. Was nicht auf dem Handy geprüft ist, steht im PR unter „Nicht geprüft“.
