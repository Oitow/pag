// Planet-Kacheln (Erde-Labor): Gelände-Kacheln als Meshes (Fernwald-Punkte, Fernmarken), Boden-Netz, Worker-Pool mit
// Rückfall im Hauptthread, Dispatch und Streu-Kacheln für die Natur (~80 m). Der veränderliche Zustand (Worker, Zähler,
// Streu-Wunsch …) liegt in `z` und wird von planet.js über die Rückgabe gelesen; späte Bindungen kommen über `k` (Getter).
import * as THREE from 'three';
import { streuKacheln, streueKachel, streuStufe } from './natur-streu.js?v=20261211-j0';
import { waehleKacheln, kachelMitte } from './planet-baum.js';
import { bildPxProMeter } from '../../../engine/render/sichtgroessen-lod.js';
import { P } from './planet-schalter.js';
import { baueKachel, ZELLEN } from './kachel-bau.js?v=waldsicht1';
import { begrenzeKachel } from './kachel-sicht.js';
import { createKachelStrom } from './kachel-strom.js';
import { createKachelDispatch } from './kachel-dispatch.js';
import { createBodenNetz } from './boden-netz.js';
import { createGehboden } from './planet-gehboden.js';
import { GRAS_EBENE } from './gras-teppich.js?v=waldsicht1';
import { EBENE_FERN } from './fernschatten.js?v=20261210-perf1';
import { baueFernmarken, baueFernpunkte, createPlanetFernwald } from './planet-fernwald.js?v=waldsicht1';
import { MARKEN_BLENDE, MARKEN_INDEX, STREU_FERN } from './waldmassstab.js';

/**
 * k: { scene, R, SEED, geo, MAX_STUFE, WALDERDE, WALDRAND, eingriffe, feld, wasserU, bodenMat, bodenTiefe, stufenMat,
 *      Getter: planet, massiv, voxel, stollen, grasTeppich, stufenFarben }
 */
