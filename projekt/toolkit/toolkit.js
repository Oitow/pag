import {D} from './bestand.js';
import {beobachte,verbindungen} from './live.js';
import {karte} from './karte.js';
const maps={},workshop='../../labore/kreaturenwerkstatt/Werkstatt.jpg',cartImg='../zentrale/bilder/m6.webp';
const $=s=>document.getElementById(s),txt=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const git='https://github.com/Oitow/pag/',live=new URL('../../',location.href).href,url=p=>git+'blob/'+D.sha+'/'+p, ext=(u,t,c='')=>`<a href="${txt(u)}" class="${c}" target="_blank" rel="noopener noreferrer">${txt(t)} ↗︎</a>`,src=(p,t)=>ext(url(p),t),demo=t=>D.demos.find(d=>d[0]==t)?.[5]||t
let state=0,mode=0,seed=1337,layer=7
const nav=['atlas','map','wolf','index','plan'],labels=['Bausteine','Karte','Wolf','Register','Methode'],filters=['Alle','✓ Da','◷ Offen','◇ Idee'],desc=['Vorhanden','Offen','Idee'],icons=['✓','◷','◇']
const choice=(s,l,active,cb)=>{$(s).innerHTML=l.map((x,i)=>`<button class="ch" aria-pressed="${i===active}">${txt(x)}</button>`).join('');Array.from($(s).children).forEach((b,i)=>b.onclick=()=>{cb(i);$(s).children[i]?.focus({preventScroll:true})})}
const norm=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()
function view(v,focus=true){
 if(!nav.includes(v))v='atlas'
 nav.forEach((s,i)=>{$(s).hidden=s!==v;$('nav').children[i].setAttribute('aria-pressed',s===v)})
 $('hero').hidden=v!=='atlas'
 if(v==='map')mapping();
 if(focus)window.scrollTo(0,0)
}
$('nav').innerHTML=labels.map((n,i)=>`<button aria-controls="${nav[i]}">${n}</button>`).join('')
Array.from($('nav').children).forEach((e,i)=>e.onclick=()=>go(nav[i]))
function go(id){if(location.hash!=='#'+id)location.hash=id;view(id)}
window.onhashchange=()=>view(location.hash.slice(1))
document.addEventListener('click',e=>{let b=e.target.closest('[data-go]');if(!b)return;$('detail').close();go(b.dataset.go)})
const reasons=['Grün belegt die Funktion im verlinkten Bereich. Einsatz und Reife können je Spiel abweichen.','Offene Aufgaben aus der Werkstatt oder der PAG-Zentrale. Tippe auf einen Eintrag für das konkrete Prüfziel.','Vorschläge für einen Versuch in PAG. Jeder Eintrag nennt einen vorhandenen Baustein, an den du anknüpfen kannst.']
const explanations={'WFC':['https://github.com/mxgmn/WaveFunctionCollapse','WFC-Verfahren'],'Flow Fields':['https://www.redblobgames.com/pathfinding/tower-defense/','Wegfindung'],'Noise Map':['https://www.redblobgames.com/maps/terrain-from-noise/','Rauschen und Karten'],'Territories':['https://www.redblobgames.com/x/2022-voronoi-maps-tutorial/','Voronoi-Karten']}
function importsFor(p,open=false){
 const x=D.refs[p]
 if(!x)return ''
 return `<details class="refs" ${open&&x.length<5?'open':''}><summary>Nutzungsbeispiele · ${x.length}</summary>${x.map(path=>`<div>${src(path,path)}</div>`).join('')}<small>Beispiele vom 17.12.2026. Aktuelle Projekte stehen im Register.</small></details>`
}


