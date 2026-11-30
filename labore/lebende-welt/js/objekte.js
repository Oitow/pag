/* objekte.js – Körper: Masse, Auftrieb, Rollen, Strömung (Kugeln + Stämme als Kapseln), Kollision, Greifen/Werfen; rein, ohne GL und DOM
 * Vertrag: createObjekte({boden,oberflaeche,wasserstand,partikel,WORLD}) →
 *   {neu({x,y,z,r,holz}), neuStamm({x,y,z,yaw,laenge,r}), schritt(dt,sp), greife(sp)→'greifen'|'werfen'|null, hindernisse(max), leeren(), liste}
 *   sp = {x,y,z,face} (Spieler). Kapsel: o.kapsel, o.a (Achse, Einheitsvektor), o.L (Länge), o.r (Radius).
 * Herkunft: Kugeln aus labore/lebende-zone; Stamm/Kollision/Greifen Phase 4 „Partikel & Körper“ (docs/plaene/LEBENDE-WELT.md). */
const KS=5,PI=Math.PI; // Auftriebs-/Kontaktkugeln entlang der Stammachse
export function createObjekte({boden,oberflaeche,wasserstand,partikel=()=>{},WORLD,G=9.81}){
const objs=[];let halt=null;
const klemme=o=>{o.x=Math.max(.5,Math.min(WORLD-.5,o.x));o.z=Math.max(.5,Math.min(WORLD-.5,o.z))};
function neu({x,y,z,r,holz}){if(objs.length>=15)abwerfen(objs.shift());const m=(holz?600:2600)*4.18879*r**3;
 objs.push({x,y,z,vx:0,vy:0,vz:0,r,rho:holz?600:2600,m,holz,inW:false})}
function neuStamm({x,y,z,yaw=0,laenge=3,r=.25}){if(objs.length>=15)abwerfen(objs.shift());const m=600*PI*r*r*laenge;
 objs.push({kapsel:true,holz:true,x,y,z,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,a:[Math.cos(yaw),0,-Math.sin(yaw)],L:laenge,r,rho:600,m,I:m*(laenge*laenge/12+r*r/4),inW:false})}
const abwerfen=o=>{if(halt===o)halt=null};
/* Kugel: Auftrieb über Kappenvolumen, Strömung aus Oberflächengefälle */
function kugel(o,dt){const m=o.m,g=boden(o.x,o.z),wl=wasserstand(o.x,o.z);
 const hs=Math.max(0,Math.min(2*o.r,(wl>g+.01?wl:-1e9)-(o.y-o.r))),vs=PI*hs*hs*(3*o.r-hs)/3,fs=vs/(4.18879*o.r**3);
 o.vy+=(-G+1000*vs*G/m)*dt;
 if(fs>0){const e=.4,sx=(oberflaeche(o.x+e,o.z)-oberflaeche(o.x-e,o.z))/(2*e),sz=(oberflaeche(o.x,o.z+e)-oberflaeche(o.x,o.z-e))/(2*e);o.vx-=sx*G*.6*dt*fs;o.vz-=sz*G*.6*dt*fs;const k=Math.exp(-dt*2.5*fs);o.vx*=k;o.vy*=k;o.vz*=k}
 const inW=fs>.05;if(inW&&!o.inW&&o.vy<-1.5)for(let n=0,c=Math.min(80,-o.vy*o.r*40);n<c;n++)partikel(o.x,wl,o.z,1);o.inW=inW;
 o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;klemme(o);
 const g2=boden(o.x,o.z);if(o.y-o.r<g2){o.y=g2+o.r;if(o.vy<0)o.vy*=-.25;const e=.3,gx=(boden(o.x+e,o.z)-boden(o.x-e,o.z))/(2*e),gz=(boden(o.x,o.z+e)-boden(o.x,o.z-e))/(2*e);
  o.vx-=gx*G*.55*dt;o.vz-=gz*G*.55*dt;const f=Math.exp(-dt*(o.holz?3:1.6));o.vx*=f;o.vz*=f}}
/* Stamm: starrer Körper; je KS Kugeln entlang der Achse Auftrieb, Strömungs-Mitnahme und Bodenkontakt (Feder/Dämpfer) → Kräfte + Drehmoment */
function stamm(o,dt){const n=2,h=dt/n,{m,I,r,a}=o,q=m/KS;let fsM=0;
 for(let s=0;s<n;s++){let fx=0,fy=-G*m,fz=0,tx=0,ty=0,tz=0,kont=0;fsM=0;
  for(let i=0;i<KS;i++){const t=(i/(KS-1)-.5)*(o.L-2*r),rx=a[0]*t,ry=a[1]*t,rz=a[2]*t,px=o.x+rx,py=o.y+ry,pz=o.z+rz;
   const vx=o.vx+o.wy*rz-o.wz*ry,vy=o.vy+o.wz*rx-o.wx*rz,vz=o.vz+o.wx*ry-o.wy*rx;
   const g=boden(px,pz),wl=wasserstand(px,pz),x=Math.max(0,Math.min(1,((wl>g+.01?wl:-1e9)-(py-r))/(2*r))),fs=x*x*(3-2*x);let Fx=0,Fy=0,Fz=0;
   if(fs>0){fsM+=fs/KS;const e=.4,sx=(oberflaeche(px+e,pz)-oberflaeche(px-e,pz))/(2*e),sz=(oberflaeche(px,pz+e)-oberflaeche(px,pz-e))/(2*e),c=q*2.5*fs;
    Fy+=1000*PI*r*r*o.L/KS*fs*G;const dx=-sx*G*.6/2.5-vx,dy=-vy,dz=-sz*G*.6/2.5-vz,da=dx*a[0]+dy*a[1]+dz*a[2]; // quer zur Achse voller Widerstand, längs nur 40 %
    Fx+=c*(dx-a[0]*da*.6);Fy+=c*(dy-a[1]*da*.6);Fz+=c*(dz-a[2]*da*.6)}
   const pen=g+r-py;if(pen>0){kont++;Fy+=q*(500*pen-(vy<0?30:12)*vy);const e=.3,gx=(boden(px+e,pz)-boden(px-e,pz))/(2*e),gz=(boden(px,pz+e)-boden(px,pz-e))/(2*e);
    Fx+=q*(-gx*G*.55-5*vx);Fz+=q*(-gz*G*.55-5*vz)}
   fx+=Fx;fy+=Fy;fz+=Fz;tx+=ry*Fz-rz*Fy;ty+=rz*Fx-rx*Fz;tz+=rx*Fy-ry*Fx}
  o.vx+=fx/m*h;o.vy+=fy/m*h;o.vz+=fz/m*h;o.wx+=tx/I*h;o.wy+=ty/I*h;o.wz+=tz/I*h;
  const wa=o.wx*a[0]+o.wy*a[1]+o.wz*a[2];o.wx-=a[0]*wa;o.wy-=a[1]*wa;o.wz-=a[2]*wa; // Drehung um die eigene Achse ist unsichtbar
  const k=Math.exp(-h*(1+3*fsM+(kont?2:0)));o.wx*=k;o.wy*=k;o.wz*=k;
  o.x+=o.vx*h;o.y+=o.vy*h;o.z+=o.vz*h;{const b=[a[0],a[1],a[2]];a[0]+=(o.wy*b[2]-o.wz*b[1])*h;a[1]+=(o.wz*b[0]-o.wx*b[2])*h;a[2]+=(o.wx*b[1]-o.wy*b[0])*h}
  const l=Math.hypot(a[0],a[1],a[2]);a[0]/=l;a[1]/=l;a[2]/=l;klemme(o)}
 const inW=fsM>.05;if(inW&&!o.inW&&o.vy<-1.5)for(let k=0,c=Math.min(80,-o.vy*o.r*60);k<c;k++)partikel(o.x,wasserstand(o.x,o.z),o.z,1);o.inW=inW}
/* Segment (Kugel = Punkt) für Kollision */
function seg(o){if(!o.kapsel)return[o.x,o.y,o.z,o.x,o.y,o.z];const h=(o.L-2*o.r)/2,a=o.a;return[o.x-a[0]*h,o.y-a[1]*h,o.z-a[2]*h,o.x+a[0]*h,o.y+a[1]*h,o.z+a[2]*h]}
function nahe(s,t){const d1=[s[3]-s[0],s[4]-s[1],s[5]-s[2]],d2=[t[3]-t[0],t[4]-t[1],t[5]-t[2]],r=[s[0]-t[0],s[1]-t[1],s[2]-t[2]],
 dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),cl=v=>Math.max(0,Math.min(1,v));let u,w;
 if(a<1e-9&&e<1e-9){u=w=0}else if(a<1e-9){u=0;w=cl(f/e)}else{const c=dot(d1,r);if(e<1e-9){w=0;u=cl(-c/a)}else{const b=dot(d1,d2),dn=a*e-b*b;
  u=dn>1e-9?cl((b*f-c*e)/dn):0;w=(b*u+f)/e;if(w<0){w=0;u=cl(-c/a)}else if(w>1){w=1;u=cl((b-c)/a)}}}
 return[s[0]+d1[0]*u-t[0]-d2[0]*w,s[1]+d1[1]*u-t[1]-d2[1]*w,s[2]+d1[2]*u-t[2]-d2[2]*w]}
