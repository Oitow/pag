import { stoffe } from './bildsprache.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { datenTextur } from '../../../engine/models/natur/baumwerk-texturen.js';
import { rng } from '../../../engine/core/rng.js';
import { BODEN,FASS,STAND,ZIEL,ENDE,steg,wellen } from './karren-physik.js';

const pi=Math.PI;
const holz=stoffe.eiche, eisen=stoffe.eisen, gold=stoffe.messing, petrol=stoffe.fahne;
const box=(x,y,z)=>new T.BoxGeometry(x,y,z);
const rund=(r,h,n=20)=>new T.CylinderGeometry(r,r,h,n);
const ring=(r,d,n=24)=>new T.TorusGeometry(r,d,6,n);
// Kleine, kachelbare Holzmaserung. Mipmaps halten die fernen Planken ruhig.
export function maserung(seed) {
  const w=256,h=64,a=new Uint8Array(w*h*4),r=rng(seed);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const u=x*2*pi/w,v=y*2*pi/h;
    const ring=v*8+1.3*Math.sin(u+v)+.8*Math.sin(2*u-v*3)+.55*Math.cos(u*3+v);
    const f=226+10*Math.sin(ring)+6*Math.sin(ring*2)+r()*12-33*Math.pow(Math.max(0,Math.sin(ring)),8);
    const i=4*(y*w+x);
    a[i]=a[i+1]=a[i+2]=f; a[i+3]=255;
  }
  return datenTextur(a,w,h,false);
}

// Statische Teile teilen sich Material und Geometriepuffer pro bewegter Baugruppe.
function bauteile() {
  const teile=[];
  function setze(g,c,x,y,z,rx=0,ry=0,rz=0) {
    // Gleiche Eckpunkte behalten ihren Index, auch am gesamten Küstensteg.
    if(!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    if(!g.attributes.color) {
      const farbe=new T.Color(c), a=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3);
      for(let i=0;i<a.count;i++) a.setXYZ(i,farbe.r,farbe.g,farbe.b);
      g.setAttribute('color',a);
    }
    teile.push(g);
  }
  function fertig() {
    const g=mergeGeometries(teile);
    teile.length=0;
    return g;
  }
  return {setze,fertig};
}

export function bruecke(seed) {
  const {setze:teil,fertig}=bauteile(), r=rng(seed);
  // Die Stegoberseite nutzt dieselbe Höhenfunktion wie die Radkontakte.
  for(let i=-21;i<297;i++) {
    const m=i/3;
    const uneben=wellen.some(w=>Math.abs(m-w[0])<w[3]+.25);
    const g=new T.BoxGeometry(8.6,.15,.328,uneben?36:1,1,uneben?3:1);
    const p=g.attributes.position, uv=g.attributes.uv, versatz=r();
    for(let j=0;j<uv.count;j++) uv.setXY(j,uv.getX(j)*3+versatz,uv.getY(j)+versatz);
    for(let j=0;j<p.count;j++) {
      const x=p.getX(j), z=p.getZ(j)-m;
      p.setY(j,p.getY(j)+steg(x,z));
    }
    g.computeVertexNormals();
    const c=new T.Color(m>=ZIEL && m<ENDE?0x599487:0xa27551).multiplyScalar(.69+r()*.49);
    const a=new T.BufferAttribute(new Float32Array(p.count*3),3), orange=new T.Color(0xe58439);
    for(let j=0;j<p.count;j++) {
      const h=steg(p.getX(j),p.getZ(j)-m);
      const f=h>.018?orange:c;
      a.setXYZ(j,f.r,f.g,f.b);
    }
    g.setAttribute('color',a);
    // Auflager der Bohlen schattieren, dünne Fugen offen lassen.
    teil(g,c,0,-.075,-m);
    for(const x of [-3.88,3.88]) if(i%2===0) teil(box(.056,.013,.056),eisen,x,.006+steg(x,-m),-m);
  }
  for(const s of [-1,1]) {
    const x=s*4.18;
    teil(box(.28,.28,106),0x553320,x,-.18,-46);
    for(let i=-6;i<=98;i+=4) {
      const tor=i===2 || i===ZIEL, h=tor?4.7:1.04;
      teil(box(.27,h+6,.27),0x734324,x,(h-6)/2,-i);
      teil(box(.32,.11,.32),eisen,x,h-.14,-i);
      teil(box(.3,.045,.3),gold,x,h-.06,-i);
      if(i<98) for(const y of [.35,.82]) teil(box(.1,.115,4.05),0x905731,x,y,-i-2);
      if(tor) {
        teil(box(.17,2.7,.18),holz,x-s*.89,3.44,-i,0,0,-s*.79);
        teil(box(1.05,2,.08),petrol,x-s*.72,3.43,-i+.08);
        teil(box(.43,.43,.09),gold,x-s*.72,3.43,-i+.09,0,0,.785);
        if(s===1) {
          teil(box(9.8,.33,.31),0x75371c,0,h,-i);
          for(let j=-5;j<=5;j++) teil(new T.ConeGeometry(.32,.58,4),j%2?gold:petrol,j*.65,h-.41,-i,pi);
        }
      } else if((i+6)%12===0) {
        teil(rund(.18,.37,8),gold,x,1.26,-i);
        teil(new T.ConeGeometry(.32,.34,8),petrol,x,1.62,-i);
        for(let j=-1;j<=1;j+=2) teil(box(.04,.44,.04),eisen,x+j*.155,1.26,-i+.09);
      }
    }
  }
  for(const m of [ZIEL,ENDE]) teil(box(8,.025,.17),m===ZIEL?gold:0xe65727,0,.009,-m);
  for(const y of [.25,.62]) teil(box(8.4,.22,.21),0x6d3920,0,y,-97.2);
  return fertig();
}