function pop(i,j){
 const [group,sub,link,items]=D.topics[i],[n,st,path,body]=items[j],entry=D.K.find(a=>a[1]===path)
 const where=path.startsWith('engine/')?'Engine':path.startsWith('labore/erde/')?'Wildgrund':path.startsWith('projekt/')?'PAG-Zentrale':'Labor'
 $('dtype').textContent=group+' / '+desc[st]
 $('dcontent').innerHTML=`<h2 id="dtitle">${n}</h2><p>${body}</p><div class="small">${st===2?'Anknüpfungspunkt':st===1?'Quelle':'Fundstelle'} · ${where}${entry?' · Katalogstatus „'+txt(entry[2])+'“ · v'+txt(entry[4]):''}</div><div class="small">${src(path,path)}</div>
 ${!st?infos(path,entry):""}
 ${entry&&entry[3]?`<div class="small">${src(path.replace(/\.m?js$/,'.test.mjs'),'Zugehörige Testdatei')}</div>`:''}
 ${!st?importsFor(path,true):""}<div class="links">${ext(live+(n==='Bug Report'?'labore/erde/?ort=wald&test=1':n==='Pack Wolf'?'labore/erde/?ort=wald&test=1&tiere=test':demo(link)),n==='Pack Wolf'?'Tierprobe':'Zum Bereich','cta')}${[0,1,2].includes(i)?`<button class="ch" data-go="${i==2?'wolf':'map'}">${i==2?'Wolf ansehen':'Karte ansehen'}</button>`:''}${explanations[n]?ext(...explanations[n]):''}</div>`
 $('detail').showModal()
}
$('close').onclick=()=>$('detail').close()
$('detail').onclick=e=>{if(e.target===$('detail')&&e.offsetX<0)$('detail').close()}
function list(){
 const q=norm($('query').value);let count=0,tot=[0,0,0]
 const blocks=D.topics.map(([g,sub,link,items],i)=>{
 const entries=items.map(([name,st,p,d],j)=>{
 tot[st]++
 if((state&&st!==state-1)||(q&&!norm([g,sub,name,d,p].join(' ')).includes(q)))return ''
 count++
 return `<button aria-label="${name}, ${desc[st]}" class="tag s${st}" data-index="${i}-${j}"><b>${icons[st]}</b>${name}</button>`
 }).join('')
 return entries?`<article class="card"><div class="between"><h3><span class="num">${('0'+(i+1)).slice(-2)}</span>${g}</h3>${ext(live+demo(link),'Öffnen')}</div><p class="small">${sub}</p><div class="tags">${entries}</div></article>`:''
 }).join('')
 $('overview').innerHTML=`<strong>${count} ${count===1?'Eintrag':'Einträge'}</strong> · ${state?reasons[state-1]:'Grün heißt im Code oder als Asset vorhanden. Die Freigabe für ein bestimmtes Spiel ist eine eigene Frage.'}`
 $('cards').innerHTML=blocks||'<div class="card">Kein Treffer. Suchbegriff kürzen oder „Alle“ wählen.</div>'
 choice('status',filters.map((v,i)=>i?v+' '+tot[i-1]:v),state,i=>{state=i;list()})
}
$('cards').onclick=e=>{let t=e.target.closest('[data-index]');if(t)pop(...t.dataset.index.split('-').map(Number))}
$('query').oninput=list
function infos(p,entry){
 if(!p.endsWith('.js')&&!p.endsWith('.mjs'))return ''
 return '<div class="small">'+(entry?.[6]?'Katalognutzer · '+txt(entry[6])+'<br>':'')+ext(git+'commits/main/'+p,'Änderungen')+'</div>'+
 '<details class="refs" data-imports="'+txt(p)+'"><summary>Abhängigkeiten anzeigen</summary><div>Lade Quelltext …</div></details>'
}
document.addEventListener('toggle',async e=>{
 const el=e.target
 if(!el.open||!el.dataset?.imports)return
 const box=el.querySelector('div')
 try{await verbindungen(el.dataset.imports,box)}
 catch{box.textContent='Abruf fehlgeschlagen. Zum Wiederholen erneut öffnen.'}
},true)
const regs=()=>['Engine · '+D.K.length,'Wildgrund · '+D.wg.length,'Erlenwacht · '+D.register.length,'Zentrale · '+D.demos.length]
const hints=['Version und Reife stammen aus den Moduldefinitionen. Ein Link zur Testdatei belegt ihre Existenz. Die Abhängigkeiten werden beim Öffnen aus dem Code gelesen.','Hier stehen die Erweiterungen aus erweiterungen.js. Weitere Teile wie Karren und Kacheln werden an anderen Stellen angeschlossen.','Stufen aus dem Modulregister. „Einzeltest“ öffnet das Testfeld.','Einstiege und Asset-Bereiche aus der PAG-Zentrale mit offenen Punkten und nächsten Tests.']
const stages=['Spielbar','In Arbeit','Prototyp','Geplant','Blockiert','Geprüft']
function items(n){
 if(!n)return D.K.map(entry=>[entry[0],entry[1],entry[2],entry[1].split('/')[1],entry[3],entry[5],entry[4],entry[6]])
 if(n===1)return D.wg.map(([name,p])=>[name.slice(6),p,'Wildgrund','',false])
 if(n===2)return D.register.map(([id,title,st,deps])=>[title,'engine/spiel/modul-'+id+'.js',st,'',deps,id])
 return D.demos.map(([id,title,group,st,v,path,issue,next,kind])=>[title,path,stages[st],kind==='assets'?'Assets':'Einstiege',issue,next,v,group])
}
function indexView(change=false){
 const rows=items(mode),q=norm($('searchFiles').value)
 if(change){$('group').innerHTML=['Alle Bereiche',...new Set(rows.map(r=>r[3]).filter(Boolean))].map((n,i)=>`<option value="${i?txt(n):''}">${txt(n)}</option>`).join('');$('group').hidden=mode===1||mode===2}
 choice('filters',regs(),mode,i=>{mode=i;$('searchFiles').value='';indexView(true)})
 const sub=$('group').value,match=rows.filter(v=>(!sub||v[3]===sub)&&(!q||norm(v.join(' ')).includes(q)))
 const tests=mode===0?' · '+match.filter(r=>r[4]).length+' mit Testdatei':''
 $('indexhint').innerHTML=`<b>${match.length} von ${rows.length}${tests}</b> · ${hints[mode]}`
 $('records').innerHTML=match.map(([name,p,st,g,x,y,v,z])=>{
  const beschreibung=mode===3?`${txt(z)} · ${txt(v)}<br>${txt(x)}<br><b>Testidee</b> · ${txt(y)}`:txt(p)
  const info=mode===0&&y?'<small>'+txt(y)+'</small>':''
  const extra=mode===0?importsFor(p):''
  const rechts=mode===2?'<br>'+ext(live+'testfeld/?nur='+y+'&test=1','Einzeltest'):mode===0&&x?'<br>'+src(p.replace(/\.m?js$/,'.test.mjs'),'Testdatei'):''
  return `<div class="entry"><div>${mode===3?ext(live+p,name):src(p,name)}<small>${beschreibung}</small>${info}${mode===3?'':infos(p,[,,,,,,z])}${extra}</div><div class="right">${mode===0?'v'+txt(v)+'<br>':''}${txt(st)}${rechts}</div></div>`
 }).join('')||'Keine passenden Einträge.'
}
$('searchFiles').oninput=()=>indexView();$('group').onchange=()=>indexView()

