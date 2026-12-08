// Kleine Orientierungshilfe der Spielprobe, kein Terrain-Overlay und keine Kollision.
export function markiereBergpfad({ THREE, scene, route, R, boden, melde, erledigt=false, fertigText=null, genau=3.2, weite=360, statisch=false }) {
  const geo=new THREE.CylinderGeometry(0.095,0.12,1,6);
  const mat=new THREE.MeshBasicMaterial();
  const punkte=route.punkte.slice(1).map(p=>new THREE.Vector3(...p.richtung));
  const mesh=new THREE.InstancedMesh(geo,mat,punkte.length);
  const wurzel=new THREE.Vector3(...route.oben).multiplyScalar(R+route.punkte[0].boden);
  const pos=new THREE.Vector3(), oben=new THREE.Vector3(0,1,0), attr=new THREE.Object3D();
  const farbe=new THREE.Color();
  let ziel=erledigt ? punkte.length-1 : 0, erreicht=erledigt, t=1;
  mesh.frustumCulled=false;
  scene.add(mesh);
  function markieren() {
    for(let i=0;i<punkte.length;i++) {
      const d=punkte[i], h=i===punkte.length-1 ? 2 : 1.38;
      attr.position.copy(d).multiplyScalar(R+boden(d)+h*0.49).sub(wurzel);
      attr.quaternion.setFromUnitVectors(oben,d);
      attr.scale.setScalar(1);
      attr.scale.y=h;
      attr.updateMatrix();
      mesh.setMatrixAt(i,attr.matrix);
      mesh.setColorAt(i,farbe.setHex(i===ziel && !erreicht ? 0xffc15d : i<ziel || erreicht ? 0x9b8060 : 0xe87529));
    }
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor.needsUpdate=true;
  }
  markieren();
  function update(cam,dt,zuFuss,zeigen=true) {
    mesh.position.copy(wurzel).sub(cam);
    mesh.visible = zeigen && mesh.position.lengthSq()<weite*weite;
    if(!mesh.visible)return;
    const d=punkte[ziel];
    if(zuFuss && !erreicht && pos.copy(cam).normalize().distanceToSquared(d)*R*R < genau**2) {
      if(ziel===punkte.length-1) {
        erreicht=true;
        melde(fertigText ?? ('Bergschulter erreicht · +' + Math.round(route.hoehenmeter) + ' Höhenmeter'));
      } else ziel++;
      t=1;
    }
    if(!statisch)t+=dt;
    if(statisch && t<1)return;
    if(t>0.42){t=0;markieren();}
  }
  return {update,get ziel(){return ziel;},get erreicht(){return erreicht;}};
}