export function aufbau(seed,welt) {
  const {setze:teil,fertig}=bauteile(), r=rng(seed);
  for(let i=-4;i<=4;i++) teil(box(1.97,.115,.196),i%2?holz:0x99572b,0,BODEN-.078,i*.2);
  for(const s of [-1,1]) {
    teil(box(.13,.21,1.97),0x5e341f,s*.79,.53,0);
    teil(box(2.04,.17,.1),0x874621,0,BODEN,s*.88);
    teil(box(2.07,.045,.11),gold,0,BODEN+.09,s*.88);
    teil(rund(.062,2.15,10),eisen,0,.36,s*STAND,0,0,pi/2);
    for(const j of [-1,1]) {
      teil(box(.12,.32,.125),eisen,j*.91,BODEN-.03,s*.88);
      teil(rund(.032,.026,8),gold,j*.91,BODEN+.014,s*.953,pi/2);
    }
    // Laschen für die drehbaren Zugholme unter der vorderen Bordwand.
    if(welt) {
      teil(box(.14,.16,.19),eisen,s*.63,.58,-.91);
      teil(rund(.046,.18,8),gold,s*.63,.59,-.98,0,0,pi/2);
    }
    const dx=s*FASS;
    for(let i=0;i<32;i++) {
      const a=i*pi/16;
      const daube=box(.089,.53,.035), uv=daube.attributes.uv;
      for(let j=0;j<uv.count;j++) uv.setXY(j,uv.getY(j),uv.getX(j)*.42+i*.42);
      teil(daube,new T.Color(stoffe.daube).multiplyScalar(.65+r()*.7),
        dx+.466*Math.sin(a),BODEN+.26,.466*Math.cos(a),0,a);
    }
    teil(rund(.47,.035),0x55311a,dx,BODEN,0);
    for(const y of [.065,.397,.515]) {
      teil(new T.CylinderGeometry(.489,.489,y===.515?.03:.053,32,1,true),y===.515?gold:eisen,dx,BODEN+y,0);
      if(y!==.515) for(let j=0;j<12;j++) {
        const a=j*pi/6;
        teil(rund(.014,.018,6),gold,dx+.49*Math.sin(a),BODEN+y,.49*Math.cos(a),pi/2,a);
      }
    }
    teil(ring(.465,.023,32),0xe5ac60,dx,BODEN+.524,0,pi/2);
    // Griffe mit Messingösen und ein Spanngurt vom Fass zur Ladefläche.
    for(const j of [-1,1]) {
      teil(ring(.066,.012,12),eisen,dx,BODEN+.346,j*.506);
      teil(box(.049,.071,.036),0xbc823e,dx,BODEN+.404,j*.497);
      teil(rund(.013,.029,6),gold,dx,BODEN+.405,j*.516,pi/2);
      for(const q of [-1,1]) {
        const winkel=q*.457;
        teil(rund(.016,.509,6),0xc98d49,dx+q*.172,BODEN+.1625,j*.7,-j*1.13,0,winkel);
        teil(box(.095,.12,.038),eisen,dx+q*.22,BODEN+.048,j*.94);
        teil(rund(.022,.02,6),0xeab16f,dx+q*.22,BODEN+.065,j*.96,pi/2);
      }
    }
    for(let i=0;i<2;i++) teil(ring(.484,.013,24),i?0xe0b26a:0xbf8948,dx,BODEN+.262+i*.024,0,pi/2);
  }
  return fertig();
}
// Felge als gedrechseltes Profil. Eindeutige Farbkeile auf der Lauffläche
// bleiben von hinten erkennbar, auch wenn man die Speichen kaum sieht.
export function rad() {
  const {setze:t,fertig}=bauteile();
  function kranz(profil,farbe,start=0,bogen=2*pi) {
    const punkte=profil.map(([r,x])=>new T.Vector2(r,x));
    t(new T.LatheGeometry(punkte,Math.max(2,Math.ceil(bogen*4)),start,bogen),farbe,0,0,0,0,0,pi/2);
  }
  kranz([[.282,-.043],[.346,-.043],[.346,.043],[.282,.043],[.282,-.043]],0x95512e);
  kranz([[.336,-.061],[.362,-.061],[.37,-.049],[.37,.049],[.362,.061],[.336,.061]],eisen);
  const farbstreifen=[[.303,-.063],[.358,-.063],[.372,-.052],[.372,.052],[.358,.063],[.303,.063]];
  kranz(farbstreifen,0xf5c467,1.31,.53);
  kranz(farbstreifen,0xf6d58f,1.04,.135);
  kranz(farbstreifen,0x389795,3.98,.72);
  for(let i=0;i<9;i++) {
    const a=2*pi*i/9;
    const c=i===0?0xf9cb74:i===5?petrol:i%2?0xb3753a:0x864724;
    const speiche=new T.CylinderGeometry(.026,.037,.24,6).scale(1,1,.76);
    t(speiche,c,0,.175*Math.cos(a),.175*Math.sin(a),a);
    if(i===0 || i===5) t(rund(.037,.045,6),eisen,0,.2*Math.cos(a),.2*Math.sin(a),a);
  }
  t(rund(.093,.155,12),0x6d361d,0,0,0,0,0,pi/2);
  t(rund(.072,.188,10),eisen,0,0,0,0,0,pi/2);
  t(rund(.04,.211,6),gold,0,0,0,0,0,pi/2);
  return fertig();
}

