// Messfahrt (Benchmark) für Wildgrund: feste Strecke ab dem Startplatz, misst Bildrate, Ruckler, Draw-Calls, Dreiecke,
// Hauptthread-Zeit (CPU) und – wo der Browser es erlaubt – die echte GPU-Zeit je Bild. Ergebnis als Fenster zum Kopieren; das
// letzte Ergebnis bleibt gespeichert, damit man vorher/nachher vergleichen kann. Start: Knopf im Grafik-Fenster oder ?mess=1.
// Ablauf: Laden (bis die Kacheln stehen) → Kostenprobe am Startplatz (je kurz ein Teil aus: Unterschied = Kosten dieses Teils,
// zeigt am Handy ohne GPU-Zeitmesser, wo die Zeit hingeht) → Strecke (Spielzeit, gleich auf jedem Gerät): Gehen → Umsehen →
// Tiefflug → Abstieg aus 3 km.
// Vertrag mit planet.js: welt = { renderer, start(), ende(), hoch(m), abstieg(m), bereit() → bool, info() → { grafik, pixel, takt, … },
//   teile: { [teil]: { start?(), ende?(), vor?(), nach?() } } }  – start/ende einmal je Probe, vor/nach um jedes renderer.render.
export const PHASEN = [
  { name: 'Gehen', sek: 8 },
  { name: 'Umsehen', sek: 5 },
  { name: 'Tiefflug', sek: 8 },
  { name: 'Abstieg', sek: 9 },
];
/** Kostenprobe: stehen, Blick wie beim Spielstart. Basis am Anfang und Ende (Mittel gleicht Erwärmen/Drosseln aus). */
export const PROBEN = [
  { name: 'Basis' },
  { name: '½ Auflösung', teil: 'pixel' },
  { name: 'Gelände', teil: 'gelaende' },
  { name: 'Bäume+Natur', teil: 'natur' },
  { name: 'Gras', teil: 'gras' },
  { name: 'Wolken', teil: 'wolken' },
  { name: 'Schatten', teil: 'schatten' },
  { name: 'Basis' },
];
const PROBE_SEK = 2.2, PROBE_WARM = 0.5;   // je Probe s; die erste halbe Sekunde nach dem Umschalten zählt nicht
const LADEN_MAX = 8;                        // s höchstens auf ruhige Kacheln warten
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

/** Mittel ohne das langsamste Zehntel (einzelne Hänger verfälschen eine 2-s-Probe sonst). Reine Logik. */
export function ruhigesMittel(werte) {
  if (!werte.length) return 0;
  const s = [...werte].sort((a, b) => a - b).slice(0, Math.max(1, Math.ceil(werte.length * 0.9)));
  return s.reduce((a, b) => a + b, 0) / s.length;
}

/**
 * Kostenprobe auswerten. proben = [{ name, teil?, zeiten: ms[], cpu: ms[] }] (Basis ohne teil).
 * → { bild, cpu, teile: [{ name, teil, ms }], engpass } – ms = wie viel schneller das Bild ohne diesen Teil ist. Reine Logik.
 * Engpass: Hauptthread, wenn die CPU-Zeit fast die ganze Bildzeit ist; Pixel, wenn ¼ der Pixel deutlich hilft; sonst Grafikchip
 * mit Geometrie/Draw-Calls/Treiber (dann hilft weder Auflösung noch schnelleres JavaScript, nur weniger zu zeichnen).
 */
export function kostenAuswerten(proben) {
  const basis = proben.filter((p) => !p.teil && p.zeiten.length);
  if (!basis.length) return null;
  const bild = basis.reduce((a, p) => a + ruhigesMittel(p.zeiten), 0) / basis.length;
  const cpu = basis.reduce((a, p) => a + ruhigesMittel(p.cpu), 0) / basis.length;
  const teile = proben.filter((p) => p.teil && p.zeiten.length).map((p) => ({ name: p.name, teil: p.teil, ms: bild - ruhigesMittel(p.zeiten) }));
  const pixel = teile.find((t) => t.teil === 'pixel')?.ms ?? 0;
  const engpass = cpu >= 0.75 * bild ? 'Hauptthread (JavaScript)' : pixel >= 0.3 * bild ? 'Pixel (Grafikchip)' : 'Grafikchip: Geometrie/Draw-Calls/Treiber';
  return { bild, cpu, teile, engpass };
}

