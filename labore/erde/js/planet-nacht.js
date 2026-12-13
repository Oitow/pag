// Planet-Nacht (Erde-Labor): „Die erste Stunde“ und die erste Nacht – Lage aus Inventar, Feuer, Sonne und Fluss, der
// Knopf „Am Feuer warten“, das Wiederherstellen des gespeicherten Standorts. Der Zustand (Nacht-Probe, Flussstellen, Zähler)
// liegt in `n`; was planet.js später setzt (Handfeuer, Heimat, Neigung …) kommt über Getter/Setter von `k`.
import * as THREE from 'three';
import { createErsteNacht, NACHT_TEMPO } from './erste-nacht.js';

/**
 * k: { spieler, cam, oben, vorn, boden, R, zw, inventar, erwWelt, ersteStunde, ERSTE_STUNDE, ERSTNACHT, melde, speichern, sonneZu, setzeGehen,
 *      Getter: handfeuer, heimat, planet, AUGE, letzterOrt; Getter+Setter: neigung }
 */
export function createPlanetNacht(k) {
  const { spieler, cam, oben, vorn, boden, R, zw, inventar, erwWelt, ersteStunde, ERSTE_STUNDE, ERSTNACHT, melde, speichern } = k;
  const n = { nachtProbe: ERSTNACHT || ERSTE_STUNDE ? createErsteNacht() : null, nachtTempoVorher: null, nachtHerkunft: null, nachtKnopf: null, nachtStatus: '',
    flussBesucht: null, flussNass: null, stundeT: 0 };   // Fluss: wo der Spieler ihn erreicht hat / hineingewatet ist (absolut)
  function nachtLage() {
    return { gehen: spieler.gehen, tot: !!erwWelt.dienste.ueberleben?.tot, feuer: Math.max(erwWelt.dienste.bau?.waermeBei(cam) ?? 0, k.handfeuer?.waermeBei(cam) ?? 0),
      sonne: zw.sonne.dot(n.nachtHerkunft ?? oben), zeit: zw.uhr.tag * 24 + zw.uhr.stunde };
  }
  // Erste Stunde: Lage aus Inventar, Feuer, Sonne und Fluss → ein Ziel-Satz (Tagebuch-Zeile liest dienste.ersteStunde)
  function stundeAktualisieren() {
    if (!ersteStunde || !n.nachtHerkunft) return;
    const w = erwWelt.dienste.wasserAmSpieler;
    if ((n.stundeT += 1) % 15 === 0 && !n.flussBesucht) {   // ~4×/s: steht man in einer Flusszelle (auch trocken am Ufer)?
      const l = cam.length(), pr = k.planet.probe(cam.x / l, cam.y / l, cam.z / l, 1);
      if (pr.fluss) n.flussBesucht = cam.clone();
    }
    if (w && !n.flussBesucht) n.flussBesucht = cam.clone();
    if (w && w.tiefe >= 0.3 && !n.flussNass) { n.flussNass = cam.clone(); }
    const weg = n.flussBesucht ? cam.distanceTo(n.flussBesucht) : 0;
    // gequert: nach dem Waten an Land, weiter vom Lager weg als die Einstiegsstelle (nicht zurück zum Ausgangsufer)
    const gequert = !!n.flussNass && !w && cam.distanceTo(n.flussNass) > 15 && cam.distanceTo(k.heimat.clone().multiplyScalar(cam.length())) > n.flussNass.distanceTo(k.heimat.clone().multiplyScalar(cam.length())) + 10;
    const r = ersteStunde.bild({
      steine: inventar.zaehle('steine'), stoecke: inventar.zaehle('stoecke'), holz: inventar.zaehle('holz'), hatAxt: inventar.hat('axt', 1),
      feuerBrennt: ['flamme', 'glut'].includes(k.handfeuer?.info.phase) || (erwWelt.dienste.bau?.waermeBei(cam) ?? 0) > 0,
      sonne: zw.sonne.dot(oben), tot: !!erwWelt.dienste.ueberleben?.tot,
      amFluss: !!n.flussBesucht, flussGequert: gequert, flussUmgangen: !n.flussNass && weg > 400,
    });
    erwWelt.dienste.ersteStunde = r;
    if (r.neu) { melde(r.ziel); speichern(); }
    // Standort merken: zu Fuß, lebend, auf festem Boden; gesichert alle ~10 s, wenn man sich > 5 m bewegt hat
    if (n.stundeT % 600 === 0 && spieler.gehen && spieler.amBoden && !spieler.schwimmt) {
      const alt = k.letzterOrt && new THREE.Vector3().fromArray(k.letzterOrt.cam);
      if (!alt || alt.distanceTo(cam) > 5) speichern();   // spielstandDaten() liest den Standort frisch (ortJetzt)
    }
  }
  // Gespeicherten Standort wiederherstellen (nach dem Wildstart, damit Feuerplatz und Uhr schon stehen)
  function stelleGespeichertenOrt(o) {
    if (!o || !Array.isArray(o.cam) || o.cam.length !== 3 || !o.cam.every(Number.isFinite)) return false;
    const d = new THREE.Vector3().fromArray(o.cam).normalize();
    oben.copy(d);
    cam.copy(d).multiplyScalar(R + boden(d) + k.AUGE);   // auf den heutigen Boden setzen (Eingriffe, Kacheln)
    // Nur einen tatsächlich freien Innenraum wieder betreten. Alte Stände und
    // fehlende Höhlen fallen auf die heutige Oberfläche zurück.
    const alt = new THREE.Vector3().fromArray(o.cam);
    if (k.stollen && alt.length() < cam.length() && k.stollen.abstand(...o.cam) < -0.15) {
      const h = k.stollen.boden(alt, k.AUGE);
      if (Number.isFinite(h) && Math.abs(alt.length() - R - k.AUGE - h) < 0.6) {
        const ziel = d.clone().multiplyScalar(R + h + k.AUGE);
        if (k.stollen.abstand(ziel.x, ziel.y, ziel.z) < -0.15) cam.copy(ziel);
      }
    }
    if (Array.isArray(o.heimat) && o.heimat.every(Number.isFinite)) k.heimat.fromArray(o.heimat).normalize();
    const v = Array.isArray(o.vorn) ? new THREE.Vector3().fromArray(o.vorn).projectOnPlane(d) : null;
    if (v && v.lengthSq() > 1e-8) vorn.copy(v.normalize()); else vorn.projectOnPlane(d).normalize();
    k.neigung = -0.07;
    k.setzeGehen(true);
    spieler.amBoden = true;
    k.sonneZu(d);
    return true;
  }
  function nachtAktualisieren() {
    stundeAktualisieren();
    if (!n.nachtProbe || !n.nachtHerkunft) return;
    if (ERSTE_STUNDE && n.nachtProbe.status === 'gescheitert') n.nachtProbe = createErsteNacht();   // Standardspiel: nach dem Tod neue Chance
    const lage = nachtLage(), vorher = n.nachtProbe.status, status = n.nachtProbe.bild(lage);
    if (!n.nachtProbe.wartet && n.nachtTempoVorher !== null) { zw.tempo = n.nachtTempoVorher; n.nachtTempoVorher = null; }
    if (n.nachtKnopf) {
      const text = n.nachtProbe.wartet ? 'Warten beenden' : 'Am Feuer warten';
      if (n.nachtKnopf.textContent !== text) { n.nachtKnopf.textContent = text; n.nachtKnopf.classList.toggle('on', n.nachtProbe.wartet); }
      n.nachtKnopf.hidden = !(n.nachtProbe.wartet || (lage.feuer >= 12 && n.nachtProbe.status === 'offen'));   // nur am warmen Feuer zeigen
    }
    if (status !== vorher) melde(status === 'geschafft' ? 'Die erste Nacht ist überstanden.' : ERSTE_STUNDE ? 'Die Nacht hat dich erwischt. Mach ein Feuer, bevor es dunkel wird.' : 'Erste Nacht gescheitert. Neu laden zum Wiederholen.', status === 'geschafft');
    if (ERSTE_STUNDE) { n.nachtStatus = ''; return; }   // im Standardspiel spricht nur die Ziel-Zeile
    n.nachtStatus =status === 'geschafft' ? 'Erste Nacht überstanden' : status === 'gescheitert' ? 'Erste Nacht gescheitert' :
      n.nachtProbe.wartet ? 'Warten am Feuer bis zum Morgen …' : lage.feuer >= 12 ? 'Am Feuer: warm · „Am Feuer warten“' :
      inventar.hat('holz', 3) ? 'Erste Nacht: 5 Steine + 3 Holz fürs Feuer' : 'Erste Nacht: sammeln → Steinaxt → Holz';
  }
  /** Knopf „Am Feuer warten“ (nach createErweiterungen, weil erwWelt.knopf die Leiste braucht). */
  function richteKnopfEin() {
    if (n.nachtProbe) n.nachtKnopf = erwWelt.knopf('aNacht', 'Am Feuer warten', () => {
      if (n.nachtProbe.wartet) { n.nachtProbe.stop(); nachtAktualisieren(); return; }
      if (!n.nachtHerkunft || !erwWelt.dienste.ueberleben || !n.nachtProbe.warte(nachtLage())) {
        melde(n.nachtProbe.status === 'offen' ? 'Geh zu Fuß näher an ein Lagerfeuer.' : 'Diese Nacht ist beendet.', false);
        return;
      }
      n.nachtTempoVorher = zw.tempo;
      zw.tempo = NACHT_TEMPO;
    }, { gruppe: 'kontext' });
    if (n.nachtKnopf) n.nachtKnopf.hidden = true;   // erscheint am warmen Feuer (nachtAktualisieren)
  }
  /** Gespeicherte Erste-Stunde-Daten laden (Fluss-Stellen). */
  function ladeStunde(stand) {
    if (ersteStunde && stand?.stunde) {
      ersteStunde.lade(stand.stunde);
      if (stand.stunde.fluss) n.flussBesucht = new THREE.Vector3().fromArray(stand.stunde.fluss);
      if (stand.stunde.nass) n.flussNass = new THREE.Vector3().fromArray(stand.stunde.nass);
    }
  }
  return { n, nachtLage, nachtAktualisieren, stelleGespeichertenOrt, richteKnopfEin, ladeStunde };
}
