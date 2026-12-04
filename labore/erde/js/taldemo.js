import { createTalflug, findeTalachse } from './talflug.js';
import { createTalzauber } from './talzauber.js';

const LICHT = {
  tag: [13, 'klar'],
  morgen: [6.1, 'nebel'],
  abend: [18.3, 'klar'],
  nacht: [0.8, 'klar'],
};

export function createTaldemo(optionen) {
  const tal = findeTalachse(optionen.geo, optionen.gitter, optionen);
  const route = createTalflug({ ...optionen, ...tal });
  // Die Hordenmodelle und Effekte kommen erst beim ersten Zauber in den Speicher.
  let zauber;
  const $ = (id) => document.getElementById(id);
  const panel = $('taldemo');
  const werkzeuge = $('talwerkzeuge'), visier = $('talvisier');
  const flug = $('talflug'), station = $('talstation'), info = $('talinfo'), meldung = $('talmeldung');
  const knoepfe = [...panel.querySelectorAll('[data-zauber]')];
  let status = '', infoZeit = 0;
  function beschrifte() {
    const text = route.aktiv ? 'Flug pausieren' : route.fertig ? 'Flug neu starten' : 'Flug fortsetzen';
    if (flug.textContent !== text) flug.textContent = text;
    const fase = route.aktiv ? 'Flug ' + route.fortschritt + ' %' : route.fertig ? 'Feuerprobe' : 'Freiflug';
    const neu = fase + ' · ' + (zauber?.lebend ?? 0) + ' Gegner · ' + (zauber?.krater ?? 0) + ' Krater';
    if (neu !== status) { status = neu; info.textContent = neu; }
  }
  function wechsel() {
    if (route.aktiv) route.pause();
    else if (route.fertig) route.start();
    else route.weiter();
    beschrifte();
  }
  function feuerprobe() { route.feuerprobe(); beschrifte(); }
  function wirke(art) {
    route.pause();
    zauber ??= createTalzauber({
      ...optionen,
      beiMeteor(krater) { meldung.textContent = krater ? 'Meteor eingeschlagen · Krater entstanden.' : 'Meteor eingeschlagen.'; },
    });
    meldung.textContent = zauber.wirke(art);
    beschrifte();
  }
  werkzeuge.onclick = () => {
    const inhalt = $('talpanel');
    inhalt.hidden = !inhalt.hidden;
    visier.hidden = inhalt.hidden;
    werkzeuge.setAttribute('aria-expanded', String(!inhalt.hidden));
  };
  $('talwelt').href = optionen.ruecklink;
  flug.onclick = wechsel;
  station.onclick = feuerprobe;
  $('tallicht').onchange = (e) => optionen.licht(...LICHT[e.target.value]);
  knoepfe.forEach((knopf) => { knopf.onclick = () => wirke(knopf.dataset.zauber); });
  addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,select,button,textarea,[contenteditable]')) return;
    if (/^Digit[1-6]$/.test(e.code)) wirke(knoepfe[+e.code.at(-1) - 1].dataset.zauber);
  });
  route.start();
  optionen.licht(...LICHT.tag);
  panel.hidden = false;
  visier.hidden = false;
  beschrifte();
  return {
    flug: route.update,
    feuerprobe,
    pause() { route.pause(); },
    update(dt, hoehePx) {
      zauber?.update(dt, hoehePx);
      infoZeit += dt;
      if (infoZeit >= 0.2) { infoZeit = 0; beschrifte(); }
    },
  };
}
