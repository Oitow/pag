// Lose Dinge (Erweiterung): Steine werfen, rollen lassen, wieder aufheben – erste Engine-Physik auf der Kugel.
// Physik: engine/gameplay/koerper.js über welt.nahwelt (engine/world/nahwelt.js) → rechnet flach, liegt auf dem echten Hang.
// Bild: ein InstancedMesh (Dodekaeder, flach schattiert), Lage relativ zum Nahwelt-Mittelpunkt (kleine Zahlen → kein Zittern).
// Spielstand: Weltpunkte der liegenden Steine. Plan: docs/plaene/FUNDAMENT.md (F1, Physik-Ausbau in F3).
// F3: gemeinsamer Physik-Dienst welt.dienste.physik { brocken, einschlag, weckeUmkreis, info } mit Handy-Budget
// (Takt 1/30 + höchstens 24 wache Körper; PC 1/60 + 96; URL ?physik=handy|pc überschreibt) und vergehenden Spänen.
import { createKoerperWelt } from '../../../engine/gameplay/koerper.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';

// Wurf: 6,5 m/s + 3 m/s nach oben → landet bei flachem Blick ~5 m vor dir (sichtbar), am Hang rollt er weiter
const MAX = 96, MAX_SPAN = 96, MAX_BRETT = 40, MAX_WERFEN = 72, RADIUS = 0.2, WURF = 6.5, HUB = 3, AUGE = 1.7, GREIF = 1.3, SIM_WEIT = 250;

