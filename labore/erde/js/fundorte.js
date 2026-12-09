// Fundorte (Erweiterung): uralte Orte aus dem Seed – Menhire, Steinkreise, Turm- und Hausruinen, Riesenknochen, alte Straßen.
// Lage/Art: engine/world/fundorte.js auf dem UNBERÜHRTEN Planeten (welt.urPlanet) → Graben verschiebt keinen Fundort.
// Modelle aus engine/models; Kollision über welt.hindernisQuellen; Beigaben (Scherben, Münzen, Knochen) und Straßenpflaster
// über welt.dienste.kleinzeug (aufhebbar, stabile ids "<ort>#n", "weg:<a>|<b>:<abschnitt>#n"). Entdeckt (≤ ~20 m) → Meldung + Spielstand.
import * as THREE from 'three';
import { createFundorte, tangentenRahmen } from '../../../engine/world/fundorte.js';
import { createRuine } from '../../../engine/models/bau/ruine.js';
import * as bauplan from '../../../engine/world/bauplan.js';
import { createMenhir, createSteinkreis } from '../../../engine/models/bau/menhir.js';
import { createRiesenknochen } from '../../../engine/models/natur/riesenknochen.js';
import { standardMaterial } from '../../../engine/render/mesh-builder.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';

export const FUNDORT_NAME = { menhir: 'Menhir', steinkreis: 'Steinkreis', turmruine: 'Turmruine', hausruine: 'Hausruine', riesenknochen: 'Riesenknochen' };
// Dichte: im Schnitt etwa ein Fundort je 500 m Weg (Abnahme F5: ≥ 3 in 10 min Laufen)
export const FUNDORT_RASTER = { zelle: 300, dichte: 0.8 };
const { zelle: ZELLE, dichte: DICHTE } = FUNDORT_RASTER, NEU_JE_TAKT = 3, WEG_NEU = 4;
const LADEN = 900, ENTLADEN = 1100, WEGE_UM = 700, BEIGABEN_AN = 220, BEIGABEN_AUS = 300, KOLL_UM = 60, ENTDECKT = 20;
const STRASSE_SICHT = 120, ABSCHNITT = 30, STRASSE_BREIT = [-1.05, -0.35, 0.35, 1.05];
// Beigaben je Ort: [art, anzahl]
const BEIGABEN = {
  menhir: [['scherbe', 2], ['muenze', 1]],
  steinkreis: [['scherbe', 3], ['muenze', 2], ['knochen', 2]],
  turmruine: [['scherbe', 5], ['muenze', 2], ['pflaster', 3], ['knochen', 1]],
  hausruine: [['scherbe', 6], ['muenze', 2], ['pflaster', 2], ['knochen', 1]],
  riesenknochen: [['knochen', 5], ['schaedel', 1]],
};

/** Modell eines Fundorts (asset: geometrie, kollision, masse, dispose) – rein aus f.seed/f.groesse. */
export function fundortModell(f) {
  const s = f.seed, g = Math.min(1, Math.max(0, (f.groesse - 0.8) / 0.5));
  switch (f.typ) {
    case 'menhir': return createMenhir({ seed: s, hoehe: 2.6 + 1.6 * g });
    case 'steinkreis': return createSteinkreis({ seed: s, durchmesser: 11 + 7 * g, anzahl: 7 + (s % 5) });
    case 'turmruine': return createRuine({ seed: s, art: 'turm', verfall: 0.35 + 0.4 * ((s >>> 8) % 100) / 100, bauplan });
    case 'hausruine': return createRuine({ seed: s, art: 'ruine', verfall: 0.4 + 0.3 * g, bauplan });
    default: return createRiesenknochen({ seed: s, groesse: f.groesse });
  }
}
// Kollision des Modells → Kreise [x, z, r] im Modellrahmen ({x,z,r}, {form:'kreis'} oder {form:'kasten'} aus bau-basis)
function kreise(liste = []) {
  const aus = [];
  for (const k of liste) {
    if (k.r !== undefined) aus.push([k.x, k.z, k.r]);
    else if (k.form === 'kreis') aus.push([k.x, k.z, k.radius]);
    else if (k.form === 'kasten') {
      const lang = Math.max(k.bx, k.bz), r = Math.max(0.25, Math.min(k.bx, k.bz) / 2), n = Math.max(1, Math.ceil(lang / (1.5 * r)));
      const w = k.winkel || 0, [ux, uz] = k.bx >= k.bz ? [Math.cos(w), -Math.sin(w)] : [Math.sin(w), Math.cos(w)];
      for (let i = 0; i < n; i++) { const t = (n === 1 ? 0 : i / (n - 1) - 0.5) * (lang - 2 * r); aus.push([k.x + ux * t, k.z + uz * t, r]); }
    }
  }
  return aus;
}

