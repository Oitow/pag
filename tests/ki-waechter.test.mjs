// Wächter-Hook: sperrt, was AGENTS.md verbietet – und nichts anderes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pruefe } from '../tools/ki/waechter.mjs';

test('generierte Dateien sind gesperrt, Quellen nicht', () => {
  assert.ok(pruefe('Write', { file_path: '/home/x/pag/dist/wildgrund.html' }));
  assert.ok(pruefe('Edit', { file_path: 'C:\\pag\\engine\\KATALOG.md' }));
  assert.equal(pruefe('Edit', { file_path: '/home/x/pag/engine/world/bauplan.js' }), null);
  assert.equal(pruefe('Edit', { file_path: '/home/x/pag/labore/distanz/index.html' }), null);
});

test('Push auf main und --force sind gesperrt', () => {
  assert.ok(pruefe('Bash', { command: 'git push origin main' }));
  assert.ok(pruefe('Bash', { command: 'npm test && git push origin HEAD:main' }));
  assert.ok(pruefe('Bash', { command: 'git push -f origin claude/x' }));
});

test('normale Pushes und Branch-Namen mit "main" gehen durch', () => {
  assert.equal(pruefe('Bash', { command: 'git push -u origin claude/kampf-bogen' }), null);
  assert.equal(pruefe('Bash', { command: 'git push origin claude/main-menue' }), null);
  assert.equal(pruefe('Bash', { command: 'git push --force-with-lease origin claude/x' }), null);
  assert.equal(pruefe('Bash', { command: 'git diff main...HEAD' }), null);
});

test('Commit nur auf main gesperrt', () => {
  assert.ok(pruefe('Bash', { command: 'git add -A && git commit -m x' }, 'main'));
  assert.equal(pruefe('Bash', { command: 'git commit -m x' }, 'claude/x'), null);
});