const layerData=[
['Noise','Ein Wert pro Punkt','Eine der Zutaten der Insel ist das Kontinentalrauschen. Es überlagert fünf Größen von Mustern und verschiebt die Abtastpunkte. Die Inselmaske kommt danach dazu.','Dunkel = kleiner Wert · hell = großer Wert'],
['Höhe','Wo liegt das Land?','Die Formmaske der Insel, Hügel und Gebirgsgrate formen die Oberfläche. Helle Gipfel ragen über grünliche Ebenen.','Blau = unter Meereshöhe · Weiß = hohe Gipfel'],
['Erosion','Wo trägt Wasser Boden ab?','Die zweite Höhenkarte entsteht nach Tropfen- und thermischer Erosion. Wechsle zwischen „Höhe“ und „Erosion“ und vergleiche die Bergflanken.','Gleiche Höhenfarben und Beleuchtung wie unter „Höhe“'],
['Wasser','Wo sammelt sich Wasser?','Die Engine berechnet die Abflussrichtung, verbindet Senken und zeichnet Flüsse ein. Das liefert später auch den Abstand zum nächsten Gewässer.','Türkis = Flüsse und Seen · Dunkelblau = Meer'],
['Feuchte','Wo ist es trocken?','Wassernähe, Wind und lokale Unterschiede beeinflussen die Feuchte. Zusammen mit der Temperatur hilft sie bei der Wahl der Biome.','Ocker = trocken · Türkis = feucht · Blau = Wasser'],
['Biome','Was wächst hier?','Die Engine wählt für jede Zelle ein Biom. Die Farben stammen aus der PAG-Biomtabelle. Die Schattierung macht das Relief lesbar.','Grüntöne = Wiesen und Wälder · Grau = Fels · Blau = Wasser'],
['Wege','Wie kommen wir ins Dorf?','Der Generator sucht Plätze für den Start und die Dörfer. Die hier aktivierte Wegestufe verbindet Orte unter Berücksichtigung von Steigung und Wasserkosten.','Raute = Start · Punkte = Dörfer · Gelb = Wege'],
['Revier','Versuch · Wo wäre Platz für Wölfe?','Nur Wald abseits von Wegen und Ortsflächen kommt infrage. Wie weit sollen die Wölfe von Menschen und vom Wasser entfernt sein?','Orange = geeignete Waldzellen · Raute = Start · Punkte = Dörfer']]
const RGB=c=>[c>>16&255,c>>8&255,c&255]
const mix=(a,b,t)=>RGB(a).map((v,i)=>v+(RGB(b)[i]-v)*Math.max(0,Math.min(1,t)))