function kollision(){for(let it=0;it<3;it++)for(let i=0;i<objs.length;i++)for(let j=i+1;j<objs.length;j++){const p=objs[i],q=objs[j];if(p===halt||q===halt)continue;
 const d=nahe(seg(p),seg(q)),l=Math.hypot(d[0],d[1],d[2]),pen=p.r+q.r-l;if(pen<=0)continue;
 const nx=l>1e-6?d[0]/l:0,ny=l>1e-6?d[1]/l:1,nz=l>1e-6?d[2]/l:0,wp=1/p.m,wq=1/q.m,ws=wp+wq;
 p.x+=nx*pen*wp/ws;p.y+=ny*pen*wp/ws;p.z+=nz*pen*wp/ws;q.x-=nx*pen*wq/ws;q.y-=ny*pen*wq/ws;q.z-=nz*pen*wq/ws;
 const vn=(p.vx-q.vx)*nx+(p.vy-q.vy)*ny+(p.vz-q.vz)*nz;if(vn<0){const J=-(1.1)*vn/ws;p.vx+=nx*J*wp;p.vy+=ny*J*wp;p.vz+=nz*J*wp;q.vx-=nx*J*wq;q.vy-=ny*J*wq;q.vz-=nz*J*wq}}}
/* Greifen: nächstes Objekt in Reichweite tragen (vor der Brust), nochmal → werfen */
function greife(sp){if(halt){const o=halt,f=sp.face,sc=o.kapsel?.6:1;halt=null;o.vx=Math.sin(f)*7*sc+(o.hx||0)*.3;o.vz=Math.cos(f)*7*sc+(o.hz||0)*.3;o.vy=3.5*sc;return 'werfen'}
 let best=null,bd=2.2;for(const o of objs){const s=seg(o),d=nahe([sp.x,sp.y+.9,sp.z,sp.x,sp.y+.9,sp.z],s),l=Math.hypot(d[0],d[1],d[2])-o.r;if(l<bd){bd=l;best=o}}
 if(!best)return null;halt=best;best.hx=best.hz=0;best.vx=best.vy=best.vz=0;if(best.kapsel)best.wx=best.wy=best.wz=0;return 'greifen'}
