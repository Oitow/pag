import { stoffe } from './bildsprache.js';
import * as T from 'three';
import { BODEN,FASS,SPUR,STAND,steg } from './karren-physik.js';
import { apfel,aufbau,bruecke,holm,maserung,rad } from './karren-modell.js';

// Alle Flecken in einem Puffer. Beim Wachsen eines Flecks nur dessen
// Bodenpunkte abfragen, auch wenn schon 63 weitere Flecken herumliegen.
function nasseStellen(mesh,boden) {
  const geo=new T.BufferGeometry(), ecken=10, max=64, index=[];
  const punkte=new T.BufferAttribute(new Float32Array(max*(ecken+1)*3),3);
  const alt=Array.from({length:max},()=>({r:0}));
  const kreis=Array.from({length:ecken},(_,i)=>{
    const a=i*2*Math.PI/ecken;
    return {x:Math.sin(a),z:Math.cos(a)};
  });
  for(let i=0;i<max;i++) {
    const j=i*(ecken+1);
    for(let k=0;k<ecken;k++) index.push(j,j+k+1,j+(k+1)%ecken+1);
  }
  geo.setIndex(index);
  geo.setAttribute('position',punkte);
  const flecken=mesh(geo,new T.MeshPhongMaterial({color:0x21404a,transparent:true,
    opacity:.44,depthWrite:false,shininess:26,specular:0x86bbc4,polygonOffset:true,polygonOffsetFactor:-2}));
  flecken.frustumCulled=flecken.visible=false;
  let zuletzt=-1;
  return function feucht(s) {
    if(zuletzt===s.nassStand) return;
    zuletzt=s.nassStand;
    let ende=0;
    for(let i=0;i<Math.min(max,s.nass.length);i++) {
      const n=s.nass[i], a=alt[i];
      if(n.r) ende=i+1;
      if(a.r===n.r && (!n.r || (a.x===n.x && a.z===n.z))) continue;
      a.r=n.r; a.x=n.x; a.z=n.z;
      let j=i*(ecken+1);
      if(!n.r) {
        punkte.array.fill(0,j*3,(j+ecken+1)*3);
        continue;
      }
      punkte.setXYZ(j++,n.x,boden(n.x,n.z)+.012,n.z);
      for(const p of kreis) {
        const x=n.x+n.r*p.x, z=n.z+n.r*p.z;
        punkte.setXYZ(j++,x,boden(x,z)+.012,z);
      }
    }
    punkte.needsUpdate=true;
    geo.setDrawRange(0,ende*ecken*3);
    flecken.visible=ende>0;
    if(ende) geo.computeVertexNormals();
  };
}

function bodenschatten(mesh,boden,welt) {
  const geo=new T.PlaneGeometry(2.49,2.1,10,8).rotateX(-Math.PI/2);
  const o=mesh(geo,new T.MeshBasicMaterial({color:0x1e0e08,transparent:true,
    opacity:.53,depthWrite:false,vertexColors:true}));
  const pos=geo.attributes.position, weich=new T.BufferAttribute(new Float32Array(pos.count*4),4);
  for(let i=0;i<pos.count;i++) {
    const d=Math.hypot(pos.getX(i)/1.24,pos.getZ(i)/1.04);
    weich.setXYZW(i,1,1,1,T.MathUtils.smoothstep(1-d,0,.62));
  }
  geo.setAttribute('color',weich);
  const feld=new Float64Array(9);
  let altWinkel;
  return function schatten(x,z,winkel,sin,cos,r) {
    if(altWinkel===winkel && x===o.position.x && z===o.position.z
      && feld[0]===r[0] && feld[2]===r[1] && feld[6]===r[2] && feld[8]===r[3]) return;
    altWinkel=winkel;
    o.rotation.y=winkel;
    // Außerhalb des Stegs nur fünf zusätzliche Höhen zwischen den vier Radkontakten.
    feld[0]=r[0]; feld[2]=r[1]; feld[6]=r[2]; feld[8]=r[3];
    feld[4]=boden(x,z);
    if(welt) {
      feld[1]=boden(x-sin*STAND,z-cos*STAND);
      feld[3]=boden(x-cos*SPUR,z+sin*SPUR);
      feld[5]=boden(x+cos*SPUR,z-sin*SPUR);
      feld[7]=boden(x+sin*STAND,z+cos*STAND);
    }
    o.position.set(x,feld[4]+.012,z);
    for(let i=0;i<pos.count;i++) {
      const dx=pos.getX(i), dz=pos.getZ(i);
      if(!welt) {
        pos.setY(i,boden(x+dx,z+dz)-feld[4]);
        continue;
      }
      const u=dx/SPUR, v=dz/STAND, a=u<0?-1:1, b=v<0?-3:3;
      const mitte=T.MathUtils.lerp(feld[4],feld[4+a],Math.abs(u));
      const seite=T.MathUtils.lerp(feld[4+b],feld[4+a+b],Math.abs(u));
      pos.setY(i,T.MathUtils.lerp(mitte,seite,Math.abs(v))-feld[4]);
    }
    pos.needsUpdate=true;
  };
}

