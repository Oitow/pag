# Bauplan: Wildgrund-Fundament

> Ziel (Goi, 09.12.): eine **uralte Fantasy-Welt zum Erkunden und Bebauen**. Zuerst das Fundament – Engine, Weltgenerator,
> Logik, Graben, Bauen, viel Kleinzeug, leichte Physik fürs Handy, eigene Low-Poly-Modelle, Großzauber, die das Gelände
> verändern. Grafik-Feinschliff später.
> **Goi hat am 09.12. Ja gesagt** (Fundament vor Grafik, Start mit F0 + F1). Die Vorschläge 2–4 in §6 sind noch offen.

## 1 · Bestandsaufnahme (Stand 09.12.)
**Stark – bleibt, wird nicht neu gebaut:**
- Weltgenerator: Platten, Erosion, Flüsse, Seen, Klima, Biome, Höhlen aus dem Seed (`geologie.js`, `planet-hoehe.js`, `hoehlen.js`).
- Streaming: Quadtree-Kacheln im Worker mit Bild-Budget (`kachel-strom.js`, `kachel-bau.js`), Natur-Streuung mit ~40 Arten.
- Graben als feines Höhenfeld 0,2 m (`graben-feld.js`) + Stollen als Kapseln (`stollen.js`). Gespeichert wird nur die Op-Liste.
- Bodenschichten und Stoffe mit Härte (`boden.js`), Überleben, Herstellen, Feuer, Felder, Tiere, Gleiter.
- Eigene Low-Poly-Generatoren: Bäume, Felsen, Pflanzen, Gebäude, Figuren, Tiere (`engine/models/`), Bauplan mit Stützgraph
  und Einsturz (`engine/world/bauplan.js`), Großzauber Welle/Wand/Sturm/Riss (`engine/gameplay/grosszauber*.js`).

**Schwach – hier fehlt das Fundament:**
1. **Zwei Welten, keine Brücke.** Die Engine rechnet flach (`x, z`), Wildgrund auf der Kugel. Darum nutzt Wildgrund fast nichts von
   `kollision`, `koerper`, `character-motor`, `grosszauber`, `welt-dinge`, `interaktion` – und baut Ähnliches im Labor nach.
2. **`planet.js` hat 2140 Zeilen.** Jedes Feature fasst diese Datei an → langsam, Konflikte zwischen KIs.
3. **Vier Gelände-Änderungs-Wege nebeneinander:** `eingriffe.js` (Zauber-Krater), `graben-feld.js` (Graben), `stollen.js`,
   `voxel-erde.js` (alt, wird trotzdem noch angelegt). Ein Krater und eine Grube gehen verschiedene Wege.
4. **Physik für lose Dinge fehlt in Wildgrund** (Bäume fallen nicht, Brocken fliegen nicht). `koerper.js` nur in `griffprobe.js`.
5. **Zwei Bauraster:** Spielerbau 2 m (`bauen-regeln.js`), Asset-Baukasten 3 m (`bauplan.js`), je eigene Statik.
6. **Kleinzeug und „uralt“ fehlen:** Pflanzen ja, aber kaum Steine, Äste, Laub, Knochen; keine Ruinen, Menhire, alten Straßen.
7. **Aufräumen:** 10 offene PRs (bis 09.11.), 185 Branches, `ARBEIT.md` mit erledigten Einträgen.
8. **Keine Handy-Messung** (`STAND.md`: echte Bildrate fehlt). Ohne Grundlinie können wir Physik/Kleinzeug nicht budgetieren.

## 2 · Leitidee
**Eine Welt-Schnittstelle, ein Änderungs-Journal, ein Bauteil-System.** Alles, was die Welt verändert (Schaufel, Fundament,
Meteor, Erdwall), schreibt Ops in dasselbe Journal. Alles, was die Welt abfragt (Füße, Brocken, Gras, Bäume, Minikarte),
fragt dieselbe Nahwelt. Dann wirkt jedes neue Feature automatisch mit allen anderen zusammen.

