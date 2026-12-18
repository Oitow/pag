/**
 * @modul    runen-welt
 * @zweck    Wie ein Runen-Zauber die Welt verändert – nur über eine Simulations-Schnittstelle (Vertrag Physik-Kern): Feuer verdampft Wasser und taut Eis, Frost friert Wasser zu, Erde hebt Wälle/Krater aus Sand, Luft verweht Sand, treibt Wasser und facht Feuer an, Wasser füllt und löscht; Reaktionen kommen aus der element-reaktionen-Tabelle
 * @api      weltZustand(sim, x, z) -> 'gefroren'|'brennend'|'nass'|null ; weltReaktion(element, zustand) -> reaktion|null ; wirkeAufWelt(sim, werte, x, z, { radius, anteil, richtung, y, form }) -> ereignisse[] ; erdwall(sim, a, b, liter, { breite }) -> { liter, ereignisse }
 * @beispiel
 *   import { wirkeAufWelt } from '../../engine/gameplay/runen-welt.js';
 *   const ev = wirkeAufWelt(simulation, berechne({ form:'kugel', element:'feuer', verstaerker:[] }), 3, -2, { radius: 2.4 });
 *   // ev: [{ art:'reaktion', name:'verdampfen', x, z, menge, farbe }, { art:'welt', was:'dampf', x, z, menge }]
 * @tags     zauber, rune, physik, wasser, sand, feuer, eis, wind, simulation, reaktion, welt
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * simulation (Pflicht): wasserHinzu(x,z,liter), wasserEntziehen(x,z,radius,liter) -> liter, abtragen(x,z,radius,liter) -> liter,
 *   auftragen(x,z,radius,liter), impuls(x,y,z,r,kraft), entzuenden(x,z,r).
 * Optional (fehlt es, entfällt nur diese Wirkung): frieren(x,z,r) -> m², tauen(x,z,r) -> m², loeschen(x,z,r), tiefeAn(x,z) -> m,
 *   eisAn(x,z) -> m, brenntAn(x,z) -> bool. Wunsch an den Physik-Kern: frieren/tauen/eisAn/brenntAn.
 * Ereignis = { art:'welt', was:'wasser'|'dampf'|'eis'|'getaut'|'sand'|'krater'|'wall'|'verweht'|'brand'|'stoss'|'kalt', x, z, menge, element }
 *          | { art:'reaktion', name, text, x, z, farbe, folge }.
 */
import { REAKTIONEN, normElement } from './element-reaktionen.js';

/** Was liegt an (x,z)? Eis vor Feuer vor Wasser. */
export function weltZustand(sim, x, z) {
  if ((sim.eisAn?.(x, z) ?? 0) > 0.02) return 'gefroren';
  if (sim.brenntAn?.(x, z)) return 'brennend';
  if ((sim.tiefeAn?.(x, z) ?? 0) > 0.03) return 'nass';
  return null;
}

export function weltReaktion(element, zustand) {
  const el = normElement(element);
  if (!zustand || !el) return null;
  return REAKTIONEN.find((r) => r.braucht === zustand && r.element === el) || null;
}

const reaktionEv = (r, x, z, menge = 0) => ({ art: 'reaktion', name: r.name, text: r.text, x, z, farbe: r.farbe, folge: r.folge || null, menge });

/** Wasser gleichmäßiger verteilen: Mitte + Ring (wasserHinzu hat im Vertrag keinen Radius). */
function giesse(sim, x, z, r, liter) {
  if (r < 1) { sim.wasserHinzu(x, z, liter); return; }
  sim.wasserHinzu(x, z, liter * 0.4);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; sim.wasserHinzu(x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6, liter * 0.1); }
}

/** Erdwall von a nach b: Sand neben der Linie abtragen (Gräben), die volle Menge auf der Linie auftragen (Rest entsteht aus Magie). */
export function erdwall(sim, a, b, liter, { breite = 1.2 } = {}) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1, nx = -dz / len, nz = dx / len;
  const n = Math.max(2, Math.round(len / 0.7)), je = liter / n;
  let summe = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a.x + dx * t, z = a.z + dz * t;
    sim.abtragen(x + nx * breite * 1.3, z + nz * breite * 1.3, breite * 0.8, je * 0.4);
    sim.abtragen(x - nx * breite * 1.3, z - nz * breite * 1.3, breite * 0.8, je * 0.4);
    const auf = je;                                      // was die Gräben nicht hergeben, ruft die Rune herbei
    sim.auftragen(x, z, breite * 0.75, auf);
    summe += auf;
  }
  return { liter: summe, ereignisse: [{ art: 'welt', was: 'wall', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, menge: summe, element: 'erde' }] };
}

