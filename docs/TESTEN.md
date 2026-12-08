# 🔎 Testen & Ansehen

## Tests
```
npm run test:schnell   # Engine-Tests + Katalog-Prüfung (Sekunden)
npm test               # + Daten-Tests der Spiele + Smoke im Browser
npm run build          # Einzeldateien nach dist/ (braucht esbuild)
```

## Ansehen (Pflicht bei allem, was man sieht)
```
node tools/bild.mjs <spiel> [--query "?ort=tor&test=1"] [--warte 8000] [--hoch] [--name x] [--fps]
```
Schreibt `test-results/bild-<name>.png` und meldet Konsolen-Fehler. **Bild danach öffnen und ansehen** – grüne Tests sagen nichts über Aussehen.
`--hoch` = Handy-Hochformat. Jede Szene braucht `?test=1` (Intro überspringen) und sinnvolle `?ort=`-Sprungmarken.
Headless läuft ein Software-Renderer: Bildrate dort ist kein Maßstab, Draw-Calls und Splat-Zahl schon.

## Cloud-Sitzung ohne Netz (kein `npm install` möglich)
Three.js und Playwright fehlen dann in `node_modules/`. So geht es trotzdem:
```
git clone --depth 1 --branch r170 --filter=blob:none --sparse https://github.com/mrdoob/three.js ../three-src
git -C ../three-src sparse-checkout set build
mkdir -p node_modules/three && ln -sfn "$(realpath ../three-src/build)" node_modules/three/build
echo '{"name":"three","version":"0.170.0","type":"module","module":"./build/three.module.js"}' > node_modules/three/package.json
ln -sfn /opt/npm-tools/node_modules/playwright node_modules/playwright     # falls dort vorhanden
```
Chrome: `tools/bild.mjs` nimmt `PAG_CHROME`, sonst Playwright-Chromium, sonst `/usr/bin/google-chrome`.
`npm run build` geht ohne esbuild nicht – das prüft dann die CI im Pull-Request (`.github/workflows/ci.yml`).
Wenn etwas nicht geprüft werden konnte: **in `docs/STAND.md` unter „Läuft / kaputt“ ehrlich hinschreiben**.

## Wildgrund: Küstenlicht im A/B-Vergleich
`labore/erde/?ort=fjord&seed=7&grafik=Mittel&sicht=1.5&licht=alt` zeigt den bisherigen Look,
mit `licht=kueste` stattdessen tiefes Seitenlicht und etwas mehr Luftperspektive.
Beide Links starten mit derselben Kamera, klarem Wetter und angehaltener Spieluhr. Sie laden oder speichern
keinen Spielstand. Ohne `licht` läuft Wildgrund unverändert. Im Hochformat vergleichen und erst beurteilen,
wenn die Kacheln vollständig geladen sind.

## Wildgrund: Hofprobe mit und ohne Clutter
- `labore/erde/?ort=hofprobe&seed=7&grafik=Mittel&sicht=1.5` setzt sechs Rasterhöfe an einen geprüften, trockenen Ort.
- Für den gleichen Flug `&hofflug=1&ziel=max&messung=1` ergänzen. `&clutter=0` blendet Fässer, Kisten, Holzstapel,
  Bank, Heu und kleine Bodendetails aus. Gebäude, Weg, Seed, Tageszeit und Kamerastrecke bleiben identisch.
- `hofblick=0.36` ist derselbe Haltepunkt auf beiden Varianten. Die Route startet nach dem Kachelaufbau. In der Flugansicht wird nur während des Flugs gemessen;
  manuelle Eingaben stoppen sie. Die Nahdetails wechseln entfernungsabhängig, nicht nach der Bildrate.
- Es wird kein Spielstand geladen oder gespeichert. Türen und Treppen sind geometrisch offen bzw. begehbar;
  lose Hofdeko ist statisch, ohne Interaktionen oder Zerstörung. Clutter-FPS auf Android separat prüfen.