// Längsachse −z. Der Handgriff liegt in 1,6 m Abstand vom Drehlager.
export function holm() {
  const {setze:t,fertig}=bauteile();
  const balken=box(.074,.085,1.48), uv=balken.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)*3);
  t(balken,0xbd7538,0,0,-.74);
  t(box(.082,.092,.146),eisen,0,0,-.112);
  t(box(.082,.094,.035),gold,0,0,-.2);
  t(rund(.042,.35,9),0x542a1b,0,0,-1.558,pi/2);
  for(let i=0;i<7;i++) t(rund(.044,.023,8),i%2?0x8e5125:0xb67840,0,0,-1.51-.031*i,pi/2);
  for(const z of [-1.46,-1.73]) t(rund(.051,.032,10),gold,0,0,z,pi/2);
  for(const z of [-.24,-.27,-.3]) t(rund(.061,.026,8),0xd6af6b,0,0,z,pi/2);
  return fertig();
}

export function apfel() {
  const {setze:t,fertig}=bauteile();
  t(new T.SphereGeometry(.055,10,7).scale(1,.95,1),stoffe.apfel,0,0,0);
  t(rund(.004,.033,5),0x4a2d17,0,.056,0,0,0,.2);
  t(new T.OctahedronGeometry(.025).scale(1,.23,.5),0xb2d639,.019,.062,0,0,0,.24);
  return fertig();
}
