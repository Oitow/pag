/* welt-hoehle.js – Start-Szene Phase 7: Hang mit natürlicher Höhle (Gang ~3 m, Kammer mit Quelle) + Felsbrücke über einen Bach
 * Vertrag: erzeugeHoehlenWelt({seed,N,CS}) → {A, D, RA, baeume, spawn, quelle, quelle2, orte, rng}; rein, ohne GL und DOM
 * A = (Fels, Sand, Wasser, Nässe) = Boden-Schicht; D = (Deckenunterkante, Deckendicke, Decken-Sand, Stützabstand), siehe stabil.js.
 * Bach fließt Richtung +z (Abfluss am Rand z=max wie in sim-wasser.js). Alle Maße in Metern. */
import {mulberry} from '../../js/welt-gen.js';
import {stuetzAbstaende,bricht} from './stabil.js';
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};

export function erzeugeHoehlenWelt({seed=1,N=256,CS=.25}={}){
const rng=mulberry(seed),W=N*CS,k=W/64;   // k: Szene ist für 64 m gebaut, skaliert mit
function hsh(x,z){const s=Math.sin(x*127.1+z*311.7+seed*.001)*43758.5453;return s-Math.floor(s)}
function vn(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz),a=hsh(ix,iz),b=hsh(ix+1,iz),c=hsh(ix,iz+1),d=hsh(ix+1,iz+1);return a+(b-a)*ux+(c-a)*uz+(a-b-c+d)*ux*uz}
const xs=z=>(14+2.5*Math.sin(z/k*.09))*k;                       // Bachmitte
const zc=x=>(22+2.5*Math.sin((x/k-36)*.16))*k;                   // Höhlengang-Mitte
const kam=[52*k,zc(52*k),4.2],zb=34*k;                           // Kammer (x,z,Radius), Brücken-z
const basis=(x,z)=>3.2-.03*z/k+.07*Math.min(Math.abs(x-xs(z)),18)+(vn(x*.35,z*.35)-.5)*.25;
const huegel=(x,z)=>9*sm(31*k,45*k,x)*(.85+.3*vn(x*.12,z*.12));
const A=new Float32Array(N*N*4),D=new Float32Array(N*N*4),RA=new Float32Array(N*N*2);
for(let iz=0;iz<N;iz++)for(let ix=0;ix<N;ix++){const x=ix*CS,z=iz*CS,i=iz*N+ix,dx=Math.abs(x-xs(z));
 let R=basis(x,z);if(dx<1.4)R-=.9*(1-(dx/1.4)**2);                  // Bachbett
 const oben=basis(x,z)+huegel(x,z);R=Math.max(R,oben);
 // Felsrippe quer über das Tal; der Bach hat einen Bogen durchgespült
 const db=Math.abs(z-zb),dr=Math.abs(x-xs(zb));let decke=null;
 if(db<1.3&&dr<6.5){const rt=basis(xs(zb),zb)+3.3*(1-sm(4.5,6.5,dr))*(1-.15*(db/1.3)**2);
  if(dr<1.9){const u=basis(xs(zb),zb)+1.5+.55*(1-(dr/1.9)**2);if(rt-u>.9)decke=[u,rt-u]}else R=Math.max(R,rt);RA[i*2+1]=1}
 // Höhle: Graben am Hangfuß, dann Gang unter dem Hügel, am Ende eine Kammer
 const dk=Math.hypot(x-kam[0],z-kam[1]),hw=(1.5+.3*(vn(x*.5,3.3)-.5))*Math.max(.6,k);
 if((x>=30*k&&x<=kam[0]&&Math.abs(z-zc(x))<hw)||dk<kam[2]){const f=basis(x,z)-.15+(vn(x*2,z*2)-.5)*.08;
  const h=dk<kam[2]?3+1.2*(1-(dk/kam[2])**2):3+.3*(vn(x*.7,z*.7)-.5),u=f+h;
  if(oben-u>.9){R=f;decke=[u,oben-u]}else if(oben>f)R=f;RA[i*2+1]=1}
 A[i*4]=R;if(decke){D[i*4]=decke[0];D[i*4+1]=decke[1]}
 if(dx<1.4&&!(R>basis(x,z)))A[i*4+2]=Math.max(0,basis(x,z)-.5-R);   // Bach vorfüllen
 A[i*4+3]=A[i*4+2]>0?1:0;RA[i*2]=rng()}
// Stützabstand; was schon am Start nicht hält, wird massiver Fels (Start soll stabil sein)
let w=stuetzAbstaende(D,A,N,CS);
for(let i=0;i<N*N;i++)if(D[i*4+1]>0&&bricht(D[i*4+1],D[i*4+2],w[i])){A[i*4]=D[i*4]+D[i*4+1];D.fill(0,i*4,i*4+4)}
w=stuetzAbstaende(D,A,N,CS);for(let i=0;i<N*N;i++)D[i*4+3]=D[i*4+1]>0?w[i]:0;
const baeume=[];for(let t=0;baeume.length<Math.round(26*k*k)&&t<4000;t++){const x=(3+rng()*27)*k,z=(3+rng()*58)*k,ix=x/CS|0,iz=z/CS|0,i=iz*N+ix;
 if(Math.abs(x-xs(z))>3.2*k&&Math.abs(z-zb)>3*k&&Math.abs(z-zc(x))>4*k&&!D[i*4+1])baeume.push([x,A[i*4]-.15,z,.75+rng()*.6,rng()<.2?1:0,hsh(x,z),hsh(z,x)])}
const quelle=[xs(1*k)/CS,1*k/CS],quelle2=[kam[0]/CS,kam[1]/CS];
const Y=-Math.PI/2,orte={eingang:[25*k,zc(30*k),Y,.3],hoehle:[41*k,zc(41*k),Y,.2],kammer:[48*k,zc(48*k),Y,.25],bruecke:[xs(zb+6*k)+1.6*k,zb+6*k,-.25,.12]};
return{A,D,RA,baeume,spawn:orte.eingang,quelle,quelle2,orte,rng,zc,xs,zb,kam}}
