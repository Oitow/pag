/* sim.js – Ablauf der Physik-Pässe, Hindernisse, Pinsel, Rücklesen, Bilanz
 * Vertrag: createSim(ktx,{N,CS}) → {start(A,p), schritt(p), hindernisse(liste), pinsel(b), lese(), boden, oberflaeche, zelle, wasserstand, bilanz, texA, ablage(tex), daten, dispose}
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
import {FLUSS,WASSER,MAT_WASSER} from './sim-wasser.js';
import {SAND,MAT_SAND} from './sim-sand.js';
import {glslMaterial} from './material.js'; // Material
/* p = {pl, dist, fm, foot, quelle, rSrc, rDry, rWet}; hindernisse: {x,z,r,kugel,y0,y1}; pinsel: {x,z,r,staerke,modus} oder null */
export function createSim(ktx,{N,CS}){
const {gl,prog,rt,pass,bindTex,vollbildVS:VS}=ktx,G=9.81,DT=1/60,WORLD=N*CS,SC=WORLD/64,AR=CS*CS;
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;const int N=${N};const float CS=${CS},G=${G},AR=CS*CS;
uniform sampler2D A,F,M;uniform float DT;uniform vec4 PL;out vec4 o;
vec4 ld(sampler2D t,ivec2 c){return texelFetch(t,clamp(c,ivec2(0),ivec2(N-1)),0);}
const ivec2 L=ivec2(-1,0),Rr=ivec2(1,0),B=ivec2(0,-1),T=ivec2(0,1);
${glslMaterial()}`; // Material: Tabelle + Textur M (R = ID, G = Zusammenhalt)
const pAbl=prog(VS,HEAD+`uniform sampler2D D;void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c);o=vec4(a.x,max(a.y+texelFetch(D,c,0).x,0.),a.z,a.w);}`); // Partikel: Ablage/Entnahme addieren
const pFlux=prog(VS,HEAD+FLUSS),pWater=prog(VS,HEAD+WASSER),pSand=prog(VS,HEAD+SAND),pMatW=prog(VS,HEAD+MAT_WASSER),pMatS=prog(VS,HEAD+MAT_SAND);
let Mb=[],mi=0; // Material
let Ab=[],Fb=[],ai=0,fi=0,brush=[0,0,0,0],bmode=0,nob=0;const OBa=new Float32Array(64),OYa=new Float32Array(64);
function schritt(p){
 pass(pFlux,Fb[1-fi],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);gl.uniform1f(u.DT,DT);gl.uniform4fv(u.OB,OBa);gl.uniform4fv(u.OY,OYa);gl.uniform1i(u.NOB,nob)});fi=1-fi;
 pass(pMatW,Mb[1-mi],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);bindTex(u,'M',2,Mb[mi].t);gl.uniform1f(u.DT,DT)}); // Material
 pass(pWater,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'F',1,Fb[fi].t);bindTex(u,'M',2,Mb[mi].t);gl.uniform1f(u.DT,DT);gl.uniform4f(u.SRC,p.quelle[0],p.quelle[1],2.2,p.rSrc*SC/(Math.PI*4.84*AR))});ai=1-ai;mi=1-mi;
 const su=u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'M',2,Mb[mi].t);gl.uniform4fv(u.PL,p.pl);gl.uniform1f(u.DIST,p.dist);gl.uniform1f(u.FM,p.fm);gl.uniform4fv(u.FP,p.foot);gl.uniform4fv(u.BR,brush);gl.uniform1i(u.BM,bmode);gl.uniform1f(u.TD,Math.tan(p.rDry*Math.PI/180));gl.uniform1f(u.TW,Math.tan(p.rWet*Math.PI/180))};
 pass(pMatS,Mb[1-mi],su); // Material
 pass(pSand,Ab[1-ai],su);ai=1-ai;mi=1-mi;
 p.fm=0}
function ablage(d){pass(pAbl,Ab[1-ai],u=>{bindTex(u,'A',0,Ab[ai].t);bindTex(u,'D',1,d)});ai=1-ai} // Partikel
function hindernisse(liste){nob=liste.length;liste.forEach((o,i)=>{OBa.set([o.x,o.z,o.r,o.kugel?1:0],i*4);OYa.set([o.y0,o.y1||0,0,0],i*4)})}
function pinsel(b){if(b){brush=[b.x,b.z,b.r,b.staerke];bmode=b.modus}else brush=[0,0,0,0]}
const bilanz={wasser:0,sand:0};
const full=new Float32Array(N*N*4),pbo=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,full.byteLength,gl.STREAM_READ);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
let fence=null;
function readStart(sync){gl.bindFramebuffer(gl.FRAMEBUFFER,Ab[ai].f);if(sync){gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,full);sums();return}
 gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.readPixels(0,0,N,N,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}
function readPoll(){if(!fence){readStart(false);return}if(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)return;
 gl.deleteSync(fence);fence=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,full);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);sums()}
function sums(){let w=0,s=0;for(let i=0;i<N*N;i++){s+=full[i*4+1];w+=full[i*4+2]}bilanz.wasser=w*CS*CS;bilanz.sand=s*CS*CS}
function samp(x,z,ch){const gx=Math.max(0,Math.min(N-1.001,x/CS)),gz=Math.max(0,Math.min(N-1.001,z/CS)),ix=gx|0,iz=gz|0,fx=gx-ix,fz=gz-iz;
 const v=(a,b)=>{const k=((iz+b)*N+ix+a)*4;return ch(full[k],full[k+1],full[k+2])};return v(0,0)*(1-fx)*(1-fz)+v(1,0)*fx*(1-fz)+v(0,1)*(1-fx)*fz+v(1,1)*fx*fz}
const ground=(x,z)=>samp(x,z,(r,s)=>r+s),surf=(x,z)=>samp(x,z,(r,s,w)=>r+s+w);
const cellAt=(x,z)=>{const ix=Math.round(x/CS),iz=Math.round(z/CS);if(ix<0||iz<0||ix>=N||iz>=N)return null;const k=(iz*N+ix)*4;return full.subarray(k,k+4)};
const wlev=(x,z)=>{let m=-1e9;for(let a=0;a<8;a++){const c=cellAt(x+Math.cos(a*.785)*.75,z+Math.sin(a*.785)*.75);if(c&&c[2]>.02)m=Math.max(m,c[0]+c[1]+c[2])}return Math.max(m,surf(x,z))};
const lese=readPoll;
function start(A,p,M){for(const b of[...Ab,...Fb,...Mb])ktx.loesche(b);Ab=[rt(N,A),rt(N,A)];Fb=[rt(N,null),rt(N,null)];Mb=[rt(N,M),rt(N,M)];mi=0;ai=0;fi=0; // Material
 for(let k=0;k<500;k++)schritt(p);
 if(fence){gl.deleteSync(fence);fence=null}readStart(true)}
function dispose(){for(const b of[...Ab,...Fb,...Mb])ktx.loesche(b);gl.deleteBuffer(pbo);for(const q of[pFlux,pWater,pSand,pMatW,pMatS,pAbl])gl.deleteProgram(q.p)}
return{start,schritt,hindernisse,pinsel,lese,boden:ground,oberflaeche:surf,zelle:cellAt,wasserstand:wlev,bilanz,ablage,get daten(){return full},get texA(){return Ab[ai].t},get texM(){return Mb[mi].t},dispose}}
