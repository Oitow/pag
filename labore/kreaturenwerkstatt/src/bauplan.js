import {rng,hashSeed,pick,int} from '../../../engine/core/rng.js'

// Alle Maße außer der Standhöhe sind relative Werte am Referenzkörper.
export const formen={
 wolf:{titel:'Wolf',hoehe:215,statur:100,schulter:100,kopf:100,ohren:100,beine:100,schnauze:100,schweif:100,ton:'grau'},
 fuchs:{titel:'Fuchs',hoehe:182,statur:86,schulter:92,kopf:103,ohren:122,beine:108,schnauze:104,schweif:135,ton:'rost'},
 baer:{titel:'Bär',hoehe:264,statur:124,schulter:112,kopf:115,ohren:69,beine:90,schnauze:72,schweif:27,ton:'braun'}
}
export const grenzen={
 hoehe:['Standhöhe',150,500,'cm'],statur:['Körperbreite',80,136],schulter:['Schultern',85,119],
 beine:['Beinlänge',86,115],kopf:['Kopfgröße',90,123],ohren:['Ohren',60,137],
 schnauze:['Schnauze',67,119],schweif:['Schweif',18,147],krempe:['Hutbreite',85,130],spitze:['Hutspitze',75,132],
 saum:['Saumweite',96,126],aermel:['Ärmelweite',95,134],fell:['Felldichte',0,100]
}
export const farben={
 ton:{grau:['Aschgrau','#827b72',[1,1,1]],rost:['Kupferrot','#c65d2a',[2.93,.89,.34]],braun:['Erdbraun','#724a34',[1.04,.514,.307]],eis:['Polarweiß','#e8e4d8',[2.62,2.77,3.01]],schwarz:['Rauchschwarz','#35343c',[.262,.283,.36]],gold:['Honig','#dbac6f',[2.21,1.58,.81]]},
 auge:{bernstein:['Bernstein','#ffac46',[1,1,1]],eis:['Eisblau','#81d6fc',[.27,1.46,7.5]],moos:['Jade','#74dfb4',[.31,1.53,2.21]],blut:['Rubin','#e94434',[1.3,.185,.23]]},
 stoff:{nacht:['Nachtblau','#4b527a',[1,1,1]],rot:['Bordeaux','#9e3441',[2.62,.48,.235]],gruen:['Tannengrün','#34715f',[.39,1.55,.423]],grau:['Anthrazit','#393743',[.32,.37,.22]],ocker:['Ocker','#be8648',[3,1.46,.255]],violett:['Amethyst','#79559e',[1.84,.77,1.16]]},
 metall:{gold:['Altgold','#d9a85d',[1,1,1]],silber:['Silber','#c6d1de',[.76,1.35,3.15]],kupfer:['Bronze','#c27041',[.97,.53,.42]],eisen:['Brüniert','#505362',[.21,.36,.95]]}
}
export const teile={rumpf:{frei:'Ohne',magier:'Magierrobe',wache:'Waldpanzer'},hut:{frei:'Ohne',magier:'Spitzhut',wache:'Diadem'},detail:{fein:'High Fidelity',mittel:'PS2',grob:'PS1'}}
export function tier(art){
 const {titel,...form}=formen[art]; return {...form,art}
}
export const standard={version:1,name:'Nebelrufer',...tier('wolf'),auge:'bernstein',stoff:'nacht',metall:'gold',fell:100,rumpf:'magier',hut:'magier',detail:'fein',krempe:100,spitze:100,saum:100,aermel:100,seed:1337}
export function pruefe(p){
 if(!p||p.version!==1||typeof p.name!=='string') throw Error('Bauplan der Version 1 erwartet.')
 let out={version:1,name:p.name.trim().slice(0,30)||'Wildling'}
 for(const [k,liste]of Object.entries({art:formen,...teile,...farben})){
 if(typeof p[k]!=='string'||!Object.hasOwn(liste,p[k]))throw Error('Ungültige Auswahl bei '+k)
 out[k]=p[k]
 }
 for(const [k,[,a,b]]of Object.entries({...grenzen,seed:['',0,999999]})){
 if(!Number.isInteger(p[k])||p[k]<a||p[k]>b)throw Error('Ungültiger Wert für '+k)
 out[k]=p[k]
 }
 return out
}
export function generiere(seed,detail='fein'){
 const r=rng(hashSeed('PAG-Tier-1',seed)),wahl=o=>pick(r,Object.keys(o))
 const art=wahl(formen),basis=tier(art)
 let p={...standard,...basis,seed,detail,auge:wahl(farben.auge),metall:wahl(farben.metall),stoff:wahl(farben.stoff),
 rumpf:wahl(teile.rumpf),hut:wahl(teile.hut),ton:r()<.46?basis.ton:wahl(farben.ton)}
 for(let k of Object.keys(grenzen)){
 const [,a,b]=grenzen[k],delta=k==='hoehe'?23:11
 p[k]=Math.min(b,Math.max(a,p[k]+int(r,-delta,delta)))
 }
 p.name=pick(r,['Mond','Sturm','Frost','Glut','Nebel','Dorn','Erlen','Schatten'])+pick(r,['rufer','klaue','wacht','pfote','zahn','läufer','fell'])
 return pruefe(p)
}
