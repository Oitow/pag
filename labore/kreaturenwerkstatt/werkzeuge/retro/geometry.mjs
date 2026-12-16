import fs from 'node:fs'
import {MeshoptSimplifier as M} from 'meshoptimizer'
await M.ready
for (let ps of [1,2]) for(let [name,v] of Object.entries({Body:[718,2500],Mask:[232,928],Jaw:[58,178],Nose:[50,192],Tail:[64,186],Ear:[36,132]})){
const load=(ext,cls)=>new cls(Uint8Array.from(fs.readFileSync('../wolf/'+name+'.'+ext)).buffer)
let v0=load('v',Float32Array),indices=load('i',Uint32Array),a=[],n=[],rem=[],m=new Map()
for(let i=0;i<v0.length;i+=8){
 let p=v0.slice(i,i+3),key=p.join(',')
 if(!m.has(key)){m.set(key,m.size);a.push(...p);n.push(...v0.slice(i+3,i+6))}
 rem.push(m.get(key))
}
indices=indices.map(i=>rem[i])
a=new Float32Array(a);n=new Float32Array(n)
let weight=name=='Body'?.023:name=='Mask'?.038:.026
let [count,err]=M.simplifyWithUpdate(indices,a,3,n,3,[weight,weight,weight],null,v[ps-1]*3,1,['RegularizeLight'])
let idx=indices.slice(0,count)
let [map,num]=M.compactMesh(idx),out=new Float32Array(num*6)
for(let i=0;i<map.length;i++) if(map[i]<num){
 let t=a.slice(i*3,i*3+3),q=n.slice(i*3,i*3+3)
 if(name==='Body'&&t[1]<.04)t[1]=.004
 let d=Math.hypot(...q)
 out.set([...t,...q.map(x=>x/d)],map[i]*6)
}
fs.writeFileSync('PS'+ps+'/'+name+'.geo',Buffer.from(out.buffer))
fs.writeFileSync('PS'+ps+'/'+name+'.idx',Buffer.from(idx.buffer))
console.log(name,ps,count/3,num,err)
}
