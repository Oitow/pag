# PAG Superworld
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
4. Graben, Bauen, Fällen und Ressourcen als persistente Änderungen; Terrainverfahren austauschbar.
5. Figuren, Tiere, Siedlungen, Wetter und Gameplay optional kombinieren.
6. Editor: Topologie, Natur, Assets, Stil, Figur, Simulation, Qualitätsprofile; Konfiguration exportieren/importieren.
## Abnahme
Je Schritt spielbarer vertikaler Schnitt statt neuer isolierter Demo. Seed reproduzierbar, keine schwebenden Assets, Figur kollidiert mit sichtbarem Boden, mobile Bedienung frei von dauerhaften Entwickleroverlays. Messbare FPS, Draw Calls, Speicher und Ladezeiten; keine garantierten FPS ohne Messung. Maximal fünf gezielte Tests pro Aufgabe, visuelle Prüfung nach AGENTS.md.
## Status
[Superworld spielen](https://oitow.github.io/pag/labore/erde/) startet zu Fuß auf dem prozeduralen 3D-Planeten. Dieselbe Welt und derselbe gespeicherte Geländestand liefern denselben automatisch gewählten Startpunkt. Der Einstieg bevorzugt einen trockenen, möglichst ebenen Platz nahe einem generierten Wald. Alte Koordinatenlinks mit `landung` bleiben als Direkteinstieg nutzbar.

Die einklappbare Minikarte zeigt Gelände, Wasser, Norden und Blickrichtung um die Spielfigur. Sie fragt dafür den laufenden Planetengenerator in lokalen Metern ab und baut das Kartenbild bei größerer Bewegung oder Geländeänderungen neu auf.

Die Bewegungsphysik liest die Höhe zu Fuß bevorzugt aus den sichtbaren, feinen Geländekacheln. Diese Kacheln dienen bereits als Höhenquelle für die Vegetation. An Gewässern und bei fehlenden Feinkacheln gilt die prozedurale Höhe.

Als Nächstes stehen die Kollisionsabfragen für konkrete Assets an. Der Editor bleibt offen.
