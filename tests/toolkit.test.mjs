import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import path from 'node:path';
import {D} from '../projekt/toolkit/bestand.js';
import {leseRegister,importe} from '../projekt/toolkit/register.js';
import {karte} from '../projekt/toolkit/karte.js';

const datei=p=>readFileSync(p,'utf8');
test('Toolkit liest alle vier Quellen und erkennt einen Versionswechsel',()=>{
 const quellen=['engine/KATALOG.md','labore/erde/js/erweiterungen.js','engine/spiel/module-register.js','projekt/zentrale/catalog.ts'].map(datei);
 const daten=leseRegister(quellen,new Set(['engine/core/rng.test.mjs']));
 assert.equal(daten.K.length,quellen[0].split('\n### ').length-1);
 assert.ok(daten.K.find(x=>x[0]==='rng')[3]);
 assert.throws(()=>leseRegister([quellen[0]+'\n### Abgebrochen',...quellen.slice(1)],new Set()),/unvollständig/);
 assert.ok(daten.wg.some(x=>x[0]==='createTiere'));
 assert.ok(daten.register.some(x=>x[0]==='welt'));
 assert.ok(daten.demos.some(x=>x[0]==='kreaturen'));
 const file='engine/models/kreaturen/wolf.js';
 assert.ok(importe(file,datei(file)).includes('engine/core/rng.js'));
 const neu=quellen[0].replace(' · v'+daten.K[0][4]+' · ',' · v88.1.1 · ');
 assert.equal(leseRegister([neu,...quellen.slice(1)],new Set()).K[0][4],'88.1.1');
 for(const [,,,teile] of D.topics)for(const [,,p] of teile)assert.ok(existsSync(p),p);
});
test('Revierkarte nutzt echte Inseln und prüft Wasser und Abstand',()=>{
 const a=karte(1337), b=karte(42);
 assert.notDeepEqual(a.bio,b.bio);
 for(const w of [a,b]){
   assert.ok(w.candidates.length>0);
   assert.ok(w.candidates.some(([,d,f])=>d>=24&&f<=9));
   assert.ok(w.candidates.every(([i])=>!(w.flags[i]&7)));
 }
});
test('PAG mobil · Register, Kartenwechsel, Bericht, Kopierhilfe und gespeichertes Testlog', {timeout:130000}, async t=>{
 const {chromium}=await import('playwright');
 const server=createServer((req,res)=>{
   const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const name=path.resolve('.','.'+p+(p.endsWith('/')?'index.html':''));
   if(!name.startsWith(process.cwd()+path.sep)){res.writeHead(403).end();return}
   try{
    res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.svg':'image/svg+xml'})[path.extname(name)]||'text/plain; charset=utf-8');
    res.end(readFileSync(name));
   }catch{res.writeHead(404).end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>server.close());
 const root='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({executablePath:process.env.PAG_CHROME||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 t.after(()=>browser.close());
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const fehler=[];p.on('pageerror',e=>fehler.push(String(e)));
 p.setDefaultTimeout(12000);
 await p.goto(root+'projekt/toolkit/');
 await p.locator('#liveInfo[data-ok=ja]').waitFor();
 await p.getByRole('button',{name:'Register',exact:true}).click();
 await p.fill('#searchFiles','kreaturen/wolf.js');
 await p.locator('#records .entry').first().waitFor();
 await p.locator('#records summary').first().click();
 await p.locator('#records').getByText(/lokale Abhängigkeiten/).first().waitFor();
 // Einen neuen Pages-Stand simulieren, ohne den Tab oder die Suchanfrage zu verlieren.
 const stand='abcd0123'.repeat(5);
 await p.route('**/stand.json*',r=>r.fulfill({json:{revision:stand,tests:['','engine/core/rng.test.mjs']}}));
 await p.click('#aktuell');
 await p.waitForFunction(()=>!document.querySelector('#aktuell').disabled);
 assert.match(await p.innerText('#liveInfo'),/abcd012/);
 await p.route('**/engine/KATALOG.md*',r=>r.fulfill({status:503,body:'offline'}));
 await p.click('#aktuell');
 await p.locator('#liveInfo[data-ok=nein]').waitFor();
 await p.locator('#records .entry').first().waitFor();
 assert.equal(await p.inputValue('#searchFiles'),'kreaturen/wolf.js');
 await p.click('[aria-controls=map]');
 const vorher=await p.innerText('#counts');
 await p.locator('#seeds button').last().click();
 assert.notEqual(await p.innerText('#counts'),vorher);
 assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 // Schneller Vertragstest mit definierten Werten, unabhängig von der GPU des CI-Rechners.
 await p.route('**/labore/erde/**',r=>r.fulfill({contentType:'text/html',body:'<script>window.pagDiagnose=()=>({bilder:60,fps:47.2,p95:35.5,text:"Messung 47.2 FPS · 123 Draw Calls"})</script>'}));
 await p.goto(root);
 await p.locator('.pag-toolkit').waitFor();
 await p.getByRole('button',{name:'Biome starten',exact:true}).click();
 if(await p.getByText('Trotzdem laden').count())await p.getByText('Trotzdem laden').click();
 await p.waitForFunction(()=>!!document.querySelector('iframe')?.contentWindow.pagDiagnose);
 await p.locator('.pag-bug').click();
 await p.locator('.bericht').waitFor();
 assert.equal(await p.inputValue('[name=fps]'),'47.2');
 assert.equal(await p.inputValue('[name=p95]'),'35.5');
 assert.equal(await p.inputValue('[name=result]'),'Mit Problemen');
 await p.fill('[name=notes]','Karren am Hang');
 await p.click('.bericht .neu');
 await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
 await p.click('.bericht .kopie');
 assert.match(await p.inputValue('.bericht textarea'),/Karren am Hang[\s\S]+123 Draw Calls/);
 await p.click('dialog button[type=submit]');
 await p.locator('dialog[open]').waitFor({state:'detached'});
 const eintrag=await p.evaluate(()=>Object.values(JSON.parse(localStorage['pag.wildgrund.zentrale.v1']).rows).find(r=>r.kind==='Test'));
 assert.match(eintrag.notes,/Karren am Hang[\s\S]+123 Draw Calls/);
 assert.equal(eintrag.fps,'47.2');
 // Prüfe auch das echte Spiel. Die Software-GPU liefert keine Referenzwerte fürs Handy.
 await p.unroute('**/labore/erde/**');
 await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',route=>{
   const pfad=new URL(route.request().url()).pathname.split('0.170.0/')[1];
   return route.fulfill({path:path.join('node_modules/three',pfad),contentType:'text/javascript'});
 });
 await p.goto(root+'labore/erde/?ort=wald&seed=1337&test=1',{timeout:30000});
 await p.waitForFunction(()=>window.pagDiagnose?.().bilder>=2,null,{timeout:35000,polling:500});
 await p.evaluate(()=>document.getElementById('bBugreport').click());
 const echt=await p.inputValue('#bugText');
 assert.match(echt,/Seed 1337/);
 assert.match(echt,/FPS Ø [0-9.]+ · P95 [0-9.]+ ms/);
 assert.match(echt,/Draw Calls \d+ · Dreiecke \d+/);
 assert.doesNotMatch(echt,/NaN|undefined/);
 assert.deepEqual(fehler,[]);
});
