// Fackel – reine Regeln (ohne THREE): Brenndauer, Regen, Stecken/Nehmen, Auswahl der Fackeln mit Licht, Flackern.
// Plan: docs/plaene/NACHT-GEGNER.md (N2). Test: tests/erde-fackel.test.mjs
//
// BRENN_MIN          Brenndauer einer frischen Fackel in SPIELminuten (1 Spielstunde = 60 s echt → 150 min ≈ 2,5 min echt)
// STARKREGEN         ab dieser Regenstärke (0…1) löscht Regen eine ungeschützte Fackel
// rate(regen, dach)  Verbrauchsfaktor: 1 trocken, bis 3,5 im Regen, unter Dach immer 1
// brenne(f, dMin, { regen, dach, nass }) → null | 'regen' | 'wasser' | 'aus'   (ändert f.rest; Meldegrund beim Erlöschen)
// createFackelListe()  Liste aller Fackeln { rest, ort: null | [x,y,z] (gesteckt, absolut) }; höchstens eine ist in der Hand.
//   anzuenden() · stecken(ort) · nehmen(index) · naechste(p, r) · mitLicht(p, n) · zustand() / lade(z)
// flackern(t, s)     0.75…1.25 Lichtfaktor, deterministisch aus der Zeit (s = Phase je Fackel)

export const BRENN_MIN = 150;
export const STARKREGEN = 0.85;
export const MAX_LICHT = 4;

const klemme = (x, a, b) => Math.max(a, Math.min(b, x));

export function rate(regen, dach = false) {
  return dach ? 1 : 1 + 2.5 * klemme(Number(regen) || 0, 0, 1);
}

/** Verbrennt dMin Spielminuten. Gibt den Grund zurück, falls die Fackel dabei ausgeht. */
export function brenne(f, dMin, { regen = 0, dach = false, nass = false } = {}) {
  if (nass) { f.rest = 0; return 'wasser'; }
  if (!dach && regen >= STARKREGEN) { f.rest = 0; return 'regen'; }
  f.rest = Math.max(0, f.rest - Math.max(0, dMin) * rate(regen, dach));
  return f.rest <= 0 ? 'aus' : null;
}

export function flackern(t, s = 0) {
  return 1 + 0.12 * Math.sin(t * 11 + s) + 0.08 * Math.sin(t * 23.7 + s * 2.3) + 0.05 * Math.sin(t * 41 + s * 5.1);
}

const abst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function createFackelListe() {
  const liste = [];
  let hand = null;   // Eintrag in der Hand
  return {
    liste,
    get hand() { return hand; },
    anzuenden(rest = BRENN_MIN) {
      if (hand) return null;
      hand = { rest, ort: null }; liste.push(hand); return hand;
    },
    /** Hand → Boden. */
    stecken(ort) {
      if (!hand) return null;
      hand.ort = ort.slice(); const f = hand; hand = null; return f;
    },
    /** Gesteckte Fackel (Index in liste) aufheben – nur möglich, wenn die Hand frei ist. */
    nehmen(i) {
      const f = liste[i];
      if (!f || !f.ort || hand) return null;
      f.ort = null; hand = f; return f;
    },
    entferne(f) { const i = liste.indexOf(f); if (i >= 0) liste.splice(i, 1); if (hand === f) hand = null; },
    /** Index der nächsten gesteckten Fackel im Umkreis r (oder −1). */
    naechste(p, r) {
      let best = -1, bd = r;
      liste.forEach((f, i) => { if (!f.ort) return; const d = abst(f.ort, p); if (d <= bd) { bd = d; best = i; } });
      return best;
    },
    /** Die n Fackeln mit Licht: Handfackel zuerst, dann die nächsten gesteckten. */
    mitLicht(p, n = MAX_LICHT) {
      const aus = liste.filter((f) => f.ort).sort((a, b) => abst(a.ort, p) - abst(b.ort, p));
      return (hand ? [hand] : []).concat(aus).slice(0, n);
    },
    zustand() { return liste.map((f) => ({ rest: Math.round(f.rest * 10) / 10, ort: f.ort, hand: f === hand })); },
    lade(z) {
      liste.length = 0; hand = null;
      for (const e of Array.isArray(z) ? z : []) {
        if (!(e?.rest > 0)) continue;
        const f = { rest: Math.min(BRENN_MIN, e.rest), ort: Array.isArray(e.ort) ? e.ort.slice(0, 3) : null };
        liste.push(f); if (e.hand && !hand && !f.ort) hand = f;
      }
    },
  };
}
