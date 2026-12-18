import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { baueFernpunkte, sichteFernpunkte, createPlanetFernwald } from '../labore/erde/js/planet-fernwald.js';
import { baueKachel } from '../labore/erde/js/kachel-bau.js';
import { WALD_UEBERGANG } from '../labore/erde/js/wald-lod.js';
import { GRAFIK } from '../labore/erde/js/planet-grafik.js';
import { bildPxProMeter } from '../engine/render/sichtgroessen-lod.js';

function bestand() {
  const pos = [], groesse = [];
  for (let i = 0; i < 200; i++) {
    pos.push(35 * Math.sin(i), i % 13, 30 * Math.cos(i));
    groesse.push(6 + (i * 13) % 42, i % 3);
  }
  return baueFernpunkte({
    pos: new Float32Array(pos), groesse: new Float32Array(groesse), farbe: new Uint8Array(pos.length),
  }, createPlanetFernwald({ uPixel: { value: 500 } }));
}

test('Fernwald behält beim Anflug jede Krone in Reichweite, auch am vorderen Kachelrand', () => {
  const punkte = bestand(), g = punkte.geometry, a = g.attributes, p = new THREE.Vector3();
  assert.equal(new Set(g.index.array).size, a.position.count);
  const versatz = new THREE.Vector3(18, 30, 0);
  for (const px of [bildPxProMeter(390, 75), bildPxProMeter(840, 55)]) {
    let letzter = 0;
    for (let d = 40000; d >= 0; d -= 125) {
      versatz.z = d;
      sichteFernpunkte(punkte, versatz, px);
      const n = g.drawRange.count;
      if (d === 40000) assert.equal(n, 0);
      if (d === 0) assert.equal(n, a.position.count);
      assert.equal(punkte.visible, n > 0);
      assert.ok(n >= letzter);
      letzter = n;
      for (let j = n; j < g.index.count; j++) {
        const i = g.index.getX(j);
        assert.ok(p.fromBufferAttribute(a.position, i).add(versatz).length() > a.reichweite.getX(i) * px);
      }
    }
  }
  g.dispose(); punkte.material.dispose();
});

test('Fernwald wechselt beim Regeln der Renderauflösung keine Bestände', () => {
  const punkte = bestand(), g = punkte.geometry, versatz = new THREE.Vector3(0, 0, 4800);
  const px = bildPxProMeter(800, 70);
  const anzahl = [0.6, 1, 1.5, 2, 3].map(dpr => {
    punkte.material.uniforms.uPixel.value = px * dpr;
    sichteFernpunkte(punkte, versatz, px);
    return g.drawRange.count;
  });
  assert.equal(new Set(anzahl).size, 1);
  assert.ok(anzahl[0] > 0 && anzahl[0] < g.index.count);
  assert.equal(g.index.version, 0);
  g.dispose(); punkte.material.dispose();
});

test('Fernwald behält beim Teilen der Übergangskachel auf ebenem Grund Standort, Art und Maß', () => {
  const probe = { h: 40, kueste: 0, wasser: 0, meer: 0, ufer: 0, fluss: 0, vulkan: 0, lava: 0, gebirge: 0,
    temp: 8, feuchte: 0.7, gestein: 0, fr: 0.3, fg: 0.3, fb: 0.3, eingriff: 0 };
  for (const seed of [7, 1337]) {
    const planet = { radius: 100000, seed, probe: () => probe, flecken: () => 0.8,
      farbe: (_x, _y, _z, _p, _f, out) => out.fill(0.3) };
    const baeume = (L, ix, iy) => {
      const { baeume: b, mitte } = baueKachel({ f: 4, L, ix, iy, key: '4/' + L + '/' + ix + '/' + iy }, planet);
      return Array.from({ length: b.pos.length / 3 }, (_, i) => ({
        h: b.groesse[i * 2], art: b.groesse[i * 2 + 1],
        ort: new THREE.Vector3().fromArray(b.pos, i * 3).add(new THREE.Vector3(...mitte)),
      }));
    };
    const alt = baeume(10, 512, 512);
    const neu = [0, 1, 2, 3].flatMap(i => baeume(11, 1024 + (i % 2), 1024 + (i >> 1)));
    assert.ok(alt.length > 10);
    assert.equal(alt.length, neu.length);
    for (const a of alt) assert.ok(neu.some(b => a.h === b.h && a.art === b.art && a.ort.distanceTo(b.ort) < 0.01));
  }
});

test('Fernwald blendet verdeckte Kacheln für jede Natur-Weite aus und rechtzeitig wieder ein', () => {
  const punkte = bestand();
  for (const { natur } of Object.values(GRAFIK)) {
    const nahwald = WALD_UEBERGANG * natur;
    sichteFernpunkte(punkte, new THREE.Vector3(), 500, nahwald);
    assert.equal(punkte.visible, false);
    sichteFernpunkte(punkte, new THREE.Vector3(0, 0, nahwald), 500, nahwald);
    assert.equal(punkte.visible, true);
  }
  punkte.geometry.dispose(); punkte.material.dispose();
});
