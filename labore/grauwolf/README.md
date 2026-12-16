# Grauwolf

[Vergleich öffnen](https://oitow.github.io/pag/labore/grauwolf/) · [PS1](https://oitow.github.io/pag/labore/grauwolf/?ort=ps1) · [PS2](https://oitow.github.io/pag/labore/grauwolf/?ort=ps2) · [Original](https://oitow.github.io/pag/labore/grauwolf/?ort=original)

Ziehe zum Drehen, zoome mit zwei Fingern oder dem Mausrad. Halte die Animation an und wechsle dann das Modell, um dieselbe Pose zu vergleichen. Die Taste HD schaltet zwischen der Standardauflösung, 480p und 240p um. PS1 und PS2 bezeichnen die Stilrichtungen der Modelle.

![Grauwolf in der Ganzkörperansicht und im Porträt](Wolf-Retro.jpg)

| Modell | Dreiecke | Vertices | Im Vergleich |
|---|---:|---:|---|
| [Original](Wolf.glb) | 84.512 | 72.697 | A |
| [High Fidelity](Wolf-HF.glb) | 19.987 | 28.992 | Separate Datei |
| [PS2](Wolf-PS2.glb) | 6.066 | 7.211 | B |
| [PS1](Wolf-PS1.glb) | 1.512 | 1.700 | C |

Alle vier GLBs enthalten das Skelett mit 24 Knochen und die Clips **Wache**, **Wittern** und **Heulen**. Der zweibeinige Grauwolf bleibt ein eigenständiges Modell. Wildgrunds vierbeiniger Rudelwolf bleibt unverändert. Die Vorschau lädt alle drei Vergleichsmodelle gleichzeitig und eignet sich daher nur zum Bildvergleich. Für eine Begegnung in der Spielwelt reicht zunächst die einzelne PS2-Datei.

## Vorschau neu bauen

Im Stammverzeichnis des Repos nach `npm ci` den Befehl `node labore/grauwolf/build.cjs` ausführen. Die Einzeldatei `index.html` enthält die drei Modelle, die Waldszene und Three.js 0.170.0 und funktioniert auch lokal ohne Server. Die Quelldateien sind `view.js`, `wood.js` und `index.src`.