/**
 * Ein Zauber (werte aus berechne) wirkt bei (x,z) mit radius auf die Welt. anteil = Bruchteil der Weltstärke (Welle/Strahl/Takte teilen auf).
 * richtung {x,z} = Flugrichtung (Wind, Erdwelle schieben in diese Richtung). form überschreibt werte.art (z. B. 'krater').
 */
export function wirkeAufWelt(sim, werte, x, z, { radius = werte.radius, anteil = 1, richtung = { x: 0, z: -1 }, y = 0, form = werte.art } = {}) {
  const ev = [], w = werte.welt, el = werte.element, r = Math.max(0.3, radius);
  const zustand = weltZustand(sim, x, z), re = weltReaktion(el, zustand);
  const mehr = re ? (werte.reaktionFaktor ?? 1) : 1;
  const welt = (was, menge) => ev.push({ art: 'welt', was, x, z, menge, element: el });

  if (el === 'feuer') {
    if (zustand === 'gefroren' && sim.tauen) { const m = sim.tauen(x, z, r * mehr); if (re) ev.push(reaktionEv(re, x, z, m)); welt('getaut', m); }
    const weg = sim.wasserEntziehen(x, z, r, (w.verdampfen || 0) * anteil * mehr);
    if (weg > 1) {
      const rd = weltReaktion('feuer', 'nass');
      if (rd && zustand !== 'gefroren') ev.push(reaktionEv(rd, x, z, weg));
      welt('dampf', weg);
    } else if (zustand !== 'gefroren') { sim.entzuenden(x, z, r * 0.8); welt('brand', r); }
  } else if (el === 'wasser') {
    if (zustand === 'brennend') { sim.loeschen?.(x, z, r * 1.2 * mehr); if (re) ev.push(reaktionEv(re, x, z)); welt('dampf', 0); }
    const l = (w.wasser || 0) * anteil;
    giesse(sim, x, z, r, l);
    welt('wasser', l);
  } else if (el === 'erde') {
    if (re) ev.push(reaktionEv(re, x, z));
    const l = (w.sand || 0) * anteil;
    if (form === 'welle' || form === 'strahl') {          // schiebt Sand vor sich her
      const g = sim.abtragen(x, z, r * 0.8, l * 0.6);
      sim.auftragen(x + richtung.x * r * 0.9, z + richtung.z * r * 0.9, r * 0.7, Math.max(g, l * 0.25));
      welt('sand', g);
    } else if (form === 'aura') {
      sim.auftragen(x, z, r * 0.5, l * 0.3); welt('sand', l * 0.3);
    } else {                                              // Einschlag: Krater mit Rand
      const g = sim.abtragen(x, z, r * 0.55, l * 0.5);
      const rand = Math.max(g, l * 0.35) / 6;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; sim.auftragen(x + Math.cos(a) * r * 0.85, z + Math.sin(a) * r * 0.85, r * 0.45, rand); }
      welt('krater', g);
    }
  } else if (el === 'luft') {
    sim.impuls(x, y, z, r * 1.4, (w.impuls || 0) * Math.sqrt(anteil) * 2);
    welt('stoss', w.impuls * anteil);
    if (zustand === 'brennend') { sim.entzuenden(x, z, r * 1.8 * mehr); if (re) ev.push(reaktionEv(re, x, z)); }
    const g = sim.abtragen(x, z, r, (w.verwehen || 0) * anteil);
    if (g > 0.5) { sim.auftragen(x + richtung.x * r * 1.7, z + richtung.z * r * 1.7, r * 1.3, g); welt('verweht', g); }
    if (zustand === 'nass') {                             // Wind treibt Wasser vor sich her
      const wl = sim.wasserEntziehen(x, z, r, 30 * anteil);
      if (wl > 0) sim.wasserHinzu(x + richtung.x * r * 1.2, z + richtung.z * r * 1.2, wl);
    }
  } else if (el === 'frost') {
    if (zustand === 'brennend') sim.loeschen?.(x, z, r);
    const m = sim.frieren ? sim.frieren(x, z, r * mehr) : 0;     // friert jedes nasse Feld im Umkreis, auch am Rand
    if (m > 0) { ev.push(reaktionEv(weltReaktion('frost', 'nass'), x, z, m)); welt('eis', m); }
    else welt('kalt', r);
  }
  return ev;
}