export function createPlanetKacheln(k) {
  const { scene, R, SEED, geo, MAX_STUFE, WALDERDE, WALDRAND, eingriffe, feld, wasserU, bodenMat, bodenTiefe, stufenMat } = k;
  const z = { worker: [], wi: 0, bauMs: 0, bauN: 0, netzNeu: false, netzT: 0, streuWunsch: new Map(), naturNeuSeit: null, kachelVersion: '', kachelSicht: '' };   // wi: eigener Rundlauf für Voxel und Stollen
  let strom = null;
  // Kachelwahl hängt nur von Position, Geländehöhe und Einstellungen ab, auch beim Drehen im Stand.
  let wahlT = 1, kachelWunsch = [];
  const kachelFokus = new THREE.Vector3(Infinity, 0, 0);
  // Horizont aus dem höchsten Gipfel der Geologie (Fantasy-Riesenberge können weit über 4500 m reichen); sonst wie bisher 4500 m
  let geoMax = 0; for (let c = 0; c < geo.hoehe.length; c++) if (geo.hoehe[c] > geoMax) geoMax = geo.hoehe[c];
  const suchOptionen = { R, maxStufe: MAX_STUFE, hBoden: 0, teilung: 0, maxBerg: geoMax > 4400 ? geoMax + 600 : 4500, fein: (kk) => feld.inFleck(kk.f, kk.L, kk.ix, kk.iy) };
// ---------- Kacheln ----------
const welt = new THREE.Group();
scene.add(welt);
// ---------- Fernwald: Bäume als Punkte (Silhouette im Shader), hängen an ihrer Gelände-Kachel ----------
const fernU = { uLodPixel: { value: 600 }, uPixel: { value: 600 }, uNah: { value: 270 }, uMarkeNah: { value: STREU_FERN }, uMarkeBlende: { value: MARKEN_BLENDE }, uLicht: { value: new THREE.Color(1, 1, 1) }, uNebelDichte: { value: 0 }, uNebelFarbe: { value: new THREE.Color() }, uSonneV: { value: new THREE.Vector3(0, 1, 0) }, uSonneFarbe: { value: new THREE.Color() }, uPlanetCam: wasserU.wasserCam };
const fernMat = createPlanetFernwald(fernU);
const markenMat = createPlanetFernwald(fernU, { marken: true });
const markenMeshes = new Set();
function markenAktualisieren(mesh) {
  const { keys, hoehen } = mesh.userData;
  const g = mesh.geometry.attributes.groesse;
  for (let i = 0; i < keys.length; i++) g.setX(i, eingriffe.istWeg(keys[i], MARKEN_INDEX) ? 0 : hoehen[i]);
  g.data.needsUpdate = true;
}
// Grober Gelände-Stellvertreter für die Fernschatten-Karte: dieselben Punkte, nur jede 2. Gitterzeile/-spalte (+ Schürze),
// ~640 statt 2304 Dreiecke. Punkt-Reihenfolge wie kachel-bau.js: Gitter j·(N+1)+i, danach 4·N Schürzenpunkte im Umlauf.
const GROB_IDX = (() => {
  const N = ZELLEN, innen = (N + 1) * (N + 1), rand = 4 * N, idx = [];
  for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) {
    const a = j * (N + 1) + i, b = a + 2, c = a + 2 * (N + 1), d = c + 2;
    idx.push(a, b, d, a, d, c);
  }
  const umlauf = [];
  for (let i = 0; i < N; i++) umlauf.push(i);
  for (let j = 0; j < N; j++) umlauf.push(j * (N + 1) + N);
  for (let i = N; i > 0; i--) umlauf.push(N * (N + 1) + i);
  for (let j = N; j > 0; j--) umlauf.push(j * (N + 1));
  for (let q = 0; q < rand; q += 2) {   // gerade Umlauf-Plätze liegen auf dem groben Gitter
    const a = umlauf[q], b = umlauf[(q + 2) % rand], sa = innen + q, sb = innen + ((q + 2) % rand);
    idx.push(a, sa, b, b, sa, sb);
  }
  return new Uint16Array(idx);
})();
// Erst nach der normalen Kugelprüfung, nur für die Perspektivkamera.
// Nach dem Zeichnen wieder freigeben, damit Schatten und Graskarte alles sehen.
const sicht = new THREE.Frustum(), vp = new THREE.Matrix4();
let letztesBild = -1;
function vorBoden(renderer, scene, kamera, geo) {
  if (!kamera.isPerspectiveCamera) return;
  if (letztesBild !== renderer.info.render.frame) {
    letztesBild = renderer.info.render.frame;
    sicht.setFromProjectionMatrix(vp.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
  }
  begrenzeKachel(geo, ZELLEN, this.userData.grenzen, this.position, sicht.planes);
}
function nachBoden() { this.geometry.setDrawRange(0, Infinity); }

function erzeuge(d) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(d.col, 3, true));
  geo.setAttribute('nass', new THREE.BufferAttribute(d.nass, 1, true));
  geo.setAttribute('flut', new THREE.BufferAttribute(d.flut, 1));   // Flusspegel-Shader: 0 = kein Fluss, 1 = Fluss, sonst Höhe über Flussspiegel
  geo.setAttribute('land', new THREE.BufferAttribute(d.land, 3, true));
  geo.setAttribute('hohl', new THREE.BufferAttribute(d.hohl, 1, true));
  if (WALDERDE) geo.setAttribute('walderde', new THREE.BufferAttribute(d.walderde ?? new Uint8Array(d.hohl.length), 1, true));
  geo.setAttribute('gras', new THREE.BufferAttribute(d.gras, 2, true));   // Gras-Teppich: Menge, Trockenheit
  if (d.jzKlima) geo.setAttribute('jzKlima', new THREE.BufferAttribute(d.jzKlima, 3));   // Jahreszeiten (jahreszeit.js)
  geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
  if (d.kugel) geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(d.kugel[0], d.kugel[1], d.kugel[2]), d.kugel[3]); else geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, k.stufenFarben ? stufenMat[d.L] : bodenMat);
  m.receiveShadow = true;
  m.customDepthMaterial = bodenTiefe;
  m.layers.enable(GRAS_EBENE);   // Höhenkarte des Gras-Teppichs liest nur die Gelände-Kacheln
  m.castShadow = true;   // nah: feine Kacheln (Böschungen, Grubenränder) in die Sonnenkarte
  m.userData = { mitte: d.mitte, L: d.L, netz: netzDaten(d) };
  if (d.grenzen) {
    m.userData.grenzen = d.grenzen;
    m.onBeforeRender = vorBoden;
    m.onAfterRender = nachBoden;
  }
  m.visible = false;
  { // fern: Berge über den groben Stellvertreter in die Fernschatten-Karte (eigener Index je Kachel: dispose() löscht ihn mit)
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', geo.attributes.position);
    sg.setIndex(new THREE.BufferAttribute(GROB_IDX.slice(), 1));
    sg.boundingSphere = geo.boundingSphere;
    const stell = new THREE.Mesh(sg, m.material);
    stell.layers.set(EBENE_FERN);
    stell.castShadow = true;
    m.add(stell);
  }
  if (d.baeume) {
    const punkte = baueFernpunkte(d.baeume, fernMat);
    m.userData.fernwald = punkte;
    m.add(punkte);
  }
  if (d.marken) {
    const mMarken = baueFernmarken(d.marken, markenMat);
    mMarken.userData.keys = d.marken.keys;
    mMarken.userData.hoehen = d.marken.keys.map((_, i) => d.marken.groesse[i * 2]);
    markenAktualisieren(mMarken);
    markenMeshes.add(mMarken);
    m.add(mMarken);
  }
  welt.add(m);
  return m;
}
// Boden-Netz: welche Kachel gerade gezeichnet wird → Natur sitzt genau auf dem sichtbaren Boden (boden-netz.js)
const bodenNetz = createBodenNetz({ N: ZELLEN, maxStufe: MAX_STUFE + 2 });   // +2: feinere Kacheln an Grabstellen
const fussHoehe = createGehboden({ planet: k.planet, bodenNetz, minStufe: Math.max(0, MAX_STUFE - 1) });
function netzDaten(d) {
  const [f, L, ix, iy] = String(d.key).split('/').map(Number), M = ZELLEN + 1, radien = d.radien ?? new Float32Array(M * M);
  if (!d.radien) for (let v = 0; v < M * M; v++) radien[v] = Math.hypot(d.pos[v * 3] + d.mitte[0], d.pos[v * 3 + 1] + d.mitte[1], d.pos[v * 3 + 2] + d.mitte[2]);
  return { key: d.key, k: { f, L, ix, iy }, radien, nass: d.nass.subarray(0, M * M) };
}
const zeige = (m, an) => {
  if (!m) return;
  m.visible = an;
  const n = m.userData.netz;
  if (an) bodenNetz.setze(n.key, n.k, n.radien, n.nass); else bodenNetz.weg(n.key);
  z.netzNeu = true;
  if (an) k.grasTeppich?.neu();
};
const entsorge = (m) => {
  if (m.visible) zeige(m, false);
  welt.remove(m);
  m.geometry.dispose();
  for (const c of m.children) {
    markenMeshes.delete(c);
    c.geometry.dispose();
  }
};

