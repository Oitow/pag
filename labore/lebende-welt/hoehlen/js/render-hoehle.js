/* render-hoehle.js – wie ../../js/render.js + Decken: zweites Netz (Unterseite + Oberseite) aus Textur D, Boden unter Decke dunkel,
 * Staub-Partikel (t=2), Kamera stößt nicht durch Fels, Pick trifft Boden/Decke/Wand über fest(x,y,z).
 * Vertrag: createRender(ktx,{N,CS,oberflaeche,fest,zufall}) → {neueWelt({RA,baeume}), partikel(x,y,z,t), partikelSchritt(dt), bild(szene+texD), pick(cx,cy), dispose}
 * Herkunft: lokale Kopie von labore/lebende-welt/js/render.js (Phase 7, Unterlabor hoehlen). Wunsch an den Kern: Hook für Zusatz-Netze vor dem Nachbearbeiten. */
export function createRender(ktx,{N,CS,oberflaeche,fest=null,zufall,G=9.81}){
const {gl,prog,bindTex,canvas:cv,vollbildVS:VS,leerVAO:emptyVAO}=ktx,WORLD=N*CS,SC=WORLD/64;
const COMMON=`uniform vec3 CAM,FOG;const vec3 Ls=normalize(vec3(.45,.8,.35));
vec3 shade(vec3 c,vec3 n){float d=max(dot(n,Ls),0.);vec3 h=mix(vec3(.30,.29,.27),vec3(.60,.70,.84),n.y*.5+.5);return c*(h*.62+d*vec3(1.,.92,.78)*.82);}
float KD=0.;   // 1 = unter einer Decke → Nebel wird Dunkelheit
vec3 fogit(vec3 c,vec3 w){return mix(c,mix(FOG,vec3(.03,.035,.04),KD),1.-exp(-pow(distance(w,CAM)*${(.016/SC).toFixed(4)},1.5)));}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
// Licht unter Decken: 1 = offen, fällt ab mit dem Abstand zur nächsten Öffnung (4 Richtungen, bis 3 m)
const LICHT=`float licht(ivec2 c){vec4 d=texelFetch(D,c,0);if(d.y<=0.)return 1.;float L=0.;
 for(int k=0;k<4;k++){ivec2 o=k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1);
  for(int s=1;s<=${Math.round(3/CS)};s++){ivec2 q=clamp(c+o*s,ivec2(0),ivec2(${N-1}));if(texelFetch(D,q,0).y>0.)continue;vec4 a=texelFetch(A,q,0);
   if(a.x+a.y<d.x-.3)L=max(L,1.-float(s)/${(Math.round(3/CS)+1).toFixed(1)});break;}}return L;}`;
const TERR_VS=`#version 300 es
precision highp float;precision highp sampler2D;layout(location=0)in vec2 g;layout(location=1)in vec2 ra;uniform sampler2D A,D;uniform mat4 VP;out vec3 vC,vN,vW;out float vK;${LICHT}
float H(ivec2 c){vec4 a=texelFetch(A,clamp(c,ivec2(0),ivec2(${N-1})),0);return a.x+a.y;}
void main(){ivec2 c=ivec2(g);vec4 t=texelFetch(A,c,0);float h=t.x+t.y;
vec3 n=normalize(vec3(H(c-ivec2(1,0))-H(c+ivec2(1,0)),${2*CS},H(c-ivec2(0,1))-H(c+ivec2(0,1))));vec3 p=vec3(g.x*${CS},h,g.y*${CS});
vec3 gr=mix(vec3(.27,.42,.16),vec3(.42,.52,.2),ra.x),rk=mix(vec3(.40,.38,.35),vec3(.56,.53,.48),ra.x);
vec3 col=mix(gr,rk,smoothstep(.22,.45,1.-n.y));col=mix(col,rk*.85,ra.y);
vec3 sd=mix(vec3(.88,.76,.53),vec3(.80,.67,.45),ra.x);sd=mix(sd,sd*vec3(.62,.6,.58),clamp(t.w,0.,1.));
col=mix(col,sd,smoothstep(.01,.08,t.y));col*=mix(1.,.72,smoothstep(.02,.6,t.z));vK=1.-licht(c);col*=1.-.58*vK;vC=col;vN=n;vW=p;gl_Position=VP*vec4(p,1);}`;
const TERR_FS=`#version 300 es
precision highp float;${COMMON}in vec3 vC,vN,vW;in float vK;out vec4 o;
void main(){KD=vK;float dn=hs(floor(vW.xz*24.))*.08+hs(floor(vW.xz*6.))*.05;o=vec4(fogit(shade(vC*(.9+dn),normalize(vN)),vW),1);}`;
const WAT_VS=`#version 300 es
precision highp float;precision highp sampler2D;layout(location=0)in vec2 g;uniform sampler2D A,D;uniform mat4 VP;out vec3 vN,vW;out float vD,vF,vK;float s0;${LICHT}
float H(ivec2 c){vec4 q=texelFetch(A,clamp(c,ivec2(0),ivec2(${N-1})),0);return q.z>.012?q.x+q.y+q.z:s0;}
void main(){ivec2 c=ivec2(g);vec4 t=texelFetch(A,c,0);float w=t.z;s0=t.x+t.y+w;
vec3 n=normalize(vec3(H(c-ivec2(1,0))-H(c+ivec2(1,0)),${2*CS},H(c-ivec2(0,1))-H(c+ivec2(0,1))));
vK=1.-licht(c);vW=vec3(g.x*${CS},s0-.06*(1.-smoothstep(.004,.03,w)),g.y*${CS});vN=n;vD=w;vF=length(n.xz)*1.6;gl_Position=VP*vec4(vW,1);}`;
const WAT_FS=`#version 300 es
precision highp float;${COMMON}uniform float TM;in vec3 vN,vW;in float vD,vF,vK;out vec4 o;
void main(){if(vD<=.002)discard;KD=vK;vec3 n=normalize(vN+vec3(sin(vW.x*3.+TM*2.)*.03,0,cos(vW.z*3.3+TM*1.7)*.03)),V=normalize(CAM-vW);
float fr=pow(1.-max(dot(n,V),0.),3.);vec3 c=mix(vec3(.28,.58,.56),vec3(.05,.2,.27),smoothstep(0.,1.2,vD));
c=mix(c,vec3(.72,.84,.93),fr*.6)+pow(max(dot(reflect(-V,n),Ls),0.),70.)*.9;c=mix(c,vec3(.92),clamp(vF-.15,0.,.55));c*=1.-.7*KD;
o=vec4(fogit(c,vW),clamp(.4+vD*1.3,0.,.9)*smoothstep(.003,.03,vD));}`;
const MESH_VS=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;uniform mat4 VP,MM;out vec3 vC,vN,vW;
void main(){vec4 w=MM*vec4(p,1);vW=w.xyz;vN=mat3(MM)*n;vC=c;gl_Position=VP*w;}`;
const MESH_FS=`#version 300 es
precision highp float;${COMMON}in vec3 vC,vN,vW;out vec4 o;void main(){o=vec4(fogit(shade(vC,normalize(vN)),vW),1);}`;
// Decke: MODE 0 = Unterseite (Deckenunterkante), 1 = Oberseite. Randpunkte ohne Decke: Unterseite läuft flach weiter,
// Oberseite folgt dem Gelände, aber nicht tiefer als die Unterseite → Höhlenmund und Brückenbogen bleiben offen.
const DK_VS=`#version 300 es
precision highp float;precision highp sampler2D;layout(location=0)in vec2 g;layout(location=1)in vec2 ra;uniform sampler2D A,D;uniform mat4 VP;uniform int MODE;out vec3 vC,vN,vW;out float vF,vK;${LICHT}
float lichtR(ivec2 c){if(texelFetch(D,c,0).y>0.)return licht(c);float L=1.;for(int k=0;k<4;k++){ivec2 n=clamp(c+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),ivec2(${N-1}));if(texelFetch(D,n,0).y>0.)L=min(L,licht(n));}return L;}
float Hm(ivec2 c,out float f){c=clamp(c,ivec2(0),ivec2(${N-1}));vec4 d=texelFetch(D,c,0),a=texelFetch(A,c,0);
 if(d.y>0.){f=1.;return MODE==0?d.x:d.x+d.y+d.z;}
 float n=0.,su=0.,st=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec4 q=texelFetch(D,clamp(c+ivec2(i,j),ivec2(0),ivec2(${N-1})),0);if(q.y>0.){n++;su+=q.x;st+=q.x+q.y+q.z;}}
 if(n<.5){f=0.;return a.x+a.y;}f=1.;su/=n;st/=n;return MODE==0?su:clamp(a.x+a.y,su,st);}
void main(){ivec2 c=ivec2(g);float f,ff;float h=Hm(c,f);
 vec3 n=normalize(vec3(Hm(c-ivec2(1,0),ff)-Hm(c+ivec2(1,0),ff),${2*CS},Hm(c-ivec2(0,1),ff)-Hm(c+ivec2(0,1),ff)));if(MODE==0)n=-n;
 vec3 p=vec3(g.x*${CS},h,g.y*${CS});vec4 d=texelFetch(D,c,0);
 vec3 rk=mix(vec3(.40,.38,.35),vec3(.56,.53,.48),ra.x),gr=mix(vec3(.27,.42,.16),vec3(.42,.52,.2),ra.x),col;
 if(MODE==0)col=rk*.75;else{col=mix(gr,rk,smoothstep(.22,.45,1.-n.y));col=mix(col,mix(vec3(.88,.76,.53),vec3(.80,.67,.45),ra.x),smoothstep(.01,.08,d.z));}
 vC=col;vN=n;vW=p;vF=f;vK=MODE==0?1.-lichtR(c):0.;if(MODE==0)col*=1.-.4*vK;gl_Position=VP*vec4(p,1);}`;
