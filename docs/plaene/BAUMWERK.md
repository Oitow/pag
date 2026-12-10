# 🌳 Baumwerk – ein Baum-Generator für alles

> Goi 10.12.: „Erst die Bäume, richtig gut“ + „räum die Bäume auf, in pag sind verschiedene Generatoren“.
> Ziel: **ein** Generator im Baukasten, Look wie das Tree Lab (`labore/treeclaude`), zuerst in Wildgrund.

## Bestand (vorher)
| Generator | Datei | Nutzer |
|---|---|---|
| Tree Lab (bester Look: Rinde-Textur, Blattbüschel-Karten, Kugel-Normalen, Durchscheinen) | `labore/treeclaude/index.html` (alles in einer Seite) | nur das Labor |
| Astbaum (Äste + Blatt-Büschel als Geometrie, ohne Textur) | `engine/models/natur/astbaum.js`, `baum-skelett.js`, `baum-arten.js` | Wildgrund-Laubbäume, `labore/naturstimmungen`, `labore/wald-lod`, `labore/erde/baeume.html`, `wald-palme.js` (Skelett) |
| Nadelbaum | `engine/models/natur/nadelbaum.js` | über `baum.js` |
| Low-Poly-Bäume (14 Arten, Klumpen-Kronen) | `engine/models/natur/baum.js` → `natur-assets.js` | Erlenwacht (`modul-welt`), Enklave, Handwerk, Figuren, Dämmerwald-Bewuchs, Riesenjagd |
| Riesenbaum (110 m, SDF) + Laub-Klumpen | `engine/models/natur/riesenbaum*.js`, `laub-klumpen.js` | Dämmerwald, Riesenwald – **bleibt** (eigene Größenklasse) |
| Palme, Weltbaum | `labore/erde/js/wald-palme.js`, `weltbaum-form.js` | Wildgrund – bleibt vorerst |

## Module (Verträge)
| Datei | Aufgabe | API |
|---|---|---|
| `engine/models/natur/baumwerk-arten.js` | reine Art-Daten (Wuchs, Verzweigung, Laub, Rinde, Farben), Stile | `BAUMWERK_ARTEN { eiche, buche, ahorn, birke, kiefer, fichte, tanne }`, `artVon(name)`, `artName(name)`, `kannBaumwerk(name)` (englische Namen oak/pine/… als Alias), `BAUMWERK_STILE` |
| `engine/models/natur/baumwerk-skelett.js` | Ast-Hierarchie + Alter + Röhrenmodell-Dicke, Rausch-Helfer | `baueSkelett(art, { seed, alter, hoehe, dichte, breite, dicke, laub })` |
| `engine/models/natur/baumwerk.js` | Geometrie: Rinde (Röhren, UV entlang Ast) + Laub (6-Eck-Karten, Kugel-Normalen) | `baueBaumwerk(art, seed, { lod 0/1, detail, rinde, alter, hoehe, stil }) → { rinde, laub, info }` (BufferGeometry: position, normal, uv, color, aWindW, aWindP) |
| `engine/models/natur/baumwerk-texturen.js` | Rinde (Farbe + Normalkarte) und Blatt-Atlas (2×2 Büschel), erzeugt, kachelbar; Material-Cache | `rindenTextur(art, stil)`, `laubAtlas(art, stil) → { tex, avg }`, `baumwerkLook(art, stil) → { bark, leaf, barkDepth, leafDepth, avg }` (zwischengespeichert) |
| `engine/render/baumwerk-material.js` | Wind (kohärent, Äste erben Phase), Durchscheinen, Dither-Überblenden; kennt keine Arten | `baumwerkMaterialien({ rinde, rindeNormal, laub }, stil)`, `baumwerkPatch(mat, art)`, `BAUMWERK_U` |

> Abweichung vom ersten Entwurf: Texturen liegen in `models/natur/`, weil sie Artdaten brauchen und `render/` nicht nach `models/` importieren darf.
> Nahstufe fürs Spiel: `{ lod: 0, detail: 0.35, rinde: 0.3 }` ≈ 17–40k Dreiecke; Mittelstufe `{ lod: 1 }` ≈ 4–13k.

Regeln: Mensch 1,8 m; gleicher Seed = gleicher Baum; Texturen ohne Download (file:// geht); Blatt-Karten im Schatten
und im Impostor mit Alpha (sonst eckige Schatten). Engine-Tests: Determinismus, Dreiecks-Budget je LOD, Alter.

## Phasen
- **B1 Baukasten:** Tree-Lab-Kern nach `engine/` (Kopie per Shell, dann deutsch benannt), Tree Lab nutzt die Engine.
  Abnahme: Tree Lab sieht gleich aus (Bild), Tests grün. → **erledigt 10.12.**
- **B2 Wildgrund:** Eiche, Buche, Ahorn, Birke, Kiefer, Fichte, Tanne aus Baumwerk (nah = LOD 0 mit wenig Detail,
  mittel = LOD 1, weit = LOD 2, fern = Impostor mit Texturen).
  Abnahme: Bild Wald nah/mittel/fern vorher/nachher, Leistung im Wald ≤ +15 % Bildzeit, keine Ruckler beim Laden.
  → **gebaut 10.12.** (`labore/erde/js/wald-baumwerk.js`). Statt Zwillings-Mesh: Rinde + Laub als EINE Geometrie mit zwei Gruppen
  (zwei Materialien) und ein Schattenmaterial, das nur für Laub-Pixel (Attribut `laubig`) den Alpha-Test macht – so bleiben
  Töpfe, Budget und Baumfall unverändert. Fotos aus der Mittelstufe. Rinden halb aufgelöst und schrittweise gerechnet.
  Messung (SwiftShader): Flug-Median besser (267 → 183 ms), Spitzen schlechter (p95 566 → 800 ms, GPU-seitig), Start +1,2 s.
- **B2b Look (Goi: „bisschen unzufrieden“) → 10.12.:** Blattbüschel verzweigt statt Fiederwedel, Kronen innen heller,
  Rinde lesbar (Kachel je Art, Birke mit Korkporen, Buche grau), Trauerweide als 8. Art, Laub blendet vor der Kamera und
  auf der Sichtlinie Kamera → Figur gerastert aus. Rinden-Budget 10 % der Bildzeit. Prüfstand Nahaufnahmen: Tree Lab + `TL_DEMO`.
- **B3 Aufräumen (nach Gois Ja zum Look):** `astbaum`/`nadelbaum`/`baum-skelett`/`baum-arten` – Nutzer umstellen, dann löschen.
  Offene Frage an Goi dann: `baum.js` (Low-Poly, Erlenwacht & Co.) behalten als Stil oder auch umstellen?
