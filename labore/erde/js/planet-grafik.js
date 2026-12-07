/**
 * @modul    planet-grafik
 * @zweck    Wildgrund-Grafikstufen (Niedrig…Ultra) + einzelne Regler + Bildrate-Ziel im Fenster „Grafik ⚙“, im Browser gemerkt
 * @api      createPlanetGrafik({P, M, menueSichern, aufl, ziele, anwenden, messfahrt, storage, doc}) -> {opt, stufe, anwenden(speichern)}
 *           opt bleibt dasselbe Objekt (wird nur befüllt) – Schleifen dürfen es sich merken.
 * @version  1.0.0
 * @three    nein
 */
export const REGLER = {
  pixel:    { name: 'Auflösung',       werte: [1, 1.5, 2, 3], text: (v) => v + '×' },
  teilung:  { name: 'Gelände-Detail',  werte: [0.95, 1.25, 1.5, 1.8, 2.2], text: (v) => ['sehr grob', 'grob', 'mittel', 'fein', 'sehr fein'][[0.95, 1.25, 1.5, 1.8, 2.2].indexOf(v)] },
  natur:    { name: 'Natur-Weite',     werte: [0.5, 0.75, 1, 1.25], text: (v) => Math.round(v * 100) + ' %' },
  schatten: { name: 'Schatten nah',    werte: [0, 1024, 2048, 4096], text: (v) => v ? (v === 4096 ? '4096 weich' : v) : 'aus' },
  fern:     { name: 'Bergschatten',    werte: [0, 1024, 2048, 4096], text: (v) => v ? v + ' (1,6 km)' : 'aus' },
  hohl:     { name: 'Gelände-AO',      werte: [0, 0.6, 1], text: (v) => v ? (v < 1 ? 'leicht' : 'voll') : 'aus' },
  wasser:   { name: 'Wasser',          werte: [0, 1, 2], text: (v) => ['einfach', 'Wellen', 'Wellen + Kräusel'][v] },
  dunst:    { name: 'Luft/Dunst',      werte: [0.6, 1, 1.4], text: (v) => ['klar', 'normal', 'dicht'][[0.6, 1, 1.4].indexOf(v)] },
  gras:     { name: 'Gras',            werte: [0, 1, 2, 3, 4], text: (v) => ['aus', 'wenig', 'mittel', 'viel', 'sehr viel'][v] },
};
export const GRAFIK = {
  Niedrig: { pixel: 1,   teilung: 0.95, natur: 0.5,  schatten: 0,    fern: 0,    hohl: 0.6, wasser: 0, dunst: 1, gras: 1 },
  Mittel:  { pixel: 1.5, teilung: 1.5,  natur: 0.75, schatten: 1024, fern: 1024, hohl: 1,   wasser: 1, dunst: 1, gras: 2 },
  Hoch:    { pixel: 2,   teilung: 1.8,  natur: 1,    schatten: 2048, fern: 2048, hohl: 1,   wasser: 2, dunst: 1, gras: 3 },
  Ultra:   { pixel: 3,   teilung: 2.2,  natur: 1.25, schatten: 4096, fern: 4096, hohl: 1,   wasser: 2, dunst: 1, gras: 4 },
};
const ZIEL_TEXT = (z) => (z === 'aus' ? 'aus (feste Auflösung)' : z === 'max' ? 'Bildschirm (max)' : z + ' fps');

/** Gemerkte/erzwungene Stufe lesen (reine Logik, testbar). */
export function leseGrafik({ gespeichert = null, alt = null, handy = false, erzwungen = null } = {}) {
  let stufe, opt = null;
  if (gespeichert?.opt) { stufe = gespeichert.stufe; opt = { ...GRAFIK.Mittel, ...gespeichert.opt }; }
  else stufe = alt || (handy ? 'Mittel' : 'Hoch');
  if (erzwungen) { stufe = erzwungen; opt = null; }
  if (stufe !== 'Eigen' && !GRAFIK[stufe]) stufe = 'Hoch';
  return { stufe, opt: opt || { ...GRAFIK[stufe === 'Eigen' ? 'Mittel' : stufe] } };
}

export function createPlanetGrafik(o) {
  const { P, M, menueSichern, aufl, ziele, anwenden, messfahrt, doc = document } = o;
  let storage = o.storage;
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  let gespeichert = null, alt = null;
  try { gespeichert = JSON.parse(storage?.getItem('erde-grafik2') || 'null'); alt = storage?.getItem('erde-grafik'); } catch { /* egal */ }
  const start = leseGrafik({ gespeichert, alt, handy: navigator.maxTouchPoints > 0 || innerWidth < 700, erzwungen: P.get('grafik') });
  let stufe = start.stufe;
  const opt = start.opt;
  const gEl = doc.getElementById('grafikBox');

  function wendeAn(speichern = true) {
    anwenden(opt);
    doc.getElementById('bGrafik').textContent = 'Grafik: ' + stufe;
    if (gEl) gEl.innerHTML = '<div class="titel">Grafik-Stufe</div><div class="raster4">' +
      Object.keys(GRAFIK).map((n) => `<div class="b${n === stufe ? ' on' : ''}" data-stufe="${n}">${n}</div>`).join('') + '</div>' +
      '<div class="titel">Einzeln (tippen = nächster Wert)</div>' +
      Object.entries(REGLER).map(([k, r]) => `<div class="zeile" data-regler="${k}"><span>${r.name}</span><b>${r.text(opt[k])}</b></div>`).join('') +
      '<div class="titel">Bildrate</div>' +
      `<div class="zeile" data-leistung="ziel"><span>Ziel (Auflösung passt sich an)</span><b>${ZIEL_TEXT(aufl.ziel)}</b></div>` +
      `<div class="zeile" data-leistung="fps"><span>FPS anzeigen</span><b>${M.fps ? 'an' : 'aus'}</b></div>` +
      '<div class="b" data-leistung="mess" style="margin-top:6px">⏱ Messfahrt starten (30 s)</div>' +
      '<div class="b" data-zu="1" style="margin-top:6px">Schließen</div>';
    if (speichern) try { storage?.setItem('erde-grafik2', JSON.stringify({ stufe, opt })); } catch { /* egal */ }
  }
  function setzeStufe(name) { stufe = name; Object.assign(opt, GRAFIK[name]); wendeAn(); }

  doc.getElementById('bGrafik').onclick = () => { const n = Object.keys(GRAFIK); setzeStufe(n[(n.indexOf(stufe) + 1) % n.length]); };
  doc.getElementById('bGrafikMehr').onclick = () => gEl.classList.toggle('auf');
  gEl.addEventListener('click', (e) => {
    const st = e.target.closest('[data-stufe]'), rg = e.target.closest('[data-regler]'), le = e.target.closest('[data-leistung]')?.dataset.leistung;
    if (le === 'ziel') { M.ziel = ziele[(ziele.indexOf(aufl.ziel) + 1) % ziele.length]; aufl.setzeZiel(M.ziel); menueSichern(); wendeAn(false); }
    else if (le === 'fps') { M.fps = !M.fps; menueSichern(); wendeAn(false); }
    else if (le === 'mess') { gEl.classList.remove('auf'); messfahrt(); }
    else if (st) setzeStufe(st.dataset.stufe);
    else if (rg) { const k = rg.dataset.regler, w = REGLER[k].werte; opt[k] = w[(w.indexOf(opt[k]) + 1) % w.length]; stufe = 'Eigen'; wendeAn(); }
    else if (e.target.closest('[data-zu]')) gEl.classList.remove('auf');
  });

  return { opt, get stufe() { return stufe; }, anwenden: wendeAn };
}
