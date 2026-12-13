# Wildgrund · Fracht über den Küstensteg

1. Im Weltmenü bei der Vulkanprobe einsteigen. Gleicher Planet, lokales Koordinatensystem in Metern (x rechts, y oben, −z vor), Versuch ohne Lesen oder Schreiben des Spielstands.
2. Vier Radkontakte auf einem 96 m langen Steg. Orange Bohlen markieren Erhöhungen. Lenken, rollen lassen und bremsen sollen einen Unterschied machen. Sieg durch rechtzeitiges Anhalten mit Ladung.
3. Wiederverwendbare offene Behälter. Je 1/60 s lokale Beschleunigung inklusive Schwerkraft übergeben. Überlauf in Litern, fliegende Äpfel als Ereignisse an die Welt. Die Behälter kennen weder Fahrzeug noch Grafik.
4. Mobil und Tastatur, Nahansicht der Ladung, Neustart ohne Neuladen und wiederholbare Vergleichsfahrt. Zeit pro Physikschritt getrennt von Bildrate ausweisen.
5. Prüfen mit identischen Eingaben bei verschiedenen Bildraten, Wasserbilanz und Lastverlust, Bilder von Start und Fahrt. Keine Änderung der normalen Fortbewegung.

## Nachspielen

Wildgrund → Orte & Tests → Küstensteg oder `labore/erde/?ort=karren&seed=1337`. Ziehen halten, mit den Pfeilen quer lenken, vor der grünen Zone ausrollen, zwischen 86 und 96 m anhalten. W/A/S/D oder Pfeiltasten, Leertaste bremst. Über das Bild wischen oder mit der Maus ziehen dreht die Kamera um den Wagen, auch während der Pause. C wechselt die Kamera, P pausiert und R belädt neu. Über ••• starten Schnellfahrt und Schonfahrt jeweils neu. Beide folgen der Mittellinie. Manuell eingreifen übernimmt die Steuerung. Wechsel zwischen 55 und 88 Prozent belädt neu. Zeitlupe ändert die Zahl der Schritte pro Sekunde, jeder Schritt bleibt gleich lang.

### Messfahrt auf Seed 1337

Beide Läufe beginnen mit 582,2 Litern und 16 Äpfeln bei 88 % Füllstand. Auswertung nach dem Ausschwingen. Zeit bis zum Halt in Simulationssekunden.

| Fahrt | Zeit | Position | Wasser übrig | Äpfel übrig |
|---|---:|---:|---:|---:|
| Schnellfahrt | 11,57 s | 91,44 m | 382,7 l | 11 |
| Schonfahrt | 22,50 s | 90,16 m | 460,3 l | 16 |

Die Physik lässt sich mit `node --test tests/karren.test.mjs` ohne Rendering vergleichen. Auf dem Testrechner mit Node 24 lagen 200 Schnellfahrten nach 20 Aufwärmläufen im Median bei rund 0,006 ms pro Schritt (je 720 Schritte, ohne Darstellung, Ton, Weltsimulation und Eingabe). Die Anzeige im Browser mittelt die Zeit des Physikaufrufs über etwa eine Sekunde. Die Messauflösung hängt vom Browser ab. Bei mehr als 100 ms pro Bild verlangsamt sich die Simulation, damit keine unbegrenzte Nachholarbeit anfällt.

### Gültigkeitsbereich

- Spielphysik auf einer geraden Teststrecke. Der Wagen fährt vorwärts und lenkt seitlich. Vier Radproben, gefederte Plattform und kleine Kippwinkel, kein freier Überschlag oder Geschirr. Masse und Füllstand ändern Anzug und Bremsweg.
- Pro Bottich eine gedämpfte Schwingung je Achse. Auftrieb und gegenseitige Kontakte für die Früchte. Keine Volumenverdrängung durch Äpfel. Wasser wird am Rand in Litern bilanziert. Spritzer sind eine begrenzte Darstellung des Abflusses.
- Maximal 16 ausgeworfene Früchte in der bestehenden Körperwelt. Die letzten 64 nassen Stellen reduzieren ihre Bodenreibung und Rückprallhöhe. Die Flecken zählen keine zusätzlichen Liter und sind kein zweites Flüssigkeitsfeld. Außerhalb des Bottichs gibt es keine gegenseitigen Apfel- oder Wagenkollisionen.
- Nur die Probe lädt die neuen Module. Neustart leert Ladungsverluste, nasse Stellen und Spritzer. Der normale Weltstand bleibt erhalten. Der Versuch enthält keine Verteilung der Fracht über die ganze Welt.

