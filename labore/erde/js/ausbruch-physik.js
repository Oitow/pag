// Vulkanprobe: je Zelle Schichtdicken in Metern. Meer = Reservoir, kein
// Strömungslöser für das Meer. Fluss und Wärmeverlust in 1/15-s-Schritten.
import { createKoerperWelt } from '../../../engine/gameplay/koerper.js';
import { rng, hashSeed } from '../../../engine/core/rng.js';

export const G = 9.81; // wie beim Gehen in Wildgrund
export const N = 105, M = (N - 1) / 2, DX = 2, MITTE = M * N + M;
export const xVon = i => (i % N - M) * DX;
export const zVon = i => (Math.floor(i / N) - M) * DX;
const nachbarn = [1,-1,N,-N,N+1,N-1,-N+1,-N-1];

export function createLavafeld(boden, wasser) {
  const lava = new Float32Array(N*N), basalt = lava.slice(), delta = lava.slice();
  const gefaelle = new Float32Array(8);
  let erstarrt = 0, meer = 0, aktiv = false;
  function zufluss(i, dicke) { lava[i] += dicke; aktiv = true; }
  function schritt(regen, dampf) {
    if (!aktiv) return;
    aktiv = false;
    delta.fill(0);
    for (let i=0; i<lava.length; i++) {
      const l = lava[i];
      if (!l) continue;
      const unten = boden[i] + basalt[i], nass = wasser[i] > unten;
      // Im Wasser erstarrt die eingetauchte Schicht sofort. Dünne Ränder
      // verlieren in Luft schneller ihre gesamte Wärme als der heiße Kern.
      const fest = Math.min(l, nass ? wasser[i]-unten+.05 : .0018 + .012*regen);
      basalt[i] += fest;
      erstarrt += fest*DX*DX;
      if (nass) meer += fest*DX*DX;
      if (nass || regen > 0) dampf?.(i, fest, nass);
      lava[i] -= fest;
      if (!lava[i]) continue;
      aktiv = true;
      if (i<N || i>=N*(N-1) || i%N===0 || i%N===N-1) continue;
      let summe = 0, max = 0;
      for (let k=0;k<8;k++) {
        const j=i+nachbarn[k];
        const fall = Math.max(0, unten+l - (boden[j]+basalt[j]+lava[j])) * (k<4 ? 1 : Math.SQRT1_2);
        max = Math.max(max, fall);
        summe += gefaelle[k] = fall**3;
      }
      if (!summe) continue;
      const ab = Math.min(lava[i]*.72, max*.4);
      delta[i] -= ab;
      for (let k=0;k<8;k++) delta[i+nachbarn[k]] += ab*gefaelle[k]/summe;
    }
    for (let i=0; i<lava.length; i++) lava[i] += delta[i];
  }
  return { lava, basalt, boden, wasser, zufluss, schritt, get aktiv(){return aktiv;},
    get erstarrt(){return erstarrt;}, get meer(){return meer;} };
}

