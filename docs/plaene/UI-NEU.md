# Wildgrund – Oberfläche neu (09.12.)

Goi: „mach das UI komplett neu, bisserl schöner und übersichtlicher“. Ziel: **ein** Stil, **eine** CSS-Datei, **ein** UI-Modul statt
drei übereinandergeflickter Schichten (Inline-CSS in `index.html`, `wildgrund-hud-kompakt.css`, `wildgrund-optionen.css/.js`).
Handy-Hochformat (390 × 700) zuerst; PC bekommt dieselbe Ordnung, nur größer.

## Ordnung auf dem Bildschirm
```
┌──────────────────────────────┐
│ [Status]            [🕊][☰]  │  Status: Biom · °C · Uhr, darunter ❤ 🍖 💧 als dünne Balken
│ [📖 Ziel-Zeile]        (Karte)│  Karte: runder Ausschnitt 96 px, Antippen = groß (160 px)
│                              │
│        Meldung (Pille)       │
│              ○  ← Fadenkreuz │
│                              │
│                   [Feuerstelle]│  Kontext-Knöpfe (bernstein) stapeln über ✋
│  (Stick)            ▲   (✋) │  ✋ = großer runder Hauptknopf 64 px, ▲ Springen 52 px
│ [✋][⛏][⛰][🔨][🪨][✨]…       │  Werkzeug-Leiste: Felder 48 px, Symbol + kleine Beschriftung, wischbar
└──────────────────────────────┘
```
- **Fliegen:** Leiste und ✋ weg, stattdessen Tempo-Regler unten, ▲▼ rechts.
- **Menü ☰:** Blatt von rechts (min(320 px, 86vw)), Kopf „Wildgrund“ + ✕. Abschnitte: **Spiel** (Zeit, Neuer Seed),
  **Ansicht** (Grafik, Info, A−/A+, 3. Person, LOD-Farben, Tempo anheften, Grafik ⚙), **Orte & Tests** (zu, aufklappbar).
- **Stil:** dunkles warmes Glas `rgba(16,20,15,.74)` + `backdrop-filter: blur(6px)`, Rand `rgba(255,240,210,.14)`, Text `#f3ead2`,
  Akzent Bernstein `#e7b85a`, gut `#8fd18b`, schlecht `#ff9f86`, Radius 14 px, `system-ui` 600, Ziele ≥ 44 px.
- Info „kurz“ ist überall Standard; fps/Höhe/Messwerte nur mit „Info: voll“ oder `?debug=1`.

## Verträge (fest)
- `welt.knopf(id, text, onklick, { gruppe } = {})` → Element. Ohne `gruppe` → Feld in der Werkzeug-Leiste. Mit `gruppe: 'zauber'` →
  in den Zauber-Fächer; das Leistenfeld „✨ Zauber“ entsteht automatisch beim ersten Mitglied und klappt den Fächer über der Leiste auf.
  `text` = „<Symbol> <Name>“: erstes Wort = Symbol (groß), Rest = Beschriftung (klein).
- IDs bleiben (Tests, Erweiterungen): `bHandfeuer`, `meldung`, `aNehmen`, `aGraben`, `aBauen`, `bGehen`, `bMenue`, `menue`, `hoch`, `runter`,
  `tempo`, `joy`, `knob`, `ziel`, `hud`, `ortInfo`, `vital`, `vLeben`, `vSatt`, `vWasser`, `minikarte`, alle Menü-Knopf-IDs, `tbZeile`.
- Taldemo (`?taldemo`), Grafik-Box, Sichttest, Messfahrt behalten ihre Funktion.

## Stand (09.12.)
Gebaut: `wildgrund-ui.css`, `js/planet-ui.js` (`teileText`, 2 Tests in `tests/planet-ui-text.test.mjs`); alte Schichten gelöscht.
Abweichungen: kein ✋-Feld in der Leiste (der große ✋ reicht), „⛰ Aufschütten“ heißt in der Leiste „Schütten“; `gruppe: 'kontext'` für
Knöpfe über ✋ (`aNacht`, nur am warmen Feuer sichtbar). Bilder `docs/bilder/ui-neu-*.png`. Nicht geprüft: echtes Handy, Querformat, A−/A+.
