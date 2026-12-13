/* sim.js – Ablauf der Physik-Pässe, Hindernisse, Pinsel, Rücklesen, Bilanz; mitwandernde Physikzone (Phase 5 „Größe“)
 * Vertrag: createSim(ktx,{N,CS,K,WELT,abstand}) → {start(A,p,{ox,oz,saat,saatM,M}), folge(px,pz), schritt(p), hindernisse(liste), pinsel(b), lese(),
 *          boden, oberflaeche, zelle, wasserstand, bilanz, ablage(tex), daten, texA, texM, ox, oz, ursprung, zone, aend, dispose}
 * Alle Koordinaten nach außen sind Weltkoordinaten (Meter bzw. Weltzellen); die Zone beginnt bei Weltzelle (ox,oz).
 * Texturen A (Fels,lose Schicht,Wasser,Nässe), F (Fluss), M (Material-ID,Zusammenhalt) wandern beim Verschieben mit.
 * Herkunft: labore/lebende-zone (Phase 1 „Kern“), Phase 3 Material, Phase 4 Partikel, Phase 5 Größe (docs/plaene/LEBENDE-WELT.md). */
import {FLUSS,WASSER,MAT_WASSER} from './sim-wasser.js';
import {SAND,MAT_SAND} from './sim-sand.js';
import {glslMaterial} from './material.js'; // Material
import {createAenderungen,zoneVerschieben} from './aenderungen.js';
/* p = {pl, dist, fm, foot, quelle, rSrc, rDry, rWet} (pl Meter, foot/quelle Weltzellen); hindernisse: {x,z,r,kugel,y0,y1}; pinsel: {x,z,r,staerke,modus} oder null */
export function createSim(ktx,{N,CS,K=16,WELT=2048,abstand=8}){
const {gl,prog,rt,pass,bindTex,vollbildVS:VS}=ktx,G=9.81,DT=1/60,WORLD=N*CS,SC=WORLD/64,AR=CS*CS;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;const int N=${N};const float CS=${CS},G=${G},AR=CS*CS;
uniform sampler2D A,F,M,RW;uniform float DT;uniform vec4 PL;out vec4 o;
vec4 ld(sampler2D t,ivec2 c){return texelFetch(t,clamp(c,ivec2(0),ivec2(N-1)),0);}
const ivec2 L=ivec2(-1,0),Rr=ivec2(1,0),B=ivec2(0,-1),T=ivec2(0,1);
float randW(ivec2 c,float W){float t=-1.;if(c.y<2)t=texelFetch(RW,ivec2(c.x,0),0).x;else if(c.y>N-3)t=texelFetch(RW,ivec2(c.x,0),0).y;
 else if(c.x<2)t=texelFetch(RW,ivec2(c.y,0),0).z;else if(c.x>N-3)t=texelFetch(RW,ivec2(c.y,0),0).w;return t<0.?W:mix(W,t,.06);}
${glslMaterial()}`; // Zonenrand: Wasser strebt zum Seed-Stand (oben strömt der Fluss nach, unten fließt er ab); Material: Tabelle + Textur M (R = ID, G = Zusammenhalt)
const SHIFT=`uniform ivec2 D;void main(){ivec2 c=ivec2(gl_FragCoord.xy)+D;o=(c.x<0||c.y<0||c.x>=N||c.y>=N)?vec4(0):texelFetch(A,c,0);}`;
const pAbl=prog(VS,HEAD+`uniform sampler2D D;void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c);o=vec4(a.x,max(a.y+texelFetch(D,c,0).x,0.),a.z,a.w);}`); // Partikel: Ablage/Entnahme addieren
const pFlux=prog(VS,HEAD+FLUSS),pWater=prog(VS,HEAD+WASSER),pSand=prog(VS,HEAD+SAND),pMatW=prog(VS,HEAD+MAT_WASSER),pMatS=prog(VS,HEAD+MAT_SAND),pShift=prog(VS,HEAD+SHIFT);
let Ab=[],Fb=[],Mb=[],ai=0,fi=0,mi=0,brush=[0,0,0,0],bmode=0,nob=0,ox=0,oz=0,aend=null,saatW=null;const OBa=new Float32Array(64),OYa=new Float32Array(64);
const rwT=gl.createTexture(),rwD=new Float32Array(N*4),t4=new Float32Array(4);
gl.bindTexture(gl.TEXTURE_2D,rwT);for(const p of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,N,1,0,gl.RGBA,gl.FLOAT,null);
function randNeu(){const w=(cx,cz)=>saatW(cx*CS,cz*CS,t4,0)[2];
 for(let i=0;i<N;i++){rwD[i*4]=w(ox+i,oz);rwD[i*4+1]=w(ox+i,oz+N-1);rwD[i*4+2]=w(ox,oz+i);rwD[i*4+3]=w(ox+N-1,oz+i)}
 gl.bindTexture(gl.TEXTURE_2D,rwT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,N,1,gl.RGBA,gl.FLOAT,rwD)}
const lp=[0,0,0,0],lf=[0,0,0,0];
function schritt(p){const oxm=ox*CS,ozm=oz*CS;lp[0]=p.pl[0]-oxm;lp[1]=p.pl[1];lp[2]=p.pl[2]-ozm;lp[3]=p.pl[3];lf[0]=p.foot[0]-ox;lf[1]=p.foot[1]-oz;lf[2]=p.foot[2]-ox;lf[3]=p.foot[3]-oz;
 pass(pFlux,Fb[1-fi],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);gl.uniform1f(u.DT,DT);gl.uniform4fv(u.OB,OBa);gl.uniform4fv(u.OY,OYa);gl.uniform1i(u.NOB,nob)});fi=1-fi;
 pass(pMatW,Mb[1-mi],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);bindTex(u,'M',2,Mb[mi].t);gl.uniform1f(u.DT,DT)}); // Material
 pass(pWater,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);bindTex(u,'M',2,Mb[mi].t);bindTex(u,'RW',3,rwT);gl.uniform1f(u.DT,DT);gl.uniform4f(u.SRC,p.quelle[0]-ox,p.quelle[1]-oz,2.2,p.rSrc*SC/(Math.PI*4.84*AR))});ai=1-ai;mi=1-mi;
 const su=u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'M',2,Mb[mi].t);gl.uniform4fv(u.PL,lp);gl.uniform1f(u.DIST,p.dist);gl.uniform1f(u.FM,p.fm);gl.uniform4fv(u.FP,lf);gl.uniform4fv(u.BR,brush);gl.uniform1i(u.BM,bmode);gl.uniform1f(u.TD,Math.tan(p.rDry*Math.PI/180));gl.uniform1f(u.TW,Math.tan(p.rWet*Math.PI/180))};
 pass(pMatS,Mb[1-mi],su); // Material
 pass(pSand,Ab[1-ai],su);ai=1-ai;mi=1-mi;
 p.fm=0}
function ablage(d){pass(pAbl,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'D',1,d)});ai=1-ai} // Partikel (Ablage-Textur in Zonenzellen)
function hindernisse(liste){nob=Math.min(16,liste.length);liste.slice(0,16).forEach((o,i)=>{OBa.set([o.x-ox*CS,o.z-oz*CS,o.r,o.kugel?1:0],i*4);OYa.set([o.y0,o.y1||0,0,0],i*4)})}
function pinsel(b){if(b){brush=[b.x-ox*CS,b.z-oz*CS,b.r,b.staerke];bmode=b.modus}else brush=[0,0,0,0]}
const bilanz={wasser:0,sand:0};
const full=new Float32Array(N*N*4),pbo=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,full.byteLength,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
let fence=null;
function readStart(sync){gl.bindFramebuffer(gl.FRAMEBUFFER,Ab[ai].f);if(sync){gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,full);sums();return}
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
function readPoll(){if(!fence){readStart(false);return}if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;
 gl.deleteSync(fence);fence=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,full);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);sums()}
function sums(){let w=0,s=0;for(let i=0;i<N*N;i++){s+=full[i*4+1];w+=full[i*4+2]}bilanz.wasser=w*CS*CS;bilanz.sand=s*CS*CS}
function samp(x,z,ch){const gx=Math.max(0,Math.min(N-1.001,x/CS-ox)),gz=Math.max(0,Math.min(N-1.001,z/CS-oz)),ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz;
 const v=(a,b)=>{const k=((iz+b)*N+ix+a)*4;return ch(full[k],full[k+1],full[k+2])};return v(0,0)*(1-fx)*(1-fz)+v(1,0)*fx*(1-fz)+v(0,1)*(1-fx)*fz+v(1,1)*fx*fz}
const ground=(x,z)=>samp(x,z,(r,s)=>r+s),surf=(x,z)=>samp(x,z,(r,s,w)=>r+s+w);
const cellAt=(x,z)=>{const ix=Math.round(x/CS)-ox,iz=Math.round(z/CS)-oz;if(ix<0||iz<0||ix>=N||iz>=N)return null;const k=(iz*N+ix)*4;return full.subarray(k,k+4)};
const wlev=(x,z)=>{let m=-1e9;for(let a=0;a<8;a++){const c=cellAt(x+Math.cos(a*.785)*.75,z+Math.sin(a*.785)*.75);if(c&&c[2]>.02)m=Math.max(m,c[0]+c[1]+c[2])}return Math.max(m,surf(x,z))};
const lese=readPoll;
/* Zone mitwandern lassen: Spieler > abstand m von der Mitte → um ganze Kacheln schieben (GPU-Pass für A/F/M + Randkacheln aus Seed/Änderungen) */
const fullM=new Float32Array(N*N*4);
function folge(px,pz){const T=K*CS,ex=px-(ox+N/2)*CS,ez=pz-(oz+N/2)*CS,mx=WELT/CS-N;
 if(Math.abs(ex)<=abstand&&Math.abs(ez)<=abstand)return false;
 const dx=Math.max(0,Math.min(mx,ox+Math.round(ex/T)*K))-ox,dz=Math.max(0,Math.min(mx,oz+Math.round(ez/T)*K))-oz;if(!dx&&!dz)return false;
 if(fence){gl.deleteSync(fence);fence=null}                                   // laufendes Rücklesen gehört noch zur alten Lage
 gl.bindFramebuffer(gl.FRAMEBUFFER,Mb[mi].f);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,fullM);   // Material: nur beim Verschieben synchron lesen (selten)
 const neu=zoneVerschieben(full,N,ox,oz,dx,dz,aend,fullM);
 pass(pShift,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);gl.uniform2i(u.D,dx,dz)});ai=1-ai;
 pass(pShift,Fb[1-fi],u=>{bindTex(u,'A',0,Fb[fi].t);gl.uniform2i(u.D,dx,dz)});fi=1-fi;
 pass(pShift,Mb[1-mi],u=>{bindTex(u,'A',0,Mb[mi].t);gl.uniform2i(u.D,dx,dz)});mi=1-mi;
 gl.bindTexture(gl.TEXTURE_2D,Ab[ai].t);for(const t of neu)gl.texSubImage2D(gl.TEXTURE_2D,0,t.lx,t.lz,K,K,gl.RGBA,gl.FLOAT,t.daten);
 gl.bindTexture(gl.TEXTURE_2D,Mb[mi].t);for(const t of neu)gl.texSubImage2D(gl.TEXTURE_2D,0,t.lx,t.lz,K,K,gl.RGBA,gl.FLOAT,t.datenM);
 ox+=dx;oz+=dz;randNeu();return true}
function start(A,p,{ox:x0,oz:z0,saat,saatM,M}){for(const b of[...Ab,...Fb,...Mb])ktx.loesche(b);ox=x0;oz=z0;saatW=saat;
 aend=createAenderungen({K,saat:(cx,cz,o,k)=>saat(cx*CS,cz*CS,o,k),saatM:saatM&&((cx,cz,o,k)=>saatM(cx*CS,cz*CS,o,k))});randNeu();
 Ab=[rt(N,A),rt(N,A)];Fb=[rt(N,null),rt(N,null)];Mb=[rt(N,M||null),rt(N,M||null)];ai=0;fi=0;mi=0;
 for(let k=0;k<500;k++)schritt(p);
 if(fence){gl.deleteSync(fence);fence=null}readStart(true)}
function dispose(){for(const b of[...Ab,...Fb,...Mb])ktx.loesche(b);gl.deleteBuffer(pbo);gl.deleteTexture(rwT);for(const q of[pFlux,pWater,pSand,pMatW,pMatS,pAbl,pShift])gl.deleteProgram(q.p)}
return{start,folge,schritt,hindernisse,pinsel,lese,boden:ground,oberflaeche:surf,zelle:cellAt,wasserstand:wlev,bilanz,ablage,get daten(){return full},get texA(){return Ab[ai].t},get texM(){return Mb[mi].t},
 get ox(){return ox},get oz(){return oz},get ursprung(){return[ox*CS,oz*CS]},get zone(){return{x0:ox*CS,z0:oz*CS,x1:(ox+N-1)*CS,z1:(oz+N-1)*CS}},get aend(){return aend},dispose}}
