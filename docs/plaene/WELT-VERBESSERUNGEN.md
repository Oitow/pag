# ✨ Welt-Verbesserungen Wildgrund – was am meisten bringt

> Ergebnis einer Durchsicht von `labore/erde/js`, `engine/render`, `engine/world` (06.12.2026, nur Code, **keine Bilder gemacht**).
> Zuerst mit `/bild labore/erde` den Ist-Zustand ansehen und diese Liste danach neu sortieren.
> Reihenfolge = Wirkung pro Aufwand. Jede Zeile ein eigener Branch (`claude/welt-<thema>`), in `docs/ARBEIT.md` eintragen.
> Budgets und Regeln: `docs/RENDER-TECHNIK.md`, `docs/ART-DIRECTION.md`. Alles abschaltbar über das Grafikprofil (`engine/render/qualitaet.js`).

## Welle 1 · Grafik mit großer Wirkung, billig am Handy
| # | Was | Warum | Wo / wie | Abnahme |
|---|---|---|---|---|
| G1 | **Höhennebel + Luftperspektive an Sonne gekoppelt** | Größe und Tiefe entstehen fast nur durch Dunst (ART §1). Kein Höhennebel im Code gefunden. | `dunst.js` erweitern: Nebeldichte `exp(-höhe)`, Farbe Richtung Sonne wärmer (Mie-Näherung), Täler morgens neblig über `zeit-wetter.js`. Ein `onBeforeCompile`-Chunk für alle Materialien. | Bild Turm-Blick morgens/mittags: Täler gefüllt, Ferne blau-blass, ≤ 0.3 ms |
| G2 | **Kontaktschatten/AO unter Assets** | Bäume, Felsen, Häuser wirken sonst „aufgeklebt“. | Vertex-AO beim Asset-Bau (untere Vertices abdunkeln, `natur-basis.js`/`bau-basis.js`) + dunkle Blob-Decal-Scheibe je Instanz im Nahbereich. | Nahbild: kein Asset schwebt optisch |
| G3 | **Gelände-Detail nah** | Ab 0–20 m sieht Boden flach aus. | `terrain-farben.js`: Triplanar-Rauschen (prozedural im Shader, keine Textur-Datei) + Material-Mischung nach Neigung (Fels ab 35°), Höhe (Schnee), Feuchte (dunkler am Wasser). | Nahbild Hang + Ufer zeigt 3 Materialien mit weichem Übergang |
| G4 | **Wasser: Ufer & Tiefe** | Wasser liest sich erst mit Schaum am Rand und Farbe nach Tiefe. | `wasser-glanz.js`: Tiefe aus Höhenfeld (Wasser − Boden) → Farbe flach-türkis/tief-dunkel, Schaumband bei Tiefe < 0.3 m, Fresnel. Flüsse: Strömung entlang `fluss-mesh` UV. | Bild Flussufer: Schaumrand, sichtbare Fließrichtung |
| G5 | **Wolkenschatten** | Große Flächen bekommen Bewegung + Größe für fast null Kosten. | Projizierte Rauschtextur aus `wolken.js` als Multiplikator im Gelände-/Baum-Shader, wandert mit Wind. | Turm-Blick: Schatten ziehen über Hänge |
| G6 | **Farbstimmung je Biom/Tageszeit** | Einheitlicher Look, Biome unterscheidbar. | Kleine Grading-Tabelle (Kontrast, Sättigung, Tönung) je Biom in `planet-licht.js`, über 3 s überblenden (`ueberblenden.js`). | Bildpaar Wald vs. Wüste unterscheidet sich klar |