## Wildgrund: Dämmerwald-Region
`labore/erde/?ort=daemmerwald&seed=7&grafik=Mittel&sicht=1.5` zeigt den Einstieg zwischen den Riesenstämmen
im echten Wildgrund. Ohne den Test-Link liegt die Region für denselben Seed in der Umgebung des dichten Waldes
(`ort=wald`), sofern trockene, ausreichend flache Standorte gefunden werden. Der Direktstart hält Wetter und Uhr
für den Vergleich fest und lädt oder speichert keinen Spielstand. `&daemmer=0` zeigt denselben Standort ohne die Region.
- Der vorhandene Gelände-Nebel wird lokal gemischt und verschwindet mit Abstand und Flughöhe.
- Stämme und Kronen werden gebündelt. Die feine SDF-Wurzelgeometrie wird einmal in einem Worker erzeugt und für höchstens
  zwei nahe Stämme verwendet; ohne Worker bleibt die günstige Variante sichtbar. Keine Splat-Wolke im Wildgrund; Laternenlicht ist in den Wegfarben statt in dynamischen Lichtquellen.
- Stämme haben eine einfache Kollision. Einzelne Wurzeln sind noch keine begehbaren Kollisionsflächen.
  Handy-FPS, längerer Anflug und weitere Seeds sind separat zu prüfen.

## Wildgrund: Waldrand und Waldboden
- `labore/erde/?ort=waldrand&seed=7&grafik=Mittel&sicht=1.5` ist der freie Einstieg zu Fuß. `&waldboden=alt` verwendet dieselbe Welt ohne die neue Unterwuchsmaske, Nahmodelle und Grashalmform. Keine Variante lädt oder ändert den normalen Spielstand.
- `&waldpunkt=2` oder `&waldpunkt=3` springt zu einem festen Zwischenpunkt derselben 60-m-Strecke. A/B mit gleicher Tageszeit, Wetter, Kamera, Seed und Grafikeinstellung prüfen. Die Route wählt trockenes, ausreichend begehbares Terrain; ohne passende Route bleibt der normale Waldeinstieg.
- `&waldgang=1&messung=1` fährt die Kamera mit 3 m/s auf Augenhöhe vom Einstieg ab. Bewegung oder Drehen stoppt die Fahrt. p95 und Zahl der Bilder über 50 ms für beide Ansichten auf demselben Gerät vergleichen; das ist keine garantierte FPS-Zahl.
- Neue Detailmodelle bleiben auf die nächsten Meter und eine feste Obergrenze je Variante begrenzt. Bestehende Modelle bleiben weiter weg aktiv; Gras nutzt dieselbe GPU-Geometrie. Die Streuungsmaske verändert keine gespeicherten Ernte-IDs oder Rohdaten.

### Walderde-Material als opt-in
`labore/erde/?ort=waldrand&waldpunkt=2&nei=-21&seed=7&grafik=Mittel&sicht=1.5` ist derselbe Blick
mit dem bisherigen Boden. `&bodenbild=wald` ergänzt Erde, flache Blattstreu und feuchte Moosflecken.
Normales Spiel und bisherige Waldrand-Links bleiben unverändert. Kein eigener Draw Call, kein zusätzliches
Mesh, höchstens eine zusätzliche Texturabfrage je betroffenen Nahpixel. Bildraten auf Geräten separat prüfen.

### Waldstil-Probe: Kronen und Walderde
`labore/erde/?ort=waldrand&waldpunkt=2&nei=-8&seed=7&grafik=Mittel&sicht=1.5&bodenbild=wald`
zeigt die bisherige Walderde. `&waldstil=neu` schaltet die überarbeitete Bodenmischung und die Nahkronen
der Eiche, Buche und des Ahorns dazu. `&kronen=alt` kann die Geometrie in der neuen Probe einzeln abschalten.
Es sind dieselbe Kamera, dieselbe Welt und dasselbe Licht; die Spielstände bleiben bei beiden Tests unangetastet.
Die Fernkarten und niedrigeren Baum-Detailstufen bleiben bisherig; normale Spiel- und Testlinks bleiben wie zuvor.

