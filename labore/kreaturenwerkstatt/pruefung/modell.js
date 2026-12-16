import {katalog} from '../src/quelle.js'
import {standard,tier,pruefe} from '../src/bauplan.js'
import {ausgabe} from '../src/ausgabe.js'
const lade=katalog("DATEN_BLOCK")
window.exportiere=async (art,detail,rumpf,hut,farbe)=>{
 const p=pruefe({...standard,...tier(art),detail,rumpf,hut,stoff:farbe})
 let blob=await ausgabe(await lade(p),p)
 return await new Promise(resolve=>{let r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.readAsDataURL(blob)})
}
import {buehne} from '../src/buehne.js'
import {baueFigur} from '../src/figur.js'
let spiel
window.foto=async (art,rumpf,hut,zoom=.92,detail='fein',winkel=-.37,hoehe=.022,a=0,t=.24,opts={})=>{
 let el=document.querySelector('canvas')
 el.style.width='100vw';el.style.height='100vh';document.body.style.margin=0
 spiel??=buehne(el)
 let p=pruefe({...standard,...tier(art),rumpf,hut,detail,...opts})
 let m=baueFigur(await lade(p),p)
 spiel.zeigen(m,p)
 return spiel.bild(a,t,zoom,winkel,hoehe).split(',')[1]
}
window.kombinationen=async()=>{
 let ergebnisse=[]
 for(const art of ['wolf','baer','fuchs'])for(const detail of ['fein','mittel','grob']){
 for(const rumpf of ['frei','magier','wache'])for(const hut of ['frei','magier','wache']){
 const p=pruefe({...standard,...tier(art),rumpf,hut,detail})
 const m=baueFigur(await lade(p),p)
 let slots=new Set()
 m.figur.traverse(o=>{
 if(o.userData.slot)slots.add(o.userData.slot)
 if(!o.isMesh)return
 const g=o.geometry
 if(!Number.isFinite(g.boundingSphere.radius)||g.index.count%3)throw Error(o.name)
 if(o.isSkinnedMesh&&o.skeleton.bones.length!==24)throw Error('Skelett '+o.name)
 })
 if(slots.has('Robe')!==(rumpf!=='frei')||slots.has('Hut')!==(hut!=='frei'))throw Error('Ausrüstung')
 ergebnisse.push([art,detail,rumpf,hut,m.masse.dreiecke])
 m.dispose()
 }
 }
 return ergebnisse
}
