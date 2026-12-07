import { createKoerperWelt } from '../../../engine/gameplay/koerper.js';

const sorten = {
  Kiesel: [0.12, 0x807b70, 1], Brocken: [0.24, 0x70685e, 3],
  Stock: [0.07, 0x6b462b, 1], Eisbergsalat: [0.18, 0x9bc853, 2], Möhre: [0.07, 0xe67e26, 1],
};
const limit = 30;

export function ringGeschlossen(steine, ziel = 12) {
  const winkel = [];
  let gewicht = 0;
  for (const { x, z, art } of steine) {
    const r = Math.hypot(x, z);
    if (r < .48 || r > 1.28 || !['Kiesel', 'Brocken'].includes(art)) continue;
    gewicht += art === 'Brocken' ? 2 : 1;
    winkel.push(Math.atan2(z, x));
  }
  if (gewicht < ziel || winkel.length < 5) return false;
  winkel.sort((a,b) => a-b);
  winkel.push(winkel[0] + 2*Math.PI);
  return winkel.slice(1).every((w,i) => w-winkel[i] < 1.55);
}

// Einmalig einen trockenen Platz suchen, auf dem der Ring auch vor dem Verankern liegen bleibt.
export function findeGriffplatz({ THREE, planet, oben, vorn }) {
  const R=planet.radius, rechts=new THREE.Vector3().crossVectors(vorn,oben).normalize();
  const punkt=(a,b)=>oben.clone().addScaledVector(rechts,a/R).addScaledVector(vorn,b/R).normalize();
  const muster=[[0,0],[0,-3],[2,-1],[-2,-1],[0,3],[2,1],[-2,1]];
  for(let i=0;i<12;i++)muster.push([Math.sin(i*Math.PI/6),Math.cos(i*Math.PI/6)]);
  let start=oben.clone(), besteSpanne=Infinity;
  for(let ring=0;ring<=5;ring++)for(let ort=0;ort<(ring?12:1);ort++){
    const a=ring*5*Math.sin(ort*Math.PI/6),b=ring*5*Math.cos(ort*Math.PI/6);
    let tief=Infinity,hoch=-Infinity;
    for(const [dx,dz] of muster){
      const d=punkt(a+dx,b+dz),p=planet.probe(d.x,d.y,d.z,.5);
      if(p.h<=Math.max(0,p.wasser+.18)||p.fluss||p.lava>.08){hoch=Infinity;break;}
      tief=Math.min(tief,p.h);hoch=Math.max(hoch,p.h);
      if(hoch-tief>besteSpanne)break;
    }
    if(Number.isFinite(hoch)&&hoch-tief<besteSpanne){
      besteSpanne=hoch-tief;start=punkt(a,b-2.8);
      if(besteSpanne<.28)return start;
    }
  }
  return start;
}

