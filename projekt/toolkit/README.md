# PAG Toolkit

[Toolkit öffnen](https://oitow.github.io/pag/projekt/toolkit/) · [Zentrale](https://oitow.github.io/pag/)

- Ein neuer Engine-Baustein erhält seine Metadaten im Quellcode. Mit `npm run katalog` den Katalog aktualisieren und zusammen mit dem Baustein einchecken. Eine gleichnamige Datei mit der Endung `.test.mjs` kennzeichnet einen vorhandenen Test.
- Die Zentrale pflegt Demos in `projekt/zentrale/catalog.ts`. Die weiteren Quellen sind `labore/erde/js/erweiterungen.js` und `engine/spiel/module-register.js`.
- GitHub Pages erzeugt aus `stand.json` beim Veröffentlichen die Commit-ID und die Testdateiliste. Ein sichtbarer Tab prüft alle 60 Sekunden und beim Zurückkehren. „Aktualisieren“ liest die Quellen erneut. Ein lokaler HTTP-Server funktioniert auch ohne Jekyll.
- Die redaktionell gewählten Techniken, Alternativen und nächsten Schritte in `bestand.js` bei fachlichen Änderungen prüfen. Die dort eingebetteten Registerdaten sind eine Rückfallebene für Abruffehler.
- Die Revierkarte führt den PAG-Inselgenerator mit dem gewählten Seed im Browser aus. Die bewaldeten Flächen für Wölfe sind Vorschläge und verändern keinen Spielstand.
- Für eigene Szenen liefert `window.pagDiagnose()` auf Anfrage ein Objekt mit `bilder`, `fps`, `p95` in ms und `text`. Das Beispiel steht in `labore/erde/js/bugreport.js`. Die Zentrale liest dies im eingebetteten Spiel aus. Zum Speichern im lokalen Testprotokoll oder zum Kopieren ist ein Klick erforderlich.
- Tests im Repository mit installiertem Playwright und Chromium über `node --test tests/diagnose.test.mjs tests/toolkit.test.mjs` ausführen.
