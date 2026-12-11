# 🌍 Klimazonen & lebendige Vegetation – Bauplan

> Goi (11.12.): „Bäume sehen gut aus, aber insgesamt zu viel. Mehr variieren, natürlicher, größer, kleiner.
> Jungle-Feeling, aber nicht überall; Tundra mit schneebedeckten großen Tannen/Kiefern oder Sequoia.
> Mit Agents die Welt füllen: Vegetation, Klima, Biome. Es ist alles noch kalt und steril.
> Erfinde 10 Klima-Biome, jede auf ihre eigene Art.“

**Spieler-Erfahrung:** Wer durch Wildgrund läuft, durchquert Gegenden, die man sofort wiedererkennt (eigene Bäume,
eigener Boden, eigenes Licht/Dunst) und die sich *warum* erklären (Klima, Küste, Höhe). Wälder haben Struktur
(Lichtungen, junge und alte Bäume, Gruppen) statt gleichmäßiger Dichte.

## Die 10 Klimazonen (Unterzonen der 10 Grundbiome)
Eine Zone liegt *in* einem Grundbiom und braucht zusätzlich Klima-Fenster + Ortsmerkmal + großräumige Flecken
(Zonen-Rauschen ~6–12 km) → **nicht überall**, sondern als erkennbare Gegenden. Außerhalb gilt das Grundbiom wie bisher.

| # | Schlüssel | Name | Wo (Klima / Ort) | Leitpflanzen | Boden | Licht / Dunst |
|---|---|---|---|---|---|---|
| 1 | `mammutwald` | Mammutwald | 5–14 °C, sehr feucht, küstennah | Mammutbaum 55–90 m, Tanne, Farn | rostrote Nadelstreu, Farn, Moos, Riesenstämme liegend | warmgoldene Lichtbahnen, grünlicher Dunst |
| 2 | `schneetaiga` | Schneetaiga | −9…1 °C, feucht genug für Wald | große Fichten/Tannen/Kiefern 25–45 m **mit Schnee** | Schnee, Zwergstrauch schaut raus | klar, blaue Schatten, warme tiefe Sonne |
| 3 | `dschungel` | Dschungel | > 21 °C, sehr feucht (Teil des Regenwalds) | Urwaldriese 40–70 m mit Brettwurzeln + Lianen, Palme, Baumfarn | rotbraune Laubschicht, Riesenblätter, Wedelfarn | feuchtwarmer Dunst, grünes Licht |
| 4 | `nebelwald` | Nebelwald | 10–20 °C in 900–2500 m, feucht (Tropen-/Subtropenberge) | bemooste Krüppel-Eichen, Baumfarne, Bromelien | leuchtend grünes Moos, Wurzeln | dichter weiß-grüner Nebel |
| 5 | `mangroven` | Mangrovenküste | > 20 °C, flache Küste/Flussmündung | Mangrove auf Stelzwurzeln im Flachwasser | grauer Schlick, Wurzeln | schwülwarm, silbriges Licht |
| 6 | `bambushain` | Bambushain | 12–22 °C, feucht (Flecken in Laub-/Regenwald) | Bambushorste 8–18 m | gelbliche Blattstreu, Moos | gefiltertes hellgrünes Licht |
| 7 | `goldwald` | Goldwald | 4–12 °C, mittel-feucht (Flecken in Misch-/Laubwald) | Ahorn rot, Birke gold, Buche kupfer | buntes Laub, Pilze | warm-golden, leichter Dunst |
| 8 | `bluetenhain` | Blütenhain | 9–17 °C, mäßig feucht (Wiesen am Laubwald) | blühende Kirschen, licht gestellt | Blumenwiese, Blütenblätter | weich, warm |
| 9 | `moorheide` | Moor & Heide | 0–9 °C, nass, flach, Tiefland | Krüppelkiefer, kleine Birken | lila Heidekraut, Wollgras, dunkle Moorlöcher | morgens Nebel, matt |
| 10 | `baobabsavanne` | Baobab-Savanne | > 22 °C, halbtrocken (Teil der Savanne) | Baobab 12–22 m, Schirmakazie | rote Erde, Termitenhügel, goldenes Gras | staubig-warm |

Später möglich (nicht in dieser Runde): Macchia, Salzpfanne, Vulkanflur, Pilzwald (Fantasy).

## Verträge (fest – Agents halten sich daran)
**K0 Zonen-Kern** `labore/erde/js/klimazonen.js` (reine Logik, ohne THREE, läuft auch im Worker):
```js
export const KLIMAZONEN = [{ key, name, biome:[BIOM…], boden:[r,g,b] /*lineare Albedo-Zielfarbe*/, bodenStaerke,
  baeume:[[art, gewicht, hMin, hMax]], unterwuchs:[[art, wahrsch., skala, tint?]], dichte /*Faktor Walddichte*/,
  dunst:{ farbe:[r,g,b], dichte }, licht:{ waerme } }, …];
export function klimazone(p, d, rausch) -> { i, w }   // i = Index in KLIMAZONEN oder -1, w = 0…1 (weicher Rand)
```
`p` = planet.probe-Ergebnis (temp, feuchte, h, wasser, meer, kueste, ufer, gebirge, vulkan …), `d` = Einheitsrichtung,
`rausch(x,y,z)` = Zonen-Rauschen −1…1 (planet-hoehe liefert es). Gleicher Seed → gleiche Zonen.

