// Messfahrt: CPU/GPU je Phase im Ergebnistext, Engpass-Urteil, Stoppuhr, Browser-Kurzname (reine Logik, ohne THREE).
import test from 'node:test';
import assert from 'node:assert/strict';
import { ergebnisText, engpass, createStoppuhr, browserKurz, PHASEN, DAUER } from '../labore/erde/js/messfahrt.js';

const phase = (name, fps, cpu, gpu, zeichnen = cpu / 2) => ({ name, fps, tief1: fps * 0.6, schlimmste: 80, ruckler: 1, bilder: 100, cpu, gpu, zeichnen, calls: 400 });
function ergebnis(gpu) {
  const phasen = PHASEN.map((p) => phase(p.name, p.name === 'Umsehen ½' ? 27 : 25, 31, gpu));
  return { wann: '13.12.2026', uhr: 10, gesamt: { fps: 25, tief1: 15, schlimmste: 90, ruckler: 2 }, phasen, cpu: 31, zeichnen: 14, gpu,
    calls: 400, callsMax: 600, tris: 9e5, trisMax: 1.2e6, grafik: 'Mittel', pixel: 1.5, breite: 1220, hoehe: 2712, takt: 120,
    gpuName: 'Mali-G615', browser: 'Chrome 131 · Android 14', systeme: 'Nachtwesen an (0)', teile: [{ name: 'Zeichnen', ms: 14 }, { name: 'Natur', ms: 6 }],
    module: [{ name: 'tiere', ms: 1.2 }], verlauf: [26, 25] };
}

test('Ergebnistext: jede Phase mit CPU-ms und GPU-ms (oder Rest, wenn die GPU-Uhr fehlt)', () => {
  const t = ergebnisText(ergebnis(7.5));
  for (const p of PHASEN) assert.match(t, new RegExp(`${p.name}\\s+\\d+ fps · tief \\d+ · CPU 31 ms \\(Zeichnen 16\\) · GPU 7\\.5 ms`), p.name);
  assert.match(t, /Chrome 131 · Android 14/);
  assert.match(t, /Systeme: Nachtwesen an/);
  assert.match(t, /CPU-Teile ms: Zeichnen 14 · Natur 6\.0 \(Module: tiere 1\.2\)/);
  assert.match(t, /Läufe 26 → 25 fps/);
  const ohne = ergebnisText(ergebnis(0));
  assert.match(ohne, /Gehen\s+25 fps .* CPU 31 ms .* Rest 9\.0 ms/);   // 40 ms je Bild − 31 ms CPU
  assert.match(ohne, /GPU-Zeit nicht messbar/);
  assert.ok(ohne.split('\n').length <= 16, 'kurz genug für den Chat');
});

test('Engpass: CPU, GPU, Pixel – auch ohne GPU-Uhr', () => {
  assert.equal(engpass({ fps: 25, cpu: 36, gpu: 0 }), 'CPU');             // CPU braucht fast das ganze 40-ms-Bild
  assert.equal(engpass({ fps: 25, cpu: 12, gpu: 30 }), 'GPU');
  assert.equal(engpass({ fps: 25, cpu: 30, gpu: 12 }), 'CPU');
  assert.equal(engpass({ fps: 25, cpu: 12, gpu: 0 }), 'GPU');             // 28 ms Rest warten auf die GPU
  assert.equal(engpass({ fps: 25, cpu: 12, gpu: 0 }, 0.6), 'Pixel');      // halbe Auflösung +60 %
  assert.equal(engpass({ fps: 25, cpu: 20, gpu: 0 }, 0.02), 'CPU');       // weniger Pixel bringen nichts
  assert.equal(engpass({ fps: 0, cpu: 0, gpu: 0 }), '?');
});

test('Stoppuhr: Abschnitte je Bild gemittelt, Module getrennt, aus = keine Wirkung', () => {
  let t = 0;
  const u = createStoppuhr(() => t);
  u.beginn(); t = 5; u.marke('A'); u.bild();             // aus: zählt nichts
  assert.deepEqual(u.teile(), []);
  u.starte();
  for (let i = 0; i < 2; i++) { u.beginn(); t += 3; u.marke('Natur'); t += 7; u.marke('Zeichnen'); u.modul('tiere', 1); u.bild(); }
  assert.deepEqual(u.teile(), [{ name: 'Zeichnen', ms: 7 }, { name: 'Natur', ms: 3 }]);
  assert.deepEqual(u.module(), [{ name: 'tiere', ms: 1 }]);
  u.stoppe(); u.beginn(); t += 50; u.marke('Natur'); u.bild();
  assert.equal(u.teile()[1].ms, 3);
});

test('Browser-Kurzname aus dem userAgent', () => {
  assert.equal(browserKurz('Mozilla/5.0 (Linux; Android 14; 24053PY09G) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.135 Mobile Safari/537.36'), 'Chrome 131 · Android 14');
  assert.equal(browserKurz('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'Firefox 133 · Windows');
  assert.equal(browserKurz('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'), 'Safari 17 · iOS 17');
  assert.equal(browserKurz(''), 'Browser ?');
  assert.ok(DAUER >= 40 && DAUER <= 50, 'Fahrt ~45 s (Knopftext)');
});
