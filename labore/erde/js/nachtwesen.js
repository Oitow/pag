// Nachtwesen: Schemen lauern nachts im Dunkeln, kommen näher, wenn der Spieler kein Licht hat, und fliehen vor Feuer und Fackel.
// Regeln ohne THREE: nachtwesen-regeln.js (Test tests/erde-nachtwesen.test.mjs). Plan und Verträge: docs/plaene/NACHT-GEGNER.md
// Alle Aufrufe anderer Module sind optional (welt.dienste.licht / .kampf / .handfeuer / .ueberleben / .fundorte).
// Standard AUS (Goi 13.12., docs/ENTSCHEIDUNGEN.md): ohne Schalter ist das Modul leer und kostet nichts.
// Schalter: ?nachtwesen=an (wie gedacht: nachts im Dunkeln) · ?nachtwesen=test (2 Schemen 14 m vor dem Spieler, auch am Tag,
//           vergehen nicht, greifen nach 3 s an) · ?nachtwesen=still (wie test, greifen aber nie an – für Bilder). Test-Haken: modul.info.
// Eingeschaltet meldet es welt.dienste.nachtwesen (das Tagebuch-Ziel „Schatten vertreiben“ hängt daran).
import * as THREE from 'three';
import { createSchemen } from '../../../engine/models/kreaturen/schemen.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { dunkelheit, hellAn, randPunkt } from './nacht-regeln.js';
import { biom } from './klima.js';
import { SCHADEN, LEBEN, HIEB_TAKT, TEMPO, darfErscheinen, zielzahl, erscheinPlatz, nachtTag, entscheide, quellenAusFeuer, treffer, hudZeile } from './nachtwesen-regeln.js';

const MAX = 8;            // Instanzen je Bild-Geometrie
const WEG = 110;          // m: weiter weg wird ein Schemen abgebaut
const NEU_PROBE = 0.6;    // m Weg, bis die Bodenhöhe neu gelesen wird
const AUFRICHTEN = 2.1 / 1.6;

