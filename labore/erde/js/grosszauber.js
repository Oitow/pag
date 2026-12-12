// F6 Großzauber in Wildgrund: ☄ Meteor, ⛰ Berg heben, 🧱 Erdwall, ⚡ Erdriss verändern das Gelände DAUERHAFT.
// Ziel = Fadenkreuz am Boden (Nahwelt-Strahl). Der Plan (grosszauber-plan.js) wird beim Wirken in Planeten-Richtungen umgerechnet
// und Stoß für Stoß über welt.verformeViele ins Gelände-Journal geschrieben → Neuladen gleich, Bauten in der Nähe prüfen sich
// über den Journal-Abhorcher von bauen.js selbst (Einsturz). Brocken über welt.dienste.physik (F3), Meteor-Einschlag = physik.einschlag.
// Kein eigener Spielstand: alles Bleibende steckt im Journal bzw. in lose-dinge.
import { zielO, zielD } from './planet-ziel.js?v=20261210-zielen1';
import { GROSSZAUBER, ARTEN, METEOR_FLUG, planeZauber } from './grosszauber-plan.js?v=20261209-zauber3';
import { createMeteorEffekt } from './meteor-effekt.js?v=20261209-zauber4';

const ABKLINGEN = 1.2, MAX_LAUFEND = 2;

