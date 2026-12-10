// Durchlauf-Test der ersten Stunde im echten Browser (headless Chromium, SwiftShader).
// Aufruf: npm run durchlauf [-- --seed 7,1337]   (nicht Teil von npm test – dauert pro Seed ~1–3 min)
// Prüft die Zustandsfolge material → werkzeug → feuer → nacht → morgen → fluss → angekommen und den Spielstand (Neuladen ohne ?neu=1).
// Nutzt window.__erde (planet.js, nur mit ?debug=1). Ohne ?test=1, weil test den Spielstand abschaltet (dann wäre Schritt 6 nicht prüfbar).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { freierPort } from './freier-port.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const SEEDS = opt('seed', '7,1337').split(',').map(Number);

const port = await freierPort();
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 700));
const chrome = process.env.PAG_CHROME || (fs.existsSync(chromium.executablePath()) ? undefined : '/usr/bin/google-chrome');
const browser = await chromium.launch({ executablePath: chrome, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const THREE_LOKAL = path.join(ROOT, 'node_modules', 'three');

let alleGruen = true;
const warte = (ms) => new Promise(r => setTimeout(r, ms));

async function lauf(seed) {
  console.log(`\n== Seed ${seed} ==`);
  const ctx = await browser.newContext({ viewport: { width: 240, height: 160 } });   // klein = mehr Bilder/s im Software-Renderer (Software-Renderer ist langsam)
  await ctx.route(/three@([\d.]+)\/(build|examples)\/(.*)$/, (route, req) => {
    const m = req.url().match(/three@([\d.]+)\/(build|examples)\/(.*)$/);
    const datei = path.join(THREE_LOKAL, m[2], m[3]);
    return fs.existsSync(datei) ? route.fulfill({ path: datei, contentType: 'application/javascript' }) : route.continue();
  });
  const page = await ctx.newPage();
  const fehler = [];
  page.on('pageerror', e => fehler.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') fehler.push('console: ' + m.text()); });
  const url = (neu) => `http://127.0.0.1:${port}/labore/erde/index.html?${neu ? 'neu=1&' : ''}debug=1&seed=${seed}`;
  const E = (fn, arg) => page.evaluate(fn, arg);
  const stunde = () => E(() => window.__erde.stunde);
  const warteBis = async (bed, ms = 30000) => {   // Bedingung im Browser, prüft alle 250 ms
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await E(bed)) return true; await warte(250); }
    return false;
  };
  // Blick drehen: Zeigerereignisse direkt auf dem Canvas (HUD-Elemente fangen bei kleinem Fenster sonst die Maus ab)
  const ziehe = (x0, y0, x1, y1) => E(([a, b, c, d]) => {
    const cv = document.querySelector('canvas'), opt = { pointerId: 7, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true };
    cv.dispatchEvent(new PointerEvent('pointerdown', { ...opt, clientX: a, clientY: b }));
    for (let i = 1; i <= 6; i++) window.dispatchEvent(new PointerEvent('pointermove', { ...opt, clientX: a + (c - a) * i / 6, clientY: b + (d - b) * i / 6 }));
    window.dispatchEvent(new PointerEvent('pointerup', { ...opt, clientX: c, clientY: d }));
  }, [x0, y0, x1, y1]);
  const berichte = [];
  let tag = '';
  async function schritt(name, fn) {
    name += tag;
    const t0 = Date.now();
    let ok = false, text = '';
    try { const r = await fn(); ok = r.ok; text = r.text; } catch (e) { text = 'Ausnahme: ' + e.message; }
    const status = ok === 'uebersprungen' ? '–' : ok ? '✔' : '✘';
    if (ok !== true && ok !== 'uebersprungen') alleGruen = false;
    console.log(`${status} ${name} – ${text} (${Date.now() - t0} ms)`);
    berichte.push(ok);
    return ok;
  }
  const schrittIst = async (soll, ms = 8000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if ((await stunde())?.schritt === soll) return true; await warte(250); }
    return false;
  };
  const zielText = async () => (await stunde())?.ziel ?? '?';

  const bisMorgen = async () => {
  // 1 Laden
  await schritt('laden/material', async () => {
    await page.goto(url(true), { waitUntil: 'load', timeout: 120000 });
    const da = await warteBis(() => !!window.__erde?.stunde, 120000);
    if (!da) return { ok: false, text: 'window.__erde.stunde nicht da' };
    const sp = await E(() => window.__erde.spieler);
    const s = await stunde();
    return { ok: s.schritt === 'material' && sp.gehen && !sp.tot, text: `${s.schritt}: ${s.ziel} | gehen=${sp.gehen} tot=${sp.tot}` };
  });

  // 2 Material → Werkzeug → Feuer-Ziel
  await schritt('werkzeug', async () => {
    await E(() => { window.__erde.inventar.gib('steine', 4); window.__erde.inventar.gib('stoecke', 4); });
    const ok = await schrittIst('werkzeug');
    return { ok, text: await zielText() };
  });
  // Feuer braucht 2 Steine + 2 Stöcke (Ring + Holz); Reserve ist oben schon drin (4+4), Axt dazu
  await schritt('feuer-ziel (Axt)', async () => {
    await E(() => window.__erde.inventar.gib('axt', 1));
    const ok = await schrittIst('feuer');
    return { ok, text: await zielText() };
  });

  // 3 Feuer: Blick nach unten (Maus ziehen), Knopf klicken (Ring), erneut klicken (Stöcke), R halten (Funken)
  await schritt('feuer anzünden', async () => {
    for (let i = 0; i < 2; i++) await ziehe(120, 20, 120, 150);
    const knopfSichtbar = await warteBis(() => !document.getElementById('bHandfeuer').hidden, 8000);
    if (!knopfSichtbar) return { ok: false, text: 'Handfeuer-Knopf bleibt unsichtbar' };
    const klick = () => E(() => document.getElementById('bHandfeuer').click());
    const phase = () => E(() => window.__erde.handfeuer?.phase);
    let p1 = 'leer';
    for (let versuch = 0; versuch < 8 && p1 !== 'ring'; versuch++) {   // Platz muss trocken und eben sein: Blick drehen und neu zielen
      if (versuch) { await ziehe(120, 80, 120 + 45 * (versuch % 2 ? 1 : 3), 100); await warte(500); }
      await klick(); await warte(1200); p1 = await phase();
    }            // leer → ring (2 Steine) – braucht Bodentreffer ≤ 4,4 m
    if (p1 !== 'ring') return { ok: false, text: `Phase nach 1. Klick: ${p1} (erwartet ring) | Meldung: ${await E(() => document.getElementById('meldung')?.textContent)} | Inventar ${await E(() => [window.__erde.inventar.zaehle('steine'), window.__erde.inventar.zaehle('stoecke')])}` };
    let p2 = 'ring';   // ring → holz (2 Stöcke) – Feuerstelle muss im Blick sein: wie ein Spieler gezielt nachzielen
    // Winkel (rad) vom Blick der Figur (`blick`, damit prüft das Spiel) zur Feuerstelle, waagerecht und senkrecht.
    // Nicht die Render-Kamera: Die Schulterkamera blickt auf einen Punkt 12 m voraus, nah weicht sie vom Blick ab.
    const winkelZumRing = () => E(() => {
      const e = window.__erde, o = e.handfeuer?.ort; if (!o || !e.blick) return null;
      const V = e.cam.constructor, c = e.cam, f = e.blick.clone().normalize(), oben = c.clone().normalize();
      const re = new V().crossVectors(f, oben).normalize(), hoch = new V().crossVectors(re, f);
      const r = Math.hypot(o[0], o[1], o[2]);
      const d = new V(o[0] + o[0] / r * 0.2 - c.x, o[1] + o[1] / r * 0.2 - c.y, o[2] + o[2] / r * 0.2 - c.z);
      return [Math.atan2(d.dot(re), d.dot(f)), Math.atan2(d.dot(hoch), d.dot(f))];
    });
    const vz = [1, 1];   // Zieh-Vorzeichen je Achse; dreht sich um, wenn der Winkel wächst
    for (let versuch = 0; versuch < 8 && p2 !== 'holz'; versuch++) {
      if (versuch) {
        const w = await winkelZumRing();
        if (w) {
          await ziehe(120, 80, 120 - vz[0] * w[0] / 0.004, 80 + vz[1] * w[1] / 0.004); await warte(800);
          const w2 = await winkelZumRing();
          for (let a = 0; a < 2; a++) if (w2 && Math.abs(w2[a]) > Math.abs(w[a]) + 0.02) vz[a] = -vz[a];
        } else { await ziehe(120, 80, 120, 80 + (versuch % 2 ? -25 : 45)); await warte(500); }
      }
      await klick(); await warte(1200); p2 = await phase();
    }
    if (p2 !== 'holz') return { ok: false, text: `Phase nach 2. Klick: ${p2} (erwartet holz) | Meldung: ${await E(() => document.getElementById('meldung')?.textContent)}` };
    await page.keyboard.down('KeyR');
    const brennt = await warteBis(() => ['flamme', 'glut'].includes(window.__erde.handfeuer?.phase), 30000);
    await page.keyboard.up('KeyR');
    const ok = brennt && await schrittIst('nacht', 10000);
    return { ok, text: `${await zielText()} | Phase ${await phase()}` };
  });

  // 4 Nacht → Morgen (Uhr am Ort vorstellen)
  await schritt('nacht überstehen', async () => {
    await E(() => { const e = window.__erde; e.zw.stelleOrtszeit(e.spieler.oben, 23.5); });
    const dunkel = await warteBis(() => window.__erde.zw.sonne.dot({ x: window.__erde.spieler.oben[0], y: window.__erde.spieler.oben[1], z: window.__erde.spieler.oben[2] }) < -0.05, 5000);
    await warte(1500);   // ein paar Bilder Nacht, damit der Dunkel-Merker greift
    const tot = (await E(() => window.__erde.spieler)).tot;
    await E(() => { const e = window.__erde; e.zw.stelleOrtszeit(e.spieler.oben, 8); });
    const ok = !tot && dunkel && await schrittIst('morgen', 10000);
    return { ok, text: `${await zielText()} | dunkel=${dunkel} tot=${tot}` };
  });

  };
  await bisMorgen();

  // 5 Fluss
  // Orte.fluss ist der Mittelpunkt der größten Flusszelle; die echte Rinne liegt meist daneben → in der Umgebung eine Stelle mit probe().fluss suchen
  const flussDir = await E(() => {
    const e = window.__erde, R = e.planet.radius, d0 = e.orte.fluss.clone().normalize().toArray();
    const a = [-d0[1], d0[0], 0], la = Math.hypot(a[0], a[1]) || 1, u = a.map(v => v / la);
    const b = [d0[1] * u[2] - d0[2] * u[1], d0[2] * u[0] - d0[0] * u[2], d0[0] * u[1] - d0[1] * u[0]];
    for (const r of [0, 20, 50, 100, 200, 400, 800, 1500]) for (let k = 0; k < (r ? 16 : 1); k++) {
      const w = k / 16 * 2 * Math.PI, t = r / R, n = d0.map((v, i) => v + t * (Math.cos(w) * u[i] + Math.sin(w) * b[i])), l = Math.hypot(...n);
      const p = e.planet.probe(n[0] / l, n[1] / l, n[2] / l, 1);
      if (p.fluss) return { d: n.map(v => v / l), abstand: r, gefunden: true };
    }
    return { d: d0, abstand: 0, gefunden: false };
  });
  await schritt('fluss erreicht', async () => {
    const ok0 = await E((d) => window.__erde.springe(d, null), flussDir.d);
    const ok = ok0 && await schrittIst('fluss', 15000);
    const sp = await E(() => window.__erde.spieler);
    return { ok, text: `${await zielText()} | Rinne ${flussDir.gefunden ? flussDir.abstand + ' m von orte.fluss' : 'NICHT gefunden'} wasser=${JSON.stringify(sp.wasser)}` };
  });
  await schritt('angekommen (Fluss umgangen, >400 m weg)', async () => {
    await E((d) => {   // 600 m tangential vom Fluss weg
      const R = window.__erde.planet.radius, a = [-d[1], d[0], 0], l = Math.hypot(a[0], a[1]) || 1, t = 600 / R;
      const n = d.map((v, i) => v + (a[i] / l) * t);
      window.__erde.springe(n, null);
    }, flussDir.d);
    const ok = await schrittIst('angekommen', 15000);
    return { ok, text: await zielText() };
  });

  // 6 Speichern, Neuladen ohne neu=1
  await schritt('neuladen: Schritt, Inventar, Standort', async () => {
    // sichere() speichert sofort; der Standort wird dabei frisch gelesen (planet.js ortJetzt). Kurz nachwarten, falls der Spieler noch fällt.
    const gespeichert = () => E(() => {
      const e = window.__erde, R = e.planet.radius, c = e.cam;
      e.sichere();
      for (const k of Object.keys(localStorage)) {
        let o; try { o = JSON.parse(localStorage.getItem(k)); } catch { continue; }
        const ort = o?.d?.ort;   // Format engine/core/speicher.js: { v, t, d }
        if (ort?.cam) { const l = Math.hypot(...ort.cam), cl = c.length(); return Math.hypot(...ort.cam.map((v, i) => v / l - [c.x, c.y, c.z][i] / cl)) * R; }
      }
      return null;
    });
    let sm = await gespeichert();
    const t0 = Date.now();
    while ((sm == null || sm > 3) && Date.now() - t0 < 20000) { await warte(2000); sm = await gespeichert(); }
    const sichereOk = `Standort nach ${Math.round((Date.now() - t0) / 1000)} s gespeichert: ${sm == null ? 'nie' : sm.toFixed(1) + ' m daneben'}`;
    const vor = await E(() => ({ cam: window.__erde.cam.toArray(), inv: ['steine', 'stoecke', 'axt'].map(i => window.__erde.inventar.zaehle(i)), schritt: window.__erde.stunde.schritt, tot: window.__erde.spieler.tot }));
    const blob = await E(() => { for (const k of Object.keys(localStorage)) { try { const o = JSON.parse(localStorage[k]); if (o?.d?.inventar) return `Speicher: Inventar ${JSON.stringify(o.d.inventar.plaetze.filter(Boolean))} ort=${!!o.d.ort} stunde=${o.d.stunde?.schritt}`; } catch {} } return 'kein Spielstand'; });
    await page.goto(url(false), { waitUntil: 'load', timeout: 120000 });
    await warteBis(() => !!window.__erde?.stunde, 120000);
    const lesen = () => E(() => ({ cam: window.__erde.cam.toArray(), inv: ['steine', 'stoecke', 'axt'].map(i => window.__erde.inventar.zaehle(i)), schritt: window.__erde.stunde.schritt }));
    const R = await E(() => window.__erde.planet.radius), rVor = Math.hypot(...vor.cam);
    const abst = (n) => Math.hypot(...vor.cam.map((v, i) => v / rVor - n.cam[i] / Math.hypot(...n.cam))) * R;
    let nach = await lesen(), meter = abst(nach);
    for (let i = 0; i < 20 && meter >= 3; i++) { await warte(2000); nach = await lesen(); meter = abst(nach); }   // Wiederherstellung läuft nach dem Laden asynchron
    const abstand = Math.hypot(...vor.cam.map((v, i) => v - nach.cam[i]));
    const gleichSchritt = vor.schritt === nach.schritt, gleichInv = vor.inv.join() === nach.inv.join();
    return { ok: gleichSchritt && gleichInv && meter < 3,
      text: `vor Neuladen tot=${vor.tot} ${blob} → geladen ${await E(() => JSON.stringify(window.__erde.inventar.zustand().plaetze.filter(Boolean)))} | Schritt ${vor.schritt}→${nach.schritt}, Inventar ${vor.inv}→${nach.inv}, Standort-Abstand ${meter.toFixed(1)} m (Raumabstand ${abstand.toFixed(1)}), ${sichereOk}` };
  });

  // 8 Zweiter Lauf (neu=1): Furt durchwaten (Zweig „gequert“) und Regenfolge an derselben Furt
  tag = ' [2. Lauf]';
  await bisMorgen();
  // Furt suchen: Einstieg E (Tiefe 0,35–1,0 m) und trockenes Ufer A (> 25 m weg, weiter vom Heimatplatz weg als E + 15 m)
  const furtFund = await E(() => {
    const e = window.__erde, R = e.planet.radius, heim = e.spieler.heimat, V = (d) => { const l = Math.hypot(...d); return d.map(v => v / l); };
    const probe = (d) => e.planet.probe(d[0], d[1], d[2], 1), abstandM = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])) * R;
    const punkte = [], tiefen = [];
    let maxTiefe = 0, nFluss = 0;
    for (const name of ['fluss', 'flussAb']) {
      const d0 = V(e.orte[name].toArray()), a = V([-d0[1], d0[0], 0]), b = [d0[1] * a[2] - d0[2] * a[1], d0[2] * a[0] - d0[0] * a[2], d0[0] * a[1] - d0[1] * a[0]];
      for (let x = -800; x <= 800; x += 25) for (let y = -800; y <= 800; y += 25) {
        const d = V(d0.map((v, i) => v + (x * a[i] + y * b[i]) / R)), p = probe(d), t = p.wasser - p.h;
        if (p.fluss && Number.isFinite(t)) { nFluss++; maxTiefe = Math.max(maxTiefe, t); if (t >= 0.35 && t <= 1.0) tiefen.push({ d, t }); }
        else if (!p.fluss && (!Number.isFinite(p.wasser) || t < -0.3) && p.h > 2 && p.lava < 0.1) punkte.push(d);
      }
    }
    tiefen.sort((u, v) => Math.abs(u.t - 0.5) - Math.abs(v.t - 0.5));
    for (const E0 of tiefen.slice(0, 60)) {
      const dE = abstandM(E0.d, heim);
      const A = punkte.filter(q => abstandM(q, E0.d) > 25 && abstandM(q, heim) > dE + 15).sort((u, v) => abstandM(u, E0.d) - abstandM(v, E0.d))[0];
      if (A) return { E: E0.d, A, tiefe: E0.t, maxTiefe, nFluss };
    }
    return { E: null, maxTiefe, nFluss, kandidaten: tiefen.length };
  });
  const furtOk = await schritt('furt gefunden (Tiefe 0,35–1,0 m + Gegenufer)', async () => ({
    ok: !!furtFund.E, text: furtFund.E ? `Tiefe ${furtFund.tiefe.toFixed(2)} m (Fluss-Zellen ${furtFund.nFluss}, max ${furtFund.maxTiefe.toFixed(2)} m)` : `KEINE Stelle – Maximaltiefe ${furtFund.maxTiefe.toFixed(2)} m, Fluss-Zellen ${furtFund.nFluss}, Kandidaten ${furtFund.kandidaten}` }));
  if (furtOk) {
    await schritt('gequert: hinein, durchwaten, drüben ankommen', async () => {
      await E((d) => window.__erde.springe(d, null), furtFund.E);
      const nass = await warteBis(() => (window.__erde.spieler.wasser?.tiefe ?? 0) >= 0.3, 20000);
      const w = await E(() => window.__erde.spieler.wasser);
      await warte(2500);   // ein paar Bilder, damit flussNass gesetzt ist
      await E((d) => window.__erde.springe(d, null), furtFund.A);
      const ok = nass && await schrittIst('angekommen', 20000);
      return { ok, text: `${await zielText()} | Wasser im Einstieg ${w ? w.tiefe.toFixed(2) + ' m' : 'keins'}` };
    });
    await schritt('regenfolge: Pegel, Tiefe, Gefahr an derselben Furt', async () => {
      await E((d) => window.__erde.springe(d, null), furtFund.E);
      await warteBis(() => !!window.__erde.spieler.wasser, 10000);
      await warte(1500);
      const vorher = await E(() => ({ w: window.__erde.spieler.wasser, a: window.__erde.spieler.flussAnstieg }));
      for (let i = 0; i < 6; i++) {   // 6 × 8 h Gewitter; Schritte ≤ 24 h (fluss-furt.js), Bilder dazwischen
        await E(() => { window.__erde.zw.wetter.setze('gewitter', true); window.__erde.zw.uhr.vor(8); });
        await warte(1500);
      }
      const nachher = await E(() => ({ w: window.__erde.spieler.wasser, a: window.__erde.spieler.flussAnstieg, tot: window.__erde.spieler.tot }));
      if (!vorher.w || !nachher.w) return { ok: false, text: `kein Wasser am Spieler (vorher ${!!vorher.w}, nachher ${!!nachher.w}), Anstieg ${nachher.a?.toFixed(2)}` };
      const [f0, f1] = [vorher.w.furt, nachher.w.furt];
      const ok = nachher.a > 0.3 && nachher.w.tiefe > vorher.w.tiefe && (f1.gefahr > f0.gefahr || f1.tempo < f0.tempo);
      return { ok, text: `Anstieg ${vorher.a.toFixed(2)}→${nachher.a.toFixed(2)} m, Tiefe ${vorher.w.tiefe.toFixed(2)}→${nachher.w.tiefe.toFixed(2)} m, Gefahr ${f0.gefahr.toFixed(2)}→${f1.gefahr.toFixed(2)}, Tempo ${f0.tempo.toFixed(2)}→${f1.tempo.toFixed(2)}` };
    });
  }
  tag = '';

  // 7 Konsolenfehler
  await schritt('konsolenfehler', async () => {
    const u = [...new Set(fehler)].slice(0, 8);
    return { ok: u.length === 0, text: u.length ? u.join(' | ') : 'keine' };
  });
  await ctx.close();
}

try { for (const s of SEEDS) await lauf(s); }
catch (e) { console.log('✘ Abbruch: ' + e.message); alleGruen = false; }
await browser.close(); srv.kill();
console.log(`\n${alleGruen ? 'GRÜN' : 'ROT'}`);
process.exit(alleGruen ? 0 : 1);
