// Durchlauf-Test der ersten Stunde im echten Browser (Standardstart von labore/erde/, ?test=1).
// Lage-Werte (Inventar, Feuer, Sonne, Fluss) werden über den Test-Zugang window.__ersteStunde gesetzt;
// geprüft wird Zustand + Ziel-Satz im HUD (#tbZeile) + keine Konsolenfehler. Aufruf: npm run test:durchlauf
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { freierPort } from '../tools/freier-port.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const THREE_LOKAL = path.join(ROOT, 'node_modules', 'three');
const THREE_VERSION = fs.existsSync(THREE_LOKAL) ? JSON.parse(fs.readFileSync(path.join(THREE_LOKAL, 'package.json'), 'utf8')).version : null;

const port = await freierPort();
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const chromePfad = process.env.PAG_CHROME || (fs.existsSync(chromium.executablePath()) ? undefined : (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined));
const browser = await chromium.launch({ executablePath: chromePfad, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

let fehler = 0;
const ende = (code) => { browser.close().catch(() => {}); srv.kill(); process.exit(code); };
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
if (THREE_VERSION) await page.route(/three@([\d.]+)\/(build|examples)\/(.*)$/, (route, req) => {
  const m = req.url().match(/three@([\d.]+)\/(build|examples)\/(.*)$/);
  const datei = path.join(THREE_LOKAL, m[2], m[3]);
  if (m[1] !== THREE_VERSION || !fs.existsSync(datei)) return route.continue();
  route.fulfill({ path: datei, contentType: 'application/javascript' });
});
const meldungen = [];
page.on('console', (m) => { if (m.type() === 'error') meldungen.push('console: ' + m.text()); });
page.on('pageerror', (e) => meldungen.push('pageerror: ' + e.message));

// [erwarteter Zustand, Lage-Werte vorher setzen, Teil des Ziel-Satzes]
const FOLGE = [
  ['material', {}, 'Sammle'],
  ['werkzeug', { steine: 2, stoecke: 2 }, 'Steinaxt'],
  ['feuer', { steine: 2, stoecke: 2, hatAxt: true }, 'Steinring'],
  ['nacht', { hatAxt: true, feuerBrennt: true, sonne: 1 }, 'nachts'],
  ['nacht', { hatAxt: true, feuerBrennt: true, sonne: -0.5 }, 'nachts'],     // Nacht bricht an: noch nicht überstanden
  ['morgen', { hatAxt: true, feuerBrennt: true, sonne: 0.5 }, 'Fluss'],
  ['fluss', { hatAxt: true, sonne: 0.5, amFluss: true }, 'Furt'],
  ['angekommen', { hatAxt: true, sonne: 0.5, amFluss: true, flussGequert: true }, 'überstanden'],
];

try {
  await page.goto(`http://127.0.0.1:${port}/labore/erde/index.html?test=1`, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.__ersteStunde, null, { timeout: 40000 });
  console.log('✓ Standardstart: Test-Zugang da');
  for (const [soll, lage, satz] of FOLGE) {
    await page.evaluate((l) => window.__ersteStunde.setze(l), lage);
    let ist = '', hud = '';
    try {
      await page.waitForFunction(([s, t]) => window.__ersteStunde.zustand().schritt === s && (document.getElementById('tbZeile')?.textContent || '').includes(t),
        [soll, satz], { timeout: 12000, polling: 200 });
    } catch { /* unten melden */ }
    ist = await page.evaluate(() => window.__ersteStunde.zustand().schritt);
    hud = await page.evaluate(() => (document.getElementById('tbZeile')?.textContent || '').trim());
    const ok = ist === soll && hud.includes(satz);
    if (!ok) fehler++;
    console.log(`${ok ? '✓' : '✗'} ${soll}${ok ? '' : ` (Zustand: ${ist}, HUD: „${hud}“, erwartet „…${satz}…“)`}`);
    if (!ok) break;
  }
} catch (e) { fehler++; console.log('✗ ' + e.message.split('\n')[0]); }
const echt = [...new Set(meldungen)];
if (echt.length) { fehler++; console.log('✗ Konsolenfehler:\n   ' + echt.slice(0, 8).join('\n   ')); } else console.log('✓ keine Konsolenfehler');
ende(fehler ? 1 : 0);
