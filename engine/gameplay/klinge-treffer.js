/**
 * @modul    klinge-treffer
 * @zweck    Klinge als Segment Griff→Spitze, pro Bild in Unterschritten überstrichen (kein Tunneln) gegen Kapseln der Ziele; Ergebnis abprall | schnitt | abtrennung | stecken aus Wucht, Schneidenwinkel, Material und Rüstung – reine Logik
 * @api      pruefeSchwung(opts) -> ergebnis|null ; bewerteTreffer(opts) -> ergebnis ; createKlinge({ waffe, flachGrenze }) -> { setzePose(griff,spitze,schneide?), bewege(griff,spitze,schneide,dt,ziele) -> ergebnis|null, neuerSchwung(), steckt, herausziehen() -> bool, pose, waffe, zustand(), laden(z), dispose() } ; KLINGE_FLACH
 * @beispiel
 *   import { createKlinge } from '../../engine/gameplay/klinge-treffer.js';
 *   const klinge = createKlinge({ waffe: 'schwert' });
 *   klinge.neuerSchwung();                                       // bei jedem neuen Schlag: Ziele dürfen wieder getroffen werden
 *   const e = klinge.bewege(griff, spitze, schneide, dt, ziele);  // ziele = [{ id, kapseln:[{a,b,r,teil,material,ruestung?,abtrennbar?}], treffer(e) }]
 *   if (e?.art === 'abprall') schwung.umkehren(e.rueckstoss);
 * @tags     kampf, klinge, schwert, treffer, kapsel, sweep, abprall, schnitt, abtrennen, stecken, gameplay
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Vertrag (docs/plaene/SCHWARM-1812.md): ziel = { id, kapseln:[{ a:{x,y,z}, b:{x,y,z}, r, teil, material }], treffer(ergebnis) }
 * ergebnis = { art:'abprall'|'schnitt'|'abtrennung'|'stecken', punkt, normale, tiefe, teil, material, wucht, … }
 * Zusätzlich je Kapsel optional: ruestung ('metall'|'leder' – liegt über dem Teil), abtrennbar (false = nie abtrennen, z. B. Rumpf).
 * Zusätzlich im Ergebnis: ziel, kapsel (Index), zeit (0…1 im Schritt), anteil (0 = Griff … 1 = Spitze), geschwindigkeit, richtung,
 * qualitaet (Schnittgüte 0…1), rueckstoss (0…1, Abprall), bremse (0…1, Schwungverlust), ebene { punkt, normale } (Schnittebene),
 * partikel, funken, klang, ruestung (true = Rüstung getroffen), pose { griff, spitze } (Klingenlage beim Kontakt).
 */
import { KLINGE_WAFFEN, klingeMaterial } from './klinge-material.js';

/** Unter dieser Schnittgüte (Schneide quer zur Bewegung oder streifender Treffer) prallt die Klinge immer ab. */
export const KLINGE_FLACH = 0.4;

