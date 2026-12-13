// Kampf zu Fuß (Paket N3, docs/plaene/NACHT-GEGNER.md §3): Schlag (tippen = leicht, halten = schwer), Block/Parade, Ausweichen, Ausdauer.
// Dienst welt.dienste.kampf = { ziel(quelle) → abmelden, angriff(n, {von,grund,art,stoss}) → {schaden, abgewehrt}, info, waffe }.
// Zeitlogik: engine/gameplay/nahkampf.js (lokale Ebene vor dem Spieler: x = rechts, z = vorn). Regeln: kampf-regeln.js.
// Tasten: X Schlag · C Block · V Ausweichen. Knöpfe ⚔ 🛡 ↯ (halten!). Testschalter: ?kampf=puppe (Strohpuppe 4 m vorn) · ?kampf=aus · &schlag=1 (schlägt alle 1,6 s)
import * as THREE from 'three';
import { createNahkampf, WAFFEN } from '../../../engine/gameplay/nahkampf.js';
import { createAusdauer } from '../../../engine/gameplay/ausdauer.js';
import { KAMPF_KOSTEN, SCHWER_AB, AUSWEICH_WEG, AUSWEICH_ZEIT, kampfWaffe, schadenFaktor, bewerteAngriff, laufFaktor, ringGrad } from './kampf-regeln.js';

const CSS = `.kampfKn{position:fixed;right:max(8px,env(safe-area-inset-right));bottom:calc(var(--leiste,62px) + var(--unten,0px) + 140px);z-index:6;display:none;flex-direction:column;gap:8px}
body.zuFuss .kampfKn:not(.weg){display:flex}
.kampfKn button{width:50px;height:50px;padding:0;border-radius:50%;font-size:23px;line-height:1;display:flex;align-items:center;justify-content:center;background:rgba(16,20,15,.74);color:#f3ead2;border:2px solid rgba(255,240,210,.3);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
.kampfKn button .l{display:none}.kampfKn button.druck{background:rgba(231,184,90,.6);border-color:#e7b85a}
.kampfRing{position:fixed;left:50%;top:50%;width:72px;height:72px;margin:-36px;border-radius:50%;pointer-events:none;z-index:5;opacity:0;transition:opacity .25s;
-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,transparent calc(100% - 4px),#000 calc(100% - 3px))}`;
const FIG_CLIP = { schlagen: 'schlagen', hacken: 'hacken', stossen: 'stossen', fegen: 'schlagen', haemmern: 'hacken' };
const NULLPUNKT = Object.freeze({ x: 0, y: 0, z: 0, yaw: 0 });   // Spieler im eigenen Rahmen (Ziele kommen schon lokal)

