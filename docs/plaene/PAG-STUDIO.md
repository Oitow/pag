# PAG Studio – Architektur

## Physische Struktur bleibt zunächst stabil

- `engine/models/`: Generatoren und Asset-Registry; keine zweite Generator-Bibliothek.
- `engine/render/`: Materialien, Licht, SDF/Splats, LOD.
- `engine/world/`: Gelände, Biome, Wasser und Streaming.
- `engine/gameplay/`, `engine/spiel/`: Gameplay und Modulregister.
- `labore/`: isolierte Werkzeuge, keine duplizierte Engine.
- `testfeld/`: Integration; `erlenwacht/`: freigegebene Spielmodule.
- `spiele/`: eigenständige Experimente, nichts löschen.

## Stil
Kein einzelnes Labor ist verbindliche Referenz. Erde, Dämmerwald, Organic Mythic und weitere Profile sind gleichwertige Quellen. Übergeordnet gilt [SUPERWORLD.md](SUPERWORLD.md). Stilprofile sollen später getrennt von Qualitätsbudgets in der Engine liegen.

## Konsolidierung
1. Studio-Navigation mit Suche und Typfilter (dieser PR).
2. Generatoren anhand KATALOG.md inventarisieren; doppelte APIs und Nutzer erfassen.
3. Pro Familie einen öffentlichen Vertrag mit Seed, Optionen, Geometrie, Bounds, LOD, dispose und Versionsstand definieren. Bestehende APIs adaptieren statt blind verschieben.
4. Pro Familie Labor und Testfeld-Anbindung; visuelle Referenz und mobile Budgets prüfen.
5. Erst nach Migration und Freigabe alte Implementierungen archivieren.

## Agenten
ARBEIT.md vor Änderungen prüfen. Ein Modul pro Branch. Gemeinsame Dateien nur im Integrations-PR. Status und Version aus dem Modulregister/Katalog, keine erfundenen Freigaben.

## Prüfung
Studio-Kategorien sind Navigationsgruppen, keine Aussagen zur Spielreife. Browser-Screenshot, Mobiltest und Build stehen noch aus.