## 3 · Feste Verträge (vor dem Bauen, danach nur additiv ändern)
**`engine/world/nahwelt.js` (neu, ohne THREE)** – flache Karte um den Spieler auf der Kugel (baut auf `kugel-region.js`):
`createNahwelt({ planet, radius, umsetzenAb = 1500 })` →
`{ zuLokal(d)→{x,y,z}, zuWelt(x,y,z)→d, bodenHoehe(x,z,y?), wasserHoehe(x,z), normale(x,z), stoff(x,y,z), biom(x,z),
hindernisse(x,z,r,filter?), strahl(von,richtung,weite), umsetzen(neuerMittelpunkt)→verschiebung, onUmsetzen(fn), dispose() }`.
`y` = Höhe radial über dem Meer, `x/z` = Meter entlang der Kugel → die Krümmung steckt in der Abbildung, nicht in der Physik
(Abstände bis 1,5 km auf wenige cm genau). Beim Umsetzen wandert der Mittelpunkt mit, lokale Dinge werden verschoben.
Erfüllt den Welt-Vertrag von `kollision.js` → `koerper`, `character-motor`, `grosszauber`, `horde`, `welt-dinge` laufen unverändert.

**`gelaende-journal` (neu, ohne THREE)** – eine Op-Liste für alles:
`op = { id, art: 'grube'|'huegel'|'glaetten'|'einebnen'|'stollen'|'krater'|'wall'|'riss'|'wasser', d, r, dh, …, dauer? }`.
`{ setze(op)→id, entferne(id), bereich(op)→kacheln, probe(d)→dh, imBereich(kachel)→ops, export()/import(), onAenderung(fn) }`.
Klein (r ≤ 20 m) → `graben-feld`, groß → grobe Fern-Op; Stollen → Kapseln. Ein Weg zum Neubau: Kacheln, Gras, Natur, Kollision, Physik wecken.

**Bauteil-Katalog** – Spielerbau und erzeugte Gebäude/Ruinen teilen Teile-Beschreibung, Stützgraph und Einsturz.

## 4 · Phasen (je ein spielbarer Schnitt · höchstens 6 Tests + 2 Bilder + 1 Messzeile · Goi testet am Handy)
| # | Was | Abnahme |
|---|---|---|
| **F0** | Aufräumen + Grundlinie: alte PRs schließen (Goi entscheidet), `ARBEIT.md` säubern, Kurzbrief anpassen. Goi: Messfahrt „Niedrig“ am Handy. | Messwerte in `docs/TESTEN.md`; nur noch laufende Einträge in `ARBEIT.md` |
| **F1** | **Kern + Nahwelt:** `nahwelt.js` bauen; `planet.js` in Kern (≤ 500 Z.) + Dienste zerlegen; Gehphysik bleibt gleich. | Ein Stein (`koerper`) rollt den echten Hang hinab und bleibt liegen; Messfahrt ±5 %; `npm run durchlauf` grün |
| **F2** | **Ein Gelände-Journal:** Graben, Aufschütten, Krater, Stollen über `gelaende-journal`; `voxel-erde` ruht (nur `?voxel=1`). Speichern in IndexedDB (Fallback localStorage). | 200 Schläge + 10 Krater → Neuladen gleich; Spielstand < 1 MB; kein Hänger > 50 ms beim Graben |
| **F3** | **Leichtphysik fürs Handy:** `koerper` + Kippkörper (Baum fällt in Schlagrichtung → Stamm), Trümmer, Schlafen, 30-Hz-Schritt, Budget wache Körper (Handy 24 / PC 96). | Baum fällt und wird Holz; Meteor wirft 20 Brocken, alle kommen zur Ruhe; Physik ≤ 2 ms je Bild (Messzeile) |
| **F4** | **Bauen auf dem Fundament:** Fundament ebnet Boden über das Journal, ein Stützgraph, Einsturz → Trümmer (F3), Baustoffe aus `boden.js`. | Hütte am Hang; Pfosten weg → Dach stürzt ein; Neuladen gleich |
| **F5** | **Uralte Welt:** Kleinzeug-Schicht (Steine, Äste, Laub, Knochen, Scherben; aufhebbar, stabile IDs) + Fundorte aus dem Seed (Menhire auf Kuppen, Turmruinen an Pässen, alte Straßen, Riesenknochen, Bannsteine). Ruine = Bauplan + Verfall. | Seed 1337 und 7: in 10 min Laufen ≥ 3 Fundorte; Kleinzeug kostet auf „Niedrig“ < 10 % FPS |
| **F6** | **Großzauber verändern die Welt:** Meteor, Erdwall, Erdriss, Berg heben, Senke fluten, Steinbrücke – als Journal-Ops + Physik; Engine-`grosszauber` über die Nahwelt. | 3 Zauber verändern dauerhaft das Gelände, Neuladen gleich; Spitze beim Wirken < 100 ms am Handy |

