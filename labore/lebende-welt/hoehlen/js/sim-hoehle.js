/* sim-hoehle.js – Physik mit zwei Schichten je Zelle: Textur A (Boden) + Textur D (Decke), siehe stabil.js
 * Vertrag: createHoehlenSim(ktx,{N,CS}) → {start(A,D,p), schritt(p), hindernisse(liste), pinsel(b), lese(),
 *   boden(x,z,y), decke(x,z,y), fest(x,y,z), oberflaeche(x,z,y), wasserstand(x,z,y), zelle(x,z), deckeBei(x,z), bilanz, einstuerze, texA, texD, dispose}
 *   y = Höhe des Fragenden: unter einer Deckenunterkante gilt der Höhlenboden, darüber die Deckenoberseite.
 *   pinsel b = {x,z,y,r,staerke,modus}: 0 graben, 1 sand, 3/4 wasser +/−, 5 tunnel (y = Fußhöhe → Gangboden, hoehe = Ganghöhe)
 * Ablauf je Schritt: FLUSS_H → WASSER (aus ../../js/sim-wasser.js) → SAND_H → DECKE → BODEN.
 * Herkunft: Ablauf/Rücklesen nach ../../js/sim.js; FLUSS_H und SAND_H sind lokale Kopien aus ../../js/sim-wasser.js bzw. sim-sand.js,
 * erweitert um die Decke (Wunsch für den Kern: optionaler Höhen-Hook in FLUSS/SAND, dann entfallen die Kopien). */
import {WASSER} from '../../js/sim-wasser.js';
import {STABIL} from './stabil.js';
const S=STABIL,f=x=>x.toFixed(4);
const DECKE_KOPF=`uniform sampler2D Dt;const float MIN_D=${f(S.MIN_DICKE)},T0=${f(S.T0)},T1=${f(S.T1)},LAST=${f(S.LAST)},REICH=${f(S.REICHWEITE)},KON=${f(S.KONTAKT)};
float tragw(float d,float s){return min(REICH,max(0.,T0+T1*d-LAST*s));}
vec4 ldD(ivec2 c){return ld(Dt,c);}`;
// Kopie von FLUSS: + Rohr zu, wenn Boden der einen Zelle über der Deckenunterkante der anderen liegt; Zufluss höchstens bis an die Decke
const FLUSS_H=`
uniform vec4 OB[16],OY[16];uniform int NOB;
float obst(ivec2 c,vec4 a){vec2 p=vec2(c)*CS;float g=a.x+a.y,s=g+a.z,P=0.;
 for(int i=0;i<16;i++){if(i>=NOB)break;vec4 b=OB[i];float d=length(p-b.xy);if(d>=b.z)continue;float bo,to;
  if(b.w>.5){float h=sqrt(b.z*b.z-d*d);bo=OY[i].x-h;to=OY[i].x+h;}else{bo=OY[i].x;to=OY[i].y;}
  if(bo<s+.3)P+=max(0.,to-max(bo,g));}return P;}
float Hs(ivec2 c){vec4 a=ld(A,c);return a.x+a.y+a.z+obst(c,a);}
float frei(ivec2 c){vec4 a=ld(A,c),d=ldD(c);return d.y>0.?max(0.,d.x-a.x-a.y-a.z):1e4;}
bool zu(ivec2 c,ivec2 n){vec4 ac=ld(A,c),an=ld(A,n),dc=ldD(c),dn=ldD(n);return (dn.y>0.&&ac.x+ac.y>=dn.x)||(dc.y>0.&&an.x+an.y>=dc.x);}
float rohr(float f0,float h,ivec2 c,ivec2 n,float K){if(zu(c,n))return 0.;return min(max(0.,f0*.985+K*(h-Hs(n))),frei(n)*AR/DT*.25);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),f=ld(F,c),n=vec4(0);
 if(a.z>0.){float h=a.x+a.y+a.z+obst(c,a),K=DT*CS*G;
  if(c.x>0)n.x=rohr(f.x,h,c,c+L,K);if(c.x<N-1)n.y=rohr(f.y,h,c,c+Rr,K);
  if(c.y>0)n.z=rohr(f.z,h,c,c+B,K);if(c.y<N-1)n.w=rohr(f.w,h,c,c+T,K);
  float s=dot(n,vec4(1)),vol=a.z*AR;if(s*DT>vol)n*=vol/(s*DT);}
 o=n;}`;
