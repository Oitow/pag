import * as T from 'three';
import { createLagerfeuer } from '../../../engine/models/bau/licht.js';
import { HOEHE, RADIUS } from './eimer-physik.js';

export function createEimerAnsicht(welt,ort,koch) {
  const {anker,oben,cam}=welt;
  const holz=new T.MeshStandardMaterial({color:0xb4773d,flatShading:true});
  const eisen=new T.MeshStandardMaterial({color:0x45454a,metalness:.25,roughness:.5});
  const messing=new T.MeshStandardMaterial({color:0xffcb76,metalness:.35});
  const blau=new T.MeshBasicMaterial({color:0x62c8df});
  const eimer=new T.Group(), lager=new T.Group();
  anker.add(eimer,lager);
  welt.bewegt(eimer);
  function teil(parent,geo,mat,x,y,z) {
    const m=new T.Mesh(geo,mat);
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  const ring=(g,r,y,mat,breite=.008)=>teil(g,new T.TorusGeometry(r,breite,5,20),mat,0,y,0).rotation.x=Math.PI/2;
  const zyl=(g,r,h,y,mat)=>teil(g,new T.CylinderGeometry(r,r,h,18),mat,0,y,0);
  const fuss=HOEHE+.16;
  const wand=new T.CylinderGeometry(RADIUS+.005,RADIUS+.005,HOEHE,18,1,true);
  holz.side=T.DoubleSide;
  teil(eimer,wand,holz,0,HOEHE/2,0);
  zyl(eimer,RADIUS,.012,.006,eisen);
  for(const y of [.02,HOEHE-.024,HOEHE]) ring(eimer,RADIUS+.006,y,y===HOEHE?messing:eisen);
  const bogen=new T.CatmullRomCurve3([[-.13,.16,0],[-.126,.285,0],[-.055,fuss,0],[.055,fuss,0],[.126,.285,0],[.13,.16,0]].map(v=>new T.Vector3(...v)));
  teil(eimer,new T.TubeGeometry(bogen,20,.009,5,false),eisen,0,0,0);
  teil(eimer,new T.CylinderGeometry(.017,.017,.106,8),messing,0,fuss,0).rotation.z=Math.PI/2;
  // Die Grenzwerte am Rand gehören der gleichen Welle wie die Tropfen.
  const scheibe=new T.CircleGeometry(RADIUS,24).rotateX(-Math.PI/2);
  const wasser=teil(eimer,scheibe,blau,0,0,0), punkte=scheibe.attributes.position;
  const feuer=createLagerfeuer({seed:welt.seed});
  const boden=new T.MeshStandardMaterial({vertexColors:true,flatShading:true});
  teil(lager,feuer.geometrie,boden,0,0,0);
  const flamme=teil(lager,feuer.leucht,new T.MeshBasicMaterial({vertexColors:true}),0,0,0);
  const licht=new T.PointLight(0xff9f4d,0,6);
  licht.position.y=.36;
  lager.add(licht);
  for(let i=0;i<3;i++) {
    const pfahl=new T.Group(); lager.add(pfahl); pfahl.rotation.y=i*2*Math.PI/3;
    teil(pfahl,new T.CylinderGeometry(.037,.048,2,7),holz,0,.9,.36).rotation.x=-.4;
  }
  zyl(lager,.013,.93,1.31,eisen);
  const topf=teil(lager,new T.CylinderGeometry(.30,.225,.33,18,1,true),eisen,0,.73,0);
  topf.material.side=T.DoubleSide;
  zyl(lager,.23,.03,.57,eisen);ring(lager,.3,.9,messing,.014);
  const sud=zyl(lager,.25,.008,.6,blau);
  const y=new T.Vector3(0,1,0), tmp=new T.Vector3(), basis=new T.Matrix4();
  lager.position.copy(ort.lager);
  lager.quaternion.setFromUnitVectors(y,ort.lager.clone().normalize());
  // Ein fester Vorrat an Spritzern, auch bei hoher Schrittfrequenz.
  const g=new T.IcosahedronGeometry(1,0);
  const spritz=new T.InstancedMesh(g,new T.MeshBasicMaterial({color:0xa4efff}),48);
  spritz.frustumCulled=false;
  anker.add(spritz);
  const tropfen=Array.from({length:48},()=>({p:new T.Vector3(),v:new T.Vector3(),zeit:0}));
  let index=0,zeit=0;
  function tropfe(w) {
    const t=tropfen[index++%48];
    t.p.set(w.x,w.y,w.z).applyQuaternion(eimer.quaternion).add(eimer.position);
    t.v.set(w.vx,w.vy,w.vz).applyQuaternion(eimer.quaternion).add(geschwindigkeit);
    t.zeit=.36;
  }
  const strahl=teil(anker,new T.CylinderGeometry(.025,.018,1,7),blau,0,0,0);
  const lippe=new T.Vector3(), ende=new T.Vector3(), vor=new T.Vector3(), quer=new T.Vector3();
  const geschwindigkeit=new T.Vector3(), pos=new T.Vector3(), form=new T.Matrix4();
  function bild(dt,physik,x,z,hand,v,giessen,tauchen,dauer) {
    zeit+=dt;
    geschwindigkeit.copy(v);
    strahl.visible=false;
    eimer.visible=!!hand;
    if(hand) {
      eimer.quaternion.setFromRotationMatrix(basis.makeBasis(x,oben,z));
      eimer.position.copy(hand).addScaledVector(oben,-fuss);
      if(giessen || tauchen) {
        if(giessen) {
          vor.subVectors(ort.lager,hand).projectOnPlane(oben).normalize();
          quer.crossVectors(oben,vor).normalize();
          eimer.quaternion.setFromRotationMatrix(basis.makeBasis(quer,oben,vor));
        }
        eimer.rotateX((giessen?1.32:.58)*Math.min(1,dauer/.28));
        eimer.position.copy(hand).sub(tmp.set(0,fuss,0).applyQuaternion(eimer.quaternion));
      }
      if(giessen && dauer>.35) {
        lippe.set(0,HOEHE,RADIUS).applyQuaternion(eimer.quaternion).add(eimer.position);
        ende.copy(ort.lager).addScaledVector(oben,.74);
        strahl.position.lerpVectors(lippe,ende,.5);
        strahl.scale.y=lippe.distanceTo(ende);
        strahl.quaternion.setFromUnitVectors(y,tmp.subVectors(lippe,ende).normalize());
        strahl.visible=true;
      }
      wasser.visible=physik.liter>.005;
      if(wasser.visible) {
        for(let i=0;i<punkte.count;i++) punkte.setY(i,Math.min(HOEHE,physik.pegel(punkte.getX(i),punkte.getZ(i))));
        punkte.needsUpdate=true;
      }
    }
    const hitze=koch.feuer.hitze;
    flamme.visible=hitze>0;
    flamme.scale.y=hitze*(.86+.15*Math.sin(zeit*15));
    licht.intensity=hitze*(6+Math.sin(zeit*13));
    sud.visible=koch.liter>.001;
    sud.position.y=.59+.29*koch.liter/12;
    sud.scale.x=sud.scale.z=.91+.24*koch.liter/12;
    let n=0;
    spritz.position.copy(cam);
    for(const t of tropfen) {
      if((t.zeit-=dt)<=0) continue;
      t.p.addScaledVector(t.v,dt).addScaledVector(oben,-4.905*dt*dt);
      t.v.addScaledVector(oben,-9.81*dt);
      pos.subVectors(t.p,cam);
      spritz.setMatrixAt(n++,form.makeScale(.018,.021,.018).setPosition(pos));
    }
    spritz.count=n;
    spritz.visible=n>0;
    spritz.instanceMatrix.needsUpdate=true;
  }
  return {bild,tropfe};
}
