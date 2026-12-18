/**
 * @modul    runen-wirkung
 * @zweck    Lässt Runen-Zauber ablaufen: Aufladen, Verzögerungs-Rune, Bolzen/Kugel im Flug (Rückprall zum nächsten Ziel), Welle als laufende Front, gehaltener Strahl, Wand, mitwandernde Aura; trifft Ziele über Kapseln (Ziel-Schnittstelle) mit Material- und Reaktions-Faktor (element-reaktionen) und verändert die Welt über runen-welt – meldet alles als Ereignisse für Bild und Ton
 * @api      createRunenWirkung({ simulation, reaktionen, ziele, takt }) -> { wirke(werte, { von, nach }) -> id, halte(id, nach), update(dt) -> ereignisse[], aktive, reaktionen, leeren(), dispose() } ; abstandZuKapsel(p, kapsel) -> m
 * @beispiel
 *   import { berechne } from '../../engine/gameplay/runen-zauber.js';
 *   import { createRunenWirkung } from '../../engine/gameplay/runen-wirkung.js';
 *   const rw = createRunenWirkung({ simulation, ziele: () => meineZiele });   // ziel = { id, kapseln:[{a,b,r,teil,material}], treffer(e) }
 *   rw.wirke(berechne({ form:'welle', element:'frost', verstaerker:[] }), { von: spieler, nach: punkt });
 *   for (const e of rw.update(dt)) effekte.zeige(e);   // e.art: 'geschoss'|'aufschlag'|'welle'|'strahl'|'wand'|'aura'|'rune'|'ladung'|'treffer'|'reaktion'|'welt'
 * @tags     zauber, rune, magie, geschoss, welle, strahl, wand, aura, treffer, kapsel, reaktion, physik
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Treffer an ziel.treffer: { art:'zauber', element, schaden, punkt, normale, teil, material, wucht, richtung, reaktion, zustaende, dot }.
 * von darf ein lebendes Objekt sein (Aura wandert mit). Zufall gibt es nicht: gleiche Eingaben → gleiche Ereignisse.
 */
import { createElementReaktionen, ZUSTAENDE } from './element-reaktionen.js';
import { RUNEN_ELEMENTE } from './runen-zauber.js';
import { wirkeAufWelt, weltZustand, erdwall } from './runen-welt.js';

/** Abstand Punkt → Kapsel-Oberfläche (negativ = innen). */
export function abstandZuKapsel(p, k) {
  const ax = k.b.x - k.a.x, ay = k.b.y - k.a.y, az = k.b.z - k.a.z, l2 = ax * ax + ay * ay + az * az || 1e-9;
  const t = Math.max(0, Math.min(1, ((p.x - k.a.x) * ax + (p.y - k.a.y) * ay + (p.z - k.a.z) * az) / l2));
  return Math.hypot(p.x - k.a.x - ax * t, p.y - k.a.y - ay * t, p.z - k.a.z - az * t) - k.r;
}
const naechsteKapsel = (z, p) => { let best = null, d = Infinity; for (const k of z.kapseln) { const a = abstandZuKapsel(p, k); if (a < d) { d = a; best = k; } } return { k: best, d }; };
const mitte = (k) => ({ x: (k.a.x + k.b.x) / 2, y: (k.a.y + k.b.y) / 2, z: (k.a.z + k.b.z) / 2 });
const kopie = (p) => ({ x: p.x, y: p.y ?? 0, z: p.z });

