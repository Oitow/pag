// Wächter: harte Regeln aus AGENTS.md, die nie vom Gedächtnis einer KI abhängen dürfen.
// Als Claude-PreToolUse-Hook: liest das Tool-JSON von stdin, Exit 2 = blockieren (Grund auf stderr geht an Claude zurück).
// `pruefe()` ist reine Logik und hat einen Test in tests/ki-waechter.test.mjs.
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** @returns {string|null} Grund für die Sperre oder null */
export function pruefe(werkzeug, eingabe = {}, branch = '') {
  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(werkzeug)) {
    const pfad = String(eingabe.file_path || eingabe.notebook_path || '').replace(/\\/g, '/');
    if (/(^|\/)dist\//.test(pfad)) return 'dist/ ist generiert – Quelle ändern und `npm run build` laufen lassen.';
    if (/(^|\/)node_modules\//.test(pfad)) return 'node_modules/ nie von Hand ändern.';
    if (/(^|\/)engine\/KATALOG\.md$/.test(pfad)) return 'engine/KATALOG.md nie von Hand ändern – `npm run katalog`.';
  }
  if (werkzeug === 'Bash') {
    for (const teil of String(eingabe.command || '').split(/&&|\|\||;|\n/)) {
      if (/\bgit\s+push\b/.test(teil)) {
        if (/(\s|:)(main|master)(\s|$)/.test(teil)) return 'nie direkt auf main pushen – eigener Branch.';
        if (/\s(--force|-f)(\s|$)/.test(teil)) return 'kein --force; höchstens --force-with-lease auf dem eigenen Branch.';
      }
      if (/\bgit\s+commit\b/.test(teil) && (branch === 'main' || branch === 'master')) {
        return 'nie auf main committen – erst `git switch -c <ki>/<modul>-<thema>`.';
      }
    }
  }
  return null;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  let roh = '';
  for await (const stueck of process.stdin) roh += stueck;
  let ein = {};
  try { ein = JSON.parse(roh); } catch { process.exit(0); }
  let branch = '';
  try {
    branch = execSync('git branch --show-current', { cwd: ein.cwd || process.cwd(), stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch { /* kein Git – egal */ }
  const grund = pruefe(ein.tool_name || '', ein.tool_input || {}, branch);
  if (grund) {
    process.stderr.write(`Blockiert (AGENTS.md): ${grund}\n`);
    process.exit(2);
  }
}
