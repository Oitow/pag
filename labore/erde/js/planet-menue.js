/**
 * @modul    planet-menue
 * @zweck    Wildgrund-Menü: auf/zu, UI-Größe, Info-Box, Ansicht, Tempo fest – Zustand im Browser gemerkt
 * @api      createPlanetMenue({P, doc, storage}) -> {M, zeigen(), sichern()}   (M = Menü-Zustand, wird von anderen Teilen gelesen/geändert)
 * @version  1.0.0
 * @three    nein
 */
const SCHLUESSEL = 'erde-menue';
const ORTSSPRUNG = /^b(All|Berg|Kueste|Fjord|Boden|Fluss|See|Vulkan|Wald|Orbit)$/;

export function createPlanetMenue({ P = new URLSearchParams(), doc = document, storage } = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  const handy = navigator.maxTouchPoints > 0 || innerWidth < 700;
  let M = null;
  try { M = JSON.parse(storage?.getItem(SCHLUESSEL) || 'null'); } catch { M = null; }
  M ||= { auf: !handy, groesse: 1, info: innerWidth < 640 ? 'kurz' : 'voll' };
  if (P.get('info')) M.info = P.get('info');
  if (P.get('person')) M.person = +P.get('person') === 1 ? 1 : 3;
  else if (M.person == null) M.person = 3;

  const $ = (id) => doc.getElementById(id);
  const menueEl = $('menue'), hudEl = $('hud');
  function sichern() { try { storage?.setItem(SCHLUESSEL, JSON.stringify(M)); } catch { /* egal */ } }
  function zeigen() {
    menueEl.classList.toggle('auf', M.auf);
    doc.body.classList.toggle('menueAuf', M.auf);
    $('bMenue').classList.toggle('on', M.auf);
    $('bMenue').setAttribute('aria-expanded', String(M.auf));
    doc.documentElement.style.setProperty('--ui', M.groesse);
    doc.body.classList.toggle('tempoFix', !!M.tempoFix);
    $('bTempoFix').setAttribute('aria-pressed', String(!!M.tempoFix));
    $('bTempoFix').classList.toggle('on', !!M.tempoFix);
    hudEl.classList.toggle('kurz', M.info === 'kurz');
    hudEl.classList.toggle('aus', M.info === 'aus');
    $('bInfo').textContent = 'Info: ' + M.info;
  }
  const aendern = (f) => () => { f(); zeigen(); sichern(); };
  $('bMenue').onclick = aendern(() => { M.auf = !M.auf; });
  $('bTempoFix').onclick = aendern(() => { M.tempoFix = !M.tempoFix; });
  $('bKleiner').onclick = aendern(() => { M.groesse = Math.max(0.7, +(M.groesse - 0.1).toFixed(2)); });
  $('bGroesser').onclick = aendern(() => { M.groesse = Math.min(1.5, +(M.groesse + 0.1).toFixed(2)); });
  const personText = () => (M.person === 1 ? '1. Person' : '3. Person');
  $('bPerson').textContent = personText();
  $('bPerson').onclick = (e) => { M.person = M.person === 1 ? 3 : 1; e.target.textContent = personText(); sichern(); };
  $('bInfo').onclick = aendern(() => { const s = ['voll', 'kurz', 'aus']; M.info = s[(s.indexOf(M.info) + 1) % 3]; });
  // Auf dem Handy schließt das Menü nach einem Ortssprung (Blick frei)
  menueEl.addEventListener('click', (e) => {
    if (e.target.closest('.raster') && innerWidth < 700 && ORTSSPRUNG.test(e.target.id)) { M.auf = false; zeigen(); sichern(); }
  });
  zeigen();
  return { M, zeigen, sichern };
}
