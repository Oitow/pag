# KI-Spickzettel für Goi

> Eine Seite. Was du sagen kannst – per Sprache reicht der Sinn, die genauen Worte sind egal.

| Du willst … | Sag … | Was passiert |
|---|---|---|
| anfangen | nichts / „wo waren wir?“ / `/start` | Stand kommt beim Start automatisch, KI schlägt EINEN Schritt vor |
| etwas bauen | „bau …“ / `/bau …` | planen → bauen → testen → Bild ansehen → committen → Link |
| sehen, wie es aussieht | „mach ein Bild von …“ / `/bild …` | Bildschirmfotos + ehrliches Urteil, nichts wird geändert |
| eine Idee nebenbei sichern | „parken: …“ / `/parken …` | landet im Ideen-Parkplatz, die KI bleibt beim Thema |
| einen Fehler nie wieder sehen | „merk dir: …“ / `/lernen …` | eine Zeile in der Lernliste oder eine Wächter-Regel |
| aufhören | „Schluss für heute“ / `/ende` | Stand schreiben, testen, committen, pushen |

**Antworten der KI** sind kurz: Ergebnis zuerst, Link zum Ausprobieren, ein nächster Schritt. Fragt sie etwas, reicht „eins“ / „zwei“.

**Sicherheitsnetz (Claude):** Push/Commit auf `main`, `--force` und Änderungen an generierten Dateien werden automatisch blockiert.
Andere KIs (Gemini, Codex) lesen dieselben Regeln aus `AGENTS.md`, haben aber dieses Netz nicht.

**Wenn es hakt:** Lange Chats werden vergesslich. Lieber „Schluss für heute“ sagen und einen neuen Chat starten – der Stand kommt mit.
