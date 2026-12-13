// Steinwächter (N4, docs/plaene/NACHT-GEGNER.md): an manchen Steinkreisen schläft ein 11 m hoher Riese.
// Nachts erwacht er, jagt, holt zum Faustschlag aus (Warnring), reißt dauerhafte Krater (Journal), kniet danach 2,8 s –
// dann ist die Brust-Rune treffbar (Kampfziel 'rune'). Besiegt: zerfällt in Blöcke, lässt einen Runenstein da.
// Regeln: steinwaechter-regeln.js (rein) · Modell: engine/models/kreaturen/steinwaechter.js · Dienste nur optional (kampf, physik, ueberleben).
// Schalter: ?riese=aus · ?riese=test (wach, 35 m vor dem Spieler, auch am Tag) · ?riese=schlaf (schlafend 30 m vor dem Spieler, wie echt, nicht gespeichert)
import * as THREE from 'three';
import { createSteinwaechter as baueModell, poseWerte, mische, STEHEN } from '../../../engine/models/kreaturen/steinwaechter.js?v=20261213-fein1';
import { faustLage } from '../../../engine/models/kreaturen/steinwaechter-posen.js';
import { createMeshBuilder, standardMaterial } from '../../../engine/render/mesh-builder.js';
import { tangentenRahmen } from '../../../engine/world/fundorte.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { dunkelheit } from './nacht-regeln.js';
import { createWaechter, hatWaechter, K } from './steinwaechter-regeln.js';

const SICHT = 160, WEG_AB = 260, RING_N = 64, GLATT = (k) => Math.min(1, Math.max(0, k));

