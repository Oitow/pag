# Kreaturenwerkstatt

[Werkstatt öffnen](https://oitow.github.io/pag/labore/kreaturenwerkstatt/) · [Grundmodelle vergleichen](https://oitow.github.io/pag/labore/grauwolf/) · [Modellbau und eigene Ausrüstung](werkzeuge/ANLEITUNG.md)

![Magier in der Werkstatt](Werkstatt.jpg)

## Erste Figur

1. Wähle eine Tierform und passe Körper, Ohren, Schnauze und Schweif an. Die Tierform setzt ihre Proportionen und die Fellfarbe zurück. Kleidung und Stofffarben bleiben erhalten.
2. Kombiniere unter **Ausrüstung** den Waldpanzer oder die Magierrobe mit Spitzhut oder Diadem. Jeder Platz kann leer bleiben. Die Robe und der Hut haben eigene Schnittregler.
3. Drehe mit dem Finger, zoome mit zwei Fingern oder dem Mausrad. Die drei Symbole rechts schalten Porträt, Drehung und Drahtgitter. Prüfe die Figur in Bewegung und nutze Pause für den Vergleich der Modellstufen.
4. Über den Namen kannst du deine Figur benennen. Würfeln erzeugt einen neuen Startwert. Ein Startwert erzeugt die gleiche Ausgangsfigur bei gleich gewählter Modellstufe. Für eigene Änderungen brauchst du den vollständigen Bauplan.
5. **Baupläne** speichert lokal im Browser. Sichere wichtige Figuren als JSON. **Export** erzeugt die bearbeitbare JSON oder eine animierte GLB. Ein exportierter Bauplan lässt sich unter **Baupläne → JSON öffnen** laden.

## Was ins Spiel kommt

Der Editor ist ein separates Labor. Für die Spielwelt genügt die exportierte GLB. Die Werkstatt selbst enthält alle fünf Modellquellen und wird im Spiel nicht benötigt. Y zeigt nach oben, +Z nach vorn. Die Standhöhe in cm steuert den Modellmaßstab in Metern. Ohrspitzen, Hut und Pose können die sichtbare Höhe verändern. In der Vorschau normalisiert die Kamera die Größe. Die Szene enthält auch eine Kopie des Bauplans in `extras.bauplan`.

```js
import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export async function ladeWache(url, szene) {
  const {scene, animations} = await new GLTFLoader().loadAsync(url)
  const mixer = new THREE.AnimationMixer(scene)
  mixer.clipAction(THREE.AnimationClip.findByName(animations, 'Wache')).play()
  szene.add(scene)
  return {figur:scene, mixer, tick:sekunden=>mixer.update(sekunden)}
}
```

Die GLB enthält 24 Knochen und die Clips Wache, Wittern und Heulen. Für mehrere Instanzen eines geladenen Modells braucht jede Figur ein eigenes Skelett, etwa mit `clone` aus `three/addons/utils/SkeletonUtils.js`, und einen eigenen Mixer. Im Spiel kann das Inventar den JSON-Bauplan behalten und fertige GLBs je Kombination vorhalten. Das exportierte Modell enthält nur die gewählten Teile. Unter einer Robe sind verdeckte Körperflächen entfernt. Für einen Kleidungswechsel deshalb aus den Quellen neu aufbauen.

| Detailstufe | Wolf ohne Ausrüstung | Einsatz als Vorschlag |
|---|---:|---|
| High Fidelity | 19.987 Dreiecke | Nahaufnahme und Held |
| PS2 | 6.066 Dreiecke | Mittlere Distanz |
| PS1 | 1.512 Dreiecke | Ferne und Hintergrund |

Die Stufen bezeichnen die Geometrie des Körpers. Robe mit Hut fügt 8.956 Dreiecke hinzu, Panzer mit Diadem 7.764. Gleichzeitig entfallen verdeckte Flächen. Der Zähler zeigt das gesamte aktuelle Modell. Für große Gruppen brauchen auch die Kleidungsstücke eigene reduzierte Varianten. Vor einer Übernahme auf dem Zielgerät Anzahl sichtbarer Figuren, Texturspeicher und Zeichenaufrufe messen.

## Grenzen dieser Version

Wolf, Fuchs und Bär teilen ein zweibeiniges Grundmodell. Fuchs und Bär variieren unter anderem Kopf, Schnauze, Statur, Ohren und Schweif. Der Bär hat eigene Ohrgeometrie. Andere Körperbaupläne wie Vierbeiner erfordern neue Geometrie, Gelenke und Animationen. Die Werkstatt hat keine automatische Bindung beliebiger Fremdmodelle. Bei extremen Reglerwerten und Bewegungen können Körper und Kleidung einander durchdringen. Die Passform verwendet Masken und Gelenkgewichte. Stoffsimulation, Lauf- und Kampfanimationen sowie die Einbindung in Wildgrund stehen noch aus.

## Bauen und prüfen

Die veröffentlichte Einzeldatei funktioniert auch per Doppelklick in einem aktuellen Browser mit WebGL 2 und Gzip-Dekompression. Zum Ändern im Stammordner von PAG zunächst `npm ci`, dann im Laborordner ausführen.

```sh
node build.mjs
node --test src/bauplan.test.mjs
```

Für die zusätzliche Browserprüfung in einer Entwicklungsumgebung mit Playwright, Chromium und gltf-validator aus dem Laborordner starten. Die Variable CHROMIUM kann auf eine lokale Chromium-Programmdatei zeigen.

```sh
node build.mjs --test
node pruefung/modelle.mjs
```

Der Browserlauf baut alle 81 Grundkombinationen und prüft sechs GLB-Exporte gegen den Validator sowie die Zahl der Dreiecke und Animationskanäle. Die Testseite bleibt lokal. Die Prüffunktion `foto` erzeugt reproduzierbare Ansichten für die Porträts im Editor.
