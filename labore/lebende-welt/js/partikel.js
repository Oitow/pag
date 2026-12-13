/* partikel.js – GPU-Partikel: Spritzer, Erdbrocken, Staub (Zustand in Float-Texturen, Update per Fragment-Pass, Zeichnen per gl.POINTS)
 * Vertrag: createPartikel(ktx,{N,CS,zufall,daten(),ursprung()}) → {neu(x,y,z,t,staerke,masse), schritt(dt,texA,px,pz), zeichne(VP,eye,DP), ablageTex, luft, aktiv, reset(), dispose()}
 *   Positionen in Weltmetern; ursprung() = Zonen-Ursprung [x,z] in Metern (Phase 5 „Größe“) → Textur A/Ablage in Zonenzellen (Uniform ZO).
 *   t: 0 Staub · 1 Spritzer · 2 Brocken (trägt masse in m³; wird beim Spawn aus dem Gitter genommen, beim Landen zurückgegeben)
 * Masse bleibt erhalten: Entnahme/Ablage laufen über eine additive 16F-Ablage-Textur (Höhe in m); sim.ablage(tex) addiert sie auf die Sandschicht.
 * Zustand je Partikel: P=(xyz,Restzeit) · V=(Geschwindigkeit) · S=(Typ,Marke 0|1 neu|2 gelandet|3 Entnahme,Masse). */
export function createPartikel(ktx,{N,CS,zufall,daten,ursprung=()=>[0,0],G=9.81,K=128}){
const {gl,prog,vollbildVS:VS,leerVAO,bindTex}=ktx,W=N*CS,AR=CS*CS,M=K*K,F=x=>Number.isInteger(x)?x+'.':''+x; // GLSL-Float-Literal
const aus={aktiv:false,luft:0,ablageTex:null,neu(){},schritt(){},zeichne(){},reset(){},dispose(){}};
const nearest=()=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)};
function satz(){const t=[0,1,2].map(()=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);nearest();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,K,K,0,gl.RGBA,gl.FLOAT,null);return x});
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);t.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0));
 gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1,gl.COLOR_ATTACHMENT2]);return{t,f,ok:gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE}}
const sets=[satz(),satz()];
const aT=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,aT);nearest();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,N,N,0,gl.RGBA,gl.HALF_FLOAT,null);
const aF=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,aF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,aT,0);
const aOk=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
gl.bindFramebuffer(gl.FRAMEBUFFER,null);
if(!sets[0].ok||!sets[1].ok||!aOk){console.warn('Partikel: Float-MRT/16F-Ablage nicht möglich – Partikel aus');return aus}
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;const int K=${K};const float CS=${F(CS)},W=${F(W)},G=${F(G)},AR=${F(AR)};`;
const pUp=prog(VS,HEAD+`uniform sampler2D P,V,S,A;uniform float DT;uniform vec2 ZO;
layout(location=0)out vec4 oP;layout(location=1)out vec4 oV;layout(location=2)out vec4 oS;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(P,c,0),v=texelFetch(V,c,0),s=texelFetch(S,c,0);
 if(s.y>1.5&&s.y<2.5){p=vec4(0);v=vec4(0);s=vec4(0);}
 else if(p.w>0.){
  if(s.y>.5&&s.y<1.5)s.y=3.;
  else{if(s.y>2.5)s.y=0.;
   float ty=s.x,gk=ty<.5?.15:(ty<1.5?.8:1.);v.y-=G*gk*DT;v.xyz*=exp(-DT*(ty<.5?1.8:.15));
   p.xyz+=v.xyz*DT;p.w-=DT;p.xz=clamp(p.xz,ZO+.1,ZO+W-.1);
   vec4 a=texelFetch(A,ivec2(clamp((p.xz-ZO)/CS,0.,float(${N-1}))),0);float h=a.x+a.y+(ty>.5&&ty<1.5?a.z:0.);
   bool land=p.y<h&&v.y<0.;
   if(s.z>0.){if(land||p.w<=0.){p.y=h;s.y=2.;}}
   else if(land||p.w<=0.){p=vec4(0);v=vec4(0);s=vec4(0);}}}
 oP=p;oV=v;oS=s;}`);
const pDep=prog(`#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D P,S;uniform vec2 ZO;out float vD;
void main(){ivec2 c=ivec2(gl_VertexID%${K},gl_VertexID/${K});vec4 p=texelFetch(P,c,0),s=texelFetch(S,c,0);
 float v=(s.y>1.5&&s.y<2.5)?s.z/${F(AR)}:(s.y>2.5?-s.z/${F(AR)}:0.);vD=v;
 if(v==0.){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;return;}
 gl_Position=vec4((floor(clamp((p.xz-ZO)/${F(CS)},0.,float(${N-1})))+.5)/${N}.*2.-1.,0,1);gl_PointSize=1.;}`,
 `#version 300 es
