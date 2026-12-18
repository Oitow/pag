# Wildgrund · Tragwasser

Spielversuch für eine einzelne Hardcore-Runde in der Hauptwelt. Bestehende Spielstände bleiben unberührt. Zahlen und Tod sind vorläufige Regeln für diese Runde.

1. Am Süßwasser starten. Nur in Reichweite schöpfen, auch Teilfüllungen ermöglichen.
2. Acht Liter im offenen Eimer. Schritttempo, Bremsen, Landen und Kurven bewegen den Wasserspiegel. Der Verlust folgt dem Überlauf am Rand.
3. Über den vorhandenen Figuren-Dienst den Henkel mit der rechten Hand führen. Pegel und Tropfen verwenden dieselben lokalen Achsen wie die Physik.
4. Zum Feuer laufen, Kessel füllen, Wasser abkochen und trinken. Hitze, Durst und Essen teilen sich den vorhandenen Überlebenszustand. Beim Tod endet die Runde.
5. Mit Touch und Tastatur prüfen. Langsame und schnelle Wege sowie die Bilanz aus Eimer, Verlust, Kessel und getrunkenem Wasser vergleichen.

## Spielen

[Wasser fürs Lager starten](https://oitow.github.io/pag/labore/erde/?ort=hardcore&seed=7) oder im Menü unter „Spiel“ öffnen. Eine neue Runde beginnt mit dem leeren Eimer und zwei Stöcken, ohne Startwerkzeuge. Kein Speichern in dieser Runde. Tod oder Neuladen beendet sie.

- Am Ufer „Schöpfen“ antippen. Erneut tippen hält die Füllung an. Schon beim Losgehen endet das Schöpfen.
- Der Pfeil führt zum Dreibein. „Feuer ansehen“ dreht den Blick zum Lager. Links laufen, rechts die Kamera drehen. Oben zwischen Gehen und Rennen wechseln. Am PC gehen auch WASD, H für das Tempo und R für die angezeigte Aktion.
- Am Lager stehen bleiben, eingießen, zwei Stöcke auflegen und entzünden. Das Feuer wärmt, verbraucht bei Regen schneller Holz und hält Nachtwesen auf Abstand. Das Ziel ist ein Schluck und mindestens sechs Liter abgekochtes Wasser im Kessel. Die Runde geht danach weiter.
- Der 12-Liter-Kessel nimmt nur auf, was hineinpasst. Zusätzliches Rohwasser muss wieder aufkochen. Bei Bedarf Holz oder Stöcke sammeln und nachlegen. Für den Rückweg zeigt der Pfeil die Richtung zum ersten Ufer.

## Modell und Grenzen

Die Figur trägt den Eimer dauerhaft rechts. Beim Schöpfen zählt Süßwasser in Reichweite, die Hand selbst ist kein Kollisionsfühler. Flüsse und Seen werden als unerschöpflich behandelt. Die Überlaufmenge stammt aus zwei gedämpften Wellenachsen im vorhandenen Schwapptank, der in Schritten von 1/60 s läuft. Die Tropfen sind eine Darstellung des Verlustes. Sie verändern den Boden nicht. Das Eingießen läuft mit vier Litern pro Sekunde. Die Kochzeit skaliert mit der Füllung und ist fürs Spiel verkürzt. Nach dem Aufkochen kann die Figur direkt trinken. Es gibt keine Verdunstung oder Vereisung im Eimer.

## Prüfen

`node --test tests/eimer-physik.test.mjs tests/erde-eimer.test.mjs tests/erde-handfeuer.test.mjs`

Mit `&debug=1` liefert `window.__erde.eimer.info` in dieser Runde Wasserbilanz, Entfernung, Aktion und Zielzustand. Beim ersten Transport müssen Rest im Eimer, Verlust, Kesselinhalt und getrunkene Menge zusammen der geschöpften Menge entsprechen.