export function createRunenWirkung({ simulation, reaktionen = createElementReaktionen(), ziele = () => [], takt = 0.25 } = {}) {
  const sim = simulation, er = reaktionen, zielListe = typeof ziele === 'function' ? ziele : () => ziele;
  let laeufer = [], naechste = 1, ev = [];
  const boden = (x, z, sonst) => sim.bodenHoehe?.(x, z) ?? sonst;

  function schlage(ziel, k, w, punkt, anteil, richtung = null) {
    if (weltZustand(sim, punkt.x, punkt.z) === 'nass' && !er.hat(ziel.id, 'gefroren')) er.setze(ziel.id, 'nass', 2);
    const res = er.treffer(ziel.id, w.element, { x: punkt.x, z: punkt.z, menge: w.schaden * anteil });
    if (w.zustandDauer > 1) for (const n of res.neu) er.setze(ziel.id, n, (ZUSTAENDE[n]?.dauer ?? 4) * w.zustandDauer);
    const mat = k.material || 'fleisch';
    const schaden = res.menge * (RUNEN_ELEMENTE[w.element].material[mat] ?? 1) * (res.reaktion ? w.reaktionFaktor : 1);
    const e = { art: 'zauber', element: w.element, schaden, punkt: kopie(punkt), normale: { x: 0, y: 1, z: 0 }, teil: k.teil, material: mat,
      wucht: w.stoss * Math.min(1, anteil), richtung, reaktion: res.reaktion?.name || null, zustaende: res.neu, dot: false };
    ziel.treffer?.(e);
    ev.push({ ...e, art: 'treffer', zielId: ziel.id });
    if (res.reaktion) {
      ev.push({ art: 'reaktion', name: res.reaktion.name, text: res.reaktion.text, x: punkt.x, z: punkt.z, y: punkt.y, farbe: res.reaktion.farbe, folge: res.reaktion.folge || null });
      for (const f of res.folgen) if (f.art === 'flaeche') for (const z2 of zielListe()) {    // Schock, Feuersturm: Nachbarn mit
        if (z2 === ziel) continue;
        const n = naechsteKapsel(z2, punkt);
        if (n.k && n.d < f.radius) z2.treffer?.({ ...e, element: f.element, schaden: schaden * f.faktor, punkt: mitte(n.k), teil: n.k.teil, material: n.k.material, reaktion: res.reaktion.name, folge: true });
      }
    }
  }

  /** Alle Ziele mit Kapsel im Radius um p. getroffen (Set) verhindert Mehrfachtreffer einer Welle. */
  function flaeche(w, p, r, anteil, getroffen = null, richtung = null) {
    for (const z of zielListe()) {
      if (getroffen?.has(z.id)) continue;
      const n = naechsteKapsel(z, p);
      if (n.k && n.d <= r) { getroffen?.add(z.id); schlage(z, n.k, w, mitte(n.k), anteil, richtung); }
    }
  }
  const welt = (w, x, z, o) => { for (const e of wirkeAufWelt(sim, w, x, z, o)) ev.push(e); };

  function aufschlag(l, p) {
    const w = l.w;
    ev.push({ art: 'aufschlag', id: l.id, x: p.x, y: p.y, z: p.z, radius: w.radius, element: w.element, farbe: w.farbe, form: w.form });
    welt(w, p.x, p.z, { radius: w.radius, richtung: l.dir, y: p.y, form: w.art === 'geschoss' ? 'krater' : w.art });
    flaeche(w, p, w.radius, 1, l.getroffen, l.dir);
  }

  function starte(l) {
    const w = l.w;
    if (w.art === 'geschoss') Object.assign(l, { pos: kopie(l.von), gelaufen: 0 });
    else if (w.art === 'kugel') Object.assign(l, { t: 0, T: Math.max(0.45, l.weite / w.tempo), bogen: Math.max(1.5, l.weite * 0.28) });
    else if (w.art === 'welle') Object.assign(l, { front: 0, schritt: 0, schritte: Math.ceil(w.reichweite / 1.2) });
    else {
      Object.assign(l, { rest: w.dauer, takt: 0 });
      if (w.art === 'wand') {
        const nx = -l.dir.z, nz = l.dir.x, h = w.laenge / 2;
        l.a = { x: l.nach.x - nx * h, y: l.nach.y, z: l.nach.z - nz * h }; l.b = { x: l.nach.x + nx * h, y: l.nach.y, z: l.nach.z + nz * h };
        if (w.element === 'erde') for (const e of erdwall(sim, l.a, l.b, w.welt.sand || 0, { breite: w.radius * 1.4 }).ereignisse) ev.push(e);
        if (w.element === 'frost') for (let i = 0; i <= 4; i++) welt(w, l.a.x + (l.b.x - l.a.x) * i / 4, l.a.z + (l.b.z - l.a.z) * i / 4, { radius: w.radius * 1.6, anteil: 0.25 });
      }
    }
    l.phase = 'lauf';
  }

  function wirke(w, { von, nach }) {
    const gruppe = 'z' + naechste;
    const dx = nach.x - von.x, dz = nach.z - von.z, weite = Math.max(0.5, Math.min(Math.hypot(dx, dz), w.reichweite || 1e9));
    const basis = Math.atan2(dx, dz);
    for (let k = 0; k < w.anzahl; k++) {
      const wink = basis + (k - (w.anzahl - 1) / 2) * 0.24, dir = { x: Math.sin(wink), z: Math.cos(wink) };
      const ziel = { x: von.x + dir.x * weite, z: von.z + dir.z * weite };
      const genau = k === (w.anzahl - 1) / 2 && Math.abs(weite - Math.hypot(dx, dz)) < 0.01;   // mittlerer, nicht gekürzt
      ziel.y = genau ? (nach.y ?? 0) : boden(ziel.x, ziel.z, nach.y ?? 0);
      const vorRune = (w.art === 'welle' || w.art === 'wand') ? w.verzoegerung : 0;
      laeufer.push({ id: gruppe + '.' + k, gruppe, w, von: w.art === 'aura' ? von : { x: von.x, y: (von.y ?? 0) + 1.3, z: von.z },
        nach: ziel, dir, weite, phase: 'warten', warte: w.ladezeit + k * 0.12, lade: w.ladezeit, vorRune, spruenge: w.spruenge, getroffen: new Set() });
    }
    naechste++;
    return gruppe;
  }

  function halte(gruppe, nach) { for (const l of laeufer) if (l.gruppe === gruppe && l.w.art === 'strahl') { l.nach = kopie(nach); } }

  function update(dt) {
    ev = [];
    for (const l of laeufer) schritt(l, dt);
    laeufer = laeufer.filter((l) => l.phase !== 'ende');
    for (const t of er.update(dt)) {
      const z = zielListe().find((q) => q.id === t.id);
      const k = z?.kapseln[0];
      if (!k) continue;
      const e = { art: 'zauber', element: t.element, schaden: t.menge * (RUNEN_ELEMENTE.feuer.material[k.material] ?? 1), punkt: mitte(k), normale: { x: 0, y: 1, z: 0 },
        teil: k.teil, material: k.material, wucht: 0, richtung: null, reaktion: null, zustaende: [], dot: true };
      z.treffer?.(e); ev.push({ ...e, art: 'treffer', zielId: z.id });
    }
    return ev;
  }

  function schritt(l, dt) {
    const w = l.w;
    if (l.phase === 'warten') {
      l.warte -= dt;
      if (l.lade > 0 && l.warte > -dt) ev.push({ art: 'ladung', id: l.id, pos: kopie(l.von), farbe: w.farbe, element: w.element, t: Math.min(1, 1 - l.warte / l.lade) });
      if (l.warte <= 0) {
        if (l.vorRune > 0) { l.phase = 'rune'; l.runeRest = l.vorRune; l.runePos = w.art === 'welle' ? kopie(l.von) : kopie(l.nach); ev.push({ art: 'rune', id: l.id, pos: l.runePos, farbe: w.farbe, dauer: l.vorRune }); }
        else starte(l);
      }
      return;
    }
    if (l.phase === 'rune') {
      if ((l.runeRest -= dt) > 0) return;
      ev.push({ art: 'rune', id: l.id, pos: l.runePos, farbe: w.farbe, ende: true });
      if (l.dannAufschlag) { aufschlag(l, l.runePos); l.phase = 'ende'; } else starte(l);
      return;
    }
    if (w.art === 'geschoss' || w.art === 'kugel') return flug(l, dt);
    if (w.art === 'welle') {
      l.front = Math.min(w.reichweite, l.front + w.tempo * dt);
      const p = { x: l.von.x + l.dir.x * l.front, z: l.von.z + l.dir.z * l.front };
      p.y = boden(p.x, p.z, l.nach.y);
      ev.push({ art: 'welle', id: l.id, von: kopie(l.von), dir: l.dir, front: l.front, breite: w.radius, farbe: w.farbe, element: w.element, y: p.y });
      while (l.schritt < l.schritte && (l.schritt + 1) * 1.2 <= l.front + 1e-6) {
        l.schritt++;
        const q = { x: l.von.x + l.dir.x * l.schritt * 1.2, z: l.von.z + l.dir.z * l.schritt * 1.2 };
        q.y = boden(q.x, q.z, l.nach.y) + 0.8;
        welt(w, q.x, q.z, { radius: w.radius, anteil: 1 / l.schritte, richtung: l.dir, form: 'welle' });
        flaeche(w, q, w.radius, 1, l.getroffen, l.dir);
      }
      if (l.front >= w.reichweite) { l.phase = 'ende'; ev.push({ art: 'welle', id: l.id, ende: true }); }
      return;
    }
    // Strahl, Wand, Aura: Takte
    l.rest -= dt; l.takt -= dt;
    const zentrum = w.art === 'aura' ? kopie(l.von) : l.nach;
    if (w.art === 'strahl') ev.push({ art: 'strahl', id: l.id, von: kopie(l.von), nach: kopie(l.nach), farbe: w.farbe, element: w.element, breite: w.radius });
    if (w.art === 'wand') ev.push({ art: 'wand', id: l.id, a: l.a, b: l.b, hoehe: 2.4, dicke: w.radius, farbe: w.farbe, element: w.element, rest: l.rest, dauer: w.dauer });
    if (w.art === 'aura') ev.push({ art: 'aura', id: l.id, pos: zentrum, radius: w.radius, farbe: w.farbe, element: w.element, rest: l.rest });
    while (l.takt <= 0 && l.rest > -takt) {
      l.takt += takt;
      const anteil = takt / Math.max(takt, w.dauer);
      if (w.art === 'strahl') {
        welt(w, l.nach.x, l.nach.z, { radius: w.radius * 1.5, anteil, richtung: l.dir, form: 'strahl' });
        for (const z of zielListe()) {               // Ziele entlang des Strahls
          for (const k of z.kapseln) {
            const d = abstandZuKapsel(mitte(k), { a: l.von, b: l.nach, r: w.radius });
            if (d <= k.r) { schlage(z, k, w, mitte(k), takt, l.dir); break; }
          }
        }
      } else if (w.art === 'wand') {
        const n = 4;
        if (w.element !== 'erde' && w.element !== 'frost') for (let i = 0; i <= n; i++)
          welt(w, l.a.x + (l.b.x - l.a.x) * i / n, l.a.z + (l.b.z - l.a.z) * i / n, { radius: w.radius * 1.3, anteil: anteil / (n + 1), richtung: l.dir, form: 'wand' });
        for (const z of zielListe()) for (const k of z.kapseln) {
          if (abstandZuKapsel(mitte(k), { a: l.a, b: l.b, r: w.radius + 0.4 }) <= k.r) { schlage(z, k, w, mitte(k), takt, l.dir); break; }
        }
      } else {
        welt(w, zentrum.x, zentrum.z, { radius: w.radius, anteil, form: 'aura' });
        flaeche(w, { x: zentrum.x, y: zentrum.y + 1, z: zentrum.z }, w.radius, takt);
      }
    }
    if (l.rest <= 0) { l.phase = 'ende'; ev.push({ art: w.art, id: l.id, ende: true }); }
  }

  function flug(l, dt) {
    const w = l.w;
    let p;
    if (w.art === 'geschoss') {
      const d3 = { x: l.nach.x - l.pos.x, y: l.nach.y - l.pos.y, z: l.nach.z - l.pos.z }, rest = Math.hypot(d3.x, d3.y, d3.z) || 1e-9;
      const s = Math.min(rest, w.tempo * dt);
      p = l.pos = { x: l.pos.x + d3.x / rest * s, y: l.pos.y + d3.y / rest * s, z: l.pos.z + d3.z / rest * s };
      l.angekommen = s >= rest - 1e-6;
    } else {
      l.t = Math.min(1, l.t + dt / l.T);
      const t = l.t;
      p = l.pos = { x: l.von.x + (l.nach.x - l.von.x) * t, y: l.von.y + (l.nach.y - l.von.y) * t + 4 * l.bogen * t * (1 - t), z: l.von.z + (l.nach.z - l.von.z) * t };
      l.angekommen = t >= 1;
    }
    ev.push({ art: 'geschoss', id: l.id, pos: kopie(p), farbe: w.farbe, element: w.element, groesse: w.art === 'kugel' ? 0.45 + w.radius * 0.08 : 0.22 });
    let getroffen = null;
    for (const z of zielListe()) {
      if (l.getroffen.has(z.id)) continue;
      const n = naechsteKapsel(z, p);
      if (n.k && n.d <= 0.25) { getroffen = { z, k: n.k }; break; }
    }
    if (!getroffen && !l.angekommen) return;
    if (getroffen && w.art === 'geschoss') { l.getroffen.add(getroffen.z.id); schlage(getroffen.z, getroffen.k, w, p, 1, l.dir); ev.push({ art: 'aufschlag', id: l.id, x: p.x, y: p.y, z: p.z, radius: 0.4, element: w.element, farbe: w.farbe, form: w.form }); }
    else if (w.verzoegerung > 0 && !l.dannAufschlag) {
      ev.push({ art: 'geschoss', id: l.id, ende: true });
      const rp = { ...p, y: boden(p.x, p.z, p.y) };
      Object.assign(l, { phase: 'rune', runeRest: w.verzoegerung, runePos: rp, dannAufschlag: true });
      ev.push({ art: 'rune', id: l.id, pos: rp, farbe: w.farbe, dauer: w.verzoegerung });
      return;
    } else aufschlag(l, p);
    if (l.spruenge > 0) {                          // Rückprall: zum nächsten noch nicht getroffenen Ziel, sonst weiter geradeaus
      l.spruenge--;
      let best = null, bd = 9;
      for (const z of zielListe()) if (!l.getroffen.has(z.id)) { const m = mitte(z.kapseln[0]); const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; best = m; } }
      const nach = best || { x: p.x + l.dir.x * 6, z: p.z + l.dir.z * 6, y: boden(p.x + l.dir.x * 6, p.z + l.dir.z * 6, p.y) };
      Object.assign(l, { von: kopie(p), nach: kopie(nach), weite: Math.hypot(nach.x - p.x, nach.z - p.z) || 1, dannAufschlag: false });
      starte(l);
      return;
    }
    l.phase = 'ende';
    ev.push({ art: 'geschoss', id: l.id, ende: true });
  }

  return {
    wirke, halte, update, reaktionen: er,
    get aktive() { return laeufer.length; },
    leeren() { laeufer = []; er.leeren(); },
    dispose() { laeufer = []; },
  };
}
