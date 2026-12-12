// Kleine, ortsfeste Rechenfelder auf der Kugel. Ohne Quelle gibt es weder
// ein Netz noch einen Simulationsschritt. Kein Eintrag im Speicherstand.
import * as THREE from 'three';
import {rng,hashSeed} from '../../../engine/core/rng.js';
import {createSchichten} from './elemente-fluss.js';
import {gestein,partikel} from './elemente-ansicht.js';

const N=57, M=(N-1)/2, MAX=3;
// Zufluss auf eine kleine Quellfläche verteilen, auch bei sofortiger Erstarrung.
const duese=[];
let gewicht=0;
for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++){
  const w=Math.max(0,10-a*a-b*b);
  if(w>0) { duese.push([a+b*N,w]); gewicht+=w; }
}
const frei=gruppe=>{
  gruppe.removeFromParent();
  gruppe.traverse(o=>{o.geometry?.dispose(); o.material?.dispose();});
};

export function createWeltElemente(welt) {
  const {R,planet,anker,zw,cam}=welt;
  const felder=[], wolken=[], v=new THREE.Vector3(), d=new THREE.Vector3();
  const zufall=rng(hashSeed(welt.seed,'dampf-welt'));
  let puffer, zeit=0, rest=0, wechsel=0, bild=0;
  function spur(p,art,r=1) {
    if(wolken.length>=164) return;
    if(!puffer) {
      const gruppe=new THREE.Group();
      anker.add(gruppe);
      puffer={gruppe,...partikel(gruppe,164)};
    }
    const dampf=art==='dampf';
    wolken.push({p:p.clone(),u:p.clone().normalize(),art,t:0,r:r*(.65+zufall()*.6),
      form:1+18*zufall(), leben:dampf?1.4+zufall():.6+zufall()*.4, tempo:dampf?1.7+zufall():3+zufall()*3});
  }
  function feldNeu(mitte) {
    const y=mitte.clone().normalize(), z=new THREE.Vector3(0,1,0);
    if(Math.abs(y.y)>.96) z.set(1,0,0);
    z.projectOnPlane(y).normalize();
    const x=y.clone().cross(z);
    const gruppe=new THREE.Group();
    gruppe.position.copy(y).multiplyScalar(R);
    gruppe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
    anker.add(gruppe);
    const h=new Float32Array(N*N), w=h.slice(), heiss=h.slice();
    const f=createSchichten({n:N,dx:1,boden:h,wasser:w,heiss,mitGuss:true});
    const netz=gestein(gruppe,N,1,true);
    const ort=(a,b)=>d.copy(y).addScaledVector(x,a/R).addScaledVector(z,b/R).normalize();
    const quellen=[];
    let version='', pegel=-1, fluss=false, neu=true, alter=zeit;
    function boden() {
      const stand=planet.eingriffe.version+'/'+planet.feld.version;
      const anstieg=welt.dienste.flussAnstieg||0;
      if(stand===version && (!fluss || Math.abs(anstieg-pegel)<.025)) return;
      fluss=false;
      version=stand; pegel=anstieg;
      for(let i=0;i<h.length;i++){
        const q=ort(i%N-M,Math.floor(i/N)-M);
        const p=planet.probe(q.x,q.y,q.z,1);
        h[i]=p.h;
        if(p.fluss) fluss=true;
        w[i]=p.wasser+(p.fluss?pegel:0);
        heiss[i]=p.lava || 0;
      }
      neu=true;
    }
    function punkt(i,hoehe) {
      return ort(i%N-M,Math.floor(i/N)-M).multiplyScalar(R+hoehe);
    }
    function quelle(q,art,menge,takte) {
      boden();
      const i=Math.round(q.dot(x)*R)+M+N*(M+Math.round(q.dot(z)*R));
      if(quellen.length>=6) return false;
      quellen.push({i,art,rate:menge/takte,takte});
      alter=zeit;
      if(art==='wasser') spur(punkt(i,Math.max(h[i],w[i])),'gischt',1.5);
      return true;
    }
    function schritt(){
      if(!quellen.length && !f.aktiv) return;
      for(let j=quellen.length-1;j>=0;j--){
        const q=quellen[j];
        for(const [k,w] of duese) f.zufluss(q.i+k,q.rate*w/gewicht,q.art);
        if(!--q.takte) quellen.splice(j,1);
      }
      let anzahl=0;
      f.schritt(zw.wetter.regen,(i,dicke,nass)=>{
        if(anzahl>=6 || zufall()>dicke*(nass?14:.4)) return;
        spur(punkt(i,Math.max(h[i]+f.basalt[i]+f.lava[i],w[i])),'dampf',nass?1:.5);
        anzahl++;
      });
      neu=true;
    }
    // Bilineare Schichtdicke für Füße und lose Dinge.
    function tiefe(q,a) {
      const u=q.dot(x)*R+M, b=q.dot(z)*R+M;
      if(u<0 || b<0 || u>=N-1 || b>=N-1) return 0;
      const i=Math.floor(u),j=Math.floor(b),k=i+N*j,tx=u-i,tz=b-j;
      return (1-tz)*((1-tx)*a[k]+tx*a[k+1])+tz*((1-tx)*a[k+N]+tx*a[k+N+1]);
    }
    return {f,gruppe,y,quelle,schritt,boden,tiefe,
      get alter(){return alter;},get aktiv(){return quellen.length>0 || f.aktiv;},
      zeichne(){
        gruppe.visible=cam.distanceToSquared(d.copy(y).multiplyScalar(R+h[M*N+M]))<500**2;
        if(gruppe.visible && (neu||this.aktiv)){netz(f,zeit,neu);neu=false;}
      }
    };
  }
  function abstand(q,a){return q.distanceToSquared(a.y)*R*R;}
  function loesche(a){
    frei(a.gruppe);
    felder.splice(felder.indexOf(a),1);
    if(a.f.erstarrt) wechsel++;
  }
  function quelle(ort,art,menge=art==='wasser'?27:38,takte=art==='wasser'?24:90) {
    if(!ort || !ort.lengthSq() || !['wasser','lava'].includes(art) || !Number.isFinite(menge) || !(menge>0) || !Number.isInteger(takte)||takte<1) return false;
    const q=ort.clone().normalize();
    const kegel=welt.dienste.ausbruch?.quelle(q,art,menge,takte);
    if(kegel!=null) return kegel;
    let a=felder.find(a=>abstand(q,a)<(M-3)**2);
    if(!a) {
      if(felder.length>=MAX) {
        const alt=felder.filter(f=>!f.aktiv).sort((a,b)=>a.alter-b.alter)[0];
        if(!alt) return false;
        loesche(alt);
      }
      a=feldNeu(q);
      felder.push(a);
    }
    return a.quelle(q,art,menge,takte);
  }
  function basalt(x,y,z) {
    if(!felder.length) return 0;
    v.set(x,y,z);
    let b=0;
    for(const a of felder) if(abstand(v,a)<2*M*M) b+=a.tiefe(v,a.f.basalt);
    return b;
  }
  function update(dt,pixel){
    if(!felder.length && !wolken.length) return;
    zeit+=dt;
    rest+=Math.min(.2,dt);
    for(const a of felder) a.boden();
    while(rest>=1/15-1e-10){
      for(const a of felder) a.schritt();
      rest-=1/15;
    }
    let brennt=false;
    for(const a of [...felder]){
      if(!a.aktiv && !a.f.erstarrt){loesche(a);continue;}
      a.zeichne();
      v.copy(cam).normalize();
      if(a.f.aktiv && abstand(v,a)<2*M*M && welt.spieler().gehen){
        const l=a.tiefe(v,a.f.lava);
        if(l>.012) {
          const hoehe=cam.length()-R-a.tiefe(v,a.f.boden)-a.tiefe(v,a.f.basalt);
          if(hoehe>-.25 && hoehe<l+2.2) brennt=true;
        }
      }
    }
    if(brennt) welt.dienste.ueberleben?.schaden(40*dt,'Lava');
    if(zeit>=bild){
      if(wechsel || felder.some(a=>a.f.erstarrt!==(a.zuletzt||0))) {
        welt.nahwelt?.invalidiere();
        for(const a of felder) a.zuletzt=a.f.erstarrt;
        wechsel=0;
      }
      bild=zeit+.35;
    }
    if(!puffer) return;
    for(let i=wolken.length-1;i>=0;i--){
      const w=wolken[i],p=w.p,t=(w.t+=dt)/w.leben;
      if(t>=1){wolken.splice(i,1);continue;}
      const dampf=w.art==='dampf';
      p.addScaledVector(zw.windWelt,dt*zw.wetter.wind*(dampf?9:2)*Math.min(1,t*3));
      p.addScaledVector(w.u,dt*(dampf?w.tempo:w.tempo-9.81*w.t));
      puffer.punkt(p.x,p.y,p.z,w.r*(dampf?1+5*t:1+2*t),w.form,dampf?1.15:.32,1,1.1,(1-t)*.64);
    }
    puffer.fertig(pixel);
    if(!wolken.length){frei(puffer.gruppe);puffer=null;}
  }
  function leeren(){
    for(const a of [...felder]) loesche(a);
    if(puffer) frei(puffer.gruppe);
    wolken.length=0; puffer=null;
    welt.nahwelt?.invalidiere();
    rest=wechsel=0;
  }
  return {quelle,basalt,spur,update,leeren,dispose:leeren,
    get info(){
      const summe=key=>felder.reduce((s,a)=>s+a.f[key],0);
      return {felder:felder.length,aktiv:felder.filter(a=>a.aktiv).length,basalt:summe('erstarrt'),
        verdampft:summe('verdampft'),wasserKontakt:summe('meer'),partikel:wolken.length};
    }};
}