## Wildgrund-Weltpilot: Flusskehre und Wildstart
- `labore/erde/?ort=flusskehre&seed=7&grafik=Mittel`: prozedurale Route vom Talblick bis zum Flussufer (Seed 7 rund 725 m, 86 Höhenmeter), normale Steuerung. HUD-Pfeil führt zum nächsten Wegpunkt; `&halt=2` oder `&halt=3` startet an Hangschulter oder Ufer. Geländeweg geprüft, einzelne Vegetationshindernisse sind möglich.
- `labore/erde/?ort=wildstart&seed=7&grafik=Mittel`: kein Startwerkzeug. Geröll und Gebüsch mit „Nehmen“ abernten; aus zwei Steinen und zwei Stöcken unter „Herstellen“ die Steinaxt bauen. Ein Baum in der Nähe lässt sich danach fällen. Für freie Seeds ohne geeigneten Fundplatz startet man am Ufer.
- Beide Einstiege sind ohne normalen Spielstand. `&debug=1` liefert bei Sprüngen zwischen Orten wartende/verworfene Aufträge und belegte Worker-Slots. Die normalen Kacheln und das Verhalten fertiger Geländeübergänge nicht ändern; schnell wechselnde Wünsche und Worker-Fehler gezielt testen.

### Erste Nacht
`labore/erde/?ort=wildstart&abend=1&seed=7&grafik=Mittel`: Der normale Wildstart bleibt erhalten; diese Probe beginnt ohne Ausrüstung am Nachmittag. Vier erreichbare Geröllstellen reichen für 2 Steine für die Axt und 5 für das Feuer. Nach dem Fällen mit 3 Holz und 5 Steinen über Werkzeuge → Bauen → Feuer ein Lagerfeuer setzen. Dann zu Fuß in Wärmereichweite unter Werkzeuge **Am Feuer warten**. Das beschleunigt nur die Spieluhr; Kälte, Wetter und Überleben laufen weiter. Beim Weggehen, Fliegen oder Tod hält der Zeitraffer an. Die Aufgabe erkennt echtes Morgenlicht an diesem Ort; keine Änderung am normalen Spielstand.

### Schattenfilter am Waldhang
`labore/erde/?ort=waldrand&waldpunkt=2&nei=-21&seed=7&grafik=Mittel&sicht=.85&ziel=aus`
zeigt weicher gefilterte Schattentexel an der gleichen Stelle. Für den bisherigen Filter
`&schattenfilter=alt` anhängen. Schattenkarte, Sichtweite und Geometriegröße bleiben bei beiden gleich.

### Baum-Atlas: dunkle Kronensäume
Am selben Waldrand-Blick stellt `&kronenfilter=alt` ausschließlich die alte Filterung wieder her.
Sobald der Baum-Atlas geladen ist, ziehen die Kronenränder ihre Farbe und Normale nur aus
bedeckten Texeln. Deckkraft für den Alphatest, Atlasgröße, Auflösung und Geometrie bleiben unverändert.
Nahmodelle und Schatten sind von diesem Schalter nicht betroffen.

## Wildgrund-Weltkern: Hochgrate, Bodenbild und Wald-LOD

- [Massiv aus dem bestehenden Gebirgspilot](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&panorama=1&seed=7&grafik=Mittel&sicht=1.5). Es gibt keine neue Strecke: Die Änderung läuft im normalen Wildgrund. Die Hochgrat-Korrektur senkt nur trockene Kämme oberhalb von 2050 m. Geologie-Grobraster, Flussbetten, Ufermasken, Wasserpegel, Vulkankerne und Grab-Deltas werden nicht durch die neue Korrektur neu berechnet.
- Hangfarben nutzen die vorhandenen Weltmaßstab-Muster und Felslagen für kühlere Wände, erdigen Schutt und Graslücken. Kein zusätzlicher Textursample oder Renderpass. Schnee, warme Wüstenfarben und nasse Säume werden vom neuen Effekt ausgenommen.
- Wald-LOD speichert Mesh und Kosten je Variante, statt temporäre Arrays je Kandidat zu bauen. Cache wird beim Baum-Atlaswechsel aktualisiert; die Streukachel-Map wird nicht mehr pro Bild kopiert. In vier reproduzierten Blickrichtungen: 2452 Baumkandidaten, 4904 temporäre Arrays weniger, gleiche Instanzpuffer/Kollisionen. Das ist keine FPS-Messung am Handy.

