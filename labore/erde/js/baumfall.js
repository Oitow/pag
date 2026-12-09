// Baumfall (Erweiterung): Axt auf Baum → der Baum kippt weg vom Spieler, schlägt auf, prallt kurz und bleibt liegen.
// Der liegende Stamm gibt mit ✋ Nehmen / ⛏ Graben Holz (Ernte-Regeln, ernte.js) und verschwindet dann.
// Physik: engine/gameplay/kippkoerper.js in Nahwelt-Koordinaten. Bild: ein InstancedMesh je Baum mit der Nah-Form aus natur.form().
// Liegende Bäume haben eine feste Weltlage (einmal beim Landen berechnet). Plan: docs/plaene/FUNDAMENT.md (F3).
import { createKippkoerper } from '../../../engine/gameplay/kippkoerper.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';
import { ernte, ERNTE } from './ernte.js';

const MAX_FALLEND = 3, MAX_LIEGEND = 12;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const NAME = { holz: 'Holz', rinde: 'Rinde', ruten: 'Ruten', oliven: 'Oliven', zapfen: 'Zapfen', kokosnuss: 'Kokosnuss' };

export function createBaumfall(welt) {
  const { THREE, anker, nahwelt: nah, natur, eingriffe, inventar } = welt;
  if (!nah) throw new Error('baumfall: welt.nahwelt fehlt');
  const zufall = rng(hashSeed('baumfall', welt.seed));
  const baeume = [];
  const m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
  const E = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3(), O = new THREE.Vector3();
  const Q = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qk = new THREE.Quaternion();
  const nullP = new THREE.Vector3(), ach = new THREE.Vector3(), nor = new THREE.Vector3(), pw = new THREE.Vector3(), skal = new THREE.Vector3(), farbe = new THREE.Color();
  const phys = () => welt.dienste?.physik;

  function rahmen() {
    const r = nah.rahmen();
    O.fromArray(r.ursprung); E.fromArray(r.x); U.fromArray(r.y); S.fromArray(r.z);
    Q.setFromRotationMatrix(m4.makeBasis(E, U, S));
  }
  const welt3 = (l, out) => out.set(0, 0, 0).addScaledVector(E, l.x).addScaledVector(U, l.y).addScaledVector(S, l.z);   // lokaler Vektor → Welt-Richtung
  const wPunkt = (l, out = pw) => { const w = nah.zuWelt(l.x, l.y, l.z); return out.set(w[0], w[1], w[2]); };
  const spaene = (l, n, hoch) => {
    for (let i = 0; i < n; i++) phys()?.brocken?.({ x: l.x, y: l.y, z: l.z },
      { x: (zufall() - 0.5) * 4, y: hoch ? 2 + zufall() * 2 : 1 + zufall() * 1.5, z: (zufall() - 0.5) * 4 }, { art: 'span', vergeht: 5 });
  };

  // Netz anlegen (kann erst später gehen, wenn natur.form beim Laden noch fehlt)
  function netz(b) {
    if (b.mesh) return true;
    const f = natur.form?.({ art: b.art, v: b.v });
    if (!f) return false;
    const m = new THREE.InstancedMesh(f.geo, f.mat, 1);
    if (f.tiefe) m.customDepthMaterial = f.tiefe;
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    m.setColorAt(0, farbe.setRGB(b.farbe[0], b.farbe[1], b.farbe[2]));
    anker.add(m); welt.bewegt?.(m);
    b.mesh = m; b.schmutzig = true;
    return true;
  }

  // Lage: Kippen um die Welt-Drehachse · Aufrechtlage wie natur.lage() · Skala; Position = Weltpunkt des Fußes
  function lege(b) {
    rahmen();
    const k = b.kk, d = k.drehachse;
    ach.set(0, 0, 0).addScaledVector(E, d.x).addScaledVector(U, d.y).addScaledVector(S, d.z).normalize();
    qk.setFromAxisAngle(ach, k.winkel);
    nor.fromArray(b.fussW).normalize();
    qa.setFromUnitVectors(Y, nor); qb.setFromAxisAngle(Y, b.dreh); qa.multiply(qb);
    b.q.copy(qk).multiply(qa);
    wPunkt(k.ursprung(), b.pos);
    if (b.mesh) setzeNetz(b);
  }
  function setzeNetz(b) {
    b.mesh.position.copy(b.pos);
    b.mesh.setMatrixAt(0, m4.compose(nullP, b.q, skal.setScalar(b.s)));
    b.mesh.instanceMatrix.needsUpdate = true;
    b.mesh.updateMatrix();
  }

  function gelandet(b) {   // einmal: feste Weltlage und Stamm-Strecke (Welt) merken
    b.fest = true; lege(b);
    b.A = b.pos.clone();
    b.B = wPunkt(b.kk.punkt(1), new THREE.Vector3());
    b.winkel = b.kk.winkel;
    b.kk = null;
    welt.speichern();
  }

  function bauen(daten, kkOpt) {
    const b = { ...daten, mesh: null, fest: false, q: new THREE.Quaternion(), pos: new THREE.Vector3(), schmutzig: true, A: null, B: null, kk: null };
    rahmen();
    const fl = nah.zuLokal(b.fussW[0], b.fussW[1], b.fussW[2]);
    const r = b.richtW, p1 = nah.zuLokal(b.fussW[0] + r[0], b.fussW[1] + r[1], b.fussW[2] + r[2]);
    b.kk = createKippkoerper({ welt: nah, fuss: fl, richtung: { x: p1.x - fl.x, z: p1.z - fl.z }, laenge: b.laenge, dicke: b.dicke, krone: b.krone, ...kkOpt,
      onAufschlag: (tempo, punkt) => { if (!b.hat && tempo > 6) { b.hat = true; aufschlag(punkt); } } });
    baeume.push(b);
    netz(b);
    return b;
  }

  function aufschlag(punkt) {
    spaene(punkt, 6, true);
    phys()?.weckeUmkreis?.(punkt.x, punkt.z, 6);
    welt.melde('Baum liegt – ✋ Nehmen gibt Holz', true);
  }

  function faelle(o) {
    if (!o || baeume.filter((b) => !b.fest).length >= MAX_FALLEND) return false;
    rahmen();
    const fuss = nah.zuLokal(o.x, o.y, o.z), sp = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z);
    let rx = fuss.x - sp.x, rz = fuss.z - sp.z;
    if (Math.hypot(rx, rz) < 0.1) { const bl = { x: welt.blick.dot(E), z: welt.blick.dot(S) }; rx = bl.x; rz = bl.z; }
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    const richt = welt3({ x: rx, y: 0, z: rz }, new THREE.Vector3());
    while (baeume.filter((b) => b.fest).length >= MAX_LIEGEND) weg(baeume.find((b) => b.fest));
    eingriffe.entferne(o.id); natur.neu();
    bauen({ art: o.art, v: o.v ?? 0, s: o.s, dreh: o.dreh ?? 0, farbe: o.farbe ?? [1, 1, 1], fussW: [o.x, o.y, o.z], richtW: [richt.x, richt.y, richt.z],
      laenge: o.h, dicke: clamp(0.22 * o.s, 0.15, 0.6), krone: clamp(o.h * 0.1, 0.4, 2.5) });
    welt.speichern();
    return true;
  }

  function weg(b) {
    const i = baeume.indexOf(b); if (i >= 0) baeume.splice(i, 1);
    if (b.mesh) { anker.remove(b.mesh); b.mesh.dispose?.(); b.mesh = null; }   // geo/mat gehören natur: Mesh.dispose gibt sie nicht frei
  }

  nah.onUmsetzen((neu) => { for (const b of baeume) if (b.kk) neu(b.kk.drehpunkt); });

  function update(dt) {
    for (const b of baeume.slice()) {
      if (b.fest) { if (!b.mesh && netz(b)) setzeNetz(b); continue; }
      const z = b.kk.update(dt);
      lege(b);
      if (z === 'liegt') gelandet(b);
    }
  }

  const abstand = (p, A, B) => {   // Punkt–Strecke
    const ab = B.clone().sub(A), t = clamp(p.clone().sub(A).dot(ab) / (ab.lengthSq() || 1), 0, 1);
    return p.distanceTo(A.clone().addScaledVector(ab, t));
  };

  function aktion(was, ziel) {
    if (was !== 'nehmen' && was !== 'graben') return null;
    const hat = welt.werkzeug();
    if (ziel?.art === 'natur' && ERNTE[ziel.o?.art]?.baum) {
      if (!hat.axt) return null;
      return faelle(ziel.o) ? { ok: true, text: 'Baum fällt!' } : { ok: false, text: 'Es fallen schon genug Bäume.' };
    }
    if (!ziel?.p) return null;
    const b = baeume.find((x) => x.fest && x.A && abstand(ziel.p, x.A, x.B) < x.dicke + 1.0);
    if (!b) return null;
    if (!hat.axt) return { ok: false, text: 'Axt nötig' };
    const e = ernte(b.art, b.s, hat);
    if (!e.ok) return { ok: false, text: e.grund || 'Das geht so nicht.' };
    let voll = false; const teile = [];
    for (const [id, n] of e.gibt) { if (inventar.gib(id, n) > 0) voll = true; else teile.push(`+${n} ${NAME[id] || id}`); }
    const a = nah.zuLokal(b.A.x, b.A.y, b.A.z), c = nah.zuLokal(b.B.x, b.B.y, b.B.z);
    for (let i = 0; i < 5; i++) { const f = (i + 0.5) / 5; spaene({ x: a.x + (c.x - a.x) * f, y: a.y + (c.y - a.y) * f + 0.3, z: a.z + (c.z - a.z) * f }, 1, false); }
    weg(b); welt.speichern();
    return { ok: true, text: (teile.length ? `Stamm zerlegt: ${teile.join(' ')}` : 'Stamm zerlegt') + (voll ? ' · Rucksack voll, Rest bleibt liegen' : '') };
  }

  // Spielstand: feste Weltlage je Baum (Netz-Fuß, Drehung, Spitze) – unabhängig von Nahwelt und Kippkörper, auch über Kuppen gekippte.
  // Ein gerade fallender Baum wird in seiner jetzigen Lage gespeichert.
  const r2 = (x) => +x.toFixed(2);
  function zustand() {
    const liegend = baeume.map((b) => {
      if (!b.fest) lege(b);
      const B = b.B ?? wPunkt(b.kk.punkt(1), new THREE.Vector3());
      return [b.art, b.v, +b.s.toFixed(3), r2(b.dicke), ...b.pos.toArray().map(r2), ...b.q.toArray().map((x) => +x.toFixed(5)), ...B.toArray().map(r2), ...b.farbe.map((x) => +x.toFixed(3))];
    });
    return { v: 2, liegend };
  }
  function lade(z) {
    if (z?.v !== 2) return;
    for (const e of z.liegend ?? []) {
      try {
        const [art, v, s, dicke, px, py, pz, qx, qy, qz, qw, bx, by, bz, r, g, bl] = e;
        if (typeof art !== 'string' || ![v, s, dicke, px, py, pz, qx, qy, qz, qw, bx, by, bz].every(Number.isFinite)) continue;
        const b = { art, v, s, dicke, farbe: [r ?? 1, g ?? 1, bl ?? 1], fest: true, mesh: null, kk: null,
          q: new THREE.Quaternion(qx, qy, qz, qw).normalize(), pos: new THREE.Vector3(px, py, pz), B: new THREE.Vector3(bx, by, bz) };
        b.A = b.pos.clone();
        baeume.push(b);
        if (netz(b)) setzeNetz(b);
      } catch (err) { console.warn('baumfall: Eintrag übersprungen', err); }
    }
  }

  return {
    name: 'baumfall', update, aktion, zustand, lade, faelle,
    dispose() { for (const b of baeume.slice()) weg(b); },
    get info() { return { fallend: baeume.filter((b) => !b.fest).length, liegend: baeume.filter((b) => b.fest).length, liste: baeume.map((b) => ({ art: b.art, fest: b.fest, winkel: b.kk?.winkel ?? b.winkel, A: b.A?.toArray(), B: b.B?.toArray() })) }; },
  };
}
