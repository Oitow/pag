/**
 * @modul    zerstoerung
 * @zweck    Grobe Zerstörung von Bauplan-Gebäuden: Lebenspunkte je Teil nach Stil, Treffer mit Abstandsabfall, Einsturz-Kaskade in höchstens 3 Wellen (reine Logik)
 * @api      createZerstoerung({ plan, lp? }) -> { trefferAn(punkt, radius, schaden, { art, mitte(id) }) -> { kaputt, wellen }, zustand() -> { kaputt, lp }, laden(z), kaputt, dispose() } ; LP_STIL
 * @beispiel
 *   import { createZerstoerung } from '../../engine/gameplay/zerstoerung.js';
 *   const z = createZerstoerung({ plan });
 *   const r = z.trefferAn({ x: 0, y: 2, z: 0 }, 4, 400, { art: 'meteor', mitte: id => geb.teilMitte(id) });
 *   for (const welle of r.wellen) { ... geb.bruchstuecke(id) ...; geb.setzeKaputt(welle); }
 * @tags     zerstoerung, schaden, einsturz, gebaeude, bauplan, gameplay
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { einsturz, stuetzGraph } from '../world/bauplan.js';

/** Lebenspunkte je Teil nach Stil (Fundament nie kaputt). */
export const LP_STIL = Object.freeze({ holz: 60, fachwerk: 100, stein: 200 });
const MAX_WELLEN = 3;
const LP_ZUSATZ = { requisit: 40, treppe: 60 };

export function createZerstoerung({ plan, lp = {} } = {}) {
  const basis = LP_STIL[plan.stil] ?? 100;
  const feuerBonus = plan.stil === 'holz' || plan.stil === 'fachwerk';
  const teile = new Map(plan.teile.map(p => [p.id, p]));
  const von = stuetzGraph(plan);
  const rest = new Map(Object.entries(lp).map(([k, v]) => [Number(k), v]));
  const weg = new Set(plan.kaputt ?? []);

  const maxLp = p => LP_ZUSATZ[p.typ] ?? basis;

  /** Einsturz-Ids in Wellen sortieren: Abstand (im Stützgraph) zu den bereits fehlenden Teilen. */
  function wellenBilden(faller, ausloeser) {
    const offen = new Set(faller), stufen = [];
    let front = new Set(ausloeser);
    while (offen.size && stufen.length < MAX_WELLEN - 1) {
      const naechste = [...offen].filter(id => (von.get(id) ?? []).some(u => front.has(u))).sort((a, b) => a - b);
      if (!naechste.length) break;
      stufen.push(naechste);
      for (const id of naechste) { offen.delete(id); front.add(id); }
    }
    if (offen.size) stufen.push([...offen].sort((a, b) => a - b));
    return stufen;
  }

  return {
    get kaputt() { return [...weg].sort((a, b) => a - b); },
    trefferAn(punkt, radius, schaden, { art = 'meteor', mitte } = {}) {
      const getroffen = [];
      for (const p of plan.teile) {
        if (p.typ === 'fundament' || weg.has(p.id)) continue;
        const m = mitte?.(p.id) ?? p;
        const d = Math.hypot(m.x - punkt.x, m.y - punkt.y, m.z - punkt.z);
        if (d >= radius) continue;
        let s = schaden * (1 - d / radius);
        if (art === 'feuer' && feuerBonus) s *= 1.5;
        const l = (rest.get(p.id) ?? maxLp(p)) - s;
        if (l <= 0) { rest.delete(p.id); getroffen.push(p.id); } else rest.set(p.id, l);
      }
      getroffen.sort((a, b) => a - b);
      if (!getroffen.length) return { kaputt: [], wellen: [] };
      for (const id of getroffen) weg.add(id);
      const faller = einsturz(plan, [...weg]);
      for (const id of faller) { weg.add(id); rest.delete(id); }
      const wellen = [getroffen, ...wellenBilden(faller, getroffen)];
      return { kaputt: wellen.flat(), wellen };
    },
    zustand() { return { kaputt: this.kaputt, lp: Object.fromEntries([...rest].sort((a, b) => a[0] - b[0])) }; },
    laden(z) {
      weg.clear(); rest.clear();
      for (const id of z?.kaputt ?? []) if (teile.has(id) && teile.get(id).typ !== 'fundament') weg.add(id);
      for (const [k, v] of Object.entries(z?.lp ?? {})) rest.set(Number(k), v);
    },
    dispose() { weg.clear(); rest.clear(); },
  };
}
