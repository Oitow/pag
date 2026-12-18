// Ziele der Zauberwerkstatt nach der Ziel-Schnittstelle (docs/plaene/SCHWARM-1812.md): Strohpuppen, Holzkisten, Steinblock.
// Jedes Ziel meldet Kapseln mit Material; treffer(e) zieht Leben ab. Kisten und Puppen werden von Impulsen (Luft, Erde) geschoben,
// rutschen auf Eis, brennende Puppen zünden das Gras unter sich an. Zerstört → Splitter, nach einer Weile wieder da.
import * as THREE from 'three';

const ART = {
  puppe: { leben: 40, masse: 25, reibung: 6, kippt: true },
  kiste: { leben: 70, masse: 40, reibung: 5 },
  stein: { leben: 400, masse: Infinity, reibung: 99 },
};
const lambert = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

function baue(art) {
  const g = new THREE.Group(), teile = [];
  const m = (geo, farbe, y, x = 0, z = 0) => { const o = new THREE.Mesh(geo, lambert(farbe)); o.position.set(x, y, z); g.add(o); teile.push(o); return o; };
  if (art === 'puppe') {
    m(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 5), 0x6b4a2a, 0.45);
    m(new THREE.CylinderGeometry(0.26, 0.3, 0.85, 7), 0xd8b85a, 1.15);
    m(new THREE.SphereGeometry(0.2, 7, 5), 0xe0c670, 1.78);
    m(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 4).rotateZ(Math.PI / 2), 0xc8a848, 1.35);
  } else if (art === 'kiste') {
    m(new THREE.BoxGeometry(0.8, 0.8, 0.8), 0x8a5a2e, 0.4);
    m(new THREE.BoxGeometry(0.84, 0.1, 0.84), 0x5a3a1c, 0.75);
    m(new THREE.BoxGeometry(0.84, 0.1, 0.84), 0x5a3a1c, 0.05);
  } else {
    const geo = new THREE.DodecahedronGeometry(0.85, 0); geo.scale(1, 0.85, 1);
    m(geo, 0x7c7f83, 0.62);
  }
  return { g, teile };
}

function kapselnVon(art, p) {
  const P = (dx, dy, dz) => ({ x: p.x + dx, y: p.y + dy, z: p.z + dz });
  if (art === 'puppe') return [
    { a: P(0, 0.8, 0), b: P(0, 1.5, 0), r: 0.3, teil: 'rumpf', material: 'stroh' },
    { a: P(0, 1.78, 0), b: P(0, 1.78, 0), r: 0.22, teil: 'kopf', material: 'stroh' },
    { a: P(0, 0, 0), b: P(0, 0.7, 0), r: 0.08, teil: 'pfahl', material: 'holz' },
  ];
  if (art === 'kiste') return [{ a: P(-0.15, 0.4, 0), b: P(0.15, 0.4, 0), r: 0.43, teil: 'kiste', material: 'holz' }];
  return [{ a: P(0, 0.6, 0), b: P(0, 0.6, 0), r: 0.8, teil: 'block', material: 'stein' }];
}

