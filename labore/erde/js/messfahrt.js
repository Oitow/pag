// Messfahrt (Benchmark) für Wildgrund: feste Strecke ab dem Startplatz, misst Bildrate, Ruckler, Draw-Calls, Dreiecke
// und – wo der Browser es erlaubt – die echte GPU-Zeit je Bild. Ergebnis als Fenster zum Kopieren; das letzte Ergebnis
// bleibt gespeichert, damit man vorher/nachher vergleichen kann. Start: Knopf im Grafik-Fenster oder ?mess=1.
// Strecke (Spielzeit, gleich auf jedem Gerät): Gehen → Umsehen → Tiefflug → Abstieg aus 3 km.
// Vertrag mit planet.js: welt = { renderer, start(), ende(), hoch(m), abstieg(m), info() → { grafik, pixel, takt } }.
export const PHASEN = [
  { name: 'Gehen', sek: 8 },
  { name: 'Umsehen', sek: 5 },
  { name: 'Tiefflug', sek: 8 },
  { name: 'Abstieg', sek: 9 },
];
const SPEICHER = 'erde-messung';

/** Kennzahlen aus Bildzeiten (ms). Reine Logik. */
export function auswerten(zeiten) {
  if (!zeiten.length) return { fps: 0, tief1: 0, schlimmste: 0, ruckler: 0, bilder: 0 };
  const s = [...zeiten].sort((a, b) => a - b);
  const summe = zeiten.reduce((a, b) => a + b, 0);
  const p99 = s[Math.min(s.length - 1, Math.floor(s.length * 0.99))];
  return {
    fps: (1000 * zeiten.length) / summe,
    tief1: 1000 / p99,                                     // „1 % tief“: so schnell sind die langsamsten 1 % der Bilder
    schlimmste: s[s.length - 1],
    ruckler: zeiten.filter((z) => z > 50).length,          // Bilder über 50 ms spürt man als Ruckeln
    bilder: zeiten.length,
  };
}

