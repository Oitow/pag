# Wildgrund-Lichtlabor

Festes Waldtal in zwei Ansichten, damit Geometrie, Materialien und Blickwinkel beim Wechsel
der Lichtstimmung gleich bleiben. Voreinstellungen: Morgendunst, klarer Tag, goldene Stunde
und Mondnacht. Optionaler Einstieg: `?profil=morgen|mittag|abend|nacht`.

**Neutraler Vergleich** lässt Himmelskulisse, Lichtrichtung und Intensität gleich,
entfernt aber die Lichttönung und den Szenennebel. So lässt sich der Beitrag der
Luftperspektive beurteilen. „Wolken“ regelt die Bewölkung der Lichtdaten; es werden
keine Wolkengeometrien gezeichnet.

- `sonnenprofil.js` setzt vorhandene PAG-Himmelsdaten in Lichtstärke und Dunstdichte um. Keine Renderabhängigkeit.
- `lichtbuehne.js` überträgt die Daten auf ein Richtungslicht, ein Halbkugellicht, Szenennebel und eine Himmelkuppel.
- `tal.js` erzeugt die fixe Vergleichsszene mit instanzierten Bäumen, Felsen und Bergen.

Das Labor zeichnet nur bei Änderungen neu. Keine Schattenkarten, keine zusätzlichen
Render-Pässe, keine Posteffekte. Die Vorschau begrenzt die Zeichenfläche auf 1,1 Mio.
Pixel und 1,5× Pixeldichte. Die Anzeige zählt Draw Calls und zeigt die tatsächlich
gezeichnete Auflösung; sie ist kein FPS-Benchmark für Wildgrund.

## Starten und prüfen

- Im Browser vom Repository-Webserver: `/labore/atmosphaerenlicht/`.
- Ohne Netz: `npm ci`, dann `node tools/build.mjs atmosphaerenlicht --offline`.
  Die entstandene Datei `dist/atmosphaerenlicht.html` lässt sich danach direkt öffnen.
- Logiktests: `node --test tests/atmosphaerenlicht.test.mjs`.

## Nächste getrennte Lichtbausteine

1. **Fackel und Lagerfeuer:** Vorhandenen `licht-pool` für die relevantesten Quellen
   verwenden und in Höhlen mit kleinem Budget und ohne Punktschatten testen.
2. **Licht unter Baumkronen:** Vorhandene `kronen-lichtkarte` mit einem Wald-A/B
   testen. Erst mit echten Android-Messungen entscheiden, ob sie ins mobile Profil gehört.

Die Wildgrund-Hauptwelt und die laufende A2-Arbeit bleiben unverändert.
Für die spätere Integration die Ergebniswerte in die vorhandenen Sonnensysteme und
Shader einspeisen, nicht ein zweites Lichtset neben dem bestehenden anlegen.
