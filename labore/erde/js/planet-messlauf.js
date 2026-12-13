// Planet-Messlauf (Erde-Labor): die Messfahrt (Benchmark) – feste Strecke ab dem Startplatz, danach zurück wie vorher.
// Start per Grafik-Fenster oder ?mess=1 (2,5 s nach dem Laden). Die Fahrt selbst steht in messfahrt.js; hier hängt sie an die Szene.
import { createMessfahrt } from './messfahrt.js?v=mess1';
import { P } from './planet-schalter.js';

/**
 * k: { renderer, cam, vorn, R, spieler, zw, tempoEl, aufl, grafikWahl, boden, landeAufPlanet, setzeGehen, Getter+Setter: neigung, auto; Getter: heimat,
 *      kachelInfo }; für die Kostenprobe: bodenMat, fernMat, markenMat, natur (gruppe), grasTeppich (gruppe), wolken (kugel, darf null sein)
 */
export function createPlanetMesslauf(k) {
  const { renderer, cam, vorn, R, spieler, zw, tempoEl, aufl, grafikWahl, boden, landeAufPlanet } = k;
  let messVorher = null, messAuto = P.get('mess') === '1' ? 1 : 0;
  // Kostenprobe: Teil nur während renderer.render ausblenden (die Module setzen .visible jedes Bild selbst neu).
  // Objekte und Materialien haben beide .visible; ein Material aus = alle Kacheln/Punkte damit aus (auch im Schatten).
  function versteck(liste) {
    let alt = [];
    return {
      vor() { alt = liste().filter(Boolean).map((o) => [o, o.visible]); for (const [o] of alt) o.visible = false; },
      nach() { for (const [o, v] of alt) o.visible = v; alt = []; },
    };
  }
  let pixelVorher = 1, schattenVorher = false;
  const teile = {
    pixel: { start() { pixelVorher = renderer.getPixelRatio(); renderer.setPixelRatio(pixelVorher / 2); }, ende() { renderer.setPixelRatio(pixelVorher); } },
    gelaende: versteck(() => [k.bodenMat]),
    natur: versteck(() => [k.natur?.gruppe, k.fernMat, k.markenMat]),
    gras: versteck(() => [k.grasTeppich?.gruppe]),
    wolken: k.wolken ? versteck(() => [k.wolken.kugel]) : null,
    schatten: { vor() { schattenVorher = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; }, nach() { renderer.shadowMap.autoUpdate = schattenVorher; } },
  };
  const mess = createMessfahrt({
    renderer, teile,
    bereit() { const i = k.kachelInfo; return !!i && i.angezeigt > 0 && i.offen + i.laufend === 0; },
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
