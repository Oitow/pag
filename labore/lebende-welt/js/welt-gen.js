/* welt-gen.js – Seed → Tal (Erosion, Teich, Becken, Dünen, Bäume) und Welt 2 × 2 km; rein, ohne GL und DOM
 * Vertrag: erzeugeWelt({seed,N,CS}) → {A, RA, M, baeume, spawn, quelle, rng}; A = (Fels,lose Schicht,Wasser,Nässe) je Zelle, M = (Material-ID,Zusammenhalt,0,0), baeume = [x,y,z,Größe,tot,h1,h2]
 *          createGrosseWelt({seed,N,CS}) → {WELT, NG, hoehe(x,z), saat(x,z,o,k,fein), saatM(x,z,o,k,fein), zone(ox,oz), zoneM(ox,oz), raZone(ox,oz,out), ht, baeume, spawn, orte, quelle, ursprung, rng}
 *          (x,z in Metern; ox,oz = Zonen-Ursprung in Zellen; ht = 512²×4 (Boden,lose Schicht,Wasser,Material-ID) für das ferne Gelände)
 *          materialRegel(S,duene,ufer,hang) → Material-ID der Startwelt (Dünen Sand, Hänge Erde, Flussbett/Ufer Kies, sonst Sand)
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
import {MATERIAL,SAND,ERDE,KIES} from './material.js'; // Material
export function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const cxU=u=>32+7*Math.sin(u*.085)+3*Math.sin(u*.21+1);   // Flussmitte in Einheiten (0..64)
const NC=128;
/* Material der Startwelt (gleiche Regel fürs Tal und für neue Kacheln der großen Welt) */
export function materialRegel(S,duene,ufer,hang){return duene>.08?SAND:hang?ERDE:(ufer||S>0)?KIES:SAND}
/* Tropfen-Erosion auf einem n×n-Gitter (Höhen etwa in Einheiten wie beim Tal, Steigung je Zelle ~0.1–0.5) */
function erodiere(R,n,anzahl,rng){for(let k=0;k<anzahl;k++){let x=rng()*(n-3)+1,z=rng()*(n-3)+1,dx=0,dz=0,v=1,w=1,s=0;
 for(let l=0;l<45;l++){const ix=x|0,iz=z|0,fx=x-ix,fz=z-iz,i=iz*n+ix,h00=R[i],h10=R[i+1],h01=R[i+n],h11=R[i+n+1];
  const gx=(h10-h00)*(1-fz)+(h11-h01)*fz,gz=(h01-h00)*(1-fx)+(h11-h10)*fx,h=h00*(1-fx)*(1-fz)+h10*fx*(1-fz)+h01*(1-fx)*fz+h11*fx*fz;
  dx=dx*.1-gx*.9;dz=dz*.1-gz*.9;const L=Math.hypot(dx,dz);if(L<1e-6)break;dx/=L;dz/=L;const nx=x+dx,nz=z+dz;if(nx<1||nz<1||nx>n-2||nz>n-2)break;
  const jx=nx|0,jz=nz|0,qx=nx-jx,qz=nz-jz,j=jz*n+jx,nh=R[j]*(1-qx)*(1-qz)+R[j+1]*qx*(1-qz)+R[j+n]*(1-qx)*qz+R[j+n+1]*qx*qz,dh=nh-h,cap=Math.max(-dh,.01)*v*w*3;
  let a;if(dh>0||s>cap){a=dh>0?Math.min(dh,s):(s-cap)*.3;s-=a}else{a=-Math.min((cap-s)*.3,-dh);s-=a}
  R[i]+=a*(1-fx)*(1-fz);R[i+1]+=a*fx*(1-fz);R[i+n]+=a*(1-fx)*fz;R[i+n+1]+=a*fx*fz;v=Math.sqrt(Math.max(0,v*v-dh*2));w*=.985;x=nx;z=nz}}}
