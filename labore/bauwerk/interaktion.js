// P5 – Requisiten & Interaktion im Bauwerk-Labor. Vertrag: starteInteraktion(ctx) → { update(dt), dispose() } (+ ziele, benutze für Tests).
// Requisiten-Meshes hängen als Kind von ctx.geb.geschosse[anker.g] (blenden mit dem Geschoss aus); Kollision in Weltlage.
// Benutzen: Knopf oder Taste E → nächstes Ziel ≤ 1.6 m. &nacht=1 dunkelt die Szene ab (Knopf „Nacht“ schaltet um).
import { createRequisit, createTuerBlatt } from '../../engine/models/bau/requisiten.js';
import { createTueren } from '../../engine/gameplay/tueren.js';
import { wuerfle, beschreibe } from '../../engine/gameplay/beute.js';
import { standardMaterial } from '../../engine/render/mesh-builder.js';
import { dreheLokal } from '../../engine/render/bau-instanzen.js';

const REICHWEITE = 1.6, MAX_LICHTER = 4;
const FASS_BEUTE = { gold: [0, 6], gewichtMat: 0.35, material: [['rattenfell', 1, [1, 1]]], traenke: [['heiltrank', 1]], tr: 0.25, ausruestung: 0 };

export function starteInteraktion(ctx) {
  const { THREE, szene, kollision, plan, geb, figur } = ctx;
  const mat = standardMaterial(), leuchtMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const tueren = createTueren({ welt: kollision });
  const ziele = [], aufraeumen = [], teile = [], beutel = new Map(), meldungen = new Map();
  const tuerBlatt = createTuerBlatt({ seed: plan.seed, stil: plan.stil });
  let nacht = ctx.q.get('nacht') === '1', zeit = 0, naechstes = null;

  const meldung = (schluessel, text, sek = 4) => { meldungen.set(schluessel, sek); ctx.hud(schluessel, text); };
  const beuteText = (liste) => liste.map(e => `${e.anzahl > 1 ? e.anzahl + '× ' : ''}${beschreibe(e.id, e.daten).name}`).join(', ');
  function nimm(liste) {
    for (const e of liste) { const n = beschreibe(e.id, e.daten).name; beutel.set(n, (beutel.get(n) ?? 0) + e.anzahl); }
    ctx.hud('beutel', 'Beutel: ' + ([...beutel].map(([n, a]) => `${a}× ${n}`).join(', ') || 'leer'));
  }
  const gruppe = (a, g) => { const m = new THREE.Group(); m.position.set(a.lokal.x, a.lokal.y, a.lokal.z); m.rotation.y = a.lokal.winkel; geb.geschosse[g].add(m); return m; };
  const mesh = (geometrie, material = mat) => { const m = new THREE.Mesh(geometrie, material); m.castShadow = m.receiveShadow = true; return m; };
  const weltPunkt = (a, x, z) => { const o = dreheLokal(a.welt.winkel, x, z); return { x: a.welt.x + o.x, z: a.welt.z + o.z }; };

  // ---- Lichter (höchstens 4 Punktlichter, ohne Schatten, werden den nächsten brennenden Quellen zugeteilt)
  const lichter = Array.from({ length: MAX_LICHTER }, () => { const l = new THREE.PointLight('#ffc070', 0, 11, 2); l.userData.pool = true; szene.add(l); return l; });
  const quellen = [];
  function lichtZuteilen() {
    const p = figur.zustand.pos, an = quellen.filter(q => q.an && Math.abs(q.y - p.y) < 3.5);
    an.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    lichter.forEach((l, i) => {
      const q = an[i];
      if (!q) { l.intensity = 0; return; }
      l.color.set(q.farbe); l.position.set(q.x, q.y, q.z);
      l.intensity = q.staerke * 16 * (q.flackert ? 1 + 0.1 * Math.sin(zeit * 17 + q.x) + 0.06 * Math.sin(zeit * 41) : 1);
    });
  }

  // ---- Requisiten
  const art = (a) => ({
    truhe: () => truhe, fass: () => zerschlagbar, kiste: () => zerschlagbar, bett: () => bett, kamin: () => lampe, laterne: () => lampe,
  })[a.art]?.() ?? null;
  function setze(a, id) {
    const r = createRequisit({ art: a.art, seed: plan.seed * 131 + a.teilId, stil: plan.stil, variante: a.teilId % 3 });
    teile.push(r);
    const g = gruppe(a, a.g);
    g.add(mesh(r.geometrie));
    const leuchtM = r.leucht ? new THREE.Mesh(r.leucht, leuchtMat) : null;
    if (leuchtM) g.add(leuchtM);
    const koerper = r.kollision.map(k => {
      const o = dreheLokal(a.welt.winkel, k.x ?? 0, k.z ?? 0);
      return kollision.fuege({ ...k, x: a.welt.x + o.x, z: a.welt.z + o.z, winkel: (k.winkel ?? 0) + a.welt.winkel, y0: a.welt.y + (k.y0 ?? 0),
        daten: { gebaeude: plan.art, scheibe: a.g, seite: 'innen', requisit: id } });
    });
    const ia = r.anker.interaktion;
    if (!ia) return;
    const p = weltPunkt(a, ia.x, ia.z), z = { id, art: a.art, x: p.x, y: a.welt.y + ia.y, z: p.z, text: ia.text, ia, g };
    ziele.push(z);
    art(a)?.(z, a, r, g, koerper, leuchtM);
  }
  function truhe(z, a, r, g) {
    const deckel = new THREE.Group(); deckel.position.set(r.deckel.pivot.x, r.deckel.pivot.y, r.deckel.pivot.z);
    deckel.add(mesh(r.deckel.geometrie)); g.add(deckel);
    let offen = false, winkel = 0, inhalt = wuerfle('kiste', { seed: plan.seed * 977 + a.teilId });
    z.text = 'Truhe öffnen';
    z.benutze = () => {
      offen = !offen; z.text = offen ? 'Truhe schließen' : 'Truhe öffnen';
      if (!offen) return;
      if (inhalt.length) { meldung('beute', 'Truhe: ' + beuteText(inhalt), 7); nimm(inhalt); inhalt = []; } else meldung('beute', 'Die Truhe ist leer.');
    };
    z.offen = () => offen;
    aufraeumen.push((dt) => { winkel += ((offen ? -1.75 : 0) - winkel) * Math.min(1, dt * 8); deckel.rotation.x = winkel; });
  }
  function zerschlagbar(z, a, r, g, koerper) {
    const tabelle = a.art === 'kiste' ? 'kiste' : FASS_BEUTE;
    z.benutze = () => {
      const beute = wuerfle(tabelle, { seed: plan.seed * 313 + a.teilId });
      meldung('beute', (a.art === 'kiste' ? 'Kiste: ' : 'Fass: ') + (beute.length ? beuteText(beute) : 'leer'), 6);
      nimm(beute);
      for (const k of koerper) kollision.entferne(k);
      g.parent.remove(g); ziele.splice(ziele.indexOf(z), 1);
      const scherben = r.bruchstuecke.map(geo => {
        const m = mesh(geo), v = { x: (Math.random() - 0.5) * 3, y: 2 + Math.random() * 2, z: (Math.random() - 0.5) * 3 };
        m.position.copy(g.getWorldPosition(new THREE.Vector3())); m.rotation.y = a.welt.winkel; szene.add(m); return { m, v, t: 0, w: v.x };
      });
      aufraeumen.push(function scherbenFlug(dt) {
        for (const s of scherben) {
          s.t += dt; s.v.y -= 9 * dt; s.m.position.x += s.v.x * dt; s.m.position.z += s.v.z * dt;
          s.m.position.y = Math.max(a.welt.y - 0.05, s.m.position.y + s.v.y * dt);
          s.m.rotation.x += s.w * dt; s.m.rotation.z += s.w * dt * 0.7;
          s.m.scale.setScalar(Math.max(0.01, Math.min(1, 1.6 - s.t)));
        }
        if (scherben[0]?.t > 1.6) { for (const s of scherben) szene.remove(s.m); aufraeumen.splice(aufraeumen.indexOf(scherbenFlug), 1); }
      });
    };
  }
  function bett(z) {
    z.benutze = () => {
      try { localStorage.setItem('pag-bauwerk-stand', JSON.stringify({ ort: plan.art, seed: plan.seed, pos: figur.zustand.pos })); } catch { /* ohne Speicher weiter */ }
      meldung('bett', 'Gespeichert ✓', 3);
    };
  }
  function lampe(z, a, r, g, koerper, leuchtM) {
    const l = r.anker.licht[0], p = weltPunkt(a, l.x, l.z), q = { x: p.x, y: a.welt.y + l.y, z: p.z, farbe: l.farbe, staerke: l.staerke, an: false, flackert: a.art === 'kamin' };
    quellen.push(q);
    const setzeAn = (an) => { q.an = an; leuchtM.visible = an; z.text = (a.art === 'kamin' ? 'Feuer ' : 'Laterne ') + (an ? 'löschen' : 'anzünden'); };
    z.benutze = () => setzeAn(!q.an); z.an = () => q.an; setzeAn(nacht || a.art === 'kamin');
  }
  const texte = { theke: () => meldung('text', 'Wirt: „Heute leider geschlossen.“'), waffenstaender: () => meldung('text', 'Speere und ein Rundschild – nichts zum Mitnehmen.') };

  for (const a of geb.anker.filter(x => x.typ === 'requisit')) setze(a, 'r' + a.teilId);
  for (const z of ziele) if (!z.benutze && texte[z.art]) z.benutze = texte[z.art];

  // ---- Türen
  for (const a of geb.anker.filter(x => x.typ === 'tuer')) {
    const id = 'tuer' + a.teilId, t = tueren.neu(id, { x: a.welt.x, z: a.welt.z, y: a.welt.y, winkel: a.welt.winkel, breite: a.breite, hoehe: a.hoehe,
      dicke: 0.1, angel: 'links', offen: plan.art === 'ruine', name: 'Tür', autoZu: 0 });
    const angel = new THREE.Group(), w = a.lokal.winkel;
    angel.position.set(a.lokal.x - Math.cos(w) * a.breite / 2, a.lokal.y, a.lokal.z + Math.sin(w) * a.breite / 2);
    angel.add(mesh(tuerBlatt.geometrie)); geb.geschosse[a.g].add(angel);
    aufraeumen.push(() => { angel.rotation.y = w + t.drehung; });
    ziele.push({ id, art: 'tuer', x: a.welt.x, y: a.welt.y + 1, z: a.welt.z, text: t.offen ? 'Tür schließen' : 'Tür öffnen', tuer: t,
      benutze() {
        const e = tueren.schalte(id, { x: figur.zustand.pos.x, z: figur.zustand.pos.z });
        if (!e.ok) meldung('text', e.grund === 'blockiert' ? 'Etwas steht im Weg.' : 'Die Tür klemmt.');
        this.text = t.offen ? 'Tür schließen' : 'Tür öffnen';
      } });
  }

  // ---- Nacht
  const orig = new Map(), hell = szene.background.clone(), nebel = szene.fog?.color.clone();
  szene.traverse(o => { if (o.isLight && !o.userData.pool) orig.set(o, o.intensity); });
  function setzeNacht(an) {
    nacht = an;
    for (const [l, i] of orig) l.intensity = an ? i * 0.07 : i;
    szene.background.copy(an ? new THREE.Color('#080d16') : hell); if (szene.fog) szene.fog.color.copy(an ? new THREE.Color('#080d16') : nebel);
    ctx.renderer.toneMappingExposure = an ? 1.6 : 1.2;
  }
  if (nacht) { setzeNacht(true); for (const z of ziele) if (z.art === 'laterne' && !z.an?.()) z.benutze(); }
  const nachtKnopf = ctx.knopf('Nacht', () => { setzeNacht(!nacht); });

  // ---- Benutzen
  const knopf = ctx.knopf('Benutzen', () => benutze());
  function benutze(z = naechstes) { if (!z) return false; z.benutze?.(); naechstesText(z); return true; }
  const naechstesText = (z) => { knopf.textContent = 'Benutzen: ' + z.text; };
  const taste = (e) => { if ((e.key === 'e' || e.key === 'E') && !/SELECT|INPUT|TEXTAREA/.test(e.target?.tagName ?? '')) benutze(); };
  window.addEventListener('keydown', taste);

  return {
    ziele, tueren, get nacht() { return nacht; }, setzeNacht, benutze, get naechstes() { return naechstes; },
    /** Einschlag (P4): Fässer und Kisten im Radius zerplatzen mit Beute. */
    treffer(punkt, radius) {
      for (const z of ziele.filter(z => (z.art === 'fass' || z.art === 'kiste') && Math.hypot(z.x - punkt.x, z.y - punkt.y, z.z - punkt.z) < radius)) z.benutze();
    },
    update(dt) {
      zeit += dt;
      tueren.update(dt);
      for (const f of [...aufraeumen]) f(dt);
      for (const [k, s] of meldungen) { if (s - dt <= 0) { meldungen.delete(k); ctx.hud(k, ''); } else meldungen.set(k, s - dt); }
      const p = figur.zustand.pos;
      let best = null, bd = REICHWEITE;
      for (const z of ziele) {
        const d = Math.hypot(z.x - p.x, z.z - p.z);
        if (d < bd && p.y - z.y < 1.2 && z.y - p.y < 2.2) { bd = d; best = z; }
      }
      naechstes = best;
      knopf.textContent = best ? 'Benutzen: ' + best.text : 'Benutzen';
      knopf.style.opacity = best ? '1' : '0.55';
      ctx.hud('benutzen', best ? 'E: ' + best.text : '');
      lichtZuteilen();
    },
    dispose() {
      window.removeEventListener('keydown', taste); knopf.remove(); nachtKnopf.remove();
      for (const l of lichter) { szene.remove(l); l.dispose?.(); }
      for (const t of teile) t.dispose();
      tuerBlatt.dispose(); tueren.dispose(); leuchtMat.dispose();
    },
  };
}
