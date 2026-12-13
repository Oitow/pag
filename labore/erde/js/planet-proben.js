// Planet-Proben (Erde-Labor): die Kamerafahrten der Proben (Hofprobe-Flug, Waldrand-Weg), die Wegmarken der Gebirgs-Probe samt
// Höhleneingang. Der Zustand liegt im gemeinsamen Probenobjekt `S` (planet.js); `k.neigung`/`k.planet` kommen als Getter.
// Aufruf je Bild: `lauf(dt, jetzt, geladen, info)` und `berg(dt, geladen)`.

/**
 * k: { S, cam, vorn, oben, R, AUGE, spieler, fussHoehe, stollen, bildzeiten, melde, streuDa, WALDRAND_METER, Getter: planet; Getter+Setter: neigung }
 */
export function createPlanetProben(k) {
  const { S, cam, vorn, oben, R, AUGE, spieler, fussHoehe, stollen, bildzeiten, melde, streuDa, WALDRAND_METER } = k;
  function hofBlick(t) {
    S.hofprobe?.frame(t, cam, vorn, n => { k.neigung = n; });
    S.dorfprobe?.frame(t, cam, vorn, n => { k.neigung = n; });
  }
  function waldrandBlick(meter) {
    const d = oben.fromArray(S.waldrandRoute(meter));
    const bergauf = S.waldrandRoute(meter + 4);
    cam.copy(d).multiplyScalar(R + fussHoehe(d.x, d.y, d.z, k.planet.probe(d.x, d.y, d.z, 0.5)) + AUGE);
    vorn.fromArray(bergauf).projectOnPlane(d).normalize();
    k.neigung = -0.13;
    spieler.fallV = 0;
    spieler.amBoden = true;
  }
  /** Hofprobe-Flug und Waldrand-Weg fortschreiben (nur wenn die Szene steht). */
  function lauf(dt, jetzt, geladen, info) {
    if (S.hoflauf !== null && (S.hofFliegt || (info.angezeigt > 0 && !info.offen && !info.laufend))) {
      if (!S.hofFliegt) { S.hofFliegt = true; bildzeiten?.bereit(jetzt); }
      S.hoflauf = Math.min(1, S.hoflauf + dt / 27);
      hofBlick(S.hoflauf);
      if (S.hoflauf === 1) S.hoflauf = null;
    }
    if (S.waldrandMeter !== null && (S.waldrandLaeuft || (geladen && info.angezeigt > 50 && info.offen < 8 && streuDa.size >= 8))) {
      if (!S.waldrandLaeuft) { S.waldrandLaeuft = true; bildzeiten?.bereit(jetzt); }
      S.waldrandMeter = Math.min(WALDRAND_METER, S.waldrandMeter + dt * 3);
      waldrandBlick(S.waldrandMeter);
      if (S.waldrandMeter >= WALDRAND_METER) S.waldrandMeter = null;
    }
  }
  /** Wegmarken der Gebirgs-Probe und Höhleneingang (nur mit S.bergpfad). */
  function berg(dt, geladen) {
    if (S.bergpfad) {
      const zuFuss = geladen && spieler.gehen && spieler.amBoden && !spieler.schwimmt;
      S.bergpfad.update(cam, dt, zuFuss);
      if (S.hoehlenpfad) {
        S.hoehlenpfad.update(cam, dt, zuFuss, S.bergpfad.erreicht);
        if (zuFuss && S.hoehlenpfad.erreicht && !S.hoehleBetreten && stollen.mundAktivBei(S.berghoehle.hoehle.eingang)) {
          const d=oben;
          if (cam.length()-R < k.planet.probe(d.x,d.y,d.z,0.5).h-0.35 && stollen.abstand(cam.x,cam.y,cam.z)<0) {
            S.hoehleBetreten=true;
            melde('Gebirgshöhle betreten. Der Rückweg führt durch denselben Eingang.');
          }
        }
      }
    }
  }
  return { hofBlick, waldrandBlick, lauf, berg };
}