export function createMessfahrt(welt) {
  const gl = welt.renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  let lauf = null, query = null, fensterEl = null;
  const offen = [];
  const SCHRITTE = [{ art: 'laden', name: 'Laden', sek: LADEN_MAX },
    ...PROBEN.map((p) => ({ art: 'probe', sek: PROBE_SEK, ...p })), ...PHASEN.map((p) => ({ art: 'fahrt', ...p }))];
  const FAHRT0 = SCHRITTE.findIndex((s) => s.art === 'fahrt');
  const schritt = () => SCHRITTE[lauf.i];
  const teilVon = (s) => (s?.teil ? welt.teile?.[s.teil] : null);

  function gpuAbholen() {
    while (offen.length) {
      const o = offen[0];
      if (!gl.getQueryParameter(o.q, gl.QUERY_RESULT_AVAILABLE)) break;
      offen.shift();
      if (!gl.getParameter(timer.GPU_DISJOINT_EXT) && lauf && o.i >= FAHRT0) lauf.gpu[o.i - FAHRT0].push(gl.getQueryParameter(o.q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(o.q);
    }
  }

  function starte() {
    if (lauf) return;
    fensterEl?.remove(); fensterEl = null;
    welt.start();
    lauf = { i: -1, t: 0, warm: 0, zeiten: PHASEN.map(() => []), cpu: PHASEN.map(() => []), gpu: PHASEN.map(() => []), calls: PHASEN.map(() => []), tris: [],
      proben: PROBEN.map((p) => ({ name: p.name, teil: p.teil, zeiten: [], cpu: [] })), cpuZiel: null };
    naechste();
  }
  function naechste() {
    teilVon(SCHRITTE[lauf.i])?.ende?.();
    // Fehlende Teile (z. B. ?wolken=aus) überspringen
    do lauf.i++; while (lauf.i < SCHRITTE.length && SCHRITTE[lauf.i].teil && !teilVon(SCHRITTE[lauf.i]));
    lauf.t = 0; lauf.warm = 0;
    if (lauf.i >= SCHRITTE.length) return fertig();
    const s = schritt();
    teilVon(s)?.start?.();
    if (s.name === 'Tiefflug') welt.hoch(80);
    if (s.name === 'Abstieg') welt.abstieg(3000);
  }
  function fertig() {
    const l = lauf; lauf = null;
    welt.ende();
    const alle = l.zeiten.flat(), gpuAlle = l.gpu.flat(), callsAlle = l.calls.flat();
    const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
    const info = welt.info();
    const erg = {
      wann: new Date().toLocaleString('de-DE'), ...info, gesamt: auswerten(alle),
      phasen: PHASEN.map((p, i) => ({ name: p.name, ...auswerten(l.zeiten[i]), cpu: mittel(l.cpu[i]), gpu: mittel(l.gpu[i]), calls: Math.round(mittel(l.calls[i])) })),
      gpu: mittel(gpuAlle), cpu: mittel(l.cpu.flat()), calls: Math.round(mittel(callsAlle)), callsMax: Math.max(0, ...callsAlle),
      tris: Math.round(mittel(l.tris)), trisMax: Math.max(0, ...l.tris), kosten: kostenAuswerten(l.proben),
    };
    let vorher = null;
    try { vorher = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); localStorage.setItem(SPEICHER, JSON.stringify(erg)); } catch { /* egal */ }
    zeigeErgebnis(erg, vorher);
    return erg;
  }

  const z = (n) => Math.round(n).toLocaleString('de-DE');
  function ergebnisText(e, v) {
    const g = e.gesamt, k = e.kosten;
    const vergleich = v ? `  (vorher ${v.gesamt.fps.toFixed(0)})` : '';
    return [
      `Messfahrt Wildgrund · ${e.wann}`,
      `Ø ${g.fps.toFixed(1)} fps${vergleich} · 1 % tief ${g.tief1.toFixed(0)} fps · schlimmstes Bild ${g.schlimmste.toFixed(0)} ms · Ruckler ${g.ruckler}`,
      ...e.phasen.map((p) => `  ${p.name.padEnd(9)} ${p.fps.toFixed(0).padStart(4)} fps · tief ${p.tief1.toFixed(0)} · max ${p.schlimmste.toFixed(0)} ms · CPU ${p.cpu.toFixed(0)} ms · ${p.calls} Calls${p.gpu ? ` · GPU ${p.gpu.toFixed(p.gpu < 100 ? 1 : 0)} ms` : ''}`),
      ...(k ? [`Kostenprobe Startplatz: Bild ${k.bild.toFixed(0)} ms · CPU ${k.cpu.toFixed(0)} ms → ${k.engpass}`,
        '  spart: ' + k.teile.map((t) => `${t.teil === 'pixel' ? '' : 'ohne '}${t.name} ${t.ms >= 0 ? '−' : '+'}${Math.abs(t.ms).toFixed(0)}`).join(' · ') + ' ms'] : []),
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
    get phase() { return lauf ? schritt().name : null; },
    starte,
    /** Eingaben der Strecke für dieses Bild (null = keine Messfahrt). dt = Spielzeit (s). */
    eingabe(dt) {
      if (!lauf) return null;
      lauf.t += dt;
      if (schritt().art === 'laden' && lauf.t > 1 && welt.bereit?.()) naechste();
      else if (lauf.t > schritt().sek) naechste();
      if (!lauf) return null;
      const n = schritt().name;
      if (n === 'Gehen') return { vor: 1, seit: 0, hoch: 0, dreh: 0 };
      if (n === 'Umsehen') return { vor: 0, seit: 0, hoch: 0, dreh: (2 * Math.PI) / schritt().sek };
      if (n === 'Tiefflug') return { vor: 1, seit: 0, hoch: 0, dreh: 0.12 };
      return { vor: 0, seit: 0, hoch: 0, dreh: 0 };   // Laden + Kostenprobe stehen still; Abstieg fliegt der Orbit-Autopilot
    },
    vorRender() {
      if (!lauf) return;
      teilVon(schritt())?.vor?.();
      if (!timer || query || offen.length > 4 || lauf.i < FAHRT0) return;
      query = gl.createQuery();
      gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    },
    /** Nach renderer.render(): echte Bildzeit (ms) + renderer.info.render. */
    nachRender(dtMs, render) {
      if (lauf) teilVon(schritt())?.nach?.();
      if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); if (lauf) offen.push({ q: query, i: lauf.i }); else gl.deleteQuery(query); query = null; }
      if (timer && offen.length) gpuAbholen();
      if (!lauf) return;
      lauf.cpuZiel = null;
      const s = schritt();
      if (s.art === 'laden') return;
      if (s.art === 'probe') {
        const p = lauf.proben[lauf.i - 1];   // SCHRITTE: [Laden, ...PROBEN, ...PHASEN]
        if (lauf.t >= PROBE_WARM) { p.zeiten.push(dtMs); lauf.cpuZiel = p.cpu; }
        return;
      }
      if (lauf.warm < 3) { lauf.warm++; return; }   // erste Bilder nach einem Sprung (Ortswechsel) nicht werten
      const f = lauf.i - FAHRT0;
      lauf.zeiten[f].push(dtMs);
      lauf.calls[f].push(render.calls); lauf.tris.push(render.triangles);
      lauf.cpuZiel = lauf.cpu[f];
    },
    /** Am Ende des Bildes: Hauptthread-Zeit dieses Bildes (ms), gehört zur eben gewerteten Bildzeit. */
    bildEnde(cpuMs) {
      if (!lauf?.cpuZiel) return;
      lauf.cpuZiel.push(cpuMs);
      lauf.cpuZiel = null;
    },
    text() {
      if (!lauf) return '';
      const s = schritt();
      const rest = Math.max(0, s.sek - lauf.t).toFixed(0);
      if (s.art === 'laden') return '⏱ Messfahrt: Startplatz lädt …';
      if (s.art === 'probe') return `⏱ Kostenprobe: ${s.teil ? 'ohne ' + s.name : s.name} (${rest} s)`;
      return `⏱ Messfahrt: ${s.name} (${rest} s)`;
    },
  };
}