## Zu Fuß in Wildgrund

1. Den Wagen als temporäres Objekt am Spielort anbieten. Die Wasserfahrt bekommt zusätzlich einen Start nahe einem Gewässer und eine steingefasste Sammelstelle. Der Steg bleibt als Vergleich erhalten.
2. Deichsel in Reichweite aufnehmen und loslassen. Die Spielfigur zieht mit demselben Stick wie beim Laufen. Das Zugmodul prüft den Wagenweg und liefert einzelne Radwege für die sichtbaren Speichen.
3. Boden, Steine, Wasser und Hindernisse über die Nahwelt. Das Fahrwerk folgt den gedrehten Kontaktpunkten. Beide Spielorte teilen sich Bottiche, Ladungsverlust und Bodenreaktionen.
4. Abgabe in Litern direkt aus den Bottichen, Höhenstand aus der Grundfläche. Vor und nach der Entnahme bleibt die Wassermenge nachvollziehbar.
5. Tests für Kurve, Parken, Hindernis und Mengenbilanz. Start, Ziehen, Abstellen und Becken im Browser prüfen.

### Wasserfahrt ausprobieren

Unter „Orte & Tests → Wasserfahrt“ oder mit `labore/erde/?ort=wasserfahrt&seed=7` beginnt eine Übungsfahrt. Anpacken, am Stick nach vorne ziehen und bei Bedarf auf der rechten Bildschirmhälfte die Kamera drehen. Wer am PC spielt, nutzt J zum Greifen und Abstellen, WASD zum Gehen, K für den Tempowechsel und L zum Umfüllen. Die Pfeiltasten links und rechts drehen den Blick. Mit dem Wagen über eine weite Kurve wenden oder mit S zurückschieben. Der Weg ist frei wählbar.

Der Wagen startet mit rund 582 l. Das Becken mit dem Tropfenbanner fasst 1.200 l. „Becken füllen“ stellt den Wagen ab, entnimmt das Wasser schrittweise und hebt den Wasserspiegel um das abgegebene Volumen geteilt durch die Grundfläche. Für die nächste Fahrt am Ufer nachfüllen. Der Wasserstand des Flusses bleibt dabei konstant. Ein gemauertes Becken mit bekannter Form ist die erste Stufe. Das Füllen beliebiger selbst gegrabener Mulden ist noch offen.

Im freien Spiel erscheint der Wagen über „Spiel → Handkarren hier aufstellen“ in Griffweite. Bei einem zweiten Aufruf wird der abgestellte Wagen mit seiner aktuellen Ladung versetzt. Der Wagen gehört zur laufenden Sitzung. Die Übungsfahrt lädt und schreibt keinen Weltspielstand. Das Freihalten der Kameraspur und der ebene Platz unter dem Becken sind auf diesen Testort begrenzt.

### Vergleich der Fahrweisen

Gleicher gerader Zug bis 38 m, direkt am Ziel umfüllen. Seed 7, Radius 100 km, Höhenproben des Planeten in der Nahwelt, 60 Bilder/s simuliert. Gemessen ohne Grafik, Tiere und normale Geh-Kollision. Durch Lenken und Bremsen ändern sich die Werte im Spiel.

| Gang | Fahrzeit | Im Becken | Äpfel |
|---|---:|---:|---:|
| Sanft | 23,58 s | 572,1 l | 16 |
| Eilig | 12,03 s | 510,6 l | 15 |

Bei 15, 30, 60, 90 und 144 Bildern/s lag die Spanne pro Gang für Seed 7 unter 0,3 l. Die Deichsel wird mit Restzeit zwischen den Fußpositionen interpoliert. Die vier Radwege berücksichtigen Kurven und Rückwärtsfahrt. Außerhalb von 10 m pausiert die Simulation, jenseits von 125 m bleibt der Wagen unsichtbar. Ein geparkter und beruhigter Wagen überspringt weitere Physikschritte, bis er wieder bewegt, befüllt oder durch Geländeänderungen geweckt wird.
