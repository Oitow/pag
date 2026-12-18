# Schwarm 18.12. · Wildgrund aufs nächste Level

> Goi (18.12.): „Schnapp dir ein paar Agents … Welt, Assets, Charakter, Fähigkeiten, Zauber. Physik leicht, aber echt:
> Wasser schöpfen und rübergießen, Pfütze trocknet über eine Stunde, Eimer durch Sand ziehen → Mulde. Klinge prallt ab
> oder schneidet. PS2-Look: grobe Formen, feine Details, wenig Dreiecke.“

**Leitsatz:** Leichte Physik mit echter Wirkung. Lieber vereinfacht und flüssig auf dem Handy (Xiaomi 14T Pro, WebGL2) als exakt und ruckelig.
Jede Simulation hat ein festes Budget (Zellen, Partikel, ms pro Bild) und eine billige Rückfallstufe.

## Sechs Bereiche, sechs Branches

| # | Bereich | Branch | Eigene Dateien (nur diese ändern) |
|---|---|---|---|
| 1 | **Physik-Spielplatz**: Wasser, Sand, Eimer, Wanne, Pfütze, Rutsche | `claude/physik-spielplatz` | `engine/physik/*` (neu), `labore/physikplatz/*` (neu) |
| 2 | **Klingen-Kampf**: Abprallen, Einschneiden, Abtrennen | `claude/klingen-kampf` | `engine/gameplay/klinge-*.js`, `engine/render/klinge-*.js`, `labore/klingenprobe/*` (neu) |
| 3 | **PS2-Bildstil** + Leistungsmessung | `claude/ps2-stil` | `engine/render/ps2-*.js` (neu), `labore/ps2stil/*` (neu), ein Schalter `?stil=ps2` in `labore/erde/js/planet-grafik.js` |
| 4 | **Spielfigur im PS2-Look** (wenig Dreiecke, Detail über Textur) | `claude/figur-ps2` | `engine/models/character/ps2-*.js` (neu), `labore/figur-ps2/*` (neu) |
| 5 | **Zauber & Fähigkeiten**: Runen-Baukasten + Fortschritt | `claude/zauber-runen` | `engine/gameplay/runen-*.js`, `engine/render/runen-*.js`, `labore/zauberwerkstatt/*` (neu) |
| 6 | **Requisiten im PS2-Look** (Eimer, Fässer, Kisten, Zaun …) | `claude/requisiten-ps2` | `engine/models/requisiten/*` (neu), `labore/requisiten/*` (neu) |

Geteilte Dateien (`engine/KATALOG.md`, `module-register.js`, `STAND.md`, `README.md`, `index.html`, `ARBEIT.md`) ändert nur der Zusammenführ-Schritt.
Jeder Bereich liefert am Ende in seinem PR einen Absatz „Was / Geprüft / Nicht geprüft / Link“.

## Gemeinsame Verträge

### Physik-Kern `engine/physik/` (Bereich 1 schreibt, 2/5 dürfen lesen)
Reines JS ohne three.js, Einheiten Meter, Liter, Sekunden. Feste Schrittweite 1/60 s, Zeitraffer-Faktor erlaubt.

```js
// Flachwasser auf Raster (virtuelle Rohre). Boden = Funktion oder Sandfeld.
createWasserFeld({ breite, tiefe, zelle, boden(x,z) }) -> {
  schritt(dt), wasserHinzu(x, z, liter), wasserEntziehen(x, z, radius, liter) -> liter,
  hoeheAn(x, z) -> m (Wasserspiegel), tiefeAn(x, z) -> m, gesamtLiter(),
  verdunstung: { mmProStunde, versickerungMmProStunde }, zeitraffer
}
// Sand als Höhenfeld mit Schüttwinkel; nass = steiler.
createSandFeld({ breite, tiefe, zelle, grundHoehe }) -> {
  schritt(dt), hoeheAn(x, z), abtragen(x, z, radius, liter) -> liter, auftragen(x, z, radius, liter),
  ziehen(vonX, vonZ, nachX, nachZ, breite, tiefe) -> liter (Mulde + Wall), feuchte(x, z) 0..1, gesamtLiter()
}
// Gefäß: Füllstand aus Wasser und Sand, Kippwinkel → Ausfluss über den Rand.
createGefaess({ radiusOben, radiusUnten, hoehe }) -> {
  wasser, sand (Liter), kippung (rad), ausflussRate() -> l/s, randPunkt() -> {x,y,z} lokal,
  schoepfen(eintauchTiefe, verfuegbar) -> liter, schritt(dt, { lage }) -> { ausWasser, ausSand }
}
// Strahl: Partikel mit Volumen, Pool fest begrenzt (Handy ≤ 600).
createStrahl({ max }) -> { ausstoss(pos, vel, liter, art), schritt(dt, welt), partikel, aktive }
// welt = { bodenHoehe(x,z), flaechen: [{ normale, punkt, reibung, grenzen(x,y,z) }], gefaesse: [...], landen(p) }
```

