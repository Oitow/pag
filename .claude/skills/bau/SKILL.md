---
name: bau
description: Feature bauen – planen, delegieren, testen, ansehen, committen. Nutzen bei /bau oder wenn Goi ein konkretes neues Feature/einen Umbau in Wildgrund, der Engine oder einem Labor will.
argument-hint: <was gebaut werden soll>
---
Aufgabe: $ARGUMENTS

0. Ziel in einem Satz: Welche Erfahrung wird für den Spieler besser? Bereich in `docs/ARBEIT.md` frei? Sonst stoppen und Goi fragen.
1. Lass `sucher` die betroffenen Stellen und passende Engine-Module finden.
2. Plan in höchstens 6 Punkten mit Abnahmekriterium. Große Sachen (neue Welt, neues System): erst Bauplan in `docs/plaene/`
   mit festen Verträgen (API, Dateien je Agent), dann bauen. Bei echter Unklarheit: EINE Frage mit nummerierten Antworten + Empfehlung, sonst direkt weiter.
3. Umsetzung an `bauer` (unabhängige Teile parallel, jeder nur seine Dateien). Den kniffligen Kern – neue Algorithmen, Architektur, Performance – selbst.
   Kleine Änderungen (< ~3 Dateien) gleich selbst machen.
4. `tester` prüfen lassen. Bei ROT: Ursache selbst klären, Fix wieder an `bauer`. Nie Tests abschalten.
5. Sieht man die Änderung? Dann `gucker` (Bilder vorher/nachher, gleicher Seed + Kamera, gegen `docs/ART-DIRECTION.md`). „Schwach“ heißt: noch eine Runde.
6. Bei großer Änderung (Engine-API, > 150 Zeilen) `pruefer` drüberschauen lassen.
7. Nach jedem fertigen Teilschritt committen und pushen. PR nur, wenn Goi es will.

Abschluss an Goi, höchstens 5 Zeilen: Ergebnis · Geprüft / Nicht geprüft · Pages-Link `https://oitow.github.io/pag/<pfad>/` · EIN nächster Schritt.
