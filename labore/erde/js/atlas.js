import { BIOM_NAME, biom } from './klima.js';
import { GESTEIN_NAME } from './geologie.js';
import { kartenPosition, leseLandepunkt, pruefeLandepunkt, punktAufKarte } from './atlas-landung.js';

export function createAtlas({ dialog, planet, zeichneKarte, lande }) {
  const $ = (s) => dialog.querySelector(s);
  const canvas = $('#atlas-karte'), marker = $('#atlas-marker');
  const form = $('form'), ebene = $('#atlas-ebene'), status = $('#atlas-status');
  const knopf = $('#atlas-landen'), auswahl = $('#atlas-auswahl');
  let karteGezeichnet = false;

  function auswerten() {
    const punkt = leseLandepunkt(form.elements.breite.value + ',' + form.elements.laenge.value);
    marker.hidden = !punkt;
    if (!punkt) {
      knopf.disabled = true;
      auswahl.textContent = '';
      status.textContent = 'Breite von −90 bis 90 und Länge von −180 bis 180 eingeben.';
      return null;
    }
    const { x, y } = kartenPosition(punkt);
    marker.style.left = x * 100 + '%';
    marker.style.top = y * 100 + '%';
    const daten = pruefeLandepunkt(planet, punkt);
    auswahl.textContent = [
      BIOM_NAME[biom(daten.temp, daten.feuchte)], GESTEIN_NAME[daten.gestein],
      Math.round(daten.hoehe) + ' m', Math.round(daten.temp) + ' °C', Math.round(daten.feuchte * 100) + ' % Feuchte',
    ].join(' · ');
    knopf.disabled = !!daten.grund;
    status.textContent = daten.grund || 'Landung möglich.';
    return daten.grund ? null : { punkt, daten };
  }

  function waehle(punkt) {
    form.elements.breite.value = punkt.breite.toFixed(5);
    form.elements.laenge.value = punkt.laenge.toFixed(5);
    return auswerten();
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    waehle(punktAufKarte((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));
  });
  form.addEventListener('input', auswerten);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ziel = auswerten();
    if (!ziel) return;
    lande(ziel);
    dialog.close();
  });
  $('#atlas-schliessen').addEventListener('click', () => dialog.close());
  ebene.addEventListener('change', () => zeichneKarte(canvas, ebene.value));
  return {
    waehle,
    offen: () => dialog.open,
    zeige() {
      if (!karteGezeichnet) {
        zeichneKarte(canvas, ebene.value);
        karteGezeichnet = true;
      }
      if (!dialog.open) dialog.showModal();
      auswerten();
    },
  };
}