### Ziel-Schnittstelle für Treffer und Zauber (Bereich 2 und 5)
```js
// Jedes treffbare Ding meldet Kapseln mit Material.
ziel = { id, kapseln: [{ a:{x,y,z}, b:{x,y,z}, r, teil:'arm_l'|..., material:'fleisch'|'leder'|'metall'|'holz'|'stein'|'stroh' }],
         treffer(ergebnis) }
// ergebnis = { art:'abprall'|'schnitt'|'abtrennung', punkt, normale, tiefe, teil, material, wucht }
```
Materialhärte und Schnittwiderstand stehen als Tabelle in `engine/gameplay/klinge-material.js` (Bereich 2); Zauber nutzen sie für Wirkung auf Stein/Holz.

### Bild-Werkzeuge (Bereich 3 schreibt, 4 und 6 dürfen nutzen, wenn schon da – sonst eigenes)
`engine/render/ps2-texturen.js`: `erzeugeTextur(art, { groesse:64|128, seed, farbe })` → `CanvasTexture` mit `NearestFilter`
für `holz|stein|leder|stoff|metall|rinde|gras|sand|erde|haut`. Bereich 4 und 6 bauen eigene Hilfen in ihren Ordnern,
falls die Datei beim Start noch fehlt – zusammengelegt wird beim Zusammenführen.

## Abnahme (Goi testet am Handy, Hochformat, Touch)
1. Physik-Spielplatz: Eimer in die Wanne tauchen → voll; über zweiten Eimer kippen → Wasser fließt sichtbar als Strahl hinüber, Füllstände stimmen.
   Auf den Boden kippen → Pfütze breitet sich aus, trocknet (Zeitraffer-Knopf: 1 h in ~30 s). Eimer durch Sand ziehen → Mulde + Wall, Sand im Eimer.
   Rutsche: Wasser oben reingießen → läuft runter, landet unten. Ziel ≥ 50 fps am Handy.
2. Klingenprobe: Schlag gegen Stein prallt ab (Rückstoß, Funken), Holz bleibt stecken, Stroh/Fleisch wird geschnitten, starker Schlag trennt Arm ab.
3. PS2-Stil: Vorher/Nachher-Bild in Wildgrund mit `?stil=ps2`, Bildrate nicht schlechter als vorher.
4. Figur: ≤ 3.000 Dreiecke, 1 Textur, liest sich aus Spielkamera klarer als vorher.
5. Zauberwerkstatt: aus Form × Element × Verstärker bauen, Fortschritt mit Wahl, Feuer verdampft Wasser, Erde hebt Sand.
6. Requisiten: Galerie mit ≥ 20 Teilen, je ≤ 600 Dreiecke, alle mit Zerbrechen in 3–6 Brocken.

## Gois Antworten (18.12.) · Runde 2
- **Bildstil:** PS2 wird der Hauptlook von ganz Wildgrund (`?stil=alt` = bisheriger Look als Vergleich/Notausgang).
- **Welt-Simulation:** Feuer breitet sich aus (Holz/Gras, Wind trägt Funken, Rauch, Asche) · Wetter verändert die Welt (Regen füllt Pfützen/Flüsse, Schlamm, Schnee schmilzt) · Pflanzen und Felder (säen, mit dem Eimer gießen, wachsen, verdorren).
- **Spieler:** Körper und Überleben (Wärme, Nässe, Erschöpfung, Verletzung je Körperteil).
- **Kampf:** Gegner mit Trefferzonen (Rüstungsteile abschlagen) · Bogen und Wurfwaffen (ballistisch, Pfeile stecken) · Schild und Parade (Timing, Schild bricht) · Bosse zerlegen (Teile abtrennbar).
- Reihenfolge-Vorschlag Runde 2: erst Runde-1-Bausteine nach Wildgrund holen (Eimer/Pfütze/Sand im echten Gelände, Klinge in `kampf-zufuss`), dann Feuer + Wetter→Pfützen auf dem Physik-Kern, dann Körper/Verletzung zusammen mit Trefferzonen.
