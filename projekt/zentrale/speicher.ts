import {items,stages} from './catalog'
type Row=Record<string,string>
export type Rows=Record<string,Row>
export const key='pag.wildgrund.zentrale.v1'
const ids=new Set(items.map(m=>m.id))
const felder={
 item:'status version date change issue next guide style lod budget perf',
 star:'on',
 config:'seed quality device hardware mode',
 log:'module kind date time version seed quality result device hardware fps p95 notes deleted'
}
// Nur veränderbare Felder importieren. Links und Bilder stammen immer aus dem Katalog.
export function lesen(text:string):Rows {
 const obj=JSON.parse(text)
 const stop=()=>{throw new Error('Die Datei ist keine gültige PAG-Sicherung.')}
 if(obj?.format!==key||!obj.rows||typeof obj.rows!=='object'||Array.isArray(obj.rows))stop()
 const rows:Rows={}
 for(const [id,r] of Object.entries(obj.rows) as [string,Row][]){
   const typ=id.split('-')[0] as keyof typeof felder
   if(!/^(item|star|config|log)-[a-z0-9-]{1,60}$/.test(id)||!r||typeof r!=='object'||Array.isArray(r))stop()
   if(typ==='config'&&id!=='config-main'||(typ==='item'||typ==='star')&&!ids.has(id.slice(5)))stop()
   const erlaubt=felder[typ].split(' ').concat('revision')
   if(Object.entries(r).some(([k,v])=>!erlaubt.includes(k)||typeof v!=='string'||v.length>3000))stop()
   if(!/^\d{1,12}$/.test(r.revision))stop()
   if(typ==='log'&&!r.deleted&&(!ids.has(r.module)||!['Test','Entscheidung'].includes(r.kind)||!r.date||!r.time))stop()
   if(typ==='config'&&(!/^-?\d+$/.test(r.seed)||!['Auto','Niedrig','Mittel','Hoch','Ultra'].includes(r.quality)))stop()
   if(typ==='item'&&(!stages.includes(r.status)||!r.date||!r.version))stop()
   rows[id]=r
 }
 return rows
}
export function packen(rows:Rows){return JSON.stringify({format:key,rows})}
export function laden(){const text=localStorage.getItem(key);return text?lesen(text):{}}
export function sichern(rows:Rows){const text=packen(rows);lesen(text);localStorage.setItem(key,text)}
export function exportieren(rows:Rows){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([packen(rows)],{type:'application/json'}))
 a.download='PAG-Zentrale-'+new Date().toISOString().slice(0,10)+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
