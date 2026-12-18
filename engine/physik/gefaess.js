/**
 * @modul    gefaess
 * @zweck    Offenes Gefäß (Eimer, Kegelstumpf) mit Wasser und Sand in Litern: Kippen gießt erst über die Randkante aus (Überfallformel), Eintauchen schöpft, Wasser schwappt etwas nach
 * @api      createGefaess({radiusOben,radiusUnten,hoehe,raster,poren,maxRate}) -> {wasser,sand,kippung,kapazitaet,ausflussRate(),randPunkt(),schoepfen(eintauchTiefe,verfuegbar,dt),nimm(liter,art),schritt(dt,{lage}),oberflaeche(),randHoehe(),sandHoeheLokal(),schwapp,dispose()}
 * @beispiel
 *   import { createGefaess } from '../../engine/physik/gefaess.js';
 *   const eimer = createGefaess({ radiusOben: 0.14, radiusUnten: 0.11, hoehe: 0.17 });   // ≈ 8 l
 *   eimer.wasser = 6;
 *   eimer.kippung = 1.2;                                   // rad, um die lokale x-Achse, Ausguss Richtung +z
 *   const { ausWasser, tempo } = eimer.schritt(1 / 60);   // Liter in diesem Schritt + Strahlgeschwindigkeit
 * @tags     physik, wasser, eimer, gefaess, giessen, schoepfen, sand
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Lokales System: Ursprung Bodenmitte, +y zur Öffnung. Kippung dreht um +x, der Rand bei +z senkt sich:
 * Weltlage eines Punkts relativ zum Boden y' = y·cos − z·sin. Der Innenraum ist ein grobes Punktgitter
 * (~600 Punkte) mit linearer Rampe je Punkt, so ist „Volumen unter einer waagerechten Ebene“ stetig und billig.
 * Sand liegt unten (lokal), Wasser füllt dort nur die Poren. Q = 0,41·b·√(2g)·h^1,5 (b = benetzte Randlänge), höchstens maxRate.
 * Schwappen: ein gedämpfter Schwinger auf den Wasserspiegel-Winkel (schwapptank ist für aufrechte Tanks gedacht).
 */
import { clamp, numOr } from '../core/math.js';

const G = 9.81, SQ2G = Math.sqrt(2 * G);

