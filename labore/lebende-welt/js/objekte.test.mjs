import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createObjekte} from './objekte.js';

// Tiefes Becken: Boden 0 m, Wasserspiegel 3 m überall
const welt={boden:()=>0,oberflaeche:()=>3,wasserstand:()=>3,WORLD:100};
const trocken={boden:()=>0,oberflaeche:()=>0,wasserstand:()=>0,WORLD:100};
function lasse(holz){
  const o=createObjekte(welt);o.neu({x:50,y:3.5,z:50,r:.5,holz});
  for(let i=0;i<600;i++)o.schritt(1/60);
  return o.liste[0];
}
test('Holz schwimmt in tiefem Wasser', () => assert.ok(lasse(true).y>2,'Holz bleibt oben'));
test('Stein sinkt auf den Grund', () => assert.ok(lasse(false).y<1,'Stein liegt am Boden'));

function stammLauf(w,sek,y){const o=createObjekte(w);o.neuStamm({x:50,y,z:50,yaw:.7});for(let i=0;i<sek*60;i++)o.schritt(1/60);return o.liste[0]}
test('Stamm schwimmt waagerecht im Wasser', () => {const s=stammLauf(welt,10,3.6);assert.ok(s.y>2.7&&s.y<3.3,'y='+s.y);assert.ok(Math.abs(s.a[1])<.3,'a.y='+s.a[1])});
test('Stamm liegt an Land auf dem Boden', () => {const s=stammLauf(trocken,8,2);assert.ok(Math.abs(s.y-.25)<.1,'y='+s.y);assert.ok(Math.abs(s.a[1])<.2)});
test('zwei Kugeln überlappen nicht, auch gestapelt', () => {
  const o=createObjekte(trocken);o.neu({x:50,y:.5,z:50,r:.5});o.neu({x:50.2,y:.5,z:50,r:.5});
  for(let i=0;i<120;i++)o.schritt(1/60);const [a,b]=o.liste;assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>=.98,'Abstand');
  const s=createObjekte(trocken);s.neu({x:50,y:.5,z:50,r:.5});s.neu({x:50.05,y:3,z:50,r:.5});
  for(let i=0;i<300;i++)s.schritt(1/60);const [c,d]=s.liste;assert.ok(Math.hypot(c.x-d.x,c.y-d.y,c.z-d.z)>=.95,'Stapel');
});
test('Greifen, Tragen und Werfen', () => {
  const o=createObjekte(trocken),sp={x:50,y:0,z:50,face:0};o.neu({x:50,y:.5,z:51,r:.5});
  assert.equal(o.greife(sp),'greifen');for(let i=0;i<60;i++)o.schritt(1/60,sp);assert.ok(o.liste[0].y>.9,'getragen');
  assert.equal(o.greife(sp),'werfen');for(let i=0;i<60;i++)o.schritt(1/60,sp);assert.ok(o.liste[0].z>53,'geworfen z='+o.liste[0].z);
});
