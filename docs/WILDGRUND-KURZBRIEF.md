# Wildgrund · Startbrief für Team und KI

**Eine prozedurale, erdähnliche Welt in einem Sonnensystem.** Wildgrund ist ein Survival-Fantasy-RPG im Browser: Du liest die Landschaft, entscheidest, wie du sie durchquerst, und veränderst sie mit deinen Handlungen. PAG ist das Projekt und unser eigener modularer Engine-Baukasten; Wildgrund ist das Spiel. Labore liefern Bausteine für die Hauptwelt, keine Ersatzspiele.

## Spielkern · hart im Ergebnis, einfach in den Regeln

- **Einstieg:** Du wirst in die Welt geworfen und musst dich selbst orientieren. Beim Spielstart sind **Startregion und Jahreszeit frei wählbar**. Ein gemäßigter Sommer ist ein leichterer Einstieg; alternativ lässt du den Start für einen Hardcore-Einstieg auslosen. Das ändert die Ausgangslage, nicht die Regeln der Welt. Die genaue Einstiegsszene ist offen; der Aussichtsturm im aktuellen Build legt sie nicht fest.
- **Hardcore ohne Regelballast:** Natur und knappe Vorräte, Nacht und Gegner sowie spürbare Folgen von Fehlern und Tod greifen zusammen. Das Spiel erklärt sich durch lesbare Zusammenhänge, nicht durch viele Statusleisten. Einzelne Handlungen sind leicht zu verstehen; Tiefe entsteht, wenn Wetter, Gelände, Ausrüstung und Entscheidungen zusammenspielen. Hart heißt nicht willkürlich. Konkrete Strafen, etwa beim Tod, sind noch offen.
- **Fortschritt:** Auf das erste Überleben folgen Werkzeuge und Handwerk. Magie kommt bewusst später und eröffnet zusätzliche Möglichkeiten, die über bessere Ausrüstung hinausgehen. Der Sieg über den zweiten Boss ist ein möglicher Wendepunkt, aber noch keine feste Freischaltbedingung. Ziel ist mehr Handlungsfreiheit als in Valheim: Die Grundregeln und Werkzeuge bleiben nützlich; Magie ergänzt sie, statt sie zu ersetzen.

## Was zuerst zählt

- **Eine zusammenhängende Welt.** Ein Seed erzeugt eine Kugel mit Kontinenten, Klima, Wasserläufen und Biomen. Der Sonnenstand folgt Planetendrehung und Standort: Am selben Spielzeitpunkt kann es auf einer Seite Morgen und auf der anderen Nacht sein. Licht, Schatten, Wetter und Orientierung müssen zusammenpassen. Mond und weitere Himmelskörper gehören zum Zielbild; spielbare Raumfahrt, Maßstab und Umlaufbahnen sind noch nicht festgelegt.
- **Referenzwelt 1337.** Der Projekteinstieg empfiehlt Seed 1337 und bietet Zahleneingabe oder Zufall an. Gleicher Seed und dieselbe Generatorversion ergeben dieselbe Grundwelt. Der Seed bestimmt nicht die Startregion oder Jahreszeit. Vergleiche nutzen 1337, Änderungen am Generator werden zusätzlich an einem zweiten Seed geprüft. Alte Direktlinks bleiben unverändert.
- **Tiefe statt Feature-Liste.** Gelände, Wetter, Bewegung, Kampf und Fortschritt sollen sich gegenseitig beeinflussen. Lieber ein überzeugender spielbarer Abschnitt in Wildgrund als ein neuer Showcase. Gerade zuerst das Fundament (seit 09.12.): eine Welt-Schnittstelle, ein Änderungs-Journal für Graben, Bauen und Großzauber, leichte Physik fürs Handy, Kleinzeug und Spuren einer uralten Welt – Plan [`FUNDAMENT.md`](plaene/FUNDAMENT.md). Grafik-Feinschliff danach.
- **Dieselbe Welt auf schwächeren und stärkeren Geräten.** Eigene PAG-Engine weiterentwickeln, keinen zweiten Stack daneben bauen. WebGL2/Three.js ist die aktuelle Basis. Qualitätsprofile regeln Auflösung, Schatten, Effekte und Vegetationsdetails, nicht Wege, Kollisionen oder Spielregeln. Nahdetails und dichtes Bodendetail gezielt budgetieren; die Fernsilhouette bleibt erkennbar. FPS, lange Frames, Ladezeit und Speicher auf Zielgeräten messen: Android mit Touch zuerst, iOS und Desktop ebenfalls prüfen. Keine FPS-Versprechen ohne Messung.

## Spiel-DNA · Anregung, kein Feature-Auftrag

