import * as T from './vendor/three.js'
import {gem,rod,branch,tri,finish} from './art.js'
const black=0x1e191a,bone=0xe6c79c,rose=0x9e594a
function model(type){
 const body=new T.Group(),feet=[new T.Group(),new T.Group()]
 const fur=[0x675247,0x302a33,0x534539,0x592b25,0x929595][type]
 const mane=[0x443630,0x211c24,0x383435,0x371b1d,0x53646b][type]
 gem(body,fur,0,.574,-.12,.484,.523,.876,8)
 gem(body,mane,0,.585,.385,.417,.412,.516,7)
 gem(body,fur,0,.57,.674,.348,.33,.442,7)
 rod(body,fur,[0,.554,.769],[0,.415,1.214],.265,.107,7)
 gem(body,black,0,.426,1.211,.113,.091,.092,5)
 rod(body,rose,[0,.34,.707],[0,.245,1.133],.145,.052)
 for(let i=0;i<6;i++){
  const z=.4-.188*i,y=.86+.16*Math.sin(i*.65)
  rod(body,mane,[0,y,z],[0,y+.162,z-.267],.152,.008,4)
 }
 for(const s of [-1,1]){
  const P=(x,y,z)=>[x*s,y,z]
  gem(body,black,...P(.305,.846,.492),.16,.192,.078,6)
  gem(body,rose,...P(.308,.836,.54),.116,.131,.042,6)
  gem(body,black,...P(.23,.625,.87),.091,.084,.085,5)
  gem(body,type===4?-0x5de9ff:-0xff3609,...P(.249,.623,.913),.074,.042,.062,5)
  rod(body,mane,P(.323,.71,.76),P(.133,.648,.992),.073,.028,5)
  rod(body,bone,P(.07,.392,1.13),P(.052,.251,1.158),.052,.021,4)
  for(let i=0;i<3;i++)tri(body,P(.102,.40,1.12),P(.1,.42,1.13),P(.49,.33+i*.084,.87+i*.126),0xc0ad8e)
  gem(body,fur,...P(.319,.446,-.43),.241,.345,.36,6)
  for(let j=0;j<2;j++){
   let f=feet[(s>0?j:1-j)],z=j?.44:-.52
   branch(f,fur,[[s*.317,.54,z,.143],[s*.392,.209,z-.126,.095],[s*.39,.082,z+.052,.055]],5)
   gem(f,rose,...P(.39,.073,z+.137),.102,.067,.193,5)
   for(let i=-1;i<=1;i++)rod(f,bone,P(.39+i*.06,.077,z+.24),P(.39+i*.077,.026,z+.36),.033,0,4)
  }
  if(type>=2&&type<=3){
   for(let i=0;i<3;i++){
    let z=.31-i*.287
    gem(body,type===3?0x9e733a:0x626671,...P(.312,.786,z),.252,.293,.218,5)
    rod(body,bone,P(.464,.911,z),P(.678,1.291,z-.176),.104,0,5)
   }
  }
  if(type===3){
   for(let i=0;i<3;i++)rod(body,0xe7b563,P(.096+i*.087,.828,.581),P(.116+i*.239,1.61-i*.147,.19-i*.105),.091,0,5)
   rod(body,bone,P(.152,.29,1.08),P(.257,.62,1.335),.074,0)
  }
  if(type===4){
   rod(body,0x2da8a4,P(.401,.568,.239),P(.65,.82,-.68),.139,0)
   gem(body,0x28c9cd,0,.73,.265,.51,.315,.19)
  }
 }
 const tail=new T.Group()
 branch(tail,rose,[[0,0,0,.102],[.09,-.254,-.33,.092],[.21,-.31,-.736,.07],[.146,-.267,-1.194,.047],[-.12,-.192,-1.625,.017]],6)
 finish()
 return [body,...feet,tail]
}
export function ratArmy(scene,anzahl=[50,40,8,1,1]){
 const matrix=new T.Object3D(),part=new T.Object3D(),result=new T.Matrix4(),color=new T.Color()
 const pool=[0,1,2,3,4].map(type=>model(type).flatMap((node,j)=>node.children.map(m=>{
  const mesh=new T.InstancedMesh(m.geometry,m.material,anzahl[type])
  mesh.frustumCulled=false;mesh.castShadow=j===0;mesh.receiveShadow=true;scene.add(mesh)
  return {mesh,j}
 })))
 return (list,t)=>{
  for(let set of pool)for(let {mesh} of set)mesh.count=0
  for(let a of list){
   if(a.dead>1.15)continue
   let f=a.act?Math.sin(a.f*Math.PI):0,run=a.move*Math.sin(a.phase),s=a.scale||1.06
   matrix.position.set(a.x,a.y+s*(.065*Math.abs(run)+.225*f+Math.sin(Math.min(1,a.dead*2.8)*Math.PI)*.61),a.z)
   matrix.rotation.set(-f*.12+a.hit*1.14,a.yaw,Math.min(1,a.dead*4)*1.69,'YXZ')
   matrix.scale.setScalar(s*Math.min(1,(1.15-a.dead)*2.44));matrix.updateMatrix()
   for(let {mesh,j} of pool[a.skin??a.type??4]){
    if(mesh.count>=mesh.instanceMatrix.count)continue
    part.position.set(0,0,0);part.rotation.set(0,0,0)
    if(!j){part.position.y=.019*Math.sin(t*4+(a.index||0))+.032*run;part.position.z=f*.285}
    else if(j===3){part.position.set(0,.433,-.807);part.rotation.y=.35*Math.sin(t*4+a.phase*.31+(a.index||0))}
    else{let stride=(j===1?run:-run);part.position.set(0,.129*Math.max(0,stride),stride*.23)}
    part.updateMatrix();result.multiplyMatrices(matrix.matrix,part.matrix)
    mesh.setMatrixAt(mesh.count,result);mesh.setColorAt(mesh.count,color.setRGB(1+a.hit*25,1+a.hit*4,1+(a.skin?2:0)));mesh.count++
   }
  }
  for(const set of pool)for(let {mesh} of set){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true}
 }
}
