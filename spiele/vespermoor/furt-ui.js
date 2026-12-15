const zeichen={
 tor:'M4 21V7l3-4 3 4v14m4 0V7l3-4 3 4v14M2 21h20M4 10h16M7 3v-2m10 2v-2',
 korn:'M5 22L19 3M8 17Q1 14 5 10Q9 12 8 17ZM11 13Q4 10 8 6Q12 8 11 13ZM9 17Q13 13 17 17Q12 21 9 17ZM12 13Q16 9 20 13Q15 17 12 13ZM14 9Q13 3 20 2Q21 8 14 9Z',
 band:'M12 21L3 12C-2 5 6 0 12 7C18 0 26 5 21 12ZM9 11L12 15 15 11',
 dorf:'M2 11L12 2 22 11M5 9V21H19V9M10 21V14H14V21M17 6V3H19V8',
 geweih:'M2 2L4 9 10 12 7 3M22 2L20 9 14 12 17 3M6 13L12 11 18 13 12 22ZM11 15H13',
 ruf:'M12 2L15 9 22 12 15 15 12 22 9 15 2 12 9 9ZM4 3V7M2 5H6M19 17V21M17 19H21',
 krone:'M3 6L8 10 12 3 16 10 21 6 19 17H5ZM6 21H18',
 pfeil:'M19 12H4M11 5L4 12 11 19'
}
export const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+zeichen[id]+'"/></svg>'
export const ui=`
<style>
:root{--gold:#ffda92;--saum:#bc9258;--dunkel:#171516;--blau:#9bf1e2;--unten:max(17px,env(safe-area-inset-bottom))}
#world{image-rendering:auto;cursor:grab}#world:active{cursor:grabbing}
#shade{background:linear-gradient(#100f18da,transparent 23%,transparent 62%,#1110169c 78%,#0f1015f5),radial-gradient(ellipse,transparent 50%,#08070b66)}
#kopf,#leiste,#text,#front,#fahnen{position:fixed;left:0;right:0;text-align:center;text-shadow:0 2px 6px #100808}
#kopf{display:flex;justify-content:space-between;align-items:flex-start;top:max(env(safe-area-inset-top),17px);padding:0 clamp(12px,3vw,44px)}
#kopf button,#kopf a{background:#13151dbd;padding:0 12px;min-height:43px;gap:6px;border-color:#ffc6778f}
#kopf button{font:16px Georgia}
#titel{position:absolute;left:50%;transform:translateX(-50%);width:max-content;max-width:65vw;pointer-events:none}
#titel h1{font:normal small-caps clamp(25px,3.8vw,42px)/1.15 Georgia}
#titel small{letter-spacing:.24em;font-size:10px}
#bestand{display:flex;align-items:center;gap:8px;line-height:1.6;font-size:18px}
#blick{position:fixed;right:max(12px,3vw);top:calc(65px + env(safe-area-inset-top));font:14px Georgia;min-height:38px;background:#11151bbb}
@media(max-width:720px){#blick{top:auto;bottom:calc(var(--unten) + 165px);font-size:13px}}
@media(max-height:560px){#blick{top:58px;bottom:auto}}
#bestand span{font:12px system-ui;color:#fff4d8}
#leiste{bottom:var(--unten);width:min(610px,96%);margin:auto}
#leiste button,#blatt button{margin:0;width:100%;padding:0 8px;min-height:54px;color:#ffe9c2;font:17px Georgia;border-radius:2px;background:linear-gradient(#312929f5,#131418f5)}
#leiste button:hover,#blatt button:hover,#leiste button.an,#blatt button.an{border-color:var(--gold);background:#244243}
#leiste button:disabled,#blatt button:disabled{opacity:.64;cursor:default}
#leiste span,#blatt span{display:block;color:#ecd3a8;font:12px system-ui;letter-spacing:0}
#leiste .haupt,#blatt .haupt{border-color:#ffcf80;color:#fff2c9;background:linear-gradient(#973d25,#582116);font:small-caps 21px Georgia;letter-spacing:.045em}
#leiste .haupt:hover,#blatt .haupt:hover{background:#a74827}
#bauten,#befehle,#wahl,#kurse{display:flex;gap:7px;margin:7px auto 0}
#bauten button{flex:1}
#bauten button.haupt{flex:1.35}
#leiste svg{width:26px;height:26px}
#info{font:14px/1.5 system-ui;color:#ffeaca;margin:3px 4px 11px;text-shadow:0 1px 5px #000,0 1px 8px #000}
#waechter{font:normal small-caps clamp(26px,3vw,34px)/1.13 Georgia;letter-spacing:.055em}
#text{top:21%;margin:auto;width:fit-content;max-width:96vw;padding:9px 16px;font:14px system-ui;background:#17151de8;border-bottom:1px solid var(--saum);pointer-events:none}
#front{top:calc(71px + env(safe-area-inset-top));width:min(410px,90%);margin:auto;font:14px system-ui}
#balken{margin:7px 0;display:flex;gap:3px}
#balken i{height:6px;flex:1;outline:1px solid #2a1b16;background:#251817}
#balken b{display:block;background:#64ddcf;height:100%}
#balken i+i b{background:#ff7251;float:right}
#fahnen{pointer-events:none;top:0}
#fahnen i{position:absolute;width:39px;height:6px;background:#1f1719;border:1px solid #ffdc8a;transform:translate(-50%,-50%)}
#fahnen b{display:block;height:100%}
#feld button{flex:1;min-height:49px}
#feld .haupt{width:min(80%,275px);margin:7px auto 0;min-height:46px;font-size:18px}
#feld .an span{color:var(--blau)}
#nebel{position:fixed;inset:0;background:#0d0a11a8;display:grid;place-items:center}
#blatt{width:min(430px,94vw);max-height:91dvh;overflow:auto;text-align:center;padding:24px 18px;border:1px solid #dcb376;background:linear-gradient(150deg,#2c2522,#101219);box-shadow:0 8px 45px #09090bba,inset 0 0 0 5px #141318}
#blatt,#blatt *{touch-action:pan-y}
#blatt p{font:14px/1.5 system-ui;color:#ecdecc;margin:13px 0}
#blatt h2{margin-top:5px;font:small-caps 30px Georgia}
#blatt button{margin-top:8px;font-size:16px}
#blatt select{color:var(--gold);font:18px Georgia;background:#16151a;padding:10px;width:100%;border:1px solid #b39364;margin-top:13px}
#blatt .zurueck{background:transparent;border:0;box-shadow:none;min-height:42px}
@media(max-width:720px){
 #titel{top:51px;max-width:100vw}
 #kopf a{font-size:14px}#kopf a svg{width:18px}
 #bestand{font-size:16px}#leiste button{font-size:16px;padding:0 4px}
 #leiste .haupt{font-size:18px}
 #bauten button{flex-direction:column;gap:3px;min-height:81px}
 #bauten button.haupt{flex:1.17}
 #info{font-size:12px;margin:5px 0 7px}
 #front{top:calc(122px + env(safe-area-inset-top))}
 #text{top:24%}
 #leiste svg{width:21px;height:21px}
}
@media(max-height:560px){
 #kopf{top:7px}#titel{top:0;max-width:50vw}#titel h1{font-size:22px}
 #kopf a{font-size:0;gap:0}#bestand span{display:none}
 #leiste{bottom:6px}#leiste button,#bauten button,#feld button,#feld .haupt{min-height:40px;font-size:15px;flex-direction:row}
 #waechter{font-size:20px}#info{font-size:11px;margin:2px 0}
 #front{top:51px}#text{top:25%}#feld{display:flex;gap:6px;align-items:end}#befehle{flex:3}#feld .haupt{flex:1}
}
</style>
<canvas id="world"></canvas><div id="shade"></div>
<div id="kopf">
<a href="?" aria-label="Zur Expedition">${icon('pfeil')} Expedition</a>
<div id="titel"><small id="untertitel">Vespermoor · Dorf</small><h1>Bernsteinfurt</h1></div>
<div id="bestand">${icon('korn')}<b id="vorrat"></b><span id="ertrag"></span></div>
<button id="pause" hidden>Pause</button>
</div>
<button id="blick">Dorf ansehen</button>
<div id="front" hidden><div id="balken"><i><b></b></i><i><b></b></i></div><div id="truppen"></div></div>
<div id="fahnen"></div>
<div id="leiste">
<div id="waechter"></div><div id="info"></div>
<div id="bauten">
<button id="schule">${icon('band')}<div>Wächter<span>Erziehen</span></div></button>
<button id="bau">${icon('dorf')}<div>Dorf<span id="preis"></span></div></button>
<button class="haupt" id="starten">${icon('tor')}<div>Schlacht<span id="gegner"></span></div></button>
</div>
<div id="feld" hidden><div id="befehle"></div><button id="wunder" class="haupt"></button></div>
</div>
<div id="text" role="status" hidden></div>
<div id="nebel" hidden><div id="blatt" role="dialog" aria-modal="true"></div></div>
<div id="loading">Die Bernsteinfurt erwacht …</div>`
