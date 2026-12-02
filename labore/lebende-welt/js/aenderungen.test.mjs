import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAenderungen,zoneVerschieben} from './aenderungen.js';

const saat=(cx,cz,o,k)=>{o[k]=2+Math.sin(cx*.3)+Math.cos(cz*.2);o[k+1]=.1;o[k+2]=cx%9===0?.4:0;o[k+3]=o[k+2]>0?1:0};
const masse=(a,c)=>{let s=0;for(let i=c;i<a.length;i+=4)s+=a[i];return s};
test('Kachel speichern/laden verlustfrei, unveränderte Kachel wird nicht gespeichert', () => {
  const ae=createAenderungen({K:16,saat}),d=ae.saatKachel(5,-3);
  assert.equal(ae.sichere(5,-3,d),false);assert.equal(ae.anzahl,0);
  d[17*4]-=.731;d[40*4+2]+=1.234567;d[3*4+1]=0.1000001;          // graben, Wasser, winziger Sand-Unterschied
  assert.equal(ae.sichere(5,-3,d),true);assert.equal(ae.anzahl,1);
  assert.deepEqual(ae.lade(5,-3),d);assert.deepEqual(ae.lade(6,-3),ae.saatKachel(6,-3));
});
test('Verschieben hin und zurück erhält Fels, Sand und Wasser', () => {
  const N=64,ae=createAenderungen({K:16,saat}),z=new Float32Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)saat(i,j,z,(j*N+i)*4);
  for(let j=20;j<40;j++)for(let i=2;i<12;i++){const k=(j*N+i)*4;z[k]-=.5;z[k+2]+=.8}   // Graben mit Wasser am linken Rand
  const w0=masse(z,2),r0=masse(z,0),vorher=z.slice();
  const neu=zoneVerschieben(z,N,0,0,32,-16,ae);
  assert.equal(neu.length,16-6);assert.ok(ae.anzahl>=2,'Graben-Kacheln gesichert');
  zoneVerschieben(z,N,32,-16,-32,16,ae);
  assert.ok(Math.abs(masse(z,2)-w0)<1e-3&&Math.abs(masse(z,0)-r0)<1e-3);assert.deepEqual(z,vorher);
});
test('Material M wird mitgesichert, geladen und beim Verschieben erhalten', () => {
  const saatM=(cx,cz,o,k)=>{o[k]=cx%5===0?2:0;o[k+1]=0;o[k+2]=0;o[k+3]=0};
  const N=64,ae=createAenderungen({K:16,saat,saatM}),z=new Float32Array(N*N*4),m=new Float32Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){saat(i,j,z,(j*N+i)*4);saatM(i,j,m,(j*N+i)*4)}
  const k=(30*N+3)*4;m[k]=1;m[k+1]=1;                                  // nur Material geändert (Erde gemalt), A gleich
  const vorher=m.slice(),zv=z.slice();
  zoneVerschieben(z,N,0,0,32,0,ae,m);assert.equal(ae.anzahl,1,'Kachel mit geändertem Material gesichert');
  zoneVerschieben(z,N,32,0,-32,0,ae,m);assert.deepEqual(m,vorher);assert.deepEqual(z,zv);
  assert.deepEqual(createAenderungen({K:16,saat,saatM}).ladeM(1,1),ae.saatKachelM(1,1));
});
