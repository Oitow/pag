# Bauplan: Fantasy-Regionen (Wildgrund)

> **Goi, 10.12.:** „Im Prinzip will ich eine Fantasy-Welt.“ Die Welt wird in große, sechseckartige Regionen geteilt, jede mit eigener Prägung
> (Riesenberge, Riesenkrater, Urwald, Wasserwelt, schwebende Brocken, Weltbaum – einer von drei lebt noch). Übergänge weich und groß,
> sodass man die Grenzen nicht sofort sieht. Arbeit in Runden: Goi testet, gibt Feedback, nächste Runde.

## Leitidee
Regionen prägen **die Geologie einmal beim Start** (grobes Kugelgitter, ~0,8 km Zellen), **bevor** Klima, Abfluss, Seen und Erosion
gerechnet werden. Dadurch passen Meer, Seen, Flüsse, Gestein und Biome von selbst zur neuen Landschaft. Die Kachel-Worker bekommen
das fertige Gitter – sie wissen nichts von Regionen (keine Kosten je Höhenabfrage). Wunder (Weltbaum, schwebende Brocken) sind
Erweiterungen und lesen `welt.regionen`.

Im Aufbau nur mit **`?regionen=1`**. Sprungziel zum Testen: **`&region=riesenberge|weltbaum|kraterland|schwebeland|wasserwelt|urwald`** (`regionen/regionblick.js`). Ohne den Schalter ist die Welt unverändert (Tests, Durchlauf, alte Links).

## Feste Verträge (nur additiv ändern)
**`labore/erde/js/regionen/regionen.js`** – reine Logik, deterministisch je Seed:
```
REGION_TYPEN = ['gewoehnlich', 'riesenberge', 'kraterland', 'urwald', 'wasserwelt', 'schwebeland', 'weltbaum']
createRegionen({ seed, anzahl = 72 }) → {
  anzahl, zellen: [{ id, mitte: [x,y,z] (Einheitsvektor), typ, nachbarn: [id…] }],
  am(x, y, z, aus?) → aus = { id, typ, w: Float32Array(REGION_TYPEN.length) (Summe 1, weich), kern: 0…1 (1 = Zellmitte, 0 = Grenze) },
  weltbaeume: [{ id, mitte, lebt }] (genau 3, genau einer lebt),
  passeAnLand(land) (Typen neu nach Landanteil je Zelle; zellen/weltbaeume in place),
  dispose() }
```
**`labore/erde/js/regionen/praegung.js`** – `createPraegung(regionen, { seed, R })` → `{ hoehe(ctx), klima(ctx), spaet(ctx) }`.
`hoehe` ruft zuerst `regionen.passeAnLand(landanteil[])` (Typen folgen Land/Meer der Platten), `spaet` läuft nach der Erosion vor der letzten Seen-Berechnung (Gipfel wieder aufsetzen).
`ctx = { n, dir, nb, H, hub, R, zellKante, seed }` (+ `temp0`, `feuchte` bei `klima`), Arrays je Gitterzelle, **in place** ändern.
`hoehe` läuft nach Platten/Grundhöhe/Vulkanen; `klima` nach dem Klima, vor Abfluss/Erosion. Höhe in m, Meer = H < 0.
`hub` (Hebung) steuert `gebirge` (Fels, Schnee, Gratdetail) → Riesenberge heben `hub` mit.

**Wunder** (`labore/erde/js/wunder/*.js`): Erweiterungen nach `erweiterungen.js`-Vertrag, lesen `welt.regionen` (null → nichts tun).

**Einbaustellen (nur Hauptmodell):** `geologie.js` (Haken `praegung`), `planet-welt.js` (`createRegionen` + `createPraegung`),
`planet.js` (Schalter, `__erde.regionen`), `planet-erwwelt.js` (`welt.regionen`), `erweiterungen.js` (Liste),
`planet-kacheln.js` (Horizont `maxBerg` aus dem höchsten Gipfel, falls > 4400 m).

## Runde 1 (10.12.) – je Agent ein Modul
| Agent | Dateien | Ziel |
|---|---|---|
| Regionen-Kern | `regionen/regionen.js` + Test | Sechseckartige Zellen (Lloyd-entspannt), verwirbelte Grenzen, weiche Gewichte (~6–10 km Übergang), Typen nach Regeln (3 Weltbäume weit auseinander, ~35 % gewöhnlich), schnelle Abfrage |
| Prägungen | `regionen/praegung*.js` + Test | Riesenberge (bis ~7 km), Kraterland (Krater 3–20 km, manche mit See), Wasserwelt (Inselmeer, viele Seen), Urwald (feucht, mild), Weltbaum-Hügel, Schwebeland (Schluchten/Abbrüche) |
| Wunder | `wunder/weltbaum.js` (+ `schwebebrocken.js`, am 10.12. auf Gois Wunsch entfernt: „sehen bescheuert aus“) + Test | Weltbaum als Riesen-Silhouette (lebend/tot), schwebende Brocken instanziert mit LOD |
| Formen kräftiger | `gelaendeformen/flussformen.js`, `kuestenformen.js`, `glazial.js` | Terrassen, Brandungsterrassen, U-Täler deutlich sichtbar |
| Zielen | Kamera/Zielstrahl (`planet-kamera.js`, Nutzer von `loch.strahl(cam, blick …)`) | Fadenkreuz und Spiel treffen in der Schulteransicht dasselbe |

## Abnahme je Runde
Bild vorher/nachher je Prägung (Seed 7 + 1337), `npm test` grün, Durchlauf GRÜN (ohne `?regionen=1`), Ladezeit Geologie gemessen.
Goi testet am Handy mit `?regionen=1` → Feedback → Runde 2 (z. B. Regionen standardmäßig an, Feinheiten je Probe, Urwald-Vegetation).