export function createFundorteErw(welt) {
  const { anker, cam, R } = welt;
  const ur = () => welt.urPlanet ?? welt.planet;
  const fo = createFundorte({
    seed: welt.seed, radius: R, zelle: ZELLE, dichte: DICHTE,
    hoehe: (x, y, z) => ur().oberflaeche(x, y, z, 1),
    wasser: (x, y, z) => { const p = ur().probe(x, y, z, 0.5); return p.wasser > p.h + 0.02; },
  });
  const mat = standardMaterial();
  const orte = new Map();              // id → { f, asset, mesh, mitte, rf, kreise (absolut), beigaben }
  const entdeckt = new Set();
  const abschnitte = new Map();        // "weg:a|b:s" → gelegt
  let wegeOffen = true, nahOrte = [], nahListe = [], takt = 0, wegTakt = 0, msMit = 0, letzte = null;

  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), v = new THREE.Vector3();
  // Rahmen am Ort: X = Drehrichtung im Tangentenrahmen, Y = oben
  function rahmen(d, dreh) {
    const [e1, e2] = tangentenRahmen(d), c = Math.cos(dreh), s = Math.sin(dreh);
    Y.set(d[0], d[1], d[2]);
    X.set(c * e1[0] + s * e2[0], c * e1[1] + s * e2[1], c * e1[2] + s * e2[2]);
    Z.crossVectors(X, Y);
  }
  // Richtung bei (x, z) Metern im Rahmen
  const bei = (d, x, z) => { v.set(d[0], d[1], d[2]).multiplyScalar(R).addScaledVector(X, x).addScaledVector(Z, z).normalize(); return [v.x, v.y, v.z]; };
  const boden = (d) => welt.planet.oberflaeche(d[0], d[1], d[2], 1);

  function stelleAuf(f) {
    let asset; try { asset = fundortModell(f); } catch (e) { console.warn('Fundort-Modell fehlgeschlagen:', f.typ, e); return { f, fehler: true }; }
    rahmen(f.d, f.dreh);
    const rf = Math.max(1.5, 0.45 * Math.max(asset.masse?.breite ?? 4, asset.masse?.tiefe ?? 4));
    const hM = boden(f.d); let hMin = hM;
    for (let i = 0; i < 8; i++) { const w = (i / 8) * 2 * Math.PI; hMin = Math.min(hMin, boden(bei(f.d, Math.cos(w) * rf, Math.sin(w) * rf))); }
    const basis = Math.max(hMin, hM - 1.2) - 0.15;   // tiefste Ecke, aber am Hang nicht ganz vergraben
    const mitte = new THREE.Vector3(...f.d).multiplyScalar(R + basis);
    const mesh = new THREE.Mesh(asset.geometrie, mat);
    M.makeBasis(X, Y, Z); mesh.quaternion.setFromRotationMatrix(M); mesh.position.copy(mitte);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'fundort:' + f.id;
    anker.add(mesh);
    const abs = kreise(asset.kollision).map(([x, z, r]) => { const p = mitte.clone().addScaledVector(X, x).addScaledVector(Z, z); return { x: p.x, y: p.y, z: p.z, r }; });
    return { f, asset, mesh, mitte, rf, kreise: abs, beigaben: false };
  }
  function abbauen(o) {
    if (o.mesh) { anker.remove(o.mesh); o.asset.dispose?.(); }
    if (o.beigaben) welt.dienste.kleinzeug?.weg(o.f.id);
  }
  function beigaben(o) {
    const r = rng(hashSeed(o.f.seed, 'beigaben')), liste = [];
    rahmen(o.f.d, o.f.dreh);
    for (const [art, n] of BEIGABEN[o.f.typ] ?? []) for (let k = 0; k < n; k++) {
      const w = r() * 2 * Math.PI, m = o.rf * 0.3 + r() * (o.rf * 0.9 + 5);
      liste.push({ id: `${o.f.id}#${liste.length}`, art, d: bei(o.f.d, Math.cos(w) * m, Math.sin(w) * m), dreh: r() * 2 * Math.PI, gr: 0.85 + r() * 0.35 });
    }
    return liste;
  }

  // Alte Straße: Abschnitte à 30 m, Pflaster in 4 Spuren, gut die Hälfte verschwunden; nicht im Ort selbst
  function pflaster(a, b, s, n) {
    const r = rng(hashSeed(welt.seed, a.id, b.id, s)), liste = [], A = new THREE.Vector3(...a.d), B = new THREE.Vector3(...b.d);
    const winkel = A.angleTo(B), Ln = winkel * R, ra = orte.get(a.id)?.rf ?? 6, rb = orte.get(b.id)?.rf ?? 6;
    const P = new THREE.Vector3(), Tg = new THREE.Vector3(), Sd = new THREE.Vector3();
    for (let m = s * ABSCHNITT; m < Math.min(Ln, (s + 1) * ABSCHNITT); m += 0.8) {
      if (m < ra + 4 || m > Ln - rb - 4) continue;
      const t = m / Ln;
      P.copy(A).multiplyScalar(Math.sin((1 - t) * winkel)).addScaledVector(B, Math.sin(t * winkel)).normalize();
      Tg.copy(B).addScaledVector(P, -B.dot(P)).normalize(); Sd.crossVectors(P, Tg);
      const [e1, e2] = tangentenRahmen([P.x, P.y, P.z]), dreh = Math.atan2(Tg.x * e2[0] + Tg.y * e2[1] + Tg.z * e2[2], Tg.x * e1[0] + Tg.y * e1[1] + Tg.z * e1[2]);
      for (const q of STRASSE_BREIT) {
        if (r() > 0.5) { r(); continue; }
        const quer = q + (r() - 0.5) * 0.16;
        v.copy(P).multiplyScalar(R).addScaledVector(Sd, quer).addScaledVector(Tg, (r() - 0.5) * 0.1).normalize();
        liste.push({ id: `${n}#${liste.length}`, art: 'pflaster', d: [v.x, v.y, v.z], dreh: dreh + (r() - 0.5) * 0.3, gr: 0.85 + r() * 0.3 });
      }
    }
    return liste;
  }
  function strassen() {
    const kz = welt.dienste.kleinzeug; if (!kz) return;
    const d = [cam.x, cam.y, cam.z], da = new Set(), C = new THREE.Vector3(cam.x, cam.y, cam.z).normalize();
    // Nachbarn reichen weiter als LADEN: erst wenn alle nötigen Zellen gerechnet sind, steht fest, wer mit wem verbunden ist
    const vor = fo.info.gerechnet, wege = fo.wege(d, WEGE_UM, { maxNeu: WEG_NEU });
    wegeOffen = fo.info.gerechnet - vor >= WEG_NEU;
    if (wegeOffen) return;   // noch nicht fertig → im nächsten Bild weiter (update)
    for (const { a, b, laenge } of wege) {
      const A = new THREE.Vector3(...a.d), B = new THREE.Vector3(...b.d), w = A.angleTo(B), P = new THREE.Vector3();
      for (let s = 0; s * ABSCHNITT < laenge; s++) {
        const t = Math.min(1, (s + 0.5) * ABSCHNITT / laenge);
        P.copy(A).multiplyScalar(Math.sin((1 - t) * w)).addScaledVector(B, Math.sin(t * w)).normalize();
        if (P.angleTo(C) * R > STRASSE_SICHT + ABSCHNITT) continue;
        const n = `weg:${a.id}|${b.id}:${s}`; da.add(n);
        if (!abschnitte.has(n)) { abschnitte.set(n, true); kz.lege(n, pflaster(a, b, s, n)); }
      }
    }
    for (const n of abschnitte.keys()) if (!da.has(n)) { abschnitte.delete(n); kz.weg(n); }
  }

  function update(dt) {
    const t0 = performance.now();
    takt += dt; wegTakt += dt;
    if (takt >= 0.3) {
      takt = 0;
      const p = [cam.x, cam.y, cam.z], da = new Set();
      let gebaut = false;
      for (const f of fo.nahe(p, LADEN, { maxNeu: NEU_JE_TAKT })) {
        da.add(f.id);
        if (!orte.has(f.id) && !gebaut) { orte.set(f.id, stelleAuf(f)); gebaut = true; }
      }
      const C = new THREE.Vector3(cam.x, cam.y, cam.z).normalize(), nahNeu = [];
      for (const [id, o] of orte) {
        const ab = new THREE.Vector3(...o.f.d).angleTo(C) * R;
        if (!da.has(id) && ab > ENTLADEN) { abbauen(o); orte.delete(id); continue; }
        if (o.fehler) continue;
        if (ab < KOLL_UM + o.rf) nahNeu.push(o.kreise);
        if (ab < o.rf + ENTDECKT && !entdeckt.has(id)) {
          entdeckt.add(id);
          welt.melde?.(`Fundort entdeckt: ${FUNDORT_NAME[o.f.typ] ?? o.f.typ} (${entdeckt.size})`, true);
          welt.speichern?.();
        }
        const kz = welt.dienste.kleinzeug;
        if (kz && !o.beigaben && ab < BEIGABEN_AN) { kz.lege(id, beigaben(o)); o.beigaben = true; }
        else if (kz && o.beigaben && ab > BEIGABEN_AUS) { kz.weg(id); o.beigaben = false; }
      }
      if (nahNeu.length !== nahOrte.length || nahNeu.some((k, i) => k !== nahOrte[i])) { nahOrte = nahNeu; nahListe = nahNeu.flat(); }   // flache, stabile Liste
      if (!letzte || wegTakt > 2 || letzte.distanceToSquared(cam) > 400) { wegTakt = 0; letzte = cam.clone(); wegeOffen = true; }
    }
    if (wegeOffen) strassen();   // je Bild höchstens WEG_NEU neue Zellen, bis die Straßen feststehen
    msMit += (performance.now() - t0 - msMit) * 0.05;
  }

  // Kollisionskreise der nahen Orte (stabile Listen, damit die Nahwelt umgerechnete Lagen behält)
  const quelle = () => nahListe;
  (welt.hindernisQuellen ??= []).push(quelle);

  welt.dienste.fundorte = { fo, orte, entdeckt };
  const api = {
    name: 'fundorte',
    update, fo,
    get hindernisse() { return nahListe; },
    hud() {
      const C = new THREE.Vector3(cam.x, cam.y, cam.z).normalize();
      for (const o of orte.values()) if (!o.fehler && new THREE.Vector3(...o.f.d).angleTo(C) * R < o.rf + 25) return `🗿 ${FUNDORT_NAME[o.f.typ]}`;
      return '';
    },
    get info() {
      const C = new THREE.Vector3(cam.x, cam.y, cam.z).normalize();
      return { ...fo.info, geladen: orte.size, wegeFertig: !wegeOffen, entdeckt: [...entdeckt], abschnitte: abschnitte.size, ms: msMit, kreise: nahListe.length,
        orte: [...orte.values()].map((o) => ({ id: o.f.id, typ: o.f.typ, form: o.f.form, ab: Math.round(new THREE.Vector3(...o.f.d).angleTo(C) * R), dreiecke: o.asset?.dreiecke ?? 0, d: o.f.d })) };
    },
    zustand: () => ({ v: 1, entdeckt: [...entdeckt] }),
    lade(z) { for (const id of z?.entdeckt ?? []) entdeckt.add(id); },
    dispose() {
      for (const o of orte.values()) abbauen(o);
      orte.clear(); fo.dispose();
      const i = welt.hindernisQuellen?.indexOf(quelle) ?? -1; if (i >= 0) welt.hindernisQuellen.splice(i, 1);
      delete welt.dienste.fundorte;
    },
  };
  return api;
}
