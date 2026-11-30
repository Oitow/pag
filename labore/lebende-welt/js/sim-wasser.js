/* sim-wasser.js – GLSL-Shader Fluss + Wasser + Sedimenttransport (Textur A/F)
 * Vertrag: exportiert FLUSS und WASSER; sim.js stellt den Kopf (N, CS, G, ld) voran
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
// 1) Fluss zwischen Zellen (virtuelle Rohre); Spielerkörper ist ein Hindernis -> verdrängt Wasser
export const FLUSS=`
uniform vec4 OB[16],OY[16];uniform int NOB;
float obst(ivec2 c,vec4 a){vec2 p=vec2(c)*CS;float g=a.x+a.y,s=g+a.z,P=0.;
 for(int i=0;i<16;i++){if(i>=NOB)break;vec4 b=OB[i];float d=length(p-b.xy);if(d>=b.z)continue;float bo,to;
  if(b.w>.5){float h=sqrt(b.z*b.z-d*d);bo=OY[i].x-h;to=OY[i].x+h;}else{bo=OY[i].x;to=OY[i].y;}
  if(bo<s+.3)P+=max(0.,to-max(bo,g));}return P;}
float Hs(ivec2 c){vec4 a=ld(A,c);return a.x+a.y+a.z+obst(c,a);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),f=ld(F,c),n=vec4(0);
 if(a.z>0.){float h=a.x+a.y+a.z+obst(c,a),K=DT*CS*G;
  if(c.x>0)n.x=max(0.,f.x*.985+K*(h-Hs(c+L)));if(c.x<N-1)n.y=max(0.,f.y*.985+K*(h-Hs(c+Rr)));
  if(c.y>0)n.z=max(0.,f.z*.985+K*(h-Hs(c+B)));if(c.y<N-1)n.w=max(0.,f.w*.985+K*(h-Hs(c+T)));
  float s=dot(n,vec4(1)),vol=a.z*AR;if(s*DT>vol)n*=vol/(s*DT);}
 o=n;}`;
// 2) Wasser bewegen + Sand mitspülen (beide Seiten rechnen gleich -> massenerhaltend)
export const WASSER=`uniform vec4 SRC;
float sOut(vec4 a,vec4 f){vec4 ad=f*DT/AR,m=step(.0008,ad)*ad;float s=dot(m,vec4(1));return s>0.?min(a.y,s*.06):0.;}
float sTo(ivec2 j,int d){vec4 a=ld(A,j),f=ld(F,j),ad=f*DT/AR,m=step(.0008,ad)*ad;float s=dot(m,vec4(1));return s>0.?min(a.y,s*.06)*m[d]/s:0.;}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),f=ld(F,c);float iw=0.,is=0.;
 if(c.x>0){iw+=ld(F,c+L).y;is+=sTo(c+L,1);}if(c.x<N-1){iw+=ld(F,c+Rr).x;is+=sTo(c+Rr,0);}
 if(c.y>0){iw+=ld(F,c+B).w;is+=sTo(c+B,3);}if(c.y<N-1){iw+=ld(F,c+T).z;is+=sTo(c+T,2);}
 float W=max(0.,a.z+(iw-dot(f,vec4(1)))*DT/AR),S=a.y-sOut(a,f)+is;
 if(distance(vec2(c),SRC.xy)<SRC.z)W+=SRC.w*DT;W=randW(c,W);  // Größe: Zonenrand strebt zum Seed-Wasser (statt Abfluss nur unten)
 o=vec4(a.x,S,W,W>.03?1.:a.w*.9993);}`;
