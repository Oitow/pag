// P4 – Grobe Zerstörung im Bauwerk-Labor (Agent „bau-zerstoerung“ füllt diese Datei).
// Vertrag: starteZerstoerung(ctx) → { update(dt), dispose() }. Gebäude: ctx.geb.teilIds, teilMitte(id), bruchstuecke(id), setzeKaputt(ids).
export function starteZerstoerung(ctx) {
  return { update() {}, dispose() {} };
}
