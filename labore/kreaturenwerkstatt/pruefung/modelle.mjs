import {chromium} from 'playwright'
import validator from 'gltf-validator'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage()
 await page.goto(new URL('./test.html',import.meta.url).href)
 const varianten=await page.evaluate(()=>window.kombinationen())
 assert.equal(varianten.length,81)
 console.log('Körper und beide Plätze kombiniert',varianten.length)
 for(const auswahl of [
 ['wolf','fein','magier','magier','nacht'],['fuchs','mittel','wache','wache','gruen'],
 ['baer','grob','wache','magier','rot'],['baer','fein','frei','frei','nacht'],
 ['wolf','mittel','frei','magier','rot'],['fuchs','grob','magier','wache','ocker']]){
 const base64=await page.evaluate(a=>window.exportiere(...a),auswahl)
 const b=Buffer.from(base64,'base64')
 const {issues}=await validator.validateBytes(b,{maxIssues:99999})
 assert.equal(issues.numErrors+issues.numWarnings,0,JSON.stringify(issues.messages.filter(i=>i.severity<2).slice(0,4)))
 const g=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
 assert.equal(g.animations.length,3)
 assert.ok(g.animations.every(a=>a.channels.length>=19))
 const tris=g.meshes.flatMap(m=>m.primitives).reduce((s,p)=>s+g.accessors[p.indices].count/3,0)
 assert.equal(tris,varianten.find(v=>v.slice(0,4).every((k,i)=>k===auswahl[i]))[4])
 console.log(auswahl.join(' · '),tris,'Dreiecke')
 }
}finally{await browser.close()}