export function erzeugeWelt({seed,N,CS}){
const WORLD=N*CS,SC=WORLD/64;
const rng=mulberry(seed);
function hsh(x,z){const s=Math.sin(x*127.1+z*311.7+seed*.001)*43758.5453;return s-Math.floor(s)}
function vn(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz),a=hsh(ix,iz),b=hsh(ix+1,iz),c=hsh(ix,iz+1),d=hsh(ix+1,iz+1);return a+(b-a)*ux+(c-a)*uz+(a-b-c+d)*ux*uz}
function fbm(x,z,o){let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vn(x*f,z*f);f*=2.03;a*=.5}return s}
 const Rc=new Float32Array(NC*NC);
 for(let z=0;z<NC;z++)for(let x=0;x<NC;x++){const u=x*.5,w=z*.5,dx=Math.abs(u-cxU(w)),ridge=1-Math.abs(fbm(u*.045,w*.045,4)*2-1);
  Rc[z*NC+x]=1.5+(64-w)*.07+.011*dx*dx+ridge*5*sm(5,22,dx)+fbm(u*.18,w*.18,3)*.7}
 erodiere(Rc,NC,24000,rng);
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
  M[i*4]=materialRegel(S,dune,false,false);M[i*4+1]=MATERIAL[M[i*4]].zusammenhalt;/* Material: Dünen Sand, Flussbett Kies */}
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
  if(qp>=1&&qp<1.3){A[i*4+1]=.08;M[i*4]=materialRegel(.08,0,true,false);M[i*4+1]=0}
  else if(sl>.18&&Math.abs(wx/SC-cxU(wz/SC))>4){A[i*4+1]=.05+.08*hsh(wx*3,wz*3);M[i*4]=materialRegel(A[i*4+1],0,false,true);M[i*4+1]=1}}
 const spawn=[bas[0]-2.4,bas[1]+.5];return{A,RA,M,baeume,spawn,quelle,rng};
}

/* ===== Phase 5 „Größe“: Welt 2 × 2 km. Grobes Weltgedächtnis 512² (4 m) mit Erosion einmalig beim Start,
 * dann bilinear + Flussbett + feines Rauschen. Das alte Tal liegt in der Weltmitte und wird an den Rändern eingeblendet. */
export const WELT=2048,NG=512;
function rauschen(seed){
 const hs=(x,z)=>{let h=Math.imul(x|0,0x27d4eb2d)^Math.imul(z|0,0x165667b1)^seed;h=Math.imul(h^h>>>15,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);return((h^h>>>16)>>>0)/4294967296};
 const vn=(x,z)=>{const ix=Math.floor(x),iz=Math.floor(z),fx=x-ix,fz=z-iz,ux=fx*fx*(3-2*fx),uz=fz*fz*(3-2*fz),a=hs(ix,iz),b=hs(ix+1,iz),c=hs(ix,iz+1),d=hs(ix+1,iz+1);return a+(b-a)*ux+(c-a)*uz+(a-b-c+d)*ux*uz};
 const fbm=(x,z,o)=>{let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*vn(x*f,z*f);f*=2.03;a*=.5}return s};return{hs,fbm}}
