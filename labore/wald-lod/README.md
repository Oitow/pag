# Wald-LOD

[Labor auf GitHub Pages](https://oitow.github.io/pag/labore/wald-lod/)

Zwei Verfahren verwenden denselben prozeduralen Bestand aus Eichen, Birken und Kiefern. Der Regler fährt vom Waldweg zur Übersicht. Sprungmarken sind `?ort=waldweg`, `?ort=waldrand` und `?ort=panorama`.

- **Feste Distanz** wählt die Stufen bei 52 und 135 Metern.
- **Bildgröße + Budget** schätzt den Kronendurchmesser in CSS-Pixeln. Beim Entfernen greift die gröbere Stufe etwas später. Beim Annähern erfolgt der Rückwechsel erst oberhalb der Gegenschwelle. Das Budget reserviert zuerst ein Atlas-Quad pro sichtbarem Baum und vergibt die übrigen Dreiecke an die größten sichtbaren Kronen.
- Die Atlas-Bäume kosten zwei Dreiecke pro Instanz. Der Atlas der sechs Varianten wird beim Start aus den feinen Modellen gerendert. Die Ansicht von oben hat eigene Aufnahmen.
- **Wald-Dreiecke** zählt die Baum-Instanzen. **Draw Calls** und **FPS** beziehen sich auf die gesamte Szene inklusive Boden.

Die Auswahlregeln liegen als eigenständige Bausteine unter [sichtgroessen-lod.js](../../engine/render/sichtgroessen-lod.js) und [lod-budget.js](../../engine/render/lod-budget.js). Das Anwendungsbeispiel filtert die Instanzen per Sichtkegel und aktualisiert sie bei einer neuen Kameraposition, Fenstergröße oder Einstellung.

Einzeldatei für den Doppelklick inklusive Three.js mit `node tools/build.mjs wald-lod --offline` erstellen.
