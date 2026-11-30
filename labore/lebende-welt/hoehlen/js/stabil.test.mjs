import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tragweite,bricht,stuetzAbstaende,STABIL} from './stabil.js';
import {erzeugeHoehlenWelt} from './welt-hoehle.js';

// Kleines Gitter: Decke über einem Gang der Breite b (Zellen), links/rechts Fels bis an die Decke
function gang(b,N=12,CS=.5,u=3){const A=new Float32Array(N*N*4),D=new Float32Array(N*N*4);
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x;if(x>=2&&x<2+b){A[i*4]=0;D[i*4]=u;D[i*4+1]=1}else A[i*4]=u+1}return{A,D,N,CS}}

test('dicker trägt weiter, Sand ist Last, zu dünn bricht immer', () => {
  assert.ok(tragweite(2)>tragweite(1)&&tragweite(1)>tragweite(.5));
  assert.ok(tragweite(1,.5)<tragweite(1,0));
  assert.ok(bricht(STABIL.MIN_DICKE*.9,0,0));
  assert.ok(!bricht(1,0,.5));
});
test('Stützabstand: Mitte des Gangs ist am weitesten weg, Wände sind Stützen', () => {
  const {A,D,N,CS}=gang(5),w=stuetzAbstaende(D,A,N,CS),r=6*N;
  assert.equal(w[r+2],CS);assert.equal(w[r+6],CS);assert.equal(w[r+4],3*CS);
});
test('ohne Stütze (Decke schwebt) → Abstand = Reichweite → bricht', () => {
  const {A,D,N,CS}=gang(5);for(let i=0;i<N*N;i++)if(!D[i*4+1])A[i*4]=0;   // Wände weg
  const w=stuetzAbstaende(D,A,N,CS);assert.equal(w[6*N+4],STABIL.REICHWEITE);assert.ok(bricht(1,0,w[6*N+4]));
});
test('Start-Szene: Höhle ~3 m hoch und alle Decken stabil', () => {
  const N=128,CS=.5,{A,D,kam}=erzeugeHoehlenWelt({seed:5,N,CS});let n=0,hmax=0;
  for(let i=0;i<N*N;i++)if(D[i*4+1]>0){n++;assert.ok(!bricht(D[i*4+1],D[i*4+2],D[i*4+3]));hmax=Math.max(hmax,D[i*4]-A[i*4])}
  assert.ok(n>100,'Deckenzellen '+n);assert.ok(hmax>2.6&&hmax<4.6,'Höhe '+hmax);
  const i=Math.round(kam[1]/CS)*N+Math.round(kam[0]/CS);assert.ok(D[i*4+1]>1,'Kammer hat Decke');
});
