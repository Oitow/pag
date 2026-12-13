/**
 * @modul    bau-gebaeude
 * @zweck    Bauplan (engine/world/bauplan) → begehbares Gebäude: je Geschoss ein zusammengeführtes Mesh + ein Dach-Mesh, Kollisionskästen in der Kollisions-Welt, Eingangsstufe, Geländer am Treppenloch; Innenraum-Erkennung blendet Dach und obere Geschosse aus
 * @api      createBauGebaeude({ plan, kollision?, material?, x, y, z, winkel, schatten, kaputt, sockel }) -> { gruppe, geschosse, dach, plan, treppen, anker, kaputt, teilIds, koerperIds, teilKoerper, dreiecke, drawCalls, eingang, innen(x,y,z), update(punkt, kamera?), sichtbar(daten), teilMitte(id), bruchstuecke(id), setzeKaputt(ids), dispose() } ; zuGebaeude(geb, x, z) -> {x, z}
 * @beispiel
 *   import { erzeugeBauplan } from '../../engine/world/bauplan.js';
 *   import { createBauGebaeude } from '../../engine/models/bau/bau-gebaeude.js';
 *   const haus = createBauGebaeude({ plan: erzeugeBauplan({ seed: 7, art: 'haus' }), kollision, x: 10, z: 4, winkel: 0.5 });
 *   szene.add(haus.gruppe);
 *   haus.update(figur.zustand.pos, kamera.position);   // im Haus: Dach, obere Geschosse und Wände zur Kamera aus; → Geschoss (−1 = draußen)
 * @tags     bau, gebaeude, bauplan, begehbar, kollision, innenraum, dach, asset
 * @version  1.1.0
 * @status   entwurf
 * @three    ja
 *
 * Lage: Ursprung = Mitte unten des Gebäudes (wie Bauplan), lokal +z = Eingangsseite, winkel dreht um Y wie bau-instanzen.
 * Teile mit id in `kaputt` (Standard plan.kaputt) werden nicht gebaut. Geschoss g ⇒ geschosse[g] (Gruppe: 'innen' + Außenwände je
 * Seite als eigenes Mesh); Fundament gehört zu 0. Draw-Calls: je Geschoss ≤ 5, Dach 1.
 * teilKoerper: Map(teilId → Kollisions-ids); Zusatzteile heißen 'stufe', 'gelaender:<n>', 'ecke:<n>' (P4 entfernt Teile darüber).
 * Dach: je Feld entlang des Firsts EIN Stück über die ganze Hausbreite (spann); dessen Körper hängen an allen Dachfeld-ids der Reihe.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { standardMaterial, createMeshBuilder } from '../../render/mesh-builder.js';
import { dreheLokal } from '../../render/bau-instanzen.js';
import { FARBEN as F } from './bau-basis.js';
import { RASTER, createWand, createBoden, createDach, createTreppe, createStuetze, createGelaender, createFundament, createEcke } from './modul-teile.js';

const H = RASTER, R = RASTER / 2;
const FABRIK = { wand: createWand, boden: createBoden, dach: createDach, treppe: createTreppe, stuetze: createStuetze, fundament: createFundament, gelaender: createGelaender, ecke: createEcke };
const RICHTUNG = [[0, 1], [1, 0], [0, -1], [-1, 0]];       // dreh → (di, dj), wie im Bauplan
const STUFE = { breite: 1.7, tiefe: 0.75, hoehe: 0.25 };   // Eingangsstufe: Fundament (0.5 m) ist höher als die Motor-Stufe (0.45 m)
const ANTRITT = 0.5;   // freier Streifen vor einer Treppe, deren Fuß an Wand/Loch stößt (seitlich betretbar bei Figur-Radius 0.3)

/** Weltpunkt → Gebäude-lokal (inverse Drehung, wie world/kollision). */
export function zuGebaeude(geb, x, z) {
  const dx = x - geb.x, dz = z - geb.z, c = Math.cos(geb.winkel), s = Math.sin(geb.winkel);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

function eingangsStufe(stil, seed) {
  const b = createMeshBuilder({ seed, jitter: 0.05 }), { breite: w, tiefe: d, hoehe: h } = STUFE;
  b.box(w, h - 0.04, d, F.steinDunkel, { y: (h - 0.04) / 2, z: d / 2 });
  b.box(w - 0.06, 0.06, d - 0.04, stil === 'holz' ? F.holz : F.stein, { y: h - 0.03, z: d / 2 });
  return b.geometry();
}

/** Geländer an inneren Kanten jedes Treppenlochs (nicht zur Austrittsseite, nicht an Außenwänden). */
function lochGelaender(plan, weg) {
  const { breite: B, tiefe: T } = plan, out = [];
  const boden = new Map(plan.teile.filter(p => p.typ === 'boden' && !weg.has(p.id)).map(p => [`${p.i},${p.j},${p.g}`, p]));
  for (const tr of plan.teile) {
    if (tr.typ !== 'treppe' || weg.has(tr.id)) continue;
    const g = tr.g + 1, [ai, aj] = [tr.austritt.i - tr.i, tr.austritt.j - tr.j];
    for (const [di, dj] of RICHTUNG) {
      if (di === ai && dj === aj) continue;
      const ni = tr.i + di, nj = tr.j + dj, nachbar = boden.get(`${ni},${nj},${g}`);
      if (ni < 0 || nj < 0 || ni >= B || nj >= T || !nachbar) continue;
      out.push({ typ: 'gelaender', id: 'gelaender:' + out.length, getragenVon: nachbar.id, g, variante: 0,
        x: (ni - (B - 1) / 2) * RASTER - di * R, y: nachbar.y + 0.2, z: (nj - (T - 1) / 2) * RASTER - dj * R, dreh: di ? 1 : 0 });
    }
  }
  return out;
}

/** Dach als Reihen quer zum First: ein Stück je Feld entlang des Firsts, Spannweite = ganze Hausbreite. Reihen mit kaputtem Feld → Einzelstücke. */
function dachReihen(plan, weg) {
  const daecher = plan.teile.filter(p => p.typ === 'dach' && !weg.has(p.id)), out = [];
  if (!daecher.length) return out;
  const entlangX = daecher[0].dreh === 1, n = entlangX ? plan.breite : plan.tiefe, quer = entlangX ? plan.tiefe : plan.breite;
  const zelle = new Map(daecher.map(p => [`${p.i},${p.j}`, p])), variante = daecher[0].variante;
  for (let a = 0; a < n; a++) {
    const reihe = Array.from({ length: quer }, (_, b) => zelle.get(entlangX ? `${a},${b}` : `${b},${a}`)), p0 = reihe[0];
    if (!reihe.every(Boolean)) { for (const p of reihe) if (p) out.push({ ...p, variante }); continue; }
    out.push({ typ: 'dach', id: reihe.map(p => p.id), g: plan.geschosse, variante, form: 'sattel', spann: quer, dreh: p0.dreh,
      giebel: n === 1 ? 'beide' : a === 0 ? 'hinten' : a === n - 1 ? 'vorne' : 'keine', x: entlangX ? p0.x : 0, y: p0.y, z: entlangX ? 0 : p0.z });
  }
  return out;
}

/** Eckpfosten an den vier Außenecken jedes Geschosses (solange eine der beiden Wände steht). */
function ecken(plan, weg) {
  const { breite: B, tiefe: T } = plan, out = [];
  const wand = new Map(plan.teile.filter(p => p.typ === 'wand' && !weg.has(p.id)).map(p => [`${p.i},${p.j},${p.g},${p.seite}`, p]));
  for (let g = 0; g < plan.geschosse; g++) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const i = sx < 0 ? 0 : B - 1, j = sz < 0 ? 0 : T - 1;
    const traeger = [wand.get(`${i},${j},${g},${sx < 0 ? 'w' : 'o'}`), wand.get(`${i},${j},${g},${sz < 0 ? 'n' : 's'}`)].filter(Boolean);
    if (traeger.length) out.push({ typ: 'ecke', id: 'ecke:' + out.length, getragenVon: traeger.map(p => p.id), g, variante: traeger[0].variante,
      x: sx * B * R, y: traeger[0].y, z: sz * T * R, dreh: 0 });
  }
  return out;
}