const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a, s) => v3(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.sqrt(dot(a, a));
const lerp3 = (a, b, t) => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const norm = (a, ersatz = v3(0, 1, 0)) => { const l = len(a); return l > 1e-9 ? mul(a, 1 / l) : { ...ersatz }; };
const kopie = (a) => v3(a.x, a.y, a.z);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Nächste Punkte zweier Strecken p1–q1 und p2–q2 (Ericson). → { s, t, c1, c2, d2 } */
function naechste(p1, q1, p2, q2) {
  const d1 = sub(q1, p1), d2 = sub(q2, p2), r = sub(p1, p2);
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  if (a <= 1e-12 && e <= 1e-12) { s = 0; t = 0; }
  else if (a <= 1e-12) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = dot(d1, r);
    if (e <= 1e-12) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = dot(d1, d2), nenner = a * e - b * b;
      s = nenner > 1e-12 ? clamp((b * f - c * e) / nenner, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const c1 = add(p1, mul(d1, s)), c2 = add(p2, mul(d2, t));
  const d = sub(c1, c2);
  return { s, t, c1, c2, d2: dot(d, d) };
}

/**
 * Einen Kontakt bewerten. opts: { geschwindigkeit {x,y,z} (am Kontaktpunkt, m/s), normale (Oberfläche, nach außen),
 * schneide? (Richtung, in die die Schneide zeigt; fehlt = ideal ausgerichtet), klingenRichtung? (Griff→Spitze), kapsel, waffe, flachGrenze }.
 */
export function bewerteTreffer({ geschwindigkeit, normale, schneide = null, klingenRichtung = null, kapsel, waffe = KLINGE_WAFFEN.schwert, flachGrenze = KLINGE_FLACH }) {
  const tempo = len(geschwindigkeit);
  const richtung = norm(geschwindigkeit, mul(normale, -1));
  const einfall = clamp(-dot(richtung, normale), 0, 1);                 // 1 = frontal, 0 = streift
  const kante = schneide ? Math.abs(dot(richtung, norm(schneide))) : 1;  // 1 = Schneide voran, 0 = flache Seite voran
  const qualitaet = kante * Math.sqrt(einfall);
  const wucht = tempo * (waffe.masse ?? 1);
  let eff = wucht * qualitaet * (waffe.schaerfe ?? 1);
  const mat = klingeMaterial(kapsel.material);
  const panzer = kapsel.ruestung ? klingeMaterial(kapsel.ruestung) : null;
  const schicht = panzer || mat;
  const basis = { tiefe: 0, teil: kapsel.teil ?? null, material: kapsel.ruestung || kapsel.material, wucht, geschwindigkeit: tempo, richtung, qualitaet,
    ruestung: !!panzer, partikel: schicht.partikel, funken: schicht.funken, klang: schicht.klang };

  if (!schicht.schneidbar || qualitaet < flachGrenze || eff < schicht.widerstand) {
    // Abprall: harte Schicht wirft stark zurück; weiche Schicht (Stroh, flach getroffen) schluckt den Schwung fast ganz.
    return { ...basis, art: 'abprall', rueckstoss: schicht.abprall * (0.6 + 0.4 * Math.min(1, einfall + 0.3)), bremse: 1 };
  }
  if (panzer) eff -= panzer.widerstand * 0.5;                          // Lederschicht kostet Wucht, schützt aber nicht ganz
  const r = Math.max(0.005, kapsel.r);
  const schwelle = mat.abtrennen * (r / 0.06);                          // dicke Teile brauchen mehr
  const darfAb = kapsel.abtrennbar !== false && !panzer;
  const durch = { ...basis, material: kapsel.material, partikel: mat.partikel, funken: mat.funken, klang: mat.klang };
  if (darfAb && eff >= schwelle) return { ...durch, art: 'abtrennung', tiefe: 2 * r, rueckstoss: 0, bremse: mat.bremse * 0.4 };
  const anteil = Number.isFinite(schwelle) ? clamp((eff - mat.widerstand) / Math.max(1e-6, schwelle - mat.widerstand), 0.1, 0.95) : 0.3;
  const tiefe = anteil * 2 * r * 0.7;
  if (mat.stecken) return { ...durch, art: 'stecken', tiefe, rueckstoss: 0, bremse: 1 };
  return { ...durch, art: 'schnitt', tiefe, rueckstoss: 0, bremse: clamp(mat.bremse * (1 - 0.4 * anteil), 0, 1) };
}

/**
 * Klinge von Pose 0 nach Pose 1 überstreichen (Unterschritte, so dass sich auch die Spitze nie weiter als ~¾ Kapselradius bewegt).
 * opts: { griff0, spitze0, griff1, spitze1, schneide0?, schneide1?, dt, ziele, waffe?, ausnahmen? (Set 'zielId:index'), unterschritte?, flachGrenze? }
 * → erstes Ergebnis (früheste Zeit, bei Gleichstand tiefster Kontakt) oder null.
 */
export function pruefeSchwung({ griff0, spitze0, griff1, spitze1, schneide0 = null, schneide1 = null, dt, ziele, waffe = KLINGE_WAFFEN.schwert,
  ausnahmen = null, unterschritte = 0, flachGrenze = KLINGE_FLACH }) {
  if (!ziele?.length || !(dt > 0)) return null;
  let minR = Infinity;
  for (const z of ziele) for (const k of z.kapseln || []) minR = Math.min(minR, k.r);
  if (!Number.isFinite(minR)) return null;
  const weg = Math.max(len(sub(spitze1, spitze0)), len(sub(griff1, griff0)));
  const n = unterschritte > 0 ? unterschritte : clamp(Math.ceil(weg / Math.max(0.01, minR * 0.75)), 1, 96);
  const vG = mul(sub(griff1, griff0), 1 / dt), vS = mul(sub(spitze1, spitze0), 1 / dt);
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const g = lerp3(griff0, griff1, t), s = lerp3(spitze0, spitze1, t);
    let best = null;
    for (const z of ziele) {
      const ks = z.kapseln || [];
      for (let k = 0; k < ks.length; k++) {
        const kap = ks[k];
        if (ausnahmen?.has(`${z.id}:${k}`)) continue;
        const nx = naechste(g, s, kap.a, kap.b);
        if (nx.d2 >= kap.r * kap.r) continue;
        const tief = kap.r - Math.sqrt(nx.d2);
        if (!best || tief > best.tief) best = { z, k, kap, nx, tief };
      }
    }
    if (!best) continue;
    const { z, k, kap, nx } = best;
    const u = nx.s;
    const vel = lerp3(vG, vS, u);
    const achse = norm(sub(kap.b, kap.a));
    let normale = sub(nx.c1, nx.c2);
    if (len(normale) < 1e-6) {                                            // Klinge genau auf der Achse: gegen die Bewegung, quer zur Achse
      const gegen = mul(norm(vel), -1);
      normale = sub(gegen, mul(achse, dot(gegen, achse)));
    }
    normale = norm(normale);
    const punkt = add(nx.c2, mul(normale, kap.r));
    const schneide = schneide0 && schneide1 ? norm(lerp3(schneide0, schneide1, t)) : (schneide1 || schneide0);
    const klingenRichtung = norm(sub(s, g));
    const e = bewerteTreffer({ geschwindigkeit: vel, normale, schneide, klingenRichtung, kapsel: kap, waffe, flachGrenze });
    const vorher = (i - 1) / n;                                           // letzte Lage ohne Eindringen
    const halt = e.art === 'abprall' || e.art === 'stecken';
    const tp = halt ? vorher : t;
    e.ziel = z.id; e.kapsel = k; e.zeit = t; e.anteil = u;
    e.punkt = punkt; e.normale = normale;
    e.ebene = { punkt: kopie(nx.c1), normale: norm(cross(klingenRichtung, e.richtung), achse) };
    e.pose = { griff: lerp3(griff0, griff1, tp), spitze: lerp3(spitze0, spitze1, tp) };
    if (e.art === 'stecken') {                                            // so tief hinein, wie geschnitten wurde
      const rein = mul(e.richtung, e.tiefe);
      e.pose = { griff: add(lerp3(griff0, griff1, t), rein), spitze: add(lerp3(spitze0, spitze1, t), rein) };
    }
    return e;
  }
  return null;
}

/** Klinge mit Gedächtnis: letzte Pose, getroffene Kapseln je Schwung, Steckenbleiben. */
export function createKlinge({ waffe = 'schwert', flachGrenze = KLINGE_FLACH } = {}) {
  const w = typeof waffe === 'string' ? (KLINGE_WAFFEN[waffe] || KLINGE_WAFFEN.schwert) : { ...KLINGE_WAFFEN.schwert, ...waffe };
  let pose = null;          // { griff, spitze, schneide }
  let steckt = null;        // { ziel, kapsel, punkt }
  const ausnahmen = new Set();

  function setzePose(griff, spitze, schneide = null) {
    pose = { griff: kopie(griff), spitze: kopie(spitze), schneide: schneide ? kopie(schneide) : null };
  }

  function bewege(griff, spitze, schneide, dt, ziele) {
    if (steckt) return null;
    if (!pose) { setzePose(griff, spitze, schneide); return null; }
    const e = pruefeSchwung({ griff0: pose.griff, spitze0: pose.spitze, griff1: griff, spitze1: spitze,
      schneide0: pose.schneide, schneide1: schneide, dt, ziele, waffe: w, ausnahmen, flachGrenze });
    if (!e) { setzePose(griff, spitze, schneide); return null; }
    ausnahmen.add(`${e.ziel}:${e.kapsel}`);
    setzePose(e.pose.griff, e.pose.spitze, schneide);
    if (e.art === 'stecken') steckt = { ziel: e.ziel, kapsel: e.kapsel, punkt: kopie(e.punkt) };
    const ziel = ziele.find((z) => z.id === e.ziel);
    if (ziel && typeof ziel.treffer === 'function') ziel.treffer(e);
    return e;
  }

  return {
    setzePose,
    bewege,
    neuerSchwung() { ausnahmen.clear(); },
    get steckt() { return steckt; },
    herausziehen() { if (!steckt) return false; steckt = null; ausnahmen.clear(); return true; },
    get pose() { return pose; },
    waffe: w,
    zustand() { return { pose: pose && JSON.parse(JSON.stringify(pose)), steckt: steckt && { ...steckt, punkt: kopie(steckt.punkt) }, ausnahmen: [...ausnahmen] }; },
    laden(z) {
      pose = z?.pose ? JSON.parse(JSON.stringify(z.pose)) : null;
      steckt = z?.steckt ? { ...z.steckt, punkt: kopie(z.steckt.punkt) } : null;
      ausnahmen.clear(); for (const a of z?.ausnahmen || []) ausnahmen.add(a);
    },
    dispose() { pose = null; steckt = null; ausnahmen.clear(); },
  };
}
