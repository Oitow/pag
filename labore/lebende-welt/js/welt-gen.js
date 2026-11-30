/* welt-gen.js – Seed → Tal (Erosion, Teich, Becken, Dünen, Bäume); rein, ohne GL und DOM
 * Vertrag: erzeugeWelt({seed,N,CS}) → {A, RA, M, baeume, spawn, quelle, rng}; A = (Fels,lose Schicht,Wasser,Nässe) je Zelle, M = (Material-ID,Zusammenhalt), baeume = [x,y,z,Größe,tot,h1,h2]
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
import {MATERIAL,SAND,ERDE,KIES} from './material.js'; // Material
export function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const cxU=u=>32+7*Math.sin(u*.085)+3*Math.sin(u*.21+1);   // Flussmitte in Einheiten (0..64)
const NC=128;
export function erzeugeWelt({seed,N,CS}){
const WORLD=N*CS,SC=WORLD/64;
const rng=mulberry(seed);
function hsh(x,z){const s=Math.sin(x*127.1+z*311.7+seed*.001)*43758.5453;return s-Math.floor(s)}
function vn(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz),a=hsh(ix,iz),b=hsh(ix+1,iz),c=hsh(ix,iz+1),d=hsh(ix+1,iz+1);return a+(b-a)*ux+(c-a)*uz+(a-b-c+d)*ux*uz}
function fbm(x,z,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vn(x*f,z*f);f*=2.03;a*=.5}return s}
function erode(R){for(let k=0;k<24000;k++){let x=rng()*(NC-3)+1,z=rng()*(NC-3)+1,dx=0,dz=0,v=1,w=1,s=0;
 for(let l=0;l<45;l++){const ix=x|0,iz=z|0,fx=x-ix,fz=z-iz,i=iz*NC+ix,h00=R[i],h10=R[i+1],h01=R[i+NC],h11=R[i+NC+1];
  const gx=(h10-h00)*(1-fz)+(h11-h01)*fz,gz=(h01-h00)*(1-fx)+(h11-h10)*fx,h=h00*(1-fx)*(1-fz)+h10*fx*(1-fz)+h01*(1-fx)*fz+h11*fx*fz;
  dx=dx*.1-gx*.9;dz=dz*.1-gz*.9;const L=Math.hypot(dx,dz);if(L<1e-6)break;dx/=L;dz/=L;const nx=x+dx,nz=z+dz;if(nx<1||nz<1||nx>NC-2||nz>NC-2)break;
  const jx=nx|0,jz=nz|0,qx=nx-jx,qz=nz-jz,j=jz*NC+jx,nh=R[j]*(1-qx)*(1-qz)+R[j+1]*qx*(1-qz)+R[j+NC]*(1-qx)*qz+R[j+NC+1]*qx*qz,dh=nh-h,cap=Math.max(-dh,.01)*v*w*3;
  let a;if(dh>0||s>cap){a=dh>0?Math.min(dh,s):(s-cap)*.3;s-=a}else{a=-Math.min((cap-s)*.3,-dh);s-=a}
  R[i]+=a*(1-fx)*(1-fz);R[i+1]+=a*fx*(1-fz);R[i+NC]+=a*(1-fx)*fz;R[i+NC+1]+=a*fx*fz;v=Math.sqrt(Math.max(0,v*v-dh*2));w*=.985;x=nx;z=nz}}}
 const Rc=new Float32Array(NC*NC);
 for(let z=0;z<NC;z++)for(let x=0;x<NC;x++){const u=x*.5,w=z*.5,dx=Math.abs(u-cxU(w)),ridge=1-Math.abs(fbm(u*.045,w*.045,4)*2-1);
  Rc[z*NC+x]=1.5+(64-w)*.07+.011*dx*dx+ridge*5*sm(5,22,dx)+fbm(u*.18,w*.18,3)*.7}
 erode(Rc);
 const A=new Float32Array(N*N*4),M=new Float32Array(N*N*4);const RA=new Float32Array(N*N*2);
 const bil=(u,w)=>{const x=Math.min(NC-1.001,u*2),z=Math.min(NC-1.001,w*2),ix=x|0,iz=z|0,fx=x-ix,fz=z-iz,i=iz*NC+ix;return Rc[i]*(1-fx)*(1-fz)+Rc[i+1]*fx*(1-fz)+Rc[i+NC]*(1-fx)*fz+Rc[i+NC+1]*fx*fz};
 const pond=[cxU(34)*SC,34*SC,5.5*SC],bas=[(cxU(47)+4.6)*SC,47*SC,1.7];
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){const wx=x*CS,wz=z*CS,u=wx/SC,w=wz/SC,i=z*N+x;
  let R=bil(u,w)*SC+fbm(wx*.9,wz*.9,3)*.14-.07;
  const qp=Math.hypot(wx-pond[0],wz-pond[1])/pond[2];if(qp<1)R-=1.5*sm(1,0,qp);
  const qb=Math.hypot(wx-bas[0],wz-bas[1])/bas[2];if(qb<1){R-=1.1*sm(1,.75,qb);RA[i*2+1]=1}
  const d1x=u-(cxU(20)+11),d1z=w-20,d2x=u-(cxU(53)-10),d2z=w-53,dx=u-cxU(w);
  const dune=3.6*Math.exp(-(d1x*d1x/22+d1z*d1z/70))+2.2*Math.exp(-(d2x*d2x/14+d2z*d2z/30));
  let S=dune+(Math.abs(dx)<3.2?.22:0);
  if(Math.hypot(wx-bas[0],wz-bas[1])<2.4)S=0;
  A[i*4]=R;A[i*4+1]=S;RA[i*2]=rng();
  M[i*4]=dune>.08?SAND:S>0?KIES:SAND;M[i*4+1]=MATERIAL[M[i*4]].zusammenhalt;/* Material: Dünen Sand, Flussbett Kies */}
 const fill=(cx,cz,r,off)=>{let mn=1e9;const cells=[];for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x,q=Math.hypot(x*CS-cx,z*CS-cz);
  if(q<r)cells.push(i);else if(q<r+CS*2)mn=Math.min(mn,A[i*4]+A[i*4+1])}for(const i of cells){const w=Math.max(0,mn-off-A[i*4]-A[i*4+1]);A[i*4+2]=w;A[i*4+3]=w>0?1:0}};
 fill(pond[0],pond[1],pond[2],.03);fill(bas[0],bas[1],1.6,.32);
 const quelle=[cxU(1)*SC/CS,1/CS*2];
 const baeume=[];let tries=0;const tc=Math.round(75*SC*SC);
 while(baeume.length<tc&&tries++<tc*60){const x=4+rng()*(N-9)|0,z=4+rng()*(N-9)|0,i=z*N+x,wx=x*CS,wz=z*CS,R=A[i*4];
  const sl=Math.abs(A[(i+2)*4]-A[(i-2)*4])+Math.abs(A[(i+2*N)*4]-A[(i-2*N)*4]);
  if(sl<.55&&A[i*4+1]<.03&&A[i*4+2]<.01&&Math.abs(wx/SC-cxU(wz/SC))>5&&!RA[i*2+1]&&Math.hypot(wx-bas[0],wz-bas[1])>4)baeume.push([wx,R-.15,wz,.75+rng()*.6,rng()<.25?1:0,hsh(wx,wz),hsh(wz,wx)])}
 // Material: Hänge bekommen eine dünne Erdschicht, Teichufer Kies (nach den Bäumen, damit deren Platzwahl gleich bleibt)
 for(let z=2;z<N-2;z++)for(let x=2;x<N-2;x++){const i=z*N+x,wx=x*CS,wz=z*CS;if(A[i*4+1]>.03||A[i*4+2]>.01||RA[i*2+1])continue;
  const sl=Math.abs(A[(i+2)*4]-A[(i-2)*4])+Math.abs(A[(i+2*N)*4]-A[(i-2*N)*4]),qp=Math.hypot(wx-pond[0],wz-pond[1])/pond[2];
  if(qp>=1&&qp<1.3){A[i*4+1]=.08;M[i*4]=KIES;M[i*4+1]=0}
  else if(sl>.18&&Math.abs(wx/SC-cxU(wz/SC))>4){A[i*4+1]=.05+.08*hsh(wx*3,wz*3);M[i*4]=ERDE;M[i*4+1]=1}}
 const spawn=[bas[0]-2.4,bas[1]+.5];return{A,RA,M,baeume,spawn,quelle,rng};
}
