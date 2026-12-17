// Planet-HUD-Text (Erde-Labor): Ortsinfo (Gestein, Biom/Gewässer, Temperatur, Feuchte, Boden-Schichten, Wachstum), Flusskehre-Wegweiser,
// Lebensanzeige und der Info-Text oben links (kurz/voll, 4× pro Sekunde). `s` hält die Textzustände; `bild(jetzt, dt, v)` kommt
// einmal je Bild aus planet.js mit den aktuellen Messwerten `v` (geladen, hoeheBoden, g2, ueberMeer, tempoAnzeige, info, fps).
import { createHudTakt } from './planet-hud.js';
import { biom, BIOM_NAME, ortszeit } from './klima.js';
import { KLIMAZONEN } from './klimazonen.js?v=20261211-k0';
import { GESTEIN_NAME } from './geologie.js';
import { waechstHier } from './wachstum.js';
import { STOFFE } from './boden.js';
import { laenge } from './mass.js';
import { P } from './planet-schalter.js';

/**
 * k: { R, SEED, MAX_STUFE, geo, geoMs, renderer, spieler, cam, oben, vorn, rechts, aktionen, natur, streuDa, kz, aufl, mess, schatten, zw, ns, ah,
 *      inventarText, erwWelt, MENUE, FLUSSKEHRE, bildzeiten, daemmerAnOrt, Getter: planet, erw, flusskehre; Getter+Setter: flussZiel }
 */
