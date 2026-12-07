# PAG – Gemini

Alle Regeln stehen in **AGENTS.md** (gilt für jede KI gleich):

@AGENTS.md

## Nur für Gemini
- Vor dem Start in `docs/ARBEIT.md` eintragen (Modul, KI = `gemini`, Branch `gemini/<modul>-<thema>`), nur die eigenen Dateien ändern,
  isoliert testen mit `testfeld/?nur=<modul>&test=1`.
- Sitzungsbeginn: `docs/STAND.md` („Nächster Schritt“) und `docs/ARBEIT.md` lesen, sonst nichts. Sitzungsende: `docs/STAND.md` neu schreiben
  (Vorlage `.claude/skills/ende/SKILL.md` gilt sinngemäß).
- Claude-Hooks gelten hier nicht automatisch: Die Regeln „nie auf `main`“, „`dist/` und `engine/KATALOG.md` nie von Hand“ selbst einhalten.