export function createGefaess(opts = {}) {
  const rO = numOr(opts.radiusOben, 0.14), rU = numOr(opts.radiusUnten, 0.11), H = numOr(opts.hoehe, 0.17);
  const poren = numOr(opts.poren, 0.3), maxRate = numOr(opts.maxRate, 8);   // l/s: Öffnung begrenzt den Schwall
  const vonY = y => (Math.PI * y / 3) * (rU * rU + rU * (rU + (rO - rU) * y / H) + (rU + (rO - rU) * y / H) ** 2);
  const kapazitaet = vonY(H) * 1000;

  // Punktgitter des Innenraums, nach lokaler Höhe sortiert (Sand füllt von unten).
  const teil = Math.max(6, numOr(opts.raster, 12)), schritt0 = 2 * rO / teil;
  const roh = [];
  for (let y = schritt0 / 2; y < H; y += schritt0)
    for (let x = -rO + schritt0 / 2; x < rO; x += schritt0)
      for (let z = -rO + schritt0 / 2; z < rO; z += schritt0)
        if (Math.hypot(x, z) < rU + (rO - rU) * y / H) roh.push([y, z]);
  roh.sort((a, b) => a[0] - b[0]);
  const m = roh.length, py = new Float64Array(m), pz = new Float64Array(m), w = new Float64Array(m), kum = new Float64Array(m);
  const w0 = kapazitaet / m;
  for (let i = 0; i < m; i++) { py[i] = roh[i][0]; pz[i] = roh[i][1]; w[i] = w0; kum[i] = (i + 1) * w0; }

  let letzteKippung = 0, kippTempo = 0, ausRate = 0, spiegel = 0, letzteSpiegelNeigung = 0;
  const api = { wasser: 0, sand: 0, kippung: 0, kapazitaet, schwapp: 0, schwappTempo: 0 };

  function sandGrenze() {
    const s = clamp(api.sand, 0, kapazitaet);
    let lo = 0, hi = m;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (kum[mid] <= s) lo = mid + 1; else hi = mid; }
    return lo;
  }

  // Wasser-Platz (Liter) unterhalb der Ebene y' = s bei Winkel th. Sandpunkte zählen nur mit den Poren.
  function platzUnter(s, th, grenze) {
    const c = Math.cos(th), si = Math.sin(th), halb = 0.5 * schritt0 * (Math.abs(c) + Math.abs(si));
    let v = 0;
    for (let i = 0; i < m; i++) {
      const t = (s - (py[i] * c - pz[i] * si)) / (2 * halb) + 0.5;
      if (t <= 0) continue;
      v += (t >= 1 ? 1 : t) * w[i] * (i < grenze ? poren : 1);
    }
    return v;
  }

  // Wasserspiegel y' für die aktuelle Wassermenge (Bisektion).
  function spiegelFuer(liter, th, grenze) {
    const c = Math.cos(th), si = Math.sin(th);
    let lo = Math.min(0, -rO * Math.abs(si)) - schritt0, hi = H * Math.abs(c) + rO * Math.abs(si) + schritt0;
    if (liter <= 0) return lo;
    for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; if (platzUnter(mid, th, grenze) < liter) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }

  const randHoehe = th => H * Math.cos(th) - rO * Math.abs(Math.sin(th));
  // Benetzte Randlänge bei Überstau h: Bogen des Randkreises unter dem Spiegel.
  function randLaenge(h, th) {
    const si = Math.abs(Math.sin(th));
    if (si < 1e-4) return 2 * Math.PI * rO;
    return 2 * rO * Math.acos(clamp(1 - h / (rO * si), -1, 1));
  }

  /** Wasser- oder Sandmenge hinein (Strahl trifft die Öffnung). Gibt die angenommene Menge zurück. */
  api.nimm = function nimm(liter, art = 'wasser') {
    const l = Math.max(0, numOr(liter, 0));
    if (art === 'sand') { const rein = Math.min(l, kapazitaet - api.sand); api.sand += rein; return rein; }
    api.wasser += l;   // Zu viel läuft im nächsten Schritt über den Rand.
    return l;
  };

  /** Eintauchen: eintauchTiefe = Außenspiegel − tiefster Randpunkt (m). Füllt bis zum Außenspiegel, höchstens `verfuegbar`. */
  api.schoepfen = function schoepfen(eintauchTiefe, verfuegbar = Infinity, dt = 1 / 60) {
    const h = numOr(eintauchTiefe, 0);
    if (h <= 0) return 0;
    const th = clamp(api.kippung, 0, Math.PI), grenze = sandGrenze();
    const ziel = platzUnter(randHoehe(th) + h, th, grenze);
    const q = 0.41 * randLaenge(h, th) * SQ2G * Math.pow(h, 1.5) * 1000 * numOr(dt, 1 / 60);
    const rein = Math.max(0, Math.min(ziel - api.wasser, q, numOr(verfuegbar, Infinity)));
    api.wasser += rein;
    return rein;
  };

  /**
   * Ein Schritt: Schwappen, Überlauf über die Kante, Sand rutscht bei starker Kippung.
   * lage.beschleunigung = waagerechte Beschleunigung in Ausgussrichtung (m/s²), optional.
   * Rückgabe { ausWasser, ausSand (Liter), tempo (m/s Austritt) }.
   */
  api.schritt = function schritt(dt, { lage } = {}) {
    dt = clamp(numOr(dt, 0), 1e-4, 0.1);
    const th = clamp(numOr(api.kippung, 0), 0, Math.PI);
    const neuTempo = (th - letzteKippung) / dt, kippBeschl = (neuTempo - kippTempo) / dt;
    letzteKippung = th; kippTempo = neuTempo;
    // Gedämpfter Schwinger: Spiegel hängt beim Kippen nach und neigt sich gegen die Beschleunigung.
    const om = 2 * Math.PI * 1.6, a = numOr(lage?.beschleunigung, 0);
    api.schwappTempo += (-om * om * (api.schwapp - Math.atan(a / G)) - 2 * 0.18 * om * api.schwappTempo - clamp(kippBeschl, -60, 60) * 0.15) * dt;
    api.schwapp = clamp(api.schwapp + api.schwappTempo * dt, -0.35, 0.35);
    if (api.wasser < 0.05) { api.schwapp *= 0.9; api.schwappTempo *= 0.9; }

    const thE = clamp(th + api.schwapp, 0, Math.PI), grenze = sandGrenze(), rand = randHoehe(thE);
    let ausWasser = 0, ausSand = 0, tempo = 0;
    const platz = platzUnter(rand, thE, grenze);
    if (api.wasser > platz + 1e-6) {
      spiegel = spiegelFuer(api.wasser, thE, grenze);
      const h = Math.max(0, spiegel - rand);
      const q = 0.41 * randLaenge(h, thE) * SQ2G * Math.pow(h, 1.5) * 1000;
      ausWasser = Math.min(api.wasser - platz, Math.min(q, maxRate) * dt, api.wasser);
      tempo = Math.sqrt(2 * G * h) + 0.15;
      api.wasser -= ausWasser;
    }
    spiegel = spiegelFuer(api.wasser, thE, grenze);
    letzteSpiegelNeigung = api.schwapp;
    // Sand rutscht erst weit über der Waagerechten heraus, nasser Sand klebt länger.
    const sandWinkel = (api.wasser > 0.2 ? 118 : 100) * Math.PI / 180;
    if (api.sand > 0 && th > sandWinkel) {
      ausSand = Math.min(api.sand, 4 * clamp((th - sandWinkel) / 0.4, 0.15, 1) * dt);
      api.sand -= ausSand;
      tempo = Math.max(tempo, 0.6);
    }
    ausRate = ausWasser / dt;
    return { ausWasser, ausSand, tempo };
  };

  api.ausflussRate = () => ausRate;
  /** Tiefster Randpunkt (Ausguss) im lokalen System. */
  api.randPunkt = () => ({ x: 0, y: H, z: rO });
  /** Wasserspiegel als { hoehe: y' über der Bodenmitte (weltsenkrecht), neigung: Schwappwinkel in Ausgussrichtung }. */
  api.oberflaeche = () => ({ hoehe: spiegel, neigung: letzteSpiegelNeigung });
  api.randHoehe = () => randHoehe(clamp(api.kippung, 0, Math.PI));
  /** Höhe der Sandoberkante im lokalen System (aufrecht gemessen). */
  api.sandHoeheLokal = () => {
    const v = clamp(api.sand, 0, kapazitaet) / 1000;
    let lo = 0, hi = H;
    for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (vonY(mid) < v) lo = mid; else hi = mid; }
    return lo;
  };
  api.dispose = () => { api.wasser = api.sand = 0; };
  return api;
}
