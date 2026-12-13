import { clamp, smoothstep } from '../../../engine/core/math.js';
import { createFahrwerk } from '../../../engine/gameplay/fahrwerk.js';
import { createSchwapptank } from '../../../engine/gameplay/schwapptank.js';
import { createKoerperWelt } from '../../../engine/gameplay/koerper.js';

export const ENDE = 96, ZIEL = 86, SPUR = 1.06, STAND = .67, BODEN = .71, FASS = .51;
const dt=1/60;
// [Meter ab Start, Mitte quer, halbe Breite, halbe Länge, Anhebung]
export const wellen = [[12,1.9,2.4,1.2,.18],[23,-1.9,2.4,1.35,.24],
  [34,0,4.3,2.6,.38],[48,1.7,2.6,1,.21],[51,1.7,2.6,1,.21],
  [63,-1.7,2.6,1.55,.29],[75,0,4.3,1.6,.21]];
export function steg(x,z) {
  let y=0;
  for(let i=0;i<wellen.length;i++) {
    const w=wellen[i], d=Math.abs(-z-w[0]);
    if(d<w[3]) y+=w[4]*(1-smoothstep(w[2]-.5,w[2],Math.abs(x-w[1])))*(.5+.5*Math.cos(Math.PI*d/w[3]));
  }
  return y;
}