const DK_FS=`#version 300 es
precision highp float;${COMMON}in vec3 vC,vN,vW;in float vF,vK;out vec4 o;
void main(){if(vF<.999)discard;KD=vK;float dn=hs(floor(vW.xz*24.))*.08+hs(floor(vW.xz*6.))*.05;o=vec4(fogit(shade(vC*(.9+dn),normalize(vN)),vW),1);}`;
const PT_VS=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec4 c;uniform mat4 VP;uniform vec3 CAM;uniform float DP;out vec4 vc;
void main(){vc=c;gl_Position=VP*vec4(p,1);gl_PointSize=clamp(24./distance(p,CAM),1.,6.)*DP;}`;
const PT_FS=`#version 300 es
precision highp float;in vec4 vc;out vec4 o;void main(){vec2 q=gl_PointCoord-.5;if(dot(q,q)>.25)discard;o=vc;}`;
const POST=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D S;uniform vec2 LR;uniform int PS2;
const float Bm[16]=float[](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
void main(){vec3 c=texture(S,uv).rgb;if(PS2>0){ivec2 px=ivec2(uv*LR);c=floor(c*31.+Bm[(px.y&3)*4+(px.x&3)]/16.-.47+.5)/31.;}o=vec4(c,1);}`;
const pT=prog(TERR_VS,TERR_FS),pW=prog(WAT_VS,WAT_FS),pM=prog(MESH_VS,MESH_FS),pP=prog(PT_VS,PT_FS),pDk=prog(DK_VS,DK_FS),pPost=prog(VS,POST);
function vao(attrs,idx){const v=gl.createVertexArray();gl.bindVertexArray(v);const bufs=[];
 attrs.forEach(([data,size,dyn],loc)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,dyn?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,0,0);bufs.push(b)});
 if(idx){const b=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)}gl.bindVertexArray(null);return{v,bufs}}
