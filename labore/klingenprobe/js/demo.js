// Automatische Schläge (?demo=1): je Ziel eine kleine Folge. s = Wischrichtung auf dem Bildschirm (y nach unten),
// p = Zielpunkt relativ zum Fuß des Ziels (m), kraft 0…1, flach = flache Seite voran, ziehen = Klinge aus dem Holz ziehen.
export const DEMO = {
  stroh: [
    { s: [-1, 0.15], p: [0, 1.0, 0], kraft: 0.15 },                 // ruhiger Schlag: Schnitt
    { s: [1, 0.1], p: [0, 0.85, 0], kraft: 0.8, flach: true },      // flach: prallt ab
    { s: [-1, 0.35], p: [0, 1.05, 0], kraft: 1, warte: 2.2 },       // voller Hieb: Puppe wird zerteilt
  ],
  holz: [
    { s: [-1, 0.2], p: [0, 1.0, 0], kraft: 0.6 },                   // Klinge bleibt stecken
    { ziehen: true, warte: 0.8 },
    { s: [0.1, 1], p: [0.42, 1.2, 0], kraft: 1, warte: 2 },          // Ast abschlagen
  ],
  stein: [
    { s: [-1, 0.3], p: [0, 0.8, 0], kraft: 0.9 },                   // Abprall mit Funken
    { s: [0.3, 1], p: [0, 0.9, 0], kraft: 1 },
  ],
  ruestung: [
    { s: [0.05, 1], p: [0, 1.55, 0.05], kraft: 1 },                 // Helm: Abprall
    { s: [-1, 0], p: [0.35, 0.92, 0.3], kraft: 1, warte: 2 },        // Unterarm (Leder) ab
  ],
  gegner: [
    { s: [0, 1], p: [0.22, 1.15, 0.33], kraft: 1, warte: 1.8 },      // Unterarm ab
    { s: [-1, 0], p: [0, 1.48, 0], kraft: 1, warte: 3 },            // Kopf ab, Körper kippt
  ],
};
