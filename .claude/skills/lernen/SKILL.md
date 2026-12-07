---
name: lernen
description: Einen wiederholten KI-Fehler als Regel festhalten, damit keine KI ihn nochmal macht. Nutzen bei /lernen oder wenn Goi sagt „das hast du schon wieder falsch gemacht“, „merk dir das für immer“.
argument-hint: <was schiefging>
---
Fehler: $ARGUMENTS

1. Prüfen, ob eine bestehende Regel in `AGENTS.md` das schon abdeckt. Dann diese Regel schärfen statt eine neue zu schreiben.
2. Sonst EINE Zeile in die „Lernliste“ am Ende von `AGENTS.md`: was passiert ist → was stattdessen zu tun ist. Konkret, mit Pfad/Befehl.
3. Lässt sich der Fehler maschinell abfangen (Pfad, Befehl, Branch)? Dann Hook-Regel in `tools/ki/waechter.mjs` vorschlagen oder ergänzen
   (Tests dafür in `tests/ki-waechter.test.mjs`) und die Lernlisten-Zeile streichen.
4. Lernliste über ~10 Zeilen? Die älteste, inzwischen abgefangene streichen.

Antwort: die neue Zeile wörtlich, sonst nichts.
