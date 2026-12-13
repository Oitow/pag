import * as THREE from 'three';
import {rng,hashSeed} from '../../../engine/core/rng.js';
import {N,MITTE,DX,G} from './ausbruch-physik.js';

import { gestein, partikel } from './elemente-ansicht.js';

export function createAusbruchAnsicht(gruppe,seed) {
  const zufall=rng(hashSeed(seed,'asche')), fels=gestein(gruppe,N,DX);
  const {punkt,fertig}=partikel(gruppe);
  const steine=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1),new THREE.MeshBasicMaterial(),24);
  steine.frustumCulled=false;
  gruppe.add(steine);
  const dummy=new THREE.Object3D(), farbe=new THREE.Color();
  const wolken=[], ringe=[];
  const wellen=new THREE.InstancedMesh(new THREE.RingGeometry(.91,1,48).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xc2faff,transparent:true,opacity:.63,depthWrite:false}),24);
  wellen.frustumCulled=false;
  gruppe.add(wellen);
  function rauch(art,x,y,z,r=1) {
    const asche=art==='asche', funke=art==='funke', staub=art==='staub';
    const a=zufall()*Math.PI*2, v=zufall()*(funke?16:asche?5:3);
    const leben=funke?1.4+zufall()*2:asche?4+zufall()*4:1.3+zufall()*1.7;
    wolken.push({x,y,z,vx:Math.cos(a)*v,vz:Math.sin(a)*v,vy:funke?13+zufall()*26:asche?12+zufall()*9:4+zufall()*6,
      t:0,leben,art,r:r*(.65+zufall()*.7),form:1+zufall()*41,asche,funke,staub});
    if(wolken.length>970) wolken.shift();
  }
  function effekt(art,x,y,z,r) {
    if(art==='gischt') ringe.push({x,y,z,t:0});
    const n=art==='gischt'?8:art==='staub'?6:art==='glut'?9:1;
    for(let i=0;i<n;i++) rauch(art==='glut'?'funke':art,x,y,z,r);
  }
  let alt=-1, version=-1;
  function update(sim,dt,wx,wz,pixel) {
    const t=sim.zeit,h=sim.feld.boden[MITTE];
    if(version!==sim.version || (t!==alt && (sim.feld.aktiv || alt<18))) {
      fels(sim.feld,t);
      version=sim.version;
    }
    if(t>0 && t<12) {
      for(let j=Math.floor(Math.max(0,alt)*62);j<Math.floor(t*62);j++) {
        rauch(j%3?'funke':'asche',(zufall()-.5)*8,h+3,(zufall()-.5)*8);
      }
      const puls=.85+.15*Math.sin(t*23);
      punkt(0,h+6,0,42*puls,0,3,.18,.01,.8);
      punkt(0,h+5,0,24*puls,0,3,1.4,.1,1);
    }
    alt=t;
    let n=0;
    for(const k of sim.brocken()) {
      const {x,y,z}=k.pos, r=k.radius, alter=t-k.daten.start;
      const glimm=k.daten.nass?0:Math.max(0,1-alter/8);
      const winkel=k.daten.winkel??=k.daten.dreh;
      if(!k.ruht) k.daten.winkel=winkel+dt*2;
      dummy.position.set(x,y,z); dummy.rotation.set(winkel,2*winkel,k.daten.dreh);
      dummy.scale.set(r,r*.85,r*1.22); dummy.updateMatrix();
      steine.setMatrixAt(n,dummy.matrix);
      steine.setColorAt(n++,farbe.setRGB(.041+.4*glimm,.033+.038*glimm,.031));
      if(glimm>0) {
        punkt(x,y,z,r*6,0,2,.19,.01,glimm);
        for(let i=1;i<=6;i++){
          const a=i*.037;
          punkt(x-k.vel.x*a,y-k.vel.y*a-G*.5*a*a,z-k.vel.z*a,r*(4-i*.38),0,3,.65-i*.09,.01,glimm*(1-i*.11));
        }
      }
    }
    steine.count=n; steine.instanceMatrix.needsUpdate=true;
    if(n) steine.instanceColor.needsUpdate=true;
    for(let i=wolken.length-1;i>=0;i--) {
      const p=wolken[i]; p.t+=dt;
      const u=p.t/p.leben;
      if(u>=1){wolken.splice(i,1);continue;}
      const drift=p.funke ? .12 : Math.min(1,p.t*.8);
      p.x+=dt*(p.vx+wx*drift); p.z+=dt*(p.vz+wz*drift);
      p.y+=dt*p.vy;
      if(p.funke) {
        p.vy-=G*dt;
        punkt(p.x,p.y,p.z,p.r*2.7,0,3,.63,.03,1-u);
      } else {
        const r=p.r*(p.asche?12+u*52:4+u*17);
        const licht=p.asche?(.045+u*.1):p.staub ? .21 : 1.17;
        const feuer=p.asche?Math.exp(-u*16):0;
        punkt(p.x,p.y,p.z,r,p.form,licht+feuer*2,licht+feuer*.19,licht*1.09,(1-u)*.74);
      }
    }
    dummy.rotation.set(0,0,0); n=0;
    for(let i=ringe.length-1;i>=0;i--){
      const p=ringe[i]; p.t+=dt;
      if(p.t>1.6){ringe.splice(i,1);continue;}
      dummy.position.set(p.x,p.y+.32,p.z); dummy.scale.setScalar(1+8*p.t);
      dummy.updateMatrix(); wellen.setMatrixAt(n++,dummy.matrix);
    }
    wellen.count=n; wellen.instanceMatrix.needsUpdate=true;
    fertig(pixel);
  }
  return {effekt,update};
}