function paint(c,w,k,far=24,near=9){
 const n=w.n,small=document.createElement('canvas');small.width=n;small.height=n
 const ctx=small.getContext('2d'),im=ctx.createImageData(n,n),h=k===1?w.before:k===2?w.eroded:w.height
 for(let i=0;i<n*n;i++){
  const m=w.flags[i],z=h[i]-128,diff=((h[i-1]??h[i])-(h[i+1]??h[i]))*.023+((h[i-n]??h[i])-(h[i+n]??h[i]))*.016
  let col,shadow=1
  if(k===0)col=mix(0x162831,0xf5f2d9,w.noise[i]/255)
  else if(k<3){
   col=z<0?mix(0x102e49,0x52a7aa,(z+102)/102):z<48?mix(0x568b50,0xd4c38b,z/48):mix(0xd4c38b,0xfffcf6,(z-48)/71)
   if(z>=0)shadow+=diff
  }else if(k===3||k===4){
   if(m&7)col=RGB(m&6?0x48f4fb:0x113952)
   else {col=k===3?mix(0x5b6258,0xe5dfb9,z/110):mix(0xfac25f,0x037672,(w.wet[i]-40)/180);shadow+=diff*.55}
  }else{
   col=RGB(w.colors[w.bio[i]][1]);if(!(m&7))shadow+=diff*.53
   if(k===7){col=col.map((v,j)=>v*.61+[7,22,25][j])}
  }
  for(let j=0;j<3;j++)im.data[4*i+j]=col[j]*Math.max(.56,Math.min(1.34,shadow))
  im.data[i*4+3]=255
 }
 let total=0
 if(k===7)for(const [i,d,a] of w.candidates)if(d>=far&&a<=near){im.data.set([255,158,53,255],i*4);total++}
 ctx.putImageData(im,0,0)
 const g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(small,0,0,c.width,c.height)
 if(k>=6){
  g.save();g.scale(c.width/n,c.height/n);g.translate(.5,.5)
  for(const path of w.roads){g.beginPath();for(let j=0;j<path.length;j+=2)g.lineTo(path[j],path[j+1]);g.strokeStyle='#2d291f';g.lineWidth=1.85;g.stroke();g.strokeStyle='#ffdf86';g.lineWidth=.94;g.stroke()}
  w.sites.forEach(([x,y],j)=>{g.fillStyle=j?'#fff9d6':'#fff';g.strokeStyle='#182a22';g.lineWidth=1.15;g.beginPath()
   if(j===0){g.moveTo(x,y-4.5);g.lineTo(x+4.5,y);g.lineTo(x,y+4.5);g.lineTo(x-4.5,y);g.closePath()}else g.arc(x,y,3,0,7)
   g.fill();g.stroke()})
  g.restore()
 }
 return total
}
const fmt=n=>n.toLocaleString('de-DE')
function draw(){
 if(!maps[seed])maps[seed]=karte(seed)
 const w=maps[seed],far=+$('far').value,near=+$('near').value,count=paint($('preview'),w,layer,far,near)
 $('farval').textContent='≥ '+far+' Zellen';$('nearval').textContent='≤ '+near+' Zellen'
 $('counts').textContent=fmt(count)+' von '+fmt(w.candidates.length)+' Waldzellen passen.'
 const l=layerData[layer]
 $('preview').setAttribute('aria-label',l[1]+'. '+l[3]+'. Seed '+seed)
 $('legend').textContent=l[3];$('caption').textContent=l[1];$('desc').textContent=l[2];$('ranges').hidden=layer!==7
 $('worldStats').textContent='Seed '+seed+' · '+w.rivers+' Flüsse · '+w.lakes+' Seen · '+(w.sites.length-1)+' Dörfer · '+fmt(w.objs)+' Objekte'
}
function mapping(){
 choice('seeds',['Seed 1337','Seed 42'],seed===1337?0:1,i=>{seed=i?42:1337;mapping()})
 choice('layers',layerData.map(d=>d[0]),layer,i=>{layer=i;mapping()});draw()
}
$('far').oninput=draw;$('near').oninput=draw
$('reset').onclick=()=>{$('far').value=24;$('near').value=9;layer=7;seed=1337;mapping()}
$('mapnote').innerHTML=`<p>Die Eingabedaten stammen aus zwei Läufen von ${src('engine/world/worldgen/worldgen.js','createWorld')} mit „insel“, 224 × 224 Zellen, normaler Qualität und aktivierten Wegen. Die Karten zeigen den flachen Engine-Generator. Wildgrund berechnet seine Kugel mit einer eigenen ${src('labore/erde/js/geologie.js','Geologie')}.</p>
<p>„Noise“ stellt den verzerrten fBm-Anteil für die Kontinente separat dar. Zwei Messpunkte sichern die Höhe vor und nach der Erosion. Die übrigen Karten verwenden Ergebnisfelder des Generators. Höhen und Feuchte sind für die Anzeige auf 8 Bit reduziert. Die Karten entstehen beim Öffnen aus der PAG-Engine.</p>
<p>„Revier“ ist ein neuer Filter im Toolkit. Er sucht Waldbiome ohne Gewässer, Wege und Ortsmarkierung. Es zählen der Luftlinienabstand zu Start und Dorfmitten und die Distanz der Engine zu Wasser einschließlich Meer. Die orange Fläche zeigt mögliche Zellen, keine Zahl lebender Wölfe. Der Versuch verändert keinen Spielstand.</p>
<p>${ext(live+'labore/welt/','Weltlabor')} · ${ext(live+'labore/erde/?seed=1337','Wildgrund')}</p>`