export function createPlanetHud(k) {
  const { R, SEED, MAX_STUFE, geo, geoMs, renderer, spieler, cam, oben, vorn, rechts, aktionen, natur, streuDa, kz, aufl, mess, schatten, zw, ns, ah,
    inventarText, erwWelt, MENUE, FLUSSKEHRE, bildzeiten, daemmerAnOrt } = k;
  const hudTakt = createHudTakt({ el: document.getElementById('ortInfo'), hz: 4 });
  const vital = document.getElementById('vital');
  const vitalMeter = ['vLeben', 'vSatt', 'vWasser'].map(id => document.getElementById(id));
  const s = { ortT: 1, ortText: '', schattenQuote: '–', bodenText: '', waechstText: '', messwertText: '', letzteMessanzeige: 0, flussHinweis: '' };
  /** Was ist hier? Gestein, Biom/Gewässer, Temperatur, Feuchte – direkt aus der Geologie. */
  const klimaHier = { tMittel: 10, feuchte: 0.5 };
  function ortsInfo(d) {
    const p = k.planet.probe(d.x, d.y, d.z, 2);
    klimaHier.tMittel = p.temp; klimaHier.feuchte = p.feuchte;
    if (spieler.gehen) {
      const u = aktionen.untergrund(d.clone().multiplyScalar(R + p.h));
      let t = 0;
      s.bodenText = u.schichten.map((x) => { const s = `${STOFFE[x.stoff].name}${x.dicke < 1e9 ? ' ' + x.dicke.toFixed(1) + ' m' : ''}`; t += x.dicke; return s; }).join(' · ') + (u.tiefe > 0.05 ? ` (gegraben ${u.tiefe.toFixed(1)} m)` : '');
      const w = waechstHier(p.temp, p.feuchte);
      s.waechstText = w.length ? w.slice(0, 6).join(', ') : 'kaum etwas';
    }
    let was;
    if (p.wasser > p.h + 0.05) was = p.meer ? 'Meer' : p.fluss ? 'Fluss' : 'See';
    else {
      const zo = k.planet.zone?.(d.x, d.y, d.z, p);   // Klimazone (klimazonen.js) vor dem Grundbiom
      was = daemmerAnOrt(d, cam.length() - R - p.h) > 0.60 ? 'Dämmerwald' : zo && zo.w > 0.5 ? KLIMAZONEN[zo.i].name : BIOM_NAME[biom(p.temp, p.feuchte)];
    }
    const tiefe = p.wasser > p.h ? ` · ${Math.round(p.wasser - p.h)} m tief` : '';
    return `${was} · ${GESTEIN_NAME[p.gestein]} · ${p.temp.toFixed(0)} °C · Feuchte ${Math.round(p.feuchte * 100)} %${tiefe}${spieler.gehen ? (spieler.schwimmt ? ' · schwimmend' : ' · zu Fuß') : ''}`;
  }

  function flussWegweiser() {
    const weg = k.flusskehre?.weg;
    if (!weg?.length) return '';
    const abstand = i => {
      const [x,y,z] = weg[i].richtung;
      return R * Math.hypot(x-oben.x,y-oben.y,z-oben.z);
    };
    if (abstand(k.flussZiel) < 11) k.flussZiel = Math.min(weg.length-1,k.flussZiel + 3);
    const d = abstand(k.flussZiel);
    if (k.flussZiel === weg.length-1 && d < 11) return 'Flussufer erreicht';
    const [x,y,z] = weg[k.flussZiel].richtung;
    const richtung = Math.atan2(x*rechts.x+y*rechts.y+z*rechts.z,x*vorn.x+y*vorn.y+z*vorn.z);
    const symbol = ['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(richtung*4/Math.PI)+8)%8];
    return `${symbol} Flusskehre · ${laenge(d)} zum nächsten Wegpunkt`;
  }
  /** Je Bild: Ortsinfo alle 0,3 s, Lebensbalken, Info-Text (4×/s). */
  function bild(jetzt, dt, v) {
    const { geladen, hoeheBoden, g2, ueberMeer, tempoAnzeige, info, fps } = v;
    const r = renderer.info.render;
    s.ortT += dt;
    if (s.ortT > 0.3) { s.ortT = 0; s.ortText = ortsInfo(oben); if (MENUE.info === 'voll') ah.invText = inventarText(); s.schattenQuote = Math.round(100 * schatten.quote()) + ' %'; if (FLUSSKEHRE) s.flussHinweis = flussWegweiser(); }
    const kompakt = MENUE.info === 'kurz';
    const leben = erwWelt.dienste.ueberleben;
    vital.classList.toggle('aktiv', spieler.gehen && !!leben);
    if (spieler.gehen && leben) {
      const werte = [leben.leben, 100 * leben.satt, 100 * leben.wasser];
      for (let i = 0; i < werte.length; i++) {
        const wert = Math.round(werte[i]);
        if (vitalMeter[i].value !== wert || !vitalMeter[i].hasAttribute('aria-valuetext')) {
          vitalMeter[i].value = wert;
          vitalMeter[i].setAttribute('aria-valuetext', wert + ' %');
          vitalMeter[i].parentElement.classList.toggle('knapp', wert < 20);
        }
      }
    }
    if (bildzeiten && geladen && jetzt - s.letzteMessanzeige >= 1000) {
      const m = bildzeiten.bericht();
      s.messwertText = ' · p95 ' + (m.p95Ms?.toFixed(1) ?? '–') + ' ms · Spitzen ' + m.spitzen;
      s.letzteMessanzeige = jetzt;
    }
    hudTakt.bild(jetzt, () => {
    const fpsText = MENUE.fps ? ` · ${fps.toFixed(0)} fps` : '';
    const zeitText = kompakt ? '' : zw.text(oben);
    const stunde = ortszeit(zw.uhr.stunde, [oben.x, oben.y, oben.z]);
    const uhrText = `${String(Math.floor(stunde)).padStart(2, '0')}:${String(Math.floor((stunde % 1) * 60)).padStart(2, '0')}`;
    // „kurz“ = Biom · °C · Uhr; Höhe und fps nur mit ?debug=1 (Info „voll“ zeigt alles)
    const kurzText = `${s.ortText.split(' · ', 1)[0]} · ${zw.tJetzt.toFixed(0)} °C · ${uhrText}` + (P.get('debug') ? ` · ${laenge(Math.max(0, hoeheBoden))}${fpsText}` : '');
    return (mess.laeuft ? `${mess.text()}${fpsText}` : kompakt ?
      kurzText :
      `Hier        ${s.ortText}\n` +
      `Zeit        ${zeitText} · Tempo ${zw.tempo}×\n` +
      (spieler.gehen ? `Boden       ${s.bodenText}\nWächst      ${s.waechstText}\nTasche      ${ah.invText}\n` + k.erw.hud().map((z) => z + '\n').join('') : '') +
      `Höhe        ${laenge(Math.max(0, hoeheBoden))} über Boden\n` +
      `Meereshöhe  ${laenge(Math.max(0, g2))} Boden · ${laenge(Math.max(0, ueberMeer))} Kamera\n` +
      `Tempo       ${Math.round(tempoAnzeige * 3.6).toLocaleString('de-DE')} km/h\n` +
      `Kacheln     ${info.angezeigt} sichtbar · ${info.gebaut} gebaut · ${info.offen} offen · ${info.eingang} im Eingang\n` +
      `Bau         ${kz.worker.length ? kz.worker.length + ' Worker' : 'Hauptthread'} · ${(kz.bauMs / Math.max(1, kz.bauN)).toFixed(1)} ms/Kachel\n` +
      `Planet      R ${laenge(R)} · Seed ${SEED} · Stufen 0–${MAX_STUFE}\n` +
      (erwWelt.dienste.physik?.info ? ((i) => `Physik      ${i.ms.toFixed(2)} ms (max ${i.msMax.toFixed(1)}) · wach ${i.wach}/${i.maxWach} · ${i.anzahl} Körper · ${i.hz} Hz\n`)(erwWelt.dienste.physik.info) : '') +
      `Natur       ${natur.info.anzahl.toLocaleString('de-DE')} Stück · ${natur.info.dreiecke.toLocaleString('de-DE')} Dreiecke (${natur.info.top}) · ${streuDa.size} Streu-Kacheln\n` +
      `Geologie    ${geo.platten.length} Platten · Land ${(geo.stat.land * 100).toFixed(0)} % · ${geo.stat.flussZellen} Fluss- · ${geo.stat.seeZellen} See-Zellen · ${(geoMs / 1000).toFixed(1)} s\n` +
      // CPU = Zeit des Hauptthreads je Bild (Update + Zeichenbefehle); nahe an der Bildzeit → CPU-gebunden, sonst Grafikchip
      `Bild        ${fps.toFixed(0)} fps · CPU ${(v.cpuMs ?? 0).toFixed(1)} ms · ${r.calls} Calls · ${Math.round(r.triangles / 1000)}k Dreiecke\n` +
      `Bildrate    ${aufl.text()} · Bildschirm ${aufl.takt} Hz · Schatten neu ${s.schattenQuote}`) + s.messwertText + (s.flussHinweis ? '\n' + s.flussHinweis : '') + (ns.nachtStatus ? '\n' + ns.nachtStatus : '');
    }, mess.laeuft || MENUE.info !== 'aus');   // Text 4×/s statt jedes Bild
  }
  return { klimaHier, ortsInfo, bild, get ort() { return s.ortText; } };
}
