# 🧱 Asset-Baukasten – modular, begehbar, interaktiv, zerstörbar

> Ziel: Gebäude und Requisiten, die in Wildgrund/Erlenwacht **reinpassen** (Maßstab 1.8 m, Art-Direction, Vertexfarben,
> ein Material), aus **Modulteilen** zusammengesetzt sind, **betreten** werden können, **Interaktionen** anbieten
> (Tür, Truhe, Leiter, Licht) und **grob zerstörbar** sind (Teile brechen weg, Trümmer fallen, Ruine bleibt).
> Erst grob und robust, Feinheit später. Alles per Seed, alles mobil-tauglich.

## 0 · Ausgangslage (schon da – NICHT neu bauen)
| Baustein | Datei | Nutzen |
|---|---|---|
| Mesh-Bau, Farben, `kasten()`/`kreis()` | `engine/render/mesh-builder.js`, `engine/models/bau/bau-basis.js` | Geometrie + Kollisionskästen |
| Fertige Gebäude | `engine/models/bau/{haus,taverne,schmiede,tempel,wachturm,markt,mauer,…}.js` | werden auf Modulteile umgestellt (Phase 3) |
| Instanzen + Kollision | `engine/render/bau-instanzen.js`, `engine/world/kollision.js` | Platzieren, begehbare Kästen |
| Türen, Interaktion, Behälter | `engine/gameplay/{tueren,interaktion,behaelter}.js` | Tür auf/zu, „E“-Aktionen, Truhen |
| Lose Dinge mit Physik | `engine/gameplay/welt-dinge.js` | Trümmer/Beute als Weltdinge |
| Licht-Anker | `engine/models/bau/licht.js`, `engine/render/licht-pool.js` | Laternen, Fenster-Glühen |
| Krater/Gelände ändern | `engine/world/welt-aenderung.js` | Einschlag → Boden + Gebäude zugleich |

Vor jedem Schritt: `engine/KATALOG.md` grep'en (AGENTS.md „Baukasten zuerst“). Asset-Vertrag aus
`docs/plaene/WELT-STARTDORF.md` §A bleibt gültig und wird nur **erweitert** (additiv, Minor-Version).

## 1 · Raster & Maßstab (gilt für alle Teile)
- Raster **3 m** horizontal (Wandsegment = 3 m breit), Geschosshöhe **3 m**, Wanddicke 0.3 m, Türöffnung 1.1 × 2.2 m,
  Fenster 1.0 × 1.0 m auf 1.0 m Brüstung, Stufenhöhe ≤ 0.2 m (Kollision `stufe = 0.45` schafft das), Treppenbreite ≥ 1.0 m.
- Ursprung jedes Teils: Mitte unten, Vorderseite +z (wie Startdorf-Vertrag). Drehung nur in 90°-Schritten.
- Budget: Teil ≤ 300 Dreiecke, ganzes Haus ≤ 3000, Dorf sichtbar ≤ 150 k (über `lod-budget.js`).
- Stil: Vertexfarben + `FARBEN` aus `bau-basis.js`, leicht schiefe Kanten (Seed-Jitter ±3 cm) gegen Bauklotz-Look,
  Dach überstehend, Sockel aus Stein (Übergang zum Boden), 4–5 Varianten je Teil (ART-DIRECTION §3).

## 2 · Datenmodell (reine Logik, ohne THREE)
```js
// Bauplan eines Gebäudes = Liste von Teilen im Raster
bauplan = { seed, stil: 'holz'|'fachwerk'|'stein', teile: [
  { typ: 'wand', x: 0, y: 0, z: 0, dreh: 0, variante: 1, oeffnung: 'tuer'|'fenster'|null },
  { typ: 'boden', … }, { typ: 'dach', … }, { typ: 'treppe', … }, { typ: 'stuetze', … }, { typ: 'requisit', art: 'truhe', … } ] }
// Zustand pro Teil (für Zerstörung + Speichern)
teilZustand = { lp: 100, kaputt: false, stuetztAuf: [ids], getragenVon: [ids] }
```
- Stützgraph: Boden/Fundament trägt Wand/Stütze, Wand/Stütze trägt Decke/Dach. Teil ohne tragenden Weg zum Fundament → fällt.
- Speicherbar als kleines JSON (nur Abweichungen vom Seed: `{ kaputt: [ids], lp: {id: wert} }`).