// Kopie von SAND: Nachbar mit (fast) voller Höhle nimmt keinen Sand mehr; Pinsel wirkt nicht auf Zellen, deren Decke getroffen wurde
const SAND_H=`uniform float DIST,FM,TD,TW,BY;uniform int BM;uniform vec4 BR,FP;
float th(ivec2 c){vec4 a=ld(A,c),d=ldD(c);float g=a.x+a.y;return d.y>0.&&g>d.x-.1?1e3:g;}
vec4 ex(ivec2 c){if(c.x<1||c.y<1||c.x>N-2||c.y>N-2)return vec4(0);vec4 a=ld(A,c);if(a.y<.0005)return vec4(0);
 float h=a.x+a.y,l=a.w>.3?CS*TW:CS*TD;if(DIST>0.&&length(vec2(c)*CS-PL.xz)<1.1)l*=.42;
 vec4 e=max(vec4(h-th(c+L),h-th(c+Rr),h-th(c+B),h-th(c+T))-l,0.)*.2;float t=dot(e,vec4(1));return t>0.?e*min(1.,a.y/t):vec4(0);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),d=ldD(c);
 float S=a.y-dot(ex(c),vec4(1))+ex(c+L).y+ex(c+Rr).x+ex(c+B).w+ex(c+T).z,R=a.x;
 if(FM>0.){float m=min(ld(A,ivec2(FP.xy)).y,FM);if(c==ivec2(FP.xy))S-=m;if(c==ivec2(FP.zw))S+=m;}
 float W=a.z;if(BR.z>0.&&BM<5&&!(d.y>0.&&BY>d.x)){float q=length(vec2(c)*CS-BR.xy)/BR.z;if(q<1.){float m=BR.w*(1.-q*q);
  if(BM==0){float k=min(S,m);S-=k;R-=max(0.,min(R-.2,m-k));}else if(BM==1)S+=m;else if(BM==3)W+=m;else if(BM==4)W=max(0.,W-m);}}
 o=vec4(R,max(S,0.),W,a.w);}`;
// Decke: Pinsel (graben/Sand auf der Decke, Tunnel), Stützabstand (begrenzte Reichweite), Einsturz
const DECKE=`uniform vec4 BR;uniform int BM;uniform float BY,TH,FR;
float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),d=ldD(c);float fl=a.x+a.y;
 if(BR.z>0.){float q=length(vec2(c)*CS-BR.xy)/BR.z;if(q<1.){float m=BR.w*(1.-q*q);
  if(BM==5){if(d.y<=0.){if(a.x>=BY+.25+MIN_D+.3){d=vec4(BY+.25,a.x-BY-.25,a.y,REICH);fl=BY;}}   // neu: BODEN senkt den Boden auf BY
   else if(d.x<BY+TH){float k=min(m,BY+TH-d.x);d.x+=k;d.y-=k;}}
  else if(d.y>0.&&BY>d.x){if(BM==1)d.z+=m;else if(BM==0){float k=min(d.z,m);d.z-=k;d.y-=m-k;}}}}
 if(d.y>0.){float b=REICH;
  for(int k=0;k<4;k++){ivec2 n=c+(k==0?L:k==1?Rr:k==2?B:T);if(n.x<0||n.y<0||n.x>=N||n.y>=N)continue;vec4 dn=ldD(n);
   if(dn.y<=0.){if(ld(A,n).x>=d.x-KON)b=min(b,CS);}else if(dn.x<d.x+d.y&&d.x<dn.x+dn.y)b=min(b,dn.w+CS);}
  d.w=b;
  bool instabil=d.y<MIN_D||b>=REICH||b>tragw(d.y,d.z);
  if(d.y<.02||fl>d.x+.3||(instabil&&hsh(vec2(c)*.37+FR)<.08))d=vec4(0);}   // bröckelt: je Schritt 8 % Chance
 else d=vec4(0);
 o=d;}`;
// Boden: was von der Decke fiel, landet als Schutt (Sand) auf dem Boden – Masse bleibt; Tunnel senkt den Boden auf Fußhöhe
const BODEN=`uniform sampler2D Dn;uniform vec4 BR;uniform int BM;uniform float BY;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),d0=ldD(c),d1=ld(Dn,c);float R=a.x,S=a.y;
 if(d0.y>0.&&d1.y<=0.)S+=d0.y+d0.z;
 else if(d0.y<=0.&&d1.y>0.){R=BY;S=0.;}
 else if(BM==5&&BR.z>0.){float q=length(vec2(c)*CS-BR.xy)/BR.z;if(q<1.){float m=BR.w*(1.-q*q),k=min(min(S,max(0.,R+S-BY)),m);S-=k;R-=min(max(0.,R-BY),m-k);}}
 o=vec4(R,S,a.z,a.w);}`;

