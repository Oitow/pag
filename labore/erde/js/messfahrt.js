// Messfahrt (Benchmark) für Wildgrund: feste Strecke ab dem Startplatz, misst Bildrate, Ruckler, Draw-Calls, Dreiecke,
// CPU-Zeit je Bild (Logik + Zeichnen-Aufruf), wo der Browser es erlaubt die echte GPU-Zeit, und welche Teile die CPU fressen.
// Ergebnis als Fenster zum Kopieren; die letzten Ergebnisse bleiben gespeichert (vorher/nachher, Hitze über mehrere Läufe).
// Start: Knopf im Grafik-Fenster oder ?mess=1 (?mess=nacht: dieselbe Strecke um 23 Uhr).
// Strecke (Spielzeit, gleich auf jedem Gerät): Gehen → Umsehen → Umsehen bei halber Auflösung → Tiefflug → Abstieg aus 3 km
// → zurück zum Start, nochmal Gehen. „½“ und „Gehen²“ zählen nicht zum Gesamtwert (bleibt mit alten Ergebnissen vergleichbar):
// ½ zeigt, ob weniger Pixel helfen (GPU-Füllrate), Gehen² ob das Gerät nach der Fahrt langsamer ist (Hitze).
// Vertrag mit planet-messlauf.js: welt = { renderer, start(), ende(), hoch(m), abstieg(m), zurueck(), halb(an),
//   info() → { grafik, pixel, takt, breite, hoehe, gpuName, systeme, uhr } }.
export const PHASEN = [
  { name: 'Gehen', sek: 8 },
  { name: 'Umsehen', sek: 5 },
  { name: 'Umsehen ½', sek: 5, halb: true, extra: true },
  { name: 'Tiefflug', sek: 8 },
  { name: 'Abstieg', sek: 9 },
  { name: 'Gehen²', sek: 8, zurueck: true, vorlauf: 2, extra: true },
];
export const DAUER = PHASEN.reduce((s, p) => s + p.sek + (p.vorlauf || 0), 0);
const SPEICHER = 'erde-messung', VERLAUF = 'erde-messung-verlauf';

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

const mittel = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);

/**
 * Stoppuhr für die CPU-Teile eines Bilds (nur während der Messfahrt an, sonst kostet jeder Aufruf nur eine Abfrage).
 * beginn() am Bildanfang, marke(name) nach jedem Abschnitt (misst seit der letzten Marke), bild() am Bildende.
 * modul(name, ms) sammelt Unterteile (z. B. einzelne Spiel-Module) getrennt, ohne die Summe der Abschnitte zu verändern.
 */
export function createStoppuhr(uhr = () => performance.now()) {
  const teile = new Map(), module = new Map();
  let an = false, t = 0, bilder = 0;
  const plus = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  const liste = (m) => [...m].map(([name, s]) => ({ name, ms: bilder ? s / bilder : 0 })).sort((a, b) => b.ms - a.ms);
  return {
    get an() { return an; },
    starte() { teile.clear(); module.clear(); bilder = 0; an = true; },
    stoppe() { an = false; },
    beginn() { if (an) t = uhr(); },
    marke(name) { if (!an) return; const n = uhr(); plus(teile, name, n - t); t = n; },
    modul(name, ms) { if (an) plus(module, name, ms); },
    bild() { if (an) bilder++; },
    /** Mittel je Bild (ms), teuerste zuerst. */
    teile: () => liste(teile),
    module: () => liste(module),
  };
}

