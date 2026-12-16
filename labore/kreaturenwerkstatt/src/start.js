import {katalog} from './quelle.js'
import {standard,tier,formen,grenzen,farben,teile,pruefe,generiere} from './bauplan.js'
import {baueFigur} from './figur.js'
import {ausgabe,datei} from './ausgabe.js'
import {buehne} from './buehne.js'
import {icon} from './symbole.js'

const lade=katalog("DATEN_BLOCK")
const $=id=>document.getElementById(id),alle=sel=>document.querySelectorAll(sel)
const dialog=document.querySelector('dialog'),canvas=document.querySelector('canvas'),inhalt=document.querySelector('.inhalt')
const markiere=(el,an)=>el.setAttribute('aria-pressed',String(an))
const zahl=n=>n.toLocaleString('de-DE')
const speicher='pag.kreaturen.v1',entwurf=speicher+'.entwurf'
let plan=standard,buch=[],zurueck=[],vor=[],start=null,folge=0,zeit,stats='',szene
let spielt=true,aktiv=0
try{plan=pruefe(JSON.parse(localStorage.getItem(entwurf)))}catch{}
try{buch=JSON.parse(localStorage.getItem(speicher)).map(pruefe)}catch{}
function info(text,fest=false){
 clearTimeout(zeit);$('status').hidden=false;$('status').textContent=text
 if(!fest)zeit=setTimeout(()=>$('status').hidden=true,2400)
}
function aktualisiere(){
 document.querySelector('#titel span').textContent=plan.name
 $('seed').textContent='#'+plan.seed
 $('zurueck').disabled=!zurueck.length
 $('vor').disabled=!vor.length
 for(let b of alle('[data-wert]'))markiere(b,b.dataset.wert===plan[b.parentElement.dataset.key])
 for(let input of alle('[type=range]')){
 const k=input.name,v=plan[k]
 input.value=v
 input.style.setProperty('--v',(v-input.min)/(input.max-input.min)*100+'%')
 input.nextElementSibling.textContent=v+(grenzen[k][3]?' cm':' %')
 }
 for(let k in farben)$(k).textContent=farben[k][plan[k]][0]
 $('naeherei').hidden=plan.rumpf!=='magier'
 $('hutladen').hidden=plan.hut!=='magier'
}
async function render(){
 const id=++folge,p=plan
 if(start)await new Promise(resolve=>requestAnimationFrame(resolve))
 if(id!==folge)return
 try{
 const quellen=await lade(p)
 if(id!==folge)return
 const modell=baueFigur(quellen,p)
 szene.zeigen(modell,p)
 const {dreiecke,punkte}=modell.masse
 $('dreiecke').textContent=zahl(dreiecke)+' Dreiecke'
 $('punkte').textContent=zahl(punkte)+' Vertices'
 stats=$('dreiecke').textContent+' · '+$('punkte').textContent
 $('status').hidden=true
 $('export').disabled=false
 }catch(e){if(id===folge){console.error(e);info('Fehler beim Modellaufbau. Bitte neu laden.',true)}}
}
function setze(p,merke=true){
 const neu=pruefe(p)
 if(merke&&Object.keys(neu).some(k=>neu[k]!==plan[k])){
 zurueck.push(plan);if(zurueck.length>60)zurueck.shift()
 vor=[]
 }
 plan=neu
 aktualisiere()
 try{localStorage.setItem(entwurf,JSON.stringify(plan))}catch{}
 $('export').disabled=true
 render()
}
function aendere(p){setze({...plan,...p})}
function historie(von,nach){
 if(!von.length)return
 nach.push(plan);setze(von.pop(),false)
}
$('zurueck').onclick=()=>historie(zurueck,vor)
$('vor').onclick=()=>historie(vor,zurueck)
$('reset').onclick=()=>setze(standard)
$('grundform').onclick=()=>{setze(standard);dialog.close()}
$('zufall').onclick=()=>setze(generiere(crypto.getRandomValues(new Uint32Array(1))[0]%1000000,plan.detail))
for(let el of alle('[data-icon]')){
 el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon))
 if(el.title)el.setAttribute('aria-label',el.title)
}
for(let liste of alle('[data-regler]')){
 for(let k of liste.dataset.regler.split(' ')){
 const [name,min,max]=grenzen[k]
 liste.insertAdjacentHTML('beforeend','<label class="regler">'+name+'<input type="range" min="'+min+'" max="'+max+'" name="'+k+'" aria-label="'+name+'"><output></output></label>')
 const input=liste.lastElementChild.querySelector('input')
 input.oninput=()=>{
 start??=plan
 aendereRegler(k,input.valueAsNumber)
 }
 input.onchange=input.onblur=()=>{
 if(!start)return
 const ende=plan
 plan=start;start=null;setze(ende)
 }
 }
}
function aendereRegler(k,v){setze({...plan,[k]:v},false)}
for(let liste of alle('.wahl')){
 for(let [k,name]of Object.entries(teile[liste.dataset.key]))liste.insertAdjacentHTML('beforeend','<button data-wert="'+k+'">'+name+'</button>')
}
for(let [k,titel] of Object.entries({ton:'Fell',auge:'Augen',stoff:'Stoff',metall:'Metall'})){
 const liste=document.createElement('div')
 liste.className='palette';liste.dataset.key=k
 for(let [wert,[name,farbe]] of Object.entries(farben[k])){
 liste.insertAdjacentHTML('beforeend','<button data-wert="'+wert+'" title="'+name+'" aria-label="'+name+'" style="--farbe:'+farbe+'">'+icon('haken')+'</button>')
 }
 $('farben').insertAdjacentHTML('beforeend','<h2>'+titel+'</h2>')
 $('farben').append(liste)
 liste.insertAdjacentHTML('afterend','<span class="tonname" id="'+k+'"></span>')
}
for(let b of alle('[data-wert]'))b.onclick=()=>{
 const k=b.parentElement.dataset.key,v=b.dataset.wert
 if(k==='art')aendere(tier(v));else aendere({[k]:v})
}
function tab(k){
 for(let b of alle('[data-tab]')){
 const ja=b.dataset.tab===k
 markiere(b,ja);$(b.dataset.tab).hidden=!ja
 }
 inhalt.scrollTop=0
}
for(let b of alle('[data-tab]'))b.onclick=()=>tab(b.dataset.tab)
tab('koerper')
function bewegung(i){
 aktiv=i
 for(let b of alle('[data-pos]'))markiere(b,+b.dataset.pos===aktiv)
}
function lauf(an){
 spielt=an;szene.stoppen(!an)
 const el=$('pause')
 el.innerHTML=icon(an?'pause':'start')
 el.title=an?'Pause':'Abspielen';el.setAttribute('aria-label',el.title)
}
for(let b of alle('[data-pos]'))b.onclick=()=>{bewegung(+b.dataset.pos);lauf(true);szene.pose(aktiv)}
canvas.addEventListener('ruhe',()=>bewegung(0))
bewegung(0)
$('pause').onclick=()=>lauf(!spielt)
function nahe(){markiere($('nah'),szene.nah)}
$('nah').onclick=()=>{szene.portrait();nahe()}
canvas.addEventListener('ausschnitt',nahe)
for(let k of ['netz','drehen']){
 let an=false;markiere($(k),an)
 $(k).onclick=()=>{an=!an;markiere($(k),an);if(k==='netz')szene.gitter(an);else szene.drehen(an)}
}
function oeffne(id,titel){
 for(let b of alle('dialog section'))b.hidden=b.id!==id
 document.querySelector('h1').textContent=titel
 $('meldung').textContent=''
 dialog.showModal()
}
$('zu').onclick=()=>dialog.close()
$('titel').onclick=$('seed').onclick=()=>{
 $('name').value=plan.name;$('saat').value=plan.seed
 oeffne('eingabe','Name & Startwert')
}
$('umbenennen').onclick=()=>{aendere({name:$('name').value});dialog.close()}
$('neu').onclick=()=>{
 const s=$('saat').valueAsNumber
 if(!Number.isInteger(s)||s<0||s>999999){$('meldung').textContent='Ganze Zahl zwischen 0 und 999999 eingeben.';return}
 setze(generiere(s,plan.detail));dialog.close()
}
$('name').onkeydown=e=>{if(e.key==='Enter')$('umbenennen').click()}
$('saat').onkeydown=e=>{if(e.key==='Enter')$('neu').click()}
function speichern(neu){
 try{localStorage.setItem(speicher,JSON.stringify(neu));buch=neu;liste();return true}
 catch{$('meldung').textContent='Lokaler Speicher nicht verfügbar. Nutze den JSON-Export.';return false}
}
function liste(){
 $('liste').replaceChildren()
 buch.forEach((p,i)=>{
 const zeile=document.createElement('div'),b=document.createElement('button'),x=document.createElement('button'),art=document.createElement('small')
 b.textContent=p.name;art.textContent=formen[p.art].titel+' · '+teile.rumpf[p.rumpf]+' · '+teile.detail[p.detail]
 b.append(art)
 b.onclick=()=>{setze(p);dialog.close()}
 x.innerHTML=icon('zu');x.title='Bauplan löschen';x.setAttribute('aria-label',x.title)
 x.onclick=()=>{
 if(x.textContent==='Löschen')speichern(buch.filter((_,n)=>n!==i))
 else{x.textContent='Löschen';setTimeout(()=>x.innerHTML=icon('zu'),3200)}
 }
 zeile.append(b,x);$('liste').append(zeile)
 })
}
$('plaene').onclick=()=>{liste();oeffne('bibliothek','Baupläne')}
$('speichern').onclick=()=>{
 if(speichern([plan,...buch.filter(p=>JSON.stringify(p)!==JSON.stringify(plan))]))$('meldung').textContent='Bauplan auf diesem Gerät gespeichert.'
}
$('oeffnen').onclick=()=>$('datei').click()
$('datei').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value=''
 try{
 if(f.size>32768)throw Error('Bauplandatei zu groß.')
 const p=pruefe(JSON.parse(await f.text()))
 setze(p);dialog.close()
 }catch(err){$('meldung').textContent=err instanceof SyntaxError?'Ungültige JSON-Datei.':err.message}
}
$('export').onclick=()=>{
 $('modell').textContent=plan.name
 $('stat').textContent=formen[plan.art].titel+' · '+teile.detail[plan.detail]+' · '+stats
 oeffne('download','Export')
}
const name=p=>p.name.replace(/[^\p{L}\p{N}-]/gu,'_')+'-'+p.art+'-'+p.detail
$('json').onclick=()=>{datei(new Blob([JSON.stringify(plan,null,2)],{type:'application/json'}),name(plan)+'.json');dialog.close()}
$('glb').onclick=async()=>{
 const p=plan
 $('glb').disabled=true;$('meldung').textContent='Modell wird erstellt …'
 try{
 const blob=await ausgabe(await lade(p),p)
 datei(blob,name(p)+'.glb')
 if(!$('download').hidden)dialog.close()
 info('GLB erstellt · '+(blob.size/1e6).toFixed(2).replace('.',',')+' MB')
 }catch(e){console.error(e);$('meldung').textContent='Das Modell konnte nicht exportiert werden.'}
 finally{$('glb').disabled=false}
}
try{szene=buehne(canvas);nahe();setze(plan,false)}catch(e){console.error(e);info('Die Vorschau benötigt WebGL 2. Bitte im aktuellen Browser öffnen.',true)}
