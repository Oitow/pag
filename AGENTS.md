# PAG – Regeln für jede KI (Claude, Gemini, Codex, …)

**Zuerst lesen: [Wildgrund-Kurzbrief](docs/WILDGRUND-KURZBRIEF.md).** Spielziel, Bildbeispiele und aktuelle Prioritäten stehen dort. Danach nur den passenden Fachplan lesen. Alte Laborregeln sind keine globalen Spielregeln.

> Diese Datei gilt für **alle** KIs und Agents. `CLAUDE.md` und `GEMINI.md` verweisen nur hierher (plus Werkzeug-Kleinkram).
> Deutsch in UI, Kommentaren, Commits. Spiele laufen auf dem Handy und per Doppelklick (file://). Three.js überall **0.170.0** (Import-Map, CDN).

## Die 6 Regeln, die nie brechen
1. **Eigener Branch, nie `main`.** Vorher in [`docs/ARBEIT.md`](docs/ARBEIT.md) eintragen; belegte Bereiche nicht anfassen.
2. **Baukasten zuerst:** `engine/KATALOG.md` greppen, Engine importieren – nie kopieren.
3. **Sehen statt glauben:** Sichtbares ist erst fertig mit Bild gemacht UND angesehen. Nie „fertig“ für Ungeprüftes.
4. **Tests grün vor jedem Commit:** `npm run test:schnell` (Engine) bzw. `npm test` (mit Smoke).
5. **Nachsehen statt raten:** Pfad, API, Zeilennummer erst prüfen (grep/Read), dann behaupten oder ändern.
6. **Offene Designfragen** gehören Goi. Nicht still entscheiden – Vorschlag machen, in `docs/ENTSCHEIDUNGEN.md` erst nach Gois Ja.

## Mit Goi arbeiten (Handy, Sprache, ADHS)
Goi arbeitet meist am Handy und per Sprache. Das heißt:
- **Ergebnis zuerst**, dann höchstens 3–5 kurze Zeilen. Immer der Pages-Link zum Ausprobieren: `https://oitow.github.io/pag/<pfad>/`.
- **Genau ein nächster Schritt** am Ende, als Vorschlag („Als Nächstes: …?“). Keine Liste mit zehn Optionen.
- **Fragen nur, wenn wirklich blockiert** – dann EINE Frage, mit 2–3 nummerierten Antworten und Empfehlung (`1 (empfohlen) / 2 / 3`), damit „eins“ als Antwort reicht.
- **Spracheingabe wohlwollend lesen:** Falsch erkannte Wörter, Englisch-Deutsch-Mix und Halbsätze sinngemäß deuten. Nur bei echter Mehrdeutigkeit nachfragen.
- **Beim Thema bleiben.** Neue Ideen mitten in der Arbeit (von Goi oder dir) in `docs/STAND.md` → „Ideen-Parkplatz“ schreiben, kurz bestätigen, weitermachen.
- **Fortschritt sichtbar machen:** Lange Aufgaben in Schritte teilen, nach jedem Schritt committen und pushen (Cloud-Sitzungen sind vergänglich). Nichts Ungesichertes am Ende.
- **Ehrlich:** Was kaputt oder ungeprüft ist, steht im Bericht – vorne, nicht versteckt.

## Was liegt wo?
| Ordner | Was | Wer darf rein |
|---|---|---|
| `engine/` | 🧰 Baukasten: alle Bausteine + Spiel-Module (`engine/spiel/modul-*.js`) | wer für das Modul eingetragen ist ([`docs/ARBEIT.md`](docs/ARBEIT.md)) |
| `labore/<x>/` | 🔬 Labore: Bausteine einzeln ansehen/feintunen; `labore/erde/` = **Wildgrund** | zuständige KI des Bereichs |
| `testfeld/` | 🧪 gemeinsames Testfeld: alle Module zusammen, `?nur=<modul>` einzeln | nur der Zusammenführ-Schritt ändert Code hier |
| `erlenwacht/` | 🏰 eigenständiges RPG: nur Module auf Stufe `spiel` | nur der Zusammenführ-Schritt |
| `spiele/<x>/` | 🎮 eigenständige Spiele + alte Prototypen (meist ohne Engine) | nur wenn Goi genau dieses Spiel nennt |
| `docs/` | Stand, Regeln, Baupläne (`docs/plaene/`), Bilder (`docs/bilder/`) | |
| `tests/`, `tools/` | Spiel-Daten-Tests, Smoke-Test, Build, Bildschirmfotos, Katalog | |

Ablauf **Labor → Testfeld → Spiel** und wann ein Modul aufsteigen darf: [`docs/MODULE.md`](docs/MODULE.md).

## Wegweiser (nur lesen, was zum Thema gehört)
| Thema | Datei |
|---|---|
| Wo stehen wir? / Wer arbeitet woran? | `docs/STAND.md` · `docs/ARBEIT.md` · Festlegungen: `docs/ENTSCHEIDUNGEN.md` |
| Pfade und Projektaufbau | `docs/STRUKTUR.md` |
| Module, Stufen, Zuständigkeit | `docs/MODULE.md` · `engine/spiel/module-register.js` · Verträge: `docs/plaene/ERLENWACHT-MODULE.md` |
| Wie soll es aussehen? | `docs/ART-DIRECTION.md` – regionale Stilprofile und gemeinsame Qualitätsregeln |
| SDF, Gauß-Splats, Budgets | `docs/RENDER-TECHNIK.md` |
| Testen, Bilder machen, Cloud ohne Netz | `docs/TESTEN.md` |
| Baukasten / Engine-Fahrplan / MMO-Plan | `docs/plaene/BAUKASTEN-PLAN.md`, `docs/plaene/ENGINE-FAHRPLAN.md`, `docs/plaene/ERLENWACHT-MMO-PLAN.md` |
| Baupläne | `docs/plaene/WELT-DAEMMERWALD.md`, `WELT-ENKLAVE.md`, `FIGUREN-SYSTEM.md`, `KAMPF-SYSTEM.md`, `NATUR-ASSETS.md` |

Ziel: **Wildgrund**, eine eigenständige spielbare universelle Sandbox. Verbindlicher Fahrplan: `docs/plaene/SUPERWORLD.md`. Erde, Dämmerwald, Erlenwacht und andere Projekte sind gleichwertige Quellen für wiederverwendbare Systeme; kein einzelner Stil ist global vorgeschrieben. Erlenwacht bleibt ein eigenständiges Spiel.

## Ablauf einer Aufgabe
1. **Verstehen:** Welche Erfahrung wird für den Spieler besser? Stand + passenden Plan lesen (nur den einen).
2. **Planen:** höchstens 6 Punkte mit Abnahmekriterium. Große Sachen: erst Bauplan in `docs/plaene/` mit festen Verträgen.
3. **Bauen** in kleinen Schritten, nach jedem Schritt testen.
4. **Prüfen:** Tests grün, bei Sichtbarem Bild vorher/nachher (gleicher Seed, gleiche Kamera), Handy-Hochformat mitdenken.
5. **Abschließen:** Commit + Push, `docs/STAND.md` aktualisieren, Bericht „Was / Geprüft / Nicht geprüft“ + Link.

## Mehrere KIs gleichzeitig – so gibt es keinen Salat
1. **Vor dem Start** in `docs/ARBEIT.md` eintragen: Bereich/Modul, KI, Branch. Steht der Bereich schon drin → nicht anfassen, Goi fragen.
2. **Ein Branch = ein Modul.** Branch-Name `<ki>/<modul>-<thema>`, z. B. `claude/kampf-bogen`, `gemini/welt-fluesse` (gibt die Umgebung einen Branch vor, gilt dieser).
3. **Nur eigene Dateien:** die `bausteine` des Moduls im Register + das eigene Labor. Fremden Engine-Code nur lesen.
   Braucht man etwas aus einem fremden Modul → additiv (neue optionale Option) oder als Wunsch in den PR schreiben.
4. **Geteilte Dateien** (`module-register.js`-Stufen, `KATALOG.md`, `CHANGELOG.md`, `STAND.md`, `README.md`, `index.html`) ändert nur der
   **Zusammenführ-Schritt** – siehe `docs/ARBEIT.md`. Katalog nie von Hand mergen: `npm run katalog`.
5. **Testen isoliert:** `testfeld/?nur=<modul>&test=1`. Ins gemeinsame Testfeld (Stufe `testfeld`) kommt ein Modul erst per Zusammenführ-PR.
6. Beim Fertigwerden: PR mit „Was / Geprüft / Nicht geprüft“, aus `docs/ARBEIT.md` austragen.

## Baukasten zuerst
1. Vor neuem Code: `engine/KATALOG.md` lesen (erst Übersicht/Tags, dann `grep -n -A12 "### <modul>" engine/KATALOG.md`).
2. Passt ein Baustein: importieren (`import { … } from '../../engine/…'`). Engine-Code NIE abtippen, NIE in ein Spiel kopieren.
3. Engine-Quelltext nur lesen, wenn der Katalog nicht reicht – gezielt: `grep -n "export" engine/x.js`, dann Zeilenbereich.
4. Dateien nur per Shell kopieren (`cp`, `cp -r`), nie per Lesen+Schreiben.

## Neues Wiederverwendbares → Engine
- In ≥2 Orten gebraucht oder offensichtlich generisch → nach `engine/<schicht>/`: Modul-Kopf (Format wie `engine/core/rng.js`),
  Test `x.test.mjs` daneben, `npm run katalog`. Spielspezifisches bleibt im Ordner des Spiels/Labors.
- Modulvertrag: ≤ ~300 Zeilen, eine Aufgabe, keine Globals, Fabrik `createX(opts)` mit Defaults + `dispose()`,
  Zufall nur über Seed (`engine/core/rng.js`), THREE nur via `import * as THREE from 'three'`, reine Logik ohne THREE.
- Schichten (nur abwärts importieren): core → render → world/models → input/audio/camera → gameplay → ui → spiel.

## Engine-API ändern
- Additiv (neue optionale Option) → Minor-Version im Kopf erhöhen.
- Brechend → Major erhöhen + ALLE Nutzer im selben PR anpassen (`grep -rl "engine/<pfad>" erlenwacht testfeld labore spiele`).
- Eintrag in `engine/CHANGELOG.md` (im Zusammenführ-Schritt). Im PR eigener Abschnitt „Engine“.

## Tests – wenige, aber nützliche
- Reine Logik bekommt einen Test daneben (`x.test.mjs`), höchstens ~5 Tests je Aufgabe. Prüfen, was kaputtgehen kann
  (Determinismus per Seed, Grenzen, Verträge zwischen Modulen) – keine Tests, die nur Konstanten abschreiben.
- Keine Wegwerf-Skripte (`t.js`, `drive*.mjs`, …) committen. Was man nur zum Ausprobieren braucht, gehört in ein Labor oder bleibt lokal.
- Seiten/Labore mit `spiel.json` laufen automatisch im Smoke-Test und im Build.
- Ausgaben kürzen: `npm test 2>&1 | tail -30`. Ein Test ist rot? Ursache finden – nie Test abschalten oder Erwartung „passend“ machen.

## Spiele & Labore baubar machen
- `<ort>/spiel.json` (Vorbild `erlenwacht/spiel.json`) → `npm run build` → `dist/<name>.html`. `dist/` ist generiert: nie lesen, nie committen.
- Welche Ordner als Ort zählen: `tools/orte.mjs`.

## Sehen statt glauben
- Bild machen: `node tools/bild.mjs <ort> --query "?ort=…&test=1"`, dann das Bild wirklich öffnen und ansehen.
- Jede Szene hat `?test=1` (ohne Intro) und `?ort=`-Sprungmarken.
- Was nicht geprüft werden konnte (echtes Handy, Build), steht in `docs/STAND.md` unter „Läuft / kaputt“.
- Größen immer in Metern, Mensch = 1.8 m (`docs/ART-DIRECTION.md` §1).

## Tokens sparen
- Nie ganze Riesendateien lesen (`engine/KATALOG.md`, `spiele/siedlung/index.html`, `spiele/viniland/viniland.html`, `dist/`). Erst grep, dann Zeilenbereich.
- Keine Zusammenfassungen von Code, den du nicht änderst. Kurze Abschlussberichte.

## Lernliste (bekannte Stolperfallen)
> Macht eine KI einen Fehler zweimal, kommt hier EINE Zeile dazu (`/lernen`). Höchstens ~10; streichen, sobald ein Hook oder Test ihn abfängt.
- Shader wurden „blind“ abgeliefert, ohne Bild → Regel 3.
- Die alte Regel „neue Welten düster“ gilt nicht mehr: Regionen haben eigene Stimmungen, `docs/ART-DIRECTION.md` je Region lesen.
- Labore liefern Bausteine für Wildgrund, keine Ersatzspiele.