/** Kurzname des Browsers aus dem userAgent: „Chrome 131 · Android 14“. Reine Logik. */
export function browserKurz(ua = '') {
  const such = (re) => ua.match(re)?.[1];
  const name = such(/(?:EdgA?|Edg)\/(\d+)/) ? `Edge ${such(/(?:EdgA?|Edg)\/(\d+)/)}`
    : such(/SamsungBrowser\/(\d+)/) ? `Samsung ${such(/SamsungBrowser\/(\d+)/)}`
      : such(/Firefox\/(\d+)/) ? `Firefox ${such(/Firefox\/(\d+)/)}`
        : such(/Chrome\/(\d+)/) ? `Chrome ${such(/Chrome\/(\d+)/)}`
          : such(/Version\/(\d+)[.\d]* (?:Mobile\/\S+ )?Safari/) ? `Safari ${such(/Version\/(\d+)/)}` : 'Browser ?';
  const android = such(/Android (\d+)/), ios = such(/OS (\d+)_\d+(?:_\d+)? like Mac/);
  const system = android ? `Android ${android}` : ios ? `iOS ${ios}` : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return system ? `${name} · ${system}` : name;
}

/**
 * Wo klemmt es? Aus einer Phase { fps, cpu (ms/Bild), gpu (ms, 0 = nicht messbar) } und optional dem Gewinn bei halber
 * Auflösung (halbGewinn = fps½ / fps − 1). Reine Logik. → 'CPU' | 'GPU' | 'Pixel' | 'beide' | '?'
 */
export function engpass({ fps, cpu, gpu }, halbGewinn = null) {
  if (!(fps > 0) || !(cpu > 0)) return '?';
  if (halbGewinn != null && halbGewinn >= 0.25) return 'Pixel';      // ¼ der Pixel bringt deutlich mehr → Füllrate/Shader
  const bild = 1000 / fps;
  if (gpu > 0) return gpu > cpu * 1.15 ? 'GPU' : cpu > gpu * 1.15 ? 'CPU' : 'beide';
  if (cpu >= bild * 0.75) return 'CPU';                                 // die CPU braucht fast das ganze Bild
  if (halbGewinn != null && halbGewinn < 0.08) return 'CPU';           // weniger Pixel bringen nichts
  return bild - cpu > cpu ? 'GPU' : 'beide';                            // ohne GPU-Uhr: Rest des Bilds = Warten auf die GPU
}

const z = (n) => Math.round(n).toLocaleString('de-DE');
const f1 = (n) => n.toFixed(n < 10 ? 1 : 0);
/** Eine Zeile je Phase. Reine Logik. */
export function phaseZeile(p) {
  const bild = p.fps > 0 ? 1000 / p.fps : 0;
  const gpu = p.gpu > 0 ? `GPU ${f1(p.gpu)} ms` : `Rest ${f1(Math.max(0, bild - p.cpu))} ms`;
  return `  ${p.name.padEnd(9)} ${p.fps.toFixed(0).padStart(3)} fps · tief ${p.tief1.toFixed(0)} · CPU ${f1(p.cpu)} ms (Zeichnen ${f1(p.zeichnen)}) · ${gpu} · ${p.calls} Calls`;
}

