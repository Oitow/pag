// Erweiterung flussFurt: Flusspegel steigt bei Regen, Furten werden tiefer und reißender.
// Veröffentlicht welt.dienste.wasserAmSpieler = { tiefe, stroemung, furt } (null an Land). Nass/Kälte macht das Überlebensmodul.
// Wirkung auf Bewegung: planet.js liest furt.tempo und drift (langsamer, seitliche Abdrift) – mit Kollision.
import { createFlussPegel, furt } from './fluss-pegel.js';

const MAX_DH = 24;       // größere Zeitsprünge (Nacht überspringen) nicht rechnen
const TEST_PEGEL = (() => { try { const q = new URLSearchParams(globalThis.location?.search ?? ''); return q.get('test') === '1' && q.has('pegel') ? Math.min(1.2, Math.max(0, +q.get('pegel') || 0)) : null; } catch { return null; } })();   // ?test=1&pegel=<m>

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

  function update(dt = 0) {
    const uhr = welt.zw.uhr, jetzt = uhr.tag * 24 + uhr.stunde;
    const dh = uhrVorher == null ? 0 : jetzt - uhrVorher;
    uhrVorher = jetzt;
    if (dh > 0 && dh <= MAX_DH) pegel.update(dh, welt.zw.wetter.regen);
    if (TEST_PEGEL != null) pegel.lade({ speicher: TEST_PEGEL / 1.2, pegel: TEST_PEGEL / 1.2 });   // ?test=1&pegel=<m> erzwingt den Anstieg
    welt.dienste.flussAnstieg = pegel.anstieg;   // Meter; planet.js reicht ihn an den Gelände-Shader
    aktuell = messe();
    driftRichtung(dt);
    if (aktuell) aktuell.drift = driftDa ? drift : null;   // Einheitsvektor (absolut) oder null
    welt.dienste.wasserAmSpieler = aktuell;
    if (!aktuell) { text = ''; return; }
    const t = aktuell.tiefe, s = aktuell.stroemung;
    const tiefeText = t < 0.25 ? 'knöchelhoch' : t <= 0.5 ? 'knietief' : t < 1.1 ? 'hüfttief' : 'tief';
    text = `Wasser ${tiefeText} · Strömung ${s < 0.4 ? 'schwach' : s < 0.7 ? 'mittel' : 'stark'}${aktuell.furt.gehbar ? '' : ' · nicht gehbar'}`;
  }

  // Abdrift-Richtung: talwärts nach Wasserspiegel (drei Proben, 4 m), nur alle 0,2 s neu – schont schwache Handys.
  // Dieses Modul bewegt die Kamera NICHT selbst: planet.js rechnet furt.tempo und drift in den normalen Schritt ein,
  // damit Wand-, Hindernis- und Bodenprüfung danach greifen.
  let driftT = 0, driftDa = false;
  function driftRichtung(dt) {
    if ((driftT -= dt) > 0) return;
    driftT = 0.2; driftDa = false;
    if (!aktuell || aktuell.furt.abdrift <= 0.01) return;
    const oben = welt.oben, vorn = welt.vorn, rechts = quer.crossVectors(vorn, oben).normalize();
    const w0 = probeBei(welt.cam).wasser;
    const wv = probeBei(p.copy(welt.cam).addScaledVector(vorn, 4)).wasser;
    const wr = probeBei(q.copy(welt.cam).addScaledVector(rechts, 4)).wasser;
    if (!Number.isFinite(w0) || !Number.isFinite(wv) || !Number.isFinite(wr)) return;
    drift.set(0, 0, 0).addScaledVector(vorn, -(wv - w0)).addScaledVector(rechts, -(wr - w0));
    if (drift.length() > 1e-4) { drift.normalize(); driftDa = true; }
  }

  return {
    name: 'flussFurt', update, hud: () => text,
    zustand: () => pegel.zustand(), lade: (z) => pegel.lade(z),
    dispose() { if (welt.dienste.wasserAmSpieler === aktuell) welt.dienste.wasserAmSpieler = null; },
  };
}

function klemme01(x) { return Math.min(1, Math.max(0, x)); }
