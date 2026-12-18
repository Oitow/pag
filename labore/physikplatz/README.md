# Physik-Spielplatz

Leichte, aber echte Physik zum Anfassen: Wasser schöpfen und rübergießen, Pfütze trocknet, Eimer durch Sand ziehen, Rutsche.
Ansehen: https://oitow.github.io/pag/labore/physikplatz/?test=1

## Bedienen (Handy hochkant zuerst)
- **Ein Finger** ziehen: gehaltenen Eimer waagerecht schieben. **Zwei Finger**: Kamera drehen, zoomen, neigen.
- **Kippen** (0–150°) und **Höhe** (−14 cm = eintauchen/eingraben bis 160 cm) über die Regler unten.
- **A abstellen / B greifen**: zwischen den Eimern wechseln. Ein abgestellter Eimer steht und fängt Wasser.
- **Richtung ↻**: Ausguss um 45° drehen. **Zeit ×120**: 1 Stunde in 30 Sekunden (Pfütze trocknet). **Neu**: zurücksetzen.
- Desktop: Linksziehen = Eimer, Rechtsziehen = Kamera, Rad = Zoom, WASD/Q/E/R/F/Z/X, Leertaste = greifen, T = Zeitraffer.

## URL
`?test=1` sofort spielbar · `?ort=wanne|sand|rutsche|pfuetze` · `?demo=giessen|ziehen|rutsche` (automatisch) ·
`&halt=9` friert die Demo bei 9 s ein (Standbild) · `?pr=1` Pixelfaktor (1 = grobe PS2-Pixel).

## Bausteine
`engine/physik/wasser-feld.js` (Boden 10 cm, Wanne 5 cm), `sand-feld.js` (ganzer Platz, 5 cm, Rutschen nur im geänderten Bereich),
`gefaess.js` (zwei 8-l-Eimer), `strahl.js` (≤ 600 Partikel, Rinne der Rutsche). Labor-Dateien: `js/welt.js` verbindet alles,
`js/ansicht.js` zeichnet, `js/modelle.js` feste Modelle, `js/steuerung.js` Eingabe, `js/demo.js` Abläufe.
