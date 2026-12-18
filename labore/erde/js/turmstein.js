// Kleine nahtlose Farbkarte für das Turmmauerwerk. Klüfte aus dem Wildgrund-Fels,
// dazwischen versetzte, stellenweise verwitterte Lagerfugen. Ein Abruf pro Pixel.
import * as THREE from 'three';
import { mulberry32 } from '../../../engine/core/rng.js';
import { felsKluft } from './felsdetail.js';

export function turmstein(seed) {
  const n = 256, data = new Uint8Array(n*n*4), zufall = mulberry32(seed ^ 0x7d038);
  const ton = Array.from({length: 32}, () => .65 + zufall()*.29);
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const u=x/n, v=y/n, a=u*2*Math.PI, b=v*2*Math.PI;
    const kluft = felsKluft(a,b), korn = zufall()-.5;
    const reihe = v*8 + .034*Math.sin(a*3+b*2) + korn*.042;
    const j = Math.floor(reihe), dy = reihe-j;
    const spalte = u*4 + j*.5 + kluft*.065 + korn*.032;
    const i = Math.floor(spalte), dx = spalte-i;
    const rand = Math.min(dy,1-dy,2*dx,2-2*dx);
    const fuge = Math.min(1,rand*18);
    const licht = dy>.91 ? 1.18 : dy<.12 ? .82 : 1;
    const stein = ton[((j+8)%8)*4 + (i+8)%4] * licht;
    const flechte = Math.max(0, kluft-.52+(.16-rand)*.7);
    const wert = Math.min(1,(.23+(stein-.23)*fuge)*(.79+.38*kluft+.22*korn));
    const o=4*(y*n+x);
    data[o]=255*wert*(1-.46*flechte);
    data[o+1]=255*wert;
    data[o+2]=255*wert*(1-.66*flechte);
    data[o+3]=255;
  }
  const karte = new THREE.DataTexture(data,n,n);
  karte.wrapS=karte.wrapT=THREE.RepeatWrapping;
  karte.magFilter=THREE.LinearFilter;
  karte.minFilter=THREE.LinearMipmapLinearFilter;
  karte.generateMipmaps=true;
  karte.needsUpdate=true;
  return karte;
}