## Welle 2 · Lebendige Welt
| # | Was | Wo / wie | Abnahme |
|---|---|---|---|
| L1 | **Gras weicht aus + Trampelpfade** | `gras-feld.js`/`gras-teppich.js`: Spielerposition als Uniform → Gras biegt weg; begangene Zellen in kleiner Spurkarte speichern → Gras dort niedriger/brauner. | Nach 30 s Laufen sichtbarer Pfad |
| L2 | **Sichtbare Windböen** | Böen-Welle (wandernde Rauschfront) auf Gras + Laub, gleiche Funktion für beide; Blätter-/Staub-Partikel bei Böen. | Gras wogt in Wellen statt gleichmäßig |
| L3 | **Wetter wirkt auf Material** | Regen (`niederschlag.js`) → Boden/Fels dunkler + glänzender, Pfützen in Senken; Schnee legt sich auf Oberseiten (Normale y > 0.7). | Bildpaar trocken/nass |
| L4 | **Fußspuren/Partikel bei Schritten** | Staub, Spritzer im Wasser, Abdrücke in Sand/Schnee (Decal-Ring, max. 64). | Schritt in Schnee hinterlässt Spur |
| L5 | **Tiere & Vögel mit Verhalten** | `tiere.js`/`voegel.js`: fliehen vor Spieler, Schwärme kreisen über Wald, Fische als Schatten im Wasser. | Herde flieht beim Annähern |
| L6 | **Klang-Landschaft** | `klang.js`: Schichten je Biom (Wind, Wasser nah/fern nach Distanz zu Fluss, Vögel nach Tageszeit), Hall in Höhlen. | Ohrtest am Ufer vs. Höhle |

## Welle 3 · Inhalt & Orientierung
| # | Was | Wo / wie |
|---|---|---|
| I1 | **Orte zum Entdecken** | Ruinen, Hütten, Wachtürme aus `ASSET-BAUKASTEN.md` per `welt-plan` verteilen (1 Ort / ~400 m), Wege (`wege-lage.js`) verbinden sie. |
| I2 | **Landmarken** | Pro Region ein riesiges Ding (Felsbogen, Riesenbaum, Vulkan), immer aus der Ferne sichtbar → Navigation ohne Karte (ART §1 „Größe braucht Vergleich“). |
| I3 | **Höhlen-Atmosphäre** | `hoehlen.js`: Lichtkegel vom Eingang, Tropfen, Kristall-Glühen sparsam, Dunst dichter. |
| I4 | **Biom-Übergänge** | Streuung (`natur-streu.js`) an Grenzen mischen statt harter Kante, Übergangspflanzen. |

## Welle 4 · Technik-Fundament (macht alles oben erst flüssig)
| # | Was |
|---|---|
| T1 | **Echte Handy-Messung** (steht seit Wochen offen): `messfahrt.js` auf dem Handy, Werte in `docs/STAND.md`. Danach Budgets aus G1–G6 festlegen. |
| T2 | **Schatten nah/fern sauber trennen**: nahe Schattenkarte klein + scharf um Spieler, Fernes über `fernschatten.js`/`schatten-cache.js`; keine 4096er Karte am Handy. |
| T3 | **Splat-LOD nach Entfernung** (offene Frage in RENDER-TECHNIK). |
| T4 | **Alte PRs aufräumen**: #8, #9, #11, #52, #70, #77, #88, #106 prüfen → übernehmen, was G1/G4 hilft (Himmel, Wasser), Rest schließen. |

## Arbeitsweise für den nächsten Agenten
1. `/start`, dann `/bild labore/erde` mit `?test=1` an 3 Orten (Turm, Flussufer, Wald nah) – Ist-Bilder nach `docs/bilder/`.
2. G1 → G2 → G4 zuerst (größter Sprung). Jede Änderung: Vorher/Nachher-Bild am selben Ort, gleiche Uhrzeit, p95-Frame-Zeit notieren.
3. Shader-Erweiterungen als gemeinsamer Chunk in `engine/render/` (ein Modul je Effekt, ≤ 300 Zeilen, Test für reine Logik).
4. PR: Was / Geprüft (Bilder, Messwerte) / Nicht geprüft (echtes Handy).
