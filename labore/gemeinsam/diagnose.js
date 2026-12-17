// Nur echte Bildintervalle messen. Der Spieltakt braucht weder Sortierung noch DOM-Zugriffe.
export function bildfenster(dauer = 5000) {
  const enden = new Float64Array(2048), delta = new Float64Array(2048);
  let zuletzt = null, anzahl = 0, pos = 0;
  function reset() { zuletzt = null; anzahl = pos = 0; }
  function bild(jetzt) {
    if (zuletzt !== null && jetzt > zuletzt) {
      enden[pos] = jetzt;
      delta[pos] = jetzt - zuletzt;
      pos = (pos + 1) % delta.length;
      anzahl = Math.min(anzahl + 1, delta.length);
    }
    zuletzt = jetzt;
  }
  function lesen(jetzt) {
    const werte = [];
    let zeit = 0;
    for (let i = 1; i <= anzahl; i++) {
      const j = (pos - i + delta.length) % delta.length;
      if (enden[j] < jetzt - dauer) break;
      werte.push(delta[j]);
      zeit += delta[j];
    }
    if (werte.length < 2) return {};
    werte.sort((a,b) => a-b);
    const n = werte.length;
    return {
      fps: +(1000*n/zeit).toFixed(1), p95: +werte[Math.ceil(n*0.95)-1].toFixed(1),
      spitze: +werte[n-1].toFixed(1), bilder:n, sekunden:+(zeit/1000).toFixed(2)
    };
  }
  return {bild, lesen, reset};
}
export function leistung(m) {
  if (!m.bilder) return 'FPS / P95 · noch keine Messreihe';
  return 'FPS Ø ' + m.fps + ' · P95 ' + m.p95 + ' ms · Spitze ' + m.spitze + ' ms\n' +
    'Messung · ' + m.bilder + ' Bildintervalle in ' + m.sekunden + ' s';
}
export function umgebung(canvas, win = window) {
  return [
    'Fenster · ' + win.innerWidth + ' × ' + win.innerHeight + ' CSS-px · DPR ' + win.devicePixelRatio,
    canvas && 'Renderziel · ' + canvas.width + ' × ' + canvas.height + ' px',
    'Zeitpunkt · ' + new Date().toISOString()
  ].filter(Boolean).join('\n');
}
export async function kopieren(text, feld, status) {
  feld.value = text;
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Bericht kopiert';
  } catch {
    feld.hidden = false;
    feld.focus();
    feld.select();
    status.textContent = 'Text markiert. Bitte manuell kopieren.';
  }
}
