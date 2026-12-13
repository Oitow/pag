// P4 – Grobe Zerstörung im Bauwerk-Labor: Meteor (Knopf oder Tippen aufs Haus) → Treffer, Einsturz in Wellen, Trümmer, Staub.
// Vertrag: starteZerstoerung(ctx) → { update(dt), dispose() }. `&meteor=N` löst N Treffer sofort beim Start aus (für Bilder).
import { createZerstoerung } from '../../engine/gameplay/zerstoerung.js';
import { createTruemmer } from '../../engine/render/truemmer.js';
import { standardMaterial } from '../../engine/render/mesh-builder.js';
import { createKlang } from '../../engine/audio/klang.js';
import { createZauberFx } from '../../engine/render/zauber-fx.js';   // Meteor-Fall + Einschlag (Runde 13.12.)

const WELLE_ABSTAND = 0.2, RADIUS = 4.2, SCHADEN = 300, FLUG = 0.9;   // FLUG = Fallzeit des Meteor-Effekts (zauber-fx)

export function starteZerstoerung(ctx) {
  const { THREE, szene, kamera, renderer, plan, geb, q } = ctx;
  const logik = createZerstoerung({ plan });
  const material = standardMaterial();
  const truemmer = createTruemmer({ szene, material, max: 40, bodenHoehe: () => 0 });
  let klang = null;
  const ton = (name, staerke = 1) => { try { (klang ??= createKlang({ lautstaerke: 0.5 })).spiele(name, { staerke }); } catch { /* ohne Audio */ } };

  const wellen = [];      // { t, ids, von }
  const fluege = [];      // { nach, t } – Meteor im Flug (Bild macht zauber-fx)
  const puffs = [];       // { mesh, t, dauer, v }
  const kugelGeo = new THREE.IcosahedronGeometry(1, 1);
  let zaehler = 0;
  const fx = createZauberFx({ szene, seed: plan.seed });

  // Einschlagpunkte: zuerst Hausmitte auf Dachhöhe, danach rundherum (deterministisch)
  const hoehe = plan.sockel + plan.geschosse * 3 - 0.5, mx = 0, mz = 0;
  function naechsterPunkt() {
    const n = zaehler++, w = n * 2.4, r = n === 0 ? 0 : 2.2;
    return new THREE.Vector3(mx + Math.sin(w) * r, hoehe - (n % 2) * 1.5, mz + Math.cos(w) * r);
  }

  function puff(p, n, groesse, farbe) {
    for (let i = 0; i < n && puffs.length < 40; i++) {
      const a = i * 2.4 + puffs.length, m = new THREE.Mesh(kugelGeo, new THREE.MeshBasicMaterial({ color: farbe, transparent: true, opacity: 0.55, depthWrite: false }));
      m.position.set(p.x + Math.sin(a) * groesse * 0.6, p.y + (i % 3) * 0.4, p.z + Math.cos(a) * groesse * 0.6);
      m.scale.setScalar(groesse * 0.4);
      szene.add(m);
      puffs.push({ mesh: m, t: 0, dauer: 1.2 + (i % 4) * 0.3, g: groesse, v: new THREE.Vector3(Math.sin(a) * 1.2, 1.4 + (i % 3) * 0.4, Math.cos(a) * 1.2) });
    }
  }

  function einschlag(punkt, sofort = false) {
    const r = logik.trefferAn(punkt, RADIUS, SCHADEN, { art: 'meteor', mitte: id => geb.teilMitte(id) });
    ctx.treffer?.(punkt, RADIUS);                                    // andere Labor-Module (Requisiten) mitreagieren lassen
    puff(punkt, 7, 1.3, '#d8cdb8'); puff(punkt, 3, 0.9, '#ff9a3c');
    ton('explosion', 1.2);
    if (!r.wellen.length) return;
    r.wellen.forEach((ids, n) => {
      const w = { t: sofort ? 0 : n * WELLE_ABSTAND, ids, von: punkt };
      if (n === 0 || sofort) ausfuehren(w); else wellen.push(w);
    });
  }

  function ausfuehren({ ids, von }) {
    const sichtbar = new Set(geb.teilIds);
    const stuecke = [];
    for (const id of ids) if (sichtbar.has(id)) stuecke.push(...geb.bruchstuecke(id).slice(0, 4));   // VOR setzeKaputt holen
    geb.setzeKaputt(ids);
    truemmer.fuege(stuecke, { von, kraft: 6 });
    const c = ids.length ? geb.teilMitte(ids[0]) : null;
    puff(c ?? von, 2, 1.1, '#cfc4ae');
    ton('bersten', 0.8);
  }

  function meteor(punkt, sofort = false) {
    if (sofort) { fx.starte('einschlag', { nach: punkt, staerke: 1.3 }); return einschlag(punkt, true); }
    fx.starte('meteor', { nach: punkt, staerke: 1.3 });            // Effekt fällt FLUG s und schlägt selbst ein
    fluege.push({ nach: punkt, t: 0 });
    ton('zisch', 1);
  }

  // Tippen (kein Ziehen) auf das Haus → Meteor an der getroffenen Stelle
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  const el = renderer.domElement;
  const onDown = e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 400) { down = null; return; }
    down = null;
    const b = el.getBoundingClientRect();
    ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ndc, kamera);
    const t = ray.intersectObject(geb.gruppe, true)[0];
    if (t) meteor(t.point.clone());
  };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointerup', onUp);
  const knopf = ctx.knopf('☄ Meteor', () => meteor(naechsterPunkt()));

  let start = Math.max(0, Math.min(8, Math.trunc(+q.get('meteor')) || 0)), wartebilder = 3;

  return {
    update(dt) {
      dt = Math.min(dt, 0.05);
      if (start && --wartebilder <= 0) { for (; start > 0; start--) meteor(naechsterPunkt(), true); }
      for (let i = fluege.length - 1; i >= 0; i--) {
        const f = fluege[i]; f.t += dt;
        if (f.t >= FLUG) { fluege.splice(i, 1); einschlag(f.nach); }
      }
      for (let i = wellen.length - 1; i >= 0; i--) {
        const w = wellen[i]; w.t -= dt;
        if (w.t <= 0) { wellen.splice(i, 1); ausfuehren(w); }
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]; p.t += dt;
        const k = p.t / p.dauer;
        if (k >= 1) { p.mesh.removeFromParent(); p.mesh.material.dispose(); puffs.splice(i, 1); continue; }
        p.mesh.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - dt * 1.5);
        p.mesh.scale.setScalar(p.g * (0.4 + k * 0.9)); p.mesh.material.opacity = 0.55 * (1 - k);
      }
      truemmer.update(dt);
      fx.update(dt, { hoehePx: renderer.domElement.height });
      ctx.hud('zerstoerung', `${logik.kaputt.length} Teile kaputt · ${truemmer.aktiv}/${truemmer.anzahl} Trümmer`);
    },
    dispose() {
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointerup', onUp);
      knopf?.remove(); truemmer.dispose(); klang?.dispose?.();
      for (const p of puffs) { p.mesh.removeFromParent(); p.mesh.material.dispose(); }
      fx.dispose();
      kugelGeo.dispose(); material.dispose?.(); logik.dispose();
    },
  };
}
