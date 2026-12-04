# PAG Superworld · Wildgrund

Wildgrund ist die große prozedurale Survival-Sandbox von PAG. Vom 280 m hohen Aussichtsturm geht es in eine gestreamte Welt mit Biomen, Höhlen, Fernwald, Wetter, Handwerk und verformbarem Gelände.

**[Wildgrund spielen](https://oitow.github.io/pag/labore/erde/)** · **[Talflug & Zauberprobe](https://oitow.github.io/pag/labore/erde/?ort=talflug)** · [Projektübersicht](https://oitow.github.io/pag/) · [Labore & Archiv](https://oitow.github.io/pag/projekt/)

## Wildgrund v0.2.0 · 04.12.2026

Der Talflug folgt einem prozedural gewählten Flusstal und hält an einer Feuerprobe. Spawn bis zu 192 Gegner, wirke Tornado, Flutwelle oder Erdwall und teste Explosion und Meteor mit echten Kratern. Das Fadenkreuz zielt bis 220 m weit auf die Welt. Zauber per Antippen oder mit **1–6**. Die Feuerprobe läuft mit separatem temporären Zustand und lässt sich durch Neuladen zurücksetzen.

## Projektaufbau

| Pfad | Aufgabe |
|---|---|
| [Wildgrund](labore/erde/) | Hauptwelt und integrierter Talflug |
| [Engine](engine/) | Wiederverwendbarer Baukasten |
| [Labore](labore/) und [Testfeld](testfeld/) | Isolierte Versuche und gemeinsamer Engine-Test |
| [Erlenwacht](erlenwacht/) | Eigenständiges RPG |
| [Spiele](spiele/) | Prototypen und eigenständige Spiele |
| [Pages-Katalog](projekt/) | Labore und Archiv mit Datum und Build-Stand |

[Repo-Struktur und Integrationsstand](docs/STRUKTUR.md) · [Superworld-Fahrplan](docs/plaene/SUPERWORLD.md) · [Modulvertrag](docs/MODULE.md) · [Engine-Katalog](engine/KATALOG.md)

## Lokal prüfen

```sh
npm ci
npm run test:schnell
npm run build
npm test
```

[Browser-Tests und Screenshots](docs/TESTEN.md)