export function createGriffprobe({ THREE:T, scene, cam, blick, oben, vorn, boden, radius, bodenziel, melde, aktiv }) {
  const vec = () => new T.Vector3();
  const y = oben.clone(), z = vorn.clone().negate(), x = vec().crossVectors(y,z).normalize();
  const basis = new T.Matrix4().makeBasis(x,y,z);
  const ursprung = cam.clone().addScaledVector(z,-2.8);
  ursprung.addScaledVector(y,-(ursprung.length()-radius-boden(y)));
  const gruppe = new T.Group();
  gruppe.quaternion.setFromRotationMatrix(basis);
  scene.add(gruppe);
  const lokal = p => { const d=p.clone().sub(ursprung); return vec().set(d.dot(x),d.dot(y),d.dot(z)); };
  const bodenHoehe = (a,b) => {
    const d = ursprung.clone().addScaledVector(x,a).addScaledVector(z,b).normalize();
    return d.multiplyScalar(radius+boden(d)).sub(ursprung).dot(y);
  };
  const physik = createKoerperWelt({welt:{bodenHoehe}, schwerkraft:12});
  const dinge = [], haende = [[],[]];
  let hand = 0, gekoppelt = false, ring = false;
  function mesh(geo,farbe,gruppeEl=gruppe) {
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:farbe,flatShading:true}));
    gruppeEl.add(m);
    return m;
  }
  const mitte=mesh(new T.CylinderGeometry(.27,.31,.045,12),0xb99873);
  mitte.position.y=bodenHoehe(0,0);
  function spawn(art,a,b,debug=false) {
    if(!debug&&dinge.filter(d=>!d.debug).length>=limit){melde('Testplatz voll · 30 Dinge',false);return;}
    const [r,farbe,kosten]=sorten[art];
    const geo=art==='Stock'?new T.CylinderGeometry(.042,.055,.72,7):art==='Möhre'?new T.ConeGeometry(.085,.32,8):new T.IcosahedronGeometry(r,art==='Eisbergsalat'?1:0);
    const m=mesh(geo,farbe);
    if(art==='Stock'||art==='Möhre')m.rotation.z=1.4;
    if(art==='Eisbergsalat')m.scale.set(1,.83,1.12);
    const k=physik.neu({pos:{x:a,z:b},radius:r,sprung:.15});
    m.position.copy(k.pos);
    const d={art,kosten,r,m,k,debug,gelegt:false};dinge.push(d);return d;
  }
  const karren=new T.Group();gruppe.add(karren);
  function brett(a,b,c,px,py,pz) {
    const m=mesh(new T.BoxGeometry(a,b,c),0x825a38,karren);m.position.set(px,py,pz);return m;
  }
  brett(1.05,.12,1.25,0,.46,0);
  for(const seite of [-1,1]){
    brett(.08,.32,1.25,seite*.49,.66,0);
    brett(.06,.07,1.16,seite*.34,.49,-1);
    const rad=mesh(new T.CylinderGeometry(.35,.35,.1,12),0x473a2f,karren);
    rad.rotation.z=Math.PI/2;rad.position.set(seite*.59,.35,.12);
  }
  karren.position.set(2,bodenHoehe(2,0),0);
  brett(1,.28,.07,0,.64,.59);
  brett(1,.28,.07,0,.64,-.59);
  const moehren=new T.InstancedMesh(new T.ConeGeometry(.055,.23,5),new T.MeshStandardMaterial({color:0xeb822a}),200);
  karren.add(moehren);moehren.count=0;
  const ladung=[],matrix=new T.Object3D();
  let draussen=0,warte=0;
  function zeichneLadung(){
    moehren.count=ladung.length;
    ladung.forEach((p,i)=>{
      matrix.position.copy(p);matrix.rotation.set(0,i*.7,1.38);matrix.updateMatrix();
      moehren.setMatrixAt(i,matrix.matrix);
    });
    moehren.instanceMatrix.needsUpdate=true;moehren.computeBoundingSphere();
  }
  function testladung(){
    for(const d of dinge.filter(d=>d.debug)){
      if(d.k)physik.entferne(d.k);
      for(const h of haende)if(h.includes(d))h.splice(h.indexOf(d),1);
      gruppe.remove(d.m);d.m.geometry.dispose();d.m.material.dispose();dinge.splice(dinge.indexOf(d),1);
    }
    ladung.length=0;draussen=0;
    for(let i=0;i<200;i++)ladung.push(vec().set((i%8-3.5)*.108,.56+Math.floor(i/64)*.08,(Math.floor(i/8)%8-3.5)*.138));
    zeichneLadung();
  }
  function vomKarren(p){return p.clone().applyQuaternion(karren.quaternion).add(karren.position);}
  function imKarren(p){return p.clone().sub(karren.position).applyQuaternion(karren.quaternion.clone().invert());}
  function einzeln(index){
    const p=vomKarren(ladung.splice(index,1)[0]);zeichneLadung();
    const d=spawn('Möhre',p.x,p.z,true);Object.assign(d.k.pos,p);d.m.position.copy(p);return d;
  }
  function verstauen(d,p){
    if(d.k)physik.entferne(d.k);d.k=null;d.gelegt=false;
    d.fracht=vec().set(Math.max(-.4,Math.min(.4,p.x)),.56+d.r,Math.max(-.5,Math.min(.5,p.z)));
    d.m.position.copy(vomKarren(d.fracht));
  }
  const seil=mesh(new T.CylinderGeometry(.024,.024,1,6),0xc5a16b);seil.visible=false;
  ['Brocken','Kiesel','Stock','Eisbergsalat','Möhre','Brocken','Kiesel'].forEach((art,i)=>spawn(art,(i%4-1.5)*.48,1.25+Math.floor(i/4)*.4));
  const panel=document.createElement('div');
  panel.style.cssText='position:fixed;z-index:14;top:15%;left:6px;max-width:min(47vw,300px);background:#18221ee8;color:white;border-radius:8px;padding:4px;font:12px system-ui;touch-action:manipulation';
  document.body.append(panel);
  const status=document.createElement('div');panel.append(status);
  const tasten=new Map();
  function knopf(text,code,fn,parent=panel){
    const b=document.createElement('button');b.textContent=text;b.style.cssText='min-height:36px;margin:1px;padding:2px 6px';
    b.onclick=()=>{if(aktiv())fn();};parent.append(b);if(code)tasten.set(code,fn);
  }
  panel.onpointerdown=e=>e.stopPropagation();
  const gewicht=i=>haende[i].reduce((sum,d)=>sum+d.kosten,0);
  function greifen(){
    const auge=lokal(cam),richtung=vec().set(blick.dot(x),blick.dot(y),blick.dot(z));
    let best=null,score=Infinity;
    for(const d of dinge.filter(d=>(d.k||d.fracht)&&!d.fest)){
      const v=d.m.position.clone().sub(auge),tiefe=v.dot(richtung);
      if(tiefe<0||tiefe>3.8)continue;
      const abstand=v.addScaledVector(richtung,-tiefe).length();
      if(abstand>d.r+.46)continue;
      const wert=abstand+.045*tiefe;
      if(wert<score){best=d;score=wert;}
    }
    if(!best&&ladung.length&&dinge.filter(d=>d.debug&&!d.fracht).length<12&&karren.position.distanceTo(auge)<3.8){
      const p=imKarren(auge), dir=richtung.clone().applyQuaternion(karren.quaternion.clone().invert());
      if(dir.y<-.06){
        const ziel=p.addScaledVector(dir,(.7-p.y)/dir.y);
        if(Math.abs(ziel.x)<.58&&Math.abs(ziel.z)<.7&&gewicht(hand)<3)best=einzeln(ladung.length-1);
      }
    }
    if(!best){melde('Gegenstand aus der Nähe anvisieren.',false);return;}
    if(gewicht(hand)+best.kosten>3){melde('Zu wenig Platz in dieser Hand.',false);return;}
    if(best.k)physik.entferne(best.k);best.fracht=null;best.k=null;best.gelegt=false;haende[hand].push(best);
  }
  function loslassen(wurf){
    const d=haende[hand].at(-1);if(!d)return;
    if(!wurf){
      const p=imKarren(lokal(cam)),dir=vec().set(blick.dot(x),blick.dot(y),blick.dot(z)).applyQuaternion(karren.quaternion.clone().invert());
      if(dir.y<-.05){
        const t=(.7-p.y)/dir.y;
        p.addScaledVector(dir,t);
        if(t>0&&t<4&&Math.abs(p.x)<.54&&Math.abs(p.z)<.65){haende[hand].pop();verstauen(d,p);return;}
      }
    }
    let ziel=wurf?null:bodenziel();
    // Auch zwischen zwei Terrain-LOD-Stufen aus kurzer Distanz genau auf den lokalen Boden legen.
    if(!wurf&&!ziel){
      const strahl=vec().set(blick.dot(x),blick.dot(y),blick.dot(z)),auge=lokal(cam);
      if(strahl.y<-.12)for(let t=.2;t<=4.05;t+=.08){
        const q=auge.clone().addScaledVector(strahl,t);
        if(q.y>bodenHoehe(q.x,q.z))continue;
        ziel=ursprung.clone().addScaledVector(x,q.x).addScaledVector(y,q.y).addScaledVector(z,q.z);break;
      }
    }
    if(!wurf&&!ziel){melde('Zum Ablegen auf nahen Boden schauen.',false);return;}
    const p=wurf?d.m.position.clone():lokal(ziel);
    if(!wurf)p.y=bodenHoehe(p.x,p.z)+d.r+.015;
    haende[hand].pop();d.gelegt=!wurf;
    d.k=physik.neu({pos:p,radius:d.r,sprung:.18});
    if(wurf)physik.impuls(d.k,6*blick.dot(x),6*blick.dot(y)+2,6*blick.dot(z));
  }
  function koppeln(){
    if(!gekoppelt&&karren.position.distanceTo(lokal(cam))>3.8){melde('Zum Ankoppeln näher an den Karren gehen.',false);return;}
    gekoppelt=!gekoppelt;seil.visible=gekoppelt;
  }
  knopf('Hand · H','KeyH',()=>hand=1-hand);knopf('Greifen · G','KeyG',greifen);
  knopf('Ablegen · J','KeyJ',()=>loslassen(false));knopf('Werfen · K','KeyK',()=>loslassen(true));
  knopf('Karren · U','KeyU',koppeln);
  knopf('200 Möhren laden',null,testladung);
  const kandidaten=()=>dinge.filter(d=>d.gelegt&&d.k?.ruht&&['Brocken','Kiesel'].includes(d.art)&&Math.abs(Math.hypot(d.k.pos.x,d.k.pos.z)-.88)<=.4);
  knopf('Ring verankern · B','KeyB',()=>{if(ring)for(const d of kandidaten())d.fest=true;});
  const ankern=panel.lastElementChild;
  const fach=document.createElement('details'),titel=document.createElement('summary');
  titel.textContent='Gegenstände hinzufügen';fach.append(titel);panel.append(fach);
  Object.keys(sorten).forEach(art=>knopf(art,null,()=>spawn(art,(dinge.length%5-2)*.32,1.45),fach));
  window.addEventListener('keydown',e=>{
    if(!aktiv()||!tasten.has(e.code)||e.ctrlKey||e.metaKey)return;
    e.stopImmediatePropagation();e.preventDefault();if(!e.repeat)tasten.get(e.code)();
  },true);
  return {update(dt){
    const auge=lokal(cam),nah=auge.lengthSq()<35*35;
    gruppe.visible=nah;panel.hidden=!nah||!aktiv();if(!nah)return;
    gruppe.position.copy(ursprung).sub(cam);
    physik.update(dt);
    // Nur schnelle Körper können einen schlafenden Nachbarn anstoßen.
    for(const d of dinge){
      if(!d.k||d.k.ruht||Math.hypot(d.k.vel.x,d.k.vel.y,d.k.vel.z)<1.2)continue;
      const neu=vec().copy(d.k.pos),weg=neu.clone().sub(d.m.position),laenge=weg.lengthSq();
      if(laenge<.000001)continue;
      for(const nachbar of dinge){
        if(!nachbar.k?.ruht||nachbar.fest)continue;
        const ab=nachbar.m.position.clone().sub(d.m.position);
        const t=Math.max(0,Math.min(1,ab.dot(weg)/laenge));
        if(ab.addScaledVector(weg,-t).lengthSq()>(d.r+nachbar.r)**2)continue;
        physik.impuls(nachbar.k,d.k.vel.x*.38,.35,d.k.vel.z*.38);
        d.k.vel.x*=.55;d.k.vel.z*=.55;break;
      }
    }
    const vor=vec().set(blick.dot(x),0,blick.dot(z)).normalize(), rechts=vec().set(-vor.z,0,vor.x);
    for(const d of dinge)if(d.k){
      const p=imKarren(vec().copy(d.k.pos)),alt=imKarren(d.m.position);
      if(!d.k.ruht&&p.y<.76&&alt.y>=.72&&Math.abs(p.x)<.48&&Math.abs(p.z)<.58)verstauen(d,p);
      else d.m.position.copy(d.k.pos);
    }
    for(let i=0;i<2;i++)haende[i].forEach((d,j)=>{
      d.m.position.copy(auge).addScaledVector(vor,.65+j*.09).addScaledVector(rechts,(i?1:-1)*(.31+j*.085));
      d.m.position.y+=-.39+j*.07+blick.dot(y)*.55;
    });
    warte=Math.max(0,warte-dt);
    if(gekoppelt){
      const vorher=karren.position.clone(),winkel=karren.rotation.y;
      const delta=auge.clone().sub(karren.position);delta.y=0;
      const l=delta.length();if(l>2.1)karren.position.addScaledVector(delta,(l-2.1)/l);
      karren.rotation.y=Math.atan2(-delta.x,-delta.z);
      karren.position.y=bodenHoehe(karren.position.x,karren.position.z);
      const weg=karren.position.distanceTo(vorher),tempo=weg/Math.max(.016,dt);
      const kurve=Math.abs(Math.atan2(Math.sin(karren.rotation.y-winkel),Math.cos(karren.rotation.y-winkel)));
      const steigung=Math.abs(karren.position.y-vorher.y)/Math.max(.04,Math.hypot(karren.position.x-vorher.x,karren.position.z-vorher.z));
      const lose=dinge.filter(d=>d.fracht);
      if(!warte&&tempo>1.5&&(kurve>.07||tempo>6||steigung>.4)&&(lose.length||ladung.length)&&dinge.filter(d=>d.debug&&!d.fracht).length<12){
        const d=lose.at(-1)||einzeln(ladung.length-1);
        const p=vomKarren(vec().set(draussen%2?.65:-.65,.97,.25));
        if(!d.k)d.k=physik.neu({pos:p,radius:d.r});
        Object.assign(d.k.pos,p);d.fracht=null;d.m.position.copy(p);
        physik.impuls(d.k,(p.x-karren.position.x)*2,1,(p.z-karren.position.z)*2);
        draussen++;warte=.35;
      }
      const anfang=vec().set(0,.49,-1.52).applyQuaternion(karren.quaternion).add(karren.position);
      const ende=auge.clone().addScaledVector(rechts,.28);ende.y-=.65;
      const strang=ende.clone().sub(anfang);seil.position.copy(anfang).lerp(ende,.5);
      seil.scale.y=strang.length();seil.quaternion.setFromUnitVectors(vec().set(0,1,0),strang.normalize());
    }
    for(const d of dinge)if(d.fracht)d.m.position.copy(vomKarren(d.fracht));
    const geschlossen=ringGeschlossen(dinge.filter(d=>d.gelegt&&d.k?.ruht).map(d=>({...d.k.pos,art:d.art})));
    if(geschlossen&&!ring)melde('Steinring geschlossen!',true);ring=geschlossen;
    ankern.hidden=!ring||kandidaten().every(d=>d.fest);
    const anzahl=ladung.length+dinge.filter(d=>d.fracht).length;
    const zaehler=' · geladen '+anzahl+' · gefallen '+draussen+' · wach '+physik.alle().filter(k=>!k.ruht).length;
    const text=(hand?'Rechts':'Links')+' aktiv · L '+gewicht(0)+'/3 · R '+gewicht(1)+'/3 · '+(ring?'Ring geschlossen':'Ring um helle Mitte legen')+(gekoppelt?' · angekoppelt':'')+zaehler;
    if(status.textContent!==text)status.textContent=text;
  }};
}