// Worker-Pool; bei file:// oder Fehler: Bau im Hauptthread mit Zeitbudget
const dispatch = createKachelDispatch();
function workerVerloren(w) {
  if (!z.worker.includes(w)) return;
  z.worker = z.worker.filter(x => x !== w);
  k.voxel?.verloren(); k.stollen?.verloren();
  // Auch bei nur einem verlorenen Worker gehen seine Aufträge an die noch lebenden Worker zurück.
  for (const [key, a] of w.offen) {
    if (a.art === 'streu' && !z.streuWunsch.has(a.k.key)) streuLaeuft.delete(a.k.key);
    else dispatch.einfuegen(key, a.k, a.art, true);
  }
  w.offen.clear();
  w.terminate();
}
function starteWorker() {
  const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < n; i++) try {
    const w = new Worker(new URL('./kachel-worker.js?v=waldsicht1', import.meta.url), { type: 'module' });
    w.offen = new Map();
    w.onmessage = ({ data: d }) => {
      if (!z.worker.includes(w)) return;
      if (d.typ === 'voxel') { k.voxel.fertig(d); return; }
      if (d.typ === 'stollen') { k.stollen.fertig(d); return; }
      if (d.typ === 'hoehle') { k.stollen.hoehleFertig(d.key, d.h); return; }
      if (d.typ === 'streu') {
        w.offen.delete('s:' + d.key);
        streuFertig(d);
        dispatchBau(0); // freien Slot füllen, auch wenn gerade ein langes Renderbild läuft
        return;
      }
      w.offen.delete(d.key); z.bauMs += d.ms; z.bauN++; strom.fertigGebaut(d.key, d);
      dispatchBau(0);
    };
    w.onerror = () => workerVerloren(w);
    z.worker.push(w);
    w.postMessage({ art: 'planet', opts: { seed: SEED, radius: R, geo, massiv: k.massiv }, eingriffe: eingriffe.zustand(), feld: feld.zustand() });
  } catch { break; }
}
function bauen(k) { dispatch.einfuegen(k.key, k, 'bau'); }
function dispatchBau(budgetMs) {
  if (z.worker.length) {
    for (const w of z.worker) {
      if (w.offen.size) continue;
      const a = dispatch.nimm();
      if (!a) break;
      w.offen.set(a.key, a);
      try { w.postMessage({ art: a.art, k: a.k, walderde: WALDERDE, waldboden: WALDRAND.neu }); }
      catch { workerVerloren(w); }
    }
    return;
  }
  // Ohne Worker wird dieselbe Wunschliste mit einem knappen Bildzeitbudget verarbeitet.
  const t0 = performance.now();
  let a;
  while (performance.now() - t0 < budgetMs && (a = dispatch.nimm())) {
    if (a.art === 'streu') streuFertig(streueKachel(a.k, k.planet, { waldboden: WALDRAND.neu }));
    else {
      const t = performance.now(), d = baueKachel(a.k, k.planet, ZELLEN, WALDERDE, true);
      z.bauMs += performance.now() - t; z.bauN++;
      strom.fertigGebaut(a.k.key, d);
    }
  }
}
// ---------- Natur: Streu-Kacheln (~80 m) rund um die Kamera ----------
const STREU_L = streuStufe(R);
const streuDa = new Map(), streuLaeuft = new Set();
const streuFokus = new THREE.Vector3(Infinity,0,0);
let letzterRadius = 0, naechsteStreu = 0, streuListe = [];
function streuFertig(d) {
  streuLaeuft.delete(d.key);
  if (!z.streuWunsch.has(d.key)) return;
  streuDa.set(d.key, d);
  z.naturNeuSeit ??= performance.now();
}
function streuen(wunsch) {
  streuListe = wunsch;
  naechsteStreu = 0;
  z.streuWunsch = new Map(wunsch.map(k => [k.key, k]));
  for (const key of streuLaeuft) {
    const k = z.streuWunsch.get(key);
    if (k) dispatch.prioritaet('s:' + key, k);
    else if (dispatch.streiche('s:' + key)) streuLaeuft.delete(key);
  }
  streuNachladen();
}
// Erst nach Bewegung neu sortieren. Bei ruhender Kamera weiterhin alle
// ausstehenden Aufträge abholen, ohne die ganze Kugel erneut abzusuchen.
function streuNachladen() {
  while (naechsteStreu < streuListe.length && streuLaeuft.size < 8) {
    const k = streuListe[naechsteStreu++];
    if (streuDa.has(k.key) || streuLaeuft.has(k.key)) continue;
    streuLaeuft.add(k.key);
    dispatch.einfuegen('s:' + k.key, k, 'streu');
  }
  if (streuDa.size > 500) {
    for (const key of streuDa.keys()) if (!z.streuWunsch.has(key) && streuDa.size > 300) streuDa.delete(key);
  }
}

  /**
   * Je Bild: Kacheln wählen (10×/s), Natur-Streuung, Bau, Kachel-Strom, Naturaufbau und Blickkegel.
   * v: { dt, dtMs, jetzt, hoeheBoden, g2, effektiveWeite, fernEbene, sichtSignatur, geladen, info, cam, oben, tmp, camera, naturBlick, G_OPT, natur, stufenFarben }
   * → { info, naturAn }
   */
  function waehle(v) {
    const { dt, dtMs, jetzt, hoeheBoden, g2, effektiveWeite, fernEbene, sichtSignatur, geladen, cam, oben, tmp, camera, naturBlick, G_OPT, natur, stufenFarben } = v;
    let info = v.info;
    // Kacheln wählen (10× pro Sekunde reicht)
    wahlT += dt;
    if (wahlT > 0.1) {
      wahlT = 0;
      const schritt = THREE.MathUtils.clamp(hoeheBoden * 0.03, 0.8, 20);
      const bodenHoehe = Math.max(0, g2);
      const version = `${feld.version}/${eingriffe.version}`;
      // Blickrichtung → Priorität je Kachel (was man sieht, kommt zuerst). Nur beim Neuwählen übernommen – nur fürs Umsehen neu
      // wählen kostete bei jedem 20°-Schwenk 1–3 ms (Handy), das bringt die Reihenfolge nicht wieder rein.
      const neuWaehlen = cam.distanceToSquared(kachelFokus) > schritt * schritt
        || Math.abs(bodenHoehe - suchOptionen.hBoden) > schritt || suchOptionen.teilung !== G_OPT.teilung || z.kachelSicht !== sichtSignatur || z.kachelVersion !== version;
      if (neuWaehlen) {
        kachelFokus.copy(cam);
        camera.getWorldDirection(tmp);
        suchOptionen.blick = [tmp.x, tmp.y, tmp.z];
        z.kachelVersion = version;
        z.kachelSicht = sichtSignatur;
        suchOptionen.hBoden = bodenHoehe;
        suchOptionen.teilung = G_OPT.teilung;
        suchOptionen.sichtweite = effektiveWeite ? fernEbene * Math.hypot(1, Math.tan(THREE.MathUtils.degToRad(75 / 2)) * Math.hypot(1, camera.aspect)) : Infinity;
        kachelWunsch = waehleKacheln([cam.x, cam.y, cam.z], suchOptionen).filter(k => !k.verdeckt);
      }
      if (neuWaehlen || info.laufend || info.offen) info = strom.update(kachelWunsch);
    }
    // Natur nur nah am Boden
    const naturAn = hoeheBoden < 1200 && !stufenFarben;
    if (wahlT === 0 && naturAn) {
      const streuRadius = Math.max(330, STREU_FERN * G_OPT.natur + 10);
      if (!streuListe.length || letzterRadius !== streuRadius || cam.distanceToSquared(streuFokus) > 16) {
        letzterRadius = streuRadius;
        streuFokus.copy(cam);
        streuen(streuKacheln([cam.x, cam.y, cam.z], R, STREU_L, streuRadius + 5));
      } else streuNachladen();
    }
    if (!naturAn && z.streuWunsch.size) streuen([]);
    dispatchBau(geladen ? 8 : 30);
    const neuMeshes = strom.verarbeite(geladen ? 2.5 : 30, geladen ? 3 : 200);   // Kachel-Meshes: Bild-Budget, wichtigste zuerst
    bodenNetz.fokus(oben.x, oben.y, oben.z, 1500 / R);   // nur Netz-Änderungen nahe der Kamera betreffen die Natur
    z.netzT += dtMs / 1000;
    // Natur bevorzugt in freien Bildern aufbauen. Beim dauernden Nachladen das Warten begrenzen.
    if (z.naturNeuSeit !== null && (!neuMeshes || jetzt - z.naturNeuSeit > 500)) { z.naturNeuSeit = null; natur.neu(); }
    if (z.netzNeu && z.netzT > 0.6 && (!neuMeshes || z.netzT > 1.3)) { z.netzNeu = false; z.netzT = 0; natur.neu(); }
    { // Blickkegel für die Natur: halbe Bild-Diagonale + 30° Rand
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), diag = Math.atan(Math.hypot(tv, tv * camera.aspect));
    camera.getWorldDirection(naturBlick.dir);
    naturBlick.cos = Math.cos(Math.min(Math.PI * 0.95, diag + 0.52));
    // Beim Drehen des Geräts kann der Spieler völlig still stehen. Trotzdem
    // müssen die Instanzen zum neuen Blickkegel und zur Bildhöhe passen.
    if (naturBlick.hoehe !== innerHeight || naturBlick.breite !== innerWidth) {
      naturBlick.hoehe = innerHeight;
      naturBlick.breite = innerWidth;
      natur.neu();
    }
    fernU.uLodPixel.value = bildPxProMeter(innerHeight, camera.fov);
    if (P.get('waldpixel') !== '0') {
      naturBlick.projektion = fernU.uLodPixel.value;
      naturBlick.waldBudget = Math.round(300_000 * G_OPT.natur ** 2);
    }
  }
    return { info, naturAn };
  }
  /** Kachel vom Eingriff e betroffen? (Mitte näher als halbe Diagonale + Radius) */
  function betroffen(kachelK, e) {
    const { d, kante } = kachelMitte(kachelK, R);
    const cos = d[0] * e.d[0] + d[1] * e.d[1] + d[2] * e.d[2];
    return Math.acos(Math.min(1, cos)) * R < kante * 0.8 + e.r + 1;
  }
  /** Worker starten und den Kachel-Strom anlegen (nach dem Gelände-Modul, das Voxel/Stollen-Antworten braucht). */
  function starte() {
    starteWorker();
    strom = createKachelStrom({ bauen, erzeuge, zeige, entsorge, parallel: Math.max(3, z.worker.length * 3), budget: true, storniere: dispatch.streiche, prioritaet: dispatch.prioritaet });   // Meshes je Bild nach Budget (Sinkflug)
    return strom;
  }
  return { z, welt, fernU, fernMat, markenMat, markenMeshes, markenAktualisieren, bodenNetz, fussHoehe, dispatch, STREU_L, streuDa, dispatchBau, streuen, starte, waehle, betroffen };
}
