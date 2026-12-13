/* gras.js – instanzierte Grashalme (ein Draw-Call), nur auf Gras-Zellen nahe der Spielfigur
 * Vertrag: createGras(ktx,{N,CS,licht,R}) → {neueWelt(RA), zeichne(setup,texA,pl,TM,schritte), dispose, anzahl}
 *   pl in Weltmetern; setup(u) setzt auch ZO (Zonen-Ursprung, Meter) → Textur A/RA werden in Zonenzellen gelesen.
 *   `licht` = lichtGlsl(...)-Text aus himmel.js; `setup(u)` setzt VP/CAM/Licht-Uniforms (macht render.js).
 * Halme verschwinden auf Sand/Wasser/steilem Fels/Fels-Flecken (liest Textur A im Vertex-Shader) und biegen sich vom Spieler weg. */
export function createGras(ktx,{N,CS,licht,R=18}){
const {gl,prog,bindTex}=ktx,SP=.32,M=Math.ceil(2*R/SP),SPAN=M*SP,f3=x=>x.toFixed(3);
const VS=`#version 300 es
precision highp float;precision highp sampler2D;layout(location=0)in vec2 b;uniform sampler2D A,RA;uniform mat4 VP;uniform vec3 PL;uniform float TM,SHN;${licht}
out vec3 vC,vW;
void main(){int i=gl_InstanceID%${M},j=gl_InstanceID/${M};vec2 o=vec2(float(i),float(j))*${f3(SP)};
 vec2 r=vec2(hs(o*1.31+3.7),hs(o*2.17+9.1));o+=(r-.5)*${f3(SP)};
 vec2 w=o-${f3(SPAN)}*floor((o-PL.xz+${f3(SPAN/2)})/${f3(SPAN)});
 float dd=length(w-PL.xz);vec2 g=(w-ZO)*${(1/CS).toFixed(4)};ivec2 c0=ivec2(floor(g));vec2 f=g-vec2(c0);
 if(g.x<1.||g.y<1.||g.x>${N-2}.||g.y>${N-2}.||dd>${R.toFixed(1)}){gl_Position=vec4(0,0,2,1);return;}
 vec4 a=texelFetch(A,c0,0),bb=texelFetch(A,c0+ivec2(1,0),0),cc=texelFetch(A,c0+ivec2(0,1),0),d=texelFetch(A,c0+ivec2(1,1),0);
 float h0=a.x+a.y,h1=bb.x+bb.y,h2=cc.x+cc.y,h3=d.x+d.y;float h=mix(mix(h0,h1,f.x),mix(h2,h3,f.x),f.y);
 float sand=max(max(a.y,bb.y),max(cc.y,d.y)),wat=max(max(a.z,bb.z),max(cc.z,d.z));
 float slope=length(vec2(h1-h0+h3-h2,h2-h0+h3-h1))*${(1/(2*CS)).toFixed(4)};
 float rk=texelFetch(RA,c0,0).y;
 float ok=(1.-smoothstep(.004,.014,sand))*(1.-smoothstep(.0015,.006,wat))*(1.-smoothstep(.55,.9,slope))*(1.-smoothstep(.1,.4,rk));
 float hh=(.28+r.x*.34)*ok*(1.-smoothstep(${f3(R*.65)},${f3(R)},dd));
 if(hh<.02){gl_Position=vec4(0,0,2,1);return;}
 float ang=r.y*6.2832,ca=cos(ang),sa=sin(ang),wd=.045*(1.-b.y*.15);
 vec3 p=vec3(w.x,h-.03,w.y)+vec3(ca*b.x*wd,0,sa*b.x*wd);
 vec2 away=w-PL.xz;float push=smoothstep(1.3,.1,length(away));
 float t=b.y,bend=t*t;
 vec2 wind=vec2(sin(TM*1.6+w.x*.8+w.y*.5),cos(TM*1.3+w.y*.7))*.07;
 p.xz+=(normalize(away+vec2(1e-4))*push*.55+wind)*bend*hh*1.6;
 p.y+=t*hh*(1.-push*.55*bend);
 vec3 n=normalize(vec3(r.x-.5,1.6,r.y-.5));
 vec3 base=mix(vec3(.17,.3,.1),vec3(.24,.38,.13),r.x),tip=mix(vec3(.38,.52,.17),vec3(.55,.66,.27),r.y);
 float sh=schatten(A,vec3(w.x,h+.05,w.y),SHN);
 vC=shade(mix(base,tip,t),n,sh,.8+.2*t);vW=p;gl_Position=VP*vec4(p,1);}`;
const FS=`#version 300 es
precision highp float;${licht}in vec3 vC,vW;out vec4 o;void main(){o=vec4(fogit(vC,vW),1);}`;
const P=prog(VS,FS);
const vb=gl.createBuffer(),v=gl.createVertexArray(),raT=gl.createTexture();
gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,0,1,0,-.7,.5,.7,.5,0,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null);
function neueWelt(RA){gl.bindTexture(gl.TEXTURE_2D,raT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RG32F,N,N,0,gl.RG,gl.FLOAT,RA)}
function zeichne(setup,texA,pl,TM,schritte=5){gl.useProgram(P.p);setup(P.u);bindTex(P.u,'A',0,texA);bindTex(P.u,'RA',1,raT);
 gl.uniform3f(P.u.PL,pl[0],pl[1],pl[2]);gl.uniform1f(P.u.TM,TM);gl.uniform1f(P.u.SHN,schritte);
 gl.bindVertexArray(v);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,5,M*M);gl.activeTexture(gl.TEXTURE0)}
const dispose=()=>{gl.deleteProgram(P.p);gl.deleteBuffer(vb);gl.deleteTexture(raT)};
return{neueWelt,zeichne,dispose,anzahl:M*M}}