export function createKampfZuFuss(welt) {
  const P = new URLSearchParams(globalThis.location?.search || '');
  const modus = P.get('kampf');
  const quellen = new Set();
  if (modus === 'aus') {   // alles aus: Bisse gehen direkt an ueberleben (angriff → null)
    welt.dienste.kampf = { ziel: (q) => { quellen.add(q); return () => quellen.delete(q); }, angriff: () => null, info: null, waffe: null };
    return { name: 'kampf', update() {}, dispose() { delete welt.dienste.kampf; } };
  }
  const { cam, oben, vorn, dienste } = welt;
  const nk = createNahkampf({ waffe: 'faust' }), ausdauer = createAusdauer({ kosten: KAMPF_KOSTEN });
  const rechts = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), camAlt = new THREE.Vector3();
  const Z = { schlaege: 0, treffer: 0 }, S = { wunsch: false, sperre: false, schwer: false, halt: false, t: 0 };
  let ringG = -1, waffeNow = kampfWaffe(() => false), eingabe = { vor: 0, seit: 0, zeit: 0 }, dash = null, blockAn = false, keinT = -99, rand = 0, hinweisT = 0, zeit = 0, testT = 0;
  const lokal = (p, o) => { v1.set(p.x - cam.x, p.y - cam.y, p.z - cam.z); return o.set(v1.dot(rechts), v1.dot(oben), v1.dot(vorn)); };
  const absolut = (l, o) => o.copy(rechts).multiplyScalar(l.x).addScaledVector(oben, l.y).addScaledVector(vorn, l.z);

  // ---------- Oberfläche: Knöpfe, Ausdauer-Ring, Rand-Puls ----------
  const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
  const leiste = document.createElement('div'); leiste.className = 'kampfKn'; document.body.append(leiste);
  const ring = document.createElement('div'); ring.className = 'kampfRing'; document.body.append(ring);
  const randEl = document.createElement('div'); randEl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0'; document.body.append(randEl);
  const weg = [];
  const an = (z, t, f, o) => { z.addEventListener(t, f, o); weg.push([z, t, f]); };
  const halte = (id, text, label, runter, hoch) => {
    const b = welt.knopf(id, text, () => {}); b.className = ''; b.setAttribute('aria-label', label); leiste.append(b);
    const los = () => { if (b.classList.contains('druck')) { b.classList.remove('druck'); hoch(); } };
    an(b, 'pointerdown', (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch { /* weiter */ } b.classList.add('druck'); runter(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) an(b, t, los);
    return b;
  };
  halte('kSchlag', '⚔ Schlag', 'Schlag (halten: schwer)', () => schlagDown(), () => schlagUp());
  halte('kBlock', '🛡 Block', 'Block (halten)', () => { S.wunsch = true; }, () => { S.wunsch = false; S.sperre = false; });
  halte('kAusweich', '↯ Ausweichen', 'Ausweichen', () => ausweichen(), () => {});
  const TASTEN = { KeyX: [() => schlagDown(), () => schlagUp()], KeyC: [() => { S.wunsch = true; }, () => { S.wunsch = false; S.sperre = false; }], KeyV: [() => ausweichen(), () => {}] };
  an(globalThis, 'keydown', (e) => { if (!e.repeat && TASTEN[e.code] && !/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) TASTEN[e.code][0](); });
  an(globalThis, 'keyup', (e) => { TASTEN[e.code]?.[1](); });
  an(globalThis, 'blur', () => { S.wunsch = false; S.halt = false; });

  // ---------- Darstellung: Hieb-Bogen (Ich-Sicht), Funken, Übungspuppe – alles relativ zur Kamera (Gruppe folgt cam) ----------
  const gruppe = new THREE.Group(); welt.anker.add(gruppe);
  const bogenMat = new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false });
  const bogen = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 20, 1, 0, 1.9), bogenMat); bogen.renderOrder = 20; bogen.visible = false; gruppe.add(bogen);
  const mB = new THREE.Matrix4();
  let bogenT = 9, bogenRichtung = 1, bogenSchwer = false;
  const NF = 40, fpos = new Float32Array(NF * 3), ffarbe = new Float32Array(NF * 3), fgeo = new THREE.BufferGeometry(), fv = [], fleben = new Float32Array(NF);
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); fgeo.setAttribute('color', new THREE.BufferAttribute(ffarbe, 3));
  const funkenMat = new THREE.PointsMaterial({ size: 0.09, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const funkenPts = new THREE.Points(fgeo, funkenMat); funkenPts.frustumCulled = false; funkenPts.visible = false; gruppe.add(funkenPts);
  for (let i = 0; i < NF; i++) fv.push(new THREE.Vector3());
  let fn = 0;
  function funken(p, n, hell = 1) {   // p absolut
    for (let k = 0; k < n; k++) {
      const i = fn++ % NF; fleben[i] = 0.45 + Math.random() * 0.3;
      fpos[i * 3] = p.x - cam.x; fpos[i * 3 + 1] = p.y - cam.y; fpos[i * 3 + 2] = p.z - cam.z;
      fv[i].set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(3.2).addScaledVector(oben, 1);
      ffarbe[i * 3] = hell; ffarbe[i * 3 + 1] = 0.7 * hell; ffarbe[i * 3 + 2] = 0.3 * hell;
    }
  }
  const puppe = modus === 'puppe' ? bauePuppe() : null;
  function bauePuppe() {
    const g = new THREE.Group(), m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true });
    const holz = m(0x6b4a2e), stroh = m(0xc9a85a), sack = m(0x9c8456), mats = [holz, stroh, sack], geos = [];
    const teil = (geo, mat, x, y, z) => { geos.push(geo); const me = new THREE.Mesh(geo, mat); me.position.set(x, y, z); me.castShadow = true; g.add(me); return me; };
    teil(new THREE.CylinderGeometry(0.05, 0.07, 1.9, 6), holz, 0, 0.95, 0);
    teil(new THREE.CylinderGeometry(0.2, 0.26, 0.75, 8), sack, 0, 1.2, 0);
    teil(new THREE.BoxGeometry(1.1, 0.1, 0.1), holz, 0, 1.45, 0);
    teil(new THREE.IcosahedronGeometry(0.19, 0), stroh, 0, 1.78, 0);
    teil(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 6), stroh, 0.55, 1.45, 0); teil(new THREE.CylinderGeometry(0.16, 0.2, 0.2, 6), stroh, -0.55, 1.45, 0);
    const wurzel = new THREE.Group(); wurzel.add(g); gruppe.add(wurzel);
    return { wurzel, pos: null, treffer: 0, kipp: new THREE.Vector2(), kippV: new THREE.Vector2(), ziel: null, dispose() { geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); } };
  }
  function puppeSetzen() {
    const d = v1.copy(cam).addScaledVector(vorn, P.get('schlag') ? 1.7 : 4).normalize();
    puppe.pos = welt.bodenPunkt(d, new THREE.Vector3()); puppe.treffer = 0;
    puppe.blick = vorn.clone().negate();
  }

  // ---------- Treffer des Spielers ----------
  const ziele = [], map = new Map(), lok = new THREE.Vector3(), tmpS = new THREE.Vector3();
  function sammle() {
    ziele.length = 0; map.clear();
    for (const q of quellen) {
      let liste; try { liste = q(); } catch { continue; }
      for (const z of liste || []) {
        const id = `${z.id}`; map.set(id, z);
        lokal(z, lok);
        ziele.push({ id, x: lok.x, y: lok.y, z: lok.z, radius: z.r || 0.5 });
      }
    }
    return ziele;
  }
  function trifft(e, kombo, kraft) {
    for (const t of e.treffer) {
      const z = map.get(t.ziel); if (!z) continue;
      const stoss = absolut({ x: t.stoss.x * 0.3, y: 0, z: t.stoss.z * 0.3 }, new THREE.Vector3());
      const r = z.schade(waffeNow.schaden * schadenFaktor(e.schlag, kombo, kraft), { stoss, schwer: e.schlag === 'schwer', waffe: waffeNow.id }) || {};
      const p = tmpS.set(z.x, z.y, z.z).addScaledVector(vorn, -(z.r || 0.5) * 0.8);
      if (r.kein) { funken(p, 14, 1); if (zeit - keinT > 8) welt.melde('Stein – kein Schaden', false); keinT = zeit; }
      else { Z.treffer++; funken(p, e.schlag === 'schwer' ? 10 : 5, 0.8); }
    }
  }
  let kombo = 0, kraft = 1;
  function schwung(e) {
    kombo = e.kombo; kraft = e.kraft; Z.schlaege++;
    ausdauer.zahle(e.schlag === 'schwer' ? 'schwer' : 'schlag');
    dienste.figur?.spiele?.(FIG_CLIP[e.clip] || 'schlagen', { tempo: 1.2 });
    dienste.figur?.blickNachVorn?.(0.6);
    if (waffeNow.id === 'fackel') dienste.licht?.schwinge?.();
    bogenT = 0; bogenSchwer = e.schlag === 'schwer'; bogenRichtung = kombo % 2 ? -1 : 1;
  }
  function schlagDown() {
    if (!kannHandeln()) return;
    S.halt = true; S.t = 0; S.schwer = false;
  }
  function schlagUp() {
    if (!S.halt) return;
    S.halt = false;
    if (S.schwer || nk.phase === 'laden') { nk.lasseLos(); return; }
    if (ausdauer.leer) { hinweis('Außer Atem'); return; }
    nk.angriff('leicht');
  }
  function hinweis(t) { if (zeit - hinweisT > 2) { welt.melde(t, false); hinweisT = zeit; } }
  function ausweichen() {
    if (!kannHandeln()) return;
    if (!ausdauer.kann('ausweichen')) { hinweis('Außer Atem – kein Ausweichen'); return; }
    const frisch = zeit - eingabe.zeit < 0.3, ev = frisch ? eingabe.vor : 0, es = frisch ? eingabe.seit : 0, l = Math.hypot(ev, es);
    const lx = l > 0.2 ? es / l : 0, lz = l > 0.2 ? ev / l : -1;
    if (!nk.ausweichen({ x: lx, z: lz }).ok) return;
    ausdauer.zahle('ausweichen');
    dash = { dir: absolut({ x: lx, y: 0, z: lz }, new THREE.Vector3()).projectOnPlane(oben).normalize(), t: 0 };
    dienste.figur?.spiele?.(lz < -0.5 ? 'ausweichenZurueck' : lx < 0 ? 'ausweichenL' : 'ausweichenR');
  }
  function kannHandeln() {
    const sp = welt.spieler();
    return sp.gehen && !sp.schwimmt && !dienste.ueberleben?.tot && !dienste.gleiter?.fliegt?.() && !document.getElementById('menue')?.classList.contains('auf');
  }

  // ---------- Treffer gegen den Spieler ----------
  function angriff(n, o = {}) {
    if (!kannHandeln()) return null;
    const von = o.von, art = o.art || 'biss';
    let vornRichtig = true;
    if (von) { lokal(von, lok); vornRichtig = lok.z > -0.2 * Math.max(1, Math.hypot(lok.x, lok.z)); }
    const r = bewerteAngriff(n, art, nk.abwehr, { vorn: vornRichtig, kraft: ausdauer.wert > 0 });
    if (r.blockKosten) ausdauer.zahle('blockTreffer');
    if (r.schaden > 0) {
      dienste.ueberleben?.schaden?.(r.schaden, o.grund || '');
      rand = 1;
      if (von) { lokal(von, lok); const l = Math.hypot(lok.x, lok.z) || 1; dienste.figur?.treffer?.({ x: -lok.x / l, z: -lok.z / l }, Math.min(1.2, 0.4 + n / 20)); }
      if (o.stoss) { v2.set(o.stoss.x, o.stoss.y, o.stoss.z).projectOnPlane(oben).multiplyScalar(0.1); if (v2.length() > 1.5) v2.setLength(1.5); cam.add(v2); }
    }
    if (r.abgewehrt === 'block' || r.abgewehrt === 'parade') {
      funken(v2.copy(cam).addScaledVector(vorn, 1.1).addScaledVector(oben, -0.3), r.abgewehrt === 'parade' ? 22 : 10, 1);
      if (r.abgewehrt === 'parade') welt.melde('Parade!', true);
    }
    return { schaden: r.schaden, abgewehrt: r.abgewehrt };
  }

  // ---------- je Bild ----------
  function update(dt) {
    zeit += dt;
    const aktiv = kannHandeln();
    leiste.classList.toggle('weg', !aktiv);
    if (puppe && aktiv && (!puppe.pos || puppe.pos.distanceTo(cam) > 90)) puppeSetzen();
    gruppe.position.copy(cam);
    effekte(dt);
    if (!aktiv) { if (blockAn) { dienste.figur?.stoppe?.('schildBlocken'); blockAn = false; } nk.block(false); S.halt = false; camAlt.copy(cam); dash = null; if (ringG !== -1) { ring.style.opacity = 0; ringG = -1; } return; }
    rechts.crossVectors(vorn, oben).normalize();
    const w = kampfWaffe((id) => welt.inventar.hat(id), !!dienste.licht?.fackel?.gehalten);
    if (w.id !== waffeNow.id && nk.phase === 'bereit') { waffeNow = w; nk.setWaffe(w.engine); }
    waffeNow.reichweite = WAFFEN[w.engine].leicht[0].reichweite;
    // Eingabe → Engine
    if (S.halt && !S.schwer && (S.t += dt) >= SCHWER_AB) { if (ausdauer.leer) { S.halt = false; hinweis('Außer Atem'); } else if (nk.angriff('schwer').ok) S.schwer = true; else S.halt = false; }
    if (nk.phase === 'laden' && !S.halt) nk.lasseLos();
    if (puppe && P.get('schlag') && (testT += dt) > 1.6 && puppe.pos) { testT = 0; nk.angriff('leicht'); }
    const will = S.wunsch && !S.sperre;
    if (will && nk.phase !== 'block') nk.block(true);
    else if (!will && nk.phase === 'block') nk.block(false);
    if (nk.phase === 'block' && !ausdauer.verbrauche('block', dt)) { nk.block(false); S.sperre = true; }
    const blockt = nk.phase === 'block';
    if (blockt !== blockAn) { blockAn = blockt; if (blockt) dienste.figur?.spiele?.('schildBlocken'); else dienste.figur?.stoppe?.('schildBlocken'); dienste.figur?.blickNachVorn?.(0.4); }
    const aus = nk.phase === 'vorlauf' || nk.phase === 'aktiv' ? sammle() : null;
    for (const e of nk.update(dt, NULLPUNKT, aus)) {
      if (e.typ === 'schwung') schwung(e);
      else if (e.typ === 'treffer') trifft(e, kombo, kraft);
    }
    ausdauer.update(dt);
    // Tempo: Dauer des Schlags/Blocks bremst, leere Ausdauer auch; Ausweichen setzt den Sprung selbst
    const f = laufFaktor({ blockt, phaseFaktor: nk.tempoFaktor, erschoepft: ausdauer.erschoepft || ausdauer.leer, ausweicht: !!dash });
    v1.subVectors(cam, camAlt).projectOnPlane(oben);
    if (f < 1 && v1.length() < 3) cam.addScaledVector(v1, f - 1);
    if (dash) { cam.addScaledVector(dash.dir, AUSWEICH_WEG / AUSWEICH_ZEIT * dt); if ((dash.t += dt) >= AUSWEICH_ZEIT) dash = null; }
    camAlt.copy(cam);
    const grad = ringGrad(ausdauer.anteil);
    if (grad !== ringG) {
      ringG = grad; ring.style.opacity = grad ? 0.9 : 0;
      ring.style.background = `conic-gradient(${ausdauer.erschoepft ? '#ff9f86' : '#e7b85a'} ${grad}deg, rgba(0,0,0,.25) 0)`;
    }
  }
  function effekte(dt) {
    // Rand-Puls
    if (rand > 0) { rand = Math.max(0, rand - dt * 2.5); randEl.style.opacity = rand; randEl.style.boxShadow = 'inset 0 0 90px rgba(200,20,20,.8)'; }
    // Hieb-Bogen (nur Ich-Sicht): fegt in 0,22 s quer vor der Kamera
    if (bogenT < 0.25) {
      bogenT += dt; const k = Math.min(1, bogenT / 0.22), ich = welt.ansicht?.() === 1;
      bogen.visible = ich; bogenMat.opacity = 0.75 * (1 - k);
      bogen.position.copy(vorn).multiplyScalar(0.9).addScaledVector(oben, -0.1);
      bogen.quaternion.setFromRotationMatrix(mB.makeBasis(rechts, oben, v1.copy(vorn).negate()));
      bogen.rotateZ((bogenSchwer ? Math.PI / 2 : 0) + bogenRichtung * (0.5 - k) * 1.6 - 0.95); bogen.scale.setScalar(0.8 + 0.5 * k);
    } else bogen.visible = false;
    // Funken
    let lebt = false;
    for (let i = 0; i < NF; i++) {
      if (fleben[i] <= 0) continue;
      fleben[i] -= dt; lebt = true;
      const hel = Math.max(0, fleben[i] / 0.6);
      fv[i].addScaledVector(oben, -9 * dt);
      fpos[i * 3] += fv[i].x * dt; fpos[i * 3 + 1] += fv[i].y * dt; fpos[i * 3 + 2] += fv[i].z * dt;
      const fl = fleben[i] <= 0 ? 0 : hel;
      ffarbe[i * 3] = fl; ffarbe[i * 3 + 1] = 0.7 * fl; ffarbe[i * 3 + 2] = 0.3 * fl;
    }
    funkenPts.visible = lebt; if (lebt) { fgeo.attributes.position.needsUpdate = true; fgeo.attributes.color.needsUpdate = true; }
    if (puppe?.pos) puppeZeichnen(dt);
  }
  const pV = new THREE.Vector3(), pQ = new THREE.Quaternion(), pQ2 = new THREE.Quaternion(), pE = new THREE.Euler();
  function puppeZeichnen(dt) {
    const p = puppe, k = p.kipp, kv = p.kippV;
    kv.addScaledVector(k, -60 * dt).multiplyScalar(Math.max(0, 1 - 5 * dt)); k.addScaledVector(kv, dt);   // Feder: wackelt aus
    const u = v2.copy(p.pos).normalize(), pr = pV.crossVectors(u, p.blick).normalize();
    const q = pQ.setFromRotationMatrix(mB.makeBasis(pr, u, p.blick));
    q.multiply(pQ2.setFromEuler(pE.set(-k.y, 0, -k.x)));
    p.wurzel.quaternion.copy(q); p.wurzel.position.copy(p.pos).sub(cam);
  }
  puppe && (puppe.quelle = () => (puppe.pos ? [{ id: 'puppe', art: 'puppe', x: puppe.pos.x + oben.x, y: puppe.pos.y + oben.y, z: puppe.pos.z + oben.z, r: 0.45,
    schade(n, o) {
      puppe.treffer++;
      const w = o.schwer ? 2 : 1; puppe.kippV.set((Math.random() - 0.5) * 2 * w, 3 * w);
      return { tot: false };
    } }] : []));
  if (puppe) quellen.add(puppe.quelle);

  dienste.kampf = {
    ziel(q) { quellen.add(q); return () => quellen.delete(q); },
    angriff,
    get info() { return { ausdauer: ausdauer.anteil, phase: nk.phase, blockt: nk.phase === 'block', rollt: nk.phase === 'ausweichen', schlaege: Z.schlaege, treffer: Z.treffer }; },
    get waffe() { return { id: waffeNow.id, name: waffeNow.name, schaden: waffeNow.schaden, reichweite: waffeNow.reichweite }; },
  };
  const unterTest = P.get('debug') || P.get('test');
  if (unterTest) globalThis.erdeKampf = { nk, ausdauer, info: () => dienste.kampf.info, angriff, schlag: () => { schlagDown(); schlagUp(); }, block: (an) => { S.wunsch = an; }, ausweichen, puppe };

  return {
    name: 'kampf',
    update,
    hud: () => (puppe?.pos ? `Puppe: ${puppe.treffer} Treffer` : ''),
    dispose() {
      for (const [z, t, f] of weg) z.removeEventListener(t, f);
      leiste.remove(); ring.remove(); randEl.remove(); css.remove(); welt.anker.remove(gruppe);
      bogen.geometry.dispose(); bogenMat.dispose(); fgeo.dispose(); funkenMat.dispose(); puppe?.dispose();
      if (dienste.kampf) delete dienste.kampf;
      if (globalThis.erdeKampf) delete globalThis.erdeKampf;
      nk.dispose();
    },
  };
}