export function createSteinwaechter(welt) {
  const { anker, cam, R } = welt;
  const schalter = new URLSearchParams(globalThis.location?.search || '').get('riese');
  const faustAlt = new URLSearchParams(globalThis.location?.search || '').get('faust') === '0';   // ?faust=0: Fäuste dürfen ins Gelände (alt)
  const aus = schalter === 'aus', testModus = schalter === 'test' || schalter === 'schlaf';
  const besiegt = new Set(), felsen = new Map();   // felsen: id → { gruppe, geos }
  const V = () => new THREE.Vector3(), t1 = V(), t2 = V(), t3 = V(), M = new THREE.Matrix4();
  const mat = standardMaterial();
  const t00 = performance.now();
  let akt = null, scan = 0, testT = 0, testGemacht = false, abmelden = null, msMit = 0, msMax = 0, krater = null, kraterPruefe = 0, beuteOffen = null, flick = 0;

  // Warnring (billig, additiv, folgt dem Boden) und Wurfbrocken: je 1 Draw-Call, nur sichtbar, wenn gebraucht
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((RING_N + 1) * 2 * 3), 3));
  { const ix = []; for (let i = 0; i < RING_N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } ringGeo.setIndex(ix); }
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6a1e, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const ring = new THREE.Mesh(ringGeo, ringMat); ring.frustumCulled = false; ring.visible = false; anker.add(ring);
  const bGeo = createMeshBuilder({ seed: 9 }).ico(1.0, '#7b786f', {}, 1).ico(0.6, '#55534d', { x: 0.6, y: 0.3, z: 0.2 }, 0).ico(0.5, '#506d30', { y: 0.9, sy: 0.4 }, 0).geometry();
  const brockenMesh = new THREE.Mesh(bGeo, mat); brockenMesh.visible = false; brockenMesh.castShadow = true; anker.add(brockenMesh);
  let wurf = null;   // { pos, vel, t, ziel, flug }

  // ---- Hilfen
  const sicher = (fn) => { try { return fn(); } catch (e) { console.warn('steinwaechter:', e); return undefined; } };
  /** Punkt im Rahmen des Wächters (m relativ zum Start) → absoluter Bodenpunkt */
  function punkt(a, x, z, out) {
    t3.copy(a.D).multiplyScalar(R).addScaledVector(a.e1, x).addScaledVector(a.e2, z).normalize();
    return welt.bodenPunkt(t3, out);
  }
  /** Absolute Lage eines Punkts im Modell (Gelenk o, Versatz lokal) – ohne Abhängigkeit vom Stand des Ankers */
  function absPos(a, o, out, lx = 0, ly = 0, lz = 0) {
    out.set(lx, ly, lz);
    for (let n = o; n && n !== anker; n = n.parent) { n.updateMatrix?.(); out.applyMatrix4(n.matrix); }
    return out;
  }
  const rel = (a, p) => { t1.copy(p).sub(a.start); return [t1.dot(a.e1), t1.dot(a.e2)]; };
  let relX = 0, relZ = 0;   // relIn: wie rel, aber ohne neues Feld (läuft jedes Bild)
  const relIn = (a, p) => { t1.copy(p).sub(a.start); relX = t1.dot(a.e1); relZ = t1.dot(a.e2); };
  const schritt = { sx: 0, sz: 0, dunkel: 0 };
  function spielerSchaden(a, n, von, art = 'wucht') {
    sicher(() => welt.dienste.kampf?.angriff?.(n, { von: { x: von.x, y: von.y, z: von.z }, grund: 'Steinwächter', art }) ?? welt.dienste.ueberleben?.schaden?.(n, 'Steinwächter'));
  }
  function ringSetze(a, P, r) {
    const pos = ringGeo.attributes.position.array, up = t2.copy(P).normalize(), q = V();
    for (let i = 0; i <= RING_N; i++) {
      const w = i / RING_N * Math.PI * 2, c = Math.cos(w), s = Math.sin(w);
      for (let k = 0; k < 2; k++) {
        const rr = k ? r : r - 0.7;
        q.copy(P).addScaledVector(a.e1, c * rr).addScaledVector(a.e2, s * rr).normalize();
        welt.bodenPunkt(q, q); q.sub(P).addScaledVector(up, 0.3);
        const o = (i * 2 + k) * 3; pos[o] = q.x; pos[o + 1] = q.y; pos[o + 2] = q.z;
      }
    }
    ringGeo.attributes.position.needsUpdate = true; ringGeo.computeBoundingSphere();
    ring.position.copy(P); ring.visible = true;
  }
  function debris(a, P, n, st = 7) {
    const ph = welt.dienste.physik, nah = welt.nahwelt; if (!ph || !nah) return;
    const q = nah.zuLokal(P.x, P.y, P.z), z = rng(hashSeed(a.id, 'debris', Math.round(q.x), Math.round(q.z)));
    for (let i = 0; i < n; i++) { const w = z() * 6.283, h = 2 + z() * st * 0.5; ph.brocken({ x: q.x, y: q.y + 1.4, z: q.z }, { x: Math.cos(w) * h, y: 4 + z() * st * 0.6, z: Math.sin(w) * h }, { art: 'stein' }); }
    ph.weckeUmkreis?.(q.x, q.z, 10);
  }

  // ---- Aufstellen
  function spawn(id, d, { tagEgal = false, wach = false, speichern = true } = {}) {
    const dir = V().set(d[0], d[1], d[2]).normalize(), [e1, e2] = tangentenRahmen([dir.x, dir.y, dir.z]);
    const start = welt.bodenPunkt(dir.clone(), V());
    const seed = hashSeed(welt.seed, id), modell = baueModell({ seed }), regeln = createWaechter({ seed, wach, tagEgal });
    const a = { id, D: dir, e1: V().fromArray(e1), e2: V().fromArray(e2), start, modell, regeln, speichern, zustand: '', cur: poseWerte(wach ? 'stehen' : 'schlaf'), ringT: 0, grab: false, tot: false, ziele: [], flackert: 0, lautT: 0 };
    anker.add(modell.gruppe); modell.setzeWerte(a.cur); ausrichten(a); return a;
  }
  function ausrichten(a) {
    const s = a.regeln.s;
    if (a.lx === s.x && a.lz === s.z && a.lk === s.kurs) return;   // nichts bewegt → kein Boden-Abtasten
    a.lx = s.x; a.lz = s.z; a.lk = s.kurs;
    const P = (s.x === 0 && s.z === 0) ? t2.copy(a.start) : punkt(a, s.x, s.z, t2), g = a.modell.gruppe;
    const up = t1.copy(P).normalize(), h = V().copy(a.e1).multiplyScalar(Math.cos(s.kurs)).addScaledVector(a.e2, Math.sin(s.kurs));
    h.addScaledVector(up, -h.dot(up)).normalize();
    const x = V().crossVectors(up, h);
    M.makeBasis(x, up, h); g.quaternion.setFromRotationMatrix(M); g.position.copy(P);
    g.updateMatrix();
  }
  function abbau(a) {
    anker.remove(a.modell.gruppe); a.modell.dispose(); ring.visible = false; wurf = null; brockenMesh.visible = false;
  }

  // ---- Blöcke nach dem Sieg / Felsen bleiben liegen (deterministisch, auch nach dem Neuladen)
  function felsenAuf(id, d) {
    if (felsen.has(id)) return;
    const dir = V().set(d[0], d[1], d[2]).normalize(), [e1, e2] = tangentenRahmen([dir.x, dir.y, dir.z]), z = rng(hashSeed(welt.seed, id, 'felsen'));
    const gruppe = new THREE.Group(), geos = [], b = V();
    for (const bl of baueModell({ seed: hashSeed(welt.seed, id) }).zerfall()) {
      if (!bl.gross) continue;
      const w = z() * 6.283, ab = 2 + z() * 4.5;
      b.copy(dir).multiplyScalar(R).addScaledVector(V().fromArray(e1), Math.cos(w) * ab).addScaledVector(V().fromArray(e2), Math.sin(w) * ab).normalize();
      const P = welt.bodenPunkt(b.clone(), V()), g = createMeshBuilder({ seed: hashSeed(id, ab) }).ico(bl.r * 1.5, '#7b786f', { sy: 0.8, rx: z() * 3, ry: z() * 3 }, 1).ico(bl.r * 0.7, '#506d30', { y: bl.r * 1.0, sy: 0.35 }, 0).geometry();
      geos.push(g); const m = new THREE.Mesh(g, mat); m.position.copy(P).addScaledVector(P.clone().normalize(), -bl.r * 0.3); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P.clone().normalize()); m.castShadow = m.receiveShadow = true; gruppe.add(m);
    }
    anker.add(gruppe); felsen.set(id, { gruppe, geos });
  }
  function felsenWeg(id) { const f = felsen.get(id); if (!f) return; anker.remove(f.gruppe); for (const g of f.geos) g.dispose(); felsen.delete(id); }

  function besiegtBehandeln(a) {
    const s = a.regeln.s, P = absPos(a, a.modell.gruppe, V()), nah = welt.nahwelt, ph = welt.dienste.physik;
    a.tot = true;
    if (nah && ph) for (const bl of a.modell.zerfall()) {
      if (bl.gross) continue;
      absPos(a, a.modell.gruppe, t1, bl.x, bl.y, bl.z); const q = nah.zuLokal(t1.x, t1.y, t1.z);
      ph.brocken({ x: q.x, y: q.y, z: q.z }, { x: (Math.random() - 0.5) * 6, y: 2 + Math.random() * 3, z: (Math.random() - 0.5) * 6 }, { art: 'stein' });
    }
    if (a.id !== 'test' && a.speichern) { besiegt.add(a.id); welt.speichern?.(); }
    abbau(a); felsenAuf(a.id, a.D.toArray());
    welt.melde?.('🗿 Der Steinwächter zerfällt in Blöcke!', true);
    const rest = welt.inventar?.gib?.('runenstein', 1) ?? 0;
    if (rest > 0) { beuteOffen = a.D.clone(); welt.melde?.('Tasche voll – der Runenstein wartet im Geröll.', false); } else welt.melde?.('+1 Runenstein', true);
    a.P = P;
  }

  // ---- Kampfziele (N3): Körper ohne Schaden, Rune nur kniend
  function quelle() {
    const a = akt; if (!a || a.tot || !a.regeln.wach) return [];
    const g = a.modell.gelenke, liste = a.ziele;
    const teil = (i, id, o, y, r, lz = 0) => { const z = liste[i] ??= { id, art: 'stein', x: 0, y: 0, z: 0, r, schade: () => ({ tot: false, kein: true }), kein: true }; absPos(a, o, t1, 0, y, lz); z.x = t1.x; z.y = t1.y; z.z = t1.z; z.r = r; return z; };
    const aus = [teil(0, 'koerper', g.hueft, 0, 2.2), teil(1, 'koerper', g.rumpf, 2, 2.6), teil(2, 'koerper', g.kopf, 1, 1.5), teil(3, 'koerper', g.beinL, -2.5, 1.5), teil(4, 'koerper', g.beinR, -2.5, 1.5),
      teil(5, 'koerper', a.modell.faust[0], 0, 1.3), teil(6, 'koerper', a.modell.faust[1], 0, 1.3)];
    if (a.regeln.verwundbar) {
      const z = liste[7] ??= { id: 'rune', art: 'rune', x: 0, y: 0, z: 0, r: 1.2, kein: false, schade: (n) => { const r = a.regeln.schade(n); a.flackert = 1; return { tot: r.tot, kein: !r.treffer }; } };
      absPos(a, a.modell.brust, t1); z.x = t1.x; z.y = t1.y; z.z = t1.z; aus.push(z);
    }
    return aus;
  }

  // ---- Ereignisse der Regeln
  function ereignis(a, e) {
    const s = a.regeln.s;
    if (e.typ === 'erwacht') welt.melde?.('🗿 Der Steinwächter erwacht!', false);
    else if (e.typ === 'aufprall') {
      const P = punkt(a, e.x, e.z, V()), dir = P.clone().normalize(), ar = dir.toArray();
      const vor = welt.bodenHoehe?.(dir.clone());
      sicher(() => welt.verformeViele?.([[ar, 2.5, -0.7]]));
      krater = { vor, nach: null, punkt: dir.clone() }; kraterPruefe = 0.6;
      debris(a, P, 7); a.ringT = 0.5;
      const [sx, sz] = rel(a, cam);
      if (Math.hypot(sx - e.x, sz - e.z) < e.r) { spielerSchaden(a, K.SCHADEN_FAUST, P); welt.melde?.('Die Faust trifft dich!', false); }
    } else if (e.typ === 'stampfen') {
      const P = punkt(a, e.x, e.z, V()); debris(a, P, 4, 5); a.ringT = 0.4;
      const [sx, sz] = rel(a, cam);
      if (Math.hypot(sx - e.x, sz - e.z) < e.r && welt.spieler().amBoden !== false) { spielerSchaden(a, K.SCHADEN_STAMPF, P); welt.melde?.('Der Boden bebt!', false); }
    } else if (e.typ === 'wurf') {
      absPos(a, a.modell.faust[0], t1); absPos(a, a.modell.faust[1], t2); const A = t1.add(t2).multiplyScalar(0.5).clone();
      const B = punkt(a, e.zx, e.zz, V()), up = A.clone().normalize(), T = K.WURF_FLUG;
      const vel = B.clone().sub(A).divideScalar(T).addScaledVector(up, 0.5 * 9.81 * T);
      wurf = { pos: A, vel, t: 0, ziel: B, up, flug: T, a };
    } else if (e.typ === 'besiegt') besiegtBehandeln(a);
  }
  function wurfStep(dt) {
    const w = wurf; w.t += dt; w.vel.addScaledVector(w.up, -9.81 * dt); w.pos.addScaledVector(w.vel, dt);
    brockenMesh.position.copy(w.pos); brockenMesh.rotation.x += dt * 3; brockenMesh.visible = true;
    if (w.t >= w.flug) {
      const a = w.a, B = w.ziel; wurf = null; brockenMesh.visible = false;
      sicher(() => welt.verformeViele?.([[B.clone().normalize().toArray(), 1.6, -0.5]]));
      debris(a, B, 5, 6);
      const [sx, sz] = rel(a, cam), [bx, bz] = rel(a, B);
      if (Math.hypot(sx - bx, sz - bz) < 2.8) { spielerSchaden(a, K.SCHADEN_WURF, B); welt.melde?.('Ein Felsbrocken trifft dich!', false); }
    }
  }

  // ---- Fäuste nie im Gelände (Knien, Schlag, Greifen; Hang vor ihm): Boden unter jeder Faust relativ zum Boden an den Füßen.
  //      Neu gelesen nur, wenn die Faust tief ist und > 0,4 m weiter steht (je Lesen eine Geländeabfrage).
  function faustBoden(a) {
    const g = a.modell.gruppe, fb = a.faustBoden ??= { l: 0, r: 0, p: [V().setScalar(1e9), V().setScalar(1e9)] };
    const fuss = g.position.length() - R;
    for (let i = 0; i < 2; i++) {
      const f = faustLage(a.cur, i ? 1 : -1);
      if (f.unten > 3) continue;   // hoch oben (Ausholen, Gehen): Boden egal
      t3.set(f.x, f.y, f.z).applyQuaternion(g.quaternion).add(g.position);
      if (t3.distanceToSquared(fb.p[i]) < 0.16) continue;
      fb.p[i].copy(t3);
      const h = welt.bodenHoehe?.(t3);
      if (Number.isFinite(h)) fb[i ? 'r' : 'l'] = h - fuss;
    }
    return fb;
  }

  // ---- Pose je Zustand
  function zielPose(a) {
    const s = a.regeln.s, f = s.leben <= K.LEBEN * K.SCHNELL_AB ? 1.4 : 1;
    switch (s.zustand) {
      case 'schlaf': return [poseWerte('schlaf'), 3];
      case 'erwachen': return [mische(poseWerte('schlaf'), STEHEN, GLATT(s.t / K.ERWACHEN)), 30];
      case 'ausholen': return [poseWerte('ausholen', s.t / (K.HOLEN / f)), 12];
      case 'schlag': return [poseWerte('schlag', s.t / K.SCHLAG), 60];
      case 'knien': case 'tot': return [poseWerte('knien', GLATT(s.t / 0.5)), 20];
      case 'aufstehen': return [poseWerte('aufstehen', s.t / (K.AUFSTEHEN / f)), 20];
      case 'stampfen': return [poseWerte('stampfen', s.t / (K.STAMPF_DAUER / f)), 25];
      case 'werfen': return [poseWerte('werfen', s.t / (K.WURF_DAUER / f)), 25];
      default: return [s.tempo > 0 ? poseWerte('gehen', s.phase) : poseWerte('stehen'), 10];
    }
  }

  function aktiv(dt) {
    const a = akt, s = a.regeln.s, hs = welt.zw?.sonne ? welt.zw.sonne.dot(welt.oben) : 1;
    relIn(a, cam); schritt.sx = relX; schritt.sz = relZ; schritt.dunkel = dunkelheit(hs);
    for (const e of a.regeln.step(dt, schritt)) ereignis(a, e);
    if (a.tot) return;
    if (a.zustand !== s.zustand) {   // Zustandswechsel: Warnring setzen
      a.zustand = s.zustand; a.grab = false; a.ruht = false;
      if (s.zustand === 'ausholen') { ringSetze(a, punkt(a, s.zielX, s.zielZ, V()), K.AUFPRALL_R); a.ringT = 0; }
      else if (s.zustand === 'stampfen') { ringSetze(a, punkt(a, s.x, s.z, V()), K.STAMPF_R); a.ringT = 0; }
      else if (a.ringT <= 0) ring.visible = false;
    }
    if (s.zustand === 'werfen' && !a.grab && s.t >= 0.45 * K.WURF_DAUER) {
      a.grab = true;
      const P = punkt(a, s.x + Math.cos(s.kurs) * 3, s.z + Math.sin(s.kurs) * 3, V());
      sicher(() => welt.verformeViele?.([[P.clone().normalize().toArray(), 1.6, -0.5]])); debris(a, P, 3, 4);
    }
    if (s.zustand === 'werfen' && !wurf && !a.regeln.s.gewurfen && a.grab) {   // Brocken in den Händen
      absPos(a, a.modell.faust[0], t1); absPos(a, a.modell.faust[1], t2); brockenMesh.position.copy(t1).add(t2).multiplyScalar(0.5); brockenMesh.visible = true;
    }
    // Warnring pulsiert, bis der Schlag fällt
    if (ring.visible) {
      if (s.zustand === 'ausholen') ringMat.opacity = 0.25 + 0.55 * GLATT(s.t / K.HOLEN) * (0.8 + 0.2 * Math.sin(s.t * 20));
      else if (s.zustand === 'stampfen') ringMat.opacity = 0.25 + 0.55 * GLATT(s.t / K.STAMPF_T);
      else if (a.ringT > 0) { a.ringT -= dt; ringMat.opacity = Math.max(0, a.ringT) * 1.6; if (a.ringT <= 0) ring.visible = false; }
      else if (s.zustand !== 'schlag') ring.visible = false;
    }
    if (s.zustand !== 'schlaf') ausrichten(a);
    // Schläft er und liegt fertig da (Pose eingeschwungen, Rune ruhig), ändert sich nichts: kein Mischen, keine Gelenke, keine Farbe
    if (a.ruht && s.zustand === 'schlaf' && a.flackert === 0) return;
    const [ziel, rate] = zielPose(a);
    a.cur = mische(a.cur, ziel, 1 - Math.exp(-rate * dt));
    a.modell.setzeWerte(a.cur, faustAlt || s.zustand === 'schlaf' || s.zustand === 'erwachen' ? null : faustBoden(a));   // schlafend: halb eingesunken (gewollt)
    a.flackert = Math.max(0, a.flackert - dt * 2.5);
    const basis = s.zustand === 'schlaf' ? 0.55 : s.zustand === 'knien' ? 1.5 + 0.25 * Math.sin(s.t * 6) : 1;
    a.modell.runeGlut(basis + a.flackert * 1.2);
    if (s.zustand === 'schlaf') { let d = 0; for (const n in ziel) d = Math.max(d, Math.abs(ziel[n] - a.cur[n])); a.ruht = d < 1e-4; }
  }

  // ---- Suche nach Steinkreisen (selten) und Testaufstellung
  function suche() {
    const fo = welt.dienste.fundorte?.fo; if (!fo) return;
    const p = [cam.x, cam.y, cam.z], liste = fo.nahe(p, SICHT, { maxNeu: 0 }).filter((f) => f.typ === 'steinkreis');
    const nahe = new Set();
    for (const f of liste) { nahe.add(f.id); if (besiegt.has(f.id)) felsenAuf(f.id, f.d); }
    for (const id of [...felsen.keys()]) if (!nahe.has(id) && id !== 'test') { const f = fo.nahe(p, WEG_AB, { maxNeu: 0 }).find((x) => x.id === id); if (!f) felsenWeg(id); }
    if (akt) return;
    let best = null, bd = 1e9;
    for (const f of liste) {
      if (besiegt.has(f.id) || !hatWaechter(welt.seed, f.id)) continue;
      const d = t1.fromArray(f.d).angleTo(t2.copy(cam).normalize()) * R;
      if (d < bd) { bd = d; best = f; }
    }
    if (best) akt = spawn(best.id, best.d);
  }
  function testAufstellen() {
    const ab = +(new URLSearchParams(globalThis.location?.search || '').get('riesedist')) || (schalter === 'schlaf' ? 30 : 35);
    // möglichst geradeaus, aber auf ebenem Grund (keine Schlucht): Richtungen nach Abweichung vom Blick prüfen
    const h0 = welt.bodenHoehe(V().copy(cam).normalize()), q = V(), rechts = V().crossVectors(welt.vorn, welt.oben).normalize();
    let d = null, besteDh = 1e9, wBest = 0;
    // Bewertung je Platz: Höhenunterschied + Strafen für Bäume im Umkreis von 7 m (sonst steht er hinter einem Stamm) und für
    // Gelände in der Sichtlinie Auge → Wächter (3 m über Boden; sonst liegt er hinter einer Kuppe). natur.alleIm kennt alles bis ~60 m.
    const baumNah = (p) => (welt.natur?.alleIm?.(p, 7) ?? []).some((o) => o.h > 2.5);
    const sichtFrei = (dir) => {
      const ziel = welt.bodenPunkt(dir.clone()).addScaledVector(dir, 3), p = V();
      for (let k = 1; k < 12; k++) {
        p.copy(cam).lerp(ziel, k / 12);
        if (p.length() - welt.R < welt.bodenHoehe(V().copy(p).normalize()) + 0.2) return false;
      }
      return true;
    };
    // Schlafend nie näher als ab (sonst erwacht er nachts sofort), sonst lieber etwas näher als weiter
    const abst = schalter === 'schlaf' ? [ab, ab + 10, ab + 20] : [ab, ab * 0.75, ab * 1.3];
    suche: for (const a of abst) for (const w of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.5, -1.5, 2.1, -2.1, 3.14]) {
      q.copy(cam).addScaledVector(welt.vorn, Math.cos(w) * a).addScaledVector(rechts, Math.sin(w) * a).normalize();
      const dh = Math.abs(welt.bodenHoehe(q.clone()) - h0) + (baumNah(welt.bodenPunkt(q.clone())) ? 6 : 0) + (sichtFrei(q) ? 0 : 8) + Math.abs(w) * 0.5;
      if (dh < besteDh - 0.5) { besteDh = dh; d = q.clone(); wBest = w; if (dh < 2.5) break suche; }
    }
    if (wBest) welt.drehe?.(-wBest);   // Blick zum Wächter (+ = links), damit er im Testbild liegt
    akt = spawn(schalter === 'schlaf' ? 'test-schlaf' : 'test', d.toArray(), { wach: schalter === 'test', tagEgal: schalter === 'test', speichern: false });
    const [sx, sz] = rel(akt, cam); akt.regeln.s.kurs = Math.atan2(sz, sx);
    ausrichten(akt);
    // Bilder: ?riesezwang=knien | ausholen | schlaf | krater (Krater am Boden, dann kniend), eingefroren
    const zw = new URLSearchParams(globalThis.location?.search || '').get('riesezwang');
    if (zw === 'krater') { ereignis(akt, { typ: 'aufprall', x: Math.cos(akt.regeln.s.kurs) * 4.9, z: Math.sin(akt.regeln.s.kurs) * 4.9, r: K.AUFPRALL_R }); akt.regeln.zwinge('knien', 1.4, true); }
    else if (zw) akt.regeln.zwinge(zw, zw === 'ausholen' ? 0.9 : 1.4, true);
  }

  const natBereit = () => (welt.natur?.alleIm?.(cam, 60)?.length ?? 0) > 0;   // Bäume erst kennen, dann Platz wählen (nicht hinter einen Stamm)
  function update(dt) {
    if (aus) return;
    const t0 = performance.now();
    if (!abmelden && welt.dienste.kampf?.ziel) abmelden = sicher(() => welt.dienste.kampf.ziel(quelle)) ?? null;
    if (testModus && !testGemacht && performance.now() - t00 > 1500 && (natBereit() || performance.now() - t00 > 20000)) { testGemacht = true; sicher(testAufstellen); }
    if (!testModus && (scan -= dt) <= 0) { scan = 1.5; sicher(suche); }
    if (testModus && (scan -= dt) <= 0) { scan = 3; sicher(() => { for (const id of [...felsen.keys()]) if (!id.startsWith('test')) felsenWeg(id); }); }
    if (akt && !akt.tot) {
      relIn(akt, cam);
      if (!testModus && akt.regeln.s.zustand === 'schlaf' && Math.hypot(relX, relZ) > WEG_AB) { abbau(akt); akt = null; }
      else aktiv(dt);
    }
    if (wurf) wurfStep(dt);
    if (kraterPruefe > 0 && krater && (kraterPruefe -= dt) <= 0) krater.nach = welt.bodenHoehe?.(krater.punkt.clone());
    if (beuteOffen && (flick += dt) > 1 && t1.copy(cam).normalize().angleTo(beuteOffen) * R < 12) {
      flick = 0; if (!(welt.inventar?.gib?.('runenstein', 1) > 0)) { beuteOffen = null; welt.melde?.('+1 Runenstein', true); }
    }
    const ms = performance.now() - t0; msMit += (ms - msMit) * 0.05; msMax = Math.max(msMax * 0.995, ms);
  }

  const api = {
    name: 'steinwaechter',
    update,
    hud() {
      const a = akt; if (!a || a.tot || !a.regeln.wach || a.regeln.s.zustand === 'heimkehr') return '';
      const n = Math.max(0, Math.ceil(a.regeln.s.leben / K.LEBEN * 5));
      return '🗿 Steinwächter ' + '▮'.repeat(n) + '▯'.repeat(5 - n);
    },
    zustand: () => ({ v: 1, besiegt: [...besiegt] }),
    lade(z) { for (const id of z?.besiegt ?? []) besiegt.add(id); },
    /** Für Prüfungen und Bilder */
    get info() {
      const a = akt, s = a?.regeln.s;
      return { an: !aus, zustand: s?.zustand ?? null, leben: s?.leben ?? null, ms: +msMit.toFixed(3), msMax: +msMax.toFixed(2), krater, besiegt: [...besiegt], felsen: felsen.size,
        dreiecke: a?.modell.dreiecke ?? 0, drawCalls: (a?.modell.drawCalls ?? 0) + 2, id: a?.id ?? null, abstand: a ? Math.round(Math.hypot(...rel(a, cam))) : null };
    },
    zwinge(z, t = 0, halte = true) { if (!akt) return false; akt.regeln.zwinge(z, t, halte); return true; },
    get riese() { return akt; },
    dispose() {
      if (akt && !akt.tot) abbau(akt);
      abmelden?.(); for (const id of [...felsen.keys()]) felsenWeg(id);
      anker.remove(ring); anker.remove(brockenMesh); ringGeo.dispose(); ringMat.dispose(); bGeo.dispose();
    },
  };
  return api;
}
