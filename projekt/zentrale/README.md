# PAG-Zentrale

Die Startseite lädt das mitgelieferte Skript `zentrale.js` und die Bilder aus `bilder/`. Die Projektaufnahmen kommen direkt aus dem Repository. Die bisherigen Szenenvergleiche liegen unter `weltvergleiche.html`.

## Pflege

Die öffentlichen Vorgaben für die Karten stehen in `catalog.ts`. Die UI steht in `page.tsx`. Nach Änderungen an TypeScript oder JSX die Zentrale im Projektstamm neu bauen und das erzeugte Skript zusammen mit den Quellen übernehmen.

```sh
npm ci
npm install --no-save --package-lock=false react@19.2.6 react-dom@19.2.6 lucide-react@1.31.0
node projekt/zentrale/bauen.mjs
```

Der Browser speichert Änderungen, Favoriten, Entscheidungen und Testprotokolle unter `pag.wildgrund.zentrale.v1` im lokalen Speicher dieser Website. Vor einem Browserwechsel unter Einstellungen exportieren und auf dem neuen Gerät importieren. Konflikte werden vor dem Import angezeigt. Die Datei enthält persönliche Notizen und gehört nicht ins Repository. Es gibt keine automatische Synchronisierung mit der privaten Zentrale.
