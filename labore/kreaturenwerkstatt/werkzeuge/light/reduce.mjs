import fs from 'node:fs'
import {MeshoptSimplifier as M} from 'meshoptimizer'
import {createCanvas,loadImage} from '@napi-rs/canvas'
await M.ready
const b=fs.readFileSync('../wolf/Wolf.glb'), len=b.readUInt32LE(12),d=JSON.parse(b.toString('utf8',20,len+20))
const array=(bv)=>b.subarray(len+28+bv.byteOffset,len+28+bv.byteOffset+bv.byteLength)
let views=d.bufferViews.map(array)
let fmt={5123:Uint16Array,5126:Float32Array,5125:Uint32Array,5121:Uint8Array}
let step={VEC2:2,VEC3:3,VEC4:4,SCALAR:1}
function read(id){
 const a=d.accessors[id],buf=views[a.bufferView],A=fmt[a.componentType]
 if(!A||a.byteOffset)throw Error('format')
 return new A(buf.buffer,buf.byteOffset,a.count*step[a.type]).slice()
}
function write(id,arr){
 let a=d.accessors[id],stride=step[a.type]
 if((arr.length%stride)!==0)throw Error('size')
 a.count=arr.length/stride
 if(a.min||a.max){
 a.min=Array(stride).fill(Infinity);a.max=Array(stride).fill(-Infinity)
 for(let i=0;i<arr.length;i++){
 a.min[i%stride]=Math.min(arr[i],a.min[i%stride]);a.max[i%stride]=Math.max(arr[i],a.max[i%stride])
 }}
 views[a.bufferView]=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength)
}
const span=1.61,height=1.235
async function hairTexture(){
 let image=d.images[d.textures[d.materials[1].pbrMetallicRoughness.baseColorTexture.index].source]
 let src=await loadImage(views[image.bufferView]),cv=createCanvas(1024,256),ctx=cv.getContext('2d')
 for(let j=0;j<4;j++)ctx.drawImage(src,128*j,0,128,256,256*j+128-128/span,0,256/span,256/height)
 views[image.bufferView]=cv.toBuffer('image/png')
}
await hairTexture()
const targets=[480,0,90,54,390,0,390,0,2210,0,630,440,36,158,160,440,36,158,160,1234,60,144,144,130,130,5580,0,370,0]
let count=0,total=0
for(let [j,m] of d.meshes.entries()){
 const p=m.primitives[0],attrs=p.attributes,src=Object.fromEntries(Object.entries(attrs).map(([k,i])=>[k,read(i)])),idx=new Uint32Array(read(p.indices)),pos=src.POSITION,old=pos.length/3,goal=targets[j]
 let ids,output={}
 if(!goal){
 const cards=old/6
 ids=new Uint16Array(cards*3)
 for(let [key,arr] of Object.entries(src)){
 let h=arr.length/old,dst=new arr.constructor(cards*h*3)
 for(let i=0;i<cards;i++){
 let beg=i*h*6,out=i*h*3
 ids[3*i]=3*i;ids[3*i+1]=3*i+1;ids[3*i+2]=3*i+2
 for(let k=0;k<h;k++){
 let [a,b,c,e,f,g]=[0,1,2,3,4,5].map(t=>arr[beg+t*h+k])
 let u0=(a+b)*.5,u1=(c+e)*.5,u2=(f+g)*.5,delta=u1-(u0+u2)*.5
 let s=key=='POSITION'?span:key=='NORMAL'?1:1
 let start=u0+(key=='POSITION'?delta*.33:0),end=u0+(u2-u0)*height+(key=='POSITION'?delta*.89:0)
 if(key==='TEXCOORD_0'){
 let tile=Math.floor(u0*4)
 dst[out+k]=k?0:tile*.25+.0025/span
 dst[out+h+k]=k?0:tile*.25+.25-.0025/span
 dst[out+2*h+k]=k?.997:u0
 }else if(key==='JOINTS_0'||key==='WEIGHTS_0'){
 dst[out+k]=dst[out+h+k]=dst[out+2*h+k]=a
 }else{
 dst[out+k]=start+(a-u0)*s;dst[out+h+k]=start+(b-u0)*s;dst[out+2*h+k]=end
 if(key==='COLOR_0')for(let q=0;q<3;q++)dst[out+q*h+k]=Math.min(1,Math.max(0,dst[out+q*h+k]))
 }
 }
 }
 if(key=='NORMAL')for(let i=0;i<dst.length;i+=3){let norm=Math.hypot(...dst.subarray(i,i+3)); for(let k=0;k<3;k++)dst[i+k]/=norm}
 output[key]=dst
 }
 }else{
 let fields=[['NORMAL',j==25?.043:j===19?.016:j===11||j===15?.001:.028]]
 if(src.TEXCOORD_0)fields.push(['TEXCOORD_0',.4])
 if(src.COLOR_0)fields.push(['COLOR_0',j===11||j===15?.21:.018])
 if(j===19){src.nostrils=Float32Array.from({length:old},(_,i)=>src.COLOR_0[i*3]<.002?1:0);fields.push(['nostrils',.075])}
 let stride=fields.reduce((s,[k])=>s+src[k].length/old,0),pack=new Float32Array(stride*old),weights=[]
 let off=0
 for(let [key,w] of fields){
 let a=src[key],h=a.length/old;weights.push(...Array(h).fill(w))
 for(let i=0;i<old;i++)for(let q=0;q<h;q++)pack[i*stride+off+q]=a[i*h+q]
 off+=h
 }
 let locks=j===19?Uint8Array.from({length:old},(_,i)=>src.COLOR_0[i*3]>.08&&src.COLOR_0[i*3]<.29&&src.COLOR_0[i*3+2]>.081&&Math.abs(pos[i*3])>.25?1:0):null
 if(locks)console.log('protected',locks.reduce((a,b)=>a+b))
 let [indices,err]=M.simplifyWithAttributes(idx,pos,3,pack,stride,weights,locks,goal*3,1,j===25?['RegularizeLight']:[])
 delete src.nostrils;let [remap,n]=M.compactMesh(indices)
 ids=new Uint16Array(indices)
 for(let [key,arr] of Object.entries(src)){
 let h=arr.length/old,dst=new arr.constructor(n*h)
 for(let i=0;i<old;i++)if(remap[i]<n)dst.set(arr.subarray(i*h,(i+1)*h),remap[i]*h)
 output[key]=dst
 }
 }
 for(let [key,v] of Object.entries(output)){
 const a=d.accessors[attrs[key]],bv=d.bufferViews[a.bufferView]
 if(key==='JOINTS_0'&&v.every(x=>x<=255)){v=new Uint8Array(v);a.componentType=5121;bv.byteStride=4}
 if(key==='TEXCOORD_0'&&v.every(x=>x>=0&&x<=1)){v=Uint16Array.from(v,x=>Math.round(x*65535));a.componentType=5123;a.normalized=true;bv.byteStride=4}
 write(attrs[key],v)
 }
 write(p.indices,ids)
 count+=output.POSITION.length/3;total+=ids.length/3
 console.log(j,d.nodes.find(n=>n.mesh===j).name,'vertices',output.POSITION.length/3,'tris',ids.length/3,'goal',goal||old/6)
}
let offset=0
const pad=(n)=>(4-n%4)%4
let chunks=[]
for(let [i,bv]of d.bufferViews.entries()){
 let buf=views[i];bv.byteOffset=offset;bv.byteLength=buf.length;chunks.push(buf,Buffer.alloc(pad(buf.length)));offset+=buf.length+pad(buf.length)
}
d.buffers[0].byteLength=offset
d.asset.generator='Grauwolf HF'
let data=Buffer.from(JSON.stringify(d)),header=Buffer.alloc(20),bl=Buffer.alloc(8),l=data.length+pad(data.length),size=l+28+offset
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(size,8);header.writeUInt32LE(l,12);header.write('JSON',16)
bl.writeUInt32LE(offset);bl.write('BIN\0',4)
fs.writeFileSync('Wolf-HF.glb',Buffer.concat([header,data,Buffer.alloc(pad(data.length),32),bl,...chunks]))
console.log({count,total,size})
fs.writeFileSync('counts.json',JSON.stringify({count,total,size}))
