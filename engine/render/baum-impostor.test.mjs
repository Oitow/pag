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
    clear() {},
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
