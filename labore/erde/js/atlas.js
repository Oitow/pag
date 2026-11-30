import { BIOM_NAME } from './klima.js';
import { GESTEIN_NAME } from './geologie.js';
import { kartenPosition, landepunktVon, leseLandepunkt, pruefeLandepunkt, punktAufKarte, richtungVon } from './atlas-landung.js';
import { createRegionAbfrage } from './atlas-region.js';
import { zeichneRegion } from './atlas-region-karte.js';

const SPALTEN = 97, ZEILEN = 65;

export function createAtlas({ dialog, planet, zeichneKarte, lande }) {
  const $ = (s) => dialog.querySelector(s);
  const canvas = $('#atlas-karte'), marker = $('#atlas-marker');
  const form = $('form'), ebene = $('#atlas-ebene'), status = $('#atlas-status');
  const knopf = $('#atlas-landen'), auswahl = $('#atlas-auswahl');
  const weltKnopf = $('#atlas-welt'), regionKnopf = $('#atlas-region'), zentrierKnopf = $('#atlas-zentrieren');
  const kartenhinweis = $('#atlas-kartenhinweis'), waldOption = $('#atlas-wald');
  const breite = Math.min(1200, planet.radius), tiefe = breite * 2 / 3;
  let karteGezeichnet = false, region = null, raster = null;

  const eingabe = () => leseLandepunkt(form.elements.breite.value + ',' + form.elements.laenge.value);

  function markerPosition(punkt) {
    if (!region) return kartenPosition(punkt);
    const ort = region.position(richtungVon(punkt));
    if (!ort) return null;
    const x = 0.5 + ort.x / breite, y = 0.5 + ort.z / tiefe;
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
  }

  function auswerten() {
    const punkt = eingabe(), position = punkt && markerPosition(punkt);
    marker.hidden = !position;
    if (position) {
      marker.style.left = position.x * 100 + '%';
      marker.style.top = position.y * 100 + '%';
    }
    regionKnopf.disabled = !punkt;
    zentrierKnopf.disabled = !punkt;
    if (!punkt) {
      knopf.disabled = true;
      auswahl.textContent = '';
      status.textContent = 'Breite von −90 bis 90 und Länge von −180 bis 180 eingeben.';
      return null;
    }
    const daten = pruefeLandepunkt(planet, punkt);
    const oberflaeche = daten.lava > 0 ? 'Lava' : daten.wasserTiefe ? 'Wasser' : BIOM_NAME[daten.biom];
    const hoehe = daten.wasserTiefe ? Math.round(daten.wasserTiefe) + ' m tief' : Math.round(daten.hoehe) + ' m';
    auswahl.textContent = [oberflaeche, GESTEIN_NAME[daten.gestein], hoehe,
      Math.round(daten.temp) + ' °C', Math.round(daten.feuchte * 100) + ' % Feuchte'].join(' · ');
    knopf.disabled = !!daten.grund;
    status.textContent = daten.grund || 'Landung möglich.';
    return daten.grund ? null : { punkt, daten };
  }

  function waehle(punkt) {
    form.elements.breite.value = punkt.breite.toFixed(5);
    form.elements.laenge.value = punkt.laenge.toFixed(5);
    return auswerten();
  }

  function zeichne() {
    const regional = !!region;
    weltKnopf.setAttribute('aria-pressed', String(!regional));
    regionKnopf.setAttribute('aria-pressed', String(regional));
    zentrierKnopf.hidden = !regional;
    waldOption.hidden = !regional;
    kartenhinweis.hidden = !regional;
    canvas.dataset.karte = regional ? 'region' : 'welt';
    canvas.setAttribute('aria-label', regional ? 'Umgebungskarte' : 'Planetenkarte');
    if (region) {
      raster ??= region.raster(breite, tiefe, SPALTEN, ZEILEN);
      zeichneRegion(canvas, raster, ebene.value);
      kartenhinweis.textContent = `${Math.round(breite)} × ${Math.round(tiefe)} m · Norden oben · Blau zeigt Wasser`;
      if (ebene.value === 'Waldpotenzial') kartenhinweis.textContent += ' · Dunkelgrün zeigt günstiges Waldklima';
    } else {
      if (ebene.value === 'Waldpotenzial') ebene.value = 'Höhe';
      zeichneKarte(canvas, ebene.value);
    }
    karteGezeichnet = true;
  }

  function zeigeRegion() {
    const punkt = eingabe();
    if (!punkt) return;
    region = createRegionAbfrage(planet, punkt);
    raster = null;
    zeichne();
    auswerten();
  }

  canvas.addEventListener('click', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (region) {
      const [dx, dy, dz] = region.richtung((x - 0.5) * breite, (y - 0.5) * tiefe);
      waehle(landepunktVon({ x: dx, y: dy, z: dz }));
    } else waehle(punktAufKarte(x, y));
  });
  form.addEventListener('input', auswerten);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ziel = auswerten();
    if (!ziel) return;
    lande(ziel);
    dialog.close();
  });
  weltKnopf.addEventListener('click', () => {
    if (!region) return;
    region = null;
    raster = null;
    zeichne();
    auswerten();
  });
  regionKnopf.addEventListener('click', () => { if (!region) zeigeRegion(); });
  zentrierKnopf.addEventListener('click', zeigeRegion);
  ebene.addEventListener('change', zeichne);
  $('#atlas-schliessen').addEventListener('click', () => dialog.close());

  return {
    waehle,
    offen: () => dialog.open,
    zeige() {
      if (region) {
        // Graben und Aufschütten können seit dem letzten Öffnen die Umgebung geändert haben.
        raster = null;
        zeichne();
      } else if (!karteGezeichnet) zeichne();
      if (!dialog.open) dialog.showModal();
      auswerten();
    },
  };
}
