// Planet-Messlauf (Erde-Labor): die Messfahrt (Benchmark) – feste Strecke ab dem Startplatz, danach zurück wie vorher.
// Start per Grafik-Fenster oder ?mess=1 (2,5 s nach dem Laden). Die Fahrt selbst steht in messfahrt.js; hier hängt sie an die Szene.
import { createMessfahrt } from './messfahrt.js';
import { P } from './planet-schalter.js';

/**
 * k: { renderer, cam, vorn, R, spieler, zw, tempoEl, aufl, grafikWahl, boden, landeAufPlanet, setzeGehen, Getter+Setter: neigung, auto; Getter: heimat }
 */
export function createPlanetMesslauf(k) {
  const { renderer, cam, vorn, R, spieler, zw, tempoEl, aufl, grafikWahl, boden, landeAufPlanet } = k;
  let messVorher = null, messAuto = P.get('mess') === '1' ? 1 : 0;
  const mess = createMessfahrt({
    renderer,
    start() {
      messVorher = { cam: cam.clone(), vorn: vorn.clone(), neigung: k.neigung, gehen: spieler.gehen, uhr: zw.uhr.zustand(), tempo: tempoEl.value, heimat: k.heimat.clone() };
      tempoEl.value = 0;
      aufl.pausiere(true);   // feste, schärfste Auflösung: Ergebnisse bleiben vergleichbar
      landeAufPlanet({ richtung: k.heimat.toArray(), hoehe: boden(k.heimat) });   // Startplatz, Blick wie beim Spielstart
      zw.stelleOrtszeit(k.heimat.toArray(), 10);
    },
    ende() {
      const v = messVorher; messVorher = null; k.auto = null;
      cam.copy(v.cam); vorn.copy(v.vorn); k.neigung = v.neigung; k.heimat.copy(v.heimat);
      k.setzeGehen(v.gehen); zw.uhr.lade(v.uhr); tempoEl.value = v.tempo;
      aufl.pausiere(false);
    },
    hoch(m) { k.setzeGehen(false); k.auto = null; const d = cam.clone().normalize(); cam.copy(d).multiplyScalar(R + boden(d) + m); },
    abstieg(m) { k.setzeGehen(false); const d = cam.clone().normalize(); cam.copy(d).multiplyScalar(R + boden(d) + m); k.auto = { stufen: [2], pause: 0, punkt: d }; },
    info() {
      const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return { grafik: grafikWahl.stufe, pixel: +aufl.pixel.toFixed(2), takt: aufl.takt, breite: renderer.domElement.width, hoehe: renderer.domElement.height,
        gpuName: String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 60) };
    },
  });
  /** ?mess=1: 2,5 s nach dem Laden starten (je Bild aufrufen). */
  function autostart(jetzt, geladen) {
    if (messAuto === 1 && geladen) messAuto = jetzt;
    else if (messAuto > 1 && jetzt - messAuto > 2500) { messAuto = 0; mess.starte(); }
  }
  return { mess, autostart };
}