export function createGrosseWelt({seed,N,CS,tropfen=70000}){
 const tal=erzeugeWelt({seed,N,CS}),V=N*CS,SC=V/64,VX=WELT/2-V/2,VZ=VX,VC=Math.round(VX/CS),GC=WELT/NG,tA=tal.A;
 const {hs,fbm}=rauschen(Math.imul(seed|0,7919)+13);
 const bett=z=>{const t=z-WELT/2;return 38-.03*t-6*Math.tanh(t/150)};             // Flussbett: am Tal 7 % Gefälle wie dort, weiter weg flacher
 const maeander=z=>{const t=z-WELT/2;return sm(40,220,Math.abs(t))*(90*Math.sin(t*.0035)+35*Math.sin(t*.009))};
 const flussX=z=>VX+cxU((z-VZ)/SC)*SC+maeander(z);
 const prof=d=>16*(1-Math.exp(-.011*d*d/16));                                      // Talquerschnitt wie das alte Tal, weiter außen flach
 let tb=0;for(let w=8;w<56;w++)tb+=tA[(Math.round(w*SC/CS)*N+Math.round(cxU(w)*SC/CS))*4];
 const offV=bett(VZ+32*SC)-tb/48;                                                    // Tal-Höhe an das große Flussbett anpassen
 const Hc=new Float32Array(NG*NG);
 for(let j=0;j<NG;j++){const z=(j+.5)*GC,cx=flussX(z),b=bett(z);for(let i=0;i<NG;i++){const x=(i+.5)*GC,d=Math.abs(x-cx),r=1-Math.abs(fbm(x/420+11,z/420+5,5)*2-1);
  Hc[j*NG+i]=(b+prof(d)+fbm(x/150,z/150,4)*14*sm(6,50,d)+(fbm(x/700+3,z/700+7,3)-.47)*40*sm(30,250,d)+r*r*120*sm(60,380,d))/8}}
 erodiere(Hc,NG,tropfen,mulberry(seed^0x5bd1e995));for(let i=0;i<Hc.length;i++)Hc[i]*=8;   // Erosion in Tal-Einheiten (1/8 m)
 function grob(x,z){const gx=Math.min(NG-1.001,Math.max(0,x/GC-.5)),gz=Math.min(NG-1.001,Math.max(0,z/GC-.5)),ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz,i=iz*NG+ix;
  return Hc[i]*(1-fx)*(1-fz)+Hc[i+1]*fx*(1-fz)+Hc[i+NG]*(1-fx)*fz+Hc[i+NG+1]*fx*fz}
 const tmp=new Float32Array(4);let mId=SAND,mG=0;
 const rb=(x,z)=>{const d=Math.abs(x-flussX(z));return Math.min(grob(x,z),bett(z)+prof(d)+.35*Math.max(0,d-3))};
 const neig=(x,z)=>Math.abs(rb(x+.5,z)-rb(x-.5,z))+Math.abs(rb(x,z+.5)-rb(x,z-.5));   // Höhenunterschied über 1 m (wie im Tal)
 /* Startwerte (Fels, lose Schicht, Wasser, Nässe) an Weltpunkt x,z (Meter) → o[k..k+3]; Material landet in mId/mG (saatM) */
 function saat(x,z,o=tmp,k=0,fein=true){const d=Math.abs(x-flussX(z)),b=bett(z);
  let R=Math.min(grob(x,z),b+prof(d)+.35*Math.max(0,d-3));let S=d<3.2?.22:0,du=0;   // Ufer höchstens ~30° über dem Flussbett (Erosion lagert im Tal ab)
  if(fein)R+=fbm(x*.9,z*.9,3)*.14-.07;if(d<26){du=sm(.6,.78,fbm(x/35+2,z/35+9,3))*1.2*sm(26,12,d)*sm(4,9,d);S+=du}   // Dünen am Ufer, nicht im Flussbett
  let ufer=false,hang=false;                                                         // Material: Ufer Kies, Hänge dünne Erdschicht (wie welt-gen im Tal)
  if(S<.03){if(d>=3.2&&d<4.5){ufer=true;S+=.08}else if(d>4&&neig(x,z)>.18){hang=true;S+=.05+.08*hs(Math.round(x*4),Math.round(z*4))}}
  mId=materialRegel(S,du,ufer,hang);mG=MATERIAL[mId].zusammenhalt;
  let W=0;const e=Math.min(x-VX,VX+V-CS-x,z-VZ,VZ+V-CS-z);
  if(e>=0){const wv=sm(0,12*SC,e),q=(Math.round((z-VZ)/CS)*N+Math.round((x-VX)/CS))*4;R+=(tA[q]+offV-R)*wv;S+=(tA[q+1]-S)*wv;
   W=Math.max(0,b+.5-R-S)*sm(10,7,d)*(1-wv)+tA[q+2]*wv;if(wv>.5){mId=tal.M[q];mG=tal.M[q+1]}}else W=Math.max(0,b+.5-R-S)*sm(10,7,d);
  o[k]=R;o[k+1]=S;o[k+2]=W;o[k+3]=W>.03?1:0;return o}
 /* Start-Material (ID, Zusammenhalt, 0, 0) an Weltpunkt x,z → o[k..k+3] */
 function saatM(x,z,o=tmp,k=0,fein=true){saat(x,z,tmp,0,fein);o[k]=mId;o[k+1]=mG;o[k+2]=0;o[k+3]=0;return o}
 function zone(ox,oz){const A=new Float32Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++)saat((ox+i)*CS,(oz+j)*CS,A,(j*N+i)*4);return A}
 function zoneM(ox,oz){const M=new Float32Array(N*N*4);for(let j=0;j<N;j++)for(let i=0;i<N;i++)saatM((ox+i)*CS,(oz+j)*CS,M,(j*N+i)*4);return M}
 function raZone(ox,oz,out){for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=j*N+i,li=ox+i-VC,lj=oz+j-VC;out[q*2]=hs(ox+i,oz+j);
  out[q*2+1]=li>=0&&lj>=0&&li<N&&lj<N?tal.RA[(lj*N+li)*2+1]:0}return out}
 const ht=new Float32Array(NG*NG*4);
 for(let j=0;j<NG;j++)for(let i=0;i<NG;i++){saat((i+.5)*GC,(j+.5)*GC,tmp,0,false);ht.set([tmp[0]+tmp[1],tmp[1],tmp[2],mId],(j*NG+i)*4)}
 const baeume=tal.baeume.map(([x,,z,...r])=>{saat(x+VX,z+VZ);return[x+VX,tmp[0]+tmp[1]-.15,z+VZ,...r]});
 const rw=mulberry(seed^0x2545f491);   // lockerer Wald um das Tal herum (bis ~380 m)
 for(let n=0;n<6000&&baeume.length<tal.baeume.length+420;n++){const a=rw()*6.2832,r=40+Math.sqrt(rw())*340,x=WELT/2+Math.cos(a)*r,z=WELT/2+Math.sin(a)*r;
  if(x>VX-4&&x<VX+V+4&&z>VZ-4&&z<VZ+V+4)continue;if(Math.abs(x-flussX(z))<10)continue;
  const h0=saat(x,z,tmp,0,false)[0],s=tmp[1],w=tmp[2],sl=Math.abs(grob(x+2,z)-grob(x-2,z))+Math.abs(grob(x,z+2)-grob(x,z-2));
  if(w>0||(s>.05&&mId!==ERDE)||sl>1.6||h0>130)continue;baeume.push([x,h0+s-.15,z,.8+rw()*.7,rw()<.12?1:0,rw(),rw()])}
 let berg=[WELT/2,WELT/2],bh=-1;for(let j=0;j<NG;j+=2)for(let i=0;i<NG;i+=2){const x=(i+.5)*GC,z=(j+.5)*GC;if(Math.hypot(x-WELT/2,z-WELT/2)<380&&ht[(j*NG+i)*4]>bh){bh=ht[(j*NG+i)*4];berg=[x,z]}}
 const orte={tal:[tal.spawn[0]+VX,tal.spawn[1]+VZ],berg,fluss:[flussX(WELT/2+220)+9,WELT/2+220]};   // Sprungmarken ?ort=
 return{WELT,NG,V,hoehe:(x,z)=>saat(x,z)[0],saat,saatM,zone,zoneM,raZone,ht,baeume,flussX,
  orte,spawn:orte.tal,quelle:[tal.quelle[0]+VC,tal.quelle[1]+VC],ursprung:[VC,VC],rng:tal.rng}}
