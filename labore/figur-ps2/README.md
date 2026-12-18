# Labor „Figur PS2“

Spielfigur im PS2-Look: grobe Form, Details aus der Textur. Ein SkinnedMesh (1.400–1.950 Dreiecke je Outfit),
ein prozedural gemalter 256er-Atlas (Nearest + Mipmaps), Verdeckung als Vertexfarbe, Haar-/Saumkanten per Alpha-Test.

Ansehen: https://oitow.github.io/pag/labore/figur-ps2/?test=1

| Parameter | Wirkung |
|---|---|
| `?outfit=wanderer\|jaeger\|schmied\|magier` | Outfit |
| `?seed=7` | Hautton, Haarfarbe, Augen, Flicken, Narbe … |
| `?anim=idle\|gehen\|laufen\|tragen\|giessen\|schlagen\|zaubern` | Animation (Eimer/Schwert/Stab hängen automatisch an der Hand) |
| `?ansicht=ganz\|nah\|spiel` | Ganzkörper, Nahansicht Gesicht, Spielkamera ~4 m |
| `?lineup=1` | alle Outfits nebeneinander |
| `?vergleich=1` | neben der jetzigen Wildgrund-Figur (character-model, organisch), gleiche Pose |
| `?psx=1` | niedrige Auflösung über `engine/render/psx.js` |
| `?test=1` | feste Zeit, keine Drehbühne (für Bilder) |

Bausteine: `engine/models/character/ps2-figur*.js` – Einstieg `createPs2Figur()`.