const gXY=new Float32Array(N*N*2);for(let z=0;z<N;z++)for(let x=0;x<N;x++){gXY[(z*N+x)*2]=x;gXY[(z*N+x)*2+1]=z}
const gIdx=new Uint32Array((N-1)*(N-1)*6);{let k=0;for(let z=0;z<N-1;z++)for(let x=0;x<N-1;x++){const i=z*N+x;gIdx.set([i,i+N,i+1,i+1,i+N,i+N+1],k);k+=6}}
function Mesh(){this.p=[];this.n=[];this.c=[]}
Mesh.prototype.tri=function(a,b,c,col,h){const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...n)||1;n=n.map(q=>q/l);
 if(n[0]*h[0]+n[1]*h[1]+n[2]*h[2]<0)n=n.map(q=>-q);for(const q of[a,b,c]){this.p.push(...q);this.n.push(...n);this.c.push(...col)}};
Mesh.prototype.cyl=function(x,y,z,r0,r1,h,seg,col){for(let s=0;s<seg;s++){const a0=s/seg*6.2832,a1=(s+1)/seg*6.2832,b0=[x+Math.cos(a0)*r0,y,z+Math.sin(a0)*r0],b1=[x+Math.cos(a1)*r0,y,z+Math.sin(a1)*r0],
 t0=[x+Math.cos(a0)*r1,y+h,z+Math.sin(a0)*r1],t1=[x+Math.cos(a1)*r1,y+h,z+Math.sin(a1)*r1],am=(a0+a1)/2,hn=[Math.cos(am),r0>r1?.5:0,Math.sin(am)];
 this.tri(b0,b1,t1,col,hn);if(r1>0)this.tri(b0,t1,t0,col,hn);this.tri([x,y,z],b0,b1,col,[0,-1,0]);if(r1>0)this.tri([x,y+h,z],t0,t1,col,[0,1,0])}};