export function createKarrenPhysik({seed=1337,welt=null}={}) {
  const boden=welt?.bodenHoehe ?? steg;
  let c=1,sn=0;
  // Fahrwerk tastet in Wagenkoordinaten ab, die Nahwelt in Ost/Nord.
  let mx=0,mz=0;
  const radboden=(x,z)=>boden(mx+c*x+sn*z,mz-sn*x+c*z);
  const f=createFahrwerk({boden:welt?radboden:steg,halbspur:SPUR,halbstand:STAND}), l=f.lage;
  const lose=createKoerperWelt({welt:welt??{
    bodenHoehe:(x,z)=>Math.abs(x)<4.3 && z>=-99 && z<7 ? steg(x,z) : -8,
    wasserHoehe:()=>-2.6
  },schwerkraft:9.81,schritt:dt,maxWach:16});
  const spritzer=Array.from({length:96},()=>({an:false}));
  // Spritzer markieren nasse Bretter. Ein Ring hält die letzten 64 Flecken,
  // Volumen wird schon am Bottich abgezogen und hier nicht erneut gezählt.
  const nass=Array.from({length:64},()=>({r:0}));
  let nr,akku;
  const s={lage:l,lose:lose.alle(),spritzer,nass};
  function benetze(p) {
    if(!welt && (Math.abs(p.x)>4 || p.z<-98 || p.z>6)) return;
    const r=clamp(p.r*6,.08,.32);
    for(const n of nass) {
      if(n.r && (n.x-p.x)**2+(n.z-p.z)**2 < .65*n.r*n.r) {
        const neu=Math.min(.48,Math.sqrt(n.r*n.r+r*r*.34));
        if(neu>n.r) { n.r=neu; s.nassStand++; }
        return;
      }
    }
    const n=nass[s.flecken++%nass.length];
    n.x=p.x; n.z=p.z; n.r=r; s.nassStand++;
  }
  function aufNass(p) {
    for(const n of nass) {
      if(n.r && (n.x-p.x)**2+(n.z-p.z)**2<n.r*n.r) return true;
    }
    return false;
  }
  function auswurf(dx,a,apfel) {
    const x=dx+a.x, z=a.z, y=a.y+BODEN;
    // Rotation für kleine Winkel, einschließlich der Fahrtgeschwindigkeit.
    const u=x-y*l.roll,w=z+y*l.nick;
    const px=s.x+c*u+sn*w, py=l.hub+y+x*l.roll-z*l.nick, pz=(welt?s.z:-s.m)-sn*u+c*w;
    const vx=s.vx+c*a.vx+sn*a.vz+(s.omega||0)*(pz-s.z||0);
    const vy=l.vy+a.vy, vz=(welt?s.vz:-s.v)-sn*a.vx+c*a.vz-(s.omega||0)*(px-s.x);
    if(apfel) {
      lose.neu({pos:{x:px,y:py,z:pz},vel:{x:vx,y:vy,z:vz},radius:a.radius,reibung:1.55,sprung:.43,daten:a.id});
    } else {
      for(let j=-1;j<=1;j++) {
        const p=spritzer[nr++%spritzer.length], streu=Math.sin(nr*17.73);
        p.an=true; p.x=px; p.y=py; p.z=pz;
        p.vx=vx+j*.87; p.vy=vy+streu*.8; p.vz=vz-.4*j;
        p.r=clamp(.011+a.liter*.014,.012,.055)*(1+.28*streu);
      }
    }
  }
  s.tanks=[-FASS,FASS].map((x,i)=>createSchwapptank({seed:seed+i,anzahl:8,
    onApfel:a=>auswurf(x,a,true),onWasser:a=>auswurf(x,a,false)}));
  const liter=()=>s.tanks[0].liter+s.tanks[1].liter;
  function reset(automatik=false,fuellung=.88) {
    for(const t of s.tanks) t.neustart(fuellung);
    for(const p of spritzer) p.an=false;
    lose.dispose();
    nr=akku=0;
    for(const n of nass) n.r=0;
    s.flecken=0; s.nassStand=(s.nassStand||0)+1;
    f.reset();
    Object.assign(s,{m:0,x:0,v:0,vx:0,zeit:0,automatik,phase:'bereit',treffer:0,stoss:0,
      liter:liter(),start:liter(),aepfel:16});
  }
  function schritt(input) {
    if(s.phase==='bereit') {
      if(!(input.zug || s.automatik)) return;
      s.phase='fahrt';
    }
    const faehrt=s.phase==='fahrt';
    if(faehrt) s.zeit+=dt;
    const alt=s.v, seit=s.vx, kg=145+s.liter+s.aepfel*.18;
    const bremse=s.automatik ? s.m>=84 : input.bremse;
    const zug=s.automatik ? 1 : input.zug;
    // Die Schonfahrt fährt die gleiche Linie mit weniger Zug, rollt aus und bremst sanft.
    const schon=s.automatik==='sanft';
    const kraft=schon ? (s.m>=87 ? -1300 : s.m>=82 ? -370 : clamp((5-alt)*kg,-370,820)) :
      bremse ? -4400 : zug ? 1710 : -370;
    s.v=faehrt ? clamp(alt+dt*(kraft/kg-.012*alt*alt),0,11) : 0;
    const lenk=s.automatik || !faehrt ? 0 : (input.lenk||0);
    const ziel=clamp(s.v*.62,0,3.8)*lenk;
    s.vx+=clamp((ziel-s.vx)*4,-6,6)*dt;
    s.x+=s.vx*dt;
    if(Math.abs(s.x)>2.94) {
      if(Math.abs(s.vx)>1) {s.treffer++;s.v*=.78;}
      s.x=Math.sign(s.x)*2.94;
      s.vx=0;
    }
    s.m+=s.v*dt;
    if(s.m>=ENDE) {
      // Der Prellbock nimmt das Fahrzeug auf, die Ladung erhält den Impuls
      // verteilt über die Bremszeit, damit eine Spitze nicht verloren geht.
      if(faehrt) s.stoss=alt;
      s.m=ENDE; s.v=0; s.phase='anschlag';
    }
    else if(s.m>=ZIEL && !s.v && faehrt) s.phase='ziel';
    const impuls=Math.min(s.stoss,dt*24);
    s.stoss-=impuls;
    f.schritt(s.x,-s.m,clamp((s.vx-seit)/dt,-26,26),s.phase==='anschlag' ? impuls/dt : clamp((alt-s.v)/dt,-30,30),kg);
    ladung();
  }
  function ladeUm(delta) {
    // Gleiche Anteile, Rest aus dem jeweils anderen Bottich.
    const a=s.tanks[0].aendereLiter(delta*.5);
    const b=s.tanks[1].aendereLiter(delta-a);
    const rest=s.tanks[0].aendereLiter(delta-a-b);
    s.liter=liter();
    return a+b+rest;
  }
  function weltSchritt(wagen,start=false) {
    mx=s.x=wagen.x;mz=s.z=wagen.z;s.winkel=wagen.winkel;
    s.vx=wagen.vx;s.vz=wagen.vz;s.omega=wagen.omega;
    s.rollweg=wagen.rollweg;s.zug=wagen.zug;
    c=Math.cos(s.winkel);sn=Math.sin(s.winkel);
    if(start) f.reset();
    else {
      f.schritt(0,0,wagen.ax,wagen.az,145+s.liter+s.aepfel*.18);
      ladung();
    }
  }
  function ladung() {
    for(const t of s.tanks) t.schritt(l.ax,l.ay,l.az);
    s.liter=liter();
    s.aepfel=s.tanks[0].aepfel.length+s.tanks[1].aepfel.length;
    if(lose.anzahl && (lose.wach || s.lose.some(a=>!a.ruht))) {
      for(const a of s.lose) if(!a.ruht) {
        const nass=aufNass(a.pos) && a.pos.y<boden(a.pos.x,a.pos.z)+.55;
        a.reibung=nass ? .66 : 1.55;
        a.sprung=nass ? .24 : .43;
        a.haftung=.99;
      }
      lose.update(dt);
    }
    for(const p of spritzer) if(p.an) {
      p.x+=dt*p.vx; p.y+=dt*(p.vy-=dt*9.81); p.z+=dt*p.vz;
      if(p.y<=boden(p.x,p.z)) {p.an=false;benetze(p);}
    }
  }
  function update(sekunden,input={}) {
    akku+=clamp(sekunden,0,.1);
    let n=0;
    while(akku>=dt-1e-10 && n<6) {schritt(input);akku-=dt;n++;}
    return n;
  }
  reset();
  return {s,update,reset,weltSchritt,ladeUm,dispose(){f.dispose();lose.dispose();for(const t of s.tanks)t.dispose();}};
}
