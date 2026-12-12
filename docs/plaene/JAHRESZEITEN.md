# Jahreszeiten in Wildgrund (J0–J5)

**Ziel für den Spieler:** Die Welt lebt durchs Jahr. Im Frühling blühen Kirschen und das Laub treibt hellgrün aus.
Der Sommer ist satt. Im Herbst färben sich Buchen, Ahorn und Birken gelb, orange und rot, dann fallen die Blätter.
Im Winter stehen kahle Laubbäume zwischen verschneiten Tannen, auf dem Boden liegt Schnee. Die Tropen bleiben grün,
und die Savanne wird in der Trockenzeit gelb. Start-Jahreszeit und Startregion sind wählbar (Kurzbrief „Einstieg“).
Standard ist ein gemäßigter Sommer.

Eine Uhr gibt es schon (`engine/core/zeit.js`: 7 Tage je Jahreszeit, `jahresAnteil`). Sonne und Temperatur folgen ihr
bereits (`klima.js`). Ab jetzt folgt ihr auch das Aussehen.

## Verträge (fest – J1–J4 halten sich daran)

1. **Phänologie = eine Formel** (`engine/world/phaenologie.js`, getestet; JS und GLSL rechnen gleich):
   - Klima: `vec3 klima = (tMittel °C am Ort, feuchte 0…1, sinBreite)`
   - `vec4 jzPhaeno(klima, jahr)` liefert `(laub, herbst, bluete, schnee)`, `float jzGruen(klima, jahr)` liefert `gruen` (alle Werte 0…1).
   - `laub` = Belaubung sommergrüner Arten (inklusive Abwurf in der Trockenzeit).
   - `herbst` = Färbung des Laubs, das noch hängt.
   - `bluete` = kurzer Puls im Frühling.
   - `schnee` = Schneedecke; sie fällt sofort mit dem Frost und taut verzögert.
   - `gruen` = Saft im Gras (0 bedeutet Stroh: Winterruhe oder Dürre).
   - `klima.tempJetzt` nutzt denselben Jahresgang (`jahresTemp`).
2. **Jahr im Shader:** `uJahr` aus `labore/erde/js/jahreszeit.js`.
   - Dasselbe Objekt als Uniform einhängen (`uniforms.uJahr = uJahr`), nie kopieren.
   - `planet.js` setzt es je Bild aus der Uhr.
   - GLSL über `PHAENOLOGIE_GLSL` (wird von `jahreszeit.js` weitergereicht).
3. **Klima je Ding:** Attribut `jzKlima` (vec3, gleiche Belegung wie oben). Es ist schon da:
   - Jede Natur-Instanz (`natur.js`, InstancedBufferAttribute je Topf), aus dem Kachelklima `klima` von `natur-streu.js` mit Höhenkorrektur.
   - Jeder Geländepunkt (`kachel-bau.js`, Attribut der Geländekachel).
   - Jeder Fernwald-Punkt (`kachel-bau.js` → `fernBaeume`, Attribut der Punkte).
4. **Wie eine Art reagiert:** `jzArt(art)` aus `jahreszeit.js` liefert `{ typ: 'ohne'|'immergruen'|'sommergruen'|'kraut', bluete: [r,g,b]|null, minHerbst, minSchnee }`.
   - Zonen-Varianten behalten ihr Kennzeichen als **Mindestwert**: Goldwald bleibt golden, Schneetaiga bleibt verschneit.
   - Der Schnee auf dem Boden bleibt mindestens so, wie er heute eingebacken ist (Dauerschnee nach dem Jahresmittel). Die Jahreszeit legt nur Schnee dazu.
5. **Sommer = wie bisher.** Bei `?jahr=0.3` (Standard-Start) darf sich das Bild gegenüber vorher kaum ändern.
6. **Kosten:** keine neuen Texturen und keine neuen Draw-Calls. Shader nur mit ALU.
   - Phänologie je Vertex rechnen und als varying weitergeben, nicht je Pixel.
   - Höchstens eine zusätzliche Programmvariante je Material.
