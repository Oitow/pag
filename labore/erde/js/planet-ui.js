/**
 * @modul    planet-ui
 * @zweck    Wildgrund-Oberfläche: Werkzeug-Leiste, Zauber-Fächer, Kontext-Knöpfe (welt.knopf), Menü-Blatt (✕, Esc), Tastatur für Grafik-Fenster
 * @api      createPlanetUi({doc}) -> {knopf(id, text, onklick, {gruppe}) -> Element, dispose()}
 *           gruppe: undefined = Feld in der Leiste · 'zauber' = Fächer über der Leiste (Feld „✨ Zauber“ entsteht beim ersten Mitglied)
 *                   · 'kontext' = bernsteinfarbener Knopf, stapelt über ✋
 * @version  1.0.0
 * @three    nein
 */
const SYMBOL_ZEICHEN = /[\p{L}\p{N}]/u;

/** „🔨 Bauen“ → { symbol: '🔨', name: 'Bauen' }; ohne Symbol-Wort: nur Name. */
export function teileText(text) {
  const t = String(text ?? '').trim();
  const i = t.search(/\s/);
  const erst = i < 0 ? t : t.slice(0, i);
  if (erst && !SYMBOL_ZEICHEN.test(erst)) return { symbol: erst, name: i < 0 ? '' : t.slice(i + 1).trim() };
  return { symbol: '', name: t };
}

export function createPlanetUi({ doc = document } = {}) {
  const $ = (id) => doc.getElementById(id);
  const leiste = $('leiste'), kontext = $('kontext'), fach = $('zauberFach');
  const weg = [];
  const an = (ziel, typ, f) => { ziel?.addEventListener(typ, f); weg.push([ziel, typ, f]); };
  const el = (tag, klasse, text) => { const n = doc.createElement(tag); if (klasse) n.className = klasse; if (text) n.textContent = text; return n; };

  // Element, dessen textContent weiter als „<Symbol> <Name>“ gelesen und geschrieben wird (Erweiterungen ändern den Text später)
  function textFeld(n, roh, mitName) {
    let aktuell = roh;
    const fuelle = () => {
      const { symbol, name } = teileText(aktuell);
      n.replaceChildren();
      if (!mitName || !symbol) { n.append(el('span', 's', symbol || name)); if (symbol && name) n.setAttribute('aria-label', name); return; }
      n.append(el('b', 's', symbol), el('span', 'l', name));
      n.setAttribute('aria-label', name);
    };
    Object.defineProperty(n, 'textContent', { get: () => aktuell, set: (t) => { aktuell = String(t); fuelle(); }, configurable: true });
    fuelle();
  }

  let zauberFeld = null;
  const faecherZu = () => {
    fach?.classList.remove('auf');
    zauberFeld?.classList.remove('on'); zauberFeld?.setAttribute('aria-expanded', 'false');
  };
  function zauberFeldAnlegen() {
    zauberFeld = el('button', 'feld'); zauberFeld.type = 'button'; zauberFeld.id = 'bZauberFach';
    zauberFeld.setAttribute('aria-controls', 'zauberFach'); zauberFeld.setAttribute('aria-expanded', 'false');
    textFeld(zauberFeld, '✨ Zauber', true);
    zauberFeld.addEventListener('click', () => {
      const auf = !fach.classList.contains('auf');
      fach.classList.toggle('auf', auf); zauberFeld.classList.toggle('on', auf); zauberFeld.setAttribute('aria-expanded', String(auf));
    });
    leiste.append(zauberFeld);
  }

  function knopf(id, text, onklick, { gruppe } = {}) {
    const b = el('button', gruppe === 'kontext' ? 'b gelb' : 'feld');
    b.type = 'button'; b.id = id;
    if (gruppe === 'kontext') { textFeld(b, text, false); kontext.append(b); }
    else if (gruppe === 'zauber') {
      if (!zauberFeld) zauberFeldAnlegen();
      textFeld(b, text, true); fach.append(b);
    } else { textFeld(b, text, true); leiste.append(b); }
    b.addEventListener('click', () => { if (gruppe === 'zauber') faecherZu(); onklick(); });
    return b;
  }

  // Menü: ✕ und Esc schließen (der Zustand liegt in planet-menue.js, daher über den ☰-Knopf)
  an($('menueZu'), 'click', () => $('bMenue')?.click());
  an(doc, 'keydown', (e) => {
    if (e.key !== 'Escape') return;
    faecherZu();
    const grafik = $('grafikBox');
    if (grafik?.classList.contains('auf')) { grafik.querySelector('[data-zu]')?.click(); $('bGrafikMehr')?.focus(); }
    else if ($('menue')?.classList.contains('auf')) { $('bMenue')?.click(); $('bMenue')?.focus(); }
  });

  // Grafik-Fenster wird von planet-grafik.js als <div> gebaut: tastaturbedienbar machen
  const grafik = $('grafikBox');
  const semantik = () => {
    for (const n of grafik.querySelectorAll('div.b:not([role]),div.zeile:not([role])')) { n.setAttribute('role', 'button'); n.tabIndex = 0; }
  };
  if (grafik) {
    an(grafik, 'keydown', (e) => {
      const t = e.target;
      if (t.getAttribute?.('role') === 'button' && t.tagName === 'DIV' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (!e.repeat) t.click(); }
    });
    const Beobachter = doc.defaultView?.MutationObserver;
    if (Beobachter) {
      const b = new Beobachter(() => {
        semantik();
        $('bGrafikMehr')?.setAttribute('aria-expanded', String(grafik.classList.contains('auf')));
      });
      b.observe(grafik, { childList: true, attributes: true, attributeFilter: ['class'] });
      weg.push([{ removeEventListener: () => b.disconnect() }, '', null]);
    }
    semantik();
  }

  return {
    knopf,
    dispose() { for (const [z, t, f] of weg) z?.removeEventListener(t, f); weg.length = 0; },
  };
}
