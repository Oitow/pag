# Wildgrund · Bildsprache im Spiel

Gestaltungsvorschlag „Abendlicht“ für den bestehenden Planeten. Die Tageszeit bleibt frei.

1. Farbwiedergabe nach der bestehenden ACES-Kurve. Vergleich im Menü am gleichen Ort. Keine zusätzliche Vollbildkopie.
2. Wanderer in petrolfarbener Wolle, Leder und Messing. Erdung am Boden auch ohne dynamische Schatten. Dieselben Holz-, Metall- und Wasserfarben am Handwagen und am Becken.
3. Berg und Sonne als Zeichen. Gemeinsame Linienzeichen und Kontraste für Navigation, Werkzeuge, Vorräte und Transport. Die deutschen Beschriftungen bleiben erhalten.
4. Unterschiedliche Regionen und zwei Seeds prüfen. Menü, Rucksack, Touchsteuerung und Fahrphysik erneut testen.

## Im Spiel vergleichen

Unter „Menü → Ansicht → Farben“ zwischen „Abendlicht“ und „Original“ wechseln. Der Schalter betrifft die Farbwiedergabe der 3D-Welt. Kleidung, Symbole und Bedienung bleiben beim Vergleich gleich. Für reproduzierbare Vergleiche mit der bisherigen ACES-Kurve `?bildstil=original` an die Adresse hängen. Bei `?ton=aus` entfällt der Schalter.

## Sichtprüfung

Startwahl bei 320, 412 und 1024 Pixel Breite, Wechsel zwischen Hoch- und Querformat, Wald, Ufer, Rucksack und Farbwechsel in Chromium. An der Flusskehre können Äste in der Egoansicht weiterhin die Sicht verdecken. Gelände und Baumformen bleiben in ihren eigenen Modulen. Bildrate auf einem Android-Gerät offen.

## Landschaft

Die Walderde aus der Waldrandprobe ist in der Hauptwelt aktiv. Sie verwendet eine zusätzliche Maske mit einem Byte je Kachelpunkt und eine gemeinsame 128 × 128 große Textur für Laub, Nadeln und Moos im Nahbereich. Mit `?bodenbild=aus` lässt sie sich dort abschalten. Die Waldrandprobe behält ihre eigene Auswahl über `waldstil=neu`. Die aufwendigere Kronenprobe bleibt auf diesen Testort beschränkt.

Auf Wiesen bestimmt die Baumdeckung auch die Färbung zwischen den Halmen. Die Büschel teilen sich ein Muster für Dichte, Höhe und Farbe. Die Zahl der Grasringe und Halme je Zelle bleibt gleich. Der Felsatlas erzeugt unregelmäßige Bruchflächen beim Start. Die 8 KiB Basisdaten und die Anzahl der Texturzugriffe für Fels bleiben gleich.
