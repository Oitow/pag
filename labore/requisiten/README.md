# Labor · Requisiten im PS2-Look

Galerie aller Requisiten aus `engine/models/requisiten/` auf einem Holzboden (klein vorn, groß hinten, Namen darüber).

- **Tippen** auf ein Teil = zerbrechen (3–6 vorgeschnittene Brocken fliegen und bleiben liegen). Gefäße sind zu 70 % mit Wasser
  gefüllt und hinterlassen beim Zerbrechen eine Pfütze (`onInhalt`), der Kornsack Korn.
- **Alles neu** = neuer Seed (andere Holztöne, Neigungen, Latten). **Drehbühne** dreht alle Teile. **PS-Look** schaltet `engine/render/psx.js` (240 Zeilen) zu.
- Unten: Teile, Dreiecke je Teil, Dreiecke/Draw-Calls im Bild.

| Parameter | Wirkung |
|---|---|
| `?test=1` | ohne Drehbühne (Bildschirmfotos, Smoke-Test) |
| `?teil=eimer&variante=0` | Nahansicht eines Teils auf der Drehbühne |
| `?psx=1` | PS-Look sofort an |
| `?seed=7` | Seed |
| `?bruch=fass,krug` | diese Teile gleich zerbrechen (fürs Bild) |

Ansehen: https://oitow.github.io/pag/labore/requisiten/?test=1
