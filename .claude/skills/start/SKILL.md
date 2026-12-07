---
name: start
description: Sitzung beginnen – Stand lesen und EINEN nächsten Schritt vorschlagen. Nutzen bei /start oder wenn Goi fragt „wo waren wir?“, „was steht an?“, „weiter geht's“.
argument-hint: "[Wunsch für heute]"
---
Der Sitzungs-Hook hat Branch, „Nächster Schritt“ und belegte Bereiche schon gezeigt. Nur wenn das fehlt: `docs/STAND.md` und `docs/ARBEIT.md` lesen – sonst nichts.

Antwort in höchstens 5 Zeilen:
1. Wo wir stehen (1–2 Zeilen, inkl. was zuletzt kaputt/ungeprüft war).
2. EIN Vorschlag für heute, mit Pfad. Hat Goi einen Wunsch genannt, den nehmen.
3. Schluss mit „Loslegen?“ – noch keinen Code lesen oder ändern.

Erst wenn das Thema feststeht: den passenden Bauplan aus dem Wegweiser in `AGENTS.md` lesen – nur diesen einen.

Wunsch für heute (falls angegeben): $ARGUMENTS
