import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createObjekte} from './objekte.js';

// Tiefes Becken: Boden 0 m, Wasserspiegel 3 m überall
const welt={boden:()=>0,oberflaeche:()=>3,wasserstand:()=>3,WORLD:100};
function lasse(holz){
  const o=createObjekte(welt);o.neu({x:50,y:3.5,z:50,r:.5,holz});
  for(let i=0;i<600;i++)o.schritt(1/60);
  return o.liste[0];
}
test('Holz schwimmt in tiefem Wasser', () => assert.ok(lasse(true).y>2,'Holz bleibt oben'));
test('Stein sinkt auf den Grund', () => assert.ok(lasse(false).y<1,'Stein liegt am Boden'));
