import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, MeshDepthMaterial } from 'three';
import { aktiviereNaturOberflaeche } from './natur-oberflaeche.js';

test('Nadelkontur wird für sichtbare Flächen und Schatten gleich ausgeschnitten', () => {
  const farbe = aktiviereNaturOberflaeche(new MeshStandardMaterial());
  const tiefe = aktiviereNaturOberflaeche(new MeshDepthMaterial(), { farbe: false });
  const shader = () => ({
    vertexShader: 'void main() { }',
    fragmentShader: 'void main() {\n#include <color_fragment>\n}',
  });
  const sichtbar = shader(), schatten = shader();
  farbe.onBeforeCompile(sichtbar);
  tiefe.onBeforeCompile(schatten);
  assert.equal(sichtbar.vertexShader, schatten.vertexShader);
  assert.match(sichtbar.fragmentShader, /naturNadelwert < 0.22\) discard/);
  assert.match(schatten.fragmentShader, /naturNadelwert < 0.22\) discard/);
  assert.match(sichtbar.fragmentShader, /diffuseColor.rgb \*=/);
  assert.doesNotMatch(schatten.fragmentShader, /diffuseColor.rgb \*=/);
  assert.deepEqual(farbe.defaultAttributeValues.naturOberflaeche, [0, 0, 0]);
  farbe.dispose();
  tiefe.dispose();
});
