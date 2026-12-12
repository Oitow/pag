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

test('Jahreszeit-Texel: Sommer unverändert, kahl bleiben Rinde und Äste hinter dem Laub, freies Laub wird Zweigschleier', async () => {
  const { jahreszeitTexel } = await import('./baum-impostor.js');
  for (const a of [0, 0.25, 0.5, 0.75, 1]) assert.deepEqual([jahreszeitTexel(a, 1).sicht, jahreszeitTexel(a, 1).blatt], [1, 1], 'Sommer: alles sichtbar, Originalfarbe');
  assert.deepEqual(jahreszeitTexel(1, 0), { laub: 0, blatt: 1, sicht: 1 }, 'Rinde bleibt');
  assert.deepEqual(jahreszeitTexel(0.5, 0), { laub: 1, blatt: 0, sicht: 1 }, 'Ast hinter dem Laub wird sichtbar (Rindenfarbe)');
  const frei = jahreszeitTexel(0, 0, 0.16);
  assert.ok(frei.sicht === 0.16 && frei.blatt === 0, 'freies Laub: nur Zweigschleier');
  let vorher = 2;   // je mehr Laub fällt, desto weniger bleibt sichtbar
  for (const laub of [1, 0.75, 0.5, 0.25, 0]) { const s = jahreszeitTexel(0.2, laub).sicht; assert.ok(s <= vorher); vorher = s; }
});

test('Jahreszeit-Option: Art im Quad gepackt, eigener Shader, Äste-Durchgang nur in der Normalen-Aufnahme', async () => {
  const { jahreszeitArtWerte } = await import('./baum-impostor.js');
  // Packen wie im Shader entpacken (Zweierpotenzen → exakt)
  const [bits, bluete, rinde] = jahreszeitArtWerte({ typ: 'sommergruen', bluete: [1, 0.78, 0.86], minHerbst: 1, minSchnee: 0.5, rinde: [0.2, 0.1, 0] }, 1);
  const ent = (p) => [Math.floor(p / 65536), Math.floor(p / 256) % 256, p % 256].map((x) => x / 255);
  assert.deepEqual([bits % 2, Math.floor(bits / 2) % 2, (Math.floor(bits / 4) % 256) / 255, Math.floor(bits / 1024) / 255], [1, 1, 1, 128 / 255]);
  assert.ok(ent(bluete).every((x, i) => Math.abs(x - [1, 0.78, 0.86][i]) < 0.003) && ent(rinde).every((x, i) => Math.abs(x - [0.2, 0.1, 0][i]) < 0.003));
  assert.equal(jahreszeitArtWerte({ typ: 'immergruen' })[1], 0, 'ohne Blüte: 0');

  const renderer = rendererProbe(), geometrie = testbaum();
  geometrie.clearGroups(); geometrie.addGroup(0, 18, 0); geometrie.addGroup(18, Infinity, 1);   // Gruppe 0 = Rinde, 1 = Laub
  const karte = new THREE.Texture();
  const baeume = [{ art: 'eiche#0', geometrie, karten: [karte, karte] }];
  const ohne = createBaumImpostor({ renderer, baeume, richtungen: 2 });
  const n0 = renderer.aufrufe.length;
  const jahreszeit = { glsl: 'vec4 jzPhaeno(vec3 k, float j) { return vec4(1.0); }', uJahr: { value: 0.3 }, arten: { 'eiche#0': { typ: 'sommergruen' } } };
  const mit = createBaumImpostor({ renderer, baeume, richtungen: 2, jahreszeit });
  assert.equal(renderer.aufrufe.length - n0, n0 + 4, 'je Normalen-Aufnahme (2 Richtungen × 2 Höhen) ein Äste-Durchgang mehr');
  assert.ok(mit.geometrie('eiche#0').attributes.impJz && !ohne.geometrie('eiche#0').attributes.impJz);
  assert.notEqual(mit.material.customProgramCacheKey(), ohne.material.customProgramCacheKey());
  const shader = { uniforms: {}, vertexShader: '#include <project_vertex>', fragmentShader: '#include <map_fragment>\n#include <normal_fragment_begin>' };
  mit.material.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uJahr, jahreszeit.uJahr, 'dasselbe Uniform-Objekt');
  assert.match(shader.vertexShader, /jzPhaeno\(k, uJahr\)/);
  assert.ok(shader.fragmentShader.indexOf('discard') < shader.fragmentShader.indexOf('diffuseColor *= impFarbe'));
  ohne.dispose(); mit.dispose(); geometrie.dispose();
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
  const eng = createBaumImpostor({ renderer, baeume, richtungen: 2, umriss: 0 }), voll = createBaumImpostor({ renderer, baeume, richtungen: 2, eng: false, umriss: 0 });
  const breite = (a) => { const q = a.geometrie('b').attributes.position.array; return q[3] - q[0]; };
  assert.ok(breite(eng) < breite(voll));
  // UV passt zur Lage: gleiche Weltlage → gleiche Atlas-Stelle wie im vollen Quad
  const qe = eng.geometrie('b'), qv = voll.geometrie('b'), Sv = qv.attributes.position.array[3];
  const ue = qe.attributes.impUv.array[0], xe = qe.attributes.position.array[0];
  assert.ok(Math.abs(ue - (xe + Sv) / (2 * Sv)) < 1e-6);
  eng.dispose(); voll.dispose(); g.dispose();
});