// Ein eigener, ortsfester Rahmen hält die Probe unabhängig von Kamerasprüngen.
export function createAusbruchPhysik({ seed, probe, verforme, effekt }) {
  // Das Wetter darf die Flugbahnen beim Vergleich zweier Durchläufe nicht auswürfeln.
  const zufall = rng(hashSeed(seed,'ausbruch')), nebel=rng(hashSeed(seed,'dampf'));
  const boden = new Float32Array(N*N), wasser = new Float32Array(N*N);
  const feld = createLavafeld(boden,wasser);
  let version=0;
  function aktualisiere(x=0,z=0,r=Infinity) {
    version++;
    for(let i=0;i<boden.length;i++) {
      const a=xVon(i), b=zVon(i);
      if ((x-a)**2+(z-b)**2 > r*r) continue;
      const p=probe(a,b);
      boden[i]=p.h;
      wasser[i]=p.wasser;
    }
  }
  aktualisiere();
  function schicht(f,x,z){
      const a=x/DX+M,b=z/DX+M,i=Math.floor(a),j=Math.floor(b);
      if(i<0||j<0||i>=N-1||j>=N-1) return 0;
      const k=i+j*N, u=a-i, v=b-j;
      return (1-v)*((1-u)*f[k]+u*f[k+1])+v*((1-u)*f[k+N]+u*f[k+N+1]);
  }
  const welt = {
    bodenHoehe(x,z){return probe(x,z).h+schicht(feld.basalt,x,z);},
    wasserHoehe(x,z){const p=probe(x,z); return p.wasser>p.h ? p.wasser : null;}
  };
  let tick=0, akku=0, treffer=0, platscher=0, krater=0, auswurf=0;
  const mulden=[];
  function aufprall(k,tempo,art) {
    const {x,y,z}=k.pos;
    if (art==='wasser' && !k.daten.nass) {
      k.daten.nass = true;
      platscher++;
      effekt('gischt',x,welt.wasserHoehe(x,z)??y,z,k.radius);
    }
    if (art!=='boden'|| k.daten.gelandet) return;
    k.daten.gelandet=true;
    treffer++;
    if (k.daten.nass || welt.wasserHoehe(x,z)!==null) return;
    effekt('staub',x,y,z,k.radius);
    if (tempo*k.radius>24 && krater<5 && Math.hypot(x,z)>15) {
      mulden.push({x,z,r:4+k.radius*2,dh:-k.radius*.85});
      krater++;
    }
  }
  const physik=createKoerperWelt({welt,schritt:1/30,schwerkraft:G,onAufprall:aufprall,maxWach:24});
  function wurf(i) {
    const a=2*Math.PI*(i+zufall()*.6)/8, v=4.7+zufall()*11;
    const k=physik.neu({pos:{x:0,y:boden[MITTE]+3,z:0}, radius:1+zufall()*1.45,
      vel:{x:Math.sin(a)*v,y:24+zufall()*17,z:Math.cos(a)*v}, sprung:.32,
      auftrieb:.38, haftung:.93, reibung:3, daten:{start:tick/30, dreh:zufall()*6}});
    effekt('glut',k.pos.x,k.pos.y,k.pos.z,1);
  }
  function schritt(regen) {
    // Drei Druckstöße, dazwischen läuft die Schmelze weiter.
    if (tick===0 || tick===99 || tick===204) for(let j=0;j<8;j++) wurf(j);
    // Ferne Tiefseebrocken verlassen das lokale Simulationsgebiet.
    for(const k of physik.alle()) {
      if(k.ruht || !k.imWasser) continue;
      if(k.pos.y < -35 || (k.amBoden && Math.hypot(k.vel.x,k.vel.y,k.vel.z)<1)) {
        k.pos.y=welt.bodenHoehe(k.pos.x,k.pos.z)+k.radius;
        k.vel.x=k.vel.y=k.vel.z=0;
        k.ruht=true;
      }
    }
    physik.update(1/30);
    if (tick%30===0 && mulden.length) {
      verforme(mulden);
      for(const {x,z,r} of mulden) {
        aktualisiere(x,z,r+DX);
        physik.weckeUmkreis(x,z,r+DX);
      }
      mulden.length=0;
    }
    if (tick%2===0) {
      if(tick<360) {
        const menge=(.95+.32*Math.cos(tick*.061))*Math.min(1,(360-tick)/80);
        // Schlot und offene Spalten am Kraterrand
        for(const i of [MITTE,MITTE+N*7,MITTE+N*4-6,MITTE+N*3+7,MITTE-N*6+4]) {
          feld.zufluss(i,menge);
          auswurf+=menge*DX*DX;
        }
      }
      feld.schritt(regen,(i,dicke,nass)=>{
        if(nebel()<Math.min(1,dicke*(nass?1.1:.16))) {
          effekt('dampf',xVon(i),Math.max(wasser[i],boden[i]+feld.basalt[i]+feld.lava[i]),zVon(i),nass?1:.45);
        }
      });
    }
    tick++;
  }
  function update(dt,regen=0){
    akku+=Math.min(.2,dt);
    while(akku>=1/30-1e-10){ schritt(regen); akku-=1/30; }
  }
  return { feld, update, aktualisiere, schicht, get version(){return version;}, brocken:physik.alle, dispose:physik.dispose,
    get zeit(){return tick/30;},
    get info(){return {zeit:tick/30,treffer,platscher,krater,auswurf,basalt:feld.erstarrt,meer:feld.meer,wach:physik.wach};} };
}
