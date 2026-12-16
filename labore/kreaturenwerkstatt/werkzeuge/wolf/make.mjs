import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {createCanvas,Image,loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
global.HTMLImageElement=Image
global.document={createElement:()=>{const c=createCanvas(1,1);c.toBlob=(cb,m)=>cb(new Blob([c.toBuffer(m,94)]));return c}}
global.FileReader=class {async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend()}}
const PI=Math.PI,{sin,cos,abs}=Math,V=(...a)=>new T.Vector3(...a),C=c=>new T.Color(c),geo=()=>new T.BufferGeometry(),att=(v,n)=>new T.Float32BufferAttribute(v,n)
let root=new T.Scene();root.name='Wolf';root.o=V()
let bones=[],batches=new Map()
function group(p,name,x,y,z,b=false){
 let g=b?new T.Bone():new T.Group()
 g.o=V(x,y,z);g.name=name;g.position.copy(g.o).sub(p.o);p.add(g)
 if(b){g.idx=bones.length;bones.push(g)}return g
}
function part(p,g,c,m=skin){
 if(!batches.has(p))batches.set(p,new Map)
 let batch=batches.get(p)
 if(!batch.has(m))batch.set(m,[])
 if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
 if(!g.attributes.normal)g.computeVertexNormals()
 let a=g.attributes.position,n=g.attributes.normal,cs=[]
 for(let i=0;i<a.count;i++){
 let k=typeof c=='function'?c(i,a.getX(i),a.getY(i),a.getZ(i)):C(c)
 cs.push(...k.multiplyScalar(.89+.11*n.getY(i)).toArray().map(v=>Math.max(0,Math.min(1,v))))}
 g.deleteAttribute('uv');g.setAttribute('color',att(cs,3));g.translate(-p.o.x,-p.o.y,-p.o.z)
 batch.get(m).push(g);return g
}
function egg(p,pos,r,c,m,rot=[0,0,0],n=12){
 let g=new T.SphereGeometry(1,n,Math.round(n*.67));g.scale(...r);g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot,'YXZ')));g.translate(...pos);return part(p,g,c,m)
}
function tube(p,pts,col,m=skin,N=10,flat=1,axis=[0,0,1]){
 let a=[],f=[],u=V(...axis),K=pts.length
 for(let j=0;j<K;j++){
 let t=V(...pts[Math.min(j+1,K-1)]).sub(V(...pts[Math.max(0,j-1)])).normalize()
 if(abs(t.dot(u))>.999)u=V(0,1,0)
 let v=t.clone().cross(u).normalize();u=v.clone().cross(t)
 for(let i=0;i<N;i++){
 let w=2*PI*i/N,r=pts[j][3]
 a.push(...V(...pts[j]).addScaledVector(u,r*cos(w)*flat).addScaledVector(v,r*sin(w)).toArray())
 let q=j*N+i,b=j*N+(i+1)%N
 if(j)f.push(q-N,b-N,q,b-N,b,q)
 }}
 for(let i=1;i<N-1;i++){let k=(K-1)*N;f.push(0,i+1,i,k,k+i,k+i+1)}
 let g=geo();g.setAttribute('position',att(a,3));g.setIndex(f)
 let cs=Array.isArray(col)?col.map(C):[C(col)]
 return part(p,g,(i)=>cs[Math.min(cs.length-1,Math.floor(i/N))].clone().multiplyScalar(1+.075*sin(i*2*PI/N*3)),m)
}
const blend=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const {min,max,sqrt,pow}=Math,clamp=T.MathUtils.clamp
let seed=241
let rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rr=(a,b)=>a+(b-a)*rand()
const mat=(name,a={})=>new T.MeshStandardMaterial({name,vertexColors:true,roughness:.86,...a}),skin=mat('Fellrand'),claw=mat('Krallen',{roughness:.49}),wet=mat('Lefzen',{roughness:.37}),cornea=mat('Bernstein',{roughness:.26,emissive:0x301901,emissiveIntensity:.13}),glint=mat('Reflex',{emissive:0xfffaff,emissiveIntensity:.73})
let base=group(root,'Hips',0,4,-.14,true),ch=group(base,'Spine',0,4.533,-.14,true),neck=group(ch,'Neck',0,6.937,.14,true),hd=group(neck,'Head',0,7.828,.583,true),jaw=group(hd,'Jaw',0,7.627,1.077,true)
let t0=group(base,'TailRoot',0,4.08,-.63,true),t1=group(t0,'Tail',.1,3.257,-1.288,true),t2=group(t1,'TailTip',.421,2.139,-1.979,true)
let arms=[],ears=[],eyes=[],lids=[],legs=[]
for(let s of [-1,1]){
 let suffix=s>0?'L':'R',arm=group(ch,'UpperArm_'+suffix,1.358*s,6.599,0,true),el=group(arm,'Forearm_'+suffix,1.894*s,5.298,-.204,true),hand=group(el,'Hand_'+suffix,2.086*s,3.961,.41,true)
 let leg=group(base,'Thigh_'+suffix,.637*s,3.87,-.123,true),knee=group(leg,'Shin_'+suffix,.91*s,2.565,.39+s*.177,true),hock=group(knee,'Hock_'+suffix,.963*s,1.502,-.392+.177*s,true),foot=group(hock,'Paw_'+suffix,1.04*s,.425,.025+.177*s,true)
 arms.push([arm,el,hand,s]);legs.push([leg,knee,hock,foot]);ears.push(group(hd,'Ear_'+suffix,s*.515,8.48,.551,true))
}
root.updateMatrixWorld(true)
let skeleton=new T.Skeleton(bones)
function weights(name,x,y,z,si,sw){
 let X=abs(x),j=+(x>0),[arm,el,hand]=arms[j],[leg,knee,hock,foot]=legs[j],w
 if(name=='Tail'){
 let a=blend(2.71,3.838,y),b=1-blend(1.622,2.72,y)
 w=[[t0,a],[t1,1-a-b],[t2,b],[base,0]]
 }else{
 let upper=blend(4,5.769,y),armW=blend(1.15,1.64,X)*blend(2.5,3.01,y)
 armW=Math.max(armW,blend(1.12,1.42,X)*blend(4.58,5.69,y)*(1-blend(5.78,6.603,y)))
 let bend=1-blend(4.878,5.805,y),grip=1-blend(3.75,4.198,y)
 let legW=(1-blend(3.462,4.369,y))*blend(.018,.58,X),shin=1-blend(2.232,2.937,y),ankle=1-blend(1.238,1.827,y),pad=1-blend(.307,.799,y)
 let throat=blend(6.582,7.63,y)*(1-blend(.61,1.24,X)),head=blend(7.46,7.946,y)
 let body=1-armW,lower=body*legW,spine=body*(1-legW)
 w=[[base,spine*(1-upper)],[ch,spine*upper*(1-throat)],[neck,spine*throat*(1-head)],[hd,spine*throat*head],[arm,armW*(1-bend)],[el,armW*bend*(1-grip)],[hand,armW*bend*grip],[leg,lower*(1-shin)],[knee,lower*shin*(1-ankle)],[hock,lower*ankle*(1-pad)],[foot,lower*ankle*pad]].sort((a,b)=>b[1]-a[1]).slice(0,4)
 }
 let sum=w.reduce((a,[b,v])=>a+max(v,0),0)
 for(let [b,v] of w){si.push(v>0?b.idx:0);sw.push(max(0,v)/sum)}
}
function draw(p,g,m,name,si,sw){
 let mesh
 if(si.length){g.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',att(sw,4));mesh=new T.SkinnedMesh(g,m);mesh.bind(skeleton)}
 else mesh=new T.Mesh(g,m)
 mesh.name=name;p.add(mesh)
}
// Deckhaar in mehreren Lagen mit Alphamaske
let hairCanvas=createCanvas(512,256),ctx=hairCanvas.getContext('2d')
for(let k=0;k<4;k++){
 let curve=rr(-.115,.115)
 for(let i=0;i<64;i++){
 let x=rr(-.446,.446),tip=x*.59+rr(-.22,.22)+curve,length=rr(.33,1)-abs(x)*.37
 let shade=rr(.51,1.4)
 let gr=ctx.createLinearGradient(0,0,0,length*256)
 for(let [t,r] of [[0,.5],[.48,1],[.81,1.11],[1,.85]]){
 let a=Math.floor(min(255,235*shade*r));gr.addColorStop(t,'rgb('+a+','+a+','+a+')')}
 ctx.fillStyle=gr
 let cx=128*k+64,w=rr(.31,2.1),b=rr(-.098,.098)
 ctx.beginPath();ctx.moveTo(cx+128*x-w,0)
 ctx.quadraticCurveTo(cx+128*(x+b)-w,length*135,cx+128*tip,length*255)
 ctx.quadraticCurveTo(cx+128*(x+b)+w,length*135,cx+128*x+w,0);ctx.fill()
 }}
let hmap=new T.Texture(await loadImage(hairCanvas.toBuffer('image/png')));hmap.flipY=false;hmap.needsUpdate=true
let fur=mat('Deckhaar',{map:hmap,side:T.DoubleSide,alphaTest:.335,roughness:1})
async function sculpt(name,p,sign=1){
 let buf=new Float32Array(Uint8Array.from(fs.readFileSync(name+'.v')).buffer),indices=new Uint32Array(Uint8Array.from(fs.readFileSync(name+'.i')).buffer),g=geo(),a=[],n=[],uv=[],si=[],sw=[]
 let image=await loadImage(name+'.png'),map=new T.Texture(image);map.userData.mimeType='image/jpeg';map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.needsUpdate=true
 let size=image.width,sheet=createCanvas(size,size).getContext('2d');sheet.drawImage(image,0,0);sheet.filter="blur(2.4px)";sheet.drawImage(image,0,0);let rgba=sheet.getImageData(0,0,size,size).data
 let P=[],N=[],UV=[],I=[],S=[],W=[],K=[]
 for(let j=0;j<buf.length;j+=8){
 let [x,y,z,i,k,l,u,v]=buf.subarray(j,j+8);x*=sign;i*=sign
 let pt=V(x,y,z),nn=V(i,k,l)
 a.push(...pt.clone().sub(p.o).toArray());n.push(i,k,l);uv.push(u,v)
 if(p==root)weights(name,x,y,z,si,sw)
 let X=abs(x),s=Math.sign(x),length=0,density=.5,bias=.29,w=.32,flow=V(0,-1,0)
 if(name=='Body'){
 if(y<.78||X>1.45&&y<3.96||y<3.811&&X<.27)continue
 length=.135;density=.148
 if(y>6.49||y>6.12&&z<-.18){length=.428;density=.652;bias=.31;flow.set(.723*s,-.94,-.213)
 if(y>7.72&&z>.1)continue}
 else if(y>5.949&&z>.32&&X<1.36){length=.364;density=.517;flow.set(.29*s,-1,.026)}
 else if(X>1.58&&y>4.188&&y<5.427){length=.306;density=.358;flow.set(.19*s,-.934,-.763)}
 else if(X>1.55&&y>5.428){length=.219;density=.318;flow.set(.21*s,-1,-.28)}
 else if(y>2.66&&y<4.26){length=.21;density=.179;flow.set(.165*s,-1,-.172)}
 else if(y>5.21){length=.237;density=.316}
 if(y>6.69&&z<.08){length=.49;flow.set(.43*s,-.79,-.56)}
 if(X<.48&&z>.25&&y>5.86)flow.set(.18*s,-1,.045)
 }else if(name=='Mask'){
 if(z>1.309||y>8.546||X<.397||y<7.54)continue
 density=.69;length=z>1.17?.184:.369;flow=V(.918*s,-.68,-.586);bias=.33
 if(y>8.178){length=.225;flow.y=-.14}
 if(z<.61){length=.42;flow.y=-.81}
 }else if(name=='Jaw'){
 if(z>1.43||y>7.51)continue
 density=.4;length=.217;flow.z=-.49
 }else if(name=='Ear'){
 density=.184;length=(y>9.11?.068:.119);flow=V(.44*sign,1,-.266);w=.29
 }else if(name=='Tail'){
 density=.681;length=.448;flow.set(.31,-.82,-.38);bias=.28
 }else continue
 if(rand()>density)continue
 let color=[0,0,0]
 for(let m=0;m<9;m++){
 let off=4*(clamp(Math.floor(v*size)+Math.floor(m/3)-1,0,size-1)*size+clamp(Math.floor(u*size)+m%3-1,0,size-1))
 for(let i=0;i<3;i++)color[i]+=rgba[off+i]/(255*9)}
 let rgb=new T.Color(...color).convertSRGBToLinear().multiplyScalar(rr(.94,1.32))
 length*=rr(.56,1.36);w*=rr(.79,1.26)
 flow.normalize().addScaledVector(nn,-.78*flow.dot(nn)).normalize()
 let side=flow.clone().cross(nn)
 if(side.length()<.05)side=V(1,0,0)
 side.normalize().applyAxisAngle(flow,rr(-.52,.52))
 flow.addScaledVector(side,rr(-.194,.194)).normalize()
 let m=Math.floor(rand()*4),start=P.length/3,twist=rr(-.115,.115)
 for(let row=0;row<3;row++){
 let t=row*.5,r=pt.clone().addScaledVector(nn,length*(-.077+bias*t+.081*sin(PI*t))).addScaledVector(flow,length*(t-.032)).addScaledVector(side,twist*t*t*length).sub(p.o)
 for(let q=0;q<2;q++){
 let pos=r.clone().addScaledVector(side,(q-.5)*w*length)
 P.push(...pos.toArray());UV.push((m+.01+q*.98)*.25,t*.997)
 let normal=nn.clone().addScaledVector(flow,t*.105).addScaledVector(side,(q-.5)*.235).normalize()
 N.push(...normal.toArray());K.push(...rgb.clone().multiplyScalar(.86+t*.34).toArray().map(v=>clamp(v,0,1)))
 if(p==root)weights(name,x,y,z,S,W)
 }
 if(row){let b=start+row*2;I.push(b-2,b+1,b,b-2,b-1,b+1)}
 }}
 if(sign<0)indices.reverse()
 g.setIndex(Array.from(indices));g.setAttribute('position',att(a,3));g.setAttribute('normal',att(n,3));g.setAttribute('uv',att(uv,2))
 let mat=new T.MeshStandardMaterial({map,name,roughness:name=='Nose'?.485:.94})
 draw(p,g,mat,name,si,sw)
 if(I.length){
 let f=geo();f.setIndex(I);f.setAttribute('position',att(P,3));f.setAttribute('normal',att(N,3));f.setAttribute('uv',att(UV,2));f.setAttribute('color',att(K,3));draw(p,f,fur,'Fur_'+name,S,W)
 console.log(name,I.length/12)}
}
for(let [n,p,s] of [['Body',root],['Tail',root],['Mask',hd],['Nose',hd],['Jaw',jaw],['Ear',ears[0],-1],['Ear',ears[1],1]])await sculpt(n,p,s)
let ink=0x141114
for(let [arm,el,hand,s] of arms){
 let H=(x,y,z)=>[x*s,y,z],B=(p,list,col,m,N,f,ax)=>tube(p,list.map(([x,y,z,r])=>[x*s,y,z,r]),col,m,N,f,ax)
 let eye=group(hd,'Eye'+(s+1),...H(.422,8.122,1.486));eyes.push(eye)
 let lid=group(hd,'Lid'+(s+1),...H(.422,8.122,1.486));lids.push(lid)
 let oval=(p,x,y,z,w,h,d,c,m)=>egg(p,H(x,y,z),[w,h,d],c,m,[0,.586*s,.282*s],20)
 oval(hd,.433,8.122,1.389,.193,.078,.075,0x211c1a,skin)
 oval(lid,.434,8.118,1.407,.205,.092,.112,0x3e3934,skin)
 let v=[],f=[],cs=[],M=40,L=18
 function eyeP(u,t){
  let x=.432+.167*u,y=8.111+.048*u+Math.pow(Math.max(.001,1-u*u),.83)*(.063*t-.006)
  let z=1.516-.119*u-.047*u*u-.012*t*t
  return [x,y,z]}
 for(let j=0;j<=L;j++)for(let i=0;i<=M;i++){
 let u=i/M*2-1,t=j/L*2-1,[x,y,z]=eyeP(u,t)
 let ax=(x-.421)*1.21,ay=y-8.115,r=Math.hypot(ax,ay)/.072
 let a=Math.atan2(ay,ax),c=C(0x160f0c)
 if(r<=1.05){
 c=C(0x140e0a).lerp(C(0xe9a943),blend(.344,.57,r)*(1-blend(.842,1.016,r)))
 c.multiplyScalar((.89-.45*t+.12*sin(19*a)+.083*sin(39*a))*(1-.63*blend(.34,1,t)))
 }
 cs.push(c);v.push(...H(x,y,z));let q=j*(M+1)+i
 if(i*j)f.push(q-M-2,q-M-1,q,q-M-2,q,q-1)
 }
 if(s==-1)f.reverse()
 let iris=geo();iris.setAttribute('position',att(v,3));iris.setIndex(f)
 part(eye,iris,i=>cs[i].clone(),cornea)
 egg(eye,H(.415-s*.017,8.133,1.529+s*.013),[.009,.008,.009],0xf7f8ff,glint,undefined,8)
 let up=[],low=[],shut=[]
 for(let i=0;i<=12;i++){
 let u=i/6-1
 up.push([...eyeP(u,1),.012+.009*(1-u*u)])
 low.push([...eyeP(u,-1),.007+.005*(1-u*u)])
 let [x,y,z]=eyeP(u,-.512)
 shut.push([x,y,z+.004,.007+.004*(1-u*u)])
 }
 B(eye,up,0x120f0e,skin,7);B(eye,low,0x201916,skin,7)
 B(lid,shut,ink,skin,7)
 egg(hd,H(.17,7.904,2.269),[.064,.04,.021],0x030304,skin,[0,s*.394,s*.375])
 // Wurzeln und kurze Tasthaare
 for(let i=0;i<17;i++){
 let y=7.718+rand()*.097,z=1.793+.31*rand(),x=.327-.52*(z-1.936)**2-.227*abs(y-7.768)
 egg(hd,H(x,y,z),[.011,.008,.013],0x3f352b,skin,undefined,6)
 if(i<7)B(hd,[[x-.026,y,z,.0043],[x+.148,y+.008,z-.046,.0028],[x+rr(.153,.314),y-rr(.043,.144),z-.206,.0003]],0x787263,skin,4)
 }
 B(hd,[[.444,7.707,1.087,.003],[.425,7.656,1.24,.023],[.351,7.614,1.51,.022],[.311,7.611,1.782,.022],[.304,7.622,1.985,.03],[.22,7.641,2.157,.034],[.124,7.634,2.203,.024],[.001,7.639,2.215,.023]],0x1e1a19,skin,10)
 for(let j=0;j<4;j++){
 let q=j-1.5,x=2.118-.038*abs(q)-.04*q,z=.56+.197*q,y=3.261+.052*abs(q)-.036*q
 B(hand,[[x-.149,y-.29,z+.03,.075],[x-.211,y-.359,z+.04,.063],[x-.292,y-.415,z+.057,.033],[x-.36,y-.425,z+.082,.002]],[0x252327,0x463c32,0x736047,0x957654],claw,9)
 x=1.072+.209*q;z=.656-.119*abs(q)+s*.177-.024*q
 B(legs[+(s>0)][3],[[x,.174,z+.161,.079],[x+.012*q,.15,z+.223,.069],[x+.017*q,.107,z+.299,.04],[x+.025*q,.046,z+.356,.002]],[0x211d1e,0x3f3734,0x675a4b,0x796c56],claw,9,1,[0,1,0])
 }
 B(hand,[[1.761,3.319,.958,.074],[1.751,3.238,.998,.058],[1.77,3.161,1.039,.037],[1.834,3.087,1.04,.001]],[0x221f23,0x473b32,0x76614a,0x97805f],claw,9)
}
egg(hd,[0,7.621,1.787],[.328,.089,.455],0x210f13,wet)
egg(jaw,[0,7.591,1.764],[.293,.103,.461],0x2d1b1b,wet)
egg(jaw,[0,7.662,1.718],[.236,.063,.389],0x824842,wet)
egg(jaw,[0,7.637,1.315],[.359,.193,.292],0x28141a,skin)
for(let s of [-1,1]){
 for(let j=0;j<5;j++){
 let z=1.429+j*.137,x=(.271-.017*j)*s
 let len=j==4?.142:.064
 tube(hd,[[x,7.662,z,len*.385],[x,7.597,z,len*.323],[x*.985,7.597-len*.66,z-.012,len*.168],[x*.954,7.59-len,z-.034,.003]],[0x817462,0xcfb992,0xf6eacc,0xfff4db],skin,8)
 }}
for(let [p,batch] of batches)for(let [m,gs] of batch){
 let g=mergeGeometries(gs),obj=new T.Mesh(g,m);obj.name=p.name+'_'+m.name;p.add(obj)
}
function animation(name,dur,type){
 let data=new Map(),num=dur*24
 for(let i=0;i<=num;i++){
 let t=i/num,a=t*PI*2,b=sin(a*2),c=sin(a),e=sin(a*3)
 let listen=type==1?blend(.03,.24,t)*(1-blend(.67,.994,t)):0,howl=type==2?blend(.1,.37,t)*(1-blend(.729,.96,t)):0
 function rot(p,x,y,z){
 if(!data.has(p))data.set(p,[])
 data.get(p).push(...new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'YXZ')).toArray())}
 rot(ch,.048+.015*b-.097*howl,.036*c-.216*listen,.014*c-.038*listen)
 rot(neck,.017*b-.315*howl,-.024*b-.238*listen,0)
 rot(hd,.136+.023*b-.679*howl-.106*listen+.024*listen*sin(7*a),.132*c-.368*listen+.035*e,.016*e+.086*listen)
 rot(jaw,.012+.009*b+.038*listen+.408*howl*(.937+.054*sin(8*a)),.006*b,0)
 rot(t0,.084*b+.16*listen,.19*c-.21*listen,.114*b)
 rot(t1,.082*e,.092*b,.189*c)
 rot(t2,.096*c,-.08*e,.186*b)
 for(let [j,ear] of ears.entries()){
 let s=j?1:-1;rot(ear,-.056*c-.31*howl-.31*pow(max(0,cos(2*a+s)),28),s*(.158+.137*b+.31*listen),-s*(.043*b+.191*howl+.117*listen))}
 for(let [arm,el,hand,s] of arms){
 rot(arm,-.032+s*.063*c-.123*listen+.181*howl-.07*s,.09*s,s*(.064+.026*b+.03*listen+.152*howl))
 rot(el,-.114+.04*b-.061*listen+.073*howl+.059*s,.121*s,s*(-.078+.024*c))
 rot(hand,.039*b+.023,-s*.142,s*(-.06+.024*e))}
 }
 let times=Array.from({length:num+1},(_,i)=>i/24)
 let tracks=[...data].map(([p,q])=>new T.QuaternionKeyframeTrack(p.name+'.quaternion',times,q))
 for(let obj of [...eyes,...lids])tracks.push(new T.VectorKeyframeTrack(obj.name+'.scale',times,times.flatMap(t=>{
 let u=t/dur,k=max(0,1-min(abs(u-.279),abs(u-.772))*dur*10)
 if(type==2)k=max(k,blend(.2,.324,u)*(1-blend(.756,.877,u)))
 let h=eyes.includes(obj)?1-k:k
 return [.001+.999*h,.001+.999*h,.001+.999*h]})))
 return new T.AnimationClip(name,dur,tracks)
}
let clips=[animation('Wache',8,0),animation('Wittern',4,1),animation('Heulen',5,2)]
let tris=0;root.traverse(o=>{if(o.isMesh)tris+=o.geometry.index.count/3})
console.log(tris,'tris')
let ab=await new GLTFExporter().parseAsync(root,{binary:true,animations:clips})
fs.writeFileSync('Wolf.glb',Buffer.from(ab))
