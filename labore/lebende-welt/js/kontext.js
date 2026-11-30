/* kontext.js – WebGL2, Programme, Float-Rendertargets, Vollbild-Pass
 * Vertrag: createKontext(canvas) → {gl, fail, prog(vs,fs), rt(N,data), loesche(rt), pass(p,dst,setup), bindTex(u,name,unit,tex), vollbildVS, leerVAO}
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
export function createKontext(canvas){
const cv=canvas,gl=cv.getContext('webgl2',{antialias:false});
const fail=m=>{document.body.insertAdjacentHTML('beforeend','<div id="err">'+m+'</div>');throw new Error(m)};
if(!gl)fail('WebGL2 fehlt.');if(!gl.getExtension('EXT_color_buffer_float'))fail('Float-Rendertargets fehlen – GPU-Physik geht hier nicht.');
const vollbildVS=`#version 300 es
const vec2 v[3]=vec2[](vec2(-1,-1),vec2(3,-1),vec2(-1,3));out vec2 uv;void main(){uv=v[gl_VertexID]*.5+.5;gl_Position=vec4(v[gl_VertexID],0,1);}`;
function prog(vs,fs){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const sh=gl.createShader(t);gl.shaderSource(sh,s);gl.compileShader(sh);
 if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))fail('Shader: '+gl.getShaderInfoLog(sh));gl.attachShader(p,sh)}gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))fail('Link: '+gl.getProgramInfoLog(p));const u={};
 for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const nm=gl.getActiveUniform(p,i).name.replace('[0]','');u[nm]=gl.getUniformLocation(p,nm)}return{p,u}}
function rt(N,data){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,N,N,0,gl.RGBA,gl.FLOAT,data);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)fail('Float-Framebuffer nicht vollständig.');return{t,f,n:N}}
const loesche=b=>{gl.deleteTexture(b.t);gl.deleteFramebuffer(b.f)};
const leerVAO=gl.createVertexArray();
function pass(p,dst,setup){gl.useProgram(p.p);gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f);gl.viewport(0,0,dst.n,dst.n);setup(p.u);gl.bindVertexArray(leerVAO);gl.drawArrays(gl.TRIANGLES,0,3)}
function bindTex(u,name,unit,tex){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex);u[name]&&gl.uniform1i(u[name],unit)}
return{gl,canvas:cv,fail,prog,rt,loesche,pass,bindTex,vollbildVS,leerVAO}}
