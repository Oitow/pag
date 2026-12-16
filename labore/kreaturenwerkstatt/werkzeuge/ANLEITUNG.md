# Vom Grundkörper zur eigenen Figur

Die Werkstatt hat zwei Ebenen. Im Browser änderst du eine Figur innerhalb der bestehenden Körperfamilie. Die Werkzeuge hier erzeugen die Grundkörper, Texturen, Ausrüstung, Gelenke und Detailstufen. Nur für diese Arbeiten brauchst du die Entwicklungsumgebung.

## 1. Referenzkörper nachbauen

Im Ordner `werkzeuge` mit Python 3.12 und Node.js 22 oder neuer arbeiten. Die folgenden Befehle verwenden eine Bash-Shell. Bei den drei Aufrufen von sculpt.py beginnt die Farbvariation jeweils mit demselben Startwert. Diese Aufteilung beibehalten, um das Fell der Vorlage zu erhalten.

```sh
npm install
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cd wolf
python sculpt.py body
python sculpt.py head
python sculpt.py extra
node make.mjs
cd ../light
node reduce.mjs
cd ../retro
mkdir -p PS1 PS2
node geometry.mjs
python paint.py 1
python paint.py 2
node model.mjs 1
node model.mjs 2
cd ..
```

| Quelle | Aufgabe | Ergebnis |
|---|---|---|
| wolf/sculpt.py | Anatomie aus weich verbundenen Volumenformen, Oberflächengewinnung, Glättung, UV-Atlas und Abschattung | Körper, Gesicht, Kiefer, Nase, Ohr und Schweif |
| wolf/farbe.py | Mehrere Größen von Farbrauschen, Fellrichtung, helle und dunkle Abzeichen | UV-Texturen und Geometriedaten |
| wolf/make.mjs | Gelenke und Gewichte, Mimik, Fellflächen, Details und Animation | wolf/Wolf.glb |
| light/reduce.mjs | Detailreduktion je Teilnetz | light/Wolf-HF.glb |
| retro/geometry.mjs, paint.py, model.mjs | Reduktion vor dem Texturieren, neue UVs, kleine Texturen, angepasste Details | retro/Wolf-PS1.glb und retro/Wolf-PS2.glb |

Der Neubau bleibt zunächst in den Werkzeugordnern. Die veröffentlichte Werkstatt verwendet die geprüften Körper im Nachbarlabor grauwolf. Für ein neues Grundmodell eigene Pfade in `../build.mjs` eintragen. Das Nachbarlabor bleibt so unverändert. Zwischenstände sind von Git ausgeschlossen.

## 2. Neue Tierform anlegen

- **Gleicher Körperbau**. Mit den Reglern eine Variante entwerfen, JSON exportieren und in `../src/bauplan.js` eine eigene Form mit stabiler Kennung anlegen. Den Einfluss der Form auf Stirn, Fang und Wangen bestimmt `formFunktion` in passform.js. Eine neue Silhouette braucht meist eigene Geometrie, etwa die runden Ohren in figur.js. Ergänze Porträt und Schaltfläche in editor.html und die Bildliste in build.mjs.
- **Andere Anatomie**. Erst Silhouette und Gelenkzentren in der Ruhepose festlegen. Proportionen im Grundkörper, Knochennamen, Gewichte und Ausrüstung gemeinsam anpassen. Für zusätzliche Gliedmaßen oder Vierbeiner einen eigenen Satz Modelle und Animationen anlegen. Die aktuelle Passform geht von achsenparallelen Gelenken und der zweibeinigen Wolfsvorlage aus.
- **Bestehende Baupläne erhalten**. Neue Varianten an die Auswahl anhängen. Der ganze Zustand wird gespeichert. Änderungen der Zufallsauswahl können die Bedeutung älterer Startwerte ändern. Bei Veränderungen der Felder die Versionsnummer erhöhen und ältere Pläne explizit konvertieren.

## 3. Kleidung und Kopfteile entwickeln

Die folgenden Befehle laufen in `werkzeuge`. Sie lesen den PS2-Referenzkörper aus dem Nachbarlabor und ersetzen nur die zwei Ausrüstungsdateien der Werkstatt. Für diese beiden Generatoren genügt die Node-Installation aus Schritt 1.

```sh
node magier/make.mjs
node waechter/make.mjs
cd ..
node build.mjs
```

Jede Ausrüstungsdatei enthält einen Beispielkörper. Beim Zusammenbau übernimmt der Editor nur die markierten Netze. So kann er eine Robe mit einem Diadem aus der anderen Datei kombinieren. Die folgenden Regeln gelten für weitere Sets.

| Merkmal | Vertrag |
|---|---|
| Rumpf | `extras.slot = "Robe"`, gewichtete Geometrie im Raum des Referenzkörpers, gleiche Gelenkreihenfolge wie Body |
| Kopf | `extras.slot = "Hut"`, direktes Kind von Head, Punkte relativ zum Kopf, keine zweite Hautbindung |
| Färben | `extras.dye = true` für Stoff, Materialkennung für Metalle in farben.js ergänzen |
| Passform | Verdeckte Fellflächen am Referenzkörper in schnitt ausblenden. Bei Sonderformen zusätzlich spezial anpassen |
| Darstellung | Indizierte Dreiecke, ein Material pro Netz, korrekte Normalen und bei Texturen UV-Koordinaten |
| Katalog | Kennung bei teile in bauplan.js und Quelle bei pfade in build.mjs ergänzen |

Für weiche Stoffe die Querschnitte, Falten und das Futter im Magiergenerator als Beispiel verwenden. Für feste Platten die gestaffelten Schultern und Oberarmschienen des Wächters ansehen. Erst die großen Flächen und Gelenkfreiheit prüfen. Danach Borten, Nähte und Metallkanten ergänzen. Das Gewebe und die Patina entstehen in den jeweiligen fabric.mjs.

## 4. Abnahme

1. Figur ohne Ausrüstung von vorn, hinten und im Profil ansehen. Prüfe Bodenhöhe, Schweifansatz, Augen und Kiefer.
2. Jedes neue Teil mit beiden vorhandenen Sets mischen. Die Animation an Hals, Handgelenken, Hut und Schultern anhalten. Auch große Ohren, breite Schultern und schmale Körper testen.
3. Am gleichen Blickwinkel die drei Detailstufen vergleichen. Gesicht und Silhouette haben Vorrang. Detailbudget für Ausrüstung separat messen.
4. Eine GLB neu in Blender oder Three.js importieren und alle Clips anspielen. JSON erneut öffnen und Maße sowie Farben vergleichen.
5. Die Tests aus der Labor-README starten. Für neue Formen und Plätze die Kombinationsmatrix in pruefung/modell.js und ihre erwartete Größe in modelle.mjs erweitern.