export function createLoseDinge(welt) {
  const { THREE, anker, nahwelt: nah, inventar } = welt;
  if (!nah) throw new Error('lose-dinge: welt.nahwelt fehlt');
  const modus = new URLSearchParams(globalThis.location?.search || '').get('physik');
  const handy = modus === 'handy' ? true : modus === 'pc' ? false : !!globalThis.matchMedia?.('(pointer: coarse)')?.matches;
  const schritt = handy ? 1 / 30 : 1 / 60, maxWach = handy ? 24 : 96;
  const physik = createKoerperWelt({ welt: nah, schwerkraft: 9.81, schritt, maxWach,
    onAufprall(k,tempo,art) {
      if(art!=='wasser' || !welt.dienste.elemente) return;
      const p=k.pos, h=nah.wasserHoehe(p.x,p.z);
      if(Number.isFinite(h)) welt.dienste.elemente.spur(new THREE.Vector3(...nah.zuWelt(p.x,h,p.z)),'gischt',Math.min(1.3,tempo*.12));
    } });
  const zufall = rng(hashSeed('lose-dinge', welt.seed));
  const geo = new THREE.DodecahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  anker.add(mesh);
  welt.bewegt?.(mesh);
  // Holzspäne: eigenes Netz (flache Box), nicht aufhebbar, nicht gespeichert, vergehen nach dem Ruhen
  const spanGeo = new THREE.BoxGeometry(1, 1, 1);
  const spanMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const spanMesh = new THREE.InstancedMesh(spanGeo, spanMat, MAX_SPAN);
  spanMesh.count = 0; spanMesh.frustumCulled = false; spanMesh.castShadow = true; spanMesh.receiveShadow = true;
  spanMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  anker.add(spanMesh);
  welt.bewegt?.(spanMesh);
  let nSteine = 0, nSpaene = 0, nBretter = 0;   // Bretter (Einsturz-Trümmer): flach wie Späne, bleiben liegen, aufhebbar → Holz

  // Rahmen der Nahwelt (Ost, Oben, Nord) als Drehung; Mittelpunkt O absolut (Mesh-Lage) → Instanzen relativ dazu
  const O = new THREE.Vector3(), E = new THREE.Vector3(), U = new THREE.Vector3(), S = new THREE.Vector3();
  const Q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), w = [0, 0, 0];
  function rahmen() {
    const r = nah.rahmen();   // rechtshändig (x Ost, y oben, z Nord) → echte Drehung
    O.fromArray(r.ursprung); E.fromArray(r.x); U.fromArray(r.y); S.fromArray(r.z);
    Q.setFromRotationMatrix(m4.makeBasis(E, U, S));
    mesh.position.copy(O); spanMesh.position.copy(O);
  }
  rahmen();
  nah.onUmsetzen((umsetzen) => { for (const k of physik.alle()) umsetzen(k.pos); rahmen(); schmutzig = true; });

  let schmutzig = true;
  const lokal = (v) => ({ x: v.dot(E), y: v.dot(U), z: v.dot(S) });
  function neu(pos, vel, ruht = false) {
    const s = 0.8 + zufall() * 0.5;
    const k = physik.neu({ pos, vel, radius: RADIUS * s, sprung: 0.3, reibung: 3, haftung: 0.9, auftrieb: 0.4,
      daten: { art: 'stein', dreh: new THREE.Quaternion().setFromEuler(new THREE.Euler(zufall() * 6, zufall() * 6, zufall() * 6)),
        form: new THREE.Vector3(1, 0.72 + zufall() * 0.2, 0.85 + zufall() * 0.15).multiplyScalar(RADIUS * s),
        farbe: new THREE.Color().setHSL(0.08 + zufall() * 0.05, 0.08, 0.36 + zufall() * 0.14) } });
    if (ruht) k.ruht = true;
    schmutzig = true; nSteine++;
    return k;
  }

  function neuSpan(pos, vel, vergeht, brett = false, ruht = false, yaw = zufall() * 6.28) {
    if (!brett && nSpaene >= MAX_SPAN - MAX_BRETT) {   // älteste weg
      const alt = physik.alle().find((k) => k.daten.art === 'span');
      if (alt) { physik.entferne(alt); nSpaene--; }
    }
    const r = brett ? 0.11 : 0.08 + zufall() * 0.04;
    const k = physik.neu({ pos, vel, radius: r, sprung: 0.25, reibung: 5, haftung: 0.9, auftrieb: 0.5,
      daten: { art: brett ? 'brett' : 'span', vergeht, ruhtSeit: -1,
        dreh: new THREE.Quaternion().setFromEuler(new THREE.Euler(zufall() * 6, zufall() * 6, zufall() * 6)),
        yaw,
        form: brett ? new THREE.Vector3(0.22, 0.06, 1.1).multiplyScalar(0.9 + zufall() * 0.2) : new THREE.Vector3(0.25, 0.06, 0.1).multiplyScalar(0.8 + zufall() * 0.4),
        farbe: brett ? new THREE.Color().setHSL(0.07 + zufall() * 0.03, 0.3 + zufall() * 0.1, 0.24 + zufall() * 0.1)
          : new THREE.Color().setHSL(0.07 + zufall() * 0.04, 0.4 + zufall() * 0.2, 0.3 + zufall() * 0.22) } });
    if (ruht) k.ruht = true;
    if (brett) nBretter++; else nSpaene++;
    schmutzig = true;
    return k;
  }
  /** Gemeinsamer Dienst: lose Brocken an lokaler Stelle (Nahwelt-Meter).
   *  art 'stein' (aufhebbar → Steine, gespeichert) | 'brett' (aufhebbar → Holz, gespeichert) | 'span' (vergeht). */
  function brocken(pos, vel, { art = 'stein', vergeht = 6 } = {}) {
    const p = { x: pos.x, y: pos.y, z: pos.z }, v = { x: vel?.x ?? 0, y: vel?.y ?? 0, z: vel?.z ?? 0 };
    if (art === 'span') return neuSpan(p, v, vergeht).id;
    if (art === 'brett') return nBretter >= MAX_BRETT ? null : neuSpan(p, v, Infinity, true).id;
    if (nSteine >= MAX) return null;
    return neu(p, v).id;
  }
  const vz = new THREE.Vector3();
  function weckeUmkreis(x, z, r) { physik.weckeUmkreis(x, z, r); }
  /** Einschlag an einem Weltpunkt: Krater über das Gelände-Journal, dann Brocken-Fontäne, Umkreis wecken. */
  function einschlag(punkt, { brocken: n = 20, r = 6, dh = -1.5 } = {}) {
    vz.set(punkt.x ?? punkt[0], punkt.y ?? punkt[1], punkt.z ?? punkt[2]);
    const l = vz.length(); if (!(l > 0)) return 0;
    welt.verforme?.(vz.clone().divideScalar(l).toArray(), r, dh);
    const z0 = nah.zuLokal(vz.x, vz.y, vz.z), zf = rng(hashSeed('einschlag', welt.seed));
    const y0 = nah.bodenHoehe(z0.x, z0.z) + 0.4;
    let ok = 0;
    for (let i = 0; i < n; i++) {
      const a = zf() * Math.PI * 2, h = 4 + zf() * 5, up = 5 + zf() * 4;
      if (brocken({ x: z0.x, y: y0, z: z0.z }, { x: Math.cos(a) * h, y: up, z: Math.sin(a) * h })) ok++;
    }
    physik.weckeUmkreis(z0.x, z0.z, r + 6);
    return ok;
  }
  if (new URLSearchParams(globalThis.location?.search || '').get('einschlag') === '1') {
    welt.knopf('aEinschlag', '☄ Einschlag', () => {
      const p = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z), b = lokal(welt.blick);
      const hl = Math.hypot(b.x, b.z) || 1, x = p.x + b.x / hl * 14, z = p.z + b.z / hl * 14;
      const w = nah.zuWelt(x, nah.bodenHoehe(x, z), z);
      einschlag(w, {});
      welt.melde('Einschlag! 20 Brocken', true); welt.speichern();
    });
  }

  function werfe() {
    if (nSteine >= MAX_WERFEN) return { ok: false, text: 'Hier liegen schon genug Steine.' };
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
  let msMit = 0, msSpitze = 0, spitzeT = 0, uhr = 0;
  const yawQ = new THREE.Quaternion(), hoch = new THREE.Vector3(0, 1, 0);
  function update(dt) {
    const sp = welt.spieler();
    // Knopf immer zu Fuß sichtbar, mit Zahl der Steine (ohne Steine sagt er, wo es welche gibt)
    if (sp.gehen !== knopfAn) { knopfAn = sp.gehen; knopf.style.display = sp.gehen ? '' : 'none'; }
    const text = `🪨 Werfen · ${inventar.zaehle('steine')}`;
    if (text !== knopfText) { knopfText = text; knopf.textContent = text; }
    nah.folge(welt.cam.x, welt.cam.y, welt.cam.z);
    if (!physik.anzahl) { wach = 0; return; }
    const t0 = performance.now();
    if (nah.version !== stand) {   // Gelände neu (feinere Kachel, Grube, umgesetzt): liegende Körper auf den Boden von jetzt legen
      stand = nah.version;
      for (const k of physik.alle()) if (k.ruht) k.pos.y = nah.bodenHoehe(k.pos.x, k.pos.z, k.pos.y - k.radius + 0.05) + k.radius;
      schmutzig = true;
    }
    const p = nah.zuLokal(welt.cam.x, welt.cam.y, welt.cam.z);
    if (sp.gehen) physik.schiebe(p.x, p.z, 0.3, 0, 0, p.y - AUGE, 1.75);
    for (const k of physik.alle()) if (!k.ruht && Math.hypot(k.pos.x - p.x, k.pos.z - p.z) > SIM_WEIT) { k.ruht = true; k.vel.x = k.vel.y = k.vel.z = 0; k.pos.y = nah.bodenHoehe(k.pos.x, k.pos.z, k.pos.y) + k.radius; }   // fern: einfrieren, auf den Boden gelegt
    const h = Math.min(dt, 0.1);
    uhr += h;
    wach = physik.update(h);
    // Späne: nach dem ersten Ruhen läuft die Uhr, dann weg
    let weg = null;
    for (const k of physik.alle()) {
      const d = k.daten;
      if (d.art !== 'span') continue;
      if (!k.ruht) { d.ruhtSeit = -1; continue; }
      if (d.ruhtSeit < 0) d.ruhtSeit = uhr;
      else if (uhr - d.ruhtSeit >= d.vergeht) (weg ??= []).push(k);
    }
    if (weg) { for (const k of weg) physik.entferne(k); nSpaene -= weg.length; schmutzig = true; }
    if (wach || schmutzig) {
      let i = 0, j = 0;
      for (const k of physik.alle()) {
        const v = k.vel, sp2 = Math.hypot(v.x, v.z), d = k.daten, span = d.art !== 'stein';   // Span + Brett: flach
        if (!k.ruht && k.amBoden && sp2 > 0.05) {
          achse.set(v.z / sp2, 0, -v.x / sp2);
          d.dreh.premultiply(dq.setFromAxisAngle(achse, sp2 * h / k.radius));
        }
        if (span) {   // liegt flach (nur Drehung um die Hochachse), fliegt/rutscht trudelnd
          nah.zuWelt(k.pos.x, k.pos.y - k.radius + d.form.y * 0.5, k.pos.z, w);
          lage.fromArray(w).sub(O);
          if (k.ruht || k.amBoden) qw.copy(Q).multiply(yawQ.setFromAxisAngle(hoch, d.yaw));
          else qw.copy(Q).multiply(d.dreh);
          spanMesh.setMatrixAt(j, m4.compose(lage, qw, d.form));
          spanMesh.setColorAt(j, d.farbe);
          j++;
          continue;
        }
        nah.zuWelt(k.pos.x, k.pos.y - k.radius * 0.25, k.pos.z, w);   // etwas eingesunken: liegt auf, schwebt nicht
        lage.fromArray(w).sub(O);
        qw.copy(Q).multiply(d.dreh);
        mesh.setMatrixAt(i, m4.compose(lage, qw, d.form));
        mesh.setColorAt(i, d.farbe);
        i++;
      }
      mesh.count = i; spanMesh.count = j;
      mesh.instanceMatrix.needsUpdate = true; spanMesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      if (spanMesh.instanceColor) spanMesh.instanceColor.needsUpdate = true;
      schmutzig = false;
    }
    const jetzt = performance.now(), ms = jetzt - t0;
    msMit += (ms - msMit) * 0.1;
    if (ms >= msSpitze || jetzt - spitzeT > 2000) { msSpitze = ms; spitzeT = jetzt; }
  }

  // „Nehmen“: liegt ein Stein nahe am Zielpunkt, wandert er zurück in den Rucksack
  function aktion(was, ziel) {
    if (was !== 'nehmen' || !ziel?.p || !physik.anzahl) return null;
    const z = nah.zuLokal(ziel.p.x, ziel.p.y, ziel.p.z);
    let best = null, bd = GREIF;
    for (const k of physik.alle()) { if (k.daten.art === 'span') continue; const d = Math.hypot(k.pos.x - z.x, k.pos.y - z.y, k.pos.z - z.z); if (d < bd) { bd = d; best = k; } }
    if (!best) return null;
    const brett = best.daten.art === 'brett';
    if (inventar.gib(brett ? 'holz' : 'steine', 1) > 0) return { ok: false, text: 'Kein Platz im Rucksack.' };
    physik.entferne(best); if (brett) nBretter--; else nSteine--; schmutzig = true;
    return { ok: true, text: brett ? 'Brett aufgehoben (+1 Holz)' : 'Stein aufgehoben' };
  }

  welt.dienste.physik = { brocken, einschlag, weckeUmkreis, get info() { return api.info; } };
  const api = {
    name: 'loseDinge',
    update, aktion,
    werfe,
    /** Stein an lokaler Stelle (Nahwelt-Meter) mit Geschwindigkeit erzeugen – für Zauber-Trümmer und Prüfungen. */
    stein(pos, vel = { x: 0, y: 0, z: 0 }) { return brocken(pos, vel, { art: 'stein' }); },
    brocken, einschlag, weckeUmkreis,
    get info() { return { ms: msMit, msMax: msSpitze, wach, maxWach, anzahl: physik.anzahl, steine: nSteine, spaene: nSpaene, bretter: nBretter, hz: Math.round(1 / schritt), lagen: physik.alle().map((k) => ({ ...k.pos, ruht: k.ruht, art: k.daten.art, radius: k.radius, tempo: Math.hypot(k.vel.x, k.vel.y, k.vel.z), imWasser: k.imWasser })) }; },
    zustand: () => {
      const rund = (k) => nah.zuWelt(k.pos.x, k.pos.y, k.pos.z).map((x) => Math.round(x * 100) / 100);
      return { steine: physik.alle().filter((k) => k.daten.art === 'stein').map(rund),
        bretter: physik.alle().filter((k) => k.daten.art === 'brett').map((k) => [...rund(k), Math.round(k.daten.yaw * 100) / 100]) };
    },
    lade(z) {
      for (const a of z?.steine ?? []) {
        if (!Array.isArray(a) || a.length !== 3 || !a.every(Number.isFinite)) continue;
        const p = nah.zuLokal(a[0], a[1], a[2]);
        neu({ x: p.x, y: NaN, z: p.z }, { x: 0, y: 0, z: 0 }, true);   // y: NaN → auf den heutigen Boden
      }
      for (const a of z?.bretter ?? []) {
        if (!Array.isArray(a) || a.length !== 4 || !a.every(Number.isFinite)) continue;
        const p = nah.zuLokal(a[0], a[1], a[2]);
        neuSpan({ x: p.x, y: NaN, z: p.z }, { x: 0, y: 0, z: 0 }, Infinity, true, true, a[3]);
      }
    },
    dispose() { anker.remove(mesh); anker.remove(spanMesh); geo.dispose(); mat.dispose(); spanGeo.dispose(); spanMat.dispose(); physik.dispose(); knopf.remove(); },
  };
  return api;
}