precision highp float;in float vD;out vec4 o;void main(){o=vec4(vD,0,0,1);}`);
const pDr=prog(`#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D P,S;uniform mat4 VP;uniform vec3 CAM;uniform float DP;out vec4 vc;
void main(){ivec2 c=ivec2(gl_VertexID%${K},gl_VertexID/${K});vec4 p=texelFetch(P,c,0),s=texelFetch(S,c,0);
 if(p.w<=0.){gl_Position=vec4(2,2,2,1);gl_PointSize=1.;vc=vec4(0);return;}
 float sz=34.;vc=vec4(.78,.68,.5,clamp(p.w*1.5,0.,.6));
 if(s.x>.5&&s.x<1.5){vc=vec4(.85,.95,1,.9);sz=24.;}else if(s.x>1.5){vc=vec4(.45,.32,.2,1);sz=30.;}
 gl_Position=VP*vec4(p.xyz,1);gl_PointSize=clamp(sz/distance(p.xyz,CAM),1.,8.)*DP;}`,
 `#version 300 es
precision highp float;in vec4 vc;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25||vc.a<=0.)discard;o=vc;}`);
/* CPU-Schatten + zwei Ringe (Brocken getrennt, damit Masse nie überschrieben wird); zusammenhängende Läufe werden gebündelt hochgeladen */
const sh=[new Float32Array(M*4),new Float32Array(M*4),new Float32Array(M*4)];
const ring=(lo,hi)=>({lo,hi,p:lo,a:0,e:0}),rA=ring(0,M*3/4),rB=ring(M*3/4,M);let cur=0;
function sub(t,x,y,w,h,arr){gl.bindTexture(gl.TEXTURE_2D,t);gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,w,h,gl.RGBA,gl.FLOAT,arr)}
function hoch(a,b){for(let i=0;i<3;i++){const t=sets[cur].t[i],d=sh[i],r0=(a/K)|0,r1=((b-1)/K)|0;
 if(r0===r1)sub(t,a%K,r0,b-a,1,d.subarray(a*4,b*4));
 else{sub(t,a%K,r0,K-a%K,1,d.subarray(a*4,(r0+1)*K*4));if(r1>r0+1)sub(t,0,r0+1,K,r1-r0-1,d.subarray((r0+1)*K*4,r1*K*4));sub(t,0,r1,b-r1*K,1,d.subarray(r1*K*4,b*4))}}}
function leer(r){if(r.e>r.a)hoch(r.a,r.e);r.a=r.e=0}
function neu(x,y,z,t=1,vs=1,masse=0){const R=masse>0?rB:rA,rz=zufall,jx=(rz()-.5)*.3,jz=(rz()-.5)*.3;
 if(masse>0){const o=ursprung(),ix=Math.round((x-o[0])/CS),iz=Math.round((z-o[1])/CS);if(ix<1||iz<1||ix>N-2||iz>N-2||!(daten()[(iz*N+ix)*4+1]>=.12))return}
 if(R.p>=R.hi)R.p=R.lo;const k=R.p++;if(R.e<=R.a||k!==R.e){leer(R);R.a=k}R.e=k+1;
 let vx,vy,vz,life;
 if(t===1){vx=(rz()-.5)*1.6*vs;vy=(1.2+rz()*1.8)*vs;vz=(rz()-.5)*1.6*vs;life=.5+rz()*.5}
 else if(t===2){const w=rz()*6.2832,sp=1.2+rz()*2;vx=Math.cos(w)*sp;vz=Math.sin(w)*sp;vy=2.5+rz()*2.5;life=12}
 else{vx=(rz()-.5)*.8;vy=rz()*.8;vz=(rz()-.5)*.8;life=.6+rz()*.8}
 sh[0].set([x+jx,y+.05,z+jz,life],k*4);sh[1].set([vx,vy,vz,0],k*4);sh[2].set([t,masse>0?1:0,masse,0],k*4)}
let snap=null,snapO='',tS=0,tL=0,luft=0;const rb=new Float32Array(M*4);
function staub(px,pz){const d=daten(),o=ursprung(),oS=o+'';if(!snap||oS!==snapO){snap=snap||new Float32Array(N*N);snapO=oS;for(let i=0;i<N*N;i++)snap[i]=d[i*4+1];return}   // Zone verschoben → neu vergleichen
 const R=20/CS,cx=(px-o[0])/CS,cz=(pz-o[1])/CS;let n=0;
 for(let s=0;s<300&&n<10;s++){const ix=Math.round(cx+(zufall()-.5)*2*R),iz=Math.round(cz+(zufall()-.5)*2*R);if(ix<1||iz<1||ix>N-2||iz>N-2)continue;
  const k=iz*N+ix;if(d[k*4+1]-snap[k]<-.003){neu(ix*CS+o[0],d[k*4]+d[k*4+1],iz*CS+o[1],0);n++}}
 for(let i=0;i<N*N;i++)snap[i]=d[i*4+1]}
function schritt(dt,texA,px=0,pz=0){leer(rA);leer(rB);
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);const src=sets[cur],dst=sets[1-cur];
 gl.useProgram(pUp.p);gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,K,K);
 bindTex(pUp.u,'P',0,src.t[0]);bindTex(pUp.u,'V',1,src.t[1]);bindTex(pUp.u,'S',2,src.t[2]);bindTex(pUp.u,'A',3,texA);gl.uniform1f(pUp.u.DT,dt);const zo=ursprung();gl.uniform2fv(pUp.u.ZO,zo);
 gl.bindVertexArray(leerVAO);gl.drawArrays(gl.TRIANGLES,0,3);cur=1-cur;
 gl.useProgram(pDep.p);gl.bindFramebuffer(gl.FRAMEBUFFER,aF);gl.viewport(0,0,N,N);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);bindTex(pDep.u,'P',0,sets[cur].t[0]);bindTex(pDep.u,'S',1,sets[cur].t[2]);gl.uniform2fv(pDep.u.ZO,zo);gl.drawArrays(gl.POINTS,0,M);gl.disable(gl.BLEND);
 if((tL+=dt)>.5){tL=0;gl.bindFramebuffer(gl.FRAMEBUFFER,sets[cur].f);gl.readBuffer(gl.COLOR_ATTACHMENT2);gl.readPixels(0,0,K,K,gl.RGBA,gl.FLOAT,rb);gl.readBuffer(gl.COLOR_ATTACHMENT0);
  let m=0;for(let i=0;i<M;i++)if(rb[i*4+2]>0&&rb[i*4+1]!==2)m+=rb[i*4+2];luft=m}
 if((tS+=dt)>.2){tS=0;staub(px,pz)}}
function zeichne(VP,eye,DP){gl.useProgram(pDr.p);gl.uniformMatrix4fv(pDr.u.VP,false,VP);gl.uniform3fv(pDr.u.CAM,eye);gl.uniform1f(pDr.u.DP,DP);
 bindTex(pDr.u,'P',0,sets[cur].t[0]);bindTex(pDr.u,'S',1,sets[cur].t[2]);gl.bindVertexArray(leerVAO);gl.drawArrays(gl.POINTS,0,M)}
function reset(){for(const s of sets)for(const t of s.t){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,K,K,0,gl.RGBA,gl.FLOAT,null)}
 for(const r of[rA,rB]){r.p=r.lo;r.a=r.e=0}snap=null;luft=0}
function dispose(){for(const s of sets){s.t.forEach(t=>gl.deleteTexture(t));gl.deleteFramebuffer(s.f)}gl.deleteTexture(aT);gl.deleteFramebuffer(aF);for(const q of[pUp,pDep,pDr])gl.deleteProgram(q.p)}
return{aktiv:true,neu,schritt,zeichne,reset,dispose,ablageTex:aT,get luft(){return luft}}}