export function createGrosszauberErw(welt) {
  const { THREE, anker, nahwelt: nah } = welt;
  if (!nah) throw new Error('grosszauber: welt.nahwelt fehlt');
  const laufend = [];
  const wirkung = [];   // kurze Lichtblitze/Staubringe { mesh, alter, dauer, gross }
  let abkling = 0, spitzeMs = 0, gewirkt = 0;

  // Meteor-Optik (Kopf, Schweif, Einschlag, Nachglut) steckt in meteor-effekt.js; hier nur Auslösen (absolute Planetenkoordinaten unter welt.anker)
  const effekt = createMeteorEffekt({ eltern: anker, seed: welt.seed });
  const ringGeo = new THREE.RingGeometry(0.75, 1, 48), kugelGeo = new THREE.SphereGeometry(1, 16, 10);

  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const Z = new THREE.Vector3(0, 0, 1);
  function rahmen() { const r = nah.rahmen(); return { E: V(r.x), U: V(r.y), S: V(r.z) }; }

  function blitz(welt3, oben, { farbe = 0xffd28a, gross = 10, dauer = 0.7, ring = true } = {}) {
    const mat = new THREE.MeshBasicMaterial({ color: farbe, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(ring ? ringGeo : kugelGeo, mat);
    m.position.copy(welt3).addScaledVector(oben, 0.4);
    if (ring) m.quaternion.setFromUnitVectors(Z, oben);
    m.frustumCulled = false; anker.add(m);
    wirkung.push({ mesh: m, alter: 0, dauer, gross });
  }

  /** Treffpunkt im Fadenkreuz (lokal) oder null */
  function zielPunkt(weite) {
    const { E, U, S } = rahmen(), b = zielD;
    const p = nah.zuLokal(zielO.x, zielO.y, zielO.z);
    return nah.strahl(p, { x: b.dot(E), y: b.dot(U), z: b.dot(S) }, weite);
  }

  /** vorgabe = lokaler Zielpunkt {x, y, z} statt Fadenkreuz (Prüfungen) */
  function wirke(art, vorgabe = null) {
    const def = GROSSZAUBER[art];
    if (!def) return { ok: false, text: 'Unbekannter Zauber' };
    if (abkling > 0 || laufend.length >= MAX_LAUFEND) return { ok: false, text: 'Die Kraft sammelt sich noch …' };
    const t = vorgabe ?? zielPunkt(def.weite);
    if (!t) return { ok: false, text: `${def.symbol} Ziel auf den Boden (höchstens ${def.weite} m)` };
    const p = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z), weit = Math.hypot(t.x - p.x, t.z - p.z);
    if (weit < def.minAbstand) return { ok: false, text: `${def.symbol} Zu nah – weiter weg zielen (ab ${def.minAbstand} m)` };
    const plan = planeZauber(art, t, { x: t.x - p.x, z: t.z - p.z }, welt.seed);
    // Punkte jetzt in Planeten-Richtungen/-Punkte umrechnen: unabhängig vom späteren Umsetzen der Nahwelt
    const dir = (x, z) => { const w = nah.zuWelt(x, nah.bodenHoehe(x, z), z); return V(w).normalize().toArray(); };
    const l0 = Math.hypot(t.x - p.x, t.z - p.z) || 1, fx = (t.x - p.x) / l0, fz = (t.z - p.z) / l0;
    const schritte = plan.schritte.map((s) => {
      const e = s.einschlag, y = e ? nah.bodenHoehe(e.x, e.z) : 0;
      return {
        t: s.t, brocken: s.brocken, gestartet: false,
        ops: s.ops.map((o) => [dir(o.x, o.z), o.r, o.dh]),
        // Nachzügler fallen von weit hinter ihrem Ziel flach herein (wie der Hauptmeteor)
        einschlag: e && { punkt: V(nah.zuWelt(e.x, y, e.z)), ...e, von: e.klein ? V(nah.zuWelt(e.x + fx * 55, y + 38, e.z + fz * 55)) : null },
      };
    });
    const lauf = { art, schritte, i: 0, t: 0, dauer: plan.dauer, mitte: V(nah.zuWelt(t.x, t.y, t.z)) };
    if (art === 'meteor') {
      const { U } = rahmen(), l = Math.hypot(t.x - p.x, t.z - p.z) || 1, fx = (t.x - p.x) / l, fz = (t.z - p.z) / l;
      // Start weit hinter dem Ziel, flach von vorn: er fliegt übers Fadenkreuz herein
      lauf.von = V(nah.zuWelt(t.x + fx * 170, t.y + 50, t.z + fz * 170));
      lauf.bis = lauf.mitte.clone(); lauf.oben = U.clone();
      effekt.startMeteor({ von: lauf.von, bis: lauf.bis, dauer: METEOR_FLUG, groesse: 1 });
    }
    laufend.push(lauf); abkling = ABKLINGEN; gewirkt++;
    return { ok: true, text: `${def.symbol} ${def.text}` };
  }

  function stoss(lauf, s) {
    const physik = welt.dienste.physik, t0 = performance.now();
    if (s.ops.length) welt.verformeViele?.(s.ops);
    if (s.einschlag) {
      physik?.einschlag(s.einschlag.punkt.toArray(), { brocken: s.einschlag.brocken, r: s.einschlag.r, dh: s.einschlag.dh });
      if (!s.einschlag.klein) welt.dienste.elemente?.quelle(s.einschlag.punkt,'lava',38,60);
      const oben = s.einschlag.punkt.clone().normalize();
      effekt.einschlag(s.einschlag.punkt, oben, s.einschlag.klein ? 0.3 : 1);
    }
    // Brocken springen aus den Eingriffen, Staubring je Stoß
    for (let k = 0; k < s.brocken && physik; k++) {
      const [d] = s.ops[k % s.ops.length], w = V(d).multiplyScalar(welt.R + welt.planet.oberflaeche(d[0], d[1], d[2], 0.5));
      const q = nah.zuLokal(w.x, w.y, w.z), a = (k / Math.max(1, s.brocken)) * Math.PI * 2 + lauf.i;
      physik.brocken({ x: q.x, y: q.y + 1.2, z: q.z }, { x: Math.cos(a) * 3, y: 6 + (k % 3), z: Math.sin(a) * 3 }, { art: 'stein' });
    }
    if (s.ops.length) {
      const [d, r] = s.ops[Math.floor(s.ops.length / 2)], w = V(d).multiplyScalar(welt.R + welt.planet.oberflaeche(d[0], d[1], d[2], 0.5));
      blitz(w, V(d), { farbe: 0xc8b08a, gross: r * 3 + 6, dauer: 0.8 });
      const q = nah.zuLokal(w.x, w.y, w.z); physik?.weckeUmkreis(q.x, q.z, r + 12);
    }
    spitzeMs = Math.max(spitzeMs, performance.now() - t0);
  }

    function update(dt) {
    abkling = Math.max(0, abkling - dt);
    for (let j = laufend.length - 1; j >= 0; j--) {
      const lauf = laufend[j]; lauf.t += dt;
      // höchstens ein Stoß je Bild: die Kosten verteilen sich
      if (lauf.i < lauf.schritte.length && lauf.t >= lauf.schritte[lauf.i].t) { stoss(lauf, lauf.schritte[lauf.i]); lauf.i++; }
      // Nachzügler beginnen ihren Flug rechtzeitig vor ihrem Einschlag
      for (const st of lauf.schritte) {
        if (st.einschlag?.klein && !st.gestartet && lauf.t >= st.t - st.einschlag.flug) {
          st.gestartet = true;
          effekt.startMeteor({ von: st.einschlag.von, bis: st.einschlag.punkt, dauer: st.einschlag.flug, groesse: 0.3 });
        }
      }
      if (lauf.t > lauf.dauer && lauf.i >= lauf.schritte.length) laufend.splice(j, 1);
    }
    effekt.update(dt);
    for (let j = wirkung.length - 1; j >= 0; j--) {
      const w = wirkung[j]; w.alter += dt;
      const f = w.alter / w.dauer;
      w.mesh.scale.setScalar(1 + w.gross * Math.sqrt(Math.min(1, f)));
      w.mesh.material.opacity = Math.max(0, 0.9 * (1 - f));
      if (f >= 1) { anker.remove(w.mesh); w.mesh.material.dispose(); wirkung.splice(j, 1); }
    }
  }

  const knoepfe = ARTEN.map((art) => {
    const def = GROSSZAUBER[art];
    return welt.knopf('z' + art[0].toUpperCase() + art.slice(1), `${def.symbol} ${def.name}`, () => {
      const r = wirke(art); welt.melde(r.text, r.ok);
    }, { gruppe: 'zauber' });
  });

  return {
    name: 'grosszauber',
    update,
    /** Für Prüfungen: wirke(art) wie der Knopf; info mit laufenden Zaubern und teuerstem Stoß (ms) */
    wirke,
    get info() { return { effekt: effekt.info, flug: laufend.find((l) => l.von)?.t ?? null, laufend: laufend.length, gewirkt, spitzeMs: +spitzeMs.toFixed(2), abkling: +abkling.toFixed(2) }; },
    dispose() {
      for (const k of knoepfe) k?.remove?.();
      for (const w of wirkung) { anker.remove(w.mesh); w.mesh.material.dispose(); }
      effekt.dispose();
      ringGeo.dispose(); kugelGeo.dispose();
    },
  };
}
