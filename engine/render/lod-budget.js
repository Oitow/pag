/**
 * @modul    lod-budget
 * @zweck    Verteilt ein Dreiecksbudget auf sichtbare Instanzen. Reserviert erst die günstigste Darstellung für möglichst viele und vergibt Details nach Priorität.
 * @api      planeLodBudget(sichtbar, maxDreiecke, { breit = false }) -> { eintraege, dreiecke } (breit: erst allen, die mehr als die günstigste Stufe wollen, die zweitgünstigste geben, dann Details nach Priorität – kein Sprung von Fotos zu wenigen Prachtstücken)
 * @beispiel
 *   const plan = planeLodBudget([{ id: 1, prioritaet: 95, wunsch: 0, kosten: [2400, 600, 2] }], 1000);
 *   plan.eintraege[0].stufe; // 1
 * @tags     render, lod, performance, budget, instanzen
 * @version  1.1.0
 * @status   entwurf
 * @three    nein
 */

/**
 * id: eindeutige numerische ID, prioritaet: größer gewinnt, wunsch: feinste erlaubte Stufe.
 * kosten: absteigende Dreieckszahlen vom feinsten bis zum günstigsten Mesh.
 * Liefert nur einplanbare Einträge. Deren Eingabedaten bleiben unverändert.
 */
export function planeLodBudget(sichtbar, maxDreiecke, { breit = false } = {}) {
  const reihenfolge = [...sichtbar].sort((a, b) => b.prioritaet - a.prioritaet || a.id - b.id);
  const eintraege = [];
  let rest = Math.max(0, Math.floor(maxDreiecke));

  for (const objekt of reihenfolge) {
    const stufe = objekt.kosten.length - 1;
    const kosten = objekt.kosten[stufe];
    if (kosten > rest) continue;
    eintraege.push({ objekt, stufe });
    rest -= kosten;
  }

  // breit: Breite vor Tiefe – die zweitgünstigste Stufe (z. B. einfacher 3D-Baum statt Foto) für alle, die sie wollen.
  if (breit) {
    for (const eintrag of eintraege) {
      const { kosten, wunsch } = eintrag.objekt;
      const zweite = kosten.length - 2;
      if (zweite < 0 || wunsch > zweite) continue;
      const mehrkosten = kosten[zweite] - kosten[eintrag.stufe];
      if (mehrkosten > rest) continue;
      eintrag.stufe = zweite;
      rest -= mehrkosten;
    }
  }

  for (const eintrag of eintraege) {
    const { kosten, wunsch } = eintrag.objekt;
    const basis = kosten[eintrag.stufe];
    for (let stufe = wunsch; stufe < eintrag.stufe; stufe++) {
      const mehrkosten = kosten[stufe] - basis;
      if (mehrkosten > rest) continue;
      eintrag.stufe = stufe;
      rest -= mehrkosten;
      break;
    }
  }

  const dreiecke = eintraege.reduce((summe, { objekt, stufe }) => summe + objekt.kosten[stufe], 0);
  return { eintraege, dreiecke };
}