Mesh.prototype.ball=function(x,y,z,rx,ry,rz,col){const pt=(i,j)=>{const t=i/5*Math.PI,f=j/8*6.2832;return[x+Math.sin(t)*Math.cos(f)*rx,y+Math.cos(t)*ry,z+Math.sin(t)*Math.sin(f)*rz]};
 for(let i=0;i<5;i++)for(let j=0;j<8;j++){const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1),m=[(a[0]+c[0])/2-x,(a[1]+c[1])/2-y,(a[2]+c[2])/2-z];this.tri(a,b,c,col,m);this.tri(a,c,d,col,m)}};
Mesh.prototype.gl=function(){return{...vao([[new Float32Array(this.p),3],[new Float32Array(this.n),3],[new Float32Array(this.c),3]]),count:this.p.length/3}};
const MP=1500,pp=new Float32Array(MP*3).fill(-999),pv=new Float32Array(MP*3),plife=new Float32Array(MP),pg=new Float32Array(MP),pc=new Float32Array(MP*4);let pi=0;
function spawn(x,y,z,t){const k=pi;pi=(pi+1)%MP;pp[k*3]=x+(zufall()-.5)*.3;pp[k*3+1]=y+.05;pp[k*3+2]=z+(zufall()-.5)*.3;
 pg[k]=t===2?.08:.8;if(t===2){pv.set([(zufall()-.5)*1.2,(zufall()-.3)*.8,(zufall()-.5)*1.2],k*3);const b=.5+zufall()*.15;pc.set([b*1.15,b*1.08,b,.55],k*4);plife[k]=1.5+zufall()*1.5;return}
 if(t){pv.set([(zufall()-.5)*1.6,1.2+zufall()*1.8,(zufall()-.5)*1.6],k*3);pc.set([.85,.95,1,.9],k*4)}else{pv.set([(zufall()-.5)*.8,zufall()*.8,(zufall()-.5)*.8],k*3);const b=.85+zufall()*.12;pc.set([b,b*.84,b*.58,1],k*4)}plife[k]=.5+zufall()*.5}
let gridV,treeV,playerV,ptV,stoneV,woodV;
function neueWelt({RA,baeume}){
 if(!gridV)gridV=vao([[gXY,2],[RA,2,1]],gIdx);else{gl.bindBuffer(gl.ARRAY_BUFFER,gridV.bufs[1]);gl.bufferSubData(gl.ARRAY_BUFFER,0,RA)}
 const m=new Mesh();for(const[x,y,z,s,dead,h1,h2]of baeume){m.cyl(x,y,z,.2*s,.12*s,1.8*s,6,[.36,.25,.16]);if(dead){m.cyl(x,y+1.8*s,z,.12*s,.05*s,2.4*s,5,[.42,.33,.24]);continue}
  const g=[.16+h1*.06,.33+h2*.1,.15];[[1.3,1.8,2.4],[2.6,1.4,2.1],[3.8,1,1.8],[4.9,.6,1.4]].forEach(([b,r,h],k)=>m.cyl(x,y+b*s,z,r*s,0,h*s,7,g.map(q=>q*(1+k*.08))))}
 treeV=m.gl();}
