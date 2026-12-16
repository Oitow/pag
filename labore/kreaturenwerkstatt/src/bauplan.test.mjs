import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {standard,generiere,pruefe} from './bauplan.js'

test('Startwert ergibt denselben Plan über alle Körperstufen',()=>{
 const gesehen=new Set()
 for(let n=0;n<500;n++){
 const plan=generiere(n)
 gesehen.add(plan.art)
 assert.deepEqual(pruefe(JSON.parse(JSON.stringify(plan))),plan)
 assert.deepEqual({...plan,detail:'grob'},generiere(n,'grob'))
 }
 assert.equal(gesehen.size,3)
})
test('Import akzeptiert nur gültige Felder und Bereiche',()=>{
 for(let feld of [{version:0},{hut:'unbekannt'},{statur:444},{art:['wolf']},{ton:'__proto__'},{beine:NaN},{fell:-1},{seed:1.2}]){
 assert.throws(()=>pruefe({...standard,...feld}))
 }
 assert.deepEqual(pruefe({...standard,extra:3}),standard)
})
function json(pfad){
 const b=readFileSync(new URL(pfad,import.meta.url))
 return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)))
}
test('Ausrüstung passt zur Gelenkreihenfolge aller Grundkörper',()=>{
 let reihenfolge
 for(const pfad of ['../../grauwolf/Wolf-HF','../../grauwolf/Wolf-PS2','../../grauwolf/Wolf-PS1','../modelle/Wolf-Magier','../modelle/Wolf-Waechter']){
 const glb=json(pfad+'.glb')
 const namen=s=>glb.skins[s].joints.map(j=>glb.nodes[j].name)
 const knochen=namen(glb.nodes.find(n=>n.name==='Body').skin)
 reihenfolge??=knochen
 assert.deepEqual(knochen,reihenfolge)
 assert.deepEqual(glb.animations.map(a=>a.name),['Wache','Wittern','Heulen'])
 if(pfad.startsWith('../modelle')){
 const teile=slot=>glb.nodes.filter(n=>n.extras?.slot===slot&&n.mesh!=null)
 assert.ok(teile('Hut').length&&teile('Robe').length)
 for(let teil of teile('Robe'))assert.deepEqual(namen(teil.skin),knochen)
 const kopf=glb.nodes.find(n=>n.name==='Head')
 for(let teil of teile('Hut'))assert.ok(kopf.children.includes(glb.nodes.indexOf(teil)))
 }
 }
})
