/* spieler-hoehle.js – wie ../../js/spieler.js, aber mit Schichten: boden(x,z,y)/wasserstand(x,z,y) fragen in Fußhöhe,
 * decke(x,z,y) = Deckenunterkante über dem Spieler (Infinity = frei): Kopf stößt an, zu niedrige Gänge sperren.
 * Vertrag: createSpieler({boden,decke,zelle,wasserstand,zufall,partikel,WORLD}) → {schritt(dt,ein), pos, beginne(x,z), lande(), koerper}
 * Herkunft: lokale Kopie von labore/lebende-welt/js/spieler.js (Phase 7, Unterlabor hoehlen). Wunsch an den Kern: optionale y-/decke-Option. */
export function createSpieler({boden,decke=()=>Infinity,zelle,wasserstand,zufall,partikel,WORLD,G=9.81}){
let px=0,pz=0,py=0,vx=0,vz=0,vy=0,face=0,onG=false,moving=0,trod=0,lastG=0,lastW=0,pl=[0,0,0,0],dist=0,fm=0,foot=[0,0,0,0];
const koerper={r:.45,hoehe:1.7};
function schritt(dt,ein){
 let ix=ein.mx+((ein.keys.KeyD||ein.keys.ArrowRight)?1:0)-((ein.keys.KeyA||ein.keys.ArrowLeft)?1:0),iz=ein.mz+((ein.keys.KeyW||ein.keys.ArrowUp)?1:0)-((ein.keys.KeyS||ein.keys.ArrowDown)?1:0);const il=Math.hypot(ix,iz);if(il>1){ix/=il;iz/=il}
 const fx=-Math.sin(ein.yaw),fz=-Math.cos(ein.yaw),rx=Math.cos(ein.yaw),rz=-Math.sin(ein.yaw),g0=boden(px,pz,py),depth=wasserstand(px,pz,py)-g0,ce=zelle(px,pz),sand=ce?ce[1]:0;
 let sp=4.2;if(depth>.25)sp*=Math.max(.35,1-depth*.5);if(sand>.1)sp*=.8;
 const k=Math.min(1,dt*10);vx+=((fx*iz+rx*ix)*sp-vx)*k;vz+=((fz*iz+rz*ix)*sp-vz)*k;
 const e=.3,gx=(boden(px+e,pz,py)-boden(px-e,pz,py))/(2*e),gz=(boden(px,pz+e,py)-boden(px,pz-e,py))/(2*e),sl=Math.hypot(gx,gz);
 if(onG&&sand>.08&&sl>.62){vx-=gx*3*dt*sl;vz-=gz*3*dt*sl}
 let nx=Math.max(1,Math.min(WORLD-1,px+vx*dt)),nz=Math.max(1,Math.min(WORLD-1,pz+vz*dt));const step=Math.hypot(nx-px,nz-pz);
 if(step>1e-4&&((onG&&sand<.08&&(boden(nx,nz,py)-g0)/step>1.35)||decke(nx,nz,py+.3)-Math.max(py,boden(nx,nz,py))<koerper.hoehe)){nx=px;nz=pz;vx*=.2;vz*=.2}px=nx;pz=nz;
 const g=boden(px,pz,py),wl=wasserstand(px,pz,py),dk=decke(px,pz,py+.3);lastG=g;lastW=wl-g;
 if((ein.jump||ein.keys.Space)&&onG){vy=5.2;onG=false}vy-=G*dt;py+=vy*dt;if(py+koerper.hoehe>dk){py=dk-koerper.hoehe;if(vy>0)vy=0}   // Kopf stößt an die Decke
 const fl=wl-g>1.35?Math.max(g,wl-1.35):g;if(py<=fl){py=fl;vy=Math.max(0,vy);onG=true}else if(py>fl+.05)onG=false;
 moving=Math.hypot(vx,vz);if(moving>.3)face=Math.atan2(vx,vz);
 pl=[px,py,pz,1];dist=onG?1:0;
 if(onG&&moving>.4&&sand>.015){const ci=[Math.round(px/CS),Math.round(pz/CS)],bi=[Math.round((px-vx/moving*CS*1.5)/CS),Math.round((pz-vz/moving*CS*1.5)/CS)];
  fm=.06*dt*moving;foot=[ci[0],ci[1],bi[0],bi[1]];trod+=Math.min(sand,fm)*CS*CS;if(zufall()<.6)partikel(px,g,pz,0)}
 if(depth>.12&&moving>.8&&zufall()<.7)partikel(px+vx*.12,wl,pz+vz*.12,1);
 }
const pos={get x(){return px},get y(){return py},get z(){return pz},get face(){return face},get onG(){return onG},get moving(){return moving},get trod(){return trod},
 get lastG(){return lastG},get lastW(){return lastW},get pl(){return pl},get dist(){return dist},get foot(){return foot},get fm(){return fm},set fm(v){fm=v}};
/* Start: Position setzen (Physik-Vorlauf folgt), danach lande() */
function beginne(x,z){px=x;pz=z;pl=[px,-99,pz,0]}
function lande(){py=lastG=boden(px,pz,-1e9);vx=vz=vy=0}   // unterste Schicht: Start in der Höhle steht auf dem Höhlenboden
return{schritt,pos,beginne,lande,koerper}}
