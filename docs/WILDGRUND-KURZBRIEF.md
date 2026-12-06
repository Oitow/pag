# Wildgrund · Startbrief für Team und KI

**Eine prozedurale, erdähnliche Welt in einem Sonnensystem.** Wildgrund ist ein Survival-Fantasy-RPG im Browser: Du liest die Landschaft, entscheidest, wie du sie durchquerst, und veränderst sie mit deinen Handlungen. PAG ist das Projekt und unser eigener modularer Engine-Baukasten; Wildgrund ist das Spiel. Labore liefern Bausteine für die Hauptwelt, keine Ersatzspiele.

## Was zuerst zählt

- **Eine zusammenhängende Welt.** Ein Seed erzeugt eine Kugel mit Kontinenten, Klima, Wasserläufen und Biomen. Der Sonnenstand folgt Planetendrehung und Standort: Am selben Spielzeitpunkt kann es auf einer Seite Morgen und auf der anderen Nacht sein. Licht, Schatten, Wetter und Orientierung müssen zusammenpassen. Mond und weitere Himmelskörper gehören zum Zielbild; spielbare Raumfahrt, Maßstab und Umlaufbahnen sind noch nicht festgelegt.
- **Tiefe statt Feature-Liste.** Gelände, Wetter, Bewegung, Kampf und Fortschritt sollen sich gegenseitig beeinflussen. Lieber ein überzeugender spielbarer Abschnitt in Wildgrund als ein neuer Showcase. Gerade zuerst Weltgeneration, Licht, Grafik und Streaming/LOD; kein Ausbau des Bausystems.
- **Dieselbe Welt auf schwächeren und stärkeren Geräten.** Eigene PAG-Engine weiterentwickeln, keinen zweiten Stack daneben bauen. WebGL2/Three.js ist die aktuelle Basis. Qualitätsprofile regeln Auflösung, Schatten, Effekte und Vegetationsdetails, nicht Wege, Kollisionen oder Spielregeln. Nahdetails und dichtes Bodendetail gezielt budgetieren; die Fernsilhouette bleibt erkennbar. FPS, lange Frames, Ladezeit und Speicher auf Zielgeräten messen: Android mit Touch zuerst, iOS und Desktop ebenfalls prüfen. Keine FPS-Versprechen ohne Messung.

## Spiel-DNA · Anregung, kein Feature-Auftrag

| Referenz | Was wir daraus mitnehmen können |
|---|---|
| Skyrim · World of Warcraft | Erkundung durch sichtbare Landmarken; Regionen mit klarer Identität. Keine MMO-Pflicht. |
| Minecraft · Vintage Story · Enshrouded | Eine Welt, mit der man etwas tun kann; spürbarer Fortschritt von einfachen Werkzeugen zu Fähigkeiten, die neue Wege eröffnen. Bauen ist jetzt kein Schwerpunkt. |
| Dragon’s Dogma | Große Begegnungen und gefährliche Nächte, die Vorbereitung und Routenwahl verändern. |
| Death Stranding · Star Citizen | Gelände und Wegwahl als Gameplay; Maßstab und Übergang vom Boden zum Planeten. Kein Versprechen nahtloser Raumfahrt. |

## Bildkompass und ein spielbares Beispiel

![Drei Konzeptskizzen: natürliche Flusslandschaft, lokaler Urwald und Tag-Nacht-Grenze auf einer Kugel](bilder/wildgrund-bildkompass.svg)

*Illustration, kein Spielstand und keine Kopiervorlage.* A: Ein Flusstal hat Schotterbänke, offene Wiesen und Waldgruppen statt gleichmäßig gestreuter Assets. B: Ein seltener Urwald hat normale Bäume als Größenanker und Lücken in der Krone; Riesenstämme und Dunst allein machen ihn nicht glaubwürdig. Nicht jeder Wald sieht düster aus. C: Die Sonne steht nicht fest zur Kamera; die lokale Tageszeit ergibt sich aus der Position auf der Kugel.

**Vergleich im aktuellen Stand:** [Talblick](https://oitow.github.io/pag/labore/erde/?ort=talflug) und [Dämmerhain](https://oitow.github.io/pag/labore/erde/?ort=daemmerwald&seed=7&grafik=Mittel&sicht=1.5) sind Testorte, keine optischen Sollbilder. Der erste Dämmerhain hat die gewünschte Bildsprache noch nicht getroffen.

**Beispiel für einen ersten spielbaren Abschnitt, noch kein Feature-Versprechen:** Am Hang siehst du einen trockenen Rücken und eine Abkürzung durch die Furt. Nach Regen kann der Rücken trotz Umweg die bessere Route sein. Bei Abendlicht bleiben beide Wege lesbar. Im Vergleich auf Handy und PC sind Weg, Ziel und Hindernisse gleich; nur die Darstellung ist anders.

**Für KI-Aufgaben:** Erst benennen, welche Erfahrung für den Spieler besser wird. Bestehende Module nutzen. Dieselbe Szene vorher/nachher mit Seed und Kamera vergleichen; bei sichtbaren Änderungen ein Bild aufnehmen und ansehen. Bei Technikänderungen Messwerte und ungetestete Zielgeräte nennen. Keine offenen Designentscheidungen stillschweigend als beschlossen behandeln.

[Spielbarer Stand](https://oitow.github.io/pag/labore/erde/) · [Fahrplan und Architektur](plaene/SUPERWORLD.md) · [Regionale Bildsprache](ART-DIRECTION.md) · [Render-Technik](RENDER-TECHNIK.md) · [Testanleitung](TESTEN.md)
