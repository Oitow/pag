// Erweiterung flussFurt: Flusspegel steigt bei Regen, Furten werden tiefer und reißender.
// Veröffentlicht welt.dienste.wasserAmSpieler = { tiefe, stroemung, furt } (null an Land). Nass/Kälte macht das Überlebensmodul.
// Wirkung auf Bewegung: im Wasser langsamer + seitliche Abdrift (Standard-Laufen bleibt, wir korrigieren davor).
import { createFlussPegel, furt } from './fluss-pegel.js';

const GEH_TEMPO = 4.2;   // wie in planet.js (Basis-Laufgeschwindigkeit m/s)
const MAX_DH = 24;       // größere Zeitsprünge (Nacht überspringen) nicht rechnen

export function createFlussFurt(welt) {
  const pegel = createFlussPegel();
  let uhrVorher = null, aktuell = null, text = '';
  const p = new welt.THREE.Vector3(), q = new welt.THREE.Vector3(), quer = new welt.THREE.Vector3(), drift = new welt.THREE.Vector3();

  const probeBei = (v) => { const l = v.length() || 1; return welt.planet.probe(v.x / l, v.y / l, v.z / l, 1); };

  function messe() {
    const c = welt.cam, pr = probeBei(c);
    if (!pr.fluss || !Number.isFinite(pr.wasser)) return null;
    const tiefe = pr.wasser + pegel.anstieg - pr.h;
    if (tiefe < 0.05) return null;
    const stroemung = klemme01(0.45 + 0.55 * pegel.anstieg / 1.2);
    return { tiefe, stroemung, furt: furt({ tiefe, stroemung }) };
  }

  function update() {
    const uhr = welt.zw.uhr, jetzt = uhr.tag * 24 + uhr.stunde;
    const dh = uhrVorher == null ? 0 : jetzt - uhrVorher;
    uhrVorher = jetzt;
    if (dh > 0 && dh <= MAX_DH) pegel.update(dh, welt.zw.wetter.regen);
    aktuell = messe();
    welt.dienste.wasserAmSpieler = aktuell;
    if (!aktuell) { text = ''; return; }
    const t = aktuell.tiefe, s = aktuell.stroemung;
    const tiefeText = t < 0.25 ? 'knöchelhoch' : t <= 0.5 ? 'knietief' : t < 1.1 ? 'hüfttief' : 'tief';
    text = `Wasser ${tiefeText} · Strömung ${s < 0.4 ? 'schwach' : s < 0.7 ? 'mittel' : 'stark'}${aktuell.furt.gehbar ? '' : ' · nicht gehbar'}`;
  }

  function bewegung(dt, e) {
    if (!aktuell || !welt.spieler().gehen) return false;
    const f = aktuell.furt;
    // Bremsen: Standard-Laufen addiert danach die volle Strecke, wir ziehen den Anteil (1 − tempo) vorher ab
    const l = Math.hypot(e.vor, e.seit);
    if (l > 0 && !welt.spieler().schwimmt) {   // Schwimmen bremst planet.js schon selbst (× 0,45) – sonst liefe man rückwärts
      const rechts = quer.crossVectors(welt.vorn, welt.oben).normalize();
      const k = (1 - f.tempo) * GEH_TEMPO * e.tempo * dt * Math.min(l, 1) / l;
      welt.cam.addScaledVector(welt.vorn, -e.vor * k).addScaledVector(rechts, -e.seit * k);
    }
    // Abdrift: talwärts nach Wasserspiegel (zwei Proben, 4 m), sonst keine
    if (f.abdrift > 0.01) {
      const rechts = quer.crossVectors(welt.vorn, welt.oben).normalize();
      const w0 = probeBei(welt.cam).wasser;
      const wv = probeBei(p.copy(welt.cam).addScaledVector(welt.vorn, 4)).wasser;
      const wr = probeBei(q.copy(welt.cam).addScaledVector(rechts, 4)).wasser;
      if (Number.isFinite(w0) && Number.isFinite(wv) && Number.isFinite(wr)) {
        drift.set(0, 0, 0).addScaledVector(welt.vorn, -(wv - w0)).addScaledVector(rechts, -(wr - w0));
        if (drift.length() > 1e-4) welt.cam.addScaledVector(drift.normalize(), f.abdrift * dt);
      }
    }
    return false;
  }

  return {
    name: 'flussFurt', update, bewegung, hud: () => text,
    zustand: () => pegel.zustand(), lade: (z) => pegel.lade(z),
    dispose() { if (welt.dienste.wasserAmSpieler === aktuell) welt.dienste.wasserAmSpieler = null; },
  };
}

function klemme01(x) { return Math.min(1, Math.max(0, x)); }
