# Wer arbeitet woran?

> Jede KI trägt sich hier ein, **bevor** sie anfängt, und trägt sich aus, wenn ihr PR gemergt ist.
> Eine Zeile = ein Branch = ein Modul (oder ein Labor/Spiel). Steht ein Bereich schon drin: nicht anfassen, sondern Goi fragen.
> Zuständig heißt: nur diese Dateien ändern (Bausteine aus `engine/spiel/module-register.js`, Spalte `bausteine`).

| Bereich / Modul | KI | Branch | Seit | Ziel |
|---|---|---|---|---|
| Wildgrund Zauberwerkstatt, Bannstein, Bildzeitmessung (`labore/erde/js/weltmagie.js`, `bannstein.js`, `planet-messung.js`, `talzauber.js`) | Codex | `codex/wildgrund-zauberwerkstatt` (#125) | 04.12. | Wildgrund v0.3.0 |
| Wildgrund Robustheit (`labore/erde/js/planet.js` + neu `planet-speicher/-kontext/-hud/-menue/-grafik/-eingabe.js`) | Claude | `claude/wildgrund-robust` (#127, baut auf #125) | 04.12. | Spielstand sicher, Kontextverlust, HUD, planet.js aufteilen |
| Voxel-Tiere-Lader (`spiele/voxel-tiere/tier-laden.js`, Lader in Planet/Sammelspiel/Autobattler) | Claude | `claude/voxel-tiere-daten` (#128) | 04.12. | Ein Lader statt drei Kopien, Three 0.170 |
| Smoke-Test (`tests/smoke.mjs`, `spiel.json` neuer Spiele) | Claude | `claude/smoke-spiele` (#126) | 04.12. | Zauber-Sandbox & Co. im CI |
| Lebende Welt Nebenprojekt (`labore/lebende-welt/`, Plan `docs/plaene/LEBENDE-WELT.md`) | Claude (+ Agents je Phase) | `claude/lebende-welt-*` | 30.11. | Kern zerlegen, dann parallel Schönheit, Materialien, Partikel, Größe |

## Geteilte Dateien (nur beim Zusammenführen ändern)
Diese Dateien fasst nur der **Zusammenführ-Schritt** an (ein eigener Branch/PR, nachdem die Modul-PRs drin sind),
sonst gibt es Konflikte zwischen den KIs:
`engine/spiel/module-register.js` (Stufen), `engine/spiel/module.js`, `engine/KATALOG.md` (wird per `npm run katalog` erzeugt),
`engine/CHANGELOG.md`, `docs/STAND.md`, `README.md`, `index.html`.

Ausnahme: Ein neues Modul darf sich selbst in `module.js` + `module-register.js` mit `stufe: 'labor'` eintragen (nur die eigene Zeile).
Den Katalog nie von Hand mergen – bei Konflikt `npm run katalog` neu laufen lassen.

## Offene PRs und Branches (Stand 04.12.2026)
Am 04.12. ausgetragen: alle Einträge, deren Branch schon in `main` gemergt war, dazu Wildgrund A0 Stil und A3 Masse (nie ein Branch hochgeladen).

Offene PRs, die vermutlich überholt sind (vor Mergen gegen die aktuelle Engine prüfen oder schließen):
#8, #9, #11 (09.11. – Himmel, Wasser, Gelände-LOD; heute anders in `engine/world/`), #52 (Erde-Gelände, 24.11.),
#70 (Wildgrund A1 Flug-FPS, 26.11.), #77 (Natur-Generator-Studio), #88 (Kachelkontakt, 30.11.), #106 (Handy-Steuerung, 30.11.).
Ohne PR und nicht gemergt: `codex/wildgrund-stil`, `codex/erde-fichtenwald`, `codex/projektuebersicht`, `claude/wildgrund-schlachtplan`,
`claude/erde-fundament-2`, `claude/lebende-welt-gross`, `claude/zaubersandbox-gesamt`, `chatgpt/organic-*`, `welt/*`, drei `ccr-*`.

**Gemergte Branches löschen:** Actions → „Branches aufräumen“ → *Run workflow* (erst mit „nein“ = nur anzeigen, dann „ja“).
Löscht nur Branches, die vollständig in `main` stecken und keinen offenen PR haben. Tipp: In den Repo-Einstellungen
„Automatically delete head branches“ einschalten, dann verschwinden sie nach jedem Merge von selbst.
