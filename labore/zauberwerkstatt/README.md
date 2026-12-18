# Zauberwerkstatt

Runen-Baukasten zum Ausprobieren: **Form × Element × bis zu 2 Verstärker** ergibt einen Zauber mit festen Werten und
erzeugtem Namen („Frostwelle der Weite“). Zauber wirken auf eine kleine simulierte Welt: Wasserbecken, Sandhügel, Gras,
Strohpuppen, Holzkisten, Steinblock.

**Ansehen:** https://oitow.github.io/pag/labore/zauberwerkstatt/?test=1

## Bedienen (Handy, Hochformat)
- Unten Form, Element, Verstärker antippen. Gesperrte Runen (🔒) gibt es im **Runenbaum**.
- In die Szene **tippen** = wirken. **Ziehen** = zielen, beim Loslassen wirken. Strahl: halten und ziehen, er folgt dem Finger.
- **◆ Splitter** gibt es für zerstörte Ziele (+1) und für jede neu entdeckte Reaktion (+2). `+3◆` ist ein Test-Knopf.
- Runenbaum: je Stufe 3 Angebote, **eine** wählen – die beiden anderen sind für diese Stufe weg.
- `◐` wechselt die Ansicht (Übersicht, Becken, Sand).

## Parameter
`?test=1` (kein Speichern) · `?alles=1` (alles frei) · `?demo=1` (spielt Kombinationen in Schleife) ·
`?demo=frost|erde|feuer` (eine Szene für Bilder) · `?ort=uebersicht|becken|sand` · `?seed=7`

## Aufbau
| Datei | Was |
|---|---|
| `engine/gameplay/runen-zauber.js` | Formen, Elemente, Verstärker → Werte, Name, Synergien (reine Logik) |
| `engine/gameplay/runen-fortschritt.js` | Runenbaum mit Wahl, Splitter, Speichern/Laden |
| `engine/gameplay/runen-welt.js` | Wirkung auf die Welt über die Simulations-Schnittstelle |
| `engine/gameplay/runen-wirkung.js` | Ablauf (Flug, Welle, Strahl, Wand, Aura, Rune, Aufladen) + Treffer über Kapseln |
| `engine/render/runen-effekte.js` | Effekte als additive Karten, wenige Partikel (nutzt `zauber-effekte`) |
| `js/ersatz-simulation.js` | Ersatz für den Physik-Kern: Raster mit Boden, Sand, Wasser, Eis, Feuer, Brennstoff |
| `js/welt-ansicht.js`, `js/ziele.js`, `js/ui.js`, `js/main.js` | Bild, Ziele, Runen-Leiste, Ablauf |

**Echten Physik-Kern einstecken:** `createRunenWirkung({ simulation })` braucht nur `wasserHinzu`, `wasserEntziehen`,
`abtragen`, `auftragen`, `impuls`, `entzuenden` (Vertrag in `docs/plaene/SCHWARM-1812.md`). Optional: `frieren`, `tauen`,
`loeschen`, `tiefeAn`, `eisAn`, `brenntAn`, `bodenHoehe` – fehlt etwas, entfällt nur diese Wirkung.
