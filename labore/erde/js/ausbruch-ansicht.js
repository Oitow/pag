import * as THREE from 'three';
import {rng,hashSeed} from '../../../engine/core/rng.js';
import {N,MITTE,DX,G} from './ausbruch-physik.js';

const rauschen = `
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
  vec2 i=floor(p),u=fract(p);
  u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}`;

// Ein Netz über dem Küstenkegel. Das Schichtprofil steuert die Glut.
// Höhen kommen aus derselben Probe wie Aufprall und Fluss.
function gestein(gruppe) {
  const geo=new THREE.PlaneGeometry((N-1)*DX,(N-1)*DX,N-1,N-1);
  geo.rotateX(-Math.PI/2);
  const a=geo.attributes.position;
  const schicht=new THREE.BufferAttribute(new Float32Array(N*N*2),2);
  geo.setAttribute('schicht',schicht);
  const mat=new THREE.ShaderMaterial({
    uniforms:{zeit:{value:0}},
    vertexShader:`
    attribute vec2 schicht;
    varying vec2 masse;
    varying vec3 p;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){
      p=position; masse=schicht;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    varying vec2 masse;
    varying vec3 p;
    uniform float zeit;
    #include <logdepthbuf_pars_fragment>
    ${rauschen}
    void main(){
      #include <logdepthbuf_fragment>
      vec2 uv=p.xz;
      float r=length(uv);
      vec2 stein=uv+vec2(.31,.53)*p.y;
      float f=noise2(stein*.26)*.55+noise2(stein*.87)*.3+noise2(stein*3.)*.15;
      if(p.y<-.12) discard;
      if(r+f*7.>95. && masse.x+masse.y<.001) discard;
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      float hell=.58+.42*dot(n,normalize(vec3(-.6,.65,.43)));
      float rippe=noise2(24.*uv/max(r,1.)+r*.04+f*.42);
      vec3 fels=mix(vec3(.026,.023,.032),vec3(.145,.115,.103),f*f+rippe*.36)*hell;
      fels*=1.-.6*smoothstep(.002,.045,masse.y);
      vec2 strom=uv-uv/max(r,1.)*zeit*1.6;
      float scholle=noise2(strom*.57+f)+.29*noise2(strom*1.38);
      float glut=smoothstep(.003,.051,masse.x);
      float bruch=noise2(strom*.88+scholle*1.35)+.28*noise2(strom*2.7);
      float kruste=smoothstep(.72,.93,bruch)*(1.-.6*smoothstep(.03,.25,masse.x));
      glut*=1.-.97*kruste;
      float fluss=smoothstep(.34,.83,scholle);
      vec3 lava=mix(vec3(.36,.008,.001),vec3(2.6,.235,.004),fluss);
      lava=mix(lava,vec3(4.,1.95,.26),smoothstep(.84,1.18,scholle));
      float rand=smoothstep(.003,.12,masse.x);
      vec3 farbe=mix(fels,lava*(.36+.64*rand),glut);
      farbe+=vec3(.23,.021,.001)*exp(-r*.155)*(.84+.16*sin(zeit*7.));
      gl_FragColor=vec4(farbe,1.);
      #include <colorspace_fragment>
    }`
  });
  const netz=new THREE.Mesh(geo,mat);
  netz.frustumCulled=false;
  gruppe.add(netz);
  return (feld,t)=>{
    mat.uniforms.zeit.value=t;
    for(let i=0;i<schicht.count;i++) {
      const l=feld.lava[i], b=feld.basalt[i];
      a.setY(i,feld.boden[i]+.44+b+l);
      schicht.setXY(i,l,b);
    }
    a.needsUpdate=schicht.needsUpdate=true;
  };
}

// Weiche Rauchballen, Dampf, glühende Schlieren und Funken in einem Puffer.
function partikel(gruppe) {
  const max=1152, geo=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(new Float32Array(max*3),3);
  const farbe=new THREE.BufferAttribute(new Float32Array(max*4),4);
  const art=new THREE.BufferAttribute(new Float32Array(max*2),2);
  geo.setAttribute('position',pos); geo.setAttribute('tinte',farbe); geo.setAttribute('form',art);
  const mat=new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{pixel:{value:500}},
    vertexShader:`
    uniform float pixel;
    attribute vec4 tinte;
    attribute vec2 form;
    varying vec4 c;
    varying float typ;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(form.x*pixel/max(1.,-mv.z),1.,380.);
      c=tinte; typ=form.y;
      gl_Position=projectionMatrix*mv;
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    varying vec4 c;
    varying float typ;
    #include <logdepthbuf_pars_fragment>
    ${rauschen}
    void main(){
      #include <logdepthbuf_fragment>
      vec2 p=gl_PointCoord*2.-1.;
      float r=dot(p,p);
      if(r>=1.) discard;
      float a=1.-r;
      vec3 rgb=c.rgb;
      if(typ>.5) {
        float f=noise2(p*3.+typ)*.7+noise2(p*8.-typ)*.3;
        a=smoothstep(0.,.66,a+f*.65-.56);
        rgb*=.65+f*.48-.2*p.y;
      }else a=a*a*a;
      gl_FragColor=vec4(rgb,a*c.a);
      #include <colorspace_fragment>
    }`
  });
  const punkte=new THREE.Points(geo,mat);
  punkte.frustumCulled=false;
  punkte.renderOrder=5;
  gruppe.add(punkte);
  let i=0;
  return {
    punkt(x,y,z,r,typ,rot,g,b,alpha){
      if(i>=max) return;
      pos.setXYZ(i,x,y,z); art.setXY(i,r,typ); farbe.setXYZW(i,rot,g,b,alpha); i++;
    },
    fertig(pixel){
      mat.uniforms.pixel.value=pixel;
      geo.setDrawRange(0,i); i=0;
      pos.needsUpdate=farbe.needsUpdate=art.needsUpdate=true;
    }
  };
}

export function createAusbruchAnsicht(gruppe,seed) {
  const zufall=rng(hashSeed(seed,'asche')), fels=gestein(gruppe);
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
