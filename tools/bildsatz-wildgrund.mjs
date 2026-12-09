// Fester Licht-Bildsatz für Wildgrund (docs/plaene/LICHT-GRAFIK.md): 2 Seeds × 2 Szenen × 3 Lichtstimmungen, Hochformat 390×700.
// Aufruf: node tools/bildsatz-wildgrund.mjs <name> [--query "&belichtung=1.2"]  → docs/bilder/licht/<name>.png (Kontaktbogen)
//         Einzelbilder: <tmp>/bildsatz-<name>/<seed>-<szene>-<licht>.png · Messzeile je Bild: Mittel und 5-%-Dunkelwert der Bildmitte (0–255)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(ROOT + '/package.json')('playwright');
const { freierPort } = await import('./freier-port.mjs');
const name = process.argv[2];
if (!name || name.startsWith('--')) { console.log('Aufruf: node tools/bildsatz-wildgrund.mjs <name> [--query "&x=y"]'); process.exit(2); }
const qi = process.argv.indexOf('--query'), extra = qi > 0 ? process.argv[qi + 1] : '';
const SEEDS = [1337, 7], LICHT = { mittag: [12, 'klar'], abend: [17.5, 'klar'], bedeckt: [13, 'bewoelkt'] };   // [Ortszeit, Wetter]
const tmp = path.join(process.env.CLAUDE_SCRATCH || os.tmpdir(), 'bildsatz-' + name); fs.mkdirSync(tmp, { recursive: true });

const port = await freierPort();
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 700 } });
await ctx.route(/three@([\d.]+)\/(build|examples)\/(.*)$/, (route) => {   // three.js lokal statt CDN (Cloud ohne Netz)
  const m = route.request().url().match(/three@([\d.]+)\/(build|examples)\/(.*)$/);
  const d = path.join(ROOT, 'node_modules/three', m[2], m[3]);
  return fs.existsSync(d) ? route.fulfill({ path: d, contentType: 'application/javascript' }) : route.continue();
});
const page = await ctx.newPage();
const fehler = [];
page.on('pageerror', (e) => fehler.push(e.message));
const E = (fn, a) => page.evaluate(fn, a);
const warte = (ms) => new Promise((r) => setTimeout(r, ms));
const bereit = async () => { for (let i = 0; i < 400 && !(await E(() => { try { return !!window.__erde?.stunde && window.__erde.kacheln.offen < 4; } catch { return false; } })); i++) await warte(300); };

// Gegenhang: Kamera 13 m Ost / 4 m Süd vom Start, Blick auf den Punkt 55 m Ost (lokale Nahwelt-Meter)
const gegenhang = (uhr) => E((uhr) => {
  const W = window.__erde, n = W.nahwelt, c = W.cam, p = n.zuLokal(c.x, c.y, c.z);
  const sx = p.x + 13, sz = p.z - 4, zx = p.x + 55, zz = p.z;
  const a = n.zuWelt(sx, n.bodenHoehe(sx, sz), sz), b = n.zuWelt(zx, n.bodenHoehe(zx, zz), zz);
  W.springe(a, b.map((v, i) => v - a[i]));
  const l = Math.hypot(...a); W.zw.stelleOrtszeit(a.map((v) => v / l), uhr);   // Sprung setzt die Uhr zurück → gleiche Ortszeit wie am Start
}, uhr);
const bilder = [];
for (const seed of SEEDS) for (const [licht, [uhr, wetter]] of Object.entries(LICHT)) {
  await page.goto(`http://127.0.0.1:${port}/labore/erde/index.html?neu=1&debug=1&seed=${seed}&uhr=${uhr}&wetter=${wetter}${extra}`, { waitUntil: 'load', timeout: 120000 });
  await bereit(); await warte(3500);
  for (const szene of ['start', 'gegenhang']) {
    if (szene === 'gegenhang') { await gegenhang(uhr); await warte(4500); }
    const datei = path.join(tmp, `${seed}-${szene}-${licht}.png`);
    await page.screenshot({ path: datei });
    bilder.push({ seed, szene, licht, datei });
  }
}
await browser.close(); srv.kill();

// Kontaktbogen: Zeilen = Seed × Szene, Spalten = Licht (halbe Größe), per Python/PIL
const ziel = path.join(ROOT, 'docs/bilder/licht', name + '.png'); fs.mkdirSync(path.dirname(ziel), { recursive: true });
const py = `
import json,sys
from PIL import Image
b=json.loads(sys.argv[1]); w,h=195,350; zeilen=[(s,z) for s in (1337,7) for z in ('start','gegenhang')]; spalten=['mittag','abend','bedeckt']
o=Image.new('RGB',(w*3+8*2,h*4+8*3),(255,255,255))
for e in b:
    voll=Image.open(e['datei']).convert('L'); W,H=voll.size; px=sorted(voll.crop((0,int(H*0.25),W,int(H*0.75))).getdata())
    print(e['seed'],e['szene'].ljust(9),e['licht'].ljust(7),'Mittel',round(sum(px)/len(px)),'Dunkel5%',px[len(px)//20])
    im=Image.open(e['datei']).convert('RGB').resize((w,h)); r=zeilen.index((e['seed'],e['szene'])); c=spalten.index(e['licht'])
    o.paste(im,(c*(w+8),r*(h+8)))
o.quantize(256).save(sys.argv[2],optimize=True)`;
await new Promise((r, f) => spawn('python3', ['-c', py, JSON.stringify(bilder), ziel], { stdio: 'inherit' }).on('exit', (c) => (c ? f(new Error('PIL')) : r())));
console.log('Kontaktbogen:', path.relative(ROOT, ziel), fehler.length ? 'Seitenfehler: ' + fehler.slice(0, 3).join(' | ') : 'keine Seitenfehler');
