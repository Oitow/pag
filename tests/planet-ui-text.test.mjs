// Wildgrund-Leiste: „<Symbol> <Name>“ wird in Symbol (groß) und Beschriftung (klein) geteilt – Erweiterungen rufen welt.knopf so auf.
import test from 'node:test';
import assert from 'node:assert/strict';
import { teileText } from '../labore/erde/js/planet-ui.js';

test('Symbol-Wort und Name werden getrennt', () => {
  assert.deepEqual(teileText('🔨 Bauen'), { symbol: '🔨', name: 'Bauen' });
  assert.deepEqual(teileText('☄ Einschlag'), { symbol: '☄', name: 'Einschlag' });
});
test('nur Symbol oder nur Name bleiben heil', () => {
  assert.deepEqual(teileText('🔇'), { symbol: '🔇', name: '' });
  assert.deepEqual(teileText('Am Feuer warten'), { symbol: '', name: 'Am Feuer warten' });
  assert.deepEqual(teileText(''), { symbol: '', name: '' });
});
