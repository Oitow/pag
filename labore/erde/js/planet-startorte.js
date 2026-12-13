// Startorte und Testszenen der Erde (?ort=…, ?zeige=…, ?grabtest=1, ?hoehle=1, Zauberwerkstatt): stellt Kamera, Zeit und Wetter für den gewählten Einstieg.
// Aus planet.js ausgelagert; läuft einmal nach dem Aufbau der Welt, vor dem ersten Bild. Verhalten unverändert.
// k = Kontext von planet.js: feste Werte direkt, veränderliche Modul-Variablen (let) als Zugriffsfunktionen (k.neigung usw.).
import * as THREE from 'three';
import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';
import { findeWaldrand } from './waldrand.js';
import { kuestenSonnenvektor } from './kuestenlicht.js';
import { leseLandepunkt, planetSpawn } from './planet-spawn.js';
import { streuKacheln, STREU_ARTEN, STRIDE } from './natur-streu.js?v=20261211-j0';
import { ZIEL_HOEHE } from './natur.js?v=20261212-umriss';
import { MARKEN_INDEX, waldmarken } from './waldmassstab.js';

export async function richteStartEin(k) {
  const {
    AUGE, BERGAUF, BERGHOEHLE, CLUTTER, DAEMMERTEST, ERSTE_STUNDE, ERSTNACHT, FEUERHAND, FLUSSKEHRE, FLUSSRAST, GEBIRGSPILOT, GITTER, GRATBLICK, GRIFFPROBE, HANGAUSSCHNITT, HOFFLUG, HOFTEST, DORFTEST, KUESTEN_LICHT, LICHTPROBE, MENUE, P, R, SEED, STREU_L, TALDEMO, VOXEL_MODUS, WALDRAND, WILDSTART, anker, betroffen, blick, boden, cam, daemmerOrt, eingriffe, erwWelt, feld, fussHoehe, geo, grasTeppich, inventar, ladeDaemmerwald, ladeText, landeAufPlanet, loch, melde, menueZeigen, natur, oben, orte, scene, setzeGehen, setzeOrt, sonneZu, speichern, sprungZumTurm, stand, stelleGespeichertenOrt, stollen, streuDa, strom, voxel, vorn, zw, hofBlick, waldrandBlick,
  } = k;
  const startOrt = P.get('ort');
  const landepunkt = leseLandepunkt(P.get('landung'));
  const gespeicherterSpawn = landepunkt && planetSpawn(k.planet, landepunkt);
  function stellePilot(station) {
    const d = oben.fromArray(station.richtung);
    cam.copy(d).multiplyScalar(R + boden(d) + AUGE);
    k.heimat.copy(d);
    vorn.fromArray(station.vorn).projectOnPlane(d).normalize();
    k.neigung = station.neigung ?? -0.07;
    setzeGehen(true);
    k.amBoden = true;
    sonneZu(d);
  }
  // Feuer von Hand + (Standardspiel) erste Stunde: Uhr, Nacht-Bezug, Begrüßung
  async function richteFeuerHandEin(richtung) {
    const {richteHandfeuerEin}=await import('./handfeuer.js?v=20261210-zielweite');
    k.handfeuer=richteHandfeuerEin({THREE,scene,planet:k.planet,seed:SEED,cam,blick,inv:inventar,knopf:document.getElementById('bHandfeuer'),
      spieler:()=>({gehen:k.gehen,schwimmt:k.schwimmt,tot:erwWelt.dienste.ueberleben?.tot,menue:MENUE.auf||document.getElementById('grafikBox').classList.contains('auf')}),
      regen:()=>zw.wetter.regen,tempo:()=>zw.tempo,bodenTreffer:()=>loch.strahl(zielO,zielD,4.4)?.p,melden:melde});
    erwWelt.dienste.handfeuer=k.handfeuer;
    if (ERSTE_STUNDE) {
      k.nachtHerkunft = oben.clone();
      // Neues Spiel oder alter Turm-Spielstand (ohne „stunde“): Nachmittag, damit niemand mitten in der Nacht ohne Feuer ankommt
      if (!stand?.stunde) { zw.stelleOrtszeit(richtung, 15.5); zw.wetter.setze('klar', true); }
      melde(stand?.stunde || stand?.inventar ? 'Weiter geht’s – das Ziel steht oben.' : 'Ausgesetzt, ohne Werkzeug. Bis zur Nacht bleiben ein paar Stunden.');
    } else {
      zw.stelleOrtszeit(richtung,17.1);
      zw.wetter.setze('klar',true);
      melde('Sammle zwei Steine und zwei Stöcke. Dann Boden anvisieren und Steinring legen.');
    }
  }
  if (GEBIRGSPILOT) {
    ladeText.textContent = 'Suche den Bergfuß…';
    const { findeGebirgspilot } = await import('./gebirgspilot.js');
    k.gebirgspilot ??= findeGebirgspilot({planet:k.planet, geo, gitter: GITTER});
    if (k.gebirgspilot) {
      stellePilot(k.gebirgspilot);
      if (P.get('panorama') === '1') {
        if (GRATBLICK) {
          // Kamera und Blickziel allein aus dem ursprünglichen Bergfuß und Gipfel bestimmen.
          const m = k.massiv ?? (await import('./gratmassiv.js')).beschreibeMassiv(k.gebirgspilot,R,k.planet);
          const ort = (x,z,h) => new THREE.Vector3(...m.oben)
            .addScaledVector(new THREE.Vector3(...m.quer),x/R)
            .addScaledVector(new THREE.Vector3(...m.vorn),z/R).normalize().multiplyScalar(R+h);
          cam.copy(ort(2.6*m.breite,-.12*m.laenge,m.fuss+.48*m.anstieg));
          oben.copy(cam).normalize();
          const ziel = ort(0,.52*m.laenge,m.fuss+.50*m.anstieg).sub(cam).normalize();
          vorn.copy(ziel).projectOnPlane(oben).normalize();
          k.neigung = Math.asin(ziel.dot(oben));
        } else if (HANGAUSSCHNITT) {
          const ziel=new THREE.Vector3(...k.gebirgspilot.ziel);
          oben.lerp(ziel,0.59).normalize();
          cam.copy(oben).multiplyScalar(R + boden(oben) + 155);
          vorn.copy(ziel).projectOnPlane(oben).normalize();
          k.neigung = -0.04;
        } else {
          cam.setLength(cam.length() + 100);
          k.neigung = Math.max(-0.15, k.gebirgspilot.neigung - 0.1);
        }
        setzeGehen(false);
      } else if (BERGAUF) {
        const [{ findeBergaufstieg, aufstiegFreihalten }, { markiereBergpfad }] = await Promise.all([
          import('./bergaufstieg.js'), import('./bergpfad-marken.js?v=20261207-grat'),
        ]);
        k.bergauf = k.massiv ? (await import('./gratmassiv.js')).schulterweg(k.massiv,k.planet) : findeBergaufstieg(k.planet, k.gebirgspilot);
        if (k.bergauf) {
          k.bergFrei = aufstiegFreihalten(k.bergauf,R);
          if (BERGHOEHLE) {
            const { findeGebirgshoehle } = await import('./gebirgshoehle.js');
            k.berghoehle = findeGebirgshoehle(k.planet,k.bergauf,SEED);
            if (k.berghoehle) {
              stollen.hoehleFertig('gebirgspilot',k.berghoehle.hoehle);
              const bergOffen=k.bergFrei, hoehleOffen=aufstiegFreihalten(k.berghoehle.route,R);
              k.bergFrei=(...args)=>bergOffen(...args)||hoehleOffen(...args);
              k.hoehlenpfad=markiereBergpfad({ THREE, scene, route: k.berghoehle.route, R, boden, melde,
                genau: 1.65, fertigText: 'Höhleneingang erreicht. Geh geradeaus in den Berg hinein.' });
            }
          }
          const abSchulter=k.berghoehle && P.get('etappe')==='hoehle';
          k.bergpfad = markiereBergpfad({ THREE, scene, route: k.bergauf, R, boden, melde,
            weite: k.massiv ? k.massiv.laenge*1.2 : 360, statisch: !!k.massiv, genau: k.massiv ? 8 : 3.2, erledigt: !!abSchulter, fertigText: k.massiv ? 'Grat erreicht.' : k.berghoehle ? 'Bergschulter erreicht. Die nächsten Pfosten führen zur Höhle.' : null });
          if (abSchulter) stellePilot({ ...k.bergauf.punkte.at(-1), vorn: k.berghoehle.route.punkte[1].richtung });
          else {
            vorn.fromArray(k.bergauf.antritt);
            k.neigung = -0.07;
          }
        }
      }
      zw.stelleOrtszeit(k.gebirgspilot.richtung, 15.15);
      zw.wetter.setze('klar', true);
      if (BERGAUF) {
        melde(k.massiv ? 'Zum Grat: Folge den Markierungen auf der Schuttschulter. Die Felsrippe ist deutlich steiler.' : k.berghoehle && P.get('etappe')==='hoehle' ? 'Höhlenweg: Folge den Pfosten von der Bergschulter.' :
          BERGHOEHLE && !k.berghoehle && k.bergauf ? 'Kein geprüfter Höhlenzugang in diesem Seed. Der Bergpfad bleibt offen.' :
          k.bergauf ? 'Bergaufstieg: Folge den orangefarbenen Pfosten zu Fuß.' : 'In diesem Seed wurde hier keine geprüfte Fußroute gefunden.');
      } else melde('Bergfuß · ' + Math.round(k.gebirgspilot.relief) + ' m bis zum sichtbaren Grat (Höhenunterschied)');
    } else { setzeOrt('berg'); melde('Kein geeigneter Bergfuß im geprüften Bereich gefunden.', false); }
    MENUE.auf = false;
    menueZeigen();
  } else if (FLUSSKEHRE) {
    const { findeFlusskehre } = await import('./flusskehre.js');
    k.flusskehre = findeFlusskehre({ planet: k.planet, geo, gitter: GITTER });
    const halt = FLUSSRAST || P.get('halt') === '3' ? 2 : P.get('halt') === '2' ? 1 : 0;
    if (k.flusskehre) {
      const station = k.flusskehre.stationen[halt];
      stellePilot(station);
      if (P.get('panorama') === '1') {   // sichtbarer Maßstab, ohne den begehbaren Einstieg zu ändern
        cam.setLength(cam.length() + 105);
        setzeGehen(false);
        k.neigung = -0.31;
      }
      const d = station.richtung;
      let beste = -Infinity;
      for (let i=0;i<k.flusskehre.weg.length;i++) {
        const [x,y,z] = k.flusskehre.weg[i].richtung, nah = x*d[0]+y*d[1]+z*d[2];
        if (nah > beste) { beste = nah; k.flussZiel = i; }
      }
      if (FLUSSRAST) {
        const [{findeFlussrast,createFlussrast},{createFundtasche}]=await Promise.all([
          import('./wildgrund-flussrast.js?v=20261206-flussrast'),import('./wildgrund-fundtasche.js?v=20261206-flussrast'),
        ]);
        const ufernadel=k.flusskehre.landmarke.richtung, platz=findeFlussrast(k.planet,station,ufernadel);
        if(platz) {
          k.wildgrundClutter=createFlussrast({THREE,scene,planet:k.planet,seed:SEED,platz,fluss:ufernadel});
          k.clutterTasche=createFundtasche({THREE,scene,anker:k.wildgrundClutter.trefferAnker,inventar,gegenstand:'holzkohle',
            meldung:'In der alten Tasche · Holzkohle +1',bodenHoehe:d=>R+fussHoehe(d.x,d.y,d.z,k.planet.probe(d.x,d.y,d.z,.5))});
          vorn.fromArray(platz.richtung).projectOnPlane(oben).normalize();
          k.neigung=-0.26;
          zw.stelleOrtszeit(station.richtung,14.2);
          zw.wetter.setze('heiter',true);
          melde('Verlassener Rastplatz. Nimm die Tasche neben der Feuerstelle.');
        } else melde('Kein trockener Rastplatz für diesen Seed gefunden.',false);
      } else melde(station.name + ' · Flusskehre · ' + Math.round(k.flusskehre.laenge) + ' m bis zum Ufer entlang des Hangs');
    } else { setzeOrt('fluss'); melde('Keine begehbare Flusskehre in diesem Seed', false); }
    MENUE.auf = false;
    menueZeigen();
  } else if (WILDSTART) {
    const { findeWildstart } = await import('./wildstart.js');
    const anker = (ERSTNACHT || ERSTE_STUNDE ? ['wald','fluss','flussAb','kueste'] : ['fluss','flussAb','kueste','wald']).map(name=>orte[name].clone().normalize().toArray());
    let station = findeWildstart({ planet: k.planet, anker, waldboden: WALDRAND.neu, steinFunde: ERSTNACHT || ERSTE_STUNDE ? 4 : 1 });
    if (!station && ERSTE_STUNDE) {   // zweiter Versuch: Fluss zuerst, dann mit weniger Geröll – lieber ein Platz als gar keiner
      const flussZuerst = ['fluss','flussAb','kueste','wald'].map(name=>orte[name].clone().normalize().toArray());
      station = findeWildstart({ planet: k.planet, anker: flussZuerst, waldboden: WALDRAND.neu, steinFunde: 4 })
        ?? findeWildstart({ planet: k.planet, anker, waldboden: WALDRAND.neu, steinFunde: 1 });
    }
    if (station) {
      stellePilot(station);
      k.wildstartFunde = station.funde;
      if (ERSTNACHT) {
        k.nachtHerkunft = oben.clone();
        zw.stelleOrtszeit(station.richtung, 15.5);
        zw.wetter.setze('klar', true);
        melde('Die erste Nacht: Steinaxt, Holz und ein Lagerfeuer.');
      } else if (GRIFFPROBE) {
        const { createGriffprobe, findeGriffplatz } = await import('./griffprobe.js');
        const probeStart = findeGriffplatz({ THREE, planet: k.planet, oben, vorn });
        stellePilot({ ...station, richtung: probeStart.toArray() });
        MENUE.person = 1;
        k.neigung = -.78;
        k.griffprobe = createGriffprobe({ THREE, scene, cam, blick, oben, vorn, boden, radius: R,
          bodenziel: () => loch.strahl(zielO, zielD, 4)?.p, melde,
          aktiv: () => k.gehen && !MENUE.auf && !k.schwimmt && !erwWelt.dienste.ueberleben?.tot });
        zw.stelleOrtszeit(station.richtung, 12);
        zw.wetter.setze('klar', true);
      } else if (FEUERHAND) {
        await richteFeuerHandEin(station.richtung);
      } else if (CLUTTER) {
        const [{createWildgrundClutter},{createFundtasche}]=await Promise.all([
          import('./wildgrund-clutter.js?v=20261206-clutter'), import('./wildgrund-fundtasche.js?v=20261206-clutter'),
        ]);
        k.wildgrundClutter=createWildgrundClutter({THREE,scene,seed:SEED,richtung:oben.clone(),vorn:vorn.clone(),radius:R,planet:k.planet});
        if(k.wildgrundClutter.trefferAnker) {
          k.clutterTasche=createFundtasche({THREE,scene,anker:k.wildgrundClutter.trefferAnker,inventar,
            bodenHoehe:d=>R+fussHoehe(d.x,d.y,d.z,k.planet.probe(d.x,d.y,d.z,.5))});
          const objekt=k.wildgrundClutter.trefferAnker;
          vorn.copy(objekt).projectOnPlane(oben).normalize();
          k.neigung=-0.29;
          melde('Fundgruppen: Geh näher und ziele auf die Ledertasche.');
        } else melde('Kein geeigneter Ort für eine Fundgruppe in diesem Seed.',false);
      } else melde('Leere Tasche. Such Stöcke im Gebüsch und Steine im Geröll.');
    } else {
      setzeOrt('ufer');
      melde('Freier Wildstart: Für diesen Seed ist kein geprüfter Fundplatz da.', false);
      if (ERSTE_STUNDE) await richteFeuerHandEin(oben.toArray());   // auch ohne geprüften Fundplatz: Feuer, Nacht und Ziele
    }
    if (ERSTE_STUNDE && k.letzterOrt && stelleGespeichertenOrt(k.letzterOrt)) melde('Weiter geht’s – dort, wo du warst.');
    k.ortBereit = true;
    MENUE.auf = false;
    menueZeigen();
  } else if (WALDRAND.probe) {
    k.waldrandRoute = findeWaldrand(k.planet, orte.wald.clone().normalize().toArray());
    if (!k.waldrandRoute) setzeOrt('wald');
    else {
      setzeGehen(true);
      waldrandBlick(WALDRAND.meter);
      k.heimat.copy(oben);
      if (WALDRAND.gang) k.waldrandMeter = WALDRAND.meter;
    }
    MENUE.auf = false;
    menueZeigen();
  } else if (DAEMMERTEST && daemmerOrt) {
    const d = new THREE.Vector3(...daemmerOrt.stand);
    cam.copy(d).multiplyScalar(R + boden(d) + AUGE);
    oben.copy(d); k.heimat.copy(d);
    vorn.fromArray(daemmerOrt.ziel).projectOnPlane(d).normalize();
    k.neigung = 0.015;
    setzeGehen(true);
    zw.stelleOrtszeit(d.toArray(),16.1);
    zw.tempo = 0; zw.wetter.setze('klar',true);
    MENUE.auf = false;
    menueZeigen();
    await ladeDaemmerwald();
  } else if (DAEMMERTEST) setzeOrt('wald');
  else if (HOFTEST) {
    const { createHofprobe } = await import('./hofprobe.js');
    k.hofprobe = createHofprobe(scene, k.planet, [orte.kueste, orte.fluss, orte.wald], { seed: SEED, details: P.get('clutter') !== '0' });
    if (k.hofprobe) {
      const t = Number(P.get('hofblick')) || 0;
      hofBlick(t);
      setzeGehen(false);
      zw.stelleOrtszeit(cam.clone().normalize().toArray(), 10.5);
      zw.wetter.setze('klar', true);
      zw.tempo = 0;
      if (HOFFLUG) k.hoflauf = Math.max(0, Math.min(1, t));
      MENUE.auf = false;
      menueZeigen();
    } else {
      setzeOrt('kueste');
      melde('Kein geeigneter Hofplatz in diesem Seed', false);
    }
  } else if (DORFTEST) {   // ?ort=dorf[&dorfblick=0…1][&gehen=1]: Dorf mit Bauplan-Gebäuden am Startort
    const { createDorfprobe } = await import('./dorfprobe.js');
    k.dorfprobe = createDorfprobe(scene, k.planet, [orte.kueste, orte.fluss, orte.wald], { seed: SEED });
    if (k.dorfprobe) {
      hofBlick(Number(P.get('dorfblick')) || 0);
      setzeGehen(P.get('gehen') === '1');
      zw.stelleOrtszeit(cam.clone().normalize().toArray(), 10.5);
      zw.wetter.setze('klar', true);
      zw.tempo = 0;
      MENUE.auf = false;
      menueZeigen();
    } else {
      setzeOrt('kueste');
      melde('Kein geeigneter Dorfplatz in diesem Seed', false);
    }
  } else if (gespeicherterSpawn || !startOrt || startOrt === 'start' || startOrt === 'turm') {
    if (gespeicherterSpawn) landeAufPlanet(gespeicherterSpawn);
    else if (!sprungZumTurm()) setzeOrt('strand');
    MENUE.auf = false;
    if (!P.has('info') && MENUE.info === 'voll') MENUE.info = 'kurz';
    menueZeigen();
  } else setzeOrt(startOrt);
  // Fantasy-Regionen testen: ?regionen=1&region=riesenberge|weltbaum|kraterland|schwebeland|wasserwelt|urwald → Aussichtspunkt mit Blick darauf
  if (P.get('region') && erwWelt?.regionen) {
    const { findeRegionBlick } = await import('./regionen/regionblick.js?v=20261210-regionen4');
    const rb = findeRegionBlick({ regionen: erwWelt.regionen, geo, gitter: GITTER, typ: P.get('region'), R });
    if (rb) {
      const st = new THREE.Vector3(...rb.stand), zl = new THREE.Vector3(...rb.ziel);
      const camH = rb.standH + rb.ueber + AUGE, zielP = zl.clone().multiplyScalar(R + rb.zielH + rb.zielHoch), camP = st.clone().multiplyScalar(R + camH);
      const zuZiel = zielP.sub(camP).normalize();
      stellePilot({ richtung: rb.stand, vorn: zuZiel.clone().projectOnPlane(st).normalize().toArray(), neigung: Math.max(-0.6, Math.min(0.5, Math.asin(zuZiel.dot(st)))) });
      if (rb.ueber > 0 && !P.get('ueber')) { setzeGehen(false); cam.setLength(R + boden(cam) + rb.ueber); }
      melde(`Region: ${rb.typ}`, true);
    } else melde(`Keine Region „${P.get('region')}“ in diesem Seed`, false);
  }
  if (P.get('nei')) k.neigung = THREE.MathUtils.degToRad(+P.get('nei'));
  if (P.get('ueber')) { setzeGehen(false); cam.setLength(R + boden(cam) + +P.get('ueber')); }   // Testschalter: so viele m über dem Boden schweben   // Testschalter: Blick-Neigung in Grad
  // Testschalter: ?wetter=regen|schnee|gewitter|nebel|sturm|klar … und ?uhr=19 (Ortszeit)
  if (P.get('wetter')) zw.wetter.setze(P.get('wetter'), true);
  // Landmarken sind durch den Seed bekannt. Für andere Arten müssen erst Streu-Kacheln bereit sein.
  function zeigeNatur(art) {
    let best = null, bd = Infinity, hoehe = 0;
    if (art === 'waldgigant') {
      const L = Math.max(0, STREU_L - 2);
      for (const kachel of streuKacheln([cam.x, cam.y, cam.z], R, L, 4500)) {
        if (kachel.dist - 300 > bd) break;
        for (const marke of waldmarken(kachel, k.planet)) {
          if (eingriffe.istWeg(marke.key, MARKEN_INDEX)) continue;
          const p = new THREE.Vector3(...marke.d).multiplyScalar(R + marke.boden);
          const d = p.distanceTo(cam);
          if (d < bd) { bd = d; best = p; hoehe = marke.hoehe; }
        }
      }
    } else {
      const ai = STREU_ARTEN.indexOf(art);
      for (const kachel of streuDa.values()) for (let i = 0; i < kachel.anzahl; i++) {
        const o = i * STRIDE;
        if (kachel.daten[o] !== ai || kachel.waldbodenMaske?.[i]) continue;
        if (eingriffe.istWeg(kachel.key, i === kachel.markePos ? MARKEN_INDEX : i)) continue;
        const p = new THREE.Vector3(kachel.mitte[0] + kachel.daten[o + 1], kachel.mitte[1] + kachel.daten[o + 2], kachel.mitte[2] + kachel.daten[o + 3]);
        const d = p.distanceTo(cam);
        if (d < bd) { bd = d; best = p; hoehe = (ZIEL_HOEHE[art] || 0) * kachel.daten[o + 4]; }
      }
    }
    if (!best) return;
    const auf = best.clone().normalize(), seite = new THREE.Vector3(0.3, 1, 0.2).cross(auf).normalize();
    const panorama = art === 'waldgigant';
    const abstand = hoehe ? hoehe * (panorama ? 1.4 : 0.95) : 1.6;
    cam.copy(best).addScaledVector(seite, abstand);
    cam.setLength(R + boden(cam.clone().normalize()) + (panorama ? hoehe * 0.68 : AUGE));
    vorn.copy(best).sub(cam).projectOnPlane(auf).normalize();
    k.neigung = panorama ? Math.atan2(best.length() + hoehe * 0.47 - cam.length(), abstand) : hoehe ? 0.37 : -0.75;
    if (panorama) { k.auto = null; setzeGehen(false); }
  }
  const zeigeArt = P.get('zeige');
  if (zeigeArt === 'waldgigant') zeigeNatur(zeigeArt);
  else if (zeigeArt) setTimeout(() => zeigeNatur(zeigeArt), 9000);
  // Testschalter ?grabtest=1 (an den Rand einer 4-m-Grube mit Tunnel stellen) | 2 (im Tunnel stehen): Voxel-Graben ansehen
  if ((P.get('grabtest') || P.get('stollentest')) && !VOXEL_MODUS) {
    // Feines Höhenfeld: Grube 3 m tief (2 × 4 m) mit Rampe, daneben ein Erdhügel – so wie ein Spieler es gräbt (Schlag für Schlag)
    const auf = cam.clone().normalize(), v = vorn.clone(), q = new THREE.Vector3().crossVectors(auf, v).normalize();
    const dir = (vor, quer) => auf.clone().multiplyScalar(R).addScaledVector(v, vor).addScaledVector(q, quer).normalize();
    const hier = (d) => feld.hoehe(d.x, d.y, d.z);
    const alle = [];
    const tiefSt = P.get('stollentest') ? 13 : 7;   // Stollen-Test: ~6 m tiefe Grube, damit Fels über dem Stollen liegt
    for (let t = 0; t < tiefSt; t++) for (let a = 0; a <= 4; a += 0.7) for (const b of [-0.7, 0, 0.7]) {
      const d = dir(6 + a, b);
      alle.push(...feld.setze({ typ: 'weg', d: [d.x, d.y, d.z], r: 0.95, ziel: hier(d) - 0.45 }).betroffen);
    }
    for (let a = 0; a < 3; a += 0.5) { const d = dir(6 - a * 0.9, 0); const ziel = hier(dir(6, 0)) + a; alle.push(...feld.setze({ typ: 'weg', d: [d.x, d.y, d.z], r: 0.9, ziel: Math.min(ziel, hier(d)) }).betroffen); }   // Rampe
    for (let t = 0; t < 4; t++) { const d = dir(8, 3.5); alle.push(...feld.setze({ typ: 'fest', d: [d.x, d.y, d.z], r: 1.3, ziel: hier(d) + 0.45 }).betroffen); }
    for (const w of k.worker) w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv: k.massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
    setzeGehen(true);
    cam.copy(dir(1.5, -1.2)).multiplyScalar(R + boden(dir(1.5, -1.2)) + AUGE);
    k.neigung = -0.45;
    // ?stollentest=1 (in der Grube vor dem Mundloch) | 2 (im Stollen) | 3 (von oben am Grubenrand) | 4 (im Stollen, Blick hinaus)
    // | 5 (selbst graben) | 6 (Bergheim mit ?test=1)
    const st = +P.get('stollentest');
    if (st) inventar.gib('eisenhacke', 1);   // Testszene: Fels (Granit, Basalt) muss gehen
    if (st === 5) { const b = hier(dir(8, 0)); cam.copy(dir(8.2, 0)).multiplyScalar(R + b + AUGE); k.neigung = -0.05; }
    else if (st) {
      const boden0 = hier(dir(8, 0));
      const achse = (vor, ab) => dir(vor, 0).multiplyScalar(R + boden0 + ab + 0.9);
      const kette = [[8.6, 0], [12.5, -0.4], [16.5, -1.0], [20.5, -1.5]];   // leicht abwärts: Fels darüber, auch wenn das Gelände fällt
      for (let i = 1; i < kette.length; i++) {
        const a = achse(...kette[i - 1]), b = achse(...kette[i]);
        stollen.eingriff({ a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], r: 1.3 });
      }
      const m = dir(11, 0);
      feld.setze({ typ: 'mark', d: [m.x, m.y, m.z], r: 6 });
      for (const [v] of kette) { const q = dir(v, 0); feld.setze({ typ: 'mark', d: [q.x, q.y, q.z], r: 3 }); }
      for (const w of k.worker) w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv: k.massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
      // Kleinzeug (Gras, Blumen) der alten Oberfläche schwebt sonst über der Test-Grube – sobald die Natur geladen ist, weg
      const mitte = dir(9, 0).multiplyScalar(R + boden0);
      const raeumen = (n) => { const l = natur.kleineIm(mitte, 9); for (const o of l) eingriffe.entferne(o.id); if (l.length) natur.neu(); else if (n) setTimeout(() => raeumen(n - 1), 1500); };
      setTimeout(() => raeumen(8), 3000);
      if (st === 6 && P.has("test")) {
        cam.copy(dir(18.5, 0)).multiplyScalar(R + boden0 - 1.4 + AUGE);
        k.neigung = -0.07;
        for (const id of ["holz", "steine", "stoecke"]) inventar.gib(id, 32);
        MENUE.auf = false; menueZeigen();
        melde("Bergheim · Kammer erweitert den Stollen. Danach Bauen öffnen.");
      } else if (st === 1) { cam.copy(dir(6.6, 0)).multiplyScalar(R + boden0 + AUGE); k.neigung = -0.06; }
      else if (st === 2 || st === 4) { cam.copy(dir(15, 0)).multiplyScalar(R + boden0 - 0.7 + AUGE); k.neigung = -0.08; if (st === 4) vorn.negate(); }
      else { cam.copy(dir(2.6, 0.4)).multiplyScalar(R + boden(dir(2.6, 0.4)) + AUGE + 0.4); k.neigung = -0.32; }
    }
  } else if (P.get('grabtest')) {
    const auf = cam.clone().normalize(), v = vorn.clone();
    const bei = (vor, tief) => { const d = auf.clone().multiplyScalar(R).addScaledVector(v, vor).normalize(); return d.multiplyScalar(R + boden(d) - tief); };
    for (let t = 0; t <= 4; t += 0.5) voxel.eingriff('weg', bei(7, t), 1.4);                 // Grube
    for (let w = 0; w <= 12; w += 0.5) voxel.eingriff('weg', bei(7 + w, 3.2), 1.25);       // Tunnel vom Grubenboden
    setzeGehen(true);
    const stelle = () => {
      if (P.get('grabtest') === '2') { cam.copy(bei(9.5, 3.2 + 1.25 - 0.1)); k.neigung = -0.1; }
      else { cam.copy(bei(3.2, -AUGE)); k.neigung = -0.55; }
      if (voxel.info().saeulen < 2) setTimeout(stelle, 400);   // erst wenn die Voxel stehen, sonst hebt der alte Boden einen heraus
    };
    stelle();
  }
  // ?hoehle=1: vor den Eingang der nächsten Höhle stellen (sucht Ring um Ring, bis ~7 km)
  if (P.get('hoehle') && !VOXEL_MODUS) {
    const d = [cam.x / cam.length(), cam.y / cam.length(), cam.z / cam.length()];
    let h = null;
    for (let ring = 1; ring <= 6 && !h; ring++) h = stollen.hoehleBei(d, ring);
    if (h) {
      const e = new THREE.Vector3(...h.eingang), b = new THREE.Vector3(...h.blick), weg = +P.get('hoehle') > 1 ? -2 : 7;   // 2 = schon drin
      const stand0 = e.clone().addScaledVector(b, -weg);
      setzeGehen(true);
      cam.copy(stand0).normalize().multiplyScalar(R + boden(stand0) + AUGE);
      if (weg < 0) cam.setLength(R + stollen.boden(cam, AUGE) + AUGE);
      vorn.copy(b); k.neigung = weg > 0 ? Math.atan2(e.length() + 1.2 - cam.length(), weg) : -0.05;
    } else melde('Keine Höhle in der Nähe gefunden', false);
  }
  if (P.get('uhr')) zw.stelleOrtszeit([cam.x / cam.length(), cam.y / cam.length(), cam.z / cam.length()], +P.get('uhr'));
  // Identische Zeit und Wetter für vorher/nachher am selben Ort, ohne gespeicherten Zustand.
  if (WALDRAND.probe) {
    zw.stelleOrtszeit(cam.clone().normalize().toArray(), 13.8);
    zw.wetter.setze('heiter', true);
    zw.tempo = 0;
  }
  if (HANGAUSSCHNITT || GRATBLICK) {
    zw.stelleOrtszeit(cam.clone().normalize().toArray(), 15.3);
    zw.wetter.setze(P.get('hangwetter') === 'bedeckt' ? 'bewoelkt' : 'klar', true);
    zw.tempo = 0;
  }
  if (LICHTPROBE) {
    zw.stelleOrtszeit(cam.clone().normalize().toArray(), LICHTPROBE.stunde);
    zw.wetter.setze(LICHTPROBE.wetter, true);
    zw.tempo = 0;
  }
  if (KUESTEN_LICHT) {
    // Beide Varianten starten gleich: klare Luft, Vormittag als Referenz, kein laufender Spielstand.
    const auf = cam.clone().normalize();
    sonneZu(auf);
    zw.wetter.setze('klar', true);
    zw.tempo = 0;
    if (KUESTEN_LICHT === 'kueste') k.kuestenSonne = new THREE.Vector3(...kuestenSonnenvektor(auf, vorn));
  }
  const demoLink = document.getElementById('bTalflug');
  const demoSuche = new URLSearchParams();
  for (const name of ['seed', 'r']) if (P.has(name)) demoSuche.set(name, P.get(name));
  demoSuche.set('ort', 'talflug');
  demoLink.href = '?' + demoSuche;
  async function oeffneZauberwerkstatt() {
    MENUE.auf = false;
    menueZeigen();
    if (k.taldemo) { k.taldemo.oeffne(); return; }
    document.body.classList.add('taldemo-aktiv');
    const { createTaldemo } = await import('./taldemo.js?v=elm1');
    if (k.taldemo) return;
    const normalSuche = new URLSearchParams(demoSuche);
    normalSuche.delete('ort');
    k.taldemo = createTaldemo({
      planet: k.planet, geo, gitter: GITTER, seed: SEED, anker, cam, vorn, blick, start: orte.fluss, abfluss: orte.flussAb,
      testflug: TALDEMO, elemente: erwWelt.dienste.elemente,
      ruecklink: normalSuche.size ? '?' + normalSuche : './',
      setzeFlug() { k.auto = null; setzeGehen(false); },
      setzeNeigung(winkel) { k.neigung = winkel; },
      licht(stunde, wetter) {
        zw.stelleOrtszeit(cam.clone().normalize().toArray(), stunde);
        zw.wetter.setze(wetter, true);
      },
      verforme: k.verforme,
    });
    if (P.get('station') === '1') k.taldemo.feuerprobe();
  }
  document.getElementById('bZauber').onclick = oeffneZauberwerkstatt;
  if (TALDEMO || P.get('werkstatt') === '1') await oeffneZauberwerkstatt();
}