| Referenz | Was wir daraus mitnehmen können |
|---|---|
| Skyrim · World of Warcraft | Erkundung durch sichtbare Landmarken; Regionen mit klarer Identität. Keine MMO-Pflicht. |
| Minecraft · Vintage Story · Enshrouded | Eine Welt, mit der man etwas tun kann; spürbarer Fortschritt von einfachen Werkzeugen zu Fähigkeiten, die neue Wege eröffnen. Graben und Bauen gehören zum Fundament. |
| Dragon’s Dogma | Große Begegnungen und gefährliche Nächte, die Vorbereitung und Routenwahl verändern. |
| Death Stranding · Star Citizen | Gelände und Wegwahl als Gameplay; Maßstab und Übergang vom Boden zum Planeten. Kein Versprechen nahtloser Raumfahrt. |

## Bildsprache · dieselbe Handschrift, verschiedene Regionen

Die Bildsprache entsteht zusammen mit Weltgenerator und Assets, nicht durch Nachbau einer Referenzszene. Gelände, Wasser und Vegetation zeigen, warum etwas dort wächst oder liegt. Größe und Materialien stimmen vom Bodendetail bis zur Fernsilhouette. Wald, Küste und Gebirge dürfen unterschiedliche Farben und Stimmungen haben.

**Licht und Schatten haben Vorrang.** Sonnenstand, Lichtfarbe und Schattenrichtung erzählen dieselbe Tageszeit. Schatten geben Bäumen, Felsen und Bodendetails Halt; an Hängen zeigen sie die Geländeform. Nebel darf Tiefe zeigen, aber fehlende Formen nicht kaschieren. Auch auf niedriger Grafikstufe müssen Gelände, Wege und Silhouetten lesbar bleiben; feine Schatten dürfen günstiger sein.

**Erste Bildprüfung:** In Wildgrund zwei erzeugte Regionen bei tiefem Sonnenstand und bei bedecktem Himmel vergleichen. Je Standort Kamera und Seed festhalten, damit Änderungen an Licht, Gelände oder Assets einzeln erkennbar bleiben. Ziel ist eine wiedererkennbare Handschrift über mehrere Seeds und Grafikstufen, kein einziges schönes Standbild.

## Bildkompass und ein spielbares Beispiel

![Drei Konzeptskizzen: natürliche Flusslandschaft, lokaler Urwald und Tag-Nacht-Grenze auf einer Kugel](bilder/wildgrund-bildkompass.svg)

*Illustration, kein Spielstand und keine Kopiervorlage.* A: Ein Flusstal hat Schotterbänke, offene Wiesen und Waldgruppen statt gleichmäßig gestreuter Assets. B: Ein seltener Urwald hat normale Bäume als Größenanker und Lücken in der Krone; Riesenstämme und Dunst allein machen ihn nicht glaubwürdig. Nicht jeder Wald sieht düster aus. C: Die Sonne steht nicht fest zur Kamera; die lokale Tageszeit ergibt sich aus der Position auf der Kugel.

**Vergleich im aktuellen Stand:** [Talblick](https://oitow.github.io/pag/labore/erde/?ort=talflug) und [Dämmerhain](https://oitow.github.io/pag/labore/erde/?ort=daemmerwald&seed=7&grafik=Mittel&sicht=1.5) sind Testorte, keine optischen Sollbilder. Der erste Dämmerhain hat die gewünschte Bildsprache noch nicht getroffen.

**Spielbeispiel, noch kein Feature-Versprechen:** Du hast wenig bei dir. Die Furt spart Zeit, aber der Regen lässt den Fluss steigen. Also nimmst du den Umweg über den trockenen Rücken oder suchst Unterschlupf. Später könnte dir ein einfaches Seil eine dritte Route eröffnen. Die Tiefe kommt aus denselben Grundregeln, nicht aus einer eigenen Mechanik für jede Furt.

**Für KI-Aufgaben:** Erst benennen, welche Erfahrung für den Spieler besser wird. Bestehende Module nutzen. Dieselbe Szene vorher/nachher mit Seed und Kamera vergleichen; bei sichtbaren Änderungen ein Bild aufnehmen und ansehen. Bei Technikänderungen Messwerte und ungetestete Zielgeräte nennen. Keine offenen Designentscheidungen stillschweigend als beschlossen behandeln.

[Spielbarer Stand](https://oitow.github.io/pag/labore/erde/) · [Fahrplan und Architektur](plaene/SUPERWORLD.md) · [Regionale Bildsprache](ART-DIRECTION.md) · [Render-Technik](RENDER-TECHNIK.md) · [Testanleitung](TESTEN.md)
