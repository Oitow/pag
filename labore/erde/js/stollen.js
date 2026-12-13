// Stollen im Höhenfeld-Modus – Hauptthread: Würfel laden/entladen, Meshes, Mundlöcher für den Bodenshader, Kollision, Zielen.
// Form + Netzbau: stollen-form.js (Worker). Vertrag wie voxel-erde.js (fest/boden/schiebe/strahl/update/uniforms), damit planet.js
// beide gleich behandeln kann. Plan: docs/plaene/ERDE-FUNDAMENT.md §0.
import { createStollenForm, baueStollenChunk, chunkUrsprung, kapselZahlen, CHUNK, STOLLEN_R, BODEN_UNTER_ACHSE } from './stollen-form.js?v=20261212-s2';
import { createStollenRaum } from './stollen-raum.js';
import { hoehleInZelle, zellenUm } from './hoehlen.js';

export const MUND_MAX = 8;            // so viele Kapseln am Mundloch schneidet der Bodenshader höchstens aus (je Pixel eine Schleife)
const LADEN = 150, ENTLADEN = 200;    // m: Würfel um die Kamera
const MUND_WEIT = 200;                // m: weiter weg zählt kein Mundloch mehr (Würfel sind dort eh entladen)
const KOERPER = 0.3;                  // m: Abstand des Körpers zu Wänden

/** Bodenshader: Höhenfeld im Hohlraum wegwerfen (p = Lage relativ zur Kamera). */
export const STOLLEN_GLSL = `uniform vec4 uStA[${MUND_MAX}]; uniform vec4 uStB[${MUND_MAX}]; uniform vec4 uStE[${MUND_MAX}]; uniform int uStN; uniform vec4 uStK;
varying vec3 vRelW;
bool imLoch(vec3 p) {
  vec3 k = p - uStK.xyz;
  if (uStN == 0 || dot(k, k) > uStK.w) return false;   // eine Kugel um alle Mundlöcher: fast jedes Pixel ist sofort fertig
  for (int i = 0; i < ${MUND_MAX}; i++) {
    if (i >= uStN) break;
    if (dot(p, uStE[i].xyz) < uStE[i].w) continue;   // unter dem flachen Stollenboden
    vec3 a = uStA[i].xyz, ab = uStB[i].xyz - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
    vec3 q = p - a - ab * t;
    if (dot(q, q) < uStA[i].w) return true;
  }
  return false;
}
`;

/**
 * THREE, planet (createPlanetHoehe mit Feld), gruppe (Object3D), material (Bodenmaterial mit VOXEL + Attribut ueber),
 * auge (m), sende(job) → false ohne Worker, zustand = gespeicherte Kapseln.
 * hoehlen: natürliche Höhlen aus dem seed um die Kamera (hoehlen.js); beiHoehle(h) = neue Höhle (Gelände darüber fein machen).
 */
