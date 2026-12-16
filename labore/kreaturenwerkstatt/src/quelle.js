import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
// Nur benötigte Modelle entpacken. Keine Netzverbindung nach dem Laden erforderlich.
export function katalog(pakete){
 const cache={},loader=new GLTFLoader()
 async function laden(key){
 const bin=atob(pakete[key]),a=new Uint8Array(bin.length)
 for(let i=0;i<a.length;i++)a[i]=bin.charCodeAt(i)
 const b=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 return loader.parseAsync(b,'')
 }
 return async p=>{
 const keys=[...new Set([p.detail,p.rumpf,p.hut])].filter(k=>k!=='frei')
 return Object.fromEntries(await Promise.all(keys.map(async k=>[k,await(cache[k]??=laden(k))])))
 }
}
