// Fackel + Lichtquellen (welt.dienste.licht) – Paket N2 aus docs/plaene/NACHT-GEGNER.md (Verträge §3).
// Knopf „🔥 Fackel“ / Taste T: anzünden (verbraucht eine Fackel aus der Tasche) → halten → nochmal drücken = in den Boden stecken
// (brennt dort weiter; „Nehmen“ (F) in der Nähe hebt sie auf) → ausgebrannt = weg. Regen verkürzt, starker Regen / Schwimmen löscht.
// Aussehen: Stock + Wickelkopf, Flamme aus zwei gekreuzten Flächen (additiv), ein Lichtschein auf dem Boden (folgt dem Gelände,
// der Gelände-Shader nimmt keine Punktlichter). Höchstens 3 Draw-Calls je Fackel. Zwei PointLights liegen IMMER in der Szene
// (aus = Intensität 0), damit Three.js beim Anzünden keine Shader neu übersetzt.
// Testschalter: ?fackel=1 (3 Fackeln in der Tasche) · ?fackel=an (wie 1, sofort angezündet in der Hand).
// Dienst welt.dienste.licht: quellen() · hell(p) · spieler · fackel · schwinge() · stoss.
import { BRENN_MIN, MAX_LICHT, rate, brenne, flackern, createFackelListe } from './fackel-regeln.js';
import { hellAn } from './nacht-regeln.js';
import { createMeshBuilder } from '../../../engine/render/mesh-builder.js';

const LAENGE = 0.62, FLAMME_Y = 0.70, R_FACKEL = 9, R_LAGER = 12, R_FLAMME = 12, R_GLUT = 6;
const RINGE = 5, SEG = 14, HEBUNG = 0.12;
const kurz = (f) => (f.rest < 10 ? 0.4 + 0.06 * f.rest : 1);   // kurz vor dem Ausbrennen schwächer