export function createStollen({ THREE, planet, gruppe, material, auge = 1.7, sende = () => false, zustand = null, hoehlen = false, seed = 1, beiHoehle = () => {} }) {
  const R = planet.radius, form = createStollenForm({ zustand });
  const chunks = new Map();     // key → { laeuft, alt, mesh, urs }
  const warte = [];
  const mund = new Set();       // Kapseln, die durchs Gelände stoßen
  const U = { A: [], B: [], E: [] }, n = { value: 0 };
  for (let i = 0; i < MUND_MAX; i++) { U.A.push(new THREE.Vector4()); U.B.push(new THREE.Vector4()); U.E.push(new THREE.Vector4()); }
  const kugel = new THREE.Vector4();
  const uniforms = { uStA: { value: U.A }, uStB: { value: U.B }, uStE: { value: U.E }, uStN: n, uStK: { value: kugel } };
  const cam = new THREE.Vector3(), t = new THREE.Vector3(), g = new THREE.Vector3(), q = new THREE.Vector3();
  const raum = createStollenRaum(), eingaenge = createStollenRaum();
  function vormerken(keys) {
    for (const key of keys) {
      const o = chunkUrsprung(key);
      raum.merke(o[0]+CHUNK/2, o[1]+CHUNK/2, o[2]+CHUNK/2, key);
      const c = chunks.get(key);
      if (c) c.alt = true;
    }
  }
  function oeffne(k) {
    mund.add(k);
    eingaenge.merke((k.a[0]+k.b[0])/2, (k.a[1]+k.b[1])/2, (k.a[2]+k.b[2])/2, k);
  }
  vormerken(form.chunks());
  let keysV = -1, version = 0, mundV = 0, tick = 0, gewaehlt = [];
  const mitMesh = new Set();   // Würfel mit Mesh (je Bild an die Kamera rücken)
  const zellen = new Map(), zellenWarte = [];   // Höhlen: Zelle → Höhle | null; noch zu prüfende Zellen
  let zellenT = 0;

  const H = (x, y, z) => { const l = Math.hypot(x, y, z); return planet.probe(x / l, y / l, z / l, 0.5).h; };
  const unterGelaende = (x, y, z) => Math.hypot(x, y, z) - R < H(x, y, z);

  /** Stößt Kapsel k durchs Gelände? Proben oben und an den Seiten entlang der Achse. */
  function istMund(k) {
    const al = Math.sqrt(k.L2) || 1, ax = k.ab.map((v) => v / al);
    const s = [k.n[1] * ax[2] - k.n[2] * ax[1], k.n[2] * ax[0] - k.n[0] * ax[2], k.n[0] * ax[1] - k.n[1] * ax[0]];
    for (let i = 0; i <= 4; i++) {
      const c = [0, 1, 2].map((j) => k.a[j] + k.ab[j] * (i / 4));
      for (const [o, w] of [[k.n, 1], [s, 0.92], [s, -0.92], [k.n, -0.6]]) {
        const p = c.map((v, j) => v + o[j] * k.r * w);
        if (!unterGelaende(p[0], p[1], p[2])) return true;
      }
    }
    return false;
  }
  form.kapseln.forEach((k) => { if (istMund(k)) oeffne(k); });

  function auftrag(key, c) {
    c.laeuft = true; c.alt = false;
    const c0 = c.mitte, m = [];
    for (const k of mund) if (Math.hypot(k.a[0] - c0[0], k.a[1] - c0[1], k.a[2] - c0[2]) < 60) m.push(kapselZahlen(k));
    const job = { art: 'stollen', key, k: form.imChunk(key).map(kapselZahlen), m, v: form.version };
    if (!sende(job)) warte.push(job);
  }
  function fertig(r) {
    const c = chunks.get(r.key);
    if (!c) return;
    c.laeuft = false;
    c.v = r.v ?? 0;
    if (c.mesh) { gruppe.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; mitMesh.delete(c); }
    if (r.index.length) {
      const geo = new THREE.BufferGeometry(), nv = r.pos.length / 3;
      geo.setAttribute('position', new THREE.BufferAttribute(r.pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(r.nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(r.col, 3, true));
      geo.setAttribute('land', new THREE.BufferAttribute(r.col, 3, true));
      geo.setAttribute('nass', new THREE.BufferAttribute(new Uint8Array(nv), 1, true));
      geo.setAttribute('ueber', new THREE.BufferAttribute(r.ueber, 1));
      geo.setIndex(new THREE.BufferAttribute(r.index, 1));
      geo.computeBoundingSphere();
      c.mesh = new THREE.Mesh(geo, material);
      c.mesh.receiveShadow = true;   // wirft keinen Schatten: Teile über dem Gelände sind unsichtbar
      c.mesh.position.set(c.urs[0] - cam.x, c.urs[1] - cam.y, c.urs[2] - cam.z);
      gruppe.add(c.mesh);
      mitMesh.add(c);
    }
    tick = 0;   // gleich neu auswählen: das Mundloch darf jetzt vielleicht auf
    version++;
  }

  /** Höhlen um die Kamera (nur nah am Boden): alle ~0,5 s Zellen ringsum vormerken, je Bild höchstens eine prüfen. */
  function hoehlenSuchen() {
    const l = cam.length(), ux = cam.x / l, uy = cam.y / l, uz = cam.z / l;
    if (l - R > 3000) return;
    if (++zellenT % 30 === 1) for (const z of zellenUm(ux, uy, uz, 1)) { const k = `${z.f}:${z.i}:${z.j}`; if (!zellen.has(k)) { zellen.set(k, undefined); zellenWarte.push(z); } }
    const z = zellenWarte.shift();
    if (!z) return;
    const key = `${z.f}:${z.i}:${z.j}`;
    if (!sende({ art: 'hoehle', key, seed, f: z.f, i: z.i, j: z.j })) hoehleFertig(key, hoehleInZelle(planet, seed, z.f, z.i, z.j));
  }
  /** Ergebnis einer Zellen-Suche (Worker oder hier) übernehmen. */
  function hoehleFertig(key, h) {
    if (zellen.get(key)) return;   // schon da (z. B. per Sprungmarke gesucht)
    zellen.set(key, h);
    if (!h) return;
    if (!h.kapseln.length) return;
    vormerken(form.natur(h.kapseln));
    for (const k of form.kapseln.slice(-h.kapseln.length)) if (istMund(k)) oeffne(k);
    beiHoehle(h);
    version++;
  }
  /** Fertige Mundloch-Kapseln bis weit m um p → [{ p: {x,y,z} Mitte, r: Umkreis }] (Natur darüber wegräumen) */
  function muenderNah(p, weit) {
    const raus = [];
    for (const k of eingaenge.nah(p.x,p.y,p.z,weit)) {
      if (!mund.has(k)) continue;
      const m = { x: (k.a[0] + k.b[0]) / 2, y: (k.a[1] + k.b[1]) / 2, z: (k.a[2] + k.b[2]) / 2 };
      if (Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < weit && k.keys.every((key) => (chunks.get(key)?.v ?? -1) >= k.v)) raus.push({ p: m, r: Math.sqrt(k.L2) / 2 + k.r + 0.5 });
    }
    return raus;
  }
  /** Nächste bekannte Höhle (Eingang, Blick) zu p, oder null. */
  function naechsteHoehle(p) {
    let best = null, d = Infinity;
    for (const h of zellen.values()) if (h) { const e = Math.hypot(h.eingang[0] - p.x, h.eingang[1] - p.y, h.eingang[2] - p.z); if (e < d) { d = e; best = h; } }
    return best;
  }
  /** Höhlen in den Zellen um Richtung d sofort suchen (Sprungmarke). → nächste Höhle oder null */
  function hoehleBei(d, ring = 2) {
    for (const z of zellenUm(d[0], d[1], d[2], ring)) {
      const key = `${z.f}:${z.i}:${z.j}`;
      if (zellen.get(key) !== undefined) continue;   // schon gesucht (Höhle oder null)
      zellen.set(key, undefined);   // nicht doppelt: ein Worker-Ergebnis für diese Zelle wird dann übersprungen
      hoehleFertig(key, hoehleInZelle(planet, seed, z.f, z.i, z.j));
    }
    return naechsteHoehle({ x: d[0] * R, y: d[1] * R, z: d[2] * R });
  }

  /**
   * Je Bild: Meshes an die Kamera rücken, Mundloch-Uniforms (kamerarelativ). Nur jedes 10. Bild (oder wenn neue Kapseln da sind):
   * alle Würfel laden/entladen und die Mundlöcher auswählen – das sind mit vielen Höhlen Tausende Würfel, das muss nicht je Bild sein.
   * ruhig: die Kachel-Worker haben nichts zu tun → jetzt dürfen Höhlen gesucht werden (dieselben Worker).
   */
  function update(kamera, ruhig = true) {
    cam.copy(kamera);
    if (hoehlen && ruhig) hoehlenSuchen();
    if (!form.anzahl) { n.value = 0; return; }
    if (warte.length) { const job = warte.shift(); try { fertig(baueStollenChunk(job, planet)); } catch (e) { const c = chunks.get(job.key); if (c) c.laeuft = false; console.warn('Stollen-Würfel', job.key, e); } }
    if (tick++ % 10 === 0 || keysV !== form.version) voll();
    for (const c of mitMesh) c.mesh.position.set(c.urs[0] - cam.x, c.urs[1] - cam.y, c.urs[2] - cam.z);
    const anz = gewaehlt.length;
    for (let i = 0; i < anz; i++) {
      const k = gewaehlt[i], r = k.r - 0.03;   // 3 cm kleiner: am Rand überlappen Boden und Stollenwand statt eines Spalts
      U.A[i].set(k.a[0] - cam.x, k.a[1] - cam.y, k.a[2] - cam.z, r * r);
      U.B[i].set(k.b[0] - cam.x, k.b[1] - cam.y, k.b[2] - cam.z, 0);
      U.E[i].set(k.n[0], k.n[1], k.n[2], k.f - (k.n[0] * cam.x + k.n[1] * cam.y + k.n[2] * cam.z) + 0.03);
    }
    // Hüllkugel aller gewählten Mundloch-Kapseln (kamerarelativ)
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < anz; i++) { mx += (U.A[i].x + U.B[i].x) / 2; my += (U.A[i].y + U.B[i].y) / 2; mz += (U.A[i].z + U.B[i].z) / 2; }
    if (anz) { mx /= anz; my /= anz; mz /= anz; }
    let rk = 0;
    for (let i = 0; i < anz; i++) for (const P of [U.A[i], U.B[i]]) rk = Math.max(rk, Math.hypot(P.x - mx, P.y - my, P.z - mz) + Math.sqrt(U.A[i].w) + 0.1);
    kugel.set(mx, my, mz, rk * rk);
    n.value = anz;
  }
  function voll() {
    keysV = form.version;
    // Nur aktive Würfel behalten. Späte Worker-Antworten brauchen ihren
    // Eintrag bis zur Rückkehr, sonst könnte ein neuer Auftrag ihn überholen.
    for (const [key,c] of chunks) {
      if (c.laeuft || Math.hypot(c.mitte[0]-cam.x,c.mitte[1]-cam.y,c.mitte[2]-cam.z) <= ENTLADEN) continue;
      if (c.mesh) { gruppe.remove(c.mesh); c.mesh.geometry.dispose(); mitMesh.delete(c); }
      chunks.delete(key);
    }
    for (const key of raum.nah(cam.x,cam.y,cam.z,LADEN)) {
      let c = chunks.get(key);
      if (!c) {
        const o = chunkUrsprung(key);
        if (Math.hypot(o[0]+CHUNK/2-cam.x,o[1]+CHUNK/2-cam.y,o[2]+CHUNK/2-cam.z) >= LADEN) continue;
        c = { laeuft: false, alt: true, mesh: null, urs: o, mitte: o.map((v) => v + CHUNK / 2), v: -1 }; chunks.set(key, c); }
      const ab = Math.hypot(c.mitte[0] - cam.x, c.mitte[1] - cam.y, c.mitte[2] - cam.z);
      if (ab < LADEN && c.alt && !c.laeuft) auftrag(key, c);
    }
    // Mundloch erst öffnen, wenn alle Würfel der Kapsel mit ihr gebaut sind (sonst schaut man kurz durch den Berg in den Himmel)
    const liste = [];
    for (const k of eingaenge.nah(cam.x,cam.y,cam.z,MUND_WEIT)) {
      if (!mund.has(k)) continue;
      const ab = Math.hypot((k.a[0] + k.b[0]) / 2 - cam.x, (k.a[1] + k.b[1]) / 2 - cam.y, (k.a[2] + k.b[2]) / 2 - cam.z);
      if (ab < MUND_WEIT && k.keys.every((key) => (chunks.get(key)?.v ?? -1) >= k.v)) liste.push([ab, k]);
    }
    liste.sort((x, y) => x[0] - y[0]);
    const neu = liste.slice(0, MUND_MAX).map((x) => x[1]);
    // Gras/Höhenkarte nur neu, wenn sich die Auswahl wirklich ändert (nicht bei jeder fernen Höhle)
    if (neu.length !== gewaehlt.length || neu.some((k) => !gewaehlt.includes(k))) mundV++;
    gewaehlt = neu;
  }

  // ---------- Abfragen ----------
  /** Fest? null = kein Stollen in der Nähe (→ Höhenfeld fragen). */
  function fest(x, y, z) {
    const d = form.abstand(x, y, z);
    if (d > 1.5) return null;
    return d > 0 && unterGelaende(x, y, z);
  }
  /** Boden unter den Füßen (m über R), wenn man im/am Stollen steht – sonst null. */
  function boden(pos, aug = auge) {
    const l = pos.length(), ox = pos.x / l, oy = pos.y / l, oz = pos.z / l, r0 = l - aug + 0.55;
    if (!(form.abstand(ox * r0, oy * r0, oz * r0) < 0.6)) return null;
    const h = planet.probe(ox, oy, oz, 0.5).h;   // Richtung bleibt gleich → Gelände einmal fragen
    const an = (r) => r - R < h && form.abstand(ox * r, oy * r, oz * r) > 0;
    if (an(r0)) return r0 - R;
    for (let r = r0 - 0.1; r > r0 - 8; r -= 0.1) {
      if (!an(r)) continue;
      let lo = r, hi = r + 0.1;
      for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (an(m)) lo = m; else hi = m; }
      return lo - R;
    }
    return null;
  }
  /** Wände/Decke: waagerecht aus dem Fels schieben, solange man im Stollen ist. → { decke } */
  function schiebe(pos, oben, aug = auge) {
    q.copy(pos).addScaledVector(oben, 1.0 - aug);
    if (!(form.abstand(q.x, q.y, q.z) < 0.3)) return { decke: false };
    let decke = false;
    for (const hh of [0.45, 1.2, aug + 0.12]) {
      for (let it = 0; it < 3; it++) {
        q.copy(pos).addScaledVector(oben, hh - aug);
        const d = form.abstand(q.x, q.y, q.z);
        if (d <= -KOERPER || !unterGelaende(q.x, q.y, q.z)) break;
        const e = 0.05;
        g.set(form.abstand(q.x + e, q.y, q.z) - form.abstand(q.x - e, q.y, q.z), form.abstand(q.x, q.y + e, q.z) - form.abstand(q.x, q.y - e, q.z), form.abstand(q.x, q.y, q.z + e) - form.abstand(q.x, q.y, q.z - e));
        if (!Number.isFinite(g.x + g.y + g.z)) break;
        g.normalize();
        const hoch = g.dot(oben);
        if (hh > aug && hoch > 0.5) {
          decke = true;
          // Ein Sprung hat den Kopf bereits in die Decke versetzt. Bei flacher
          // Decke den Schritt korrigieren, am Gewölberand seitlich ausweichen.
          if (hoch > 0.95) {
            pos.addScaledVector(oben, -Math.min(0.3, (d + KOERPER) / hoch));
            continue;
          }
        }
        g.addScaledVector(oben, -hoch);
        if (g.lengthSq() < 0.04) break;            // Decke oder Boden: nicht waagerecht schieben
        pos.addScaledVector(g.normalize(), -Math.min(0.3, d + KOERPER));
      }
    }
    return { decke };
  }
  /** Zielstrahl: erster feste Punkt (Höhenfeld oder Stollenwand). → { p, stollen } | null */
  function strahl(o, d, max = 7) {
    const p = new THREE.Vector3();
    let vorher = 0;
    for (let s = 0.3; s <= max;) {
      p.copy(o).addScaledVector(d, s);
      const l = p.length(), pr = planet.probe(p.x / l, p.y / l, p.z / l, 0.5);
      const a = form.abstand(p.x, p.y, p.z);
      if (l - R <= Math.max(pr.h, pr.wasser) && !(a < 0 && l - R < pr.h)) {
        // Nur den Übergang Hohlraum → Fels verfeinern, nicht das Höhenfeld.
        if (a >= 0 && a < 1.5 && l - R < pr.h) {
          let hi = s;
          p.copy(o).addScaledVector(d, vorher);
          if (form.abstand(p.x, p.y, p.z) < 0) {
            for (let i = 0; i < 8; i++) {
              const m = (vorher + hi) / 2;
              p.copy(o).addScaledVector(d, m);
              if (form.abstand(p.x, p.y, p.z) < 0) vorher = m; else hi = m;
            }
          }
          p.copy(o).addScaledVector(d, hi);
        }
        return { p, stollen: a < 1.5 };
      }
      if (s === max) break;
      vorher = s;
      // Vor dünnen Zwischenwänden kürzere Schritte. Auch das Ende der Reichweite prüfen.
      const schritt = a < 0 && l - R < pr.h ? Math.min(0.08, Math.max(0.01, -a)) : 0.08;
      s = Math.min(max, s + schritt);
    }
    return null;
  }

  // ---------- Graben ----------
  /**
   * Stollen statt Grube? Ja, wenn man im Stollen steht oder waagerecht auf eine Wand mit Fels darüber zielt.
   * → { a, b, r, tiefe (m unter der alten Oberfläche) } | { zuWeit } | null (dann normale Grube)
   */
  function innen() {
    return form.abstand(cam.x, cam.y, cam.z) < 0 && unterGelaende(cam.x, cam.y, cam.z);
  }
  // Ein breiter, ebener Schnitt. Die Wand bleibt in Reichweite, die Sohle
  // schließt am Standpunkt an. Jeder Ausbau benutzt das normale Journal.
  function plane(p, blick, kammer = false) {
    if (kammer) {
      if (!innen()) return { fehler: 'Erst einen Stollen in den Berg graben' };
      const oben = cam.clone().normalize(), vor = blick.clone().projectOnPlane(oben);
      if (Math.abs(blick.dot(oben)) > 0.42) return { fehler: 'Waagerecht auf eine Felswand zielen' };
      vor.normalize();
      const entfernung = p.clone().sub(cam).dot(vor);
      if (entfernung > 4.2) return { zuWeit: true };
      const h = boden(cam);
      if (h == null || Math.abs(cam.length() - R - auge - h) > 0.25) return { fehler: 'Auf festen Boden stellen' };
      const mitte = oben.clone().multiplyScalar(R + h + BODEN_UNTER_ACHSE);
      const ende = mitte.clone().addScaledVector(vor, Math.max(0.65, entfernung - 1.4));
      const quer = vor.clone().cross(oben);
      // Kuppel und Flanken prüfen, damit dünne Decken nicht aufgerissen werden.
      for (const c of [mitte, ende]) for (let i = -1; i < 8; i++) {
        const a = i * Math.PI / 4, r = i < 0 ? 0 : 2.1;
        const q = c.clone().addScaledVector(quer, r * Math.cos(a)).addScaledVector(vor, r * Math.sin(a));
        if (H(q.x, q.y, q.z) - (q.length() - R) < (i < 0 ? 3 : 1.95))
          return { fehler: 'Felsdecke zu dünn – tiefer in den Berg' };
      }
      return { a: mitte.toArray(), b: ende.toArray(), r: 2.6, kammer: true };
    }
    const up = t.copy(cam).normalize(), fuss = cam.clone().addScaledVector(up, -auge);
    const mitte = fuss.clone().addScaledVector(up, 1.0);
    const drin = form.abstand(mitte.x, mitte.y, mitte.z) < 0 || form.abstand(p.x, p.y, p.z) < 0.3;
    const runter = blick.dot(up);
    const flach = blick.clone().addScaledVector(up, -runter);
    if (flach.lengthSq() < 1e-4) return null;
    flach.normalize();
    if (!drin) {
      if (runter < -0.5) return null;                                   // steil nach unten: Grube
      const pl = p.length(), pr = planet.probe(p.x / pl, p.y / pl, p.z / pl, 0.5);
      if (pr.wasser > pl - R - 0.3) return null;                        // unter Wasser: nein
      const vorn = p.clone().addScaledVector(flach, 1.4);
      if (H(vorn.x, vorn.y, vorn.z) - (fuss.length() - R) < 2.6) return null;   // kein Fels über dem Kopf → Grube/seitlich
    }
    // Steigung: waagerecht, außer man schaut deutlich hoch/runter (dann Rampe, höchstens ~35°)
    const s = Math.abs(runter) < 0.15 ? 0 : Math.max(-0.57, Math.min(0.57, runter));
    const dir = flach.clone().multiplyScalar(Math.sqrt(1 - s * s)).addScaledVector(up, s);
    // von draußen 15 cm tiefer als die Füße: Stollenboden und Grubenboden liegen sonst genau aufeinander (Zackenrand)
    const a = fuss.clone().addScaledVector(up, BODEN_UNTER_ACHSE - (drin ? 0 : 0.15)).addScaledVector(flach, 0.2);
    const vor = p.clone().sub(a).dot(flach);   // wie weit vorn die getroffene Wand ist
    if (vor > 4.2) return { zuWeit: true };
    // je Schlag ~1 m tiefer: Spitze der Kapsel (b + r) 1 m hinter der getroffenen Wand
    const weit = Math.max(0.3, (vor + 1.0 - STOLLEN_R) / Math.max(0.5, Math.sqrt(1 - s * s)));
    const b = a.clone().addScaledVector(dir, weit);
    const bl = b.length(), pb = planet.probe(b.x / bl, b.y / bl, b.z / bl, 0.5);
    return { a: [a.x, a.y, a.z], b: [b.x, b.y, b.z], r: STOLLEN_R, tiefe: Math.max(0, pb.h - pb.eingriff - (bl - R)) };
  }
  /** Kapsel setzen → { mund, b } (mund: stößt durchs Gelände → Kleinzeug weg; b = Spitze: Gelände darüber fein, kurze Schürzen) */
  function eingriff(plan) {
    const { kapsel: k, chunks: neu } = form.setze(plan.a, plan.b, plan.r);
    vormerken(neu);
    const m = istMund(k);
    if (m) { oeffne(k); naheNeu(k.b, 24); }   // neues Mundloch: Licht in den Würfeln ringsum neu
    version++;
    return { mund: m, b: k.b };
  }
  function naheNeu(p, umkreis) {
    for (const c of chunks.values()) if (Math.hypot(c.mitte[0] - p[0], c.mitte[1] - p[1], c.mitte[2] - p[2]) < umkreis + CHUNK) c.alt = true;
  }
  /** Gelände hat sich bei p geändert (Grube): Mundlöcher und Würfel in der Nähe neu. */
  function aufFeld(p, umkreis = 30) {
    let neu = false;
    for (const k of form.kapseln) {
      if (Math.hypot(k.a[0] - p[0], k.a[1] - p[1], k.a[2] - p[2]) > umkreis + 6) continue;
      const m = istMund(k);
      if (m !== mund.has(k)) { if (m) oeffne(k); else mund.delete(k); neu = true; }
    }
    naheNeu(p, umkreis + (neu ? 24 : 0));
  }

  return {
    uniforms, update, fertig, fest, boden, schiebe, strahl, innen, plane, eingriff, aufFeld, hoehleBei, hoehleFertig, naechsteHoehle, muenderNah,
    abstand: form.abstand,
    mundAktivBei(eingang) {
      return gewaehlt.some(k => Math.hypot(k.a[0]-eingang[0], k.a[1]-eingang[1], k.a[2]-eingang[2]) < 4.5);
    },
    verloren() { for (const c of chunks.values()) if (c.laeuft) { c.laeuft = false; c.alt = true; } },
    get version() { return version; },
    /** ändert sich, wenn Mundlöcher dazukommen/wegfallen (Gras dort neu) */
    get mundVersion() { return mundV; },
    info: () => ({ kapseln: form.anzahl, wuerfel: [...chunks.values()].filter((c) => c.mesh).length, muender: mund.size, hoehlen: [...zellen.values()].filter(Boolean).length }),
    zustand: () => form.zustand(),
  };
}
