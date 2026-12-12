# Wildgrund · Vulkanprobe im Küstenwasser

1. `?ort=ausbruch` isoliert den Spielstand und sucht vom Hotspot aus flaches Meer. Ein kleiner Küstenkegel entsteht über dieselben Eingriffe wie bei Großzaubern. Lokale Meter, y über Meer.
2. Feste Schritte für die Leichtphysik. Schwere Einschläge verformen den Boden gebündelt. Wasserkontakt bremst und kühlt Brocken.
3. Ein begrenztes Höhenfeld erhält Boden und Wasserstand aus der Planetenprobe. Schmelze folgt dem Gefälle der freien Oberfläche, erkaltet zu Basalt, dessen Höhe den nächsten Fluss umlenkt. Das Meer bleibt ein Reservoir mit festem Pegel.
4. Wind aus dem Weltwetter treibt die Asche und den Dampf. Regen beschleunigt die Abkühlung. Eingaben für Neustart, Wetter und Blick auf die Mündung.
5. Abnahme mit zwei Seeds, Vorher/Nachher vom selben Standort, Hochformat, Massenbilanz, Aufprall und Wasserreaktion. Keine automatische Eruption im normalen Spiel.

## Nachspielen

[Seed 1337 starten](https://oitow.github.io/pag/labore/erde/?ort=ausbruch&seed=1337). Mit `&manuell=1` auf „Ausbruch“ warten. „Pause“ hält die lokale Simulation an, das Weltwetter läuft weiter. „Ufer“ wechselt die Kamera, „Sturm“ setzt das Wetter für den Vergleich, ↻ lädt den Versuch neu. „Orte & Tests“ übernimmt Seed und Radius. Sichtweite anfangs 4 km, über die Weltsteuerung änderbar.

Die 24 Brocken nutzen die Körperphysik mit 30 Hz, höchstens fünf Einschläge heben Mulden aus. Die Schmelze wird im 208 × 208 m großen Ausschnitt alle 1/15 s verteilt. Die Anzeige zählt zuerst die erstarrte Menge, bei Meerwasserkontakt den dort erstarrten Anteil und zum Schluss den gesamten Basalt. Das Abkühlmodell ist für kurze Spielversuche beschleunigt. Eine Wärmeleitung im Gestein, Verdrängung von Meerwasser und Kollisionen der Brocken untereinander sind nicht simuliert.

## Zweiter Schritt · Elemente am Spielort

1. Derselbe Flusslöser für Vulkan und lokale Quellen. Wassergüsse haben ein begrenztes Volumen. Nur das Wasser, das die Schmelze erreicht, kann sie direkt kühlen. Gewässer behalten ihren Pegel.
2. Positionen fest auf der Kugel. Bis zu drei örtliche Felder, ohne aktive Quelle keine Flussrechnung. Der Spielstand behält sein Schema. Flüssigkeiten und Basalt bleiben temporär.
3. Wettereinfluss, Bodeneingriffe, Fußhöhe und Hitze am Spieler. Meteor und Wasserzauber erhalten Zugang über die Weltdienste.
4. Über „Elemente“ im normalen Weltmenü mit dem gemeinsamen Fadenkreuz zielen. Direktlink zur Küste ohne Spielstand. Abnahme an zwei Seeds, Wasserbilanz und erneuter Vulkanvergleich.

### Bedienung und Grenzen

[Direkt an die Küste](https://oitow.github.io/pag/labore/erde/index.html?ort=elemente&seed=1337) oder im Menü unter Spiel → Elemente. Fadenkreuz auf den Boden richten, Lava antippen, während des Zuflusses Wasser darübergeben. Alternativ einen Graben ziehen oder einen Damm aufschütten und den Flussweg vergleichen. ↻ entfernt die Schichten, in der Vulkanprobe startet es den gesamten Versuch neu. × schließt die Leiste und nimmt den dort aktivierten Sturm zurück.

Der freie Versuch nutzt bis zu drei getrennte, jeweils 56 m breite Ausschnitte. Bei Bedarf weicht der älteste ruhende Ausschnitt. Am Rand läuft Wasser aus dem Versuch, Schmelze erstarrt dort. Schichten werden weder zwischen Ausschnitten übertragen noch im Spielstand gespeichert. Wasserstand, Wärmeverlust und Versickerung sind vereinfachte Spielregeln. Am Küstenschlot landen die Güsse direkt im größeren Feld des Vulkans.

## Dritter Schritt · Fluss und Staudamm

1. Einen lokalen Fluss in Wildgrund speisen. Der Zufluss reagiert auf Regen, der Abfluss folgt dem Gelände.
2. Damm im Flussbett aufbauen, öffnen und wieder schließen. Jede Änderung muss die tatsächliche Wasserverteilung beeinflussen.
3. Überflutete Ufer, Überlauf und die Welle nach dem Öffnen sichtbar machen. Der Versuchsstart bleibt vom Spielstand getrennt.
4. Volumenbilanz, Rückstau und Durchbruch prüfen. Bedienung und Ansicht im Hoch- und Querformat testen.
