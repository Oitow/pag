// Licht-Sparen (schatten-cache.js): die gesuchten Stellen müssen im Licht-Baustein der benutzten THREE-Version stehen,
// sonst rechnet jedes Material die beiden Fackel-Punktlichter (meist Stärke 0) und dunkle Richtungslichter voll mit.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { installiereLichtSparen, LICHT_SPAREN } from '../labore/erde/js/schatten-cache.js';

test('Licht-Sparen findet Richtungs- und Punktlicht-Schleife und baut die Bedingung genau einmal ein', () => {
  const vorher = THREE.ShaderChunk.lights_fragment_begin;
  for (const [teil, text] of Object.entries(LICHT_SPAREN)) assert.equal(vorher.split(text).length, 2, `${teil} genau einmal im Baustein`);
  const C = { lights_fragment_begin: vorher };
  assert.deepEqual(installiereLichtSparen(C), { richtung: true, punkt: true });
  const nachher = C.lights_fragment_begin;
  assert.equal(nachher.split('if ( dot( directLight.color, vec3( 1.0 ) ) > 0.0 ) RE_Direct(').length - 1, 2);
  // Spot-Lichter bleiben unberührt, die Punktlicht-Bedingung steht direkt vor der Spot-Schleife
  assert.match(nachher, /if \( dot\( directLight\.color, vec3\( 1\.0 \) \) > 0\.0 \) RE_Direct\([^\n]*\n\t\}\n\t#pragma unroll_loop_end\n#endif\n#if \( NUM_SPOT_LIGHTS > 0 \)/);
});