test('Umriss je Aufnahme: 8 Ecken als Fächer, umschließt den Baum in jeder Aufnahme, kleiner als das Rechteck', async () => {
  const { huelle, aufnahmePunkte } = await import('./baum-impostor.js');
  const { umrissFlaeche } = await import('./impostor-umriss.js');
  const g = new THREE.ConeGeometry(2, 10, 12).translate(0, 5, 0);   // Fichte: Kegel
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.5), 3));
  const renderer = rendererProbe();
  renderer.capabilities.maxTextureSize = 1024;   // px 128 → Rand 3 Texel ≈ 0,24 m
  const a = createBaumImpostor({ renderer, baeume: [{ art: 'f', geometrie: g }], richtungen: 4, px: 128 });
  const q = a.geometrie('f');
  assert.equal(q.attributes.position.count, 8);
  assert.deepEqual(Array.from(q.attributes.impUmr.array).filter((_, i) => i % 3 === 0), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(q.index.count, 18);
  const daten = a.atlas.umriss.image.data, S = q.attributes.impUmr.array[2], p = g.attributes.position.array;
  const [x0, x1, y0, y1] = huelle(p, 5, S, 4, 3 * (2 * S) / 128);   // Rechteck mit gleichem Rand
  for (let k = 0; k < 8; k++) {
    const roh = daten.subarray(k * 32, k * 32 + 32), poly = roh.filter((_, i) => i % 4 < 2), pk = aufnahmePunkte(p, 5, k, 4);
    for (let i = 0; i < pk.length; i += 2) for (let e = 0; e < 8; e++) {   // jeder Punkt links jeder Kante (gegen den Uhrzeigersinn)
      const ax = poly[2 * e], ay = poly[2 * e + 1], bx = poly[(2 * e + 2) % 16], by = poly[(2 * e + 3) % 16];
      if (Math.hypot(bx - ax, by - ay) > 1e-6) assert.ok((bx - ax) * (pk[i + 1] - ay) - (by - ay) * (pk[i] - ax) >= -1e-4 * S, `Aufnahme ${k}: Punkt draußen`);
    }
    if (k < 4) assert.ok(umrissFlaeche(poly) < 0.75 * (x1 - x0) * (y1 - y0), `Aufnahme ${k}: nicht enger als das Rechteck`);
  }
  a.dispose(); g.dispose();
});