**K1 neue Baumarten** (Baumwerk, `engine/models/natur/baumwerk-arten.js` + `baumwerk-texturen.js` + `baumwerk.js`):
Schlüssel `mammutbaum`, `urwaldriese`, `baumfarn`, `mangrove`, `kirsche`, `baobab`, `krueppelkiefer`. Gleiches API wie die
7 Arten (`baueBaumwerk(art, seed, { lod, detail, rinde, alter })`), Budgets wie im Test (nah < 40k, mittel < 13k, weit < 1,5k).
Zusätzlich `laubAtlas(art, stil, { palette: 'herbst' })` → Herbstfarben (Ahorn rot, Birke gold, Buche kupfer).

**K2 Bodenpflanzen** (`engine/models/natur/pflanze-zonen.js` neu, Registrierung in `natur-assets.js`):
`heidekraut`, `riesenblatt`, `termitenhuegel`, `bambushorst` (8–18 m), `bromelie`, `bluetenblaetter`, `schneehaufen`.
Generator-Vertrag wie `docs/plaene/NATUR-ASSETS.md` (`erzeuge(typ, seed, opts) → { geometrie, hoehe, radius, stammRadius }`).

**K3 Schnee auf Bäumen** (`engine/render/baumwerk-material.js` + `labore/erde/js/wald-baumwerk.js`):
Uniform `bwSchnee` 0…1 (Material) bzw. je Instanz über die Farbe; Schnee liegt auf nach oben zeigenden Nadeln/Ästen
(Normale·oben + Rauschen), Stamm-Luvseite leicht. Labor: Regler „Schnee“.

**K4 Waldstruktur** (`labore/erde/js/natur-streu.js`, `waldmassstab.js`): Lichtungen, Gruppen, Altersklassen
(Baumwerk `alter` → junge Bäume schlank und klein, nicht nur kleiner skaliert), weniger Einheitsdichte, Waldränder.

**K5 Wärme & Leben** (`planet-lichtstil.js`, `dunst.js`, Bodenpalette): wärmeres Sonnenlicht/Fülllicht, Dunst je Zone,
Blüten/Pollen/Glühwürmchen als Akzente – Licht und Schatten haben Vorrang (Kurzbrief).

## Wer macht was (parallel, je Agent eigene Dateien)
| Teil | Wer | Dateien |
|---|---|---|
| K0 Zonen-Kern + alle Wildgrund-Anschlüsse (Streuung, Bodenfarbe, HUD, Sprungorte `?ort=zone-<key>`) | Hauptmodell | `klimazonen.js`, `natur-streu.js`, `natur.js`, `planet-hoehe.js` (Farbe/Rauschen), `planet-hud-text.js`, `planet-orte.js` |
| K1 Baumarten | Agent „Baumarten“ (bauer) | `engine/models/natur/baumwerk*.js`, Test |
| K2 Bodenpflanzen | Agent „Bodenpflanzen“ (bauer) | `engine/models/natur/pflanze-zonen.js`, `natur-assets.js`, Tests, `labore/natur/` |
| K3 Schnee | Agent „Schnee“ (bauer) | `engine/render/baumwerk-material.js`, `labore/erde/js/wald-baumwerk.js`, `labore/treeclaude/index.html` |
| K4 + K5 | Hauptmodell (danach ggf. Agent) | siehe oben |

## Abnahme je Teil
- Tests grün (`npm run test:schnell`, `npm test`), Budget-Test für neue Arten.
- Bild je neue Art (Tree Lab / Natur-Labor) und je Zone in Wildgrund (`?test=1&seed=7&ort=zone-<key>`), angesehen.
- Bildsatz vorher/nachher Seed 7 + 1337: Mischwald, Nadelwald, Regenwald – „zu viel“ vs. jetzt.
- Leistung: Flug durch den Wald nicht schlechter als vorher (SwiftShader-Vergleich, gleiche Kamera).

## Stand 11.12. (erste Runde fertig)
- K0 ✅ `klimazonen.js` (+ `zonenBoden`, `zonenBaum`, `ERSATZ`), Bodenfarbe in `planet-hoehe.js`, HUD, Sprungorte `?ort=zone-<key>` (Grobgitter → feine Nachsuche → freier Platz ohne Stamm, Blick in die Zone), Fernwald-Punkte je Zone (`kachel-bau.js`, Feld `fern`).
- K1 ✅ 7 Arten in `baumwerk-arten-zonen.js`, Herbst-Palette. In Wildgrund 2 Varianten je Zonen-Art; Varianten `ahornHerbst|birkeHerbst|bucheHerbst` (Herbstlaub) und `fichteSchnee|tanneSchnee|kieferSchnee` (Schnee) in `wald-baumwerk.js`.
- K2 ✅ `pflanze-zonen.js` + `pflanze-bambus.js`. K3 ✅ Schnee-Shader + Impostor-Schnee.
- K4 teilweise: Lichtungen (~200 m) und Gruppen (~40 m) in `natur-streu.js` (`waldGefuege`). Offen: Altersklassen über Baumwerk `alter`.
- K5 teilweise: wärmere Sonne/Füllung, Waldboden oliv-braun, Dunst + Sonnenwärme je Zone am Spieler (`planet.js` `zonenStimmung`). Offen: Pollen, Glühwürmchen, Blütenblätter im Wind.
- K1 Runde 2 ✅ Urwaldriese mit Schirmkrone + Lianen (`lianen`), Mangrove mit dicken Stelzbögen (`kindLv`, `dick` im Skelett). Offen: Kirsche im Tree Lab aus 12 m grau (Durchscheinen im Laub-Shader von `baumwerk-material.js`; Wildgrund nutzt das nicht), Krüppelkiefer eher Busch als Schirm.
- Fernfotos: Nadelbäume fielen im Atlas fast ganz durch (Alpha-Test), jetzt Deckung summiert (`baum-impostor` 1.7.1). Atlas 1–2 Formen je Art (43 Einträge). Bildsatz: `docs/bilder/klimazonen-seed7.jpg` (Fotos mit `&atlas=sofort`).
