import {Scene} from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {baueFigur} from './figur.js'
export async function ausgabe(quellen,plan){
 const a=baueFigur(quellen,plan)
 const s=new Scene();s.name='Kreatur';s.userData={bauplan:plan}
 s.add(...a.figur.children.slice())
 try{
 const b=await new GLTFExporter().parseAsync(s,{animations:a.clips,binary:true,onlyVisible:true,trs:true})
 return new Blob([b],{type:'model/gltf-binary'})
 }finally{a.figur.add(...s.children.slice());a.dispose()}
}
export function datei(blob,name){
 const link=document.createElement('a'),url=URL.createObjectURL(blob)
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