export function createMessfahrt(welt) {
  const gl = welt.renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let lauf = null, query = null, fensterEl = null;
  const offen = [];

  function gpuAbholen() {
    while (offen.length) {
      const o = offen[0];
      if (!gl.getQueryParameter(o.q, gl.QUERY_RESULT_AVAILABLE)) break;
      offen.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && lauf) lauf.gpu[o.phase].push(gl.getQueryParameter(o.q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(o.q);
    }
  }

  function starte() {
    if (lauf) return;
    fensterEl?.remove(); fensterEl = null;
    welt.start();
    lauf = { t: 0, phase: -1, phaseT: 0, zeiten: PHASEN.map(() => []), gpu: PHASEN.map(() => []), calls: PHASEN.map(() => []), tris: [], warm: 0 };
    naechste();
  }
  function naechste() {
    lauf.phase++; lauf.phaseT = 0; lauf.warm = 0;
    if (lauf.phase >= PHASEN.length) return fertig();
    const n = PHASEN[lauf.phase].name;
    if (n === 'Tiefflug') welt.hoch(80);
    if (n === 'Abstieg') welt.abstieg(3000);
  }
  function fertig() {
    const l = lauf; lauf = null;
    welt.ende();
    const alle = l.zeiten.flat(), gpuAlle = l.gpu.flat(), callsAlle = l.calls.flat();
    const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const info = welt.info();
    const erg = {
      wann: new Date().toLocaleString('de-DE'), ...info, gesamt: auswerten(alle),
      phasen: PHASEN.map((p, i) => ({ name: p.name, ...auswerten(l.zeiten[i]), gpu: mittel(l.gpu[i]), calls: Math.round(mittel(l.calls[i])) })),
      gpu: mittel(gpuAlle), calls: Math.round(mittel(callsAlle)), callsMax: Math.max(0, ...callsAlle),
      tris: Math.round(mittel(l.tris)), trisMax: Math.max(0, ...l.tris),
    };
    let vorher = null;
    try { vorher = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); localStorage.setItem(SPEICHER, JSON.stringify(erg)); } catch { /* egal */ }
    zeigeErgebnis(erg, vorher);
    return erg;
  }

  const z = (n) => Math.round(n).toLocaleString('de-DE');
  function ergebnisText(e, v) {
    const g = e.gesamt;
    const vergleich = v ? `  (vorher ${v.gesamt.fps.toFixed(0)})` : '';
    return [
      `Messfahrt Wildgrund · ${e.wann}`,
      `Ø ${g.fps.toFixed(1)} fps${vergleich} · 1 % tief ${g.tief1.toFixed(0)} fps · schlimmstes Bild ${g.schlimmste.toFixed(0)} ms · Ruckler ${g.ruckler}`,
      ...e.phasen.map((p) => `  ${p.name.padEnd(9)} ${p.fps.toFixed(0).padStart(4)} fps · tief ${p.tief1.toFixed(0)} · max ${p.schlimmste.toFixed(0)} ms · ${p.calls} Calls${p.gpu ? ` · GPU ${p.gpu.toFixed(p.gpu < 100 ? 1 : 0)} ms` : ''}`),
      `Draw-Calls Ø ${z(e.calls)} (max ${z(e.callsMax)}) · Dreiecke Ø ${z(e.tris)} (max ${z(e.trisMax)})`,
      `Grafik ${e.grafik} · Auflösung ${e.pixel}× · ${e.breite}×${e.hoehe} px · Bildschirm ${e.takt} Hz`,
      `GPU ${e.gpuName}${e.gpu ? ` · Ø ${e.gpu.toFixed(1)} ms/Bild` : ' · GPU-Zeit nicht messbar'}`,
    ].join('\n');
  }
  function zeigeErgebnis(e, v) {
    const text = ergebnisText(e, v);
    fensterEl = document.createElement('div');
    fensterEl.id = 'messErgebnis';
    fensterEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,420px);z-index:20;' +
      'background:rgba(6,10,20,.92);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:12px;color:#e8eef8;font:11px/1.4 ui-monospace,monospace';
    const pre = document.createElement('pre');
    pre.style.cssText = 'white-space:pre-wrap;margin:0 0 10px';
    pre.textContent = text;
    const knopf = (t, f) => { const b = document.createElement('div'); b.className = 'b'; b.textContent = t; b.style.cssText = 'display:inline-block;margin:0 6px 0 0'; b.onclick = f; return b; };
    fensterEl.append(pre,
      knopf('📋 Kopieren', (ev) => { navigator.clipboard?.writeText(text).then(() => { ev.target.textContent = '✓ Kopiert'; }, () => { ev.target.textContent = 'Kopieren ging nicht'; }); }),
      knopf('↻ Nochmal', () => starte()),
      knopf('Schließen', () => { fensterEl.remove(); fensterEl = null; }));
    document.body.appendChild(fensterEl);
  }

  return {
    get laeuft() { return !!lauf; },
    get phase() { return lauf ? PHASEN[lauf.phase].name : null; },
    starte,
    /** Eingaben der Strecke für dieses Bild (null = keine Messfahrt). dt = Spielzeit (s). */
    eingabe(dt) {
      if (!lauf) return null;
      lauf.phaseT += dt;
      if (lauf.phaseT > PHASEN[lauf.phase].sek) { naechste(); if (!lauf) return null; }
      const n = PHASEN[lauf.phase].name;
      if (n === 'Gehen') return { vor: 1, seit: 0, hoch: 0, dreh: 0 };
      if (n === 'Umsehen') return { vor: 0, seit: 0, hoch: 0, dreh: (2 * Math.PI) / PHASEN[lauf.phase].sek };
      if (n === 'Tiefflug') return { vor: 1, seit: 0, hoch: 0, dreh: 0.12 };
      return { vor: 0, seit: 0, hoch: 0, dreh: 0 };   // Abstieg fliegt der Orbit-Autopilot
    },
    vorRender() {
      if (!lauf || !timer || query || offen.length > 4) return;
      query = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    },
    /** Nach renderer.render(): echte Bildzeit (ms) + renderer.info.render. */
    nachRender(dtMs, render) {
      if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); if (lauf) offen.push({ q: query, phase: lauf.phase }); else gl.deleteQuery(query); query = null; }
      if (timer && offen.length) gpuAbholen();
      if (!lauf) return;
      if (lauf.warm < 3) { lauf.warm++; return; }   // erste Bilder nach einem Sprung (Ortswechsel) nicht werten
      lauf.zeiten[lauf.phase].push(dtMs);
      lauf.calls[lauf.phase].push(render.calls); lauf.tris.push(render.triangles);
    },
    text() { return lauf ? `⏱ Messfahrt: ${PHASEN[lauf.phase].name} (${Math.max(0, PHASEN[lauf.phase].sek - lauf.phaseT).toFixed(0)} s)` : ''; },
  };
}
