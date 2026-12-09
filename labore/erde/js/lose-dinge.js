// Lose Dinge (Erweiterung): Steine werfen, rollen lassen, wieder aufheben – erste Engine-Physik auf der Kugel.
// Physik: engine/gameplay/koerper.js über welt.nahwelt (engine/world/nahwelt.js) → rechnet flach, liegt auf dem echten Hang.
// Bild: ein InstancedMesh (Dodekaeder, flach schattiert), Lage relativ zum Nahwelt-Mittelpunkt (kleine Zahlen → kein Zittern).
// Spielstand: Weltpunkte der liegenden Steine. Plan: docs/plaene/FUNDAMENT.md (F1, Physik-Ausbau in F3).
import { createKoerperWelt } from '../../../engine/gameplay/koerper.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';

// Wurf: 6,5 m/s + 3 m/s nach oben → landet bei flachem Blick ~5 m vor dir (sichtbar), am Hang rollt er weiter
const MAX = 48, RADIUS = 0.2, WURF = 6.5, HUB = 3, AUGE = 1.7, GREIF = 1.3, SIM_WEIT = 250;

export function createLoseDinge(welt) {
  const { THREE, anker, nahwelt: nah, inventar } = welt;
  if (!nah) throw new Error('lose-dinge: welt.nahwelt fehlt');
  const physik = createKoerperWelt({ welt: nah, schwerkraft: 9.81, onAufprall: null });
  const zufall = rng(hashSeed('lose-dinge', welt.seed));
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  anker.add(mesh);
  welt.bewegt?.(mesh);

  // Rahmen der Nahwelt (Ost, Oben, Nord) als Drehung; Mittelpunkt O absolut (Mesh-Lage) → Instanzen relativ dazu
  const O = new THREE.Vector3(), E = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3();
  const Q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), w = [0, 0, 0];
  function rahmen() {
    const r = nah.rahmen();   // rechtshändig (x Ost, y oben, z Nord) → echte Drehung
    O.fromArray(r.ursprung); E.fromArray(r.x); U.fromArray(r.y); S.fromArray(r.z);
    Q.setFromRotationMatrix(m4.makeBasis(E, U, S));
    mesh.position.copy(O);
  }
  rahmen();
  nah.onUmsetzen((neu) => { for (const k of physik.alle()) neu(k.pos); rahmen(); schmutzig = true; });

  let schmutzig = true;
  const lokal = (v) => ({ x: v.dot(E), y: v.dot(U), z: v.dot(S) });
  function neu(pos, vel, ruht = false) {
    const s = 0.8 + zufall() * 0.5;
    const k = physik.neu({ pos, vel, radius: RADIUS * s, sprung: 0.3, reibung: 3, haftung: 0.9, auftrieb: 0.4,
      daten: { dreh: new THREE.Quaternion().setFromEuler(new THREE.Euler(zufall() * 6, zufall() * 6, zufall() * 6)),
        form: new THREE.Vector3(1, 0.72 + zufall() * 0.2, 0.85 + zufall() * 0.15).multiplyScalar(RADIUS * s),
        farbe: new THREE.Color().setHSL(0.08 + zufall() * 0.05, 0.08, 0.36 + zufall() * 0.14) } });
    if (ruht) k.ruht = true;
    schmutzig = true;
    return k;
  }

  function werfe() {
    if (physik.anzahl >= MAX) return { ok: false, text: 'Hier liegen schon genug Steine.' };
    if (!inventar.hat('steine', 1)) return { ok: false, text: 'Keine Steine – heb welche auf (✋ Nehmen).' };
    inventar.nimm('steine', 1);
    const p = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z), b = lokal(welt.blick);
    neu({ x: p.x + b.x * 0.6, y: p.y - 0.25 + b.y * 0.6, z: p.z + b.z * 0.6 },
      { x: b.x * WURF, y: b.y * WURF + HUB, z: b.z * WURF });
    return { ok: true, text: `Stein geworfen · noch ${inventar.zaehle('steine')}` };
  }
  const knopf = welt.knopf('aWerfen', '🪨 Werfen', () => { const r = werfe(); welt.melde(r.text, r.ok); if (r.ok) welt.speichern(); });

  // Hand: sanft drehen, so wie der Stein rollt (Achse ⟂ Bewegung, Winkel = Weg / Radius)
  const dq = new THREE.Quaternion(), achse = new THREE.Vector3(), lage = new THREE.Vector3(), qw = new THREE.Quaternion();
  let wach = 0, knopfAn = null, knopfText = '', stand = -1;
  function update(dt) {
    const sp = welt.spieler();
    // Knopf immer zu Fuß sichtbar, mit Zahl der Steine (ohne Steine sagt er, wo es welche gibt)
    if (sp.gehen !== knopfAn) { knopfAn = sp.gehen; knopf.style.display = sp.gehen ? '' : 'none'; }
    const text = `🪨 Werfen · ${inventar.zaehle('steine')}`;
    if (text !== knopfText) { knopfText = text; knopf.textContent = text; }
    nah.folge(welt.cam.x, welt.cam.y, welt.cam.z);
    if (!physik.anzahl) return;
    if (nah.version !== stand) {   // Gelände neu (feinere Kachel, Grube, umgesetzt): liegende Steine auf den Boden von jetzt legen
      stand = nah.version;
      for (const k of physik.alle()) if (k.ruht) k.pos.y = nah.bodenHoehe(k.pos.x, k.pos.z, k.pos.y - k.radius + 0.05) + k.radius;
      schmutzig = true;
    }
    const p = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z);
    if (sp.gehen) physik.schiebe(p.x, p.z, 0.3, 0, 0, p.y - AUGE, 1.75);
    for (const k of physik.alle()) if (!k.ruht && Math.hypot(k.pos.x - p.x, k.pos.z - p.z) > SIM_WEIT) k.ruht = true;   // fern: einfrieren
    const h = Math.min(dt, 0.1);
    wach = physik.update(h);
    if (!wach && !schmutzig) return;
    let i = 0;
    for (const k of physik.alle()) {
      const v = k.vel, sp2 = Math.hypot(v.x, v.z);
      if (!k.ruht && k.amBoden && sp2 > 0.05) {
        achse.set(v.z / sp2, 0, -v.x / sp2);
        k.daten.dreh.premultiply(dq.setFromAxisAngle(achse, sp2 * h / k.radius));
      }
      nah.zuWelt(k.pos.x, k.pos.y - k.radius * 0.25, k.pos.z, w);   // etwas eingesunken: liegt auf, schwebt nicht
      lage.fromArray(w).sub(O);
      qw.copy(Q).multiply(k.daten.dreh);
      mesh.setMatrixAt(i, m4.compose(lage, qw, k.daten.form));
      mesh.setColorAt(i, k.daten.farbe);
      i++;
    }
    mesh.count = i;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    schmutzig = false;
  }

  // „Nehmen“: liegt ein Stein nahe am Zielpunkt, wandert er zurück in den Rucksack
  function aktion(was, ziel) {
    if (was !== 'nehmen' || !ziel?.p || !physik.anzahl) return null;
    const z = nah.zuLokal(ziel.p.x, ziel.p.y, ziel.p.z);
    let best = null, bd = GREIF;
    for (const k of physik.alle()) { const d = Math.hypot(k.pos.x - z.x, k.pos.y - z.y, k.pos.z - z.z); if (d < bd) { bd = d; best = k; } }
    if (!best) return null;
    if (inventar.gib('steine', 1) > 0) return { ok: false, text: 'Kein Platz im Rucksack.' };
    physik.entferne(best); schmutzig = true;
    return { ok: true, text: 'Stein aufgehoben' };
  }

  return {
    name: 'loseDinge',
    update, aktion,
    werfe,
    /** Stein an lokaler Stelle (Nahwelt-Meter) mit Geschwindigkeit erzeugen – für Zauber-Trümmer und Prüfungen. */
    stein(pos, vel = { x: 0, y: 0, z: 0 }) { return physik.anzahl < MAX ? neu({ ...pos }, { ...vel }).id : null; },
    get info() { return { anzahl: physik.anzahl, wach, lagen: physik.alle().map((k) => ({ ...k.pos, ruht: k.ruht })) }; },
    zustand: () => ({ steine: physik.alle().map((k) => nah.zuWelt(k.pos.x, k.pos.y, k.pos.z).map((x) => Math.round(x * 100) / 100)) }),
    lade(z) {
      for (const a of z?.steine ?? []) {
        if (!Array.isArray(a) || a.length !== 3 || !a.every(Number.isFinite)) continue;
        const p = nah.zuLokal(a[0], a[1], a[2]);
        neu({ x: p.x, y: NaN, z: p.z }, { x: 0, y: 0, z: 0 }, true);   // y: NaN → auf den heutigen Boden
      }
    },
    dispose() { anker.remove(mesh); geo.dispose(); mat.dispose(); physik.dispose(); knopf.remove(); },
  };
}