const wolfSrc='engine/models/kreaturen/wolf.js',kitSrc='labore/kreaturenwerkstatt/README.md',usage='labore/erde/js/tiere.js',foe='engine/spiel/modul-gegner.js',reg='engine/spiel/module-register.js',wreg='labore/erde/js/erweiterungen.js',central='projekt/zentrale/catalog.ts',cat='engine/KATALOG.md'
const names=[
 ['Building Block','Ein einzelner, wiederverwendbarer Baustein. Eine Funktion berechnet zum Beispiel die Hangneigung.'],
 ['Asset','Ein konkreter Inhalt, etwa der Wolfskörper oder ein Hut.'],
 ['Component','Ein Teil einer Figur oder eines Objekts, etwa die Wahrnehmung eines Wolfs.'],
 ['System','Regeln, die mit vielen Objekten arbeiten, etwa Kampf oder Inventar.'],
 ['Preset','Eine gespeicherte Auswahl von Werten und Teilen, etwa ein Wolf mit bestimmtem Fell und Hut.'],
 ['Lab','Ein Ort, an dem du eine Sache einzeln vergleichst, etwa drei Modellstufen.'],
 ['Testbed','Das gemeinsame Testfeld zeigt, ob mehrere Systeme zusammenspielen.']]
const steps=[
 ['Suchen','Im Katalog und im Code nach einer passenden Funktion suchen. Wo wird sie bereits importiert?'],
 ['Abgrenzen','In einem Satz festhalten, was hineingeht, was herauskommt und was der Baustein braucht.'],
 ['Einzeln testen','Im Lab mit festen Einstellungen prüfen. Für Weltänderungen zuerst Seed 1337, dann einen zweiten Seed verwenden.'],
 ['Zusammen testen','Im Testbed einen zweiten Nutzer anschließen. Eine gemeinsame Änderung soll beide erreichen, ohne Code zu kopieren.'],
 ['Freigeben','Pro Spiel festhalten, wo der Baustein läuft. Speichern, Entfernen und Bildzeit am Zielgerät prüfen.']]

