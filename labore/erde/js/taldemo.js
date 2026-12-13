import { WELTZAUBER, URGEWALTEN } from './weltmagie.js?v=elm1';
import { createTalflug, findeTalachse } from './talflug.js';
import { createTalzauber } from './talzauber.js?v=elm1';

const LICHT = {
  tag: [13, 'klar'],
  morgen: [6.1, 'nebel'],
  abend: [18.3, 'klar'],
  nacht: [0.8, 'klar'],
};

export function createTaldemo(optionen) {
  let route;
  function flugroute() {
    route ??= createTalflug({ ...optionen, ...findeTalachse(optionen.geo, optionen.gitter, optionen) });
    return route;
  }
  // Die Hordenmodelle und Effekte kommen erst beim ersten Zauber in den Speicher.
  let zauber;
  const $ = (id) => document.getElementById(id);
  const panel = $('taldemo');
  const werkzeuge = $('talwerkzeuge'), visier = $('talvisier');
  const flug = $('talflug'), station = $('talstation'), info = $('talinfo'), meldung = $('talmeldung');
  const knoepfe = [...panel.querySelectorAll('[data-zauber]')];
  let status = '', infoZeit = 0;
  function beschrifte() {
    const text = route?.aktiv ? 'Flug pausieren' : route?.fertig ? 'Flug neu starten' : route ? 'Flug fortsetzen' : 'Talflug starten';
    if (flug.textContent !== text) flug.textContent = text;
    const fase = route?.aktiv ? 'Flug ' + route.fortschritt + ' %' : route?.fertig ? 'Feuerprobe' : 'Freiflug';
    const neu = fase + ' · ' + (zauber?.lebend ?? 0) + ' Gegner · ' + (zauber?.krater ?? 0) + ' Krater' + (zauber?.belagerung ?? '');
    if (neu !== status) { status = neu; info.textContent = neu; }
  }
  function wechsel() {
    if (route?.aktiv) route.pause();
    else if (!route || route.fertig) flugroute().start();
    else route.weiter();
    beschrifte();
  }
  function feuerprobe() { flugroute().feuerprobe(); beschrifte(); }
  function wirke(art) {
    route?.pause();
    zauber ??= createTalzauber({
      ...optionen,
      melde(text) { meldung.textContent = text; },
      beiMeteor(krater) { meldung.textContent = krater ? 'Meteor eingeschlagen · Krater entstanden.' : 'Meteor eingeschlagen.'; },
    });
    meldung.textContent = zauber.wirke(art);
    beschrifte();
    return meldung.textContent;
  }
  function zeige(an) {
    const inhalt = $('talpanel');
    panel.hidden = !an && !optionen.testflug;
    document.body.classList.toggle('taldemo-aktiv', an);
    inhalt.hidden = !an;
    visier.hidden = inhalt.hidden;
    werkzeuge.setAttribute('aria-expanded', String(!inhalt.hidden));
  }
  werkzeuge.onclick = () => zeige($('talpanel').hidden);
  $('talwelt').hidden = !optionen.testflug;
  $('talwelt').href = optionen.ruecklink;
  flug.onclick = wechsel;
  station.onclick = feuerprobe;
  $('tallicht').onchange = (e) => optionen.licht(...LICHT[e.target.value]);
  const buch = $('talbuch');
  for (const [name, def] of Object.entries(WELTZAUBER)) {
    buch.add(new Option(def.name, name));
  }
  for (const [art, name] of Object.entries(URGEWALTEN)) buch.add(new Option(name, art));
  buch.add(new Option('Bannstein verteidigen', 'bannstein'));
  $('talwirken').onclick = () => wirke(buch.value);
  knoepfe.forEach((knopf) => { knopf.onclick = () => wirke(knopf.dataset.zauber); });
  addEventListener('keydown', (e) => {
    if ($('talpanel').hidden || panel.hidden || document.body.classList.contains('menueAuf')) return;
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,select,textarea,[contenteditable]')) return;
    if (/^Digit[1-6]$/.test(e.code)) wirke(knoepfe[+e.code.at(-1) - 1].dataset.zauber);
  });
  if (optionen.testflug) {
    flugroute().start();
    optionen.licht(...LICHT.tag);
  } else {
    $('talmeldung').textContent = 'Auf Gelände in 220 m Reichweite zielen. Krater werden im Spielstand gespeichert.';
  }
  panel.hidden = false;
  visier.hidden = false;
  beschrifte();
  return {
    oeffne() { zeige(true); },
    flug(dt) { route?.update(dt); },
    feuerprobe,
    wirke,
    einklappen() { zeige(false); },
    get gegner() { return zauber?.lebend ?? 0; },
    pause() { route?.pause(); },
    update(dt, hoehePx) {
      zauber?.update(dt, hoehePx);
      infoZeit += dt;
      if (infoZeit >= 0.2) { infoZeit = 0; beschrifte(); }
    },
  };
}
