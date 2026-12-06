// Kleine interaktive Beute in der Clutter-Probe. Eine Geometrie, kein eigener Spielstand.
export function createFundtasche({THREE, scene, anker, inventar, bodenHoehe, gegenstand = 'seil', meldung = 'Fundtasche gefunden · Seil +1'}) {
  const up=anker.clone().normalize(), fuss=anker.clone(), mitte=anker.clone().addScaledVector(up,0.22);
  let zuletzt=-Infinity;
  const p=[[0,0],[.13,.02],[.20,.06],[.24,.17],[.23,.29],[.18,.37],[.115,.41],[.12,.45],[.09,.49],[0,.49]]
    .map(([r,h])=>new THREE.Vector2(r,h));
  const geo=new THREE.LatheGeometry(p,10), v=geo.attributes.position;
  const farben=new Float32Array(v.count*3), c=new THREE.Color();
  for(let i=0;i<v.count;i++){
    const y=v.getY(i), x=v.getX(i), z=v.getZ(i);
    const band=y>.402&&y<.473 || (y>.06&&y<.39 && Math.abs(x)<.066);
    c.setHex(band ? 0xdfbc75 : 0x9b5937).multiplyScalar(0.82+0.18*Math.cos(Math.atan2(z,x)*3));
    c.toArray(farben,i*3);
  }
  geo.setAttribute('color',new THREE.BufferAttribute(farben,3));
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93});
  const objekt=new THREE.Mesh(geo,mat);
  objekt.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),up);
  objekt.receiveShadow=true;
  const info={genommen:false,mitte,dreiecke:geo.index.count/3,gegenstand,meldung};
  scene.add(objekt);
  function nehmen(){
    if(info.genommen)return false;
    if(inventar.gib(gegenstand,1)!==0)return false;
    info.genommen=true;
    objekt.visible=false;
    return true;
  }
  function update(cam,sichtbar,jetzt=0){
    if (sichtbar && !info.genommen && jetzt-zuletzt>=0.5 && cam.distanceToSquared(anker)<45*45) {
      zuletzt=jetzt;
      const radius=bodenHoehe?.(up);
      if(Number.isFinite(radius)) {
        fuss.copy(up).multiplyScalar(radius-.015);
        mitte.copy(fuss).addScaledVector(up,.22);
      }
    }
    objekt.position.copy(fuss).sub(cam);
    objekt.visible=sichtbar&&!info.genommen&&objekt.position.lengthSq()<45*45;
  }
  function dispose(){scene.remove(objekt);geo.dispose();mat.dispose();}
  return {info,nehmen,update,dispose,finde(p){return objekt.visible && p.distanceToSquared(mitte)<0.31**2;}};
}
