import {ui,icon} from './furt-ui.js'
import {bild} from './furt-bild.js'
import {schluessel,namen,orte,feinde,preis,anzahl,aufgebot,ertrag,lernen,band,instinkt,dorf,sammeln,bauen,lehren,Gefecht,binden} from './furt-regeln.js'
document.title='Vespermoor · Bernsteinfurt'
document.body.innerHTML=ui
const $=id=>document.getElementById(id)
let speicher=true
function lesen(key){
 try{return JSON.parse(localStorage.getItem(key))||{}}catch{speicher=false;return {}}
}
const s=dorf(lesen(schluessel),lesen('vespermoor.expedition1'))
function speichern(){
 try{localStorage.setItem(schluessel,JSON.stringify(s))}catch{speicher=false}
}
let grafik
try{grafik=bild($('world'))}catch(e){$('loading').textContent='Die Furt braucht WebGL 2. Bitte öffne sie in Chrome.';throw e}
let uebersicht=false,schwerpunkt=null,kampf=null,pause=false,uhr=0,rest=0,freude=0,letztes=performance.now(),meldung=0,zoom=1,orbit=.18
function hinweis(text,dauer=3){
 $('text').textContent=text;$('text').hidden=false;meldung=uhr+dauer
}
function fenster(titel,inhalt,knopf='Zurück',aktion=schliessen){
 $('text').hidden=true
 $('blatt').innerHTML='<small>Bernsteinfurt</small><h2>'+titel+'</h2>'+inhalt+'<button id="weiter" class="zurueck">'+knopf+'</button>'
 $('nebel').hidden=false
 $('weiter').onclick=aktion
}
function schliessen(){$('nebel').hidden=true;pause=false}
const beschreibung=['Dämpft Angriffe auf sein Rudel.','Heilt ihr Rudel im Kampf und sammelt 5 Vorräte mehr pro Minute.','Verursacht mit ihrem Feueratem 30 % mehr Schaden.']
function schule(){
 uebersicht=false
 const auswahl=namen.map((n,i)=>'<option value="'+i+'" '+(s.frei[i]?'':'disabled ')+(s.wache===i?'selected':'')+'>'+n+(s.frei[i]?'':' · Noch ungebunden')+'</option>').join('')
 const [schutz,mut]=lernen(s)
 fenster('Dorfwächter',`<select aria-label="Wächter wählen" id="auswahl">${auswahl}</select>
 <p>${beschreibung[s.wache]}<br>Bindung ${band(s)} · ${instinkt(s)} · Stufe ${s.stufen[s.wache]}</p>
 <p>Füttere deinen Wächter und zeig ihm, was er tun soll. Die häufigere Lektion bestimmt sein Verhalten im Kampf. Die ersten zehn stärken ihn zusätzlich.</p>
 <div id="kurse"><button id="schutz"><div>Beschützen<span>${schutz} geübt · 5 Vorräte</span></div></button><button id="mut"><div>Angreifen<span>${mut} geübt · 5 Vorräte</span></div></button></div>
 <p id="rat">Vorrat im Dorf · ${Math.floor(s.vorrat)}</p>`,'Zum Dorf')
 $('auswahl').onchange=e=>{s.wache=Number(e.target.value);speichern();schule()}
 for(const [i,id] of ['schutz','mut'].entries())$(id).onclick=()=>{
  if(!lehren(s,i)){$('rat').textContent='Dafür brauchst du 5 Vorräte.';return}
  freude=1;schliessen();speichern()
  hinweis(namen[s.wache]+' übt '+(i?'Angreifen':'Beschützen')+' · Bindung +1')
 }
}
function ausbau(){
 const fertig=s.haus===3
 fenster('Dorf ausbauen',`<p>${4+s.haus} Hütten · ${Math.floor(s.vorrat)} Vorräte · +${Math.round(ertrag(s)*60)} pro Minute</p>
 <p>Das Dorf sammelt auch in deiner Abwesenheit bis zu 8 Stunden lang. In den Speicher passen 999 Vorräte.</p>
 <p>${fertig?'Alle Hütten stehen.':'Eine neue Hütte bringt 5 Vorräte mehr pro Minute und verstärkt jedes der drei Rudel um ein Tier.'}</p>
 ${fertig?'':'<button class="haupt" id="huette">Hütte bauen · '+preis(s)+'</button>'}
 <p id="rat">Dein Heer · ${3*anzahl(s)} Tiere</p>`)
 if(!fertig)$('huette').onclick=()=>{
  if(!bauen(s)){$('rat').textContent='Es fehlen noch '+Math.ceil(preis(s)-s.vorrat)+' Vorräte.';return}
  uebersicht=true;schliessen();speichern();hinweis('Neue Hütte · +3 Tiere · +5 Vorräte pro Minute')
 }
}
function ansicht(){
 $('blick').hidden=!!kampf
 $('feld').hidden=$('front').hidden=$('pause').hidden=!kampf
 $('bauten').hidden=$('bestand').hidden=!!kampf
 $('untertitel').textContent=kampf?'Schlacht '+(s.siege+1)+' · '+namen[kampf.boss]:'Vespermoor · Dorf'
 $('fahnen').hidden=!kampf
 $('waechter').hidden=!!kampf
}
function start(){
 schliessen();kampf=new Gefecht(s,schwerpunkt);rest=0;ansicht()
}
function verteilung(){
 Array.from($('wahl').children).forEach((btn,i)=>{
  btn.classList.toggle('an',schwerpunkt===i)
  btn.setAttribute('aria-pressed',String(schwerpunkt===i))
  btn.innerHTML='<div>'+orte[i]+'<span>'+aufgebot(s,schwerpunkt,i)+' Tiere</span></div>'
  btn.onclick=()=>{schwerpunkt=schwerpunkt===i?null:i;verteilung()}
 })
}
function aufstellung(){
 const feind=feinde[s.siege%3]
 fenster('Schlacht '+(s.siege+1),`<p>${namen[feind]} führt den Angriff im Abschnitt <b>${orte[(s.siege+1)%3]}</b>. ${s.frei[feind]?'Ein Sieg bringt 15 Vorräte.':'Nach dem Sieg kannst du diesen Boss binden.'}</p>
 <small>Aufstellung</small><div id="wahl"><button></button><button></button><button></button></div>
 <p>Tippe auf einen Abschnitt, um vier Tiere dorthin zu verlegen. Erneut tippen verteilt sie gleichmäßig.</p>
 <p>Die Rudel kämpfen selbst und fallen nach einem Durchbruch dem Gegner in die Flanke. Tippe im Kampf auf ein Rudel, um ${namen[s.wache]} zu schicken.</p>
 <p>Der Rudelruf heilt alle, am stärksten das gewählte Rudel. Beim Rückzug verlierst du keine Tiere.</p>
 <button class="haupt" id="los">Zur Furt</button>`)
 verteilung();$('los').onclick=start
}
function heim(){
 schliessen();kampf=null;schwerpunkt=null;uebersicht=false;orbit=.18;zoom=1;ansicht();speichern()
}
function ergebnis(){
 pause=true
 const sieg=kampf.ende==='Sieg',name=namen[kampf.boss]
 if(sieg){
  const bekannt=s.frei[kampf.boss]
  fenster('Furt gehalten',`<p>${name} hat sich ergeben. ${bekannt?'Der Bund kann erneuert werden.':'Du kannst den Boss als neuen Dorfwächter aufnehmen.'}</p><p>${beschreibung[kampf.boss]}</p>`,
    (bekannt?'Bund erneuern':'Boss binden')+' · +15 Vorräte',()=>{
     binden(s,kampf);heim();freude=1;hinweis(name+' bewacht jetzt das Dorf')
    })
  $('weiter').className='haupt'
 }else{
  fenster('Rückzug','<p>Alle Gefährten kehren zurück. Baue eine Hütte oder übe mit deinem Wächter. Ein früher Durchbruch im Westen oder Osten kann die Mitte retten.</p><button class="haupt" id="nochmal">Noch einmal</button>','Zum Dorf',heim)
  $('nochmal').onclick=aufstellung
 }
}
$('pause').onclick=()=>{
 pause=true;fenster('Atempause','<p>Die Schlacht ruht.</p><button id="abbruch">Ins Dorf zurückziehen</button>','Weitermachen')
 $('abbruch').onclick=heim
}
$('schule').onclick=schule;$('bau').onclick=ausbau;$('starten').onclick=aufstellung
$('befehle').innerHTML=orte.map(n=>'<button><div>'+n+'<span></span></div></button>').join('')
$('fahnen').innerHTML='<i><b></b></i>'.repeat(6)
const befehle=Array.from($('befehle').children)
befehle.forEach((b,i)=>b.onclick=()=>kampf.lenken(i))
$('wunder').onclick=()=>{if(kampf.ruf())hinweis('Rudelruf · Heilung für alle',1.5)}
let ziehen
const canvas=$('world')
$('blick').onclick=()=>{uebersicht=!uebersicht}
canvas.onpointerdown=e=>{
 ziehen={x:e.clientX,y:e.clientY,a:orbit,z:zoom}
 canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!ziehen||kampf)return
 if(Math.hypot(e.clientX-ziehen.x,e.clientY-ziehen.y)>10)uebersicht=false
 orbit=ziehen.a+(ziehen.x-e.clientX)*.008
 zoom=Math.max(.67,Math.min(1.7,ziehen.z+(e.clientY-ziehen.y)*.003))
}
canvas.onlostpointercapture=()=>ziehen=null
canvas.onpointerup=e=>{
 if(!ziehen)return
 const x=e.clientX,y=e.clientY
 if(Math.hypot(x-ziehen.x,y-ziehen.y)>10)return
 if(!kampf){if(uebersicht)uebersicht=false;else schule();return}
 let abstand=Infinity,wahl
 for(const a of kampf.gruppen.slice(0,3))if(a.hp){
  const [u,v]=grafik.ort(a.x,a.z),d=Math.hypot(x-u,y-v)
  if(d<abstand){abstand=d;wahl=a.i}
 }
 if(wahl!=null)kampf.lenken(wahl)
}
canvas.onwheel=e=>{if(!kampf)zoom=Math.max(.67,Math.min(1.7,zoom+e.deltaY*.001))}
function anzeigen(){
 if(meldung<uhr)$('text').hidden=true
 if(!kampf){
  if($('rat')&&$('rat').textContent.startsWith('Vorrat im Dorf'))$('rat').textContent='Vorrat im Dorf · '+Math.floor(s.vorrat)
  const label=uebersicht?'Zum Wächter':'Dorf ansehen'
  if($('blick').textContent!==label)$('blick').textContent=label
  $('vorrat').textContent=Math.floor(s.vorrat)
  $('ertrag').textContent='+'+Math.round(ertrag(s)*60)+'/min'
  $('waechter').textContent=namen[s.wache]
  $('info').textContent=instinkt(s)+' · Bindung '+band(s)+' · '+anzahl(s)*3+' Tiere'
  $('preis').textContent=s.haus===3?'Ausgebaut':'Ausbauen'
  $('gegner').textContent=namen[feinde[s.siege%3]]
  return
 }
 const k=kampf,zahl=[0,0],staerke=[0,0]
 for(const a of k.gruppen){
  const anteil=a.hp/a.max,n=Math.ceil(anteil*a.n)
  zahl[+a.rot]+=n;staerke[+a.rot]+=anteil
  const marke=$('fahnen').children[a.id],[x,y]=grafik.ort(a.x,a.z+(a.rot?-3:3))
  marke.hidden=!a.hp
  marke.style.left=x+'px';marke.style.top=y+'px'
  marke.firstChild.style.cssText='width:'+anteil*100+'%;background:'+(a.rot?'#ff7851':'#4defd4')
  if(!a.rot){
   const b=befehle[a.i]
   b.disabled=!n;b.classList.toggle('an',k.ziel===a.i)
   b.querySelector('span').textContent=!n?'Rückzug':n+(a.flanke?' · Flanke':k.ziel===a.i?' · Wächter':' Tiere')
  }
 }
 for(let i=0;i<2;i++)$('balken').children[i].firstChild.style.width=staerke[i]*100/3+'%'
 $('truppen').textContent='Dein Heer '+zahl[0]+'  ·  '+zahl[1]+' Gegner'
 $('info').textContent=namen[s.wache]+' zum Rudel schicken'
 const cd=Math.ceil(Math.max(3-k.zeit,k.wunder))
 $('wunder').disabled=cd>0
 if($('wunder').dataset.cd!==String(cd)){
  $('wunder').dataset.cd=cd
  $('wunder').innerHTML=icon('ruf')+' Rudelruf'+(cd?' · '+cd+' s':' · Heilen')
 }
}
let speicherZeit=0
function frame(zeit){
 const dt=Math.max(0,Math.min(.25,(zeit-letztes)/1000))
 letztes=zeit
 if(!document.hidden&&!pause){
  uhr+=dt;freude=Math.max(0,freude-dt*.72)
  sammeln(s,Date.now())
  if(zeit-speicherZeit>3000){speichern();speicherZeit=zeit}
  if(kampf){
   rest+=dt
   while(rest>=.025&&!kampf.ende){kampf.schritt(.025);rest-=.025}
   if(kampf.ende)ergebnis()
  }
  grafik.zeichne(s,kampf,uhr,dt,freude,zoom,orbit,uebersicht)
  anzeigen();$('loading').hidden=true
 }
 requestAnimationFrame(frame)
}
document.onvisibilitychange=()=>{if(document.hidden)speichern();letztes=performance.now()}
window.onpagehide=speichern
ansicht()
if(!speicher)hinweis('Speichern ist in diesem Browser nicht verfügbar.',6)
frame(letztes)
