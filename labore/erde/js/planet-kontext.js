/**
 * @modul    planet-kontext
 * @zweck    WebGL-Kontextverlust abfangen (Android wirft ihn beim App-Wechsel gern weg): Spielstand sichern, Hinweis statt schwarzem Bild
 * @api      createKontextWache({canvas, sichern, gesichert, beiVerlust, beiZurueck, neuLaden}) -> {verloren, dispose()}
 * @version  1.0.0
 * @three    nein
 */
export function createKontextWache(opts = {}) {
  const {
    canvas, sichern = () => true, gesichert = true,
    beiVerlust = () => {}, beiZurueck = () => {}, neuLaden = () => location.reload(),
  } = opts;
  let box = null, verloren = false;

  function zeige(zurueck) {
    if (!box) {
      box = document.createElement('div');
      box.id = 'kontextweg';
      box.setAttribute('role', 'alertdialog');
      box.style.cssText = 'position:fixed;inset:0;z-index:30;display:flex;flex-direction:column;gap:12px;align-items:center;' +
        'justify-content:center;background:rgba(1,3,10,.92);color:#eef3fa;font:15px system-ui,sans-serif;text-align:center;padding:24px';
      document.body.appendChild(box);
    }
    box.innerHTML = `<div>${zurueck ? 'Die Grafik ist wieder da.' : 'Das System hat die Grafik pausiert (App-Wechsel oder zu wenig Speicher).'}</div>` +
      `<div style="opacity:.75;font-size:13px">${gesichert ? 'Dein Spielstand ist gesichert.' : 'Testlauf – es wird nichts gespeichert.'}</div>` +
      '<div style="display:flex;gap:10px">' +
      (zurueck ? '<div class="b" data-k="weiter">Weiter</div>' : '') +
      '<div class="b" data-k="neu">Neu laden</div></div>';
    box.onclick = (e) => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (k === 'neu') neuLaden();
      else if (k === 'weiter') { box.remove(); box = null; verloren = false; beiZurueck(); }
    };
  }
  const weg = (e) => {
    e.preventDefault();             // erlaubt dem Browser, den Kontext wiederherzustellen
    verloren = true;
    try { sichern(); } catch { /* weiter zum Hinweis */ }
    beiVerlust();
    zeige(false);
  };
  const zurueck = () => { if (verloren) zeige(true); };
  canvas.addEventListener('webglcontextlost', weg);
  canvas.addEventListener('webglcontextrestored', zurueck);
  return {
    get verloren() { return verloren; },
    dispose() {
      canvas.removeEventListener('webglcontextlost', weg);
      canvas.removeEventListener('webglcontextrestored', zurueck);
      box?.remove(); box = null;
    },
  };
}