function tragen(o,dt,sp){const f=sp.face,k=Math.min(1,dt*12),tx=sp.x+Math.sin(f)*(1.1+o.r),tz=sp.z+Math.cos(f)*(1.1+o.r),ty=sp.y+1+(o.kapsel?0:o.r*.5),ox=o.x,oz=o.z;
 o.x+=(tx-o.x)*k;o.y+=(ty-o.y)*k;o.z+=(tz-o.z)*k;o.hx=(o.x-ox)/Math.max(dt,1e-3);o.hz=(o.z-oz)/Math.max(dt,1e-3);o.vx=o.vy=o.vz=0;
 if(o.kapsel){o.a[0]=Math.cos(f);o.a[1]=0;o.a[2]=-Math.sin(f)}}
function schritt(dt,sp){for(const o of objs){if(o===halt){if(sp)tragen(o,dt,sp);continue}o.kapsel?stamm(o,dt):kugel(o,dt)}kollision()}
/* Hindernisliste für die Wasser-Physik: Kugeln je 1, Stämme je 2 Kugeln (max Einträge) */
function hindernisse(max=15){const l=[];for(const o of objs){const s=seg(o),n=o.kapsel?[[s[0],s[1],s[2]],[s[3],s[4],s[5]]]:[[o.x,o.y,o.z]];
 for(const p of n)if(l.length<max)l.push({x:p[0],z:p[2],r:o.r,kugel:1,y0:p[1]})}return l}
return{neu,neuStamm,schritt,greife,hindernisse,leeren(){objs.length=0;halt=null},liste:objs}}