7. **Prüfen:** `?jahr=` hält die Jahreszeit fest und stellt die Uhr auf den Tag.
   - Bildsatz: gleicher Seed, gleiche Kamera, `jahr` = 0.12 (Frühling), 0.3 (Sommer), 0.6 (Herbst), 0.85 (Winter).
   - Aufruf: `node tools/bild.mjs labore/erde/index.html --hoch --warte 40 --name X --query "?test=1&atlas=sofort&seed=7&ort=zone-goldwald&jahr=0.6&wetter=klar"` (`wetter=klar`: sonst setzt Regen-Hochwasser den Boden unter Wasser).
   - Bilder wirklich ansehen.

## Wer macht was (je Agent eigene Dateien; geteilte Dateien nur das Hauptmodell)

| Teil | Inhalt | Dateien (nur diese ändern) |
|---|---|---|
| **J0** ✅ | Phänologie, `uJahr`, Klima je Instanz/Geländepunkt/Fernpunkt, Start im Sommer, `?jahr=` | Hauptmodell |
| **J1** ✅ Nah-Bäume | Laub fällt (Blattkarten ausdünnen, kahle Äste), Herbstfarbe je Baum leicht anders, Austrieb hellgrün, Blüte (Kirsche, Ginster), Schnee obenauf auf allen Bäumen und Büschen, Schatten passend (Tiefenmaterial ohne gefallenes Laub) | `labore/erde/js/wald-baumwerk.js`; in `natur.js` NUR die Funktion `material()`; additiv in `engine/render/baumwerk-material.js` |
| **J2** ✅ Fern | Impostor-Fotos und Fernwald-Punkte folgen der Jahreszeit (kahl, bunt, Schnee), damit der Übergang Foto ↔ 3D stimmt | `engine/render/baum-impostor.js` (additive Option, Minor-Version); `labore/erde/js/planet-fernwald.js`; in `natur.js` NUR der Block `createBaumImpostor({…})` samt `impostor.material`-Zeilen |
| **J3** ✅ Boden | Schnee auf flachem Boden nach `jzPhaeno.w`, Gras/Boden-Farbe nach `jzGruen` (Stroh im Winter und in der Dürre), Gras-Teppich passend (gelb, unter Schnee weg) | `labore/erde/js/planet-oberflaeche.js`, `labore/erde/js/gras-teppich.js` |
| **J4** ✅ Startwahl | Beim ersten Öffnen ohne Spielstand: Jahreszeit (Frühling/Sommer/Herbst/Winter/Zufall) und Startregion (Klimazonen oder Zufall). Anzeige der Jahreszeit im HUD | neu `labore/erde/js/startwahl.js`; in `planet.js` ein markierter Block mit höchstens ~15 Zeilen; HUD-Text in `zeit-wetter.js` (`text()`) |

## Abnahme je Teil
- **J1:** Vier Bilder von Goldwald und Blütenhain (gleiche Kamera). Winter zeigt kahle Laubbäume mit Schnee, der Herbst ist bunt, der Frühling blüht und der Sommer ist unverändert. Keine Konsolenfehler. Dreiecke und Bildzeit nicht schlechter.
- **J2:** Bild mit `?lodstufe=foto` gegen `?lodstufe=3d` im Herbst und Winter: gleiche Stimmung. Fernwald-Punkte im Winter kahl bzw. weiß.
- **J3:** Winter: Schnee auf flachem Boden, Hänge bleiben dunkel. Herbst/Dürre: Gras gelb. Sommer unverändert.
- **J4:** Startwahl erscheint nur ohne Spielstand und ohne `?test`/`?ort`. Die Wahl stellt Uhr und Ort; der Standard bleibt Sommer. Test der reinen Logik.

## Offene Fragen an Goi (nicht still entscheiden)
- Schneetaiga im Sommer tauen lassen (echter) oder immer verschneit (heute so, Vorschlag: so lassen)?
- Goldwald im Winter kahl (heute so geplant) oder immer golden belaubt?
- Sträucher behalten im Winter 30–35 % trockenes Laub (J1 so gebaut) – gut so oder ganz kahl?
- Startwahl mit Region überspringt die „erste Stunde“ (Aufwachstelle, Geschenke); beim späteren Öffnen landet man wieder am Turm. So lassen oder Region merken?
- `?neu=1` zeigt die Startwahl nicht – soll „Neues Spiel“ die Auswahl zeigen?