const q=new Mesh(),j=[.93,.47,.18];q.cyl(-.11,0,0,.09,.08,.82,6,[.18,.2,.26]);q.cyl(.11,0,0,.09,.08,.82,6,[.18,.2,.26]);q.cyl(0,.78,0,.25,.21,.68,8,j);
  q.cyl(-.3,.82,0,.06,.06,.6,5,j);q.cyl(.3,.82,0,.06,.06,.6,5,j);q.ball(0,1.62,0,.15,.17,.15,[.9,.72,.58]);q.ball(0,1.06,-.24,.17,.2,.09,[.3,.36,.3]);playerV=q.gl();const s1=new Mesh();s1.ball(0,0,0,1,1,1,[.5,.49,.46]);stoneV=s1.gl();const w1=new Mesh();w1.ball(0,0,0,1,1,1,[.55,.37,.2]);woodV=w1.gl();ptV=vao([[pp,3,1],[pc,4,1]])
function pick(cx,cy){if(!cam)return null;const t=Math.tan(.525),nx=(cx/innerWidth)*2-1,ny=1-(cy/innerHeight)*2,a=sc.w/sc.h;
 let d=[-cam.z[0]+cam.x[0]*nx*t*a+cam.y[0]*ny*t,-cam.z[1]+cam.x[1]*nx*t*a+cam.y[1]*ny*t,-cam.z[2]+cam.x[2]*nx*t*a+cam.y[2]*ny*t];const l=Math.hypot(...d);d=d.map(q=>q/l);
 for(let s=.3;s<120*SC;s+=.08){const x=cam.e[0]+d[0]*s,y=cam.e[1]+d[1]*s,z=cam.e[2]+d[2]*s;if(x<0||z<0||x>WORLD||z>WORLD)continue;if(fest?fest(x,y,z):y<=oberflaeche(x,z))return[x,y,z]}return null}
function persp(f,a,n,fa){const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]}
function look(e,c){let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]],l=Math.hypot(...z);z=z.map(q=>q/l);let x=[z[2],0,-z[0]];l=Math.hypot(...x);x=x.map(q=>q/l);const y=[z[1]*x[2]-z[2]*x[1],z[2]*x[0]-z[0]*x[2],z[0]*x[1]-z[1]*x[0]];
 cam={e,x,y,z};return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]}
