/* fern.js – fernes Gelände um die Physikzone: 4 Ringe mit abnehmender Auflösung bis ~1.6 km (Phase 5 „Größe“)
 * Vertrag: createFern(ktx,{V,WELT,NG,ht,saat,saatM,licht}) → {aktualisiere(zone), zeichne(setup,zone), dispose}
 *   licht = lichtGlsl-Text (himmel.js), setup(u) setzt VP/CAM/Licht (render.js) → Ferne folgt der Tageszeit.
 *   ht = Welt-Höhentextur NG²×4 (Boden,lose Schicht,Wasser,Material-ID); Ring 0 (Nahring) nimmt exakte Werte aus saat/saatM(x,z,o,k,fein),
 *   schrittweise über mehrere Bilder nachgebaut. Unter der Zone und unter jedem inneren Ring wird der Ring abgesenkt
 *   → kein Loch, keine Z-Kämpfe. zone = {x0,z0,x1,z1} in Metern. */
import {glslMaterial} from './material.js';
export function createFern(ktx,{V,WELT,NG,ht,saat,saatM,licht}){
const {gl,prog}=ktx,H0=64,NN=2*H0+1;
const S=[V/32,V/8,V*3/8,V*3/4],HALB=[H0,52,40,34],E=S.map((s,k)=>s*HALB[k]),SENK=[1,3,6,12];   // Abstand, Halbbreite (Zellen), Ausdehnung, Absenkung
const VS=`#version 300 es
precision highp float;precision highp sampler2D;layout(location=0)in vec2 g;
uniform sampler2D HT,NT;uniform int NAH;uniform vec2 C;uniform float SP,SENK;uniform vec4 LOCH;uniform mat4 VP;out vec3 vC,vN,vW;out float vWa;${glslMaterial()}
vec4 probe(vec2 q){if(NAH==1)return texelFetch(NT,clamp(ivec2(q)+${H0},ivec2(0),ivec2(${NN-1})),0);
 vec2 w=C+q*SP;vec4 t=texture(HT,w/${WELT}.);vec2 a=max(-w,w-${WELT}.);t.x-=max(max(a.x,a.y),0.)*.12;return t;}
float hh(vec4 t){return t.x+(t.z>.05?t.z:0.);}
void main(){vec4 t=probe(g);float h=hh(t);
 vec3 n=normalize(vec3(hh(probe(g-vec2(1,0)))-hh(probe(g+vec2(1,0))),2.*SP,hh(probe(g-vec2(0,1)))-hh(probe(g+vec2(0,1)))));
 vec2 w=C+g*SP;if(w.x>LOCH.x&&w.x<LOCH.z&&w.y>LOCH.y&&w.y<LOCH.w)h-=SENK;
 float r=fract(sin(dot(floor(w/SP),vec2(12.99,78.23)))*43758.5);
 vec3 gr=mix(vec3(.27,.42,.16),vec3(.42,.52,.2),r),rk=mix(vec3(.40,.38,.35),vec3(.56,.53,.48),r);
 vec3 col=mix(gr,rk,smoothstep(.22,.45,1.-n.y));int mk=mid(t.w);col=mix(col,MCOL[mk],mk==1?smoothstep(.04,.12,t.y):smoothstep(.01,.08,t.y));   // Material wie im Nahbereich
 vWa=smoothstep(.05,.2,t.z);vC=col;vN=n;vW=vec3(w.x,h,w.y);gl_Position=VP*vec4(vW,1);}`;
const FS=`#version 300 es
precision highp float;${licht}in vec3 vC,vN,vW;in float vWa;out vec4 o;
void main(){vec3 n=normalize(vN),c=shade(vC,n),V=normalize(CAM-vW);float lt=clamp(dot(HO+SUNC*.6,vec3(.5)),.12,1.);
 c=mix(c,mix(vec3(.12,.32,.38)*lt,mix(FOG,ZEN,.4),pow(1.-max(V.y,0.),3.)),vWa*.85);o=vec4(fogit(c,vW),1);}`;
const p=prog(VS,FS);
function tex(w,h,fmt,data,lin){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);const f=lin?gl.LINEAR:gl.NEAREST;
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
 for(const q of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,q,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,fmt,w,h,0,gl.RGBA,gl.FLOAT,data);return t}
