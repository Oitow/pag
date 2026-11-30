/* objekte.js – Körper: Masse, Auftrieb, Rollen, Strömung (Kugeln); rein, ohne GL und DOM
 * Vertrag: createObjekte({boden,oberflaeche,wasserstand,partikel,WORLD}) → {neu({x,y,z,r,holz}), schritt(dt), leeren(), liste}
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
export function createObjekte({boden,oberflaeche,wasserstand,partikel=()=>{},WORLD,G=9.81}){
const objs=[];
function neu({x,y,z,r,holz}){if(objs.length>=15)objs.shift();objs.push({x,y,z,vx:0,vy:0,vz:0,r,rho:holz?600:2600,holz,inW:false})}
function schritt(dt){for(const o of objs){const m=o.rho*4.18879*o.r**3,g=boden(o.x,o.z),wl=wasserstand(o.x,o.z);
  const hs=Math.max(0,Math.min(2*o.r,(wl>g+.01?wl:-1e9)-(o.y-o.r))),vs=Math.PI*hs*hs*(3*o.r-hs)/3,fs=vs/(4.18879*o.r**3);
  o.vy+=(-G+1000*vs*G/m)*dt;
  if(fs>0){const e=.4,sx=(oberflaeche(o.x+e,o.z)-oberflaeche(o.x-e,o.z))/(2*e),sz=(oberflaeche(o.x,o.z+e)-oberflaeche(o.x,o.z-e))/(2*e);o.vx-=sx*G*.6*dt*fs;o.vz-=sz*G*.6*dt*fs;const k=Math.exp(-dt*2.5*fs);o.vx*=k;o.vy*=k;o.vz*=k}
  const inW=fs>.05;if(inW&&!o.inW&&o.vy<-1.5)for(let n=0,c=Math.min(80,-o.vy*o.r*40);n<c;n++)partikel(o.x,wl,o.z,1);o.inW=inW;
  o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;o.x=Math.max(.5,Math.min(WORLD-.5,o.x));o.z=Math.max(.5,Math.min(WORLD-.5,o.z));
  const g2=boden(o.x,o.z);if(o.y-o.r<g2){o.y=g2+o.r;if(o.vy<0)o.vy*=-.25;const e=.3,gx=(boden(o.x+e,o.z)-boden(o.x-e,o.z))/(2*e),gz=(boden(o.x,o.z+e)-boden(o.x,o.z-e))/(2*e);
   o.vx-=gx*G*.55*dt;o.vz-=gz*G*.55*dt;const f=Math.exp(-dt*(o.holz?3:1.6));o.vx*=f;o.vz*=f}}}
return{neu,schritt,leeren(){objs.length=0},liste:objs}}
