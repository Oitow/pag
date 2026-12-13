# 🌍 Wildgrund (Erde-Labor)

**[Biomreise ausprobieren](https://oitow.github.io/pag/labore/erde/?ort=wald&test=1&seed=1337&v=bio1)** · Rucksack mit I oder 🎒 öffnen. Unter **Gebiete** findest du die erste Fundtiefe. Grabe im Dämmerhain nach Mondstein, dann wähle **Herstellen → Regionale Funde**. Der Test speichert nichts.

**[Bergheim ausprobieren](https://oitow.github.io/pag/labore/erde/?ort=wald&test=1&stollentest=6&seed=1337&person=1)** · Im Teststollen waagerecht auf die Wand zielen, **Kammer** (B) drücken, dann **Bauen → Fundament → Setzen**. Zum Weitergraben den Baumodus beenden. Im normalen Spiel öffnet **Graben** (G) einen Gang in einem steilen Hang. Unter genügend Fels ersetzt **Kammer** das Aufschütten. Ein Ausbau hat bis zu 5,2 m Breite und mittig 3,65 m Höhe. Für lange Räume vorgehen und wiederholen. Die Testprobe speichert nichts.

Im Weltmenü öffnet **Zauberwerkstatt** die Werkzeuge direkt am Standort. Krater im freien Spiel werden gespeichert. Im Zauberbuch startet **Bannstein verteidigen** fünf Wellen. `messung=1` zeigt die p95-Bildzeit und zählt Bilder über 50 ms.

Erfundener Planet (Standard R = 100 km) vom Orbit bis zum Boden, zu Fuß begehbar, mit Geologie, Klima, Wetter, Natur und Graben.
Ausprobieren: `https://oitow.github.io/pag/labore/erde/` · Baum-Galerie: `labore/erde/baeume.html` (`?art=eiche`, `?zeit=herbst`, `?nah=1`) · Sprungmarken `?ort=turm|orbit|berg|kueste|fjord|strand|boden|himmel|fluss|ufer|see|vulkan|krater|wald|tafel|biom0…9|gestein0…4`
· Testschalter `?grafik=Niedrig|Mittel|Hoch|Ultra`, `?gras=0…4`, `?nei=-12` (Blick-Neigung °), `?info=kurz|aus`, `?ton=aus`, `?belichtung=1.3`, `?test=1` (kein Spielstand), `?hunger=0.2`, `?tasche=voll`, `?herstellen=offen`, `?bautest=1`, `?tiere=test|aus`, `?ueberleben=aus`, `?schmiedetest=1`, `?gleiter=1&flug=1` (300 m) / `&flug=800`, `?tagebuch=offen|aus`, `?feldtest=1`, `?wetter=regen|schnee|gewitter|nebel|sturm|klar`, `?uhr=19` (Ortszeit), `?seed=`, `?r=` (km), `?neu=1`, `?mess=1` (Messfahrt), `?ziel=60`, `?schattencache=aus`, `?logtiefe=aus` (nur Messen).

**Talflug & Zauberprobe**: [Starten](https://oitow.github.io/pag/labore/erde/?ort=talflug) oder im Menü unter **Welt**. Der Flug hält an der Feuerprobe, erreichbar auch über `&station=1`. Zielen über das Fadenkreuz, Zauber antippen oder **1–6** drücken. Bewegung und Umsehen stoppen den Autoflug. Explosion und Meteor verändern das Kugelgelände, die temporären Krater verschwinden beim Neuladen. `&waldpixel=0` vergleicht den herkömmlichen Wald-LOD.

**Die erste Stunde (Standardstart)**: Ohne `?ort` beginnt Wildgrund am Boden, ohne Werkzeug, am Nachmittag. Die Ziel-Zeile (🧭) führt: Steine und Stöcke → Steinaxt → Feuer von Hand → Nacht am Feuer → Fluss. Furten werden bei Regen tiefer und reißender (`fluss-furt.js`), Waten macht nass, nachts ohne Feuer wird es gefährlich. Spielstand wird gesichert. Plan: `docs/plaene/TASKFORCE-ERSTE-STUNDE.md`.

**Aussichtsturm** (`?ort=turm`): Das 280 m hohe, begehbare Deck. Im Ortsmenü geht es über **Turmfuß** zum Gelände und über **Aussichtsturm** zurück. Direkte Landungslinks mit `landung` steigen am Boden ein.

**Sichtweite testen** im Menü schaltet zwischen Auto, 4, 12 und 24 km um (`?sicht=4|12|24`). Der Fernwald lässt sich für einen direkten Vergleich aus- und einschalten. Die Anzeige meldet FPS, Draw Calls, Dreiecke, Kacheln und Auflösung. Der Orbit nutzt den natürlichen Horizont. Für vergleichbare Tests am selben Standort unter **Grafik ⚙** das Bildrate-Ziel ausschalten und warten, bis das Gelände bereit ist.

**Küstenpanorama** im Ortsmenü oder mit `?ort=fjord` öffnet eine prozedural gewählte Gebirgsküste im Flugmodus. Die Suche staffelt Wasser, Ufer und Bergketten im Blickfeld und läuft erst beim Sprung.

## Module (`js/`, reine Logik ohne THREE wo möglich → Tests in `tests/erde-*.test.mjs`)
| Datei | Aufgabe |
|---|---|
| `geologie.js` | einmal beim Start: Platten, Gebirge, Vulkane, Erosion, Flüsse, Seen, **Gestein**, **Klima** (Temperatur, Feuchte) |
| `klima.js` | Biome, Walddichte, Bodenfarbe, **Sonnenstand** (Drehachse y, Jahreszeiten), **Temperatur jetzt** (Tag/Jahr/Wetter) |
| `wachstum.js` | **was wächst wo**: Klimaansprüche je Baum/Feldfrucht → Eignung 0…1 |
| `boden.js` | **Bodenschichten** (Schnee → Oberboden → Unterboden → Gestein), Stoffe mit Härte, Erze/Funde |
| `ernte.js` | was gibt ein Baum/Busch/Fels, welches Werkzeug braucht es |
| `graben-feld.js` | **Graben/Aufschütten**: feines Höhenfeld (0,2 m) in ~19-m-Flecken, Gruben als Kegel (flacher Boden, ~60° Wände), gleich im Worker; Kacheln dort 1 Stufe feiner. `?grabtest=1` (Grube + Rampe + Hügel). Voxel-Gruben nur noch `?voxel=1` |
| `stollen-form.js` → `stollen.js` | **Stollen (Tunnel)**: waagerecht auf eine Wand mit Fels darüber zielen und graben → ~1 m je Schlag in den Berg (Blick deutlich hoch/runter = Rampe bis ~35°, sonst waagerecht). Form = Kette aus Kapseln (Ø 2,6 m, flacher Boden, 2,35 m hoch), gespeichert als Zahlenliste. Netz je 8-m-Würfel im Worker (Surface Nets 0,25 m, Licht fällt vom Mundloch ab), Höhenfeld wird im Shader genau im Hohlraum weggeworfen (Mundloch exakt, keine Säulen), Kollision Boden/Wände/Decke, Kamera bleibt im Stollen. Über Stollen legt `graben-feld` Flecken an (Op `mark`): Gelände fein, Kachel-Schürzen kurz. `?stollentest=1` (in der Grube vor dem Mundloch) · `2` (im Stollen) · `3` (von oben) · `4` (im Stollen, Blick hinaus) · `5` (vor der Grubenwand, selbst graben mit G) – alle mit Eisen-Spitzhacke |
| `hoehlen.js` | **Höhlen** aus dem Seed: Würfelseite in ~1,2-km-Zellen, in manchen eine Höhle – Eingang am steilen Hang (dahinter steigt das Gelände an), Gang als Kapsel-Kette (r 2–3,3 m, ab und zu Kammern ×1,6, manchmal Seitengang) leicht abwärts unter ≥ 2,5 m Fels. Gleiche Technik wie Stollen (Netz, Mundloch, Kollision), wird nicht gespeichert, Suche im Worker; Natur, deren Fuß im Mundloch stünde, wird weggeräumt. `?hoehle=1` (vor den nächsten Eingang stellen) · `2` (gleich drin) · `?hoehlen=aus` |
| `eingriffe.js` | **Graben/Aufschütten** als Höhenänderung + entfernte Natur, speicherbar |
| `voxel-erde.js` | **Voxel-Nahzone**: Graben/Aufschütten in Blickrichtung (Gruben, Tunnel) mit `engine/world/voxel-kugel.js`; Stoff je Voxel aus `boden.js`-Schichten, Gesteinsbänke; Loch-Maske im Bodenshader, Kollision (Boden/Wand/Decke), Kamera im Tunnel. Testschalter `?grabtest=1` (Grube) / `2` (im Tunnel). Plan: `docs/plaene/ERDE-FUNDAMENT.md` |
| `aktionen.js` | Spieler: graben, aufschütten, nehmen (Regeln + Eingriffe + Inventar) |
| `boden-netz.js` | Höhe des **gezeichneten** Kachel-Netzes an jedem Punkt → Natur sitzt genau auf dem sichtbaren Boden (auch an Klippen, nach Graben) |
| `planet-hoehe.js` | Höhe/Wasser/Farbe an jedem Punkt (Geologie + feines Rauschen + Flussbetten + Eingriffe) |
| `planet-baum.js`, `kachel-bau.js`, `kachel-strom.js`, `kachel-worker.js` | Würfel-Kugel-Quadtree, Kachelbau im Worker, nahtloser Austausch |
| `natur-streu.js` → `natur.js`, `wald-lod.js` | Waldgruppen und Lichtungen aus Weltkoordinaten, mit stabilen IDs für Spielstände. Birken, andere Laubbäume und Kiefern nutzen das Astbaum-Modell mit derselben Farbpalette in allen Stufen. Baumgröße, Kameradistanz und Geräteprofil bestimmen eine Mesh-Stufe. Mit Abstand übernimmt der Impostor aus sechs oder acht Blickrichtungen (2 Dreiecke pro Baum), dann der Fernwald. |
| `gras-teppich.js` | **Gras überall** auf der Grafikkarte: Höhenkarte der gezeichneten Kacheln (Ebene 5, alle ~20 m neu) → Halme in 2–3 Ringen um die Kamera (weltfestes Raster, Wind, Gegenlicht, Schatten), kein Gras im Wasser/in Gruben/an Steilhängen; Menge/Trockenheit je Punkt aus `kachel-bau.js` (`grasAm`). Regler „Gras“ aus…sehr viel, `?gras=0…4` |
| `zeit-wetter.js` | Uhr (engine `zeit`), Wetter (engine `wetter`), Regen/Schnee (engine `niederschlag`) auf der Kugel |
| `planet-panoramen.js` | sucht für den aktuellen Seed einen Aussichtspunkt an einer Bergküste |
| `planet-licht.js`, `planet-oberflaeche.js` | radialer Himmelsverlauf, gemeinsame Farben für Himmel und Wasser; Tiefenfarbe, Schaum, Felsfalten und pixelgefilterte Wellen |
| `planet-fernwald.js` | zeichnet einen Punkt pro Baum oder Baumgruppe mit eigenen Kronenprofilen und radialem Wuchs |
| `planet.js` | Seite: Steuerung, Kamera, Himmel, Sonnenschatten, Mond, Grafik-Stufe, HUD, Karte |
| `leistung.js` | **Bildrate-Ziel**: Auflösung passt sich an (engine `qualitaet`), erkennt den Bildschirm-Takt (60/90/120/144 Hz). Grafik ⚙ → „Ziel“, `?ziel=aus|30|60|90|120|max` |
| `planet-speicher.js`, `planet-kontext.js` | **Spielstand** über engine `speicher` (Schlüssel `wildgrund:<seed>-<r>`, alter Stand `erde-…` wird übernommen), sofort gesichert beim App-Wechsel, Hinweis wenn der Speicher voll ist; **WebGL-Kontextverlust** → Hinweis mit „Weiter“/„Neu laden“ statt schwarzem Bild |
| `planet-menue.js`, `planet-grafik.js`, `planet-eingabe.js`, `planet-hud.js` | Aus `planet.js` gelöst: Menü-Zustand, Grafikstufen/Regler, Touch-Stick/Tasten, Info-Text (4×/s statt jedes Bild) |
| `messfahrt.js` | **Messfahrt** (Benchmark, 30 s): Gehen → Umsehen → Tiefflug → Abstieg aus 3 km; Ø/1-%-tief-fps, Ruckler, Draw-Calls, GPU-Zeit. Grafik ⚙ → „Messfahrt“ oder `?mess=1` |
| `schatten-cache.js` | **Schatten-Cache**: ruhende Sonnenschatten nur bei Bedarf neu (statt jedes Bild), Figur/Tiere jedes Bild obendrauf; Licht-Sparen im Shader. Vergleich: `?schattencache=aus` |
| `erweiterungen.js` | Andock-Stelle für Spiel-Module (Vertrag oben in der Datei); Plan: `docs/plaene/ERDE-UEBERLEBEN.md` |
| `ueberleben.js` (+ `-regeln`) | Leben, Hunger, Durst, Körperwärme (Wetter, Nässe, Kleidung, Feuer, Dach), Essen, Trinken, Tod/Aufwachen, Lava |
| `herstellen.js` (+ `-daten`) | Herstellen-Fenster (engine `rezepte`), Stationen Lagerfeuer/Werkbank, Kleidung tragen |
| `bauen.js` (+ `-regeln`, `bauteile.js`) | Bau-Modus: Fundament, Wand, Dach, Treppe, Lagerfeuer, Werkbank – einrasten, Kosten, Abreißen |
| `gleiter.js` (+ `-physik`) | Gleiter: Flugphysik (Gleitzahl 9), Thermik über sonnigen Hängen und Kratern, Hangwind, Landung/Absturz, Fallschaden, Vario |
| `tagebuch.js` (+ `-daten`) | Ziele für die ersten Stunden (Feuer, Speer, Jagd, Hütte, Feld, Gleiter, Eisen) + Entdeckungen (Biome, Vulkan, Meer) |
| Schmiede (in `bauen*`, `herstellen-daten`) | Schmelzofen, Amboss; Holzkohle, Kupfer-/Eisenbarren, Kupfer-/Eisenwerkzeug – Stufen: Granit/Basalt ab Kupfer, Gold ab Eisen |
| `spielerfigur.js` | sichtbare Figur in der 3.-Person-Ansicht (Menü Ansicht „1./3. Person“, `?person=1`, `?figur=ritter`, `?koerper=organisch`) |
| `wolken.js`, `vulkan-rauch.js` | Wolkendecke nach Wetter/Wind (`?wolken=aus`), Rauchsäulen über den Kratern |
| `tiere.js` (+ `-regeln`) | Wild je Biom (Reh, Hase, Keiler, Wolf), Flucht/Angriff, Jagen → Fleisch, Fell, Knochen |

Aus der Engine (geteilt mit Naturstimmungen/Gigantwelt): `engine/models/natur/naturfundus.js`, `landschaftsgruppen.js` (Wollgras, Pilzholz,
Flechtenbank), `fundmodelle.js` (Erzbrocken, Ammonit, Quarzdruse – liegen nach Gestein halb im Boden), `engine/render/mond.js` (`nachtseite: 'durchsichtig'`).
Testschalter `?ort=gestein0…4` (je Gesteinsart), `?zeige=<art>` (vor das nächste Stück dieser Art stellen).
Grafik: Stufe Niedrig/Mittel/Hoch/Ultra (Knopf „Grafik“, Handy = Mittel) + Fenster „Grafik ⚙“ mit einzelnen Reglern
(Auflösung, Gelände-Detail, Natur-Weite, Schatten nah 1024–4096, **Bergschatten** `fernschatten.js` (zweite grobe Schattenkarte ±1,6 km,
selten neu gerendert, Floating-Origin-Matrix), **Gelände-AO** (`hohl` aus der Krümmung in `kachel-bau.js`), Wasser einfach/Wellen/Kräusel, Dunst);
eigene Einstellung wird gespeichert. Topografie (`planet-hoehe.js`): Tafelberge/Terrassen + Schluchten in trocken-warmen Gegenden, Küstenklippen,
schärfere Grate + Kare im Hochgebirge, Felsbänder, Schutthalden. Das HUD zeigt,
welche Natur-Arten die meisten Dreiecke kosten.

## Assets – Vertrag (für jede KI, die daran arbeitet)
- Quellen: `engine/models/natur/naturfundus.js` (`baueNaturAsset(art, seed)` → Mesh), `engine/models/natur/landschaftsgruppen.js` (`baueGruppe(art, seed)`)
  und `engine/models/natur/natur-assets.js`.
- Ursprung am Fußpunkt, **+Y = oben**, Maße in Metern, eine Geometrie mit Vertexfarben (optional Attribut `wind` 0…1).
- **Größe egal**: `natur.js` bringt Bäume u. a. auf `ZIEL_HOEHE` (m). Neue Zielhöhe → dort eintragen.
- **Namen und Funktion nicht umbenennen** – sonst findet die Welt das Asset nicht.
- **Neue Art** sichtbar machen: in `natur-streu.js` in `STREU_ARTEN` + Regel (Baum: `wachstum.js` PFLANZEN; Boden: `BODEN` je Biom),
  in `ernte.js` was sie gibt. Fundus-Art zusätzlich in `natur.js` `FUNDUS` (Gruppe: `GRUPPEN`).
