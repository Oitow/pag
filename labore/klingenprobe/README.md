# ⚔ Klingenprobe

Labor für den Klingen-Kampf (Schwarm 18.12., Bereich 2): Die Klinge schwingt nicht mehr durch Gegner hindurch –
sie **prallt ab**, **bleibt stecken**, **schneidet ein** oder **trennt ab**.

**Ansehen:** https://oitow.github.io/pag/labore/klingenprobe/?test=1

## Steuerung
- **Handy:** über das Ziel wischen = Schlag in Wischrichtung, schnelle Geste = fester Schlag. Tippen = Klinge aus dem Holz ziehen.
- **Desktop:** Maus ziehen wie Wischen · Pfeiltasten/WASD = Schlag (Umschalt = fest) · F = flache Seite voran · Leertaste = herausziehen.
- Knöpfe oben: Ziel wählen, **Flach** (flache Seite voran → prallt ab), **↺** Ziel neu aufbauen.

## Ziele
| Ziel | Material | Was passiert |
|---|---|---|
| Strohpuppe | Stroh | leichter Schlag schneidet, voller Hieb zerteilt Leib/Arme/Kopf (Schnittfläche mit Deckel) |
| Holzpfahl | Holz | Klinge bleibt im Stamm stecken, Tippen zieht sie heraus; der Ast lässt sich abschlagen |
| Steinblock | Stein | prallt immer ab: Rückstoß, Funken, Ausdauer sinkt |
| Rüstungspuppe | Metall über Stroh, Leder | Helm/Brust/Schulter prallen ab, Hals und Unterarme (Leder) lassen sich abtrennen |
| Gegner | Fleisch, Lederwams | Arme, Unterarme, Kopf abtrennbar (Stumpf-Deckel), ohne Kopf kippt der Körper um |

## Adressen
`?test=1` (ohne Hinweis) · `?ort=stroh|holz|stein|ruestung|gegner` · `?demo=1` (automatische Schläge, mit `ort` nur dieses Ziel)
· `?stopp=N&nach=0.1` hält das Bild N Treffer + `nach` Sekunden später an (für Bildschirmfotos).

## Bausteine
`engine/gameplay/klinge-material.js` (Tabelle) · `engine/gameplay/klinge-treffer.js` (Sweep + Ergebnis) ·
`engine/render/klinge-zerteilen.js` (Schneiden, Glieder lösen) · `engine/render/klinge-teile.js` (fliegende Teile) ·
`engine/render/klinge-funken.js` (Funken, Splitter, Stroh, Spritzer). Labor-eigen: `js/` (Schwung in Ich-Sicht, Ziele, Ansicht, Demo).
