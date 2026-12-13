# Wer arbeitet woran?

> Jede KI trägt sich hier ein, **bevor** sie anfängt, und trägt sich aus, wenn ihr PR gemergt ist.
> Eine Zeile = ein Branch = ein Modul (oder ein Labor/Spiel). Steht ein Bereich schon drin: nicht anfassen, sondern Goi fragen.
> Zuständig heißt: nur diese Dateien ändern (Bausteine aus `engine/spiel/module-register.js`, Spalte `bausteine`).

| Bereich / Modul | KI | Branch | Seit | Ziel |
|---|---|---|---|---|
| Lebende Welt Nebenprojekt (`labore/lebende-welt/`, Plan `docs/plaene/LEBENDE-WELT.md`) | Claude (+ Agents je Phase) | `claude/lebende-welt-*` | 30.11. | Kern zerlegen, dann parallel Schönheit, Materialien, Partikel, Größe |

## Geteilte Dateien (nur beim Zusammenführen ändern)
Diese Dateien fasst nur der **Zusammenführ-Schritt** an (ein eigener Branch/PR, nachdem die Modul-PRs drin sind),
sonst gibt es Konflikte zwischen den KIs:
`engine/spiel/module-register.js` (Stufen), `engine/spiel/module.js`, `engine/KATALOG.md` (wird per `npm run katalog` erzeugt),
`engine/CHANGELOG.md`, `docs/STAND.md`, `README.md`, `index.html`.

Ausnahme: Ein neues Modul darf sich selbst in `module.js` + `module-register.js` mit `stufe: 'labor'` eintragen (nur die eigene Zeile).
Den Katalog nie von Hand mergen – bei Konflikt `npm run katalog` neu laufen lassen.

## Offene PRs und Branches (Stand 13.12.2026)
Am 13.12. geschlossen (Goi: ja, überholt): #8, #9, #11, #52, #70, #77, #88, #106, #116. Offen: #216 (Gefährliche Nacht, mergen),
#191 + #189 (Kreaturenlabor, Goi entscheidet), #100 (Lebende Welt, Goi entscheidet), dazu der PR der Runde 13.12. (`claude/runde-1312`).
Die Agenten-Branches der Runde (`claude/bau-requisiten`, `bau-zerstoerung`, `wildgrund-dorf`, `zauber-fx`, `wildgrund-gewitter-leben`) stecken darin.

Ohne PR und nicht gemergt: `codex/wildgrund-stil`, `codex/erde-fichtenwald`, `codex/projektuebersicht`, `claude/wildgrund-schlachtplan`,
`claude/erde-fundament-2`, `claude/lebende-welt-gross`, `claude/zaubersandbox-gesamt`, `chatgpt/organic-*`, `welt/*`, drei `ccr-*`.

**Gemergte Branches löschen:** Actions → „Branches aufräumen“ → *Run workflow* (erst mit „nein“ = nur anzeigen, dann „ja“).
Löscht nur Branches, die vollständig in `main` stecken und keinen offenen PR haben. Tipp: In den Repo-Einstellungen
„Automatically delete head branches“ einschalten, dann verschwinden sie nach jedem Merge von selbst.