/** Ergebnistext zum Kopieren (kurz, für den Chat). e = Ergebnis von fertig(), v = vorheriges Ergebnis oder null. Reine Logik. */
export function ergebnisText(e, v = null) {
  const g = e.gesamt, ph = (n) => e.phasen.find((p) => p.name === n);
  const vergleich = v?.gesamt ? `  (vorher ${v.gesamt.fps.toFixed(0)})` : '';
  const umsehen = ph('Umsehen'), halb = ph('Umsehen ½'), gehen = ph('Gehen'), gehen2 = ph('Gehen²');
  const halbGewinn = umsehen?.fps > 0 && halb?.fps > 0 ? halb.fps / umsehen.fps - 1 : null;
  const hitze = gehen?.fps > 0 && gehen2?.fps > 0 ? gehen2.fps / gehen.fps - 1 : null;
  const pct = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))} %`;
  const schluss = [`Engpass: ${engpass({ fps: g.fps, cpu: e.cpu, gpu: e.gpu }, halbGewinn)}`];
  if (halbGewinn != null) schluss.push(`halbe Auflösung ${pct(halbGewinn)}`);
  if (hitze != null) schluss.push(`Gehen am Ende ${pct(hitze)}${hitze < -0.1 ? ' (Hitze?)' : ''}`);
  const verlauf = (e.verlauf || []).slice(-4).map((x) => x.toFixed(0)).join(' → ');
  const teile = (e.teile || []).filter((t) => t.ms >= 0.05).slice(0, 7).map((t) => `${t.name} ${f1(t.ms)}`).join(' · ');
  const module = (e.module || []).filter((t) => t.ms >= 0.05).slice(0, 4).map((t) => `${t.name} ${f1(t.ms)}`).join(', ');
  return [
    `Messfahrt Wildgrund · ${e.wann}${e.uhr != null ? ` · ${e.uhr} Uhr` : ''}`,
    `Ø ${g.fps.toFixed(1)} fps${vergleich} · 1 % tief ${g.tief1.toFixed(0)} fps · schlimmstes Bild ${g.schlimmste.toFixed(0)} ms · Ruckler ${g.ruckler}`,
    `CPU Ø ${f1(e.cpu)} ms/Bild (Zeichnen ${f1(e.zeichnen)}) · ${e.gpu ? `GPU Ø ${f1(e.gpu)} ms` : 'GPU-Zeit nicht messbar'}`,
    ...e.phasen.map(phaseZeile),
    schluss.join(' · ') + (verlauf.includes('→') ? ` · Läufe ${verlauf} fps` : ''),
    teile ? `CPU-Teile ms: ${teile}${module ? ` (Module: ${module})` : ''}` : '',
    `Draw-Calls Ø ${z(e.calls)} (max ${z(e.callsMax)}) · Dreiecke Ø ${z(e.tris)} (max ${z(e.trisMax)})`,
    `Grafik ${e.grafik} · Auflösung ${e.pixel}× · ${e.breite}×${e.hoehe} px · Bildschirm ${e.takt} Hz`,
    e.systeme ? `Systeme: ${e.systeme}` : '',
    `${e.browser || '?'} · GPU ${e.gpuName}`,
  ].filter(Boolean).join('\n');
}

export function createMessfahrt(welt) {
  const gl = welt.renderer.getContext();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const stoppuhr = createStoppuhr();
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
    const leer = () => PHASEN.map(() => []);
    lauf = { t: 0, phase: -1, phaseT: 0, zeiten: leer(), gpu: leer(), calls: leer(), cpu: leer(), zeichnen: leer(), tris: [], warm: 0, gewertet: false };
    stoppuhr.starte();
    naechste();
  }
  function naechste() {
    if (PHASEN[lauf.phase]?.halb) welt.halb(false);
    lauf.phase++; lauf.phaseT = 0; lauf.warm = 0;
    if (lauf.phase >= PHASEN.length) return fertig();
    const p = PHASEN[lauf.phase];
    if (p.zurueck) welt.zurueck();
    if (p.halb) welt.halb(true);
    if (p.name === 'Tiefflug') welt.hoch(80);
    if (p.name === 'Abstieg') welt.abstieg(3000);
  }
  function fertig() {
    const l = lauf; lauf = null;
    stoppuhr.stoppe();
    welt.ende();
    const zaehlt = (feld) => PHASEN.flatMap((p, i) => (p.extra ? [] : feld[i]));
    const callsAlle = zaehlt(l.calls);
    const info = welt.info();
    let vorher = null, verlauf = [];
    try { vorher = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); verlauf = JSON.parse(localStorage.getItem(VERLAUF) || '[]'); } catch { /* egal */ }
    const gesamt = auswerten(zaehlt(l.zeiten));
    // Läufe derselben Sitzung (≤ 10 min auseinander) als Verlauf: sinkt die Bildrate von Lauf zu Lauf, wird das Gerät heiß
    const jetzt = Date.now();
    verlauf = (Array.isArray(verlauf) ? verlauf : []).filter((x) => jetzt - x.t < 10 * 60e3).slice(-3);
    verlauf.push({ t: jetzt, fps: gesamt.fps });
    const erg = {
      wann: new Date().toLocaleString('de-DE'), browser: browserKurz(globalThis.navigator?.userAgent), ...info, gesamt,
      phasen: PHASEN.map((p, i) => ({ name: p.name, ...auswerten(l.zeiten[i]), gpu: mittel(l.gpu[i]), cpu: mittel(l.cpu[i]), zeichnen: mittel(l.zeichnen[i]), calls: Math.round(mittel(l.calls[i])) })),
      cpu: mittel(zaehlt(l.cpu)), zeichnen: mittel(zaehlt(l.zeichnen)), gpu: mittel(zaehlt(l.gpu)),
      calls: Math.round(mittel(callsAlle)), callsMax: Math.max(0, ...callsAlle),
      tris: Math.round(mittel(l.tris)), trisMax: Math.max(0, ...l.tris),
      teile: stoppuhr.teile(), module: stoppuhr.module(), verlauf: verlauf.map((x) => x.fps),
    };
    try { localStorage.setItem(SPEICHER, JSON.stringify(erg)); localStorage.setItem(VERLAUF, JSON.stringify(verlauf)); } catch { /* egal */ }
    zeigeErgebnis(erg, vorher);
    return erg;
  }

  function zeigeErgebnis(e, v) {
    const text = ergebnisText(e, v);
    fensterEl = document.createElement('div');
    fensterEl.id = 'messErgebnis';
    fensterEl.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(94vw,460px);max-height:88vh;overflow:auto;z-index:20;' +
      'background:rgba(6,10,20,.92);border:1px solid rgba(255,255,255,.2);border-radius:14px;padding:12px;color:#e8eef8;font:10.5px/1.4 ui-monospace,monospace';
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
    /** Stoppuhr für die CPU-Teile (planet.js setzt Marken, erweiterungen.js misst je Modul). */
    stoppuhr,
    starte,
    /** Eingaben der Strecke für dieses Bild (null = keine Messfahrt). dt = Spielzeit (s). */
    eingabe(dt) {
      if (!lauf) return null;
      lauf.phaseT += dt;
      const p0 = PHASEN[lauf.phase];
      if (lauf.phaseT > p0.sek + (p0.vorlauf || 0)) { naechste(); if (!lauf) return null; }
      const p = PHASEN[lauf.phase], n = p.name;
      if (lauf.phaseT < (p.vorlauf || 0)) return { vor: 0, seit: 0, hoch: 0, dreh: 0 };   // stehen, bis die Welt nachgeladen ist
      if (n.startsWith('Gehen')) return { vor: 1, seit: 0, hoch: 0, dreh: 0 };
      if (n.startsWith('Umsehen')) return { vor: 0, seit: 0, hoch: 0, dreh: (2 * Math.PI) / p.sek };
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
      // erste Bilder nach einem Sprung und der Vorlauf (Nachladen) zählen nicht – auch nicht für die GPU-Zeit
      const zaehlt = !!lauf && lauf.warm >= 3 && lauf.phaseT >= (PHASEN[lauf.phase].vorlauf || 0);
      if (query) { gl.endQuery(timer.TIME_ELAPSED_EXT); if (zaehlt) offen.push({ q: query, phase: lauf.phase }); else gl.deleteQuery(query); query = null; }
      if (timer && offen.length) gpuAbholen();
      if (!lauf) return;
      lauf.gewertet = zaehlt;
      if (!zaehlt) { lauf.warm++; return; }
      lauf.zeiten[lauf.phase].push(dtMs);
      lauf.calls[lauf.phase].push(render.calls);
      if (!PHASEN[lauf.phase].extra) lauf.tris.push(render.triangles);
    },
    /** Am Bildende: Hauptthread-Zeit (ms) dieses Bilds gesamt und davon im Zeichnen-Aufruf (renderer.render). */
    bildEnde(cpuMs, zeichnenMs) {
      stoppuhr.bild();
      if (!lauf?.gewertet) return;
      lauf.cpu[lauf.phase].push(cpuMs); lauf.zeichnen[lauf.phase].push(zeichnenMs);
    },
    text() {
      if (!lauf) return '';
      const p = PHASEN[lauf.phase];
      return `⏱ Messfahrt: ${p.name} (${Math.max(0, p.sek + (p.vorlauf || 0) - lauf.phaseT).toFixed(0)} s)`;
    },
  };
}