export function createZiele(szene, sim, liste, { beiZerstoert = () => {} } = {}) {
  const alle = liste.map(([art, x, z], k) => {
    const { g, teile } = baue(art);
    szene.add(g);
    const z0 = { id: `${art}-${k}`, art, start: { x, z }, pos: { x, y: sim.festHoehe(x, z), z }, vel: { x: 0, z: 0 }, kipp: 0, kippV: 0,
      leben: ART[art].leben, g, teile, farben: teile.map((t) => t.material.color.clone()), blitz: 0, blitzFarbe: new THREE.Color(), weg: 0, brennTakt: 0, kapseln: [] };
    z0.treffer = (e) => {
      if (z0.weg > 0) return;
      z0.leben -= e.schaden;
      z0.blitz = 0.15; z0.blitzFarbe.setHex({ feuer: 0xff8a3a, frost: 0xbfefff, wasser: 0x6ab0ff, erde: 0xc09060, luft: 0xffffff }[e.element] || 0xffffff);
      if (e.wucht > 0 && e.richtung && ART[art].masse < Infinity) { z0.vel.x += e.richtung.x * e.wucht * 25 / ART[art].masse; z0.vel.z += e.richtung.z * e.wucht * 25 / ART[art].masse; }
      if (z0.leben <= 0) { z0.weg = 7; g.visible = false; beiZerstoert(z0, e); }
    };
    z0.kapseln = kapselnVon(art, z0.pos);
    return z0;
  });

  const farbe = new THREE.Color();
  function update(dt, er) {
    for (const s of sim.impulse) for (const z of alle) {            // Luft-/Erd-Stöße schieben
      if (z.weg > 0 || ART[z.art].masse === Infinity) continue;
      const dx = z.pos.x - s.x, dz = z.pos.z - s.z, d = Math.hypot(dx, dz);
      if (d > s.r) continue;
      const k = (s.kraft * (1 - d / s.r) * 30) / ART[z.art].masse;
      z.vel.x += (dx / (d || 1)) * k; z.vel.z += (dz / (d || 1)) * k;
      if (ART[z.art].kippt) z.kippV += k * 0.6;
    }
    sim.impulse.length = 0;
    for (const z of alle) {
      if (z.weg > 0) {
        if ((z.weg -= dt) <= 0) {
          Object.assign(z, { leben: ART[z.art].leben, kipp: 0, kippV: 0 }); z.pos.x = z.start.x; z.pos.z = z.start.z; z.vel.x = z.vel.z = 0;
          z.g.visible = true; er.vergiss(z.id);
        }
        continue;
      }
      const eis = sim.eisAn(z.pos.x, z.pos.z) > 0.02, reib = eis ? 0.4 : ART[z.art].reibung;
      z.pos.x = Math.max(-13, Math.min(13, z.pos.x + z.vel.x * dt)); z.pos.z = Math.max(-13, Math.min(13, z.pos.z + z.vel.z * dt));
      const v = Math.hypot(z.vel.x, z.vel.z), nv = Math.max(0, v - reib * dt);
      if (v > 0) { z.vel.x *= nv / v; z.vel.z *= nv / v; }
      z.pos.y += (sim.festHoehe(z.pos.x, z.pos.z) - z.pos.y) * Math.min(1, dt * 10);
      if (ART[z.art].kippt) { z.kippV += (-z.kipp * 30 - z.kippV * 4) * dt; z.kipp += z.kippV * dt; }
      z.g.position.set(z.pos.x, z.pos.y, z.pos.z);
      z.g.rotation.z = z.kipp * 0.5;
      z.kapseln = kapselnVon(z.art, z.pos);
      // Zustände: brennt (Gras darunter fängt), nass, gefroren; Boden brennt → Ziel fängt
      if (sim.brenntAn(z.pos.x, z.pos.z) && z.art !== 'stein') er.setze(z.id, 'brennend', 2);
      const brennt = er.hat(z.id, 'brennend'), gefroren = er.hat(z.id, 'gefroren'), nass = er.hat(z.id, 'nass');
      if (brennt && (z.brennTakt -= dt) <= 0) { z.brennTakt = 0.8; sim.entzuenden(z.pos.x, z.pos.z, 0.6); }
      const schaden = 1 - Math.max(0, z.leben) / ART[z.art].leben;
      z.blitz = Math.max(0, z.blitz - dt);
      z.teile.forEach((t, i) => {
        farbe.copy(z.farben[i]).lerp(new THREE.Color(0x2a2218), schaden * 0.6);
        if (nass) farbe.multiplyScalar(0.7);
        if (gefroren) farbe.lerp(new THREE.Color(0xcfefff), 0.65);
        if (z.blitz > 0) farbe.lerp(z.blitzFarbe, 0.7);
        t.material.color.copy(farbe);
        t.material.emissive?.setHex(brennt ? 0x4a1800 : 0x000000);
      });
    }
  }
  return {
    alle,
    get aktive() { return alle.filter((z) => z.weg <= 0); },
    update,
    brennende: (er) => alle.filter((z) => z.weg <= 0 && er.hat(z.id, 'brennend')),
  };
}
