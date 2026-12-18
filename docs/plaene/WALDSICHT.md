# Wildgrund · Waldsicht am 18. Dezember 2026

[Turm](https://oitow.github.io/pag/labore/erde/?ort=turm&seed=1337&grafik=Mittel&sicht=1.5&ziel=aus&uhr=16&wetter=klar&test=1) · [Wald am Hang](https://oitow.github.io/pag/labore/erde/?ort=wald&seed=1337&grafik=Mittel&sicht=1.5&ziel=aus&uhr=16&wetter=klar&test=1) · [Mammutwald](https://oitow.github.io/pag/labore/erde/?ort=wald&seed=7&grafik=Mittel&sicht=1.5&ziel=aus&uhr=16&wetter=klar&test=1)

| Turm vorher | Turm nachher |
|---|---|
| ![Turm vor dem Umbau](../bilder/waldsicht/turm-vorher.jpg) | ![Steinbrüstung und Messingeinlagen](../bilder/waldsicht/turm-nachher.jpg) |

## Was sich im Spiel ändert

Am Turm haben Mauer und Platten dieselbe Steinstruktur. Klüfte kommen aus dem Felsmodul, die Einlagen aus der Messingpalette des Wanderers. Die Plattform bleibt begehbar wie zuvor.

Waldboden und Gras verwenden weiter die Verteilung der Hauptwelt. Die Grasringe wechseln sanfter, zwei Graskarten entstehen im selben Durchgang. Eine kleine Rindenstruktur überbrückt die Ladezeit. Bereits verwendete Baumarten kommen beim Berechnen der Rinden zuerst an die Reihe.

Der Fernwald wechselt beim Regeln der Renderauflösung seine Dichte nicht mehr mit. Die Übergabe richtet sich nach dem Stammfuß relativ zur Spielfigur. Bei der Teilung im Übergangsbereich behalten Punkte auf gleichem Untergrund Position und Typ. Abweichende Hangneigung, Feuchte oder Bodenhöhe können den Bestand weiterhin ändern. Der äußere Wald bleibt eine Annäherung. Die Vergabe der feinsten 3D-Stufen in `natur.js` bleibt unverändert.

Der Renderer prüft für jede Geländekachel 16 räumlich benachbarte Blöcke. Er schneidet unsichtbare Bereiche am Anfang und Ende des Indexpuffers ab. Die Kamera kann zwischen den Blöcken schwenken, ohne neue Geometrie hochzuladen. Schattendurchgänge, Höhenkarte, Kollision und Graben behalten das vollständige Netz. Beim Start bleibt das schnelle Ladebudget aktiv, solange Gelände eintrifft, höchstens 40 Sekunden. Ein festgefahrener Aufbau kann die Ansicht weiterhin mit Lücken freigeben.

## Vergleich der Zeichenarbeit

Chromium und SwiftShader, Profil Mittel, 1×, Sicht 1,5 km, feste Kamera und gleicher Seed je Paar. Ausgelesen mit `debug=1` über `__erde.renderer.info.render`. Einzelbilder im ersten Vergleich gegen `eb7c9c6` nach dem Laden der Geländekacheln, während die Rinden noch aufgebaut wurden. Die Werte hängen auch von Schattenaktualisierungen ab.

| Ort | Format | Kacheln | Dreiecke vorher → nachher | Punkte vorher → nachher | Zeichenaufrufe vorher → nachher |
|---|---|---:|---:|---:|---:|
| Turm 1337 | 840 × 480 | 186 | 266.874 → 224.716 | 18.119 → 17.265 | 136 → 134 |
| Wald 1337 | 840 × 480 | 274 | 519.061 → 447.555 | 24.122 → 20.093 | 255 → 266 |
| Wald 7 | 390 × 740 | 283 | 506.995 → 455.521 | 10.688 → 10.509 | 236 → 240 |

### Mammutwald mit fertigem Baum-Atlas

| Wald 7 vorher | Wald 7 nachher |
|---|---|
| ![Mammutbaum und Gras am Hang vorher](../bilder/waldsicht/wald-vorher.jpg) | ![Mammutbaum und Gras am Hang nachher](../bilder/waldsicht/wald-nachher.jpg) |

Im Hochformat blieben bei vollständig geladenem Atlas alle 283 Kacheln und die Zahl der 377 Naturinstanzen mit derselben Verteilung auf die Detailstufen erhalten. Der Median aus sieben Bildern sank von **524.041 auf 472.567 Dreiecke** (−9,8 %), davon beim Gras von 51.511 auf 41.861. Die Punktzahl sank von 10.688 auf 10.509, die Zeichenaufrufe stiegen von 252 auf 260.

Für diese Messung lief der Aufbau beschleunigt mit `atlas=sofort`, zusätzlichem Zeitbudget für das Baumwerk und verringerter Auflösung. Nach Abschluss der Hintergrundaufträge wurde auf 390 × 740 bei 1× zurückgestellt, die Natur neu ausgewählt und erst dann gemessen. Die Messung erlaubt keine Aussage zur Ladezeit.

Die zusätzlichen Zeichenaufrufe im Wald sind ein Nachteil. Die feineren Kacheln tragen nun auch dort Kronen, wo der Nahwald bereits ausblendet. Weniger Dreiecke allein belegen keinen FPS-Gewinn.

Für den Gerätetest bei gleicher Auflösung am Hang drehen, auf den Wald zugehen und nach dem Laden des Baum-Atlas zurücklaufen. Der Bugreport enthält die Zahl der Naturinstanzen je Stufe, den Atlaszustand, die Grasdreiecke, FPS und P95. Echte Android- und iOS-Messungen stehen aus.
