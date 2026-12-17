# Wildgrund

**[Hier starten: Spielvision, Bildkompass und KI-Briefing](docs/WILDGRUND-KURZBRIEF.md)**

Wildgrund ist die große prozedurale Survival-Sandbox von PAG. Vom 280 m hohen Aussichtsturm geht es in eine gestreamte Welt mit Biomen, Höhlen, Fernwald, Wetter, Handwerk und verformbarem Gelände.

**[Wildgrund spielen](https://oitow.github.io/pag/labore/erde/)** · **[Talflug & Zauberprobe](https://oitow.github.io/pag/labore/erde/?ort=talflug)** · [PAG-Zentrale](https://oitow.github.io/pag/) · [Weltvergleiche](https://oitow.github.io/pag/weltvergleiche.html) · [Labore & Archiv](https://oitow.github.io/pag/projekt/)

## Wildgrund v0.3.1 · 04.12.2026

Die **Zauberwerkstatt** im Weltmenü öffnet sich am aktuellen Standort. Krater bleiben im normalen Spielstand. Im Zauberbuch lassen sich unter anderem Wasserguss, Kettenblitz, Frostnova, Sog und Erdriss gegen dieselbe Horde kombinieren. „Bannstein verteidigen“ startet die fünf Wellen aus der Wichtflut mit dem Gegnerbudget der Planetenwelt. Der vollständige Feldzug ist im [Zauber-Sandbox-Archiv](spiele/zaubersandbox/gesamt/?modus=feldzug) spielbar.

Der Talflug folgt einem prozedural gewählten Flusstal und hält an einer Feuerprobe. Spawn bis zu 192 Gegner, wirke Tornado, Flutwelle oder Erdwall und teste Explosion und Meteor mit echten Kratern. Das Fadenkreuz zielt bis 220 m weit auf die Welt. Zauber per Antippen oder mit **1–6**. Die Feuerprobe läuft mit separatem temporären Zustand und lässt sich durch Neuladen zurücksetzen.

**[Talprobe starten](https://oitow.github.io/pag/labore/erde/?ort=talflug&seed=1337&test=1&last=horde)** · Rund 32 Sekunden im Vordergrund laufen lassen, ohne die Kamera zu bewegen. Vier Messfenster von je sechs Sekunden. P95 ist die Bildzeit, die 95 % der Bilder einhalten. Der JSON-Export enthält auch die Auflösungsspanne, Draw Calls und Dreiecke der Hauptszene. Bei abweichender Auflösung sind FPS nur eingeschränkt vergleichbar.

## Projektaufbau

| Pfad | Aufgabe |
|---|---|
| [Wildgrund](labore/erde/) | Hauptwelt und integrierter Talflug |
| [Engine](engine/) | Wiederverwendbarer Baukasten |
| [Labore](labore/) und [Testfeld](testfeld/) | Isolierte Versuche und gemeinsamer Engine-Test |
| [Erlenwacht](erlenwacht/) | Eigenständiges RPG |
| [Spiele](spiele/) | Prototypen und eigenständige Spiele |
| [Pages-Katalog](projekt/) | Labore und Archiv mit Datum und Build-Stand |

[Repo-Struktur und Integrationsstand](docs/STRUKTUR.md) · [Wildgrund-Fahrplan](docs/plaene/SUPERWORLD.md) · [Modulvertrag](docs/MODULE.md) · [Engine-Katalog](engine/KATALOG.md)

## Lokal prüfen

```sh
npm ci
npm run test:schnell
npm run build
npm test
```

[Browser-Tests und Screenshots](docs/TESTEN.md)