export function createHoehlenSim(ktx,{N,CS}){
const {gl,prog,rt,pass,bindTex,vollbildVS:VS}=ktx,G=9.81,DT=1/60,WORLD=N*CS,SC=WORLD/64,AR=CS*CS;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;const int N=${N};const float CS=${CS},G=${G},AR=CS*CS;
uniform sampler2D A,F;uniform float DT;uniform vec4 PL;out vec4 o;
vec4 ld(sampler2D t,ivec2 c){return texelFetch(t,clamp(c,ivec2(0),ivec2(N-1)),0);}
const ivec2 L=ivec2(-1,0),Rr=ivec2(1,0),B=ivec2(0,-1),T=ivec2(0,1);`+DECKE_KOPF;
const pFlux=prog(VS,HEAD+FLUSS_H),pWater=prog(VS,HEAD+WASSER),pSand=prog(VS,HEAD+SAND_H),pDecke=prog(VS,HEAD+DECKE),pBoden=prog(VS,HEAD+BODEN);
let Ab=[],Fb=[],Db=[],ai=0,fi=0,di=0,br=[0,0,0,0],bm=-1,by=0,nob=0,fr=0,tick=0;const OBa=new Float32Array(64),OYa=new Float32Array(64);
const TH=3;   // Ganghöhe des Tunnel-Werkzeugs (m)
function schritt(p){tick++;
 pass(pFlux,Fb[1-fi],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);bindTex(u,'Dt',2,Db[di].t);gl.uniform1f(u.DT,DT);gl.uniform4fv(u.OB,OBa);gl.uniform4fv(u.OY,OYa);gl.uniform1i(u.NOB,nob)});fi=1-fi;
 // WASSER kennt nur eine Quelle → Bach und Höhlenquelle wechseln sich ab (je doppelte Rate)
 const q=tick&1?p.quelle2:p.quelle,qr=tick&1?p.rSrc2:p.rSrc;
 pass(pWater,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);gl.uniform1f(u.DT,DT);gl.uniform4f(u.SRC,q[0],q[1],2.2,2*qr*SC/(Math.PI*4.84*AR))});ai=1-ai;
 pass(pSand,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'Dt',2,Db[di].t);gl.uniform4fv(u.PL,p.pl);gl.uniform1f(u.DIST,p.dist);gl.uniform1f(u.FM,p.fm);gl.uniform4fv(u.FP,p.foot);
  gl.uniform4fv(u.BR,br);gl.uniform1i(u.BM,bm);gl.uniform1f(u.BY,by);gl.uniform1f(u.TD,Math.tan(p.rDry*Math.PI/180));gl.uniform1f(u.TW,Math.tan(p.rWet*Math.PI/180))});ai=1-ai;
 fr=(fr+.6180339)%1;
 pass(pDecke,Db[1-di],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'Dt',2,Db[di].t);gl.uniform4fv(u.BR,br);gl.uniform1i(u.BM,bm);gl.uniform1f(u.BY,by);gl.uniform1f(u.TH,TH);gl.uniform1f(u.FR,fr*97)});
 pass(pBoden,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'Dt',2,Db[di].t);bindTex(u,'Dn',3,Db[1-di].t);gl.uniform4fv(u.BR,br);gl.uniform1i(u.BM,bm);gl.uniform1f(u.BY,by)});
 ai=1-ai;di=1-di;p.fm=0}
function hindernisse(liste){nob=liste.length;liste.forEach((o,i)=>{OBa.set([o.x,o.z,o.r,o.kugel?1:0],i*4);OYa.set([o.y0,o.y1||0,0,0],i*4)})}
function pinsel(b){if(b){br=[b.x,b.z,b.r,b.staerke];bm=b.modus;by=b.y}else{br=[0,0,0,0];bm=-1}}
// Rücklesen (A und D, asynchron per PBO wie sim.js)
const fA=new Float32Array(N*N*4),fD=new Float32Array(N*N*4),pA=gl.createBuffer(),pD=gl.createBuffer();
for(const b of[pA,pD]){gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,fA.byteLength,gl.STREAM_READ)}gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
const bilanz={wasser:0,sand:0,masse:0,decken:0,minStab:1},einstuerze=[];let fence=null,altD=null;
function readStart(sync){const rd=(fb,buf,dst)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,fb.f);if(sync)gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,dst);else{gl.bindBuffer(gl.PIXEL_PACK_BUFFER,buf);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,0)}};
 rd(Ab[ai],pA,fA);rd(Db[di],pD,fD);if(sync){sums();return}gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
function lese(){if(!fence){readStart(false);return}if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(fence);fence=null;
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pA);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,fA);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pD);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,fD);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);sums()}
function sums(){let w=0,s=0,m=0,n=0;for(let i=0;i<N*N;i++){const k=i*4;s+=fA[k+1];w+=fA[k+2];m+=fA[k]+fA[k+1]+fD[k+1]+fD[k+2];
  if(fD[k+1]>0)n++;else if(altD&&altD[k+1]>0)einstuerze.push([(i%N)*CS,altD[k],(i/N|0)*CS,altD[k+1]])}   // Decke verschwunden → Staub
 bilanz.wasser=w*AR;bilanz.sand=s*AR;bilanz.masse=m*AR;bilanz.decken=n;altD=altD||new Float32Array(N*N*4);altD.set(fD)}
// Schichten auf der CPU
const idx=(ix,iz)=>(Math.max(0,Math.min(N-1,iz))*N+Math.max(0,Math.min(N-1,ix)))*4;
const lage=(k,y)=>fD[k+1]>0?(y<fD[k]?fA[k]+fA[k+1]:fD[k]+fD[k+1]+fD[k+2]):fA[k]+fA[k+1];   // tragende Fläche für jemanden in Höhe y
const wasserIn=(k,y)=>fD[k+1]>0&&y>=fD[k]?0:fA[k+2];
function bil(x,z,fn){const gx=Math.max(0,Math.min(N-1.001,x/CS)),gz=Math.max(0,Math.min(N-1.001,z/CS)),ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz;
 return fn(idx(ix,iz))*(1-fx)*(1-fz)+fn(idx(ix+1,iz))*fx*(1-fz)+fn(idx(ix,iz+1))*(1-fx)*fz+fn(idx(ix+1,iz+1))*fx*fz}
const boden=(x,z,y=1e9)=>bil(x,z,k=>lage(k,y)),oberflaeche=(x,z,y=1e9)=>bil(x,z,k=>lage(k,y)+wasserIn(k,y));
function decke(x,z,y){const gx=x/CS,gz=z/CS;let m=Infinity;for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]]){const k=idx(Math.floor(gx)+a,Math.floor(gz)+b);if(fD[k+1]>0&&y<fD[k])m=Math.min(m,fD[k])}return m}
function fest(x,y,z){if(x<0||z<0||x>WORLD||z>WORLD)return false;const k=idx(Math.round(x/CS),Math.round(z/CS));
 return y<fA[k]+fA[k+1]||(fD[k+1]>0&&y>fD[k]&&y<fD[k]+fD[k+1]+fD[k+2])}
const zelle=(x,z)=>{const ix=Math.round(x/CS),iz=Math.round(z/CS);if(ix<0||iz<0||ix>=N||iz>=N)return null;const k=(iz*N+ix)*4;return fA.subarray(k,k+4)};
const deckeBei=(x,z)=>{const k=idx(Math.round(x/CS),Math.round(z/CS));return fD.subarray(k,k+4)};
const wasserstand=(x,z,y=1e9)=>{let m=-1e9;for(let a=0;a<8;a++){const xx=x+Math.cos(a*.785)*.75,zz=z+Math.sin(a*.785)*.75,k=idx(Math.round(xx/CS),Math.round(zz/CS));
  if(wasserIn(k,y)>.02)m=Math.max(m,lage(k,y)+fA[k+2])}return Math.max(m,oberflaeche(x,z,y))};
function start(A,D,p){for(const b of[...Ab,...Fb,...Db])ktx.loesche(b);Ab=[rt(N,A),rt(N,A)];Fb=[rt(N,null),rt(N,null)];Db=[rt(N,D),rt(N,D)];ai=fi=di=0;altD=null;einstuerze.length=0;
 pinsel(null);for(let k=0;k<500;k++)schritt(p);if(fence){gl.deleteSync(fence);fence=null}readStart(true)}
function dispose(){for(const b of[...Ab,...Fb,...Db])ktx.loesche(b);gl.deleteBuffer(pA);gl.deleteBuffer(pD);for(const q of[pFlux,pWater,pSand,pDecke,pBoden])gl.deleteProgram(q.p)}
return{start,schritt,hindernisse,pinsel,lese,boden,decke,fest,oberflaeche,wasserstand,zelle,deckeBei,bilanz,einstuerze,TH,
 get texA(){return Ab[ai].t},get texD(){return Db[di].t},dispose}}
