/**
 * @modul    tier-laden
 * @zweck    Ein gemeinsamer Lader für die ~150 Voxel-Tiere (spiele/voxel-tiere/<id>.html) – statt eigener Kopien in Planet, Sammelspiel und Autobattler
 * @api      ladeModell(id) -> Promise<Group> (Prototyp, normiert: Füße y=0, mittig, größte Kante 1 – je Instanz .clone()) ;
 *           ladeLebendig(id) -> Promise<{gruppe, tick}> (eigene Instanz mit Idle-Animation, normiert) ;
 *           ladeRoh(id) -> Promise<{gruppe, tick}|null> (eigene Instanz in Originalgröße, ohne Licht/Boden)
 * @version  1.0.0
 * @three    ja (über die Import-Map der Seite; Three 0.170.0)
 *
 * Jede Tier-Datei ist eine eigenständige Vorschauseite. Ihr Modul-Script läuft hier in einer Schein-Umgebung
 * (kein echter Renderer, keine Steuerung); übernommen wird nur das Tier. Blickrichtung ≈ +Z.
 * Läuft nur über http(s) (fetch), nicht per file://.
 */
import * as THREE from 'three';

const BASIS = new URL('./', import.meta.url).href;

class ScheinRenderer {
  constructor() { this.domElement = new EventTarget(); this.domElement.style = {}; this.shadowMap = {}; }
  setPixelRatio() {} setSize() {} render() {}
  setAnimationLoop(f) { ScheinRenderer.schleife = f; }
}
class ScheinSteuerung { constructor() { this.target = new THREE.Vector3(); } update() {} addEventListener() {} }
const scheinEl = () => ({ style: {}, textContent: '', innerHTML: '', classList: { add() {}, remove() {} }, appendChild() {}, addEventListener() {} });
const scheinDoc = { body: { appendChild() {} }, getElementById: scheinEl, createElement: scheinEl, addEventListener() {} };
const scheinFenster = { addEventListener() {}, innerWidth: 400, innerHeight: 400, devicePixelRatio: 1 };
const erzeugt = [];
const SCHEIN_THREE = { ...THREE, WebGLRenderer: ScheinRenderer, Scene: class extends THREE.Group { constructor() { super(); erzeugt.push(this); } } };

const fnCache = new Map(), protoCache = new Map();

function ladeFunktion(id) {
  if (!fnCache.has(id)) {
    fnCache.set(id, fetch(BASIS + id + '.html')
      .then((r) => { if (!r.ok) throw new Error('404 ' + id); return r.text(); })
      .then((html) => {
        let code = html.split('<script type="module">')[1].split('</' + 'script>')[0];
        code = code.replace(/^import[^;]*;/gm, '');
        return new Function('THREE', 'OrbitControls', 'MapControls', 'document', 'addEventListener', 'window', 'requestAnimationFrame', code);
      })
      .catch((e) => { console.warn('Voxel-Tier fehlt', id, e); return null; }));
  }
  return fnCache.get(id);
}

/** Tier-Skript ausführen → nur das Tier (Gruppen) behalten, Licht und Vorschau-Boden weg. */
function ausfuehren(f) {
  erzeugt.length = 0; ScheinRenderer.schleife = null;
  f(SCHEIN_THREE, ScheinSteuerung, ScheinSteuerung, scheinDoc, () => {}, scheinFenster, () => 0);
  const szene = erzeugt[0];
  const g = new THREE.Group();
  const gruppen = szene.children.filter((o) => o.isGroup);
  (gruppen.length ? gruppen : szene.children.filter((o) => o.isMesh)).forEach((o) => g.add(o));
  const weg = [];
  g.traverse((o) => { if (o.isLight || (o.isMesh && o.geometry?.type === 'PlaneGeometry')) weg.push(o); });
  weg.forEach((o) => o.parent && o.parent.remove(o));
  return { gruppe: g, tick: ScheinRenderer.schleife || (() => {}) };
}

function normiere(g) {
  const b = new THREE.Box3().setFromObject(g), sz = b.getSize(new THREE.Vector3());
  const s = 1 / Math.max(sz.x, sz.y, sz.z, 0.01);
  g.scale.setScalar(s);
  g.position.set(-(b.min.x + b.max.x) / 2 * s, -b.min.y * s, -(b.min.z + b.max.z) / 2 * s);
  const w = new THREE.Group(); w.add(g); w.userData.tierId = true;
  return w;
}

function ersatz() {
  const w = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.8), new THREE.MeshLambertMaterial({ color: 0xaa88cc }));
  m.position.y = 0.3; w.add(m);
  return w;
}

export async function ladeRoh(id) {
  const f = await ladeFunktion(id);
  if (!f) return null;
  try { return ausfuehren(f); } catch (e) { console.warn('Voxel-Tier', id, e); return null; }
}

export function ladeModell(id) {
  if (!protoCache.has(id)) {
    protoCache.set(id, ladeRoh(id).then((r) => (r && r.gruppe.children.length ? normiere(r.gruppe) : ersatz())));
  }
  return protoCache.get(id);
}

export async function ladeLebendig(id) {
  const r = await ladeRoh(id);
  return r && r.gruppe.children.length ? { gruppe: normiere(r.gruppe), tick: r.tick } : { gruppe: ersatz(), tick: () => {} };
}