function mul(a,b){const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
let cam=null;
const sc={t:gl.createTexture(),f:gl.createFramebuffer(),d:gl.createRenderbuffer(),w:0,h:0};
function target(PS2){const W=Math.round(innerWidth*devicePixelRatio),H=Math.round(innerHeight*devicePixelRatio);if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
 const k=PS2?Math.min(1,Math.sqrt(640*448/(W*H))):1,w=Math.round(W*k),h=Math.round(H*k);
 if(w!==sc.w||h!==sc.h){sc.w=w;sc.h=h;gl.bindTexture(gl.TEXTURE_2D,sc.t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.bindRenderbuffer(gl.RENDERBUFFER,sc.d);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,sc.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,sc.t,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,sc.d)}}
function partikelSchritt(dt){for(let k=0;k<MP;k++){if(plife[k]<=0)continue;plife[k]-=dt;pv[k*3+1]-=G*dt*pg[k];for(let a=0;a<3;a++)pp[k*3+a]+=pv[k*3+a]*dt;if(plife[k]<=0)pp[k*3+1]=-999}}
function bild(szene){const{px,py,pz,yaw,pitch,face,onG,moving,TM,objs,texA,texD,ps2:PS2}=szene;
 target(PS2);const tg=[px,py+1.3,pz],ch=Math.cos(pitch),eye=[px+Math.sin(yaw)*6.5*ch,py+1.3+Math.sin(pitch)*6.5,pz+Math.cos(yaw)*6.5*ch];eye[1]=Math.max(eye[1],py+.4);
 let nah=false;if(fest){const d=[eye[0]-tg[0],eye[1]-tg[1],eye[2]-tg[2]],L=Math.hypot(...d);for(let s=.3;s<L;s+=.12)if(fest(tg[0]+d[0]*s/L,tg[1]+d[1]*s/L,tg[2]+d[2]*s/L)){const t=Math.max(.35,s-.4);nah=t<1;for(let a=0;a<3;a++)eye[a]=tg[a]+d[a]*t/L;break}}   // Kamera bleibt in der Höhle
 const VP=mul(persp(1.05,sc.w/sc.h,.1,200*SC),look(eye,tg)),FOG=[.62,.75,.82];
 gl.bindFramebuffer(gl.FRAMEBUFFER,sc.f);gl.viewport(0,0,sc.w,sc.h);gl.clearColor(...FOG,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
 const uni=p=>{gl.useProgram(p.p);gl.uniformMatrix4fv(p.u.VP,false,VP);p.u.CAM&&gl.uniform3fv(p.u.CAM,eye);p.u.FOG&&gl.uniform3fv(p.u.FOG,FOG)};
 uni(pT);bindTex(pT.u,'A',0,texA);bindTex(pT.u,'D',1,texD);gl.bindVertexArray(gridV.v);gl.drawElements(gl.TRIANGLES,gIdx.length,gl.UNSIGNED_INT,0);
 uni(pDk);bindTex(pDk.u,'A',0,texA);bindTex(pDk.u,'D',1,texD);for(const m of[0,1]){gl.uniform1i(pDk.u.MODE,m);gl.drawElements(gl.TRIANGLES,gIdx.length,gl.UNSIGNED_INT,0)}
 uni(pM);gl.uniformMatrix4fv(pM.u.MM,false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);gl.bindVertexArray(treeV.v);gl.drawArrays(gl.TRIANGLES,0,treeV.count);
 const c=Math.cos(face),s=Math.sin(face),bob=onG?Math.abs(Math.sin(TM*9))*.05*Math.min(1,moving/3):0;gl.uniformMatrix4fv(pM.u.MM,false,[c,0,-s,0,0,1,0,0,s,0,c,0,px,py+bob,pz,1]);if(!nah){gl.bindVertexArray(playerV.v);gl.drawArrays(gl.TRIANGLES,0,playerV.count)}   // Kamera dicht am Kopf → Spieler ausblenden
 for(const o of objs){gl.uniformMatrix4fv(pM.u.MM,false,[o.r,0,0,0,0,o.r,0,0,0,0,o.r,0,o.x,o.y,o.z,1]);const v=o.holz?woodV:stoneV;gl.bindVertexArray(v.v);gl.drawArrays(gl.TRIANGLES,0,v.count)}
 gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
 uni(pW);bindTex(pW.u,'A',0,texA);bindTex(pW.u,'D',1,texD);gl.uniform1f(pW.u.TM,TM);gl.bindVertexArray(gridV.v);gl.drawElements(gl.TRIANGLES,gIdx.length,gl.UNSIGNED_INT,0);
 uni(pP);gl.uniform1f(pP.u.DP,sc.w/cv.width*devicePixelRatio);gl.bindVertexArray(ptV.v);gl.bindBuffer(gl.ARRAY_BUFFER,ptV.bufs[0]);gl.bufferSubData(gl.ARRAY_BUFFER,0,pp);gl.bindBuffer(gl.ARRAY_BUFFER,ptV.bufs[1]);gl.bufferSubData(gl.ARRAY_BUFFER,0,pc);gl.drawArrays(gl.POINTS,0,MP);
 gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.useProgram(pPost.p);bindTex(pPost.u,'S',0,sc.t);gl.uniform2f(pPost.u.LR,sc.w,sc.h);gl.uniform1i(pPost.u.PS2,PS2);gl.bindVertexArray(emptyVAO);gl.drawArrays(gl.TRIANGLES,0,3);
 return{w:sc.w,h:sc.h}}
function dispose(){for(const q of[pT,pW,pM,pP,pPost,pDk])gl.deleteProgram(q.p)}
return{neueWelt,partikel:spawn,partikelSchritt,bild,pick,dispose}}
