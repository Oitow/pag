# Wildgrund · Gebirge als Spielwelt

**Ziel:** Wie bei Death Stranding lässt sich die beste Route aus der Landschaft lesen. In Wildgrund darf das Massiv noch größer wirken. Man sieht einen Grat, quert eine Geröllrinne, entscheidet zwischen einem langen Hangweg und einer kurzen Kletterpassage und entdeckt unter einem Felsband einen Höhleneingang. Das ist ein zusammenhängendes Gebiet der prozeduralen Welt, kein Extralevel.

## Erster Prüfbereich

- [Bergfuß zu Fuß](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&seed=7&grafik=Mittel&sicht=1.5) · [Übersicht von oben](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&seed=7&grafik=Mittel&sicht=1.5&panorama=1).
- Der Einstieg sucht ein echtes Massiv und einen trockenen, lokal ausreichend flachen Standplatz. Ein grober Sichtlinientest prüft den Blick zum Gipfel. Keine neue Modellgeometrie, kein Eingriff in Spielstände. Der Einstieg prüft **keinen** ganzen Aufstieg und garantiert keine freie Sicht durch einzelne Assets.
- Maßstab: zunächst ein sichtbares Massiv mit mehreren hundert Metern Relief und eine kurze Strecke, die sich in wenigen Minuten spielen lässt. Die Strecke muss nicht sofort bis zum Gipfel führen.

## Baufolge und Kriterien

| Schritt | Umsetzung im bestehenden Wildgrund | Die Probe ist gelungen, wenn … |
|---|---|---|
| 1 · Gelände lesen | Höhenfeld und Geologie liefern asymmetrische Grate, Rinnen, Felsbänder, Schutthalden und eine flachere Schulter. Rock/Schotter/Moos/Gras folgen Hang, Feuchte und Boden, nicht flächigem Zufall. Seitliches Licht zeichnet die Form; bedeckter Himmel bleibt als Gegenprobe. | Das Massiv wirkt schon ohne Bäume groß. Vom Bergfuß erkenne ich, wo ich gehen kann und wo es steil wird. |
| 2 · Route und Felsbrocken | Zwei Verbindungen vom Hangfuß zur selben Schulter: sicherer Umweg, direkter kurzer Aufstieg. Genutzte Felsbrocken brauchen stabile IDs, Standflächen und vereinfachte 3D-Kollision; reine Deko bleibt billig. Bestehendes Klettermodul prüfen, über ein Tangentialkoordinatensystem an den Planeten anbinden. Erst niedrige Stufen und Hochziehen, danach längere Kletterstücke mit Ausdauer. | Ich kann den Fels hoch, oben stehen und wieder absteigen; kein Durchfallen oder Hängenbleiben. Andere Grafikstufen ändern nur die Darstellung, nicht den Aufstieg. |
| 3 · Begehbare Höhle | Bestehende seedbasierte Höhlen und gestreamte Stollen nutzen. Eingang aus Hang und Felsüberdeckung ableiten, Eingangsnähe und Volumen mit demselben Kollisionsvertrag absichern. Erst ein natürlicher Eingang mit Kammer und Rückweg; spätere Verzweigungen sind kein Abnahmekriterium. | Mundloch, Decke, Wand und Boden stimmen mit der Kollision überein. Kein Loch in der Landschaft, bevor seine Daten geladen sind. Dieselbe Höhle bleibt beim Wiederbesuch am selben Ort. |
| 4 · Details ohne Gerätelotterie | Einzelhalme und Kleingeröll im Nahbereich begrenzen; weiter weg werden Gras und Schotter zur Bodenstruktur. Große Felsobjekte behalten über die LODs ihre Silhouette. Höhlengeometrie nur lokal im vorhandenen Worker-/Chunk-System, keine Volumengenerierung für den gesamten Planeten. | Vom selben Standpunkt und auf derselben Route verlassen LOD-Wechsel keine auffälligen Löcher. Xiaomi: mittlere und niedrige Stufe vergleichen, p95-Bildzeit, lange Frames, Nachladen und Geometriebudget dokumentieren. Browser- und Dreieckswerte sind kein Handy-FPS-Nachweis. |

**Vorhanden, nicht fertig integriert:** Höhenfeld/Kacheln, Felsgenerator, Gras-Teppich, Höhlengenerator `labore/erde/js/hoehlen.js` und Stollen `stollen.js`. Die normale Wildgrund-Bewegung schiebt gegen Felsen und prüft Hangneigung; `engine/gameplay/klettern.js` ist vorhanden, aber nicht an diese Bewegung angebunden. Ein gutes Bergbild ersetzt den Bewegungs- und Höhlentest nicht.

### Erster Aufstieg: zu Fuß zur Schulter

[Gebirgsaufstieg auf Pages](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&aufstieg=1&seed=7&grafik=Mittel&sicht=1.5). Folge den Pfosten; der helle ist die nächste Station. Der Weg wird aus dem Seed berechnet und auf Wasser und abrupte Steigungen geprüft. Ein schmaler Korridor hält nur in dieser Probe größere natürliche Hindernisse aus der Fußroute; der übrige Wald sowie Höhenfeld und Spielstände bleiben unverändert. Seed 7: rund 132 m Strecke und 27 m Anstieg. Fliegen zählt nicht als Etappe. Die Felsabkürzung und die Integration einer konkreten Höhle sind getrennte nächste Schritte.

### Höhlenanschluss

[Gesamter Weg vom Bergfuß](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&aufstieg=1&hoehlenweg=1&seed=7&grafik=Mittel)
oder [nur die Etappe ab der Schulter](https://oitow.github.io/pag/labore/erde/?ort=gebirgspilot&aufstieg=1&hoehlenweg=1&etappe=hoehle&seed=7&grafik=Mittel).
Nach der Schulter zeigen weitere Pfosten den Zugang. Seed 7: rund 60 m ab der Schulter. Am letzten Pfosten geht es ohne Sprungmarke in den Hang. Die Höhle wird mit dem vorhandenen Stollensystem als echter Hohlraum gerendert und kollidiert mit der Figur. Die Pilot-Höhle wird nur in dieser speicherfreien Probe erzeugt. Wenn kein brauchbarer Anschluss gefunden wird, bleibt der Bergaufstieg allein spielbar. Die anderen generierten Höhlen sowie die Kletterabkürzung ändern sich nicht.
