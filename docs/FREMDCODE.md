# Fremdcode und Vorlagen

> Was aus fremden Projekten nachgebaut oder übernommen wurde. Nur freie Lizenzen (MIT, Apache-2.0, BSD, CC0).
> Im Code steht zusätzlich eine Kopfzeile „nach <Projekt> (Lizenz, © Autor)“.

| Projekt | Lizenz, © | Was bei uns | Datei |
|---|---|---|---|
| [omid3098/tangram-impostors](https://github.com/omid3098/tangram-impostors) | MIT, © 2026 Omid Saadat | Idee: enger Umriss je Aufnahme statt Rechteck für Fernbaum-Fotos; eigener, einfacher Nachbau (konvexe Hülle, gierige Reduktion, Gehrung) | `engine/render/impostor-umriss.js`, Option `umriss` in `engine/render/baum-impostor.js` |
| [gokayfem/glsl-studies](https://github.com/gokayfem/glsl-studies) `terrain/lib/06_tower_karst.glsl` | MIT, © 2026 Gökay Aydoğan | Turmkarst nachgebaut (3D-Zellen auf der Kugel, eigenes Rauschen) | `labore/erde/js/gelaendeformen/turmkarst.js` |
| gokayfem/glsl-studies `terrain/lib/24_tepui_cloud_forest.glsl` | MIT, © 2026 Gökay Aydoğan | Tafelberge/Tepuis nachgebaut | `labore/erde/js/gelaendeformen/tafelberge.js` |
| gokayfem/glsl-studies `terrain/lib/26_autumn_drumlins.glsl` | MIT, © 2026 Gökay Aydoğan | Drumlins nachgebaut; Oser nur nach der Beschreibung von `59_drumlin_esker_crosscut` (Datei nicht gelesen) – Entwurf | `labore/erde/js/gelaendeformen/drumlins.js` |
| gokayfem/glsl-studies `terrain/lib/53_basalt_column_amphitheater.glsl` | MIT, © 2026 Gökay Aydoğan | Nur Anregung (Säulenzellen mit Höhenstufen), eigene Konstruktion – Entwurf | `labore/erde/js/gelaendeformen/basaltsaeulen.js` |
| [IanCadle/Ultra-Water](https://github.com/IanCadle/ultra-water) | MIT, © 2026 Humpalumps | Techniken nachgeschrieben (Facetten-Glitzern, Spülsaum, Schaumalterung, sandiges Flachwasser), kein Code kopiert | `engine/render/wasser-ufer.js`, Wasserteil `labore/erde/js/planet-oberflaeche.js` |
| [IanCadle/ultra-elements](https://github.com/IanCadle/ultra-elements) | MIT, © IanCadle | Nur Anregung für Feuer-/Eis-/Blitz-/Heil-Effekte, eigener Nachbau (Partikel-Pool, Mittelpunkt-Blitz), kein Code kopiert | `engine/render/zauber-fx*.js`, `labore/zauberfx/` |
