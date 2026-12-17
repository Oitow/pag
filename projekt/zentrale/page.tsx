'use client'
import {laden,sichern,lesen,exportieren,key as dbKey} from './speicher'
import {useState,useEffect,useRef,FormEvent} from 'react'
import {PanelLeft,LayoutDashboard,Boxes,Layers,ClipboardList,BookOpen,Star,Settings,Search,Smartphone,ChevronDown,ChevronRight,Tag,CalendarDays,Play,Info,SlidersHorizontal,LayoutGrid,List,Plus,Menu,X,Pencil,ExternalLink,RotateCcw,Monitor,Check,Save,TriangleAlert,NotebookPen,Maximize2,Minimize2,Expand,Dices,Trash2,Gamepad2,FolderGit2,Clock3,CheckCircle2,Ellipsis,ArrowUpDown,BookMarked} from 'lucide-react'
import {items,stages,groups,assetGroups,repo,address,Item} from './catalog'
const nav=['Übersicht','Module & Demos','Asset-Bibliothek','Testprotokoll','Entscheidungen','Favoriten']
const icons=[LayoutDashboard,Boxes,Layers,ClipboardList,BookOpen,Star]
const profile=['Android Chrome','Desktop Chrome','Anderes Gerät']
const initialStars=['biome','kreaturen','karren']
type RecordData=Record<string,string>
type Rows=Record<string,RecordData>
const fmt=(d:string)=>d?.slice(0,10).split('-').reverse().join('.')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date())
const art=(m:Item)=>'projekt/zentrale/bilder/'+m.img+'.webp'
const photos:Record<string,string>={haus:'docs/bilder/bauwerk-p3.jpg',natur:'docs/bilder/jahreszeiten-seed7.jpg',wald:'docs/bilder/baumwerk-wuchsvergleich.jpg',terrain:'docs/bilder/funde/b-gelaendeformen.jpg',ufer:'docs/bilder/funde/c-kueste-vorher-nachher.jpg',wolf:'labore/kreaturenwerkstatt/Werkstatt.jpg',lod:'labore/grauwolf/Wolf-Retro.jpg'}
const stage=(s:string)=><span className={'badge s'+stages.indexOf(s)}><i/>{s}</span>
const defaults={seed:'1337',quality:'Auto',device:profile[0],hardware:'',mode:'Hier öffnen'}
function Git(){return <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .7a11.5 11.5 0 0 0-3.63 22.4c.57.1.78-.24.78-.55v-2.14c-3.2.7-3.87-1.36-3.87-1.36-.52-1.32-1.28-1.67-1.28-1.67-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.16 1.18a11 11 0 0 1 5.76 0C17 5.18 17.96 5.49 17.96 5.49c.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.12c0 .31.2.66.79.55A11.5 11.5 0 0 0 12 .7"/></svg>}
function Field({label,name,value='',options,area=false,type='text',required=false,...args}:{label:string,name:string,value?:string,options?:string[],area?:boolean,type?:string,required?:boolean,[key:string]:any}){
const props={name,required,defaultValue:value,...args}
return <label>{label}{options?<select {...props}>{options.map(t=><option key={t}>{t}</option>)}</select>:area?<textarea rows={3} maxLength={1500} {...props}/>:<input type={type} maxLength={120} {...props}/>}</label>
}
export default function Page(){
const [noGL,setNoGL]=useState(false)
const [rows,setRows]=useState<Rows>({}),[ready,setReady]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState(''),[note,setNote]=useState('')
const [page,setPage]=useState(0),[drawer,setDrawer]=useState(false),[fold,setFold]=useState(false),[query,setQuery]=useState(''),[group,setGroup]=useState('Alle'),[filter,setFilter]=useState('Alle Status'),[list,setList]=useState(false)
const [modal,setModal]=useState(''),[chosen,choose]=useState('welt'),[logid,setLogid]=useState(''),[kind,setKind]=useState('Test'),[zoom,setZoom]=useState(false),[demo,play]=useState(''),[wide,full]=useState(false),[hint,hints]=useState(true),[refpic,setRefpic]=useState('')
const search=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDialogElement>(null)
const cfg={...defaults,...rows['config-main']}
const all=items.map(m=>({...m,...rows['item-'+m.id],path:m.path,id:m.id,img:m.img,ref:m.ref,asset:m.asset}))
const cur=all.find(m=>m.id===chosen)!,world=all[0]
const fav=(id:string)=>rows['star-'+id]?rows['star-'+id].on==='1':initialStars.includes(id)
const stars=all.filter(m=>fav(m.id))
const logs=Object.entries(rows).filter(([id,r])=>id.startsWith('log-')&&!r.deleted).map(([id,r])=>({...r,id} as RecordData)).sort((a,b)=>b.date.localeCompare(a.date)||b.time.localeCompare(a.time))
const record=rows[logid]||{}
const searched=query.trim().toLowerCase()
const has=(t:string)=>t.toLowerCase().includes(searched)
const visible=all.filter(m=>(searched?has([m.title,m.group,m.guide,m.version,m.asset?'Assets Generatoren':''].join(' ')):page===5?fav(m.id):page===2?m.asset:!m.asset&&(page!==0||m.id!=='welt'))&&(group==='Alle'||m.group===group)&&(filter==='Alle Status'||m.status===filter))
const isJournal=!searched&&(page===3||page===4)
const journal=logs.filter(l=>page===4?l.kind==='Entscheidung':l.kind==='Test')
function load(){
 try{setRows(laden());setReady(true);setError('')}
 catch{setError('Lokaler Speicher ist nicht verfügbar oder beschädigt. Prüfe die Browser-Einstellungen.')}
}
useEffect(()=>{
 load()
 try{setList(localStorage.getItem('pag-view')==='list')}catch{}
 function sync(e:StorageEvent){if(e.key===dbKey&&!dialog.current?.open)load()}
 window.addEventListener('storage',sync)
 return()=>window.removeEventListener('storage',sync)
},[])
async function importieren(file?: File){
 if(!file)return
 try{
 if(file.size>5500000)throw Error()
 const incoming=lesen(await file.text())
 const current=laden()
 const conflicts=Object.keys(incoming).filter(k=>current[k]&&JSON.stringify(current[k])!==JSON.stringify(incoming[k]))
 if(!confirm(Object.keys(incoming).length+' Datensätze importieren? Dabei werden '+conflicts.length+' abweichende Einträge auf diesem Gerät ersetzt. Alle anderen bleiben erhalten.'))return
 const merged={...current,...incoming}
 sichern(merged);setRows(merged);setReady(true);setError('');setModal('');setNote('Daten importiert')
 }catch{setError('Import fehlgeschlagen. Prüfe die PAG-Sicherung und den freien Speicher.')}
}
useEffect(()=>{if(!note)return;let t=setTimeout(()=>setNote(''),2300);return()=>clearTimeout(t)},[note])
useEffect(()=>{
function key(e:KeyboardEvent){if(e.key==='Escape'){if(!modal){if(wide)full(false);else if(demo)play('');else if(drawer)setDrawer(false);else setQuery('')}}if(!modal&&!demo&&((e.key==='k'&&(e.ctrlKey||e.metaKey))||(e.key==='/'&&!['INPUT','TEXTAREA'].includes((e.target as HTMLElement).tagName)))){e.preventDefault();search.current?.focus()}}
window.addEventListener('keydown',key);document.body.style.overflow=modal||demo||drawer?'hidden':''
return()=>window.removeEventListener('keydown',key)
},[modal,demo,drawer,wide])
useEffect(()=>{if(modal){dialog.current?.showModal();dialog.current?.scrollTo(0,0)}else dialog.current?.close()},[modal,chosen])
async function write(id:string,data:RecordData){
 if(!ready||saving)return false
 setSaving(true);setError('')
 try{
 const rev=Number(rows[id]?.revision||0)
 const aktuellerStand=laden()
 if(Number(aktuellerStand[id]?.revision||0)!==rev){setError('Ein anderer Tab hat diesen Eintrag geändert. Lade die Seite neu und vergleiche die Änderung.');return false}
 const result={...aktuellerStand,[id]:{...data,revision:String(rev+1)}}
 sichern(result);setRows(result);return true
 }catch{setError('Speichern fehlgeschlagen. Prüfe den freien Browserspeicher.');return false}finally{setSaving(false)}
}
function goto(p:number){setDrawer(false);setPage(p);setGroup('Alle');setFilter('Alle Status');setQuery('');setModal('');window.scrollTo(0,0)}
function show(m:Item){choose(m.id);setDrawer(false);setModal('details')}
function start(m:Item,url=address(m.path,cfg.seed,cfg.quality)){
 choose(m.id);setDrawer(false);setModal('')
 if(cfg.mode==='Neuer Tab'){window.open(url,'_blank','noopener');return}
 let disabled=false
 if(m.path.startsWith('?')){
 try{const gl=document.createElement('canvas').getContext('webgl2');disabled=!gl;gl?.getExtension('WEBGL_lose_context')?.loseContext()}catch{disabled=true}
 }
 setNoGL(disabled);hints(true);full(false);play(url)
}
function log(m:Item,k='Test',r?:RecordData){choose(m.id);setKind(k);setLogid(r?.id||'');setModal('log')}
function pic(src:string){setRefpic(src);setZoom(false);setModal('pic')}
async function submit(e:FormEvent<HTMLFormElement>){
 e.preventDefault()
 const data=Object.fromEntries(new FormData(e.currentTarget)) as RecordData
 let id='config-main'
 if(modal==='edit')id='item-'+cur.id
 if(modal==='log'){
 id=logid||'log-'+crypto.randomUUID();data.kind=kind;data.time=record.time||new Date().toISOString()
 const target=all.find(m=>m.id===data.module)!
 if(!record.module||target.id!==record.module){data.version=target.version;data.seed=new URL(address(target.path,cfg.seed,cfg.quality)).searchParams.get('seed')||'';data.quality=cfg.quality}else{data.version=record.version;data.seed=record.seed;data.quality=record.quality}
 }
 if(await write(id,data)){setNote('Gespeichert');setModal(modal==='edit'?'details':'')}
}
const bookmark=(m:Item)=><button className={'mark '+(fav(m.id)?'gold':'')} title={fav(m.id)?'Aus Favoriten entfernen':'Als Favorit speichern'} aria-label={m.title+' · Favorit'} aria-pressed={fav(m.id)} disabled={!ready||saving} onClick={()=>write('star-'+m.id,{on:fav(m.id)?'0':'1'})}><Star fill={fav(m.id)?'currentColor':'none'}/></button>
const notice=error?<div className="alert" role="alert">{error}<button onClick={load}>Neu laden</button></div>:null
const logRow=(r:RecordData)=>{
 const m=all.find(a=>a.id===r.module) || world
 return <button className="logrow" key={r.id} onClick={()=>log(m,r.kind,r)}><img alt="" src={art(m)}/><div><small>{fmt(r.date)} · {m.title} · {r.version} {r.device?' · '+r.device:''} {r.hardware} {r.seed?' · Seed '+r.seed:''} {r.quality?' · '+r.quality:''}</small><h3>{r.result}{r.fps?' · '+r.fps+' FPS':''}{r.p95?' · '+r.p95+' ms P95':''}</h3><p>{r.notes}</p></div><Pencil/></button>
}
const primary=(m:Item)=><button className="primary" onClick={()=>start(m)}><Play fill="currentColor"/>{m.id==='welt'?'Welt starten':m.asset?'Labor öffnen':'Demo starten'}</button>
const config=()=>{setDrawer(false);setModal('settings')}
const searching=Boolean(searched)
return <div className={'shell '+(fold?'fold ':'')+(drawer?'drawer':'')}>
{drawer&&<button aria-label="Menü schließen" className="scrim" onClick={()=>setDrawer(false)}/>}
<aside>
<button className="brand" onClick={()=>goto(0)}><img src="projekt/zentrale/bilder/favicon.svg" alt=""/>PAG</button>
<nav>
<div className="eyebrow">Arbeitsbereich</div>
{nav.slice(0,5).map((title,i)=>{const Icon=icons[i];return <button key={title} className={page===i&&!searching?'active':''} onClick={()=>goto(i)}><Icon/>{title}</button>})}
<a className="archiv" href="weltvergleiche.html#weltvergleiche"><Gamepad2/>Weltvergleiche</a>
<a className="archiv" href="projekt/index.html"><FolderGit2/>Labore &amp; Archiv</a>
<hr/>
<button className={'eyebrow favtitle '+(page===5?'gold':'')} onClick={()=>goto(5)}>Favoriten<ChevronRight/></button>
{stars.map(m=><button className="favorite" key={m.id} onClick={()=>show(m)}><img alt="" src={art(m)}/>{m.title}</button>)}
{!stars.length&&<p className="muted">Markiere Module mit einem Stern.</p>}
</nav>
<div className="sidefoot">
<a href={repo} target="_blank" rel="noopener"><Git/>GitHub<ExternalLink/></a>
<button onClick={config}><Settings/>Einstellungen</button>
</div>
</aside>
<main>
<header>
<div className="bar">
<button className="icon desktop" aria-label="Seitenleiste umschalten" onClick={()=>setFold(!fold)}><PanelLeft/></button>
<button className="icon mobile" aria-label="Menü öffnen" onClick={()=>setDrawer(true)}><Menu/></button>
<strong>{searching?'Suche':nav[page]}</strong>
<div className="search"><Search/><input placeholder="Suchen…" aria-label="Projekt durchsuchen" ref={search} value={query} onChange={e=>{setQuery(e.target.value);setGroup('Alle');setFilter('Alle Status');window.scrollTo(0,0)}}/>{query?<button aria-label="Suche löschen" onClick={()=>setQuery('')}><X/></button>:<kbd>/</kbd>}</div>
<button className="platform" title="Testprofil einstellen" onClick={config}>{cfg.device===profile[1]?<Monitor/>:<Smartphone/>}<span>{cfg.device}</span><ChevronDown/></button>
<button className="primary add" title="Neuer Eintrag" onClick={()=>log(world,page===4?'Entscheidung':'Test')}><Plus/><span>Eintrag</span></button>
</div>
</header>
<div className="body">
{notice}
{page===0&&!searching&&<section className="hero">
<div className="eyebrow"><span/>Hauptwelt</div>
<h1>{world.title}</h1>
<div className="meta">{stage(world.status)}<em/><Tag/>{world.version}<em/><CalendarDays/>{fmt(world.date)}</div>
<div className="actions">{primary(world)}<button className="secondary" onClick={()=>show(world)}><Info/>Details</button></div>
<button className="seed" onClick={config}><Dices/>Seed {cfg.seed}<Pencil/></button>
</section>}
{isJournal?<section className="journal"><div className="sectionline"><h2>{nav[page]}</h2><button className="secondary" onClick={()=>log(world,page===4?'Entscheidung':'Test')}><Plus/>{page===4?'Entscheidung':'Test'}</button></div>
{journal.length?journal.map(logRow):<div className="empty"><ClipboardList/><h3>{page===4?'Noch keine Entscheidungen':'Noch keine Testläufe'}</h3><p>{page===4?'Halte eine Entscheidung mit Begründung und Modul fest.':'Starte eine Demo und protokolliere Ergebnis, Gerät und Bildrate.'}</p><button className="primary" onClick={()=>log(world,page===4?'Entscheidung':'Test')}><Plus/>Eintrag erstellen</button></div>}</section>:
<section>
<div className="sectionline"><h2>{searching?'Suchergebnisse':page===2?'Assets & Generatoren':page===5?'Favoriten':'Module & Demos'}</h2><span className="count">{visible.length}</span>
<div className="spacer"/>
<div className="statusfilter"><SlidersHorizontal/><select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Nach Status filtern"><option value="Alle Status">Status</option>{stages.map(s=><option key={s}>{s}</option>)}</select></div>
<div className="view">{[LayoutGrid,List].map((Icon,i)=><button key={i} title={i?'Liste':'Raster'} className={list===!!i?'selected':''} onClick={()=>{setList(!!i);try{localStorage.setItem('pag-view',i?'list':'grid')}catch{}}}><Icon/></button>)}</div>
</div>
{!searching&&page!==5&&<div className="pills">{(page===2?assetGroups:groups).map(g=><button key={g} className={group===g?'chosen':''} aria-pressed={group===g} onClick={()=>setGroup(g)}>{g}</button>)}</div>}
{(searching||page===5)&&<div style={{height:20}}/>}
<div className={list?'cards list':'cards'}>
{visible.map(m=><article key={m.id}>
<button className="cover" onClick={()=>show(m)} aria-label={m.title+' – Details'}><img alt="" loading="lazy" src={art(m)}/>{stage(m.status)}</button>
{bookmark(m)}
<div className="cardbody">
<button className="cardtitle" onClick={()=>show(m)}><h3>{m.title}</h3><div>{m.version}<b/> {fmt(m.date)}</div></button>
{list&&<button className="infoCol" onClick={()=>show(m)}>{m.issue}</button>}
<button className="play" title={m.title+' starten'} aria-label={m.title+' starten'} onClick={()=>start(m)}><Play fill="currentColor"/></button>
</div>
{m.asset&&!list&&<button className="assetInfo" onClick={()=>show(m)}>{m.budget}</button>}
</article>)}
</div>
{!visible.length&&<div className="empty"><Search/><p>Keine passenden Einträge</p><button className="secondary" onClick={()=>goto(page===5?1:page)}>Alle anzeigen</button></div>}
</section>}
<footer><span>PAG · Projektstand vom 17.12.2026 · Lokal gespeichert</span><a href={repo+'/blob/main/docs/STAND.md'} target="_blank" rel="noopener">Projektnotizen <ExternalLink/></a></footer>
</div>
</main>
{demo&&<div className={'runner '+(wide?'wide':'')}>
<div className="runbar"><button className="icon" title="Test beenden" onClick={()=>play('')}><X/></button><strong>{cur.title}</strong><div className="spacer"/><button className="icon" title="Anleitung" onClick={()=>hints(!hint)}><Info/></button>
<a className="icon" title="Direkt in neuem Tab öffnen" href={demo} target="_blank" rel="noopener"><ExternalLink/></a>
<button className="icon" title="Leisten ausblenden" onClick={()=>full(true)}><Maximize2/></button>
<button className="primary" title="Test eintragen" onClick={()=>log(cur)}><NotebookPen/><span>Test eintragen</span></button></div>
{hint&&<div className="tip"><span>{cur.guide} <a href={demo} target="_blank" rel="noopener">Direkt öffnen</a></span><button aria-label="Hinweis ausblenden" onClick={()=>hints(false)}><X/></button></div>}
 {noGL?<section className="gl"><img src={cur.ref?photos[cur.ref]:'projekt/zentrale/bilder/hero.webp'} alt="Vorschau"/><h2>WebGL 2 ist nicht verfügbar</h2><p>Wildgrund braucht Grafikbeschleunigung. Öffne die Szene in Chrome auf einem Gerät mit WebGL 2.</p><div className="actions"><a className="primary" href={demo} target="_blank" rel="noopener"><ExternalLink/>Direkt öffnen</a><button className="secondary" onClick={()=>setNoGL(false)}>Trotzdem laden</button></div></section>:<iframe title={cur.title} src={demo} allow="fullscreen; gamepad; autoplay; accelerometer; gyroscope" allowFullScreen/>}
{wide&&<button className="icon minimize" title="Leisten anzeigen" onClick={()=>full(false)}><Minimize2/></button>}
</div>}
<dialog ref={dialog} onCancel={()=>setModal('')} onClick={e=>{if(e.target===dialog.current)setModal('')}} className={modal==='pic'?'picture':''}>
<div className="inside" key={modal}>
<button className="close icon" aria-label="Schließen" onClick={()=>setModal('')}><X/></button>
{modal==='details'?<>
<div className="detailpic"><img alt="" src={art(cur)}/>{stage(cur.status)}<span>Stilbild</span></div>
<div className="pad">
<div className="eyebrow">{cur.asset?'Asset':'Modul'} · {cur.group}</div>
<h2>{cur.title}</h2>
<div className="meta"><Tag/>{cur.version}<em/><CalendarDays/>{fmt(cur.date)}{bookmark(cur)}</div>
<div className="actions">{primary(cur)}<button className="secondary" onClick={()=>setModal('edit')}><Pencil/>Bearbeiten</button></div>
<p className="guide">{cur.guide}</p>
{cur.ref&&<button className="reference" onClick={()=>pic(photos[cur.ref])}><img alt="" src={photos[cur.ref]}/><span>Projektaufnahme ansehen</span><Expand/></button>}
{cur.asset&&<div className="specs">{[['Stil',cur.style],['LOD',cur.lod],['Polygonbudget',cur.budget],['Performance',cur.perf]].map(([k,v])=><div key={k}><h4>{k}</h4><p>{v}</p></div>)}</div>}
<h4>Letzte Änderung</h4><p>{cur.change}</p>
<h4>Offene Probleme</h4><p>{cur.issue||'Keine vermerkt.'}</p>
<h4>Nächster Schritt</h4><p>{cur.next||'Noch offen.'}</p>
{cur.id==='fern'&&<button className="secondary" onClick={()=>start(cur,address(cur.path+'&uebergabe=0',cfg.seed,cfg.quality))}>Harten Wechsel starten</button>}
{cur.id==='wasser'&&<button className="secondary" onClick={()=>start(cur,address('?ort=fjord&test=1',cfg.seed,cfg.quality))}>Küste ansehen</button>}
<hr/><h3>Protokoll</h3>
<div className="subs"><button className="secondary" onClick={()=>log(cur)}><Plus/>Test</button><button className="secondary" onClick={()=>log(cur,'Entscheidung')}><Plus/>Entscheidung</button></div>
{logs.filter(l=>l.module===cur.id).map(logRow)}
</div></>:modal==='pic'?<div className="zoom"><button onClick={()=>setZoom(!zoom)}><img className={zoom?'actual':''} src={refpic} alt={'PAG · '+cur.title}/></button><button className="secondary" onClick={()=>setModal('details')}>Zurück zu den Details</button></div>:
<form onSubmit={submit} className="pad">
<div className="eyebrow">PAG · Wildgrund</div>
<h2>{modal==='edit'?cur.title:modal==='settings'?'Einstellungen':logid?'Eintrag bearbeiten':'Neuer Eintrag'}</h2>
{modal==='edit'?<>
<div className="pair"><Field label="Status" name="status" value={cur.status} options={stages}/><Field label="Version / Build" name="version" value={cur.version} required maxLength={24}/></div>
<Field label="Änderungsdatum" type="date" name="date" value={cur.date} required/>
<Field label="Letzte Änderung" name="change" value={cur.change} area required/>
<Field label="Offene Probleme" name="issue" value={cur.issue} area/>
<Field label="Nächster Schritt" name="next" value={cur.next} area/>
{cur.asset&&<><Field label="Stil" name="style" value={cur.style} area/><Field label="LOD" name="lod" value={cur.lod} area/><Field label="Polygonbudget" name="budget" value={cur.budget} area/><Field label="Performance" name="perf" value={cur.perf} area/></>}
<Field label="Testanleitung" name="guide" value={cur.guide} area required/>
</>:modal==='settings'?<>
<Field label="Testprofil" name="device" value={cfg.device} options={profile}/>
<Field label="Gerät für neue Tests" name="hardware" value={cfg.hardware} placeholder="z. B. Xiaomi 14T Pro"/>
<Field label="Welt-Seed" name="seed" value={cfg.seed} type="number" step={1} min={-2147483648} max={2147483647} required/>
<Field label="Grafik in Wildgrund" name="quality" value={cfg.quality} options={['Auto','Niedrig','Mittel','Hoch','Ultra']}/>
<Field label="Demos starten" name="mode" value={cfg.mode} options={['Hier öffnen','Neuer Tab']}/>
<p>Das Testprofil dient der Dokumentation. Es simuliert kein Gerät. Vergleichsszenen mit festem Seed behalten ihren Wert.</p>
<h4>Daten auf diesem Gerät</h4>
<p>Diese Zentrale speichert Einträge nur in diesem Browser. Sichere sie vor dem Löschen der Websitedaten oder einem Gerätewechsel als JSON. Die Datei enthält deine Notizen, keine Spielstände.</p>
<div className="transfer"><button type="button" className="secondary" disabled={!ready} onClick={()=>exportieren(laden())}>Exportieren</button><label className="secondary">Importieren<input type="file" accept=".json,application/json" onChange={e=>{importieren(e.target.files?.[0]);e.target.value=''}}/></label></div>
</>:<>
{!logid&&<div className="pills">{['Test','Entscheidung'].map(k=><button key={k} type="button" className={kind===k?'chosen':''} onClick={()=>setKind(k)}>{k}</button>)}</div>}
<label>Modul oder Asset<select name="module" defaultValue={cur.id}>{[false,true].map(a=><optgroup key={String(a)} label={a?'Assets':'Module'}>{all.filter(m=>m.asset===a).map(m=><option key={m.id} value={m.id}>{m.title}</option>)}</optgroup>)}</select></label>
<div className="pair">
<Field label="Datum" name="date" type="date" value={record.date||today()} required/>
<Field label={kind==='Test'?'Ergebnis':'Stand'} name="result" key={kind} value={record.result||(kind==='Test'?'Offen':'Vorgeschlagen')} options={kind==='Test'?['Bestanden','Mit Problemen','Fehlgeschlagen','Offen']:['Beschlossen','Vorgeschlagen','Verworfen']}/>
</div>
{kind==='Test'&&<>
<div className="pair"><Field label="Testprofil" name="device" value={record.device||cfg.device} options={profile}/><Field label="Gerät" name="hardware" value={record.hardware??cfg.hardware} placeholder="Modell"/></div>
<div className="pair"><Field label="FPS Ø" name="fps" type="number" step="any" min={0} value={record.fps} placeholder="optional"/><Field label="P95 in ms" name="p95" type="number" step="any" min={0} value={record.p95} placeholder="optional"/></div></>}
<Field label={kind==='Test'?'Beobachtungen':'Entscheidung und Begründung'} name="notes" area rows={4} value={record.notes} required={kind!=='Test'} placeholder={kind==='Test'?'Touch-Steuerung, Bildrate, Auffälligkeiten …':'Was soll sich ändern und warum?'}/>
{logid&&<button type="button" className="delete" onClick={async()=>{if(confirm('Eintrag wirklich löschen?')&&await write(logid,{deleted:'1'}))setModal('')}}><Trash2/>Eintrag löschen</button>}
</>}
{notice}
<div className="actions"><button type="submit" className="primary" disabled={!ready||saving}><Save/>{saving?'Speichert …':'Speichern'}</button><button className="secondary" type="button" onClick={()=>setModal(modal==='edit'?'details':'')}>Abbrechen</button></div>
</form>}
</div>
</dialog>
{note&&<div className="toast" role="status"><Check/>{note}</div>}
</div>
}
