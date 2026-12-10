# Wer arbeitet woran?

> Jede KI trägt sich hier ein, **bevor** sie anfängt, und trägt sich aus, wenn ihr PR gemergt ist.
> Eine Zeile = ein Branch = ein Modul (oder ein Labor/Spiel). Steht ein Bereich schon drin: nicht anfassen, sondern Goi fragen.
> Zuständig heißt: nur diese Dateien ändern (Bausteine aus `engine/spiel/module-register.js`, Spalte `bausteine`).

| Bereich / Modul | KI | Branch | Seit | Ziel |
|---|---|---|---|---|
| Wildgrund Licht & Grafik G1–G4 (`labore/erde/js/planet-lichtstil.js`, Lichtteil `planet.js`, `planet-oberflaeche.js`, `tools/bildsatz-wildgrund.mjs`; Plan `docs/plaene/LICHT-GRAFIK.md`) | Claude | `ccr-a0958b94-kpnwzd` | 09.12. | Schatten farbig lesbar, Materialien je Geologie, Tiefe, Wasser/Nacht – je Runde Bildsatz vorher/nachher |
| Wildgrund Geländeformen-Baukasten (`labore/erde/js/planet-hoehe.js`, neu `labore/erde/js/gelaendeformen/`) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 09.12. | 6 Formen in main (PR #193); Rinnen-Hangrichtung im Folge-PR |
| Wildgrund Fantasy-Regionen Kern (`labore/erde/js/regionen/regionen.js` + Test) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 10.12. | Sechseckartige Regionen, weiche Übergänge, Typregeln (Plan `docs/plaene/FANTASY-REGIONEN.md`) |
| Wildgrund Fantasy-Prägungen (`labore/erde/js/regionen/praegung*.js` + Test) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 10.12. | Riesenberge, Krater, Wasserwelt, Urwald-Klima, Weltbaum-Hügel, Schwebeland |
| Wildgrund Wunder (`labore/erde/js/wunder/`) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 10.12. | Weltbaum (1 lebt, 2 tot), schwebende Brocken |
| Wildgrund Formen kräftiger (`gelaendeformen/flussformen.js`, `kuestenformen.js`, `glazial.js`) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 10.12. | Terrassen, Brandungsterrassen, U-Täler deutlich sichtbar |
| Wildgrund Zielen Schulterkamera (`planet-kamera.js`, Zielstrahl-Nutzer) | Claude-Agent (bauer) | `ccr-a0958b94-kpnwzd` | 10.12. | Fadenkreuz = Spiel-Zielstrahl |
| Asset-Baukasten P2: Bauplan-Generator (`engine/world/bauplan.js`) | Claude | `claude/bau-bauplan` | 06.12. | Plan `docs/plaene/ASSET-BAUKASTEN.md` P2 |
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
