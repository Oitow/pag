// SessionStart-Hook für Claude: zeigt jeder neuen Sitzung automatisch, wo wir stehen.
// Ersetzt das Merken von `/start` – die Ausgabe landet im Kontext (kurz halten, < 30 Zeilen).
// Auch von Hand nutzbar (jede KI): `node tools/ki/sitzung.mjs`
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const lies = (p) => { try { return readFileSync(join(root, p), 'utf8'); } catch { return ''; } };
const sh = (c) => { try { return execSync(c, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };

// Text unter "## <titel>" bis zur nächsten "## "-Überschrift
function abschnitt(text, titel) {
  const start = text.search(new RegExp(`^## ${titel}`, 'm'));
  if (start < 0) return '';
  const rest = text.slice(start).split('\n').slice(1);
  const ende = rest.findIndex((z) => z.startsWith('## '));
  return (ende < 0 ? rest : rest.slice(0, ende)).join('\n').trim();
}

const branch = sh('git branch --show-current') || '(kein Branch)';
const offen = sh('git status --porcelain').split('\n').filter(Boolean).length;
const stand = lies('docs/STAND.md');
const arbeit = lies('docs/ARBEIT.md').split('\n').filter((z) => /^\| (?!Bereich|---)/.test(z));

const aus = [
  `PAG-Sitzung · Branch ${branch}${offen ? ` · ${offen} ungesicherte Änderung(en)` : ''}`,
  branch === 'main' ? 'ACHTUNG: auf main – vor Änderungen einen eigenen Branch anlegen.' : null,
  '',
  'Nächster Schritt laut docs/STAND.md:',
  abschnitt(stand, 'Nächster Schritt') || '(leer)',
  '',
  'Belegt laut docs/ARBEIT.md (nicht anfassen, außer es ist deiner):',
  ...arbeit.map((z) => '- ' + z.split('|').slice(1, 4).map((s) => s.trim()).join(' · ')),
  '',
  'Für Goi: Ergebnis zuerst, kurz, Pages-Link. Nebenideen mit /parken sichern statt abschweifen.',
].filter((z) => z !== null);

process.stdout.write(aus.join('\n') + '\n');
