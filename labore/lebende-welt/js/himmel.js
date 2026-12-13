/* himmel.js – Himmel-Verlauf, Sonne/Mond, Tageszeit, gemeinsames Licht-GLSL (Schatten aus dem Höhenfeld)
 * Vertrag: createHimmel(ktx,{zeit}) → {zeit (0..24, frei setzbar), berechne(), setze(u), zeichne(cam,tanH,aspekt), dispose}
 *          lichtGlsl(N,CS,SC,fogK) → GLSL-Text (Uniforms CAM,FOG,ZEN,LS,SUNC,HO,HU,ZO; shade(), schatten(), fogit(), hs())
 *          ZO = Zonen-Ursprung in Metern: schatten() bekommt Weltpunkte und liest Textur A in Zonenzellen (Phase 5 „Größe“)
 * Reine Zahlen: berechne() hängt nur von `zeit` ab. Phase 2 „Schönheit“, docs/plaene/LEBENDE-WELT.md. */
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const nrm=v=>{const l=Math.hypot(...v)||1;return v.map(q=>q/l)};

export function lichtGlsl(N,CS,SC,fogK=.016/SC){return `precision highp sampler2D;uniform vec3 CAM,FOG,ZEN,LS,SUNC,HO,HU;uniform vec2 ZO;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 shade(vec3 c,vec3 n,float sh,float ao){float d=max(dot(n,LS),0.);return c*(mix(HU,HO,n.y*.5+.5)*ao+d*SUNC*sh);}
vec3 shade(vec3 c,vec3 n){return shade(c,n,1.,1.);}
vec3 fogit(vec3 c,vec3 w){return mix(c,FOG,1.-exp(-pow(distance(w,CAM)*${fogK.toFixed(4)},1.5)));}
float schatten(sampler2D A,vec3 p,float steps){float r=1.,j=hs(p.xz*91.);p.y+=.12;
 for(int i=0;i<12;i++){if(float(i)>=steps)break;float s=(.35+j*.12)*pow(1.38,float(i));vec3 q=p+LS*s;vec2 c=(q.xz-ZO)*${(1/CS).toFixed(4)};
  if(c.x<0.||c.y<0.||c.x>${N-1}.||c.y>${N-1}.)break;vec4 a=texelFetch(A,ivec2(c+.5),0);r=min(r,clamp(6.*(q.y-(a.x+a.y))/s,0.,1.));}
 return r;}`}

export function createHimmel(ktx,{zeit=10}={}){
const {gl,prog,vollbildVS,leerVAO}=ktx;
const H={zeit,sonne:[0,1,0],LS:[0,1,0],SUNC:[1,1,1],HO:[.5,.5,.5],HU:[.2,.2,.2],FOG:[.6,.7,.8],ZEN:[.3,.5,.8],tag:1,daemmer:0};
const FS=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec3 CX,CY,CZ,FOG,ZEN,SUN;uniform vec2 TA;uniform float TAG,DAE;
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 s=uv*2.-1.;vec3 d=normalize(CX*s.x*TA.x*TA.y+CY*s.y*TA.x-CZ);
 float y=max(d.y,0.);vec3 c=mix(FOG,ZEN,pow(y,.55));
 float sd=max(dot(d,SUN),0.);vec3 warm=mix(vec3(1.,.9,.7),vec3(1.,.5,.25),DAE);
 c+=warm*(pow(sd,6.)*.22+pow(sd,60.)*.35)*smoothstep(-.15,.1,SUN.y);
 c=mix(c,warm*1.6,smoothstep(.9985,.9992,sd)*smoothstep(-.05,.05,SUN.y));
 vec2 sp=d.xz/(d.y+1.3)*260.;c+=vec3(.9)*step(.992,hs(floor(sp)))*(1.-TAG)*step(0.,d.y);
 o=vec4(c,1);}`;
const p=prog(vollbildVS,FS);
function berechne(){const a=(H.zeit-6)/24*Math.PI*2,sun=nrm([Math.cos(a)*.9,Math.sin(a)*.75+.1,.35]),el=sun[1];
 const tag=sm(-.12,.22,el),dae=Math.exp(-Math.pow((el-.02)/.16,2));
 H.sonne=sun;H.tag=tag;H.daemmer=dae;
 H.FOG=mix(mix([.03,.045,.1],[.62,.75,.82],tag),[.95,.58,.4],dae*.55);
 H.ZEN=mix([.012,.02,.06],[.25,.5,.85],tag);
 const sI=sm(0,.15,el),mI=sm(0,.2,-el);
 H.LS=el>=0?sun:sun.map(q=>-q);
 const sc=mix([1,.92,.78],[1,.55,.28],dae);
 H.SUNC=sc.map((q,i)=>q*.82*sI+[.2,.26,.42][i]*.75*mI);
 H.HO=mix(mix([.09,.12,.25],[.372,.434,.52],tag),[.5,.38,.34],dae*.25);
 H.HU=mix([.04,.04,.08],[.186,.18,.167],tag);
 return H}
function setze(u){const g=(n,v)=>{u[n]&&gl.uniform3fv(u[n],v)};g('FOG',H.FOG);g('ZEN',H.ZEN);g('LS',H.LS);g('SUNC',H.SUNC);g('HO',H.HO);g('HU',H.HU)}
function zeichne(cam,tanH,asp){gl.useProgram(p.p);const u=p.u;gl.uniform3fv(u.CX,cam.x);gl.uniform3fv(u.CY,cam.y);gl.uniform3fv(u.CZ,cam.z);
 gl.uniform3fv(u.FOG,H.FOG);gl.uniform3fv(u.ZEN,H.ZEN);gl.uniform3fv(u.SUN,H.sonne);gl.uniform2f(u.TA,tanH,asp);gl.uniform1f(u.TAG,H.tag);gl.uniform1f(u.DAE,H.daemmer);
 gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(leerVAO);gl.drawArrays(gl.TRIANGLES,0,3)}
const dispose=()=>gl.deleteProgram(p.p);
return Object.assign(H,{berechne,setze,zeichne,dispose})}
