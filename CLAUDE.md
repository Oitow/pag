# PAG – Claude

Alle Regeln stehen in **AGENTS.md** (gilt für jede KI gleich):

@AGENTS.md

## Nur für Claude
**Automatisch (Hooks in `.claude/settings.json`):** Beim Sitzungsstart zeigt `tools/ki/sitzung.mjs` Branch, nächsten Schritt und belegte
Bereiche – `/start` ist nur noch für den Vorschlag nötig. `tools/ki/waechter.mjs` blockiert Push/Commit auf `main`, `--force`,
Änderungen an `dist/`, `node_modules/` und `engine/KATALOG.md`. Wird etwas blockiert: Begründung lesen, Weg ändern, nicht umgehen.

**Skills (`.claude/skills/`, per `/name` oder wenn Goi es sinngemäß sagt):**
`/start` (wo stehen wir?) · `/bau <was>` · `/bild <ort>` · `/parken <idee>` · `/lernen <fehler>` · `/ende` (Schluss für heute).

**Arbeitsteilung (Limit schonen, `.claude/agents/`):** Das Hauptmodell plant, entscheidet und löst den schwierigen Kern. Alles andere delegieren:
- `sucher` (Haiku) – Stellen finden, bevor irgendwas Großes gelesen wird.
- `bauer` (Sonnet) – klar beschriebene Aufgaben umsetzen. Auftrag immer mit Dateien, Ziel, Abnahmekriterium.
- `tester` (Haiku) – Tests/Build laufen lassen, meldet nur GRÜN/ROT.
- `pruefer` (Sonnet) – Diff-Review, nur bei großen Änderungen.
- `gucker` (Sonnet) – macht Bildschirmfotos (`tools/bild.mjs`) und beurteilt sie gegen `docs/ART-DIRECTION.md`.

Parallele Agenten = wie mehrere KIs (AGENTS.md „Mehrere KIs gleichzeitig“): je Agent ein Modul, feste Verträge im Bauplan,
geteilte Dateien schreibt nur das Hauptmodell. Kleine Sachen (< ~3 Dateien, klare Ursache) direkt selbst machen – Delegieren kostet auch.
Selbst machen: Architektur, neue Algorithmen, Performance-Probleme, Fehlersuche mit unklarer Ursache.
Ein Thema pro Sitzung. Bei langem Verlauf lieber `/ende` und neu starten als im vollen Kontext weiterwursteln.