const htT=tex(NG,NG,gl.RGBA16F,ht,true),ntT=tex(NN,NN,gl.RGBA32F,null,false);   // RGBA16F: auch auf Mali linear filterbar
/* Ringe: Gitter (2H+1)², Vierecke innerhalb des sicher abgedeckten Inneren weglassen */
const ringe=HALB.map((H,k)=>{const n=2*H+1,g=new Float32Array(n*n*2);for(let j=0;j<n;j++)for(let i=0;i<n;i++){g[(j*n+i)*2]=i-H;g[(j*n+i)*2+1]=j-H}
 const frei=k?(E[k-1]-2*S[k]-(k===1?V/4:S[k-1]))/S[k]:-1,idx=[];
 for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=Math.max(Math.abs(i-H),Math.abs(i+1-H),Math.abs(j-H),Math.abs(j+1-H));if(a<=frei)continue;const q=j*n+i;idx.push(q,q+n,q+1,q+1,q+n,q+n+1)}
 const v=gl.createVertexArray();gl.bindVertexArray(v);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,g,gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);
 gl.bindVertexArray(null);return{v,b,ib,n:idx.length}});
/* Nahring: exakte Höhen, zeilenweise nachgebaut (≈ 24 Zeilen je Bild), dann auf einmal getauscht */
const nd=new Float32Array(NN*NN*4),t4=new Float32Array(4),m4=new Float32Array(4);let nahC=null,ziel=null,zeile=0;
function baueZeilen(k){for(let n=0;n<k&&zeile<NN;n++,zeile++)for(let i=0;i<NN;i++){const x=ziel[0]+(i-H0)*S[0],z=ziel[1]+(zeile-H0)*S[0];saat(x,z,t4,0,true);nd.set([t4[0]+t4[1],t4[1],t4[2],saatM?saatM(x,z,m4,0,true)[0]:0],(zeile*NN+i)*4)}
 if(zeile>=NN){gl.bindTexture(gl.TEXTURE_2D,ntT);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,NN,NN,gl.RGBA,gl.FLOAT,nd);nahC=ziel;ziel=null}}
function mitte(z){const s=S[0];return[Math.round((z.x0+z.x1)/2/s)*s,Math.round((z.z0+z.z1)/2/s)*s]}
function aktualisiere(z){const m=mitte(z);if(!nahC){ziel=m;zeile=0;baueZeilen(NN);return}
 if(!ziel&&(m[0]!==nahC[0]||m[1]!==nahC[1])){ziel=m;zeile=0}if(ziel)baueZeilen(24)}
function zeichne(setup,z){if(!nahC)return;gl.useProgram(p.p);const u=p.u;setup(u);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,htT);gl.uniform1i(u.HT,0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,ntT);gl.uniform1i(u.NT,1);
 const m=mitte(z);let innen=[z.x0+.01,z.z0+.01,z.x1-.01,z.z1-.01];
 ringe.forEach((r,k)=>{const C=k?[Math.round(m[0]/S[k])*S[k],Math.round(m[1]/S[k])*S[k]]:nahC;
  gl.uniform1i(u.NAH,k?0:1);gl.uniform2fv(u.C,C);gl.uniform1f(u.SP,S[k]);gl.uniform1f(u.SENK,SENK[k]);gl.uniform4fv(u.LOCH,innen);
  gl.bindVertexArray(r.v);gl.drawElements(gl.TRIANGLES,r.n,gl.UNSIGNED_SHORT,0);const e=E[k]-.01;innen=[C[0]-e,C[1]-e,C[0]+e,C[1]+e]});
 gl.bindVertexArray(null)}
function dispose(){gl.deleteProgram(p.p);gl.deleteTexture(htT);gl.deleteTexture(ntT);for(const r of ringe){gl.deleteVertexArray(r.v);gl.deleteBuffer(r.b);gl.deleteBuffer(r.ib)}}
return{aktualisiere,zeichne,dispose}}
