import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dorf,sammeln,bauen,lehren,instinkt,Gefecht,binden} from './furt-regeln.js'
function spielen(s,befehle=()=>{}){
 const k=new Gefecht(s)
 for(let i=0;i<3700&&!k.ende;i++){
  befehle(k,i)
  k.schritt(.025)
 }
 assert.ok(k.zeit<90)
 return k
}
test('Jagdteam bleibt unverändert, Skarra und Training werden berücksichtigt',()=>{
 const jagd={queen:true,bekannt:[1,2,4],stufen:[1,3,7,1,5,1]}
 const vorher=structuredClone(jagd),s=dorf({},jagd)
 assert.ok(s.frei[2])
 assert.deepEqual(s.rudel,[0,0,5])
 assert.equal(s.stufen[2],7)
 assert.deepEqual(jagd,vorher)
})
test('Einkommen, Baukosten und Zeit beim Wiederöffnen',()=>{
 const s=dorf({}, {},1000)
 assert.ok(bauen(s))
 assert.ok(!bauen(s))
 sammeln(s,61000)
 assert.equal(s.vorrat,20)
 assert.equal(dorf(s,{},61000).vorrat,20)
 assert.equal(dorf(s,{},61000+9*3600000).vorrat,999)
})
test('Lektion ändert den Kampf und bleibt beim jeweiligen Wächter',()=>{
 const s=dorf()
 const k=spielen(s)
 assert.equal(k.ende,'Rückzug')
 assert.ok(!binden(s,k))
 assert.ok(lehren(s,0))
 const sieg=spielen(s)
 assert.ok(binden(s,sieg))
 assert.ok(!binden(s,sieg))
 assert.equal(s.wache,1)
 assert.equal(instinkt(s),'Ausgeglichen')
 s.wache=0
 assert.equal(instinkt(s),'Beschützer')
})
test('Befehle bewegen den Wächter, ein zweiter Ruf muss warten',()=>{
 const ost=new Gefecht(dorf(),2).gruppen.slice(0,3)
 assert.deepEqual(ost.map(a=>a.n),[7,7,13])
 const k=new Gefecht(dorf())
 assert.ok(k.lenken(0))
 assert.ok(!k.ruf())
 for(let i=0;i<200;i++)k.schritt(.025)
 assert.ok(k.tier.x< -6)
 assert.ok(k.ruf())
 assert.ok(!k.ruf())
})
test('Mit Ausbau und Erziehung sind alle drei Begegnungen gewinnbar',()=>{
 const s=dorf({vorrat:200})
 for(let i=0;i<3;i++){
  bauen(s);lehren(s,1)
  let flanke=false
  const k=spielen(s,g=>{g.ruf();flanke||=g.gruppen.some(a=>a.flanke)})
  assert.ok(flanke)
  assert.ok(binden(s,k))
 }
 assert.ok(s.frei.every(Boolean))
})