const tinytab=(list,header=[])=>`<table>${header.length?'<thead><tr>'+header.map(h=>`<th>${h}</th>`).join('')+'</tr></thead>':''}<tbody>${list.map(r=>'<tr>'+r.map(c=>`<td>${c}</td>`).join('')+'</tr>').join('')}</tbody></table>`
const roles=[['Wache','Bleibt am Weg. Schaut zum Spieler.','Wache'],['Späher','Patrouilliert. Meldet eine Gefahr.','Wittern + Gehen'],['Magier','Trägt Robe und Hut. Wirkt einen Zauber.','Wirkpose + Zauber']]
$('wolf').innerHTML=`<h2>Ein Wolf, mehrere Rollen</h2><p class="lead">Eine Rolle entscheidet, was eine Figur tut. Das Modell bestimmt ihr Aussehen. Diese Trennung funktioniert beim Vierbeiner bereits.</p>
<div class="display"><div><img src="${workshop}" alt="Wolf in Magierrobe und mit Spitzhut in der PAG-Kreaturenwerkstatt"><small>Originalaufnahme der PAG-Kreaturenwerkstatt</small></div>
<div class="textblock"><h3>✓ Vierbeiner · im Einsatz</h3><p>${src(wolfSrc,'createWolf')} erzeugt einen leichten Körper mit zwei Laufbildern. ${src(usage,'Wildgrund')} verwendet ihn als Wildtier, das ${src(foe,'Gegnermodul')} von Erlenwacht als Gegner. Beide importieren dieselbe Datei. Die Jagdregeln gehören in das jeweilige Spiel.</p>
<h3>✓ Zweibeiner · im Labor</h3><p>Wolf, Fuchs und Bär teilen ein Grundmodell. Das Skelett hat 24 Knochen. Wache, Wittern und Heulen sind da. Fürs Laufen und Kämpfen fehlen noch Clips. Die Clips passen zum Zweibeiner. Der Vierbeiner nutzt seine eigenen Laufbilder.</p>
<div class="links">${ext(live+'labore/kreaturenwerkstatt/','Werkstatt','cta')}${ext(live+'labore/grauwolf/','Modellvergleich')}</div></div></div>
<div class="grid"><article class="card"><div class="kicker">Vorschlag für den Zweibeiner</div><h3>Eine Figur aus vier Teilen</h3>
${tinytab([['Körper','Wolf, Fuchs oder Bär'],['Ausrüstung','Kopf und Rumpf'],['Bewegung','Clips passend zum Skelett'],['Rolle','Wache, Späher oder Magier']])}
<p class="small">Körper, Kleidung und Bewegung müssen zum selben Skelett passen. Die Rolle wählt Verhalten, Werte und Fähigkeiten. Ein Spitzhut allein verleiht keine Magie.</p></article>
<article class="card"><div class="kicker">Was du speichern solltest</div><h3>Bauplan und Modell aufheben</h3><p><strong>JSON</strong> bewahrt die veränderbaren Werte. Ein Seed allein genügt nach manuellen Änderungen nicht mehr.</p><p><strong>GLB</strong> enthält die fertige Figur. Unter der Robe fehlen verdeckte Flächen. Bei einem Kleiderwechsel die Figur aus den Quellen neu zusammensetzen.</p><p class="small">${src(kitSrc,'Modellvertrag und Grenzen')}</p></article></div>
<div class="card" style="margin-top:16px"><div class="kicker">Mögliche Rollen · Entwurf</div>${tinytab(roles,['Rolle','Verhalten','Benötigt'])}<p class="small">Nur bei der stationären Wache reicht zum Einstieg ein vorhandener Standclip. Alle drei Rollen sind Vorschläge für den Zweibeiner.</p></div>
<div class="strip"><h3>Erste Probe · eine Wache am Weg</h3><p>Das PS2-Modell mit 6.066 Körperdreiecken ohne Kleidung an einem Weg laden. Die Standhöhe in Wildgrund muss zum Bauplan der Werkstatt passen. Erst Wache, dann Wittern abspielen. Beim Entfernen darf kein zweites Modell zurückbleiben.</p><p>Danach im selben Aufbau Wolf und Fuchs tauschen. Bleiben Position, Blickrichtung und Verhalten erhalten, funktioniert die Trennung.</p></div>`

