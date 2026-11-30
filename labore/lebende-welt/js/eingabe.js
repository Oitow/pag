/* eingabe.js – Joystick, Kamera (Wischen), Tastatur, Malen, Sprungknopf; nur DOM, keine Physik
 * Vertrag: createEingabe(canvas,{werkzeug(),objekt(cx,cy)}) → Zustandsobjekt {mx,mz,yaw,pitch,keys,jump,paint,dispose}
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“). */
export function createEingabe(cv,{werkzeug,objekt}){
const E={mx:0,mz:0,yaw:0,pitch:.38,keys:{},jump:0,paint:{id:null,x:0,y:0}};
const keys=E.keys,paint=E.paint,joy={id:null,ox:0,oy:0},lk={id:null,x:0,y:0},jB=document.getElementById('joyB'),jK=document.getElementById('joyK');
const kd=e=>keys[e.code]=1,ku=e=>keys[e.code]=0;addEventListener('keydown',kd);addEventListener('keyup',ku);
cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);
 if(e.clientX<innerWidth*.45&&joy.id===null&&e.pointerType!=='mouse'){joy.id=e.pointerId;joy.ox=e.clientX;joy.oy=e.clientY;jB.style.display=jK.style.display='block';jB.style.left=jK.style.left=e.clientX+'px';jB.style.top=jK.style.top=e.clientY+'px'}
 else if(werkzeug()!=='schauen'&&paint.id===null){paint.id=e.pointerId;paint.x=e.clientX;paint.y=e.clientY;if(werkzeug()==='stein'||werkzeug()==='holz')objekt(e.clientX,e.clientY)}
 else if(lk.id===null){lk.id=e.pointerId;lk.x=e.clientX;lk.y=e.clientY}});
cv.addEventListener('pointermove',e=>{if(e.pointerId===joy.id){let dx=e.clientX-joy.ox,dy=e.clientY-joy.oy;const l=Math.hypot(dx,dy),c=Math.min(l,50);if(l>0){dx*=c/l;dy*=c/l}E.mx=dx/50;E.mz=-dy/50;jK.style.left=joy.ox+dx+'px';jK.style.top=joy.oy+dy+'px'}
 else if(e.pointerId===paint.id){paint.x=e.clientX;paint.y=e.clientY}
 else if(e.pointerId===lk.id){E.yaw-=(e.clientX-lk.x)*.006;E.pitch=Math.max(-.15,Math.min(1.25,E.pitch+(e.clientY-lk.y)*.004));lk.x=e.clientX;lk.y=e.clientY}});
const up=e=>{if(e.pointerId===joy.id){joy.id=null;E.mx=E.mz=0;jB.style.display=jK.style.display='none'}if(e.pointerId===lk.id)lk.id=null;if(e.pointerId===paint.id)paint.id=null};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
const b=document.getElementById('bJump');b.addEventListener('pointerdown',e=>{e.preventDefault();E.jump=1;b.classList.add('on')});
const off=()=>{E.jump=0;b.classList.remove('on')};b.addEventListener('pointerup',off);b.addEventListener('pointercancel',off);b.addEventListener('pointerleave',off);
E.dispose=()=>{removeEventListener('keydown',kd);removeEventListener('keyup',ku)};
return E}
