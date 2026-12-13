// Vergleich an der Feuerprobe. Start- und Zauberkosten getrennt ausweisen.
import { auswerten } from './messfahrt.js';

export function bilanz(bilder) {
  const ms = bilder.map(b => b.ms);
  const mittel = feld => Math.round(bilder.reduce((s,b) => s + b[feld], 0) / bilder.length);
  return { ...auswerten(ms), p95: ms.sort((a,b) => a-b)[Math.ceil(ms.length*.95)-1],
    calls: mittel('calls'), dreiecke: mittel('triangles'),
    pixelMin: Math.min(...bilder.map(b => b.pixel)), pixelMax: Math.max(...bilder.map(b => b.pixel)) };
}

export function erstelleTalprofil(seed) {
  const box = document.createElement('section');
  box.id = 'profil';
  box.style.cssText = 'position:fixed;z-index:10000;top:calc(min(94px, 16vh) + env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#102320;color:#fff4d8;border:1px solid #bcaa79;border-radius:12px;padding:12px 16px;font:14px/1.6 system-ui;white-space:pre;max-width:90vw;overflow:auto;max-height:70vh;box-sizing:border-box;font-variant-numeric:tabular-nums';
  const titel = document.createElement('strong');
  titel.style.color = '#efd397';
  titel.textContent = 'TALPROBE  ·  Welt ' + seed;
  const text = document.createElement('div');
  box.append(titel, text);
  const phasen = ['Tal ohne Horde', 'Eine Horde', 'Vier Horden', 'Hurrikan'];
  const daten = [];
  let phase = -1, zeit = 0, bilder = [], startMs, anzahl, unterbrochen = false;
  function pause() { if (document.hidden) unterbrochen = true; }
  function ende(hinweis) {
    document.removeEventListener('visibilitychange', pause);
    text.textContent = hinweis;
    if (daten.length) {
      const link = document.createElement('a');
      link.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({seed, hinweis, daten}, null, 2));
      link.download = 'Talprobe-' + seed + '.json';
      link.textContent = 'Messdaten speichern';
      link.style.color = '#9bdece';
      box.append(link, '   ');
    }
    const neu = document.createElement('a');
    neu.href = location.href;
    neu.textContent = 'Nochmal';
    neu.style.color = '#efd397';
    neu.onclick = e => { e.preventDefault(); location.reload(); };
    const zu = document.createElement('button');
    zu.textContent = 'Schließen';
    zu.style.cssText = 'background:#efd397;color:#102320;border:0;border-radius:5px;padding:6px';
    zu.onclick = () => box.remove();
    box.append(neu, '   ', zu);
    return true;
  }
  function start(tal) {
    phase++;
    if (phase === 4) return ende((daten.some(d => d.bilder < 20) ? 'Zu wenige Bilder für stabiles P95.\n' : '') + 'Ø FPS   ·   P95 in ms   ·   Bilder über 50 ms\n' +
      daten.map(d => d.name + ' (' + d.anzahl + ')   ' + d.fps.toFixed(1) + '  /  ' + Math.round(d.p95) + '  /  ' + d.ruckler).join('\n'));
    if (!phase) {
      document.body.append(box);
      document.addEventListener('visibilitychange', pause);
      tal.feuerprobe();
      tal.einklappen();
    }
    if (phase === 1 || phase === 2) {
      const vorher = tal.gegner;
      for (let i = 0; i < (phase === 1 ? 1 : 3); i++) tal.wirke('horde');
      if (tal.gegner <= vorher) return ende('Horde fehlt. ' + document.getElementById('talmeldung').textContent);
    }
    if (phase === 3) {
      const wirkung = tal.wirke('hurrikan');
      if (wirkung !== 'Hurrikan') return ende('Hurrikan konnte nicht starten.');
    }
    anzahl = tal.gegner;
    zeit = phase === 0 ? -5000 : phase === 3 ? 0 : -1500;
    bilder = [];
    startMs = null;
    text.textContent = (phase+1) + '/4   ' + phasen[phase] + ' · ' + anzahl + ' Gegner\nKamera ruhig lassen';
  }
  return (tal, ms, render, pixel) => {
    if (unterbrochen || document.hidden) return ende('Tab gewechselt. Messung abgebrochen.');
    if (phase < 0) return start(tal);
    startMs ??= ms;
    const warm = zeit < 0;
    zeit += ms;
    if (warm) { if (zeit > 0) zeit = 0; return; }
    bilder.push({ms, calls: render.calls, triangles: render.triangles, pixel});
    if (zeit >= 6000) {
      daten.push({name: phasen[phase], anzahl, ende: tal.gegner, startMs, ...bilanz(bilder)});
      return start(tal);
    }
  };
}