export function createBauGebaeude({ plan, kollision = null, material = null, x = 0, y = 0, z = 0, winkel = 0, schatten = true, kaputt, sockel = 0 } = {}) {
  if (!plan?.teile) throw new Error('createBauGebaeude: plan fehlt');
  const weg = new Set(kaputt ?? plan.kaputt ?? []), G = plan.geschosse, mat = material ?? standardMaterial();
  const SOCKEL = plan.sockel ?? 0.5;                                         // Fundament-Oberkante (world/bauplan)
  const lage = { x, z, winkel }, e = plan.eingang;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), achse = new THREE.Vector3(0, 1, 0), eins = new THREE.Vector3(1, 1, 1);
  const zuWelt = (lx, ly, lz) => { const w = dreheLokal(winkel, lx, lz); return { x: x + w.x, y: y + ly, z: z + w.z }; };
  const fabrik = (p) => FABRIK[p.typ]({ seed: plan.seed, stil: plan.stil, variante: p.variante ?? 0,
    oeffnung: p.oeffnung ?? null, form: p.form ?? 'sattel', lauf: p.lauf, spann: p.spann, giebel: p.giebel });

  const gruppe = new THREE.Group();
  gruppe.name = 'gebaeude:' + plan.art;
  gruppe.position.set(x, y, z); gruppe.rotation.y = winkel;
  // Ebenen bleiben über setzeKaputt hinweg dieselben Objekte → fremde Kinder (Requisiten aus P5) bleiben hängen.
  const ebenen = Array.from({ length: G + 1 }, (_, g) => {
    const el = new THREE.Group(); el.name = g === G ? 'dach' : 'geschoss-' + g; gruppe.add(el); return el;
  });
  const meshes = [], koerperIds = [], teilKoerper = new Map(), gebaut = new Map(), treppen = [];
  let dreiecke = 0, zuletzt = '';

  function baue() {
    const cache = new Map(), scheiben = new Map();                          // "g:seite" → [{ geo, matrix }]
    const asset = (p) => {
      const key = `${p.typ}|${p.variante ?? 0}|${p.oeffnung ?? ''}|${p.form ?? ''}|${p.lauf ?? ''}|${p.spann ?? ''}|${p.giebel ?? ''}`;
      if (!cache.has(key)) cache.set(key, fabrik(p));
      return cache.get(key);
    };
    // Obere Treppen stehen auf dem 0.2-m-Boden; stößt ihr Fuß an Wand oder Loch, kürzer laufen. Requisiten baut P5 (anker).
    const flaeche = new Set(plan.teile.filter(p => (p.typ === 'fundament' || p.typ === 'boden') && !weg.has(p.id)).map(p => `${p.i},${p.j},${p.g}`));
    treppen.length = 0;
    const teile = plan.teile.filter(p => FABRIK[p.typ] && p.typ !== 'dach' && !weg.has(p.id)).map(p => {
      if (p.typ !== 'treppe') return p;
      const [fi, fj] = RICHTUNG[p.dreh], frei = flaeche.has(`${p.i + fi},${p.j + fj},${p.g}`);
      const t = { ...p, y: p.y + (p.g > 0 ? 0.2 : 0), lauf: frei ? RASTER : RASTER - ANTRITT };
      treppen.push({ id: p.id, g: p.g, lauf: t.lauf, vorneFrei: frei, x: p.x, y: t.y, z: p.z, dreh: p.dreh });
      return t;
    });
    const zusatz = [...dachReihen(plan, weg), ...lochGelaender(plan, weg), ...ecken(plan, weg)];
    const mitStufe = !weg.has(plan.teile.find(p => p.typ === 'fundament' && p.i === e.i && p.j === e.j)?.id);

    function setze(id, geo, kol, px, py, pz, dreh, scheibe, seite = 'innen', teil = null) {
      const w = dreh * Math.PI / 2, key = scheibe + ':' + seite;
      const matrix = m.clone().compose(new THREE.Vector3(px, py, pz), q.setFromAxisAngle(achse, w), eins);
      if (!scheiben.has(key)) scheiben.set(key, []);
      scheiben.get(key).push({ geo, matrix });
      if (!geo.boundingBox) geo.computeBoundingBox();
      const mitte = geo.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(matrix);
      for (const t of [id].flat()) gebaut.set(t, { teil, matrix, mitte: zuWelt(mitte.x, mitte.y, mitte.z), scheibe, seite });
      if (!kollision) return;
      const ids = [];
      for (const k of kol) {
        const lb = dreheLokal(w, k.x ?? 0, k.z ?? 0), welt = dreheLokal(winkel, px + lb.x, pz + lb.z);
        ids.push(kollision.fuege({ ...k, x: x + welt.x, z: z + welt.z, winkel: (k.winkel ?? 0) + w + winkel,
          y0: y + py + (k.y0 ?? 0), daten: { gebaeude: plan.art, teilId: id, scheibe, seite } }));
      }
      for (const t of [id].flat()) teilKoerper.set(t, ids);
      koerperIds.push(...ids);
    }

    for (const p of [...teile, ...zusatz]) {
      const a = asset(p), scheibe = p.typ === 'dach' ? G : Math.min(p.g, G - 1);
      setze(p.id, a.geometrie, a.kollision, p.x, p.y, p.z, p.dreh ?? 0, scheibe, p.typ === 'wand' ? p.seite : 'innen', p);
    }
    const extra = [];
    if (mitStufe) {
      const geo = eingangsStufe(plan.stil, plan.seed), { breite: w, tiefe: d, hoehe: h } = STUFE; extra.push(geo);
      setze('stufe', geo, [{ form: 'kasten', x: 0, z: d / 2, bx: w / 2, bz: d / 2, y0: -0.05, hoehe: h + 0.05, begehbar: true }],
        e.x, 0, e.z - 0.05, 0, 0);
    }
    if (sockel > 0) {   // Steinsockel unter dem ganzen Grundriss bis −sockel (Hanglage); oben bündig mit dem Gelände-Nullpunkt
      const b = createMeshBuilder({ seed: plan.seed, jitter: 0.04 }), bw = plan.breite * RASTER + 0.3, bt = plan.tiefe * RASTER + 0.3;
      b.box(bw, sockel, bt, F.steinDunkel, { y: -sockel / 2 }); const geo = b.geometry(); extra.push(geo);
      setze('sockel', geo, [{ form: 'kasten', x: 0, z: 0, bx: bw / 2, bz: bt / 2, y0: -sockel, hoehe: sockel, begehbar: true }], 0, 0, 0, 0, 0);
    }

    dreiecke = 0;
    for (const [key, liste] of scheiben) {
      const [g, seite] = [+key.split(':')[0], key.split(':')[1]];
      const geos = liste.map(({ geo, matrix }) => geo.clone().applyMatrix4(matrix));
      const geo = mergeGeometries(geos);
      for (const t of geos) t.dispose();
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      dreiecke += geo.attributes.position.count / 3;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = seite; mesh.userData.bauGebaeude = true;
      mesh.castShadow = !!schatten; mesh.receiveShadow = true;
      ebenen[g].add(mesh);
      meshes.push({ mesh, g, seite });
    }
    for (const a of cache.values()) a.dispose();
    for (const geo of extra) geo.dispose();
  }
  function abbau() {
    for (const { mesh } of meshes) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    meshes.length = 0;
    if (kollision) for (const id of koerperIds) kollision.entferne(id);
    koerperIds.length = 0; teilKoerper.clear(); gebaut.clear();
  }
  baue();

  const halbB = plan.breite * R, halbT = plan.tiefe * R, oben = SOCKEL + G * H + 2;
  const ew = dreheLokal(winkel, e.x, e.z + STUFE.tiefe + 0.9);
  const anker = (typ, p, extraFelder = {}) => {
    const w = (p.dreh ?? 0) * Math.PI / 2;
    return { typ, teilId: p.id, g: p.g, ...extraFelder, lokal: { x: p.x, y: p.y, z: p.z, winkel: w }, welt: { ...zuWelt(p.x, p.y, p.z), winkel: w + winkel } };
  };

  const geb = {
    gruppe, plan, koerperIds, teilKoerper,
    get dreiecke() { return dreiecke; },
    /** Treppen in Gebäude-Lage: { id, g, lauf, vorneFrei, x, y, z, dreh } (Fuß bei +z·dreh, Austritt zur Gegenseite). */
    treppen,
    /** Je Geschoss eine Gruppe (innen + Außenseiten n/o/s/w), dazu die Dach-Gruppe (leer bei Ruinen). */
    geschosse: ebenen.slice(0, G),
    get dach() { return meshes.some(t => t.g === G) ? ebenen[G] : null; },
    get drawCalls() { return meshes.filter(({ mesh }) => mesh.visible && mesh.parent.visible).length; },
    /** Aktuell kaputte Teil-ids (Plan + setzeKaputt). */
    get kaputt() { return [...weg]; },
    /**
     * Andockpunkte für Requisiten/Interaktion (P5), aus dem Plan, ohne kaputte Teile:
     * { typ: 'tuer'|'requisit', teilId, g, art?, breite?, hoehe?, lokal: {x,y,z,winkel}, welt: {x,y,z,winkel} }.
     * tuer: Mitte unten der Türöffnung, winkel = Blick nach außen. lokal = Gebäude-Lage (Kind von geschosse[g] anhängen).
     */
    get anker() {
      return plan.teile.filter(p => !weg.has(p.id) && ((p.typ === 'wand' && p.oeffnung === 'tuer') || p.typ === 'requisit'))
        .map(p => p.typ === 'wand' ? anker('tuer', p, { breite: 1.1, hoehe: 2.2 }) : anker('requisit', p, { art: p.art }));
    },
    /** Weltmitte eines gebauten Teils (auch 'stufe', 'ecke:<n>', Dachfeld-ids) oder null. */
    teilMitte(id) { return gebaut.get(id)?.mitte ?? null; },
    /** Gebaute Teil-ids (Plan-ids + Zusatzteile). */
    get teilIds() { return [...gebaut.keys()]; },
    /** Bruchstücke eines gebauten Teils als neue Geometrien in Weltkoordinaten (Aufrufer räumt auf) – für Trümmer (P4). */
    bruchstuecke(id) {
      const b = gebaut.get(id);
      if (!b?.teil) return [];
      gruppe.updateMatrixWorld(true);
      const welt = gruppe.matrixWorld.clone().multiply(b.matrix), a = fabrik(b.teil);
      const out = (a.bruchstuecke ?? [a.geometrie]).map(g => g.clone().applyMatrix4(welt));
      a.dispose();
      return out;
    },
    /** Teile als kaputt markieren und Gebäude (Meshes + Kollision) neu bauen; Ebenen-Gruppen bleiben erhalten. */
    setzeKaputt(ids) {
      const vorher = weg.size;
      for (const id of [ids].flat()) weg.add(id);
      if (weg.size === vorher) return;
      abbau(); baue(); zuletzt = '';
    },
    /** Ist der Körper mit diesen daten gerade sichtbar? (Kamera-Strahl soll Ausgeblendetes ignorieren.) */
    sichtbar(daten) {
      if (daten?.scheibe === undefined) return true;
      if (!ebenen[daten.scheibe]?.visible) return false;
      return meshes.find(t => t.g === daten.scheibe && t.seite === daten.seite)?.mesh.visible !== false;
    },
    /** Weltlage vor der Tür (Mitte der Eingangsstufe außen), Blick ins Haus. */
    eingang: { x: x + ew.x, y, z: z + ew.z, winkel: winkel + Math.PI },
    /** Geschoss, in dem der Punkt steht (−1 = draußen). Treppe: ab ~2.4 m über dem Geschossboden zählt das obere. */
    innen(px, py, pz) {
      const l = zuGebaeude(lage, px, pz), h = py - y;
      if (Math.abs(l.x) > halbB || Math.abs(l.z) > halbT || h < SOCKEL - 0.6 || h > oben) return -1;
      return Math.max(0, Math.min(G - 1, Math.floor((h - SOCKEL + 0.6) / H)));
    },
    /**
     * Sichtbarkeit nach Spieler (und Kamera): drinnen Dach + Geschosse darüber aus; mit `kamera` zusätzlich die Außenwände
     * des eigenen Geschosses, hinter denen die Kamera steht (Schnitt-Ansicht). Liefert das Geschoss (−1 = draußen).
     */
    update(punkt, kamera = null) {
      const g = punkt ? geb.innen(punkt.x, punkt.y, punkt.z) : -1;
      let aus = '';
      if (g >= 0 && kamera) {
        const l = zuGebaeude(lage, kamera.x, kamera.z), r = 0.2;
        aus = (l.z > halbT - r ? 's' : '') + (l.z < -halbT + r ? 'n' : '') + (l.x > halbB - r ? 'o' : '') + (l.x < -halbB + r ? 'w' : '');
      }
      const stand = g + '|' + aus;
      if (stand !== zuletzt) {
        zuletzt = stand;
        ebenen.forEach((el, k) => { el.visible = g < 0 || (k <= g && k < G); });
        for (const t of meshes) t.mesh.visible = !(t.g === g && aus.includes(t.seite));
      }
      return g;
    },
    dispose() { abbau(); gruppe.removeFromParent(); },
  };
  return geb;
}
