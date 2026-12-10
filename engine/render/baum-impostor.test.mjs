import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createBaumImpostor } from './baum-impostor.js';

function rendererProbe() {
  const ziel = { start: true };
  const farbe = new THREE.Color(0x456789);
  const aufrufe = [];
  return {
    autoClear: true, capabilities: { maxTextureSize: 64 }, zustand: [ziel, 2, 1], farbe, alpha: 0.6, aufrufe,
    getRenderTarget() { return this.zustand[0]; },
    getActiveCubeFace() { return this.zustand[1]; },
    getActiveMipmapLevel() { return this.zustand[2]; },
    setRenderTarget(...werte) { this.zustand = werte; },
    getClearAlpha() { return this.alpha; },
    getClearColor(out) { return out.copy(this.farbe); },
    setClearColor(c, a) { this.farbe.copy(c); this.alpha = a; },
    loeschfarben: [],
    clear() { this.loeschfarben.push([this.farbe.getHex(), this.alpha]); },
    render(szene) {
      this.aufrufe.push({ aufnahme: szene.children.length > 0, mip: this.getRenderTarget().texture.generateMipmaps });
    },
  };
}

function testbaum() {
  const g = new THREE.BoxGeometry(1, 3, 1).translate(0, 1.5, 0);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.5), 3));
  return g;
}

test('schrittweiser Atlas baut pro Abruf nur die angeforderten Bilder und generiert Mips einmal am Ende', () => {
  const renderer = rendererProbe(), g = testbaum(), vorher = [...renderer.zustand];
  const atlas = createBaumImpostor({ renderer, baeume: [{ art: 'tanne', geometrie: g }], richtungen: 2, schrittweise: true });
  assert.equal(atlas.atlas.farbe.image.width, 64);
  assert.equal(renderer.aufrufe.length, 0);
  assert.equal(atlas.weiter(3), false);
  assert.equal(atlas.hat('tanne'), false);
  assert.equal(renderer.aufrufe.length, 3);
  assert.deepEqual(renderer.zustand, vorher);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.alpha, 0.6);
  assert.equal(renderer.farbe.getHex(), 0x456789);
  assert.equal(atlas.weiter(8), true);
  assert.ok(atlas.geometrie('tanne'));
  assert.equal(renderer.aufrufe.filter(a => a.aufnahme && !a.mip).length, 8);
  assert.deepEqual(renderer.aufrufe.filter(a => a.mip), [{ aufnahme: false, mip: true }, { aufnahme: false, mip: true }]);
  assert.deepEqual(renderer.zustand, vorher);
  atlas.dispose();
  g.dispose();
});

test('synchroner Atlas bleibt sofort verwendbar und ein abgebrochener Atlas zeichnet keine Bilder', () => {
  const renderer = rendererProbe(), g = testbaum();
  const opts = { renderer, baeume: [{ art: 'fichte', geometrie: g }], richtungen: 2 };
  const fertig = createBaumImpostor(opts);
  assert.equal(fertig.fertig, true);
  assert.equal(fertig.hat('fichte'), true);
  fertig.dispose();
  const zuerst = renderer.aufrufe.length;
  const abgebrochen = createBaumImpostor({ ...opts, schrittweise: true });
  abgebrochen.weiter(2);
  abgebrochen.dispose();
  assert.equal(abgebrochen.weiter(8), false);
  assert.equal(renderer.aufrufe.length, zuerst + 2);
  g.dispose();
});

test('Kronenfilter mittelt Farbe und Normale nur über bedeckte Atlas-Texel', () => {
  const renderer = rendererProbe(), geometrie = testbaum();
  const opts = { renderer, baeume: [{ art: 'buche', geometrie }], richtungen: 2, mipAlpha: 0.18 };
  const neu = createBaumImpostor({ ...opts, kantenfarbe: true });
  assert.equal(renderer.loeschfarben.length, 8);
  assert.ok(renderer.loeschfarben.every(([rgb, alpha]) => rgb === 0 && alpha === 0));
  const alt = createBaumImpostor(opts);
  assert.notEqual(neu.material.customProgramCacheKey(), alt.material.customProgramCacheKey());
  const shader = { uniforms: {}, vertexShader: '', fragmentShader: '#include <map_fragment>\n#include <normal_fragment_begin>' };
  neu.material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.indexOf('max(impFarbe.a') < shader.fragmentShader.indexOf('impFarbe.a *='));
  assert.match(shader.fragmentShader, /texture2D\(impNormal, vImpUv\).xyz \* impInvDeckung/);
  alt.dispose();
  neu.dispose();
  geometrie.dispose();
});

test('enges Quad umschließt den Baum in allen Aufnahmen, ist aber kleiner als das Aufnahme-Quadrat', async () => {
  const { huelle } = await import('./baum-impostor.js');
  const g = new THREE.BoxGeometry(2, 10, 2).translate(0, 5, 0), p = g.attributes.position.array, S = 6;
  const [x0, x1, y0, y1] = huelle(p, 5, S, 8, 0.1);
  assert.ok(x0 <= -1 && x1 >= 1, 'Breite: Kasten ±1 m (seitlich) muss drin sein');
  assert.ok(y0 <= -5 && y1 >= 5 - 1e-9, 'Höhe: Fuß und Spitze müssen drin sein');
  assert.ok((x1 - x0) * (y1 - y0) < 0.6 * (2 * S) ** 2, 'deutlich kleiner als das volle Quadrat');
  assert.ok(x0 >= -S && x1 <= S && y0 >= -S && y1 <= S, 'nie größer als die Aufnahme');
  const renderer = rendererProbe(), baeume = [{ art: 'b', geometrie: testbaum() }];
  const eng = createBaumImpostor({ renderer, baeume, richtungen: 2 }), voll = createBaumImpostor({ renderer, baeume, richtungen: 2, eng: false });
  const breite = (a) => { const q = a.geometrie('b').attributes.position.array; return q[3] - q[0]; };
  assert.ok(breite(eng) < breite(voll));
  // UV passt zur Lage: gleiche Weltlage → gleiche Atlas-Stelle wie im vollen Quad
  const qe = eng.geometrie('b'), qv = voll.geometrie('b'), Sv = qv.attributes.position.array[3];
  const ue = qe.attributes.impUv.array[0], xe = qe.attributes.position.array[0];
  assert.ok(Math.abs(ue - (xe + Sv) / (2 * Sv)) < 1e-6);
  eng.dispose(); voll.dispose(); g.dispose();
});
