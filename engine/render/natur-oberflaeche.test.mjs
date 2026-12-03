import test from 'node:test';
import assert from 'node:assert/strict';
import { MeshStandardMaterial, MeshDepthMaterial } from 'three';
import { aktiviereNaturOberflaeche } from './natur-oberflaeche.js';

const shader = () => ({
  uniforms: {},
  vertexShader: 'void main() { }',
  fragmentShader: 'void main() {\n#include <color_fragment>\n}',
});

test('Farbe und Schatten schneiden dieselben Nadeln aus und teilen eine Textur', () => {
  const farbe = aktiviereNaturOberflaeche(new MeshStandardMaterial());
  const tiefe = aktiviereNaturOberflaeche(new MeshDepthMaterial(), { farbe: false });
  const sichtbar = shader(), schatten = shader();
  farbe.onBeforeCompile(sichtbar);
  tiefe.onBeforeCompile(schatten);
  assert.equal(sichtbar.vertexShader, schatten.vertexShader);
  assert.match(sichtbar.fragmentShader, /naturNadelwert\.r < 0\.29\) discard/);
  assert.match(schatten.fragmentShader, /naturNadelwert\.r < 0\.29\) discard/);
  assert.equal(sichtbar.uniforms.naturNadelTextur, schatten.uniforms.naturNadelTextur);
  assert.ok(sichtbar.uniforms.naturRindenTextur);
  assert.equal(schatten.uniforms.naturRindenTextur, undefined);
  assert.match(sichtbar.fragmentShader, /diffuseColor.rgb \*=/);
  assert.doesNotMatch(schatten.fragmentShader, /diffuseColor.rgb \*=/);
  assert.deepEqual(farbe.defaultAttributeValues.naturOberflaeche, [0, 0, 0]);
  farbe.dispose();
  tiefe.dispose();
});

test('Triebe behalten Zwischenräume im Nahbild und Deckung in der kleinsten Mip-Stufe', () => {
  const tiefe = aktiviereNaturOberflaeche(new MeshDepthMaterial(), { farbe: false });
  const s = shader();
  tiefe.onBeforeCompile(s);
  const nadeln = s.uniforms.naturNadelTextur.value;
  const { data } = nadeln.image;
  let summe = 0, luecken = 0;
  for (let i = 0; i < data.length; i += 2) {
    summe += data[i];
    if (data[i] === 0) luecken++;
    assert.ok(data[i + 1] <= data[i], 'Licht ist mit der Nadeldeckung gewichtet');
  }
  assert.ok(nadeln.generateMipmaps);
  assert.ok(summe / (data.length * 0.5 * 255) > 0.34);
  assert.ok(luecken > data.length * 0.07);
  tiefe.dispose();
});

test('Der letzte Nutzer gibt die GPU-Textur frei, weitere Compiles laden sie wieder', () => {
  const farbe = aktiviereNaturOberflaeche(new MeshStandardMaterial());
  const tiefe = aktiviereNaturOberflaeche(new MeshDepthMaterial(), { farbe: false });
  const s = shader();
  tiefe.onBeforeCompile(s);
  const nadeln = s.uniforms.naturNadelTextur.value;
  let entsorgt = 0;
  const beiDispose = () => entsorgt++;
  nadeln.addEventListener('dispose', beiDispose);
  farbe.onBeforeCompile(shader());
  farbe.onBeforeCompile(shader());
  farbe.dispose();
  assert.equal(entsorgt, 0);
  tiefe.dispose();
  assert.equal(entsorgt, 1);
  const neu = shader();
  tiefe.onBeforeCompile(neu);
  assert.equal(neu.uniforms.naturNadelTextur.value, nadeln);
  tiefe.dispose();
  assert.equal(entsorgt, 2);
  nadeln.removeEventListener('dispose', beiDispose);
});
