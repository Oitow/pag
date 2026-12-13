// P5 – Requisiten & Interaktion im Bauwerk-Labor (Agent „bau-requisiten“ füllt diese Datei).
// Vertrag: starteInteraktion(ctx) → { update(dt), dispose() }. ctx siehe gebaeude.js (szene, geb, figur, kollision, eingabe, hud, knopf …).
// Requisiten-Meshes als Kind von ctx.geb.geschosse[anker.g] in anker.lokal anhängen (blenden dann mit dem Geschoss aus).
export function starteInteraktion(ctx) {
  return { update() {}, dispose() {} };
}
