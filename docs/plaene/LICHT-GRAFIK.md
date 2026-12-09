# Wildgrund – Licht & Grafik (ab 09.12.)

Goi: „Licht und Grafik auf jeden Fall – da müssen wir mehrmals dran arbeiten.“ Fundament F0–F6 steht. Jetzt soll die Welt nicht mehr
nach Lowpoly-Spiel aussehen, sondern nach Ort (`docs/ART-DIRECTION.md` §2 + §4). Jede Runde = ein Schritt, vorher/nachher am **festen
Bildsatz**, Kosten auf „Niedrig“ gemessen, Goi schaut am Handy.

## Bildsatz (fest, für alle Runden)
`node tools/bildsatz-wildgrund.mjs <name>` → `docs/bilder/licht/<name>.png` (Kontaktbogen) + Einzelbilder im Scratchpad.
Seeds 1337 (Steppe am Fluss) und 7 (Laubwald) · Szenen **Start** (Blick wie beim Spielstart) und **Gegenhang** (Kamera 13 m Ost / 4 m Süd
vom Start, Blick 55 m nach Ost – bei 1337 ein steiler, sonnenabgewandter Talhang) · Licht **Mittag** (`uhr=12&wetter=klar`), **Abend** (`uhr=17.5&wetter=klar`),
**Bedeckt** (`uhr=13&wetter=bewoelkt`); nach dem Sprung wird die Ortszeit neu gesetzt. Hochformat 390 × 700.

## Befund (09.12.)
Sonnenabgewandte Hänge sind fast schwarz – auch mittags und ohne Schatten (gemessen: N·L −0,15…0,02, Fels-Grundfarbe 63/63/68).
Ursache: Mittags Sonne 2,56 zu Himmelslicht 0,445 (≈ 6 : 1); die Schattenseite lebt nur vom Himmelslicht. ART-DIRECTION: „Schatten farbig, nie schwarz.“

## Stand
- **G1 fertig (09.12.)**: `planet-lichtstil.js` Himmelslicht mittags 0,445 → 0,97 bei klarem Himmel (Sonne 2,21, ≈ 2,3 : 1), unter Wolken weiter etwas stärker als klar; neuer Wert `reflex` 0…1 → `planet.js` mischt die Bodenfarbe des Himmelslichts zu warm-grünlichem Bodenreflex (0,5/0,5/0,3). Gelände-AO war nicht die Ursache (aus = kein Unterschied). Gegenhang mittags: Schattenseite ≈ 47 % der Sonnenseite (Bildwerte), vorher ≈ 30 %. Tonemapping bleibt ACES 1,15 – ein Wechsel (z. B. Neutral) wäre ein eigener Schritt mit Goi.

- **G3 (09.12., Dunst)**: Himmelsverlauf + Sonnenhof + Sonnenscheibe gab es schon (`planet-licht.js`, Horizont = Dunstfarbe). Neu: klarer Dunst deckt bis 62 % (vorher 42 %, `dunst.js`), Taldunst 1/2600 m statt 1/5300 m (`planet.js`). Gebirgspanorama Seed 7 mittags: Ferne 125/143/161 → 141/162/181, Mitte 121/127/125 → 135/142/144, Nah 57/78/52 → 62/84/60. Kosten 0. **Offen**: Höhennebel je Bildpunkt (Täler dunstiger als Grate) – braucht Weltlage im Nebel-Shader.

## Runden
| # | Was | Abnahme |
|---|---|---|
| **G1** | **Licht-Grundlage:** Füll-/Himmelslicht und Bodenreflex so, dass Schattenseiten farbig lesbar bleiben (Ziel Sonne : Himmel ≈ 3 : 1 mittags), Belichtung/Tonemapping prüfen, Bildsatz-Werkzeug. | Gegenhang mittags: Schattenseite mittlere Helligkeit ≥ 25 % der Sonnenseite, nicht neutral-schwarz; Abend/Bedeckt nicht ausgewaschen; Kosten 0 |
| **G2** | **Farbe & Material:** Boden-/Fels-/Gesteinsfarben je Geologie (Helligkeitsspanne, gedämpft), Steine im Gegenlicht, Vegetation mit Farbstreuung statt Einheitsgrün. | Bildsatz: kein Material „knallig“ oder „Loch“; Prüf-Fragen §4 |
| **G3** | **Luft & Tiefe:** Dunst nach Entfernung und Höhe (Vorder-/Mittel-/Hintergrund trennen), Himmelsverlauf, Sonnenhof. | Bildsatz: drei Tiefenebenen erkennbar; FPS „Niedrig“ ±5 % |
| **G4** | **Wasser, Nacht, Effekte:** Wasserfarbe/Spiegelung, Mondnacht lesbar, Zauber-Effekte (Meteor-Einschlag) statt heller Kuppel. | Bildsatz + Nachtbild; Effekte ≤ 1 ms |

Regeln: nur Werte/Shader im bestehenden Licht (`planet-lichtstil.js`, `planet.js` Lichtteil, `planet-oberflaeche.js`), kein zweites
Lichtsystem. Qualitätsstufen ändern Auflösung/Schatten/Effekte, nicht die Grundstimmung. Jede Runde: Bilder ansehen (Regel 3), dann committen.
