// Einsturz (für bauen.js): Bauteile ohne Halt fallen sichtbar (starr, leicht kippend) und zerbrechen beim Aufschlag in Trümmer
// über welt.dienste.physik: Bretter (aufhebbar → Holz), Steine (aufhebbar), Späne (vergehen) – Menge: truemmer() in bauen-regeln.js.
// Kein eigener Spielstand: die Teile sind schon aus dem Platz entfernt, die Trümmer speichert lose-dinge.js.
import { truemmer, huelle, oberflaeche } from './bauen-regeln.js';
import { bauteilGeometrie } from './bauteile.js';
import { standardMaterial } from '../../../engine/render/mesh-builder.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';

const G = 9.81, MAX_ZEIT = 4;

/** absolut(pl, x, y, z, out) = Platz-Koordinaten → Weltpunkt (aus bauen.js). */
export function createEinsturz(welt, { absolut }) {
  const { THREE, anker } = welt;
  const fallend = [];
  const zufall = rng(hashSeed('einsturz', welt.seed));
  const Y = new THREE.Vector3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), p = new THREE.Vector3();

  /** Teile (Platz-Koordinaten) fallen lassen; rest = was stehen bleibt (darauf schlagen sie auf). */
  function starte(pl, teile, rest) {
    for (const t of teile) {
      const m = new THREE.Mesh(bauteilGeometrie(t.art).geo, standardMaterial());
      m.castShadow = true; m.receiveShadow = true;
      anker.add(m); welt.bewegt?.(m);
      const h = huelle(t);
      fallend.push({ pl, t, m, y: t.y, v: 0, winkel: 0, w: (0.4 + zufall() * 0.8) * (zufall() < 0.5 ? -1 : 1), zeit: zufall() * -0.15,
        achse: new THREE.Vector3(zufall() - 0.5, 0, zufall() - 0.5).normalize(), unten: h[2] - t.y, mitte: (h[2] + h[3]) / 2 - t.y, rest });
      stelle(fallend[fallend.length - 1]);
    }
  }
  function stelle(f) {
    absolut(f.pl, f.t.x, f.y, f.t.z, f.m.position);
    qa.setFromAxisAngle(f.achse, f.winkel); qb.setFromAxisAngle(Y, f.t.rot * Math.PI / 2);
    f.m.quaternion.copy(f.pl.gruppe.quaternion).multiply(qa).multiply(qb);
  }
  // Aufschlag: Trümmer an der Stelle des Teils in die Physik (Nahwelt-Meter), Teil weg
  function zerbrich(f) {
    anker.remove(f.m);
    const phys = welt.dienste.physik, nah = welt.nahwelt;
    if (!phys || !nah) return;
    const h = huelle({ ...f.t, y: f.y }), tr = truemmer(f.t.art);
    const wirf = (art, n) => {
      for (let i = 0; i < n; i++) {
        const u = h[0] + (h[1] - h[0]) * zufall(), w = h[4] + (h[5] - h[4]) * zufall(), y = Math.max(h[2] + 0.3, h[2] + (h[3] - h[2]) * zufall() * 0.5);
        absolut(f.pl, u, y, w, p);
        const l = nah.zuLokal(p.x, p.y, p.z);
        phys.brocken(l, { x: (zufall() - 0.5) * 3, y: 1 + zufall() * 2.5, z: (zufall() - 0.5) * 3 }, { art, vergeht: 4 + zufall() * 3 });
      }
    };
    wirf('brett', tr.bretter); wirf('stein', tr.steine); wirf('span', tr.spaene);
    absolut(f.pl, f.t.x, f.y, f.t.z, p);
    const l = nah.zuLokal(p.x, p.y, p.z);
    phys.weckeUmkreis?.(l.x, l.z, 4);
  }

  function update(dt) {
    for (let i = fallend.length - 1; i >= 0; i--) {
      const f = fallend[i];
      f.zeit += dt;
      if (f.zeit < 0) continue;   // leicht versetzt: nicht alles im selben Bild
      f.v += G * dt; f.y -= f.v * dt; f.winkel += f.w * dt * (1 + f.v * 0.25);
      // Boden darunter: Gelände oder stehengebliebene begehbare Teile (Fundament, Boden)
      const b = Math.max(f.pl.boden(f.t.x, f.t.z), oberflaeche(f.rest, f.t.x, f.t.z, f.y + f.unten + 0.3) ?? -Infinity);
      if (f.y + f.unten <= b || f.zeit > MAX_ZEIT) { f.y = Math.max(f.y, b - f.unten); zerbrich(f); fallend.splice(i, 1); continue; }
      stelle(f);
    }
  }
  return {
    starte, update,
    get anzahl() { return fallend.length; },
    dispose() { for (const f of fallend) anker.remove(f.m); fallend.length = 0; },
  };
}
