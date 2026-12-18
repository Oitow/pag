// Bewegte Darstellung: Boden/Sand-Netz (nass = dunkler), Pfützen, Wanne-Wasser, Eimer mit Füllung, Strahl-Partikel.
import * as THREE from 'three';
import { WANNE, KASTEN, EIMER_MASS, bodenHoehe, imKasten } from './welt.js';
import { kornTextur, wasserTextur } from './texturen.js';
import { wanneModell, kastenModell, rutscheModell, eimerModell } from './modelle.js';

// Raster-Netz mit nx×nz Ecken über [x0,x1]×[z0,z1]; Farben optional mit Alpha.
function gitter(x0, x1, z0, z1, nx, nz, uvMass, alpha = false) {
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2), col = new Float32Array(nx * nz * (alpha ? 4 : 3)).fill(1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + (x1 - x0) * i / (nx - 1), z = z0 + (z1 - z0) * j / (nz - 1);
    pos[k * 3] = x; pos[k * 3 + 2] = z; uv[k * 2] = x / uvMass; uv[k * 2 + 1] = z / uvMass;
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const nor = new Float32Array(nx * nz * 3);
  for (let k = 1; k < nor.length; k += 3) nor[k] = 1;   // flach nach oben; Boden/Wanne rechnen neu, Pfützen bleiben so
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, alpha ? 4 : 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  return g;
}

const ERDE = [0.47, 0.36, 0.25], SAND = [0.86, 0.75, 0.53];

