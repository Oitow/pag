import { bildfenster, umgebung, leistung, kopieren } from '../../gemeinsam/diagnose.js';

export function bugreport(daten) {
  const fenster = bildfenster();
  document.addEventListener('visibilitychange', fenster.reset);
  function bericht() {
    const m = fenster.lesen(performance.now());
    const d = daten();
    const { renderer, spieler, oben, cam, info, natur, zw, physik, leben, aufl, grafik, seed } = d;
    const r = renderer.info.render, mem = renderer.info.memory;
    const start = new URLSearchParams(location.search).get('ort');
    const ort = start && /^[a-z0-9_-]{1,48}$/i.test(start) ? start : 'Standard';
    const xyz = v => v.toArray().map(n => n.toFixed(2)).join(' / ');
    const hud = document.getElementById('ortInfo');
    const anzeige = hud?.getClientRects().length ? hud.textContent.trim() : '';
    const stufen = natur.stufenZahl?.(), gras = d.grasTeppich?.info;
    const text = [
      'PAG · Wildgrund · Bugreport',
      'Seed ' + seed + ' · Start ' + ort + ' · Grafik ' + grafik.stufe,
      leistung(m),
      'HUD ' + d.fps.toFixed(0) + ' FPS · CPU geglättet ' + d.cpuMs.toFixed(1) + ' ms',
      'Draw Calls ' + r.calls + ' · Dreiecke ' + r.triangles + ' · Punkte ' + r.points,
      'Geometrien ' + mem.geometries + ' · Texturen ' + mem.textures,
      'Auflösung ' + aufl.pixel.toFixed(2) + '× · Ziel ' + aufl.ziel + ' · Takt ' + aufl.takt + ' Hz',
      'Sichtweite ' + (d.weite > 0 ? d.weite + ' m' : 'automatisch') + ' · ' + d.person + '. Person',
      'Kacheln ' + info.angezeigt + ' sichtbar · ' + info.laufend + ' im Bau · ' + info.offen + ' offen · Worker ' + d.worker,
      'Natur ' + natur.info.anzahl + ' Objekte · ' + natur.info.dreiecke + ' Dreiecke',
      stufen && 'Natur-LOD · nah ' + (stufen.nah ?? 0) + ' · mittel ' + (stufen.mittel ?? 0) + ' · weit ' + (stufen.weit ?? 0) + ' · fern ' + (stufen.fern ?? 0) + ' · Baum-Atlas ' + natur.info.atlasStand,
      gras && 'Gras · ' + gras.dreieckeGezeichnet + ' von ' + gras.dreieckeMax + ' Dreiecken · Stufe ' + gras.stufe,
      physik && 'Physik ' + physik.ms.toFixed(2) + ' ms · ' + physik.anzahl + ' Körper · ' + physik.wach + ' wach',
      d.ort + (spieler.gehen ? '' : ' · Flug'),
      zw.text(oben) + ' · Zeit ' + zw.tempo + '×',
      'Kamera XYZ (m) ' + xyz(cam) + ' · Blick ' + xyz(d.blick),
      'Höhe ' + (cam.length()-d.radius).toFixed(1) + ' m ü. M. · Tempo ' + (d.tempo*3.6).toFixed(1) + ' km/h',
      spieler.gehen && leben && 'Leben ' + Math.round(leben.leben) + ' · Satt ' + Math.round(100*leben.satt) + ' % · Wasser ' + Math.round(100*leben.wasser) + ' %',
      'Grafikdetails ' + Object.entries(grafik.opt).map(([k,v])=>k+'='+v).join(' · '),
      umgebung(renderer.domElement),
      anzeige && '\nSpielanzeige\n' + anzeige
    ].filter(Boolean).join('\n');
    return {text, seed:String(seed), quality:grafik.stufe, ...m};
  }
  window.pagDiagnose = bericht;
  const knopf = document.getElementById('bBugreport');
  const feld = document.getElementById('bugText');
  const status = document.getElementById('bugInfo');
  knopf.onclick = () => {
    const text = bericht().text;
    feld.hidden = false;
    kopieren(text, feld, status);
  };
  return fenster;
}
