import test from 'node:test';
import assert from 'node:assert/strict';
import { ringGeschlossen } from '../labore/erde/js/griffprobe.js';
const kreis = arten => arten.map((art,i) => {
  const a = 2*Math.PI*i/arten.length, r = i%2 ? .65 : 1.1;
  return {art,x:r*Math.sin(a),z:r*Math.cos(a)};
});
test('Manueller Ring verträgt gemischte Steine und grobe Radien',()=>{
  for(const arten of [Array(12).fill('Kiesel'),Array(6).fill('Brocken'),[...Array(4).fill('Brocken'),...Array(4).fill('Kiesel')]])
    assert.ok(ringGeschlossen(kreis(arten)));
});
test('Haufen, zu wenige Steine, Gemüse und entfernte Steine schließen keinen Ring',()=>{
  const ring=kreis(Array(6).fill('Brocken'));
  for(const steine of [ring.slice(1),ring.map(d=>({...d,z:Math.abs(d.z)})),ring.map(d=>({...d,art:'Möhre'})),ring.map(d=>({...d,x:d.x*4,z:d.z*4}))])
    assert.equal(ringGeschlossen(steine),false);
});
