# Wer arbeitet woran?

> Jede KI trägt sich hier ein, **bevor** sie anfängt, und trägt sich aus, wenn ihr PR gemergt ist.
> Eine Zeile = ein Branch = ein Modul (oder ein Labor/Spiel). Steht ein Bereich schon drin: nicht anfassen, sondern Goi fragen.
> Zuständig heißt: nur diese Dateien ändern (Bausteine aus `engine/spiel/module-register.js`, Spalte `bausteine`).

| Bereich / Modul | KI | Branch | Seit | Ziel |
|---|---|---|---|---|
| Wildgrund Licht & Grafik G1–G4 (`labore/erde/js/planet-lichtstil.js`, Lichtteil `planet.js`, `planet-oberflaeche.js`, `tools/bildsatz-wildgrund.mjs`; Plan `docs/plaene/LICHT-GRAFIK.md`) | Claude | `ccr-a0958b94-kpnwzd` | 09.12. | Schatten farbig lesbar, Materialien je Geologie, Tiefe, Wasser/Nacht – je Runde Bildsatz vorher/nachher |
| Wildgrund Geländeformen + Fantasy-Regionen (`labore/erde/js/planet-hoehe.js`, `gelaendeformen/`, `regionen/`, `wunder/`; Plan `docs/plaene/FANTASY-REGIONEN.md`) | Claude (+ Agents je Runde) | `ccr-a0958b94-kpnwzd` | 10.12. | Runde 1 fertig; Runde 2 nach Gois Feedback |
| Wildgrund Leistung (`fernschatten.js`, `natur.js` Neuaufbau, `planet-minikarte.js`, Kachel-Stellvertreter in `planet-kacheln.js`, `engine/render/baum-impostor.js`) | Claude | `ccr-a0958b94-kpnwzd` | 10.12. | Goi: „es ruckelt“ – Messung + Fixes ohne Bildänderung |
| Baumwerk: ein Baum-Generator (`engine/models/natur/baumwerk*.js`, `engine/render/baumwerk-*.js`, `labore/treeclaude/`, Bäume in `labore/erde/js/natur.js`; Plan `docs/plaene/BAUMWERK.md`) | Claude | `ccr-a0958b94-kpnwzd` | 10.12. | B1 Baukasten → B2 Wildgrund → B3 Aufräumen |
| Klimazonen & lebendige Vegetation K0–K5 (`labore/erde/js/klimazonen.js`, `natur-streu.js`, Baumwerk-Arten, `engine/models/natur/pflanze-zonen.js`, Schnee in `baumwerk-material.js`/`wald-baumwerk.js`; Plan `docs/plaene/KLIMAZONEN.md`) | Claude (+ Agents Baumarten/Bodenpflanzen/Schnee) | `ccr-a0958b94-kpnwzd` | 11.12. | 10 neue Klimazonen, Waldstruktur, Wärme |
| Asset-Baukasten P3: Zusammenbau + Begehbarkeit (`engine/render/bau-gebaeude.js`, `labore/bauwerk/`) | Claude | `claude/bau-gebaeude` | 13.12. | Plan `docs/plaene/ASSET-BAUKASTEN.md` P3 (P1+P2 sind in `main`) |
| Schwarm 18.12. · Physik-Spielplatz (`engine/physik/`, `labore/physikplatz/`; Plan `docs/plaene/SCHWARM-1812.md`) | Claude (Agent 1) | `claude/physik-spielplatz` | 18.12. | Wasser, Sand, Eimer, Pfütze, Rutsche |
| Schwarm 18.12. · Klingen-Kampf (`engine/gameplay/klinge-*`, `engine/render/klinge-*`, `labore/klingenprobe/`) | Claude (Agent 2) | `claude/klingen-kampf` | 18.12. | Abprallen, Schneiden, Abtrennen |
| Schwarm 18.12. · PS2-Bildstil (`engine/render/ps2-*`, `labore/ps2stil/`, Schalter in `planet-grafik.js`) | Claude (Agent 3) | `claude/ps2-stil` | 18.12. | Look + Messung |
| Schwarm 18.12. · Figur PS2 (`engine/models/character/ps2-*`, `labore/figur-ps2/`) | Claude (Agent 4) | `claude/figur-ps2` | 18.12. | ≤ 3k Dreiecke, Detail per Textur |
| Schwarm 18.12. · Zauber-Runen (`engine/gameplay/runen-*`, `engine/render/runen-*`, `labore/zauberwerkstatt/`) | Claude (Agent 5) | `claude/zauber-runen` | 18.12. | Form × Element × Verstärker + Fortschritt |
| Schwarm 18.12. · Requisiten PS2 (`engine/models/requisiten/`, `labore/requisiten/`) | Claude (Agent 6) | `claude/requisiten-ps2` | 18.12. | ≥ 20 Teile, zerbrechlich |
| Lebende Welt Nebenprojekt (`labore/lebende-welt/`, Plan `docs/plaene/LEBENDE-WELT.md`) | Claude (+ Agents je Phase) | `claude/lebende-welt-*` | 30.11. | Kern zerlegen, dann parallel Schönheit, Materialien, Partikel, Größe |

## Geteilte Dateien (nur beim Zusammenführen ändern)
Diese Dateien fasst nur der **Zusammenführ-Schritt** an (ein eigener Branch/PR, nachdem die Modul-PRs drin sind),
sonst gibt es Konflikte zwischen den KIs:
`engine/spiel/module-register.js` (Stufen), `engine/spiel/module.js`, `engine/KATALOG.md` (wird per `npm run katalog` erzeugt),
`engine/CHANGELOG.md`, `docs/STAND.md`, `README.md`, `index.html`.

Ausnahme: Ein neues Modul darf sich selbst in `module.js` + `module-register.js` mit `stufe: 'labor'` eintragen (nur die eigene Zeile).
Den Katalog nie von Hand mergen – bei Konflikt `npm run katalog` neu laufen lassen.

## Offene PRs und Branches (Stand 09.12.2026)
Am 09.12. ausgetragen: Codi Dämmerwald-Region und Waldsilhouetten (beide gemergt). Am 04.12. ausgetragen: alle Einträge, deren Branch schon in `main` gemergt war, dazu Wildgrund A0 Stil und A3 Masse (nie ein Branch hochgeladen).

Offene PRs, die vermutlich überholt sind (vor Mergen gegen die aktuelle Engine prüfen oder schließen):
#8, #9, #11 (09.11. – Himmel, Wasser, Gelände-LOD; heute anders in `engine/world/`), #52 (Erde-Gelände, 24.11.),
#70 (Wildgrund A1 Flug-FPS, 26.11.), #77 (Natur-Generator-Studio), #88 (Kachelkontakt, 30.11.), #106 (Handy-Steuerung, 30.11.).
Ohne PR und nicht gemergt: `codex/wildgrund-stil`, `codex/erde-fichtenwald`, `codex/projektuebersicht`, `claude/wildgrund-schlachtplan`,
`claude/erde-fundament-2`, `claude/lebende-welt-gross`, `claude/zaubersandbox-gesamt`, `chatgpt/organic-*`, `welt/*`, drei `ccr-*`.

**Gemergte Branches löschen:** Actions → „Branches aufräumen“ → *Run workflow* (erst mit „nein“ = nur anzeigen, dann „ja“).
Löscht nur Branches, die vollständig in `main` stecken und keinen offenen PR haben. Tipp: In den Repo-Einstellungen
„Automatically delete head branches“ einschalten, dann verschwinden sie nach jedem Merge von selbst.
