import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {createCanvas,Image,loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
global.HTMLImageElement=Image
global.document={createElement:()=>{const c=createCanvas(1,1);c.toBlob=(cb,m)=>cb(new Blob([c.toBuffer(m,94)]));return c}}
global.FileReader=class {async readAsArrayBuffer(b){this.result=await b.arrayBuffer();this.onloadend()}}
const low=process.argv[2]==='1',tag=low?'PS1':'PS2'
process.chdir(tag)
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
function filters(t){
 t.magFilter=low?T.NearestFilter:T.LinearFilter
 t.minFilter=low?T.NearestMipmapNearestFilter:T.LinearMipmapLinearFilter
}
function texture(cv){
 let t=new T.Texture(cv);t.flipY=false;t.needsUpdate=true;t.colorSpace=T.SRGBColorSpace;filters(t);return t
}
const res=low?32:128,hairCanvas=createCanvas(res*4,res),ctx=hairCanvas.getContext('2d')
ctx.scale(res,res)
for(let k=0;k<4;k++){
 let strands=low?15:59
 for(let n=0;n<strands;n++){
 let x=rr(-.44,.44),l=rr(.37,1)-abs(x)*.66,w=rr(.44,1.42)/(low?20:92),tip=x*(1-l)*.76+rr(-.076,.076)
 let shade=rr(.41,1.08)
 let g=ctx.createLinearGradient(0,0,0,l)
 for(let [t,r]of [[0,.81],[.34,1.13],[.78,1.23],[1,.93]]){
 let a=Math.floor(min(255,235*shade*r));g.addColorStop(t,'rgb('+a+','+a+','+a+')')}
 ctx.fillStyle=g;let cx=k+.5,b=rr(-.089,.089)
 ctx.beginPath();ctx.moveTo(cx+x-w,0)
 ctx.quadraticCurveTo(cx+x*.63+b-w,l*.51,cx+tip,l)
 ctx.quadraticCurveTo(cx+x*.63+b+w,l*.51,cx+x+w,0);ctx.fill()
 }
}
let fur=mat('Deckhaar',{map:texture(await loadImage(hairCanvas.toBuffer('image/png'))),side:T.DoubleSide,alphaTest:.395,roughness:1})
async function sculpt(name,p,sign=1){
 let buf=new Float32Array(Uint8Array.from(fs.readFileSync(name+'.v')).buffer),indices=new Uint32Array(Uint8Array.from(fs.readFileSync(name+'.i')).buffer),g=geo(),a=[],n=[],uv=[],si=[],sw=[]
 let image=await loadImage(name+'.png'),map=new T.Texture(image);filters(map);map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.needsUpdate=true
 let size=image.width,sheet=createCanvas(size,size).getContext('2d');sheet.drawImage(image,0,0);sheet.filter="blur(1px)";sheet.drawImage(image,0,0);let rgba=sheet.getImageData(0,0,size,size).data
 let P=[],N=[],UV=[],I=[],S=[],W=[],K=[]

 for(let j=0;j<buf.length;j+=8){
 let [x,y,z,i,k,l,u,v]=buf.subarray(j,j+8);x*=sign;i*=sign
 a.push(...V(x,y,z).sub(p.o).toArray());n.push(i,k,l);uv.push(u,v)
 if(p==root)weights(name,x,y,z,si,sw)
 }
 const cardCount=(low?{Body:70,Mask:26,Tail:14,Jaw:0,Ear:0}:{Body:671,Mask:213,Jaw:32,Ear:24,Tail:186})[name]||0
 let area=0,steps=[]
 const point=(j,o=0)=>V(...buf.subarray(j*8+o,j*8+o+3))
 for(let i=0;i<indices.length;i+=3){
 let [x,y,z]=indices.subarray(i,i+3)
 let weight=point(y).sub(point(x)).cross(point(z).sub(point(x))).length()
 area+=weight;steps.push(area)
 }
 let choices=[]
 for(let rep=0;rep<cardCount*90;rep++){
 let goal=rand()*area,lo=0,hi=steps.length-1
 while(lo<hi){let mid=(lo+hi)>>1;if(steps[mid]<goal)lo=mid+1;else hi=mid}
 let tt=indices.subarray(3*lo,3*lo+3),d=rand(),e=rand();if(d+e>1){d=1-d;e=1-e}
 let [x,y,z,i,k,l,u,v]=Array.from({length:8},(_,q)=>buf[tt[0]*8+q]*(1-d-e)+buf[tt[1]*8+q]*d+buf[tt[2]*8+q]*e)
 x*=sign;i*=sign
 let pt=V(x,y,z),nn=V(i,k,l).normalize()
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

 if(low&&name=='Body'&& (y<4.2||y<5.94&&X<1.6))continue
 if(low&&name=='Mask'&&z>1.16)continue
 if(rand()>density*1.49)continue
 if(name=='Body'&&y>7.5&&z>.25)continue
 let dist=(low?.146:.046)*length/.29
 if(choices.some(p=>pt.distanceToSquared(p)<dist*dist)&&rep<cardCount*62)continue
 choices.push(pt)
 let color=[0,0,0]
 for(let m=0;m<9;m++){
 let off=4*(clamp(Math.floor(v*size)+Math.floor(m/3)-1,0,size-1)*size+clamp(Math.floor(u*size)+m%3-1,0,size-1))
 for(let i=0;i<3;i++)color[i]+=rgba[off+i]/(255*9)}
 let rgb=new T.Color(...color).convertSRGBToLinear().multiplyScalar(rr(.94,1.32))

 length*=rr(.78,1.29)*(low?.98:1)
 w*=low?3.43:2.39
 flow.normalize().addScaledVector(nn,-.82*flow.dot(nn)).normalize()
 let side=flow.clone().cross(nn)
 if(side.length()<.05)side=V(1,0,0)
 side.normalize().applyAxisAngle(flow,rr(-.29,.29))
 flow.addScaledVector(side,rr(-.187,.187)).normalize()
 let m=Math.floor(rand()*4),start=P.length/3
 for(let q=0;q<3;q++){
 let t=q===2?1:0,sf=t?0:q-.5
 let pos=pt.clone().addScaledVector(flow,(t*1.12-.08)*length).addScaledVector(side,sf*w*length).addScaledVector(nn,length*(-.059+t*(bias+.105))).sub(p.o)
 P.push(...pos.toArray());UV.push((m+.5+sf*.95)*.25,t*.995)
 let normal=nn.clone().addScaledVector(flow,t*.17).addScaledVector(side,sf*.19).normalize()
 N.push(...normal.toArray());K.push(...rgb.clone().multiplyScalar(.79+t*.57).toArray().map(v=>clamp(v,0,1)))
 if(p==root)weights(name,x,y,z,S,W)
 }
 I.push(start,start+1,start+2)
 if(choices.length===cardCount)break
 }
 if(sign<0)indices.reverse()
 g.setIndex(Array.from(indices));g.setAttribute('position',att(a,3));g.setAttribute('normal',att(n,3));g.setAttribute('uv',att(uv,2))
 let mat=new T.MeshStandardMaterial({map,name,roughness:name=='Nose'?.485:.94})
 draw(p,g,mat,name,si,sw)
 if(I.length){
 let f=geo();f.setIndex(I);f.setAttribute('position',att(P,3));f.setAttribute('normal',att(N,3));f.setAttribute('uv',att(UV,2));f.setAttribute('color',att(K,3));draw(p,f,fur,'Fur_'+name,S,W)
 console.log(name,I.length/3)}
}
for(let [n,p,s] of [['Body',root],['Tail',root],['Mask',hd],['Nose',hd],['Jaw',jaw],['Ear',ears[0],-1],['Ear',ears[1],1]])await sculpt(n,p,s)
wet.roughness=.82;let ew=low?16:64,eh=ew/2,cv=createCanvas(ew,eh),eyesheet=cv.getContext('2d')
for(let i=0;i<ew;i++)for(let j=0;j<eh;j++){
 let x=((i+.5)/ew-.455)*2.97,y=((j+.5)/eh-.5)*1.25+x*.231
 let r=Math.hypot(x,y),c=C(0x190f09)
 let ring=blend(.165,.242,r)*(1-blend(.457,.531,r))
 c.lerp(C(0xf6a947),ring).multiplyScalar((1.02+.14*sin(23*Math.atan2(x,y)))*(.31+blend(-.39,.33,y)*.94))
 if(Math.hypot(x+.09,y+.146)<(low?.113:.067))c=C(0xffefd6)
 eyesheet.fillStyle='#'+c.getHexString();eyesheet.fillRect(i,j,1,1)
}
let eyeMat=new T.MeshStandardMaterial({name:'Bernstein',map:texture(await loadImage(cv.toBuffer('image/png'))),roughness:.36,emissive:0x301607,emissiveIntensity:.13,side:T.DoubleSide})
function panel(p,v,f,c,m=skin){
 let g=geo();g.setAttribute('position',att(v.flat(),3));g.setIndex(f);part(p,g,c,m)
}
function fan(p,outer,center,c,m=skin){
 let f=[];for(let i=0;i<outer.length;i++)f.push(0,1+i,1+(i+1)%outer.length)
 panel(p,[center,...outer],f,c,m)
}
skin.side=T.DoubleSide;wet.side=T.DoubleSide;claw.side=T.DoubleSide
for(let [arm,el,hand,s] of arms){
 let H=(x,y,z)=>[x*s,y,z],B=(p,list,col,m,N,f,ax)=>tube(p,list.map(([x,y,z,r])=>[x*s,y,z,r]),col,m,N,f,ax)
 let eye=group(hd,'Eye'+(s+1),...H(.422,8.122,1.486));eyes.push(eye)
 let lid=group(hd,'Lid'+(s+1),...H(.422,8.122,1.486));lids.push(lid)
 let eyeP=(u,t,off=0)=>H(.432+.167*u,8.111+.048*u+(.067*t-.006),1.526-.119*u-.047*u*u-.012*t*t+off)
 let ring=low?[[-1,0],[-.44,-.91],[.36,-.87],[1,0],[.54,.78],[-.36,.97]]:Array.from({length:16},(_,i)=>[cos(i*PI/8),sin(i*PI/8)*(.98-.13*abs(cos(i*PI/8)))])
 let f=[],vs=[],uv=[]
 for(let [u,t] of [[0,0],...ring]){vs.push(...V(...eyeP(u,t)).sub(eye.o).toArray());uv.push(.5+.494*u,.5-.493*t)}
 for(let i=0;i<ring.length;i++)f.push(0,1+i,1+(i+1)%ring.length)
 if(s<0)f.reverse()
 let g=geo();g.setAttribute('position',att(vs,3));g.setAttribute('uv',att(uv,2));g.setIndex(f);g.computeVertexNormals()
 let iris=new T.Mesh(g,eyeMat);iris.name='Iris'+s;eye.add(iris)
 let line=(p,lo,hi,off,col,count)=>{
 let v=[],f=[]
 for(let k=0;k<=count;k++){
 let u=k/count*2-1,w=.1+.93*sqrt(max(0,1-u*u))
 v.push(eyeP(u*1.13,lo*w,off),eyeP(u*1.13,hi*w,off))
 let a=2*k;if(k)f.push(a-2,a,a+1,a-2,a+1,a-1)
 }
 if(s<0)f.reverse()
 panel(p,v,f,col)
 }
 line(eye,.68,1.44,.001,0x191616,low?3:7)
 line(eye,-1.23,-.76,-.003,0x2a1e1a,low?3:7)
 line(lid,-1.42,1.38,-.01,0x403937,low?3:6)
 line(lid,-.61,-.3,.018,0x110e0d,low?2:6)
 const lip=[[.419,7.665,1.24],[.335,7.626,1.566],[.318,7.615,1.824],[.294,7.624,2.025],[.19,7.635,2.189],[.0,7.641,2.217]]
 let lv=[],lf=[]
 for(let [x,y,z]of lip){
 let i=lv.length;lv.push(H(x,y-.027,z),H(x*.98,y+.047,z-.009),H(x*.69,y+.102,z-.099))
 if(i)for(let k=i;k<=i+1;k++)lf.push(k-3,k,k+1,k-3,k+1,k-2)}
 if(s<0)lf.reverse()
 panel(hd,lv,lf,0x211c1c)
 let inside=[],ii=[]
 for(let [x,y,z]of lip){
 let i=inside.length;inside.push(H(x*.87,y-.104,z-.066),H(x*.94,y+.048,z-.043))
 if(i)ii.push(i-2,i,i+1,i-2,i+1,i-1)}
 if(s<0)ii.reverse()
 panel(jaw,inside,ii,0x241718,skin)
 if(!low){
 for(let i=0;i<4;i++){
 let y=7.725+rand()*.082,z=1.793+.31*rand(),x=.327-.52*(z-1.936)**2-.227*abs(y-7.768)
 panel(hd,[H(x-.026,y+.005,z),H(x-.026,y-.005,z),H(x+rr(.153,.314),y-rr(.043,.144),z-.206)],[0,1,2],0x80766b)
 }}
 function talon(p,a,b,c,r,axis,col){
 let end=V(...c),dir=end.clone().sub(V(...a)).normalize(),x=dir.clone().cross(V(...axis)).normalize(),y=dir.clone().cross(x),vs=[],f=[]
 let count=low?3:5
 for(let k=0;k<(low?1:2);k++){
 for(let i=0;i<count;i++){
 let t=2*PI*i/count,w=r*(k?.62:1),v=V(...(k?b:a)).addScaledVector(x,cos(t)*w).addScaledVector(y,sin(t)*w)
 vs.push(H(...v.toArray()))
 let j=(i+1)%count
 if(k==0&&!low)f.push(i,j,i+count,j,j+count,i+count)
 if(k||low)f.push(i+k*count,j+k*count,(k+1)*count)
 }}
 vs.push(H(...c));if(s<0)f.reverse()
 panel(p,vs,f,i=>C(col[i==vs.length-1?2:i<count?0:1]),p==hd?skin:claw)
 }
 const keratin=[0x3e3531,0x78644c,0xbfa182]
 for(let j=0;j<4;j++){
 let q=j-1.5,x=2.118-.038*abs(q)-.04*q,z=.56+.197*q,y=3.261+.052*abs(q)-.036*q
 talon(hand,[x-.128,y-.25,z+.075],[x-.273,y-.405,z+.05],[x-.36,y-.425,z+.082],.084,[0,0,1],keratin)
 x=1.072+.209*q;z=.656-.119*abs(q)+s*.177-.024*q
 talon(legs[+(s>0)][3],[x,.174,z+.105],[x+.017*q,.107,z+.299],[x+.025*q,.046,z+.356],.092,[0,1,0],keratin)
 }
 talon(hand,[1.76,3.349,.95],[1.77,3.161,1.039],[1.834,3.087,1.04],.078,[0,0,1],keratin)
 for(let j of low?[1,4]:[0,1,2,3,4]){
 let z=1.429+j*.137,x=.271-.017*j,l=j==4?.142:.064
 talon(hd,[x,7.69,z],[x,7.601,z],[.954*x,7.59-l,z-.034],l*.39,[1,0,0],[0x817462,0xcfb992,0xfff4db])
 }
}
let outline=(y,rx,rz)=>Array.from({length:low?8:14},(_,i)=>{let a=i*2*PI/(low?8:14);return [rx*cos(a),y+.034*sin(a)**2,1.75+rz*sin(a)]})
fan(hd,outline(7.637,.33,.458),[0,7.555,1.737],0x2b1215,wet)
fan(jaw,outline(7.595,.306,.465).reverse(),[0,7.682,1.749],0x4c2121,wet)
fan(jaw,outline(7.619,.216,.423).reverse(),[0,7.701,1.752],0x874946,wet)
panel(jaw,[[-.359,7.684,1.252],[-.298,7.492,1.402],[.298,7.492,1.402],[.359,7.684,1.252]],[0,1,2,0,2,3],0x26171b)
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
fs.writeFileSync('../Wolf-'+tag+'.glb',Buffer.from(ab))