Reihenfolge: F0 → F1 → F2 → (F3 ∥ F5) → F4 → F6. Grob 1–2 Sitzungen je Phase.

## 5 · Arbeitsteilung
- **Hauptmodell selbst:** Nahwelt (F1), Journal (F2), Zerlegen von `planet.js`, Physik-Löser (F3), Leistungsprobleme.
- **bauer:** Kleinzeug-Modelle, Ruinen-Teile, Zauber-Ops nach Vertrag, UI. **tester:** vor jedem Commit. **gucker:** 2 Bilder je Phase.
- Parallel erst ab F3 (Verträge stehen): Physik (`engine/gameplay/`), Kleinzeug/Fundorte (`labore/erde/js/`), Ruinen (`engine/models/`).

## 6 · Vorschläge für Gois Entscheidung (erst nach Ja in `ENTSCHEIDUNGEN.md`)
1. **Fundament vor Grafik** – Kurzbrief-Priorität umdrehen (siehe oben).
2. **Eigene Leichtphysik statt Physik-Engine (Rapier/Ammo):** kein 2-MB-Download, läuft per Doppelklick, deterministisch,
   reicht für Brocken, Stämme, Trümmer. Kein Stapeln von Kisten-Türmen, keine Gelenke.
3. **Höhenfeld + Stollen bleiben, keine Voll-Voxel** (Entscheidung 26.11. bestätigen): Überhänge/Brücken entstehen als Bauteile aus Fels.
4. **Bauraster:** Spielerbau 2 m, erzeugte Gebäude/Ruinen 3 m – gleicher Teile-Katalog, gleicher Stützgraph.

## 7 · Bewusst nicht jetzt
Grafik-/Shader-Feinschliff, Voll-Voxel, Mehrspieler-Netz, Raumfahrt, Umzug von Wildgrund aus `labore/erde/` (Links bleiben).

