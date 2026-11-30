/* sim-sand.js – GLSL-Shader Sand/Schüttwinkel + Pinsel + Fußtritt
 * Vertrag: exportiert SAND; sim.js stellt den Kopf (N, CS, G, ld) voran
 * Herkunft: 1:1 aus labore/lebende-zone (Phase 1 „Kern“, docs/plaene/LEBENDE-WELT.md). */
// 3) Sand rutscht (Schüttwinkel trocken 33°, nass 42°, unter Füßen gestört) + Graben/Schütten + Fußtritt
export const SAND=`uniform float DIST,FM,TD,TW;uniform int BM;uniform vec4 BR,FP;
float th(ivec2 c){vec4 a=ld(A,c);return a.x+a.y;}
vec4 ex(ivec2 c){if(c.x<1||c.y<1||c.x>N-2||c.y>N-2)return vec4(0);vec4 a=ld(A,c);if(a.y<.0005)return vec4(0);
 float h=a.x+a.y,l=a.w>.3?CS*TW:CS*TD;if(DIST>0.&&length(vec2(c)*CS-PL.xz)<1.1)l*=.42;
 vec4 e=max(vec4(h-th(c+L),h-th(c+Rr),h-th(c+B),h-th(c+T))-l,0.)*.2;float t=dot(e,vec4(1));return t>0.?e*min(1.,a.y/t):vec4(0);}
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c);
 float S=a.y-dot(ex(c),vec4(1))+ex(c+L).y+ex(c+Rr).x+ex(c+B).w+ex(c+T).z,R=a.x;
 if(FM>0.){float m=min(ld(A,ivec2(FP.xy)).y,FM);if(c==ivec2(FP.xy))S-=m;if(c==ivec2(FP.zw))S+=m;}
 float W=a.z;if(BR.z>0.){float q=length(vec2(c)*CS-BR.xy)/BR.z;if(q<1.){float m=BR.w*(1.-q*q);
  if(BM==0){float k=min(S,m);S-=k;R-=max(0.,min(R-.2,m-k));}else if(BM==1)S+=m;else if(BM==2)R+=m;else if(BM==3)W+=m;else W=max(0.,W-m);}}
 o=vec4(R,max(S,0.),W,a.w);}`;