## 3 · Phasen (je Phase ein Branch/PR, in `docs/ARBEIT.md` eintragen)

### P1 – Modulteile `engine/models/bau/modul-teile.js` (+ Test) ✅
Fabriken: `createWand({ seed, stil, variante, oeffnung })`, `createBoden`, `createDach({ form: 'sattel'|'pult'|'zelt' })`,
`createTreppe`, `createStuetze`, `createGelaender`, `createFundament`. Rückgabe = bestehender `asset`-Vertrag
+ neu `anker.tuer`, `anker.fenster[]`, `bruchstuecke` (2–4 vorgeschnittene Teilgeometrien für Zerstörung, s. P4).
**Abnahme:** Tests: baut je Stil/Variante, Budget, `masse` ±20 %, deterministisch; Türöffnung ≥ 1.1 × 2.2 m frei.

### P2 – Bauplan-Generator `engine/world/bauplan.js` (reine Logik + Test) ✅ 06.12.
`erzeugeBauplan({ seed, art: 'hütte'|'haus'|'taverne'|'turm'|'ruine', breite, tiefe, geschosse })` → Bauplan (s. §2).
Regeln: immer genau 1 Eingang zur Wegseite, Innenraum frei begehbar (Flutfüllung vom Eingang erreicht ≥ 90 % Bodenfläche),
Treppe bei > 1 Geschoss, Fenster auf mindestens 2 Seiten. `stuetzGraph(bauplan)` liefert Trag-Kanten.
**Abnahme:** Tests: Determinismus, Eingang erreichbar, keine schwebenden Teile, Stützgraph zusammenhängend.

### P3 – Zusammenbau + Begehbarkeit `engine/models/bau/gebaeude.js` ✅ 06.12. (Schicht models, nicht render)
Bauplan → zusammengeführte Geometrie (ein Draw-Call je Gebäude, Instanzen für Wiederholung) + Kollisionskästen in
`kollision.js` (Wände fest, Böden/Treppen `begehbar`). Innenraum: Dach blendet aus, wenn Spieler drin
(Kamera-Ziel im Gebäude-AABB → Dach `visible=false` bzw. Ausblenden über `ueberblenden.js`).
Bestehende `haus.js`, `taverne.js` usw. bekommen intern einen Bauplan (Außen-API gleich lassen → keine Brüche).
**Abnahme:** Labor `labore/bauwerk/` (mit `spiel.json`, `?test=1`, `?ort=haus|turm|ruine`): Figur läuft rein, Treppe hoch,
stößt nicht durch Wände. Bild mit `node tools/bild.mjs labore/bauwerk --query "?test=1&ort=haus"` gemacht **und angesehen**.

### P4 – Grobe Zerstörung `engine/gameplay/zerstoerung.js` (Logik + Test) + `engine/render/truemmer.js`
- Schaden: `trefferAn(gebaeude, punkt, radius, schaden)` verteilt Schaden auf Teile im Radius (Zauber, Explosion, Meteor,
  Nahkampf an Tür/Palisade). LP je Stil: Holz 60, Fachwerk 100, Stein 200; Feuer macht Holz +50 % Schaden.
- Teil bei LP ≤ 0 → `kaputt`, ersetzt durch seine `bruchstuecke` als `welt-dinge` (Physik, fallen, liegen 30 s, dann
  einfrieren als Schutt-Instanz). Max. 40 aktive Trümmer gleichzeitig (Rest sofort Schutt) – Handy!
- Danach `stuetzGraph` neu prüfen: getragene Teile ohne Halt stürzen mit 0.2 s Versatz ein (Kaskade, max. 3 Wellen).
- Ruinenzustand bleibt: Kollision der kaputten Teile entfernen, Schuttkästen begehbar. Staub = Gauß-Splat-Puff
  (`gauss-wolke.js`), Knackgeräusch über `audio/klang.js`.
- Einschlag mit Krater: `welt-aenderung` und `trefferAn` mit demselben Punkt aufrufen.
- Speichern: nur `{ gebaeudeId: { kaputt:[…], lp:{…} } }` im Spielstand.
**Abnahme:** Tests: gleicher Treffer = gleiches Ergebnis (Seed), Dach fällt wenn alle Wände weg, Fundament nie kaputt,
Trümmer-Obergrenze hält. Labor `?ort=zerstoeren`: Knopf „Meteor“ → Haus bricht teilweise ein, FPS am Handy ≥ 30 (Wert in STAND notieren).