### Hangbild-Probe: Fels, Schutt und Wiese

[Hang mit neuem Material bei Sonne](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&panorama=1&hangausschnitt=1&hangbild=neu&seed=7&grafik=Mittel&sicht=1.2).
`&hangwetter=bedeckt` hält Standort und Ortszeit (15:18) und ändert nur die Wolkendecke. `&hangbild=alt`
verwendet das bisherige Material bei derselben Kameraposition. Keine Spielerroute; der Ausschnitt liegt am vorhandenen
Gebirgspilot und speichert nicht. Der Probe-Shader nutzt die vorhandenen Hangnormalen und Meter-Muster für Felsrippen,
Schuttfächer und Wiese. Die Formen modelliert er nicht neu. Normales Spiel, Vegetationsobjekte und Kollision bleiben unverändert.
Kein zusätzlicher Textursample oder Renderpass; die tatsächliche Bildzeit auf dem Xiaomi separat messen.

## Wildgrund: Fundgruppen, HUD und Optionen

- [Fundgruppen im Wildstart](https://oitow.github.io/pag/labore/erde/?ort=wildstart&seed=7&clutter=1).
  In Seed 7 bilden Kiste, Töpfe, Scherben und Reisegepäck drei Gruppen auf trockenem, lokal flachem Boden.
  Das neue Modul hält die Deko in einem Mesh; die abnehmbare Tasche ist getrennt. Gehe nahe heran, ziele auf die
  Ledertasche und tippe „Nehmen“ (am PC F). Sie gibt genau ein Seil und verschwindet. Ein volles Inventar lässt
  sie liegen; die Probe verändert den normalen Spielstand nicht. Die Deko ist kein Kollisions- oder Physikobjekt.
- Kompakt-HUD auf schmalen Touch-Displays: Karte beginnt eingeklappt. Karte, Werkzeuge, Ziel und Bewegung
  bleiben erreichbar. Das Menü zeigt zuerst Anzeige/Leistung und Sichtweite; Orte, Welt/Werkstatt und erweiterte
  Funktionen sind aufklappbar. Grafikprofile, FPS-Ziel und einzelne Regler steuern weiterhin die echten Einstellungen.
  `&ui=alt` zeigt die bisherige Oberfläche zum Vergleich; die Zauberwerkstatt im Talflug bleibt wie zuvor.

### Zweite Fundprobe: verlassener Rastplatz am Fluss

[Den Rastplatz an der Flusskehre ansehen](https://oitow.github.io/pag/labore/erde/?ort=flusskehre&fundort=rastplatz&seed=7&grafik=Mittel).
Der Platz liegt auf einer trockenen Uferterrasse in Fußdistanz zur dritten Flusskehren-Station. Feuerreste, Sitzholz,
Tonschale und zurückgelassene Vorräte ergeben eine Gruppe. Die Deko ist ein Mesh, die separate Tasche enthält ein
Stück Holzkohle und verschwindet nach „Nehmen“. Keine Physik oder zusätzliche Weltgeräte für die Deko. Findet die
Probe in einem anderen Seed keine trockene, ausreichend flache Stelle, bleibt der normale Uferstart. Der bisherige
Fundgruppen-Link mit Seil, normale Flusskehre und reguläre Spielstände bleiben unverändert.

## Wildgrund: Lagerfeuer von Hand

[Menüfreie Feuerprobe](https://oitow.github.io/pag/labore/erde/?ort=wildstart&feuer=hand&seed=7&grafik=Mittel).
Zwei Steine und zwei Stöcke aus der echten Umgebung sammeln. Trockenen, halbwegs ebenen Boden in der Nähe
anvisieren und **Steinring legen** antippen (PC: R). Ring anvisieren, **Stöcke ablegen**, dann **Entzünden** gedrückt
halten. Blick abwenden oder loslassen bricht ab. Ein brennendes Feuer wärmt auch das normale Überlebenssystem.
Holz oder einen Stock nachlegen; solange Glut da ist, fängt der Brennstoff ohne erneutes Zünden Feuer. Ist alles
kalt, müssen wieder Stöcke hinein. `&wetter=regen` prüft die längere Zündung und kürzere Brenndauer.
Nur diese speicherfreie Probe nutzt die Weltaktion. Die bisherigen Baumenüs und der Link „Erste Nacht“ bleiben unverändert.

## Wildgrund: Grafikbudget-Messung (07.12.)
Headless (SwiftShader), Handy-Hochformat 412×915, Messfahrt `?mess=1&test=1&seed=7`. fps sind hier wertlos (1–2 fps), Dreiecke und Draw-Calls nicht.

| Grafik | Wald-LOD neu (`waldpixel=1`) | alt (`waldpixel=0`) |
|---|---|---|
| Niedrig | Ø 272 000 Dreiecke · 149 Calls | Ø 281 000 · 154 Calls |
| Mittel | Ø 468 000 (max 1,10 Mio.) · 227 Calls | Ø 469 000 (max 1,24 Mio.) · 231 Calls |
| Hoch | Ø 655 000 (max 1,42 Mio.) · 249 Calls | Ø 636 000 (max 1,36 Mio.) · 249 Calls |

- Der Wald-LOD ändert die Summe kaum (±4 %); der Wald selbst ist auf „Niedrig“ nur ~8 000 Dreiecke. Das Budget greift also nicht als Engpass.
- Größter Posten: Geländekacheln (~170 × 2 304 Dreiecke, davon ~45 % im Bild). Zweitgrößter: die Wolkenkugel mit 65 000 Dreiecken,
  ohne Frustum-Culling, unabhängig von der Grafikstufe (`wolken=aus`: Ø 274 000 → 209 000). Seit 07.12. 128×64 statt 256×128 Segmente.
- Offen, nur am echten Handy messbar: GPU-Zeit. Verdacht Pixelkosten der Wolken (5 Oktaven Rauschen je Pixel) und Auflösung, nicht Dreiecke.
  Vorgehen: Grafik ⚙ → „Messfahrt“, Ergebnis kopieren; einmal normal, einmal mit `&wolken=aus`, beide auf „Niedrig“.

## Wildgrund: Die erste Stunde (Standardstart, 07.12.)
- `labore/erde/?seed=7&neu=1`: Start am Boden, Ziel-Zeile „🧭 Sammle 2 Steine und 2 Stöcke“. Seeds 7, 1337 und 42 headless geprüft (42 ohne geprüften Fundplatz → Ersatzstart mit denselben Zielen).
- Gelände-Budget „Niedrig“: `teilung` 0.95 statt 1.25 → Messfahrt Ø 223 000 → 153 000 Dreiecke (−31 %), Draw-Calls Ø 149 → 88. Gehansicht ohne Löcher. Rückfall bei sichtbarem Aufpoppen: 1.1.
- **Durchlauf im Browser (08.12.):** `npm run durchlauf -- --seed 7,1337` (~3–5 min je Seed, nicht in `npm test`). Lauf 1 (`?neu=1&debug=1&seed=N`, ohne `test=1`, das schaltet den Spielstand ab): material → werkzeug → feuer (Handfeuer-Knopf + R halten) → nacht → morgen (Uhr über `__erde.zw`) → fluss (`__erde.springe`) → angekommen (umgangen, 600 m), dann Neuladen ohne `neu=1`: Schritt, Inventar, Standort bleiben. Lauf 2 (`neu=1`): Furt 0,35–1,0 m suchen, hineinspringen, drüben ankommen (gequert), dann Gewitter + 48 h Spielzeit: Pegel > 0,3 m, Tiefe größer, Gefahr höher/Tempo kleiner. Ausgabe `GRÜN`/`ROT`, Exit-Code.
- Sichtbarer Pegel: `docs/bilder/erste-stunde-pegel-niedrig.png` / `-hoch.png` (0 / 1,2 m, Flusskehre Seed 7), `-meer.png` (Meer bleibt gleich). Attribut `flut` (kachel-bau): 0 = kein Fluss, 1 = Flusswasser, sonst Höhe über Flussspiegel in 1/40 m + 1.
- Nicht geprüft: Durchwaten (Furt-Zweig „gequert“; Testrinne nur 0,15 m tief), Furt bei Regen im Spiel, Spielgefühl der Kälte, echtes Handy.