$('plan').innerHTML=`<h2>So wächst der Baukasten</h2>
<p class="lead"><b>PAG Toolkit</b> ist dein Werkzeugkasten. „Building Blocks“ sind die kleinsten wiederverwendbaren Teile. Ein Spiel setzt sie zusammen.</p>
<div class="grid"><article class="card"><div class="kicker">Begriffe</div><h3>Was nenne ich wie?</h3>${tinytab(names)}<p class="small">„Module“ bleibt ein guter technischer Begriff für eine abgegrenzte Codeeinheit mit klaren Ein- und Ausgängen.</p></article>
<article class="card"><div class="kicker">Arbeitsweise</div><h3>Vom Versuch ins Spiel</h3>${steps.map(([t,d],i)=>`<p><b>${i+1}. ${t}</b><br>${d}</p>`).join('')}
<p class="small">Ein Baustein kann gleichzeitig in einem Spiel laufen und in einem anderen noch im Labor sein. ${src('docs/MODULE.md','PAG-Modulregeln')}</p></article></div>
<div class="display"><img src="${cartImg}" alt="Illustration aus der PAG-Zentrale mit einem hölzernen Karren"><div class="textblock"><h3>Der Karren zeigt, wie das geht</h3><p>Der ${src('engine/gameplay/zugwagen.js','Zugwagen')} liefert Bewegung, das ${src('engine/gameplay/fahrwerk.js','Fahrwerk')} die Beschleunigung der Ladefläche. Der ${src('engine/gameplay/schwapptank.js','Behälter')} reagiert darauf. Du könntest denselben Behälter auf einem Boot ausprobieren. Nur die Bewegung käme dann aus einer anderen Quelle.</p>${ext(live+demo('karren'),'Wasserfahrt öffnen')}</div></div>
<div class="card" style="margin-top:20px"><div class="kicker">Beispiel für einen Katalogeintrag</div><h3>Pack Wolf</h3>${tinytab([['Kennung','<code>engine/models/kreaturen/wolf.js</code> · v1.0.0 · Entwurf'],['Eingabe','Seed, Fellfarben, Länge'],['Ausgabe','Zwei Laufbilder, Maße, Funktion zum Freigeben'],['Nutzer','Wildgrund · Tiere<br>Erlenwacht · Gegner'],['Prüfung','Ein Test der Tierregeln sagt noch nichts über die Bildrate des Modells. Beides getrennt erfassen.'],['Nächster Versuch','Denselben Körper als Begleiter einsetzen. Nur die Verhaltensregeln ändern.']])}</div>
<div class="strip"><h3>Eine Übersicht, mehrere Quellen</h3><p>Das Register liest den ${src(cat,'Katalog')}, die ${src(wreg,'Wildgrund-Liste')}, das ${src(reg,'Modulregister')} und die ${src(central,'Demo-Verweise')}. Bei geöffnetem Toolkit prüft es jede Minute, ob Pages eine neue Version enthält. Eine manuelle Aktualisierung ist jederzeit möglich.</p></div>
<article class="card"><h3>Was wird aktualisiert?</h3><p>Das Register übernimmt Versionen, Reife, Testverweise und Nutzungsorte. Die kurzen Techniknamen und Vorschläge sind redaktionell gepflegt. Wer einen neuen Engine-Baustein ergänzt, aktualisiert den bestehenden Katalog mit <code>npm run katalog</code>.</p>
<p class="small">Grundlagen zum Weiterlesen · ${Object.values(explanations).map(x=>ext(...x)).join(' · ')}</p></article>`
function redraw(){
 list()
 const bisher=$('group').value
 indexView(true)
 if([...$('group').options].some(o=>o.value===bisher)){$('group').value=bisher;indexView()}
 $('sources').innerHTML=`${ext(git+'tree/'+D.sha,'Oitow/pag · '+D.sha.slice(0,7))} · ${src(cat,'Katalog')} · ${src('docs/plaene/PAG-STUDIO.md','PAG Studio')}<br>Das Register aktualisiert sich bei sichtbarer Seite alle 60 Sekunden. Die Technikliste enthält eine von Hand gepflegte Auswahl.`
}
redraw();view(location.hash.slice(1),false);beobachte(redraw)