export function createAnsicht(szene, welt) {
  const { sand, wasser, wanne, strahl, eimer } = welt;
  const korn = kornTextur(5);
  szene.add(wanneModell(), kastenModell(), rutscheModell());

  // Wiese rund um den Platz.
  const wiese = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5d7a3a, map: korn }));
  wiese.material.map = korn.clone(); wiese.material.map.repeat.set(80, 80); wiese.position.y = -0.03;
  szene.add(wiese);

  // Boden 10 cm und feineres Sandnetz 5 cm im Kasten.
  const boden = new THREE.Mesh(gitter(-5, 5, -5, 5, 101, 101, 0.8), new THREE.MeshLambertMaterial({ map: korn, vertexColors: true }));
  const kx0 = KASTEN.x0 + 0.025, kx1 = KASTEN.x1 - 0.025, kz0 = KASTEN.z0 + 0.025, kz1 = KASTEN.z1 - 0.025;
  const kasten = new THREE.Mesh(gitter(kx0, kx1, kz0, kz1, 60, 60, 0.5), new THREE.MeshLambertMaterial({ map: korn, vertexColors: true }));
  szene.add(boden, kasten);

  function faerbe(col, k, x, z, dicke) {
    const s = Math.min(1, dicke / 0.02), nass = Math.max(wasser.naesseAn(x, z), sand.feuchte(x, z));
    const d = 1 - 0.42 * nass;
    for (let c = 0; c < 3; c++) col[k * 3 + c] = (ERDE[c] + (SAND[c] - ERDE[c]) * s) * d;
  }
  // Hohlraum-Schattierung: Mulden dunkler, Wälle heller – liest sich unabhängig vom Sonnenstand.
  function mulden(p, col, nx, nz) {
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i, y = p[k * 3 + 1];
      const lap = y - (p[(k - 1) * 3 + 1] + p[(k + 1) * 3 + 1] + p[(k - nx) * 3 + 1] + p[(k + nx) * 3 + 1]) / 4;
      const f = Math.max(0.62, Math.min(1.2, 1 + lap * 22));
      col[k * 3] *= f; col[k * 3 + 1] *= f; col[k * 3 + 2] *= f;
    }
  }
  function bodenAktualisieren() {
    const p = boden.geometry.attributes.position.array, col = boden.geometry.attributes.color.array;
    for (let k = 0; k < 101 * 101; k++) {
      const x = p[k * 3], z = p[k * 3 + 2];
      let y = imKasten(x, z, KASTEN.brett + 0.12) ? bodenHoehe(x, z) : sand.hoeheAn(x, z);
      if (imKasten(x, z, -0.02)) y -= 0.04;
      p[k * 3 + 1] = y;
      faerbe(col, k, x, z, imKasten(x, z, KASTEN.brett + 0.12) ? 0 : sand.dickeAn(x, z));
    }
    mulden(p, col, 101, 101);
    boden.geometry.attributes.position.needsUpdate = boden.geometry.attributes.color.needsUpdate = true;
    boden.geometry.computeVertexNormals();
    const q = kasten.geometry.attributes.position.array, kc = kasten.geometry.attributes.color.array;
    for (let k = 0; k < 3600; k++) {
      const x = q[k * 3], z = q[k * 3 + 2];
      q[k * 3 + 1] = sand.hoeheAn(x, z);
      faerbe(kc, k, x, z, 1);
    }
    mulden(q, kc, 60, 60);
    kasten.geometry.attributes.position.needsUpdate = kasten.geometry.attributes.color.needsUpdate = true;
    kasten.geometry.computeVertexNormals();
  }

  // Pfützen: Netz auf den Zellmitten des Bodenwassers, Tiefe → Deckkraft.
  const wr = wasser.raster, wt = wasserTextur(6);
  const pfuetze = new THREE.Mesh(
    gitter(wr.x0 + wr.zelle / 2, wr.x0 + (wr.nx - 0.5) * wr.zelle, wr.z0 + wr.zelle / 2, wr.z0 + (wr.nz - 0.5) * wr.zelle, wr.nx, wr.nz, 0.6, true),
    new THREE.MeshLambertMaterial({ map: wt, vertexColors: true, transparent: true, depthWrite: false, color: 0x6f9fc0 }));
  pfuetze.renderOrder = 2;
  szene.add(pfuetze);
  function pfuetzeAktualisieren() {
    const p = pfuetze.geometry.attributes.position.array, col = pfuetze.geometry.attributes.color.array;
    for (let k = 0; k < wr.nx * wr.nz; k++) {
      const d = wr.tiefe[k];
      p[k * 3 + 1] = d > 0.0002 ? wr.boden[k] + d + 0.004 : Math.min(wr.boden[k], 0.4) - 0.02;   // Wannenfläche (boden 2) nicht hochziehen
      col[k * 4 + 3] = d > 0.0002 ? Math.min(0.85, 0.35 + d / 0.012) : 0;
    }
    pfuetze.geometry.attributes.position.needsUpdate = pfuetze.geometry.attributes.color.needsUpdate = true;
  }

  // Wanne: Wasserfläche über die Innenmaße.
  const ar = wanne.raster, aB = WANNE.innenB / 2, aT = WANNE.innenT / 2;
  const wanneWasser = new THREE.Mesh(gitter(WANNE.x - aB, WANNE.x + aB, WANNE.z - aT, WANNE.z + aT, ar.nx, ar.nz, 0.4),
    new THREE.MeshLambertMaterial({ map: wt, color: 0x5d8fb0, transparent: true, opacity: 0.82 }));
  szene.add(wanneWasser);
  function wanneAktualisieren() {
    const p = wanneWasser.geometry.attributes.position.array;
    for (let k = 0; k < ar.nx * ar.nz; k++) p[k * 3 + 1] = wanne.hoeheAn(p[k * 3], p[k * 3 + 2]);
    wanneWasser.geometry.attributes.position.needsUpdate = true;
    wanneWasser.geometry.computeVertexNormals();
  }

  // Eimer mit Wasserfläche (waagerecht, per Clipping in den Eimer geschnitten) und Sandfläche.
  const scheibe = new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
  const schatten = new THREE.CircleGeometry(EIMER_MASS.radiusOben * 1.15, 12).rotateX(-Math.PI / 2);
  const ansichtEimer = eimer.map((e, i) => {
    const modell = eimerModell(21 + i, i ? [118, 84, 54] : [170, 128, 80]);
    const ebenen = [new THREE.Plane(), new THREE.Plane()];
    const wmat = new THREE.MeshLambertMaterial({ map: wt, color: 0x5a8db0, clippingPlanes: ebenen, side: THREE.DoubleSide });
    const halter = new THREE.Group(), neiger = new THREE.Group(), flaeche = new THREE.Mesh(scheibe, wmat);
    neiger.add(flaeche); halter.add(neiger);
    const sandFlaeche = new THREE.Mesh(scheibe, new THREE.MeshLambertMaterial({ map: korn, color: 0xcdb486 }));
    modell.add(sandFlaeche);
    const blob = new THREE.Mesh(schatten, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    szene.add(modell, halter, blob);
    return { modell, halter, neiger, flaeche, ebenen, sandFlaeche, blob };
  });
  const achse = new THREE.Vector3(), unten = new THREE.Vector3(), randMitte = new THREE.Vector3();
  function eimerAktualisieren() {
    const { radiusOben: ro, radiusUnten: ru, hoehe: H } = EIMER_MASS, r = y => ru + (ro - ru) * y / H;
    eimer.forEach((e, i) => {
      const a = ansichtEimer[i], b = welt.nachWelt(e, 0, 0, 0), o = welt.nachWelt(e, 0, H, 0);
      a.modell.position.set(b.x, b.y, b.z);
      a.modell.rotation.set(e.kipp, e.gier, 0, 'YXZ');
      unten.set(b.x, b.y, b.z); randMitte.set(o.x, o.y, o.z);
      achse.subVectors(randMitte, unten).normalize();
      a.ebenen[0].setFromNormalAndCoplanarPoint(achse.clone().negate(), randMitte);
      a.ebenen[1].setFromNormalAndCoplanarPoint(achse, unten);
      const sp = e.g.oberflaeche(), c = Math.cos(e.kipp);
      a.flaeche.visible = e.g.wasser > 0.03 && c > 0.08;
      if (a.flaeche.visible) {
        const t = Math.min(H, Math.max(0, sp.hoehe / c));
        a.halter.position.set(b.x + achse.x * t, b.y + sp.hoehe, b.z + achse.z * t);
        a.halter.rotation.set(0, e.gier, 0);
        a.neiger.rotation.x = -sp.neigung;
        a.flaeche.scale.set(r(t) * 1.02, 1, r(t) * 1.02 / Math.max(c, 0.3));
      }
      const sh = e.g.sandHoeheLokal();
      a.sandFlaeche.visible = e.g.sand > 0.03;
      a.sandFlaeche.position.y = sh + 0.002;
      a.sandFlaeche.scale.setScalar(r(sh) * 0.99);
      a.blob.position.set(e.x, welt.untergrund(e.x, e.z).art === 'wanne' ? WANNE.boden + 0.003 : sand.hoeheAn(e.x, e.z) + 0.006, e.z);
      a.blob.material.opacity = e.gehalten ? 0.32 : 0.18;
    });
  }

  // Strahl: gestreckte Rauten entlang der Geschwindigkeit.
  const partikel = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), strahl.max);
  partikel.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  partikel.frustumCulled = false;
  szene.add(partikel);
  const farben = [new THREE.Color(0x8cc4e8), new THREE.Color(0xd2b47e), new THREE.Color(0xe8f4ff)];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), oben = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3();
  function partikelAktualisieren() {
    const p = strahl.partikel, n = strahl.aktive;
    for (let i = 0; i < n; i++) {
      v.set(p.vx[i], p.vy[i], p.vz[i]);
      const tempo = v.length();
      if (tempo > 1e-3) q.setFromUnitVectors(oben, v.multiplyScalar(1 / tempo)); else q.identity();
      const w = p.art[i] === 2 ? 0.008 : Math.min(0.04, Math.max(0.014, Math.cbrt(p.liter[i]) * 0.1));
      s.set(w, w + tempo * (p.art[i] === 1 ? 0.01 : 0.022), w);
      m4.compose(pos.set(p.x[i], p.y[i], p.z[i]), q, s);
      partikel.setMatrixAt(i, m4);
      partikel.setColorAt(i, farben[p.art[i]]);
    }
    partikel.count = n;
    partikel.instanceMatrix.needsUpdate = true;
    if (partikel.instanceColor) partikel.instanceColor.needsUpdate = true;
  }

  let bild = 0, sandStand = -1, nassTakt = 0;
  bodenAktualisieren(); pfuetzeAktualisieren(); wanneAktualisieren();
  return {
    update(dt) {
      bild++;
      nassTakt += dt;
      // Boden neu, wenn Sand sich bewegt hat oder (seltener) für die trocknende Nässe.
      if ((sand.version !== sandStand && bild % 3 === 0) || nassTakt > 1) { sandStand = sand.version; nassTakt = 0; bodenAktualisieren(); }
      if (wasser.aktiv && bild % 2 === 0) pfuetzeAktualisieren();
      if (bild % 2 === 1) wanneAktualisieren();
      eimerAktualisieren();
      partikelAktualisieren();
    },
  };
}
