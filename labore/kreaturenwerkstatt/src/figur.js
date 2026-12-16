import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {pruefe,farben} from './bauplan.js'
import {schnitt,spezial,ohr,formFunktion,weich,schweif} from './passform.js'
import {faerbe} from './farben.js'

function setzeTeile(figur,quellen,p){
 const head=figur.getObjectByName('Head')
 const sk=figur.getObjectByName('Body').skeleton
 for(const [typ,art] of [['Robe',p.rumpf],['Hut',p.hut]]){
 if(art==='frei')continue
 quellen[art].scene.traverse(o=>{
 if(!o.isMesh||o.userData.slot!==typ)return
 const teil=o.clone()
 if(typ==='Hut')head.add(teil)
 else {
 if(teil.skeleton.bones.some((b,i)=>b.name!==sk.bones[i]?.name))throw Error('Skelett inkompatibel')
 teil.skeleton=sk;figur.add(teil)
 }
 })
 }
}
function baerenOhr(o,s,p){
 let g=new T.SphereGeometry(1,p.detail==='grob'?8:16,p.detail==='grob'?5:10)
 let pos=g.attributes.position,col=[]
 const ton=farben.ton[p.ton][2]
 for(let i=0;i<pos.count;i++){
 let x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),w=weich(.47,.81,z)
 let f=(.064+.052*y)*(1+.12*Math.cos(x*46+y*34))
 col.push(Math.min(1,f*ton[0]*(1-w)+.047*w),Math.min(1,f*ton[1]*(1-w)+.019*w),Math.min(1,f*ton[2]*(1-w)+.013*w))
 pos.setXYZ(i,s*(p.hut==='magier'?.435:.124)+.299*x,.135+.415*y*p.ohren/100+(p.hut==='magier'?.256:0),-.004+.197*z-.176*w*weich(.7,1,z))
 }
 g.computeVertexNormals()
 g.setAttribute('color',new T.Float32BufferAttribute(col,3))
 o.geometry=g;o.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.97,side:T.DoubleSide})
}
function bereinige(g){
 // Den Export von nicht referenzierten Punkten verdeckter Körperflächen vermeiden.
 const src=g.index.array,idx=new Map()
 let arr=Array.from(src,i=>{if(!idx.has(i))idx.set(i,idx.size);return idx.get(i)})
 if(idx.size>=g.attributes.position.count)return
 for(let [k,a] of Object.entries(g.attributes)){
 const dst=new Float32Array(idx.size*a.itemSize)
 for(const [i,j] of idx)for(let l=0;l<a.itemSize;l++)dst[j*a.itemSize+l]=a.getComponent(i,l)
 g.setAttribute(k,k==='skinIndex'?new T.Uint16BufferAttribute(dst,a.itemSize):new T.BufferAttribute(dst,a.itemSize))
 }
 g.setIndex(arr)
}
export function baueFigur(quellen,rezept){
 const p=pruefe(rezept),stamm=quellen[p.detail],figur=clone(stamm.scene)
 setzeTeile(figur,quellen,p)
 const form=formFunktion(p),temp=new T.Vector3(),v=new T.Vector3(),pos=new Map()
 const weg=[],skelette=new Set(),masse={dreiecke:0,punkte:0,netze:0}
 figur.updateMatrixWorld(true)
 figur.traverse(o=>{
 const v=o.getWorldPosition(new T.Vector3())
 if(o.isBone&&o.name.startsWith('Tail'))schweif(v,p)
 pos.set(o,v)
 })
 // Die Referenzpose ist achsparallel. Erst alle alten Koordinaten lesen, dann die Gelenke versetzen.
 const faktor=p.hoehe/100/(9.448+4.35*(p.beine/100-1)+1.62*(p.kopf/100-1))
 figur.traverse(o=>{
 if(o!==figur){
 o.position.copy(form(pos.get(o).clone())).sub(form(pos.get(o.parent).clone())).multiplyScalar(faktor)
 }
 if(!o.isMesh)return
 const n=o.name,istOhr=n==='Ear'||n.startsWith('Ear_')||n.startsWith('Fur_Ear')
 const baerOhr=istOhr&&p.art==='baer',s=o.parent.name==='Ear_L'?1:-1
 if(baerOhr&&n.startsWith('Fur_')){weg.push(o);return}
 if(baerOhr)baerenOhr(o,s,p)
 else {o.geometry=o.geometry.clone();o.material=o.material.clone()}
 const g=o.geometry,alt=pos.get(o),pivot=form(alt.clone())
 schnitt(g,n,p)
 if(!g.index.count){weg.push(o);return}
 if(n==='Body'||n.startsWith('Fur_'))bereinige(g)
 faerbe(o,p)
 if(istOhr&&p.hut==='magier'&&!baerOhr){
 o.position.set(s*.224,.093,.106).multiplyScalar(faktor*p.kopf/100)
 o.quaternion.setFromEuler(new T.Euler(.1,.04*s,-.269*s))
 }
 const a=g.attributes.position
 for(let i=0;i<a.count;i++){
 v.fromBufferAttribute(a,i)
 if(istOhr&&!baerOhr)ohr(v,p,s)
 v.add(alt)
 spezial(v,o,p)
 form(v).sub(pivot).multiplyScalar(faktor)
 a.setXYZ(i,v.x,v.y,v.z)
 }
 if(!n.startsWith('Fur_')&&g.attributes.normal){
 let norm=g.attributes.normal
 for(let i=0;i<norm.count;i++){
 temp.fromBufferAttribute(norm,i)
 if(temp.lengthSq()<1e-8)temp.set(0,Math.sign(a.getY(i))||1,0)
 if(o.isSkinnedMesh&&a.getY(i)/faktor<7&&!n.includes('Tail')){
 temp.x/=p.statur/100;temp.z/=Math.sqrt(p.statur/100);temp.y/=a.getY(i)/faktor<4.35?p.beine/100:1
 }
 temp.normalize()
 norm.setXYZ(i,temp.x,temp.y,temp.z)
 }
 }
 const uv=g.attributes.uv
 if(uv?.normalized){let f=new Float32Array(2*uv.count);for(let i=0;i<uv.count;i++){f[i*2]=uv.getX(i);f[i*2+1]=uv.getY(i)}g.setAttribute('uv',new T.BufferAttribute(f,2))}
 g.computeBoundingBox();g.computeBoundingSphere()
 o.castShadow=!n.startsWith('Fur');o.receiveShadow=true;o.frustumCulled=false
 if(o.isSkinnedMesh)skelette.add(o.skeleton)
 masse.dreiecke+=g.index.count/3;masse.punkte+=a.count;masse.netze++
 })
 for(let o of weg)o.removeFromParent()
 figur.updateMatrixWorld(true)
 for(let sk of skelette){sk.boneInverses=[];sk.calculateInverses()}
 figur.name='Kreatur';figur.userData={bauplan:p}
 const clips=stamm.animations.map(a=>a.clone())
 function dispose(){
 figur.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
 skelette.forEach(s=>s.dispose())
 }
 return {figur,clips,masse,faktor,dispose}
}
