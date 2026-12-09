# Wildgrund · Technischer Fahrplan

[Zuerst: Spielvision und Bildkompass](../WILDGRUND-KURZBRIEF.md). Hier stehen die Architektur und der Integrationsstand, nicht die offenen Spielentscheidungen.

[Gebirgspilot: Gelände, Klettern, Höhlen und Renderbudget](WILDGRUND-GEBIRGE.md)
## Ziel
Eigenständige spielbare Sandbox mit gemeinsamem Editor, nicht Erlenwacht 2 und nicht Dämmerwald als globaler Stil. Alle bestehenden Projekte erhalten. Keine zweite Engine.
## Architektur
Planet (Kugel, Klima, Kontinente) → Regionen (Topologie, Hydrologie, Geologie, Biome) → gestreamte lokale Welt (Gelände, Assets, Kollisionen) → Figur, Simulation, Gameplay. Planetare und lokale Koordinaten durch explizite Transformation verbinden; lokale Meter, stabile IDs und deterministische Seeds. Übergänge zunächst über definierte Regionen, später nahtlos nach Messung. Kein Versprechen einer bereits nahtlosen Planetenwelt.
## Gemeinsame Verträge
WorldQuery: Höhe, Normale, Material, Wasser, Klima, Biom, Kollisionsabfrage. Generator: Seed, Profil, Parameter, Bounds, LOD, Freigabe. Änderungen: persistente Delta-Daten, invalidierte Chunks und aktualisierte Kollisionen/Assets. Stilprofile unabhängig von Grafikbudget. Bestehende APIs zuerst inventarisieren und adaptieren, keine parallelen Generatoren.
## Integrationsfolge
1. Bestehendes World Studio/Testfeld als spielbare Basis stabilisieren: freies Erkunden, kompaktes HUD, Figur, Diagnose.
2. Erde-Planet und lokale Welt verbinden: Koordinaten, Regionenauswahl, reproduzierbarer Spawn, Rückkehr zur Übersicht.
3. Topologie, Wasser, Geologie und Vegetation aus gemeinsamen Abfragen; Asset-Verteilung und Kollisionen konsistent.
4. Graben, Fällen und Ressourcen als persistente Änderungen; Terrainverfahren austauschbar. Bauen auf demselben Änderungs-Journal – Reihenfolge in [`FUNDAMENT.md`](FUNDAMENT.md).
5. Figuren, Tiere, Siedlungen, Wetter und Gameplay optional kombinieren.
6. Editor: Topologie, Natur, Assets, Stil, Figur, Simulation, Qualitätsprofile; Konfiguration exportieren/importieren.
## Abnahme
Je Schritt spielbarer vertikaler Schnitt statt neuer isolierter Demo. Seed reproduzierbar, keine schwebenden Assets, Figur kollidiert mit sichtbarem Boden, mobile Bedienung frei von dauerhaften Entwickleroverlays. Messbare FPS, Draw Calls, Speicher und Ladezeiten; keine garantierten FPS ohne Messung. Maximal fünf gezielte Tests pro Aufgabe, visuelle Prüfung nach AGENTS.md.
## Status
[Wildgrund spielen](https://oitow.github.io/pag/labore/erde/) startet auf einem begehbaren, 280 m hohen Aussichtsturm auf dem prozeduralen 3D-Planeten. Die Welt wählt den Standort am selben trockenen, möglichst ebenen Startplatz nahe einem Wald. Das Ortsmenü verbindet die Plattform mit dem Gelände am Turmfuß. Unter „Sichtweite testen“ lassen sich Gelände-Distanzen und Fernwald anhand von FPS, Draw Calls und Kacheln vergleichen. Koordinatenlinks mit `landung` starten weiterhin am Boden.

Die einklappbare Minikarte zeigt Gelände, Wasser, Norden und Blickrichtung um die Spielfigur. Sie fragt dafür den laufenden Planetengenerator in lokalen Metern ab und baut das Kartenbild bei größerer Bewegung oder Geländeänderungen neu auf.

Die Bewegungsphysik liest die Höhe zu Fuß bevorzugt aus den sichtbaren, feinen Geländekacheln. Diese Kacheln dienen bereits als Höhenquelle für die Vegetation. An Gewässern und bei fehlenden Feinkacheln gilt die prozedurale Höhe.

Als Nächstes stehen die Kollisionsabfragen für konkrete Assets an. Der Editor bleibt offen.