## 8 · Stand
**F0 (09.12.):** Kurzbrief, `SUPERWORLD.md`, `ENTSCHEIDUNGEN.md` auf „Fundament vor Grafik“; `ARBEIT.md` gesäubert.
Offen: 8 überholte PRs (#8, #9, #11, #52, #70, #77, #88, #106) schließen – braucht Gois Klick oder ausdrückliches Ja; Handy-Messfahrt.

**F1 (09.12.):** `engine/world/nahwelt.js` (5 Tests) · `labore/erde/js/lose-dinge.js`: „🪨 Werfen“ (unter Werkzeuge), Steine rollen
über `koerper` + Nahwelt den echten Hang hinab, liegen auf dem sichtbaren Netz, „Nehmen“ hebt sie auf, Spielstand merkt sie.
Bild: `docs/bilder/fundament-f1-steine-1337.png`. Headless: Seed 7 Stein am 51°-Hang 18 m gerollt, Seed 1337 Steine ruhen mit
Abstand = Radius zum Boden. Physik-Kosten ohne Steine ≈ 0 (nur `folge()` je Bild). **Nicht gemessen:** Handy-Bildrate mit Steinen.

**F2 (09.12.):** `engine/world/gelaende-journal.js` (5 Tests) = eine geordnete Op-Liste mit Arten-Register, später Anmeldung (wartende Ops
werden nachgeholt), Eingriffen mit Dauer (`update()` billig, nur wenn etwas fällig ist) und kompaktem Export. Wildgrund: `gelaende-arten.js`
(2 Tests) leitet `eingriffe.setze/entferne`, `feld.setze`, `stollen.eingriff` ins Journal → Arten `feld`, `mulde`, `weg`, `stollen`;
Spielstand-Feld `gelaende` ersetzt `eingriffe`/`feld`/`stollen`, alte Stände werden übernommen. Für F4/F6: `erwWelt.journal`.
Abnahme headless (Seed 7): 200 Schläge + 10 Krater → Neuladen 0,0000 m Abweichung an 169 Punkten; ganzer Spielstand 15 KB;
langsamster Schlag 20,6 ms (Median 0,2 ms); Stollen nach Neuladen gleich. **Abweichung vom Plan:** kein IndexedDB – bei 15 KB
reicht localStorage (5 MB) lange; erst nötig, wenn Bauten/Zauber den Stand über ~1 MB treiben. Eingriffe mit Dauer haben in
Wildgrund noch keine Spieluhr (`jetzt`) – kommt mit den ersten befristeten Zaubern (F6).

**F3 (09.12.):** Baum fällen = Kippkörper: Axt → Baum kippt vom Spieler weg, schlägt auf, prallt, liegt (über Kuppen kippt er weiter);
Nehmen am Stamm → Holz (Birke: +6 Holz +2 Rinde), Späne fliegen. Physik-Dienst: Handy 30 Hz / 24 wach, PC 60 Hz / 96; `?einschlag=1`
Testknopf (Krater + 20 Brocken). Abnahme headless Seed 7 (`physik=handy`): 20 Brocken ruhen alle, nie > 24 wach, Physik ≤ 0,9 ms je Bild
(Mittel 0,1 ms); Neuladen: liegender Baum + 20 Steine gleich. Bilder `docs/bilder/fundament-f3-*.png`. **Nicht gemessen:** echtes Handy.

**F3 Verträge (09.12.):** Engine fertig: `engine/gameplay/kippkoerper.js` (Baum kippt um den Stumpf, Bodenproben, Abprallen, liegt;
3 Tests) · `koerper` 1.1.0 `maxWach` (Budget). Wildgrund:
- `welt.dienste.physik` (aus `lose-dinge.js`): `brocken(lokalPos, vel, { art: 'stein'|'span', vergeht? s }) → id|null`,
  `einschlag(weltPunkt, { brocken = 20, r = 6, dh = -1.5 }) → anzahl`, `weckeUmkreis(x, z, r)`, `info → { ms, wach, maxWach, anzahl, hz }`.
  Handy (grober Zeiger): 30 Hz, 24 wach · PC: 60 Hz, 96 wach. Späne vergehen nach dem Liegen. Messzeile „Physik“ im Debug-Panel.
- `baumfall.js` (Erweiterung vor `loseDinge`): Axt auf Baum → Natur-Stück weg (Journal `weg`), Kippkörper in Blickrichtung, Netz aus
  `natur.form({ art, v })`; Aufschlag → Späne; liegender Baum: Nehmen/Graben → Holz (`ernte.js`), Späne. Spielstand: liegende Bäume.
- `erwWelt.verforme(d, r, dh)`, `erwWelt.werkzeug()`, `__erde.erweiterung(name)`.

**F5 (09.12.):** Uralte Welt. Fundorte aus dem Seed (Menhir, Steinkreis, Turm- und Hausruine, Riesenknochen; Kuppen → Menhir/Steinkreis/Turm,
Pässe → Turm, Ebenen → Haus/Knochen) mit alten Straßen (verfallenes Pflaster) dazwischen; im Schnitt ein Fundort je ~500 m Weg.
Entdecken (≤ ~20 m vom Rand) → Meldung + Spielstand, HUD „🗿 Steinkreis“ in der Nähe, Mauern/Steine haben Kollision (Spieler + Nahwelt-Körper).
Kleinzeug überall zum Aufheben (Ast → Stöcke, Stein, Knochen, Schädel, Tonscherbe, Alte Münze, Pflaster), am Fundort als Beigaben.
Abnahme: `tests/erde-fundorte.test.mjs` – Seed 7 und 1337, je 4 Richtungen à 10 min (4,2 m/s, am Wasser abbiegen): in 3 von 4 Richtungen
≥ 3 Fundorte im 150-m-Streifen (Seed 7, vierte Richtung: Felswände 55–65°, kein Weg). Kosten auf „Niedrig“ (headless, Seed 1337):
Kleinzeug + 6–7 Draw-Calls (instanziert), +3,8 % Dreiecke an der Ruine, ~12 000 Dreiecke auf der Straße, CPU 0,02–0,05 ms je Bild,
Fundorte 0,06 ms. Neuladen: entdeckt + aufgehoben bleiben. Bilder `docs/bilder/fundament-f5-*.png`.
**Nicht gemessen:** echte Bildrate am Handy (SwiftShader-fps schwanken 9–40). **Bekannt:** Steine im Gegenlicht sehr dunkel (Licht später).

**F5 Verträge (09.12.):** Engine: `engine/world/fundorte.js` (`createFundorte` → `nahe`, `wege`, `zelle`; `tangentenRahmen(d)`; reine Logik,
auf dem unberührten Planeten → Gruben verschieben nichts) · `engine/world/kugelraster.js` (Zellen „f,i,j“ auf der Kugel, stabile ids) ·
Modelle `engine/models/bau/ruine.js` (bekommt `bauplan` hereingereicht: models und world sind dieselbe Schicht), `menhir.js`
(`createMenhir`, `createSteinkreis`), `engine/models/natur/riesenknochen.js`, `kleinzeug.js` (`kleinzeugForm(art)`). Wildgrund:
- `welt.urPlanet` (Planet ohne Eingriffe, lazy) · `welt.hindernisQuellen` (Funktionen → flache Liste `{x,y,z,r}` absolut; Spieler + Nahwelt).
- `kleinzeug.js` (Erweiterung nach `loseDinge`): `welt.dienste.kleinzeug.lege(gruppe, [{ id, art, d, dreh, gr }])`, `weg(gruppe)`,
  `genommen(id)`; Spielstand `{ weg: [ids] }` (höchstens 6000). Streu-Zellen 8 m, Inhalt nach Biom.
- `fundorte.js` (Erweiterung): Spielstand `{ entdeckt: [ids] }`; Beigaben-ids `<ort>#n`, Straßen `weg:<a>|<b>:<abschnitt>#n`.

**F4 (09.12.):** Bauen auf dem Fundament. Neues Bauteil **Pfosten** (2 Holz, rastet auf Rasterecken). Fundament **ebnet den Boden** darunter
übers Journal (`feld` weg + fest, r 2,6 m). **Statik-Regel neu:** Boden und Dach brauchen **zwei** Träger (Wand, Pfosten, Fundament …), sonst
hält es nicht – ein Dach auf einem Pfosten wird abgelehnt. **Einsturz:** Abreißen oder Untergraben (Graben, Krater, Grube unter dem
Fundament) → was vorher hielt und jetzt nicht mehr, kippt als Ganzes, schlägt auf und zerfällt in Trümmer (F3-Körper): Bretter (bleiben
liegen, Nehmen → +1 Holz), Steine, Späne. Rückgabe beim Abreißen = halbe Kosten nur des abgerissenen Teils. Neuladen: Bau + Trümmer gleich.
Abnahme headless (Seed 1337, `?bautest=4`): Hütte am Hang + Unterstand 3,8 m höher, Boden unter den Fundamenten 0,14 m unter Oberkante geebnet;
Pfosten weg → Dach stürzt ein (1 Brett, 4 Späne); Grube unter der Hütte → alle Teile stürzen ein (25 Bretter, 18 Steine); Neuladen gleich,
keine Seitenfehler. Bilder `docs/bilder/fundament-f4-pfosten.png`, `-untergraben.png`. **Nicht gebaut:** Baustoffe aus `boden.js`
(Lehm/Fels je Untergrund) und Einheit mit `engine/world/bauplan.js` (anderer belegter Bereich) – Wildgrund-Statik bleibt kastenbasiert.
**Nicht gemessen:** echtes Handy. **Achtung Verhalten:** alte Dächer auf nur einer Wand bleiben stehen, neue brauchen 2 Träger.

**F4 Verträge (09.12.):** alles in Wildgrund (`labore/erde/js/`):
- `bauen-regeln.js`: `TEILE.pfosten` (`platz: 'ecke'`) · `statik(teile, boden)` mit 2-Träger-Regel für boden/dach ·
  `einsturz(teile, ohne, boden, vorherBoden) → [ids]` (nur Teile, die vorher hielten) · `abriss(teile, id, boden) → { weg, eingestuerzt, zurueck, rest }` ·
  `truemmer(art) → { bretter, steine, spaene }`.
- `einsturz.js`: `createEinsturz(welt, { absolut }) → { starte(platz, teile, rest), update(dt), anzahl, dispose }`; Trümmer über
  `welt.dienste.physik.brocken(…, { art: 'brett'|'stein'|'span' })`. `lose-dinge.js`: Art `brett` (bleibt liegen, Spielstand `bretter`).
- `welt.ebne(d, r, ziel)` (aus `planet-gelaende.js`) · `bauen.js` hört auf `welt.journal`: jede Geländeänderung prüft die Plätze im Umkreis
  (r der Op + Platzradius + 20 m) neu → untergrabene Teile stürzen ein. Test-Haken `__erde.erweiterung('bauen').reisseAb(id)`, `.info`.

**F6 (09.12.):** Großzauber verändern die Welt dauerhaft. Vier Zauber im Zauber-Fächer (✨): **☄ Meteor** (fliegt flach über den Himmel,
schlägt am Fadenkreuz ein → Krater r 7 m / −2,8 m + 18 Brocken), **⛰ Berg heben** (drei Stöße → Kuppe ≈ +7 m, r 11 m), **🧱 Erdwall**
(7 Buckel quer zum Blick, ≈ 13 m breit, ≈ 3,5–4 m hoch), **⚡ Erdriss** (8 Gruben im Zickzack, ≈ 17 m in Blickrichtung, ≈ −2,4 m).
Jeder Stoß = Journal-Ops (`mulde`) → Neuladen gleich; Bauten in der Nähe prüfen sich selbst (F4): Erdriss unter der Testhütte → ein Teil stürzt ein.
Abnahme headless (Seed 1337, `?uhr=12`): alle 4 Zauber ändern die Höhe am Ziel (−2,8 / +7,5 / +3,9 / −2,1 m), Neuladen auf den mm gleich,
keine Seitenfehler; teuerster Stoß 1,6–5,1 ms JS (Kachel-Neubau läuft in den Workern), höchstens ein Stoß je Bild.
Bilder `docs/bilder/fundament-f6-berg.png`, `-wall-riss-krater.png`. **Nicht gemessen:** Spitze am echten Handy (SwiftShader-Bilder 200–500 ms
schwanken ohne Zauber genauso). **Abweichung vom Plan:** Engine-`grosszauber` (Welle, Sturm, Wand mit Zerfall) noch nicht über die Nahwelt
angeschlossen – die bleibenden Zauber brauchen nur Journal + Physik; Senke fluten und Steinbrücke fehlen. Zauber kosten nichts (nur 1,2 s Abklingen).

**F6 Verträge (09.12.):** Wildgrund: `grosszauber-plan.js` (rein: `GROSSZAUBER`, `ARTEN`, `planeZauber(art, ziel, richtung, seed) → { schritte:
[{ t, ops: [{ x, z, r, dh }], brocken, einschlag? }], dauer }`, 4 Tests in `tests/erde-grosszauber.test.mjs`) · `grosszauber.js` (Erweiterung
`grosszauber`: Knöpfe über `welt.knopf(…, { gruppe: 'zauber' })`, `wirke(art, zielLokal?)`, `info { laufend, gewirkt, spitzeMs, flug }`) ·
`welt.verformeViele([[d, r, dh], …])` (ein Kachel-Neubau, einmal Gras, einmal sichern).

**`planet.js` aufteilen – Schnittkarte** (je Schritt Verhalten gleich, `npm test` + `npm run durchlauf` grün):
1. ✅ Startorte/Testszenen → `planet-startorte.js` (Kontext-Objekt, 31 Accessoren; 2158 → 1785 Zeilen, Durchlauf GRÜN).
2. ✅ Spieler-Zustand als ein Objekt `spieler = { gehen, fallV, amBoden, schwimmt }` + Gehphysik aus `bild()` → `planet-gehen.js`
   (`setzeGehen`, `zuFuss`, `halteAmBoden`; 1707 → 1648 Zeilen; Geh-Probe vorher = nachher). Später: Engine-`character-motor` über die Nahwelt.
3. ✅ Gelände-Eingriffe → `planet-gelaende.js` (Graben, Stollen, Höhlen-Flecken, Aktionen; ein Weg `eingriffAnwenden` für `verforme` + Aktionen; 1785 → 1707 Zeilen) = Heimat des Journals (F2).
4. Fernwald + Natur-Streu → eigene Dienste · 5. HUD-/Messtext aus `bild()` → `planet-hud.js` · 6. Aktionen zu Fuß → `planet-aktionen.js`.