export function createFackel(welt) {
  const { THREE, scene, anker, cam, oben, blick, inventar: inv } = welt;
  const P = new URLSearchParams(globalThis.location?.search || '');
  const schalter = P.get('fackel');
  const liste = createFackelListe();

  // ---------- gemeinsames Aussehen ----------
  const bau = createMeshBuilder({ seed: 5, jitter: 0.012 });
  bau.cyl(0.022, 0.016, LAENGE, 0x6b4a2e, { y: LAENGE / 2 }, 7);
  bau.ico(0.052, 0x3b2a1a, { y: LAENGE + 0.02, sy: 1.5 });
  bau.cyl(0.05, 0.05, 0.05, 0x8a7350, { y: LAENGE - 0.07 }, 8);   // Wickelband aus Fasern
  const stockGeo = bau.geometry();
  const stockMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xd8b48a, fog: false });   // unbeleuchtet, warm: Eigenlicht der Flamme
  const flammeTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'), v = g.createRadialGradient(32, 84, 2, 32, 84, 50);
    v.addColorStop(0, 'rgba(255,248,200,1)'); v.addColorStop(0.35, 'rgba(255,170,60,0.95)'); v.addColorStop(0.75, 'rgba(230,80,20,0.4)'); v.addColorStop(1, 'rgba(160,40,10,0)');
    g.fillStyle = v; g.beginPath(); g.moveTo(32, 2); g.bezierCurveTo(52, 50, 62, 80, 32, 126); g.bezierCurveTo(2, 80, 12, 50, 32, 2); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const flammeGeo = (() => {   // zwei gekreuzte Flächen, Fuß in y = 0
    const b = 0.075, h = 0.30;
    const pos = [-b, 0, 0, b, 0, 0, b, h, 0, -b, h, 0, 0, 0, -b, 0, 0, b, 0, h, b, 0, h, -b];
    const uv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g;
  })();
  const flammeMat = new THREE.MeshBasicMaterial({ map: flammeTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false });

  function neueInstanz() {
    const grp = new THREE.Group(), stock = new THREE.Mesh(stockGeo, stockMat), flamme = new THREE.Mesh(flammeGeo, flammeMat);
    flamme.position.y = LAENGE + 0.04; stock.frustumCulled = false; flamme.frustumCulled = false;
    grp.add(stock, flamme); anker.add(grp);
    return { grp, flamme, modus: 'anker', phase: Math.random() * 10 };
  }

  // ---------- Licht: zwei feste PointLights + Lichtschein am Boden ----------
  const lichter = [0, 1].map(() => { const l = new THREE.PointLight(0xffa456, 0, 13, 1.8); anker.add(l); return l; });
  const scheinMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const nVert = 1 + RINGE * SEG;
  const scheine = Array.from({ length: MAX_LICHT }, () => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(nVert * 3), col = new Float32Array(nVert * 3), idx = [];
    for (let s = 0; s < SEG; s++) {
      const n = (s + 1) % SEG;
      idx.push(0, 1 + s, 1 + n);
      for (let r = 0; r < RINGE - 1; r++) { const a = 1 + r * SEG + s, b = 1 + r * SEG + n, c = a + SEG, d = b + SEG; idx.push(a, c, b, b, c, d); }
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
    const k = new THREE.Color(1, 0.52, 0.2);
    const setze = (i, s) => { const a = (1 - s) * (1 - s) * 0.95; col[i * 3] = k.r * a; col[i * 3 + 1] = k.g * a; col[i * 3 + 2] = k.b * a; };
    setze(0, 0); for (let r = 0; r < RINGE; r++) for (let s = 0; s < SEG; s++) setze(1 + r * SEG + s, (r + 1) / RINGE);
    const m = new THREE.Mesh(g, scheinMat()); m.frustumCulled = false; m.renderOrder = 2; m.visible = false; anker.add(m);
    return { m, g, pos, mitte: new THREE.Vector3(), fuer: null, alt: false };
  });
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), up = new THREE.Vector3(), rechts = new THREE.Vector3(), achse = new THREE.Vector3();
  const mat = new THREE.Matrix4(), zB = new THREE.Vector3(), xB = new THREE.Vector3();

  /** Boden unter der Flamme ablegen: Höhen auf einem kleinen Polarraster, nur bei > 0,5 m Bewegung neu. */
  function schein(slot, f, flammeAbs, staerke) {
    const S = scheine[slot];
    up.copy(flammeAbs).normalize();
    welt.bodenPunkt(up, v1);
    const neu = S.fuer !== f || S.mitte.distanceToSquared(v1) > 0.25;
    if (neu) {
      S.fuer = f; S.mitte.copy(v1); S.m.position.copy(v1);
      const R = R_FACKEL, p = S.pos;
      // lokale Basis in der Tangentialebene
      xB.set(0, 1, 0).cross(up); if (xB.lengthSq() < 1e-6) xB.set(1, 0, 0); xB.normalize(); zB.crossVectors(up, xB);
      p[0] = up.x * HEBUNG; p[1] = up.y * HEBUNG; p[2] = up.z * HEBUNG;
      for (let r = 0; r < RINGE; r++) for (let s = 0; s < SEG; s++) {
        const w = (s / SEG) * Math.PI * 2, d = ((r + 1) / RINGE) * R;
        v2.copy(v1).addScaledVector(xB, Math.cos(w) * d).addScaledVector(zB, Math.sin(w) * d).normalize();
        welt.bodenPunkt(v2, v3);
        const i = (1 + r * SEG + s) * 3;
        p[i] = v3.x - v1.x + up.x * HEBUNG; p[i + 1] = v3.y - v1.y + up.y * HEBUNG; p[i + 2] = v3.z - v1.z + up.z * HEBUNG;
      }
      S.g.attributes.position.needsUpdate = true;
    }
    const k = staerke * 0.55; S.m.material.color.setRGB(k, k, k); S.m.visible = true;
  }

  // ---------- Zustand ----------
  let t = 0, tick = 0, flare = 0, stossAb = 0, stoss = null, dach = false, dachT = 0, nass = false;
  let schwimmt = false;
  let quellenAlt = 0, quellenListe = [], ruhig = false;   // ruhig: keine Fackel, Lichter und Schein schon aus
  const flammeAbs = new THREE.Vector3(), lc = [0, 0, 0];   // lc: Kamera als Feld (je Bild neu befüllt statt cam.toArray())
  let spielMinVorher = null, testStart = schalter === '1' || schalter === 'an', anAmStart = schalter === 'an';

  const knopf = welt.knopf('kFackel', '🔥 Fackel', () => umschalten());
  const darf = () => { const s = welt.spieler(); return s.gehen; };
  const zahlTasche = () => inv.zaehle?.('fackel') ?? 0;
  const regenJetzt = () => welt.zw?.wetter?.regen ?? 0;

  function umschalten() {
    if (!darf()) return;
    const s = welt.spieler();
    if (liste.hand) {            // in den Boden stecken
      if (s.schwimmt) { welt.melde('Im Wasser lässt sich nichts stecken.', false); return; }
      v1.copy(cam).addScaledVector(welt.vorn, 1.0).normalize();
      welt.bodenPunkt(v1, v2);
      liste.stecken(v2.toArray());
      welt.melde('Fackel in den Boden gesteckt. Mit „Nehmen“ (F) wieder aufheben.', true);
      return;
    }
    if (zahlTasche() < 1) {
      const i = liste.naechste(cam.toArray(), 3);
      if (i >= 0) { liste.nehmen(i); welt.melde('Fackel aufgehoben.', true); } else welt.melde('Du hast keine Fackel. Herstellen: Stock + 2 Fasern.', false);
      return;
    }
    if (s.schwimmt || (!dach && regenJetzt() >= 0.85)) { welt.melde(s.schwimmt ? 'Im Wasser brennt keine Fackel.' : 'Im starken Regen lässt sich keine Fackel anzünden.', false); return; }
    inv.nimm('fackel', 1);
    liste.anzuenden(BRENN_MIN);
    welt.melde('Fackel angezündet.', true);
  }
  const taste = (e) => {
    if (e.code !== 'KeyT' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    umschalten();
  };
  addEventListener('keydown', taste);

  // ---------- Platzierung ----------
  function platziere(f, dt) {
    const inst = f.inst ??= neueInstanz();
    const flaeche = inst.flamme;
    const f0 = flackern(t, inst.phase);
    const hoch = (0.85 + 0.3 * f0) * (1 + (f === liste.hand ? flare * 0.6 : 0)) * (f.rest < 8 ? 0.55 + f.rest / 18 : 1);
    flaeche.scale.set(1 + 0.12 * Math.sin(t * 17 + inst.phase), hoch, 1 + 0.12 * Math.cos(t * 13 + inst.phase));
    flaeche.rotation.y = Math.sin(t * 5 + inst.phase) * 0.5;
    if (f === liste.hand) {
      const ich = welt.ansicht?.() === 1, fig = welt.dienste.figur;
      if (ich) {
        if (inst.modus === 'figur') { fig?.loesen(inst.grp); anker.add(inst.grp); inst.modus = 'anker'; }
        rechts.crossVectors(blick, oben).normalize(); v1.crossVectors(rechts, blick).normalize();   // v1 = Kamera-oben
        const wipp = Math.sin(t * 1.7) * 0.01;
        inst.grp.scale.setScalar(0.8);
        inst.grp.position.copy(cam).addScaledVector(blick, 0.72).addScaledVector(rechts, -0.33 + wipp).addScaledVector(v1, -0.40);
        achse.copy(v1).multiplyScalar(0.93).addScaledVector(blick, 0.22).addScaledVector(rechts, 0.2).normalize();
        zB.copy(blick).negate(); xB.crossVectors(achse, zB).normalize(); zB.crossVectors(xB, achse);
        mat.makeBasis(xB, achse, zB); inst.grp.quaternion.setFromRotationMatrix(mat);
        flammeAbs.copy(inst.grp.position).addScaledVector(achse, FLAMME_Y);
      } else if (fig) {
        // Hand-lokal: +y = hoch, +z = vorn (gemessen in Ruhepose)
        if (inst.modus !== 'figur') { inst.grp.scale.setScalar(1); fig.befestigen('handL', inst.grp); inst.grp.position.set(0, -0.14, 0.02); inst.grp.rotation.set(0.45, 0, 0); inst.modus = 'figur'; }
        inst.grp.updateWorldMatrix(true, true);
        inst.grp.localToWorld(flammeAbs.set(0, FLAMME_Y, 0)).sub(anker.position);
      } else flammeAbs.copy(cam).addScaledVector(blick, 0.6);
    } else {
      if (inst.modus === 'figur') { welt.dienste.figur?.loesen(inst.grp); anker.add(inst.grp); inst.modus = 'anker'; }
      inst.grp.scale.setScalar(1); v1.fromArray(f.ort); up.copy(v1).normalize();
      inst.grp.position.copy(v1);
      inst.grp.quaternion.setFromUnitVectors(v3.set(0, 1, 0), up);
      flammeAbs.copy(v1).addScaledVector(up, FLAMME_Y);
    }
    inst.abs = (inst.abs ?? new THREE.Vector3()).copy(flammeAbs);
    inst.grp.visible = f === liste.hand || cam.distanceToSquared(inst.abs) < 200 * 200;
  }

  function entfernen(f) {
    if (f.inst) { welt.dienste.figur?.loesen(f.inst.grp); anker.remove(f.inst.grp); f.inst = null; }
    liste.entferne(f);
  }

  function update(dt) {
    if (testStart && cam.lengthSq() > 0) {
      testStart = false; inv.gib('fackel', 3);
      if (anAmStart) { anAmStart = false; umschalten(); }
    }
    t += dt; tick++;
    const zw = welt.zw, jetzt = zw.uhr.stunde + zw.uhr.tag * 24;
    const dMin = spielMinVorher == null ? 0 : Math.max(0, jetzt - spielMinVorher) * 60;
    spielMinVorher = jetzt;
    flare = Math.max(0, flare - dt * 2);

    // Keine Fackel (fast immer am Tag): nur der Knopf alle 6 Bilder – Lichter, Schein und Sortieren entfallen
    if (!liste.liste.length) {
      if (!ruhig) { ruhig = true; for (const S of scheine) { S.m.visible = false; S.fuer = null; } for (const l of lichter) l.intensity = 0; }
      if (tick % 6 === 0 || tick < 3) knopfZeigen();
      if (stoss && performance.now() - stossAb > 500) stoss = null;
      return;
    }
    ruhig = false;
    {
      if ((dachT -= dt) <= 0) { dachT = 0.5; dach = !!welt.dienste.bau?.unterDach?.(cam); schwimmt = !!welt.spieler().schwimmt; }
      const regen = regenJetzt();
      for (const f of liste.liste.slice()) {
        const grund = brenne(f, dMin, { regen, dach: f === liste.hand ? dach : false, nass: f === liste.hand && schwimmt });
        if (grund) {
          if (grund !== 'aus' || f === liste.hand || (f.ort && cam.distanceToSquared(v1.fromArray(f.ort)) < 400)) welt.melde(grund === 'aus' ? 'Die Fackel ist ausgebrannt.' : grund === 'regen' ? 'Der Regen hat die Fackel gelöscht.' : 'Die Fackel ist im Wasser erloschen.', false);
          entfernen(f);
        }
      }
    }
    lc[0] = cam.x; lc[1] = cam.y; lc[2] = cam.z;
    const mit = liste.mitLicht(lc, MAX_LICHT);
    for (const f of liste.liste) platziere(f, dt);
    // Lichter und Boden-Schein
    for (let i = 0; i < MAX_LICHT; i++) {
      const f = mit[i];
      if (!f) { scheine[i].m.visible = false; scheine[i].fuer = null; continue; }
      const nah = cam.distanceToSquared(f.inst.abs) < 90 * 90;
      if (!nah) { scheine[i].m.visible = false; continue; }
      const staerke = kurz(f) * (0.9 + 0.1 * flackern(t, f.inst.phase)) * (1 + (f === liste.hand ? flare * 0.5 : 0));
      schein(i, f, f.inst.abs, staerke);
    }
    // PointLight 0: Handfackel (oder nächste gesteckte), PointLight 1: nächste gesteckte
    for (let i = 0; i < lichter.length; i++) {
      const l = lichter[i], f = mit[i];
      if (f?.inst && cam.distanceToSquared(f.inst.abs) < 90 * 90) {
        l.position.copy(f.inst.abs);
        l.intensity = 9 * kurz(f) * flackern(t, f.inst.phase) * (1 + (f === liste.hand ? flare : 0));
      } else l.intensity = 0;
    }
    if (tick % 6 === 0 || tick < 3) knopfZeigen();
    if (stoss && performance.now() - stossAb > 500) stoss = null;
  }
  function knopfZeigen() {
    lc[0] = cam.x; lc[1] = cam.y; lc[2] = cam.z;
    const sicht = darf() && (zahlTasche() > 0 || !!liste.hand || liste.naechste(lc, 3) >= 0);
    knopf.hidden = !sicht; knopf.classList.toggle('on', !!liste.hand);
  }

  // ---------- Dienst ----------
  function quellenBauen() {
    const q = [];
    for (const f of liste.liste) if (f.inst?.abs) q.push({ x: f.inst.abs.x, y: f.inst.abs.y, z: f.inst.abs.z, r: R_FACKEL, art: 'fackel' });
    const hf = welt.dienste.handfeuer?.info;
    if (hf?.ort && (hf.phase === 'flamme' || hf.phase === 'glut')) q.push({ x: hf.ort[0], y: hf.ort[1], z: hf.ort[2], r: hf.phase === 'flamme' ? R_FLAMME : R_GLUT, art: 'feuer' });
    for (const w of welt.dienste.bau?.feuerPunkte?.(cam, 200) ?? []) q.push({ x: w.x, y: w.y, z: w.z, r: R_LAGER, art: 'lager' });
    return q;
  }
  const quellen = () => {
    const jetzt = performance.now();
    if (jetzt - quellenAlt > 250) { quellenAlt = jetzt; quellenListe = quellenBauen(); }
    return quellenListe;
  };
  const dienst = {
    quellen,
    hell: (p) => hellAn(p, quellen()),
    get spieler() { return hellAn(cam, quellen()); },
    get fackel() { const h = liste.hand; return h ? { brennt: h.rest > 0, gehalten: true, rest: h.rest } : null; },
    schwinge() {
      if (!liste.hand) return false;
      flare = 1; stossAb = performance.now();
      v1.copy(cam).addScaledVector(welt.vorn, 2);
      stoss = { x: v1.x, y: v1.y, z: v1.z, r: 4, t: stossAb };
      return true;
    },
    get stoss() { return stoss; },
  };
  welt.dienste.licht = dienst;

  return {
    name: 'fackel',
    update,
    aktion(was) {
      if (was !== 'nehmen' || !darf()) return null;
      const i = liste.naechste(cam.toArray(), 3);
      if (i < 0) return null;
      if (liste.hand) return { ok: false, text: 'Du hältst schon eine Fackel.' };
      liste.nehmen(i); return { ok: true, text: 'Fackel aufgehoben.' };
    },
    hud() { const h = liste.hand; return h ? `🔥 Fackel ${Math.ceil(h.rest)} min` : ''; },
    zustand() { return liste.zustand(); },
    lade(z) { for (const f of liste.liste.slice()) entfernen(f); liste.lade(z); },
    dispose() {
      removeEventListener('keydown', taste);
      for (const f of liste.liste.slice()) entfernen(f);
      for (const l of lichter) anker.remove(l), l.dispose?.();
      for (const S of scheine) { anker.remove(S.m); S.g.dispose(); S.m.material.dispose(); }
      stockGeo.dispose(); stockMat.dispose(); flammeGeo.dispose(); flammeMat.dispose(); flammeTex.dispose();
      knopf.remove();
      if (welt.dienste.licht === dienst) delete welt.dienste.licht;
    },
  };
}