export function createKarrenAnsicht(gruppe,seed,{welt=false,boden=steg}={}) {
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.8,map:maserung(seed)});
  function mesh(g,m=mat,parent=gruppe,anzahl=0) {
    const o=anzahl ? new T.InstancedMesh(g,m,anzahl) : new T.Mesh(g,m);
    o.castShadow=m===mat;
    o.receiveShadow=true;
    parent.add(o);
    return o;
  }
  if(!welt) mesh(bruecke(seed));
  const wagen=mesh(aufbau(seed,welt)), raeder=mesh(rad(),mat,gruppe,4);
  const holme=welt?mesh(holm(),mat,gruppe,2):null;
  const objekt=new T.Object3D(), achse=new T.Vector3(0,0,-1), richtung=new T.Vector3();
  const schatten=bodenschatten(mesh,boden,welt), feucht=nasseStellen(mesh,boden);
  const wasserMat=new T.MeshPhongMaterial({color:stoffe.wasser,emissive:stoffe.schimmer,
    specular:0xc2ffff,shininess:35,transparent:true,opacity:.76,side:T.DoubleSide});
  const wasser=[-FASS,FASS].map(dx=>{
    const o=mesh(new T.CircleGeometry(.454,40).rotateX(-Math.PI/2),wasserMat,wagen);
    o.position.set(dx,BODEN,0);
    return o;
  });
  const aepfel=mesh(apfel(),new T.MeshStandardMaterial({vertexColors:true,roughness:.41}),gruppe,18);
  const tropfen=mesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial({color:0x87e9fc}),gruppe,96);
  // Die Instanzen bewegen sich im lokalen Planetenrahmen. Eine einmalig aus
  // dem Startbild berechnete Hüllkugel wäre schon nach wenigen Metern falsch.
  raeder.frustumCulled=aepfel.frustumCulled=tropfen.frustumCulled=false;
  if(holme) holme.frustumCulled=false;
  function zugholme(s,sin,cos) {
    const griff=s.zug && s.griff;
    for(let i=0;i<2;i++) {
      const seite=i?1:-1;
      objekt.position.set(seite*.63,.59,-.98).applyMatrix4(wagen.matrix);
      const hand=s.zug && s.haende?.[i];
      if(hand) richtung.copy(hand);
      else {
        const x=(griff?griff.x:s.x-sin*2.45)+seite*.34*cos;
        const z=(griff?griff.z:s.z-cos*2.45)-seite*.34*sin;
        richtung.set(x,griff?griff.y:boden(x,z)+.11,z);
      }
      richtung.sub(objekt.position);
      objekt.scale.set(1,1,richtung.length()/1.6);
      objekt.quaternion.setFromUnitVectors(achse,richtung.normalize());
      objekt.updateMatrix();
      holme.setMatrixAt(i,objekt.matrix);
    }
    holme.instanceMatrix.needsUpdate=true;
  }
  let n=0;
  function frucht(p,dx) {
    objekt.position.copy(p);
    if(dx!==undefined) {
      objekt.position.x+=dx;
      objekt.position.y+=BODEN;
      objekt.position.applyMatrix4(wagen.matrix);
    }
    objekt.rotation.set(0,n*2.4,.16);
    if(dx!==undefined) objekt.quaternion.premultiply(wagen.quaternion);
    objekt.updateMatrix();
    aepfel.setMatrixAt(n++,objekt.matrix);
  }
  return function update(s) {
    feucht(s);
    const l=s.lage, z=welt?s.z:-s.m, winkel=welt?s.winkel:0;
    const sin=Math.sin(winkel),cos=Math.cos(winkel);
    wagen.position.set(s.x,l.hub,z);
    wagen.rotation.set(l.nick,winkel,l.roll,'YXZ');
    wagen.updateMatrix();
    schatten(s.x,z,winkel,sin,cos,l.raeder);
    if(holme) zugholme(s,sin,cos);
    objekt.scale.setScalar(1);
    for(let i=0;i<4;i++) {
      const dx=i%2?SPUR:-SPUR, dz=i<2?-STAND:STAND;
      objekt.position.set(s.x+cos*dx+sin*dz,.37+l.raeder[i],z-sin*dx+cos*dz);
      objekt.rotation.set(.73*i-(welt?s.rollweg[i]:s.m)/.37,winkel,0,'YXZ');
      objekt.updateMatrix();
      raeder.setMatrixAt(i,objekt.matrix);
    }
    raeder.instanceMatrix.needsUpdate=true;
    n=0;
    for(let i=0;i<2;i++) {
      const tank=s.tanks[i], o=wasser[i], g=o.geometry, a=g.attributes.position;
      o.visible=tank.liter>.01;
      if(o.visible) {
        for(let j=0;j<a.count;j++) a.setY(j,tank.pegel(a.getX(j),a.getZ(j)));
        a.needsUpdate=true;
        g.computeVertexNormals();
      }
      for(const p of tank.aepfel) frucht(p,o.position.x);
    }
    for(const p of s.lose) frucht(p.pos);
    aepfel.count=n;
    aepfel.instanceMatrix.needsUpdate=true;
    n=0;
    for(const p of s.spritzer) if(p.an) {
      objekt.position.copy(p);
      objekt.scale.set(p.r,1.4*p.r,p.r);
      objekt.updateMatrix();
      tropfen.setMatrixAt(n++,objekt.matrix);
    }
    tropfen.count=n;
    if(n) tropfen.instanceMatrix.needsUpdate=true;
  };
}