### P5 – Interaktion & Requisiten `engine/models/bau/requisiten.js` + Anbindung
Truhe (→ `behaelter.js`), Tür (→ `tueren.js`, auch einschlagbar: LP 40), Leiter (→ `klettern.js`), Bett (Speicherpunkt),
Werkbank/Esse (→ `stationen.js`), Laterne/Kamin (→ `licht.js`, Licht geht aus wenn zerstört), Fass/Kiste (zerbrechlich,
lässt Beute über `beute.js` fallen). Jedes Requisit: `anker.interaktion`, optional `lp`.
Bauplan-Generator setzt pro Art passende Requisiten (Taverne: Theke, Fässer; Schmiede: Esse, Amboss).
**Abnahme:** Im Labor jede Interaktion einmal ausgelöst; Bild innen bei Laternenlicht angesehen.

### P6 – Integration (Zusammenführ-Schritt, nur Hauptmodell)
`modul-dorf.js` nutzt Bauplan-Gebäude; Wildgrund-Siedlungen/Ruinen per `welt-plan` platzieren (Ruinen = Bauplan mit
vorab kaputten Teilen + Moos-Splats). Zauber (`modul-zauber.js`) rufen `trefferAn` auf. `npm run katalog`, CHANGELOG,
Stufe im `module-register.js` hochsetzen, STAND.md aktualisieren.

## 4 · Reihenfolge & Parallelität
P1 → P2 parallel möglich (Vertrag §2 steht). P3 braucht P1+P2. P4 und P5 parallel nach P3. P6 zuletzt.
Jeder PR: „Was / Geprüft / Nicht geprüft“ + Pages-Link `https://oitow.github.io/pag/labore/bauwerk/?test=1`.

## 5 · Bewusst später (nicht jetzt bauen)
Voxel-feine Zerstörung, echte Bruchsimulation, Spieler-Bausystem (Teile frei setzen à la Valheim – das Datenmodell §2
ist aber schon dafür gedacht), Innenausstattung prozedural pro Raum, Gebäude-LOD-Impostor.

## 6 · Hinweise für P3 (aus P2)
- `erzeugeBauplan` liefert Positionen in Metern (Mitte unten des Gebäudes, Tür bei `eingang`), plus Rasterindex `i, j, g` je Teil.
  Wände des Geschosses `g` beginnen bei `SOCKEL + 3·g` (SOCKEL = 0.5 = Fundament-Oberkante); Boden oben 0.2 m dick.
- `dreh` 0–3 → Winkel `dreh·π/2`; Wand-Vorderseite zeigt nach außen. Dach je Zelle (`dreh` 1 = First entlang x).
- Ruinen: `plan.kaputt` enthält vorab kaputte + nachgestürzte ids → diese Teile in P3 einfach nicht bauen.
- `einsturz(plan, kaputt)` ist schon die Kaskaden-Logik für P4 (Wellen/Versatz macht P4 selbst).

## 7 · Stand nach P3 (06.12.)
- `createGebaeude({ plan, kaputt, x, y, z, winkel })` → `koerper` + `dach` (2 Draw Calls), `kollision` in Weltkoordinaten
  (jeder Kasten hat `daten.teil` = Teil-id → P4 entfernt so die Kästen kaputter Teile), `innen()` fürs Dach-Ausblenden.
- Eingangsstufe (2 Trittsteine) vor der Tür, weil der Sockel 0.5 m > Stufe 0.45 m ist. Treppen nur mit freiem Antritt im Haus
  (darum: mehrstöckig ⇒ eine Seite ≥ 3 Zellen; Turm 6 × 9 m).
- Budget real: Haus 9 × 6 m, 2 Geschosse ≈ 7–10 k Dreiecke (Test: ≤ 1200 + 600 je Zelle·Geschoss). Für Dörfer später LOD/Impostor.
- Offen für später: Dach je Zelle ergibt Doppel-Giebel („M-Dach“) – durchgehendes Dach über die kurze Seite wäre schöner;
  Bestandsgebäude (`haus.js` usw.) noch nicht auf Baupläne umgestellt; Requisiten werden noch nicht gebaut (P5);
  Labor hat noch keine laufende Figur (Begehbarkeit ist per Test mit `kollision.js` geprüft).
- Labor: `labore/bauwerk/?test=1&ort=haus|huette|taverne|turm|ruine`, Knopf „Variante“ = anderer Seed, Häkchen „Dach“.