export function createNachtwesen(welt) {
  const schalter = new URLSearchParams(globalThis.location?.search || '').get('nachtwesen');
  if (!['an', '1', 'test', 'still'].includes(schalter)) return { name: 'nachtwesen', update() {}, dispose() {} };   // Standard: aus
  const testModus = schalter === 'test' || schalter === 'still', still = schalter === 'still';
  const { R, cam, planet } = welt;
  const grob = !!globalThis.matchMedia?.('(pointer: coarse)')?.matches;
  const zr = rng(hashSeed(welt.seed, 'schemen-verhalten'));

  // ---------- Zustand ----------
  const liste = [];              // lebende Schemen
  let naechte = [], getoetet = 0, gesehen = false;   // Spielstand
  let zeit = 0, scanT = 1, slot = 0, zaehlerHud = 0, hudText = '';
  let testAb = testModus ? performance.now() + 3000 : Infinity, testPos = null;
  let quellen = [], quellenT = 0, letzterStoss = 0, abmeldeKampf = null;
  const info = { anzahl: 0, zustaende: {}, ms: 0, draws: 0, dreiecke: 0 };

  // ---------- Darstellung: erst beim ersten Schemen aufbauen (am Tag kostet das Modul nichts) ----------
  let gruppe = null, modell = null, koerper = null, augenMesh = null, matK = null, matA = null, meshes = [];
  function baue() {
    modell = createSchemen({ seed: hashSeed(welt.seed, 'schemen') & 0xffff });
    gruppe = new THREE.Group(); gruppe.name = 'schemen';
    matK = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, emissive: 0x0b1118 });
    matA = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
    const neu = (geo, mat) => {
      const m = new THREE.InstancedMesh(geo, mat, MAX);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.count = 0; m.visible = false;
      gruppe.add(m); return m;
    };
    koerper = modell.frames.map((g) => neu(g, matK));
    augenMesh = neu(modell.augen, matA);
    meshes = [...koerper, augenMesh];
    welt.anker.add(gruppe);
    modell.augen.boundingBox.getCenter(augenMitte);
    info.draws = koerper.length + 1;
    info.dreiecke = modell.frames[0].attributes.position.count / 3 + modell.augen.attributes.position.count / 3;
  }

  // ---------- Licht ----------
  function holeQuellen(dt) {
    if ((quellenT -= dt) > 0) return;
    quellenT = 0.25;
    quellen = welt.dienste.licht?.quellen?.() ?? quellenAusFeuer(welt.dienste.handfeuer?.info);
  }

  // ---------- Boden ----------
  function bodenR(d) {
    const l = d.length(), pr = planet.probe(d.x / l, d.y / l, d.z / l, 0.5);
    return pr.wasser > pr.h + 0.15 ? null : R + pr.h;
  }

  // ---------- Erscheinen ----------
  const u = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), tmp = new THREE.Vector3(), rel = new THREE.Vector3();
  const wunsch = new THREE.Vector3(), cand = new THREE.Vector3(), w2 = new THREE.Vector3();
  function rahmen() {
    u.copy(cam).normalize();
    e1.set(0.3, 1, 0.2).cross(u).normalize(); e2.crossVectors(u, e1);
  }
  function neu(pos, br, extra = {}) {
    const vorn = rel.subVectors(cam, pos).projectOnPlane(tmp.copy(pos).normalize()).normalize().clone();
    return { id: `s${slot++}`, pos, vorn, bodenR: br, probeP: pos.clone(), steig: 0, zustand: 'lauern', leben: LEBEN, kreis: zr() < 0.5 ? -1 : 1,
      lauerT: 4 + zr() * 6, zurueckT: 0, fliehT: 0, hiebT: HIEB_TAKT, phase: zr() * 2, tempo: 0, blitz: 0, verfall: 0, tot: false, auf: 0,
      skala: 0.94 + zr() * 0.12, ton: 0.85 + zr() * 0.3, test: false, ...extra };
  }
  function probiereErscheinen(nachtNr, ziel) {
    rahmen();
    for (let v = 0; v < 4; v++) {
      const p = erscheinPlatz(welt.seed, nachtNr, slot + v, v);
      tmp.copy(cam).addScaledVector(e1, Math.cos(p.winkel) * p.abstand).addScaledVector(e2, Math.sin(p.winkel) * p.abstand);
      const br = bodenR(tmp);
      const pos = tmp.clone().setLength(br ?? R);
      if (!darfErscheinen({ dunkel: 1, sekSeitLaden: zeit, hell: hellAn(pos, quellen), wasser: br == null })) continue;
      liste.push(neu(pos, br, { kreis: p.kreis, lauerT: p.lauer }));
      return true;
    }
    slot++; return false;
  }
  function testSchemen() {
    rahmen();
    const rechts = tmp.crossVectors(welt.vorn, welt.oben).normalize().clone();
    for (const seit of [-3, 3]) {
      const dir = cam.clone().addScaledVector(welt.vorn, 14).addScaledVector(rechts, seit), br = bodenR(dir);
      if (br == null) continue;
      liste.push(neu(dir.setLength(br), br, { test: true, lauerT: still ? 1e9 : 3 }));
    }
    testPos = cam.clone();
  }

  // ---------- Kampf-Dienst ----------
  const kampfZiele = () => liste.filter((s) => !s.tot && s.zustand !== 'vergehen').map((s) => {
    tmp.copy(s.pos).normalize().multiplyScalar(0.9 * s.skala * s.auf).add(s.pos);
    return { id: s.id, art: 'schemen', x: tmp.x, y: tmp.y, z: tmp.z, r: 0.7 * s.skala, schade: (n, o) => schade(s, n, o) };
  });
  function schade(s, n, o = {}) {
    const t = treffer(s.leben, n);
    s.leben = t.leben; s.blitz = 0.3; s.test = s.test && !still;
    if (t.tot) {
      s.tot = true; s.zustand = 'vergehen'; getoetet++;
      const rest = welt.inventar?.gib?.('schattenstaub', 1) || 0;
      welt.melde(rest ? 'Schemen zerfällt – Tasche voll' : 'Schemen zerfällt: +1 Schattenstaub', true);
      return { tot: true };
    }
    if (o.stoss) { u.copy(s.pos).normalize(); w2.set(s.pos.x - o.stoss.x, s.pos.y - o.stoss.y, s.pos.z - o.stoss.z).projectOnPlane(u).normalize(); s.pos.addScaledVector(w2, 0.6); }
    s.zustand = 'zurueck'; s.zurueckT = o.schwer ? 1.2 : 0.6;
    return { tot: false };
  }

  // ---------- Bewegung ----------
  function bewege(s, dt, hindernisse) {
    const a = s.pos; u.copy(a).normalize();
    rel.subVectors(cam, a); const hoch = rel.dot(u); rel.addScaledVector(u, -hoch);
    const abstand = rel.length(), dist3 = cam.distanceTo(a);
    const dunkel = dunkelheit(welt.zw.sonne.dot(welt.oben));
    const hellS = hellAn(a, quellen), hellP = hellAn(cam, quellen);
    s.lauerT -= dt; s.zurueckT -= dt; s.fliehT -= dt; s.hiebT -= dt; s.blitz = Math.max(0, s.blitz - dt);
    // Fackelstoß (Vertrag licht.stoss): nahe Schemen fliehen
    const st = welt.dienste.licht?.stoss, jetzt = performance.now();
    let gestossen = false;
    if (st && st.t !== letzterStoss && jetzt - st.t < 600) {
      if (Math.hypot(a.x - st.x, a.y - st.y, a.z - st.z) < (st.r || 4) + 2) { gestossen = true; s.fliehT = 4; }
    }
    const alt = s.zustand;
    s.zustand = entscheide({ zustand: s.zustand, dunkel, abstand, hellSelbst: hellS, hellSpieler: hellP, stoss: gestossen, test: s.test, lauerT: s.lauerT, zurueckT: s.zurueckT, fliehT: s.fliehT });
    if (s.zustand === 'fliehen' && alt !== 'fliehen') s.fliehT = Math.max(s.fliehT, 2.5);
    if (s.zustand === 'lauern' && alt !== 'lauern') s.lauerT = 3 + zr() * 4;
    let v = TEMPO[s.zustand] ?? 0;
    switch (s.zustand) {
      case 'lauern':   // 25–40 m halten, im Kreis wandern
        if (abstand < 25) wunsch.copy(rel).negate().normalize();
        else if (abstand > 40) wunsch.copy(rel).normalize();
        else wunsch.crossVectors(u, rel).normalize().multiplyScalar(s.kreis);
        if (s.test) v = 0;
        break;
      case 'naehern': case 'angriff': wunsch.copy(rel).normalize(); if (abstand < 1.5) v = 0; break;   // so nah, dass auch die Faust (1,6 m + r) trifft
      case 'zurueck': case 'fliehen': wunsch.copy(rel).negate().normalize(); break;
      default: v = 0;
    }
    if (s.zustand === 'fliehen' && hellS > 0.05) {   // im Licht: auf kürzestem Weg hinaus
      randPunkt(w2.copy(a), quellen, 2); wunsch.subVectors(w2, a).projectOnPlane(u); if (wunsch.lengthSq() > 1e-6) wunsch.normalize();
    }
    // Blick: lauernde und zurückweichende Schemen sehen den Spieler an (Augen zeigen auf ihn), alle anderen in Laufrichtung
    const blick = s.zustand === 'lauern' || s.zustand === 'zurueck' ? w2.copy(rel).normalize() : wunsch;
    s.vorn.lerp(blick, Math.min(1, dt * 5)).projectOnPlane(u);
    if (s.vorn.lengthSq() < 1e-6) s.vorn.copy(blick);
    s.vorn.normalize();
    if (v > 0) {
      const dir = wunsch;
      cand.copy(a).addScaledVector(dir, v * dt);
      if (hellAn(cand, quellen) > 0.5 && hellAn(cand, quellen) > hellS) { v = 0; s.kreis = -s.kreis; }   // nie in den Lichtkreis hinein
      else { a.copy(cand); s.phase += v * dt / 0.85; }
    }
    if (abstand < 60 && hindernisse) for (const h of hindernisse) {
      tmp.set(a.x - h.x, a.y - h.y, a.z - h.z);
      const hh = tmp.dot(u); if (hh > 6 || hh < -3) continue;
      tmp.addScaledVector(u, -hh);
      const d = tmp.length(), rr = h.r + 0.35;
      if (d < rr && d > 1e-4) a.addScaledVector(tmp, (rr - d) / d);
    }
    for (const o of liste) {   // Schemen stehen nie ineinander: paarweise auseinanderschieben (je die Hälfte)
      if (o === s || o.zustand === 'vergehen') continue;
      tmp.subVectors(a, o.pos); tmp.addScaledVector(u, -tmp.dot(u));
      const d = tmp.length(), rr = 1.1 * Math.max(s.skala, o.skala);
      if (d >= rr) continue;
      if (d < 1e-3) tmp.crossVectors(u, s.vorn).multiplyScalar(s.id < o.id ? 1 : -1);
      if (tmp.lengthSq() > 1e-9) a.addScaledVector(tmp.normalize(), (rr - d) * 0.5);
    }
    if (a.distanceToSquared(s.probeP) > NEU_PROBE * NEU_PROBE) {
      const br = bodenR(a);
      if (br == null) { a.copy(s.probeP); s.kreis = -s.kreis; s.steig = 0; }
      else { s.steig = THREE.MathUtils.clamp((br - s.bodenR) / NEU_PROBE, -1.5, 1.5); s.bodenR = br; s.probeP.copy(a); }
    }
    a.setLength(s.bodenR + s.steig * a.distanceTo(s.probeP));
    s.tempo = v;
    // Aufrichten beim Angriff, Hieb: Ausholen kurz davor, Treffer bei hiebT ≤ 0
    s.auf += ((s.zustand === 'angriff' ? 1 : 0) - s.auf) * Math.min(1, dt * 6);
    s.aus = s.zustand === 'angriff' && s.hiebT < 0.45;
    if (s.zustand === 'angriff' && s.hiebT <= 0 && abstand < 3 && Math.abs(hoch) < 2.6 && !still) {
      s.hiebT = HIEB_TAKT;
      const von = { x: a.x, y: a.y, z: a.z };
      welt.dienste.kampf?.angriff?.(SCHADEN, { von, grund: 'Schemen', art: 'kralle' }) ?? welt.dienste.ueberleben?.schaden?.(SCHADEN, 'Schemen');
      s.zustand = 'zurueck'; s.zurueckT = 0.7;
    }
    return dist3;
  }

  // ---------- Zeichnen ----------
  const mEin = new THREE.Matrix4(), mSk = new THREE.Matrix4(), mBack = new THREE.Matrix4(), mAug = new THREE.Matrix4(), augenMitte = new THREE.Vector3();
  const mBasis = new THREE.Matrix4(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), sk = new THREE.Vector3(), px = new THREE.Vector3(), farbe = new THREE.Color(), pw = new THREE.Vector3();
  function zeichne(s, n) {
    const bild = s.aus ? 2 : s.tempo > 0.05 ? Math.floor(s.phase) & 1 : 0, mesh = koerper[bild];
    const i = mesh.count++, ia = augenMesh.count++;
    if (i >= MAX || ia >= MAX) { mesh.count = Math.min(mesh.count, MAX); augenMesh.count = Math.min(augenMesh.count, MAX); return; }
    u.copy(s.pos).normalize();
    px.crossVectors(u, s.vorn);
    mBasis.makeBasis(px, u, s.vorn);
    q.setFromRotationMatrix(mBasis);
    pw.subVectors(s.pos, cam);
    const f = s.verfall, k = s.skala * (1 + (AUFRICHTEN - 1) * s.auf);
    pw.addScaledVector(u, -f * 1.1 * k);                                      // sinkt ein
    sk.set(k * (1 + f * 0.5), k * (1 - f * 0.8), k * (1 + f * 0.5));            // löst sich auf: flach und breit
    m.compose(pw, q, sk);
    mesh.setMatrixAt(i, m);
    const b = s.blitz > 0 ? s.blitz / 0.3 : 0, t = s.ton * (1 - f * 0.5);
    farbe.setRGB(t + b * 1.4, t + b * 0.3, t + b * 0.3);
    mesh.setColorAt(i, farbe);
    // Augen wachsen mit der Entfernung (um die Kopfmitte), damit sie nachts aus 40 m noch als Lichtpunkte lesbar bleiben
    const e = 1 + Math.min(3, Math.max(0, pw.length() - 8) / 8);
    mEin.makeTranslation(augenMitte.x, augenMitte.y, augenMitte.z).multiply(mSk.makeScale(e, e, e)).multiply(mBack.makeTranslation(-augenMitte.x, -augenMitte.y, -augenMitte.z));
    augenMesh.setMatrixAt(ia, mAug.multiplyMatrices(m, mEin));
    const glut = (1 - f * 2 > 0 ? 1 - f * 2 : 0) * (1.3 + 0.25 * Math.sin(n * 2 + s.phase * 3));   // Augen überstrahlen (unbeleuchtet)
    farbe.setRGB(glut * 0.8, glut * 0.95, glut);
    augenMesh.setColorAt(ia, farbe);
  }

  // ---------- Update ----------
  function nachtNummer() {
    const uhr = welt.zw.uhr, tag = nachtTag(uhr.tag, uhr.stunde);
    let i = naechte.indexOf(tag);
    if (i < 0) { naechte.push(tag); i = naechte.length - 1; }
    return i + 1;
  }
  function update(dt) {
    zeit += dt;
    if (!welt.zw) return;
    const t0 = performance.now();
    const dunkel = dunkelheit(welt.zw.sonne.dot(welt.oben));
    const aktiv = liste.length > 0;
    if (!aktiv && !(testModus && t0 > testAb) && dunkel < 0.6) { info.anzahl = 0; hudText = ''; return; }   // Tag: ~0 ms
    holeQuellen(dt);
    if (!abmeldeKampf && welt.dienste.kampf?.ziel) abmeldeKampf = welt.dienste.kampf.ziel(kampfZiele);
    if (testModus && t0 > testAb && welt.spieler().gehen && (!testPos || (!liste.some((s) => s.test) && testPos.distanceTo(cam) > 40))) testSchemen();
    if (!testModus && (scanT -= dt) <= 0) {
      scanT = 1;
      if (dunkel >= 0.6 && zeit >= 20 && welt.spieler().gehen) {
        const nr = nachtNummer(), pr = planet.probe(u.copy(cam).normalize().x, u.y, u.z, 0.5);
        const fo = welt.dienste.fundorte?.orte;
        let nah = false;
        if (fo) for (const o of fo.values()) if (o.mitte && o.mitte.distanceTo(cam) < 160) { nah = true; break; }
        const ziel = zielzahl(nr, grob, biom(pr.temp, pr.feuchte), nah);
        if (liste.filter((s) => s.zustand !== 'vergehen').length < ziel) probiereErscheinen(nr, ziel);
      }
    }
    if (liste.length && !gruppe) baue();
    if (!liste.length) { info.anzahl = 0; return; }
    gruppe.position.copy(cam);
    for (const mesh of meshes) mesh.count = 0;
    const hindernisse = welt.natur?.naheHindernisse?.() || null;
    let lauernde = 0; const zs = info.zustaende;
    for (const k in zs) zs[k] = 0;
    for (let i = liste.length - 1; i >= 0; i--) {
      const s = liste[i];
      if (s.zustand === 'vergehen') {
        s.verfall += dt / (s.tot ? 1.2 : 2.5); s.tempo = 0; s.blitz = Math.max(0, s.blitz - dt);
        if (s.verfall >= 1) { liste.splice(i, 1); continue; }
      } else if (bewege(s, dt, hindernisse) > WEG && !s.test) { liste.splice(i, 1); continue; }
      zeichne(s, zeit);
      zs[s.zustand] = (zs[s.zustand] || 0) + 1;
      if ((s.zustand === 'lauern' || s.zustand === 'naehern') && cam.distanceTo(s.pos) < 60) lauernde++;
      if (!gesehen && s.zustand === 'lauern' && cam.distanceTo(s.pos) < 45) { gesehen = true; welt.melde('Zwei blasse Augen im Dunkeln …', false); }
    }
    for (const mesh of meshes) { mesh.visible = mesh.count > 0; if (mesh.visible) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } }
    const st = welt.dienste.licht?.stoss; if (st) letzterStoss = st.t;
    if (lauernde !== zaehlerHud || !hudText) { zaehlerHud = lauernde; hudText = hudZeile(zaehlerHud); }
    info.anzahl = liste.length;
    info.ms += (performance.now() - t0 - info.ms) * 0.05;
  }

  const dienst = { get anzahl() { return info.anzahl; } };
  welt.dienste.nachtwesen = dienst;
  const mod = {
    name: 'nachtwesen',
    info,
    update,
    hud: () => hudText,
    zustand: () => ({ naechte: naechte.slice(-30), getoetet, gesehen }),
    lade(z) { naechte = Array.isArray(z?.naechte) ? z.naechte.slice() : []; getoetet = z?.getoetet | 0; gesehen = !!z?.gesehen; },
    dispose() {
      abmeldeKampf?.(); abmeldeKampf = null;
      if (gruppe) { welt.anker.remove(gruppe); for (const mesh of meshes) mesh.dispose(); matK.dispose(); matA.dispose(); modell.dispose(); }
      liste.length = 0;
      if (welt.dienste.nachtwesen === dienst) delete welt.dienste.nachtwesen;
    },
  };
  if (testModus) globalThis.erdeNachtwesen = { mod, liste, welt };
  return mod;
}
