/* sim-sand.js – GLSL-Shader Sand/Schüttwinkel + Pinsel + Fußtritt, dazu Material-Pass (Textur M)
 * Vertrag: exportiert SAND und MAT_SAND; sim.js stellt den Kopf (N, CS, G, ld, Materialtabelle, Textur M) voran
 * Herkunft: labore/lebende-zone (Phase 1 „Kern“), Phase 3 „Material“: Winkel/Fließen je Material, Material wandert mit dem Sand. */
// 3) Sand rutscht (Schüttwinkel je Material, trocken/nass, unter Füßen gestört) + Graben/Schütten + Fußtritt
const SAND_FN=`uniform float DIST,FM,TD,TW;uniform int BM;uniform vec4 BR,FP;
float th(ivec2 c){vec4 a=ld(A,c);return a.x+a.y;}
vec4 ex(ivec2 c){if(c.x<1||c.y<1||c.x>N-2||c.y>N-2)return vec4(0);vec4 a=ld(A,c);if(a.y<.0005)return vec4(0);int k=mid(ld(M,c).x); // Material
 float h=a.x+a.y,l=a.w>.3?CS*TW*MKW[k]:CS*TD*MKD[k];if(DIST>0.&&length(vec2(c)*CS-PL.xz)<1.1)l*=.42;
 vec4 e=max(vec4(h-th(c+L),h-th(c+Rr),h-th(c+B),h-th(c+T))-l,0.)*.2*MFL[k];float t=dot(e,vec4(1));return t>0.?e*min(1.,a.y/t):vec4(0);}`;
export const SAND=SAND_FN+`
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c);
 float S=a.y-dot(ex(c),vec4(1))+ex(c+L).y+ex(c+Rr).x+ex(c+B).w+ex(c+T).z,R=a.x;
 if(FM>0.){float m=min(ld(A,ivec2(FP.xy)).y,FM);if(c==ivec2(FP.xy))S-=m;if(c==ivec2(FP.zw))S+=m;}
 float W=a.z;if(BR.z>0.){float q=length(vec2(c)*CS-BR.xy)/BR.z;if(q<1.){float m=BR.w*(1.-q*q);
  if(BM==0){float k=min(S,m);S-=k;R-=max(0.,min(R-.2,m-k));}else if(BM==1||BM>=5)S+=m;else if(BM==2)R+=m;else if(BM==3)W+=m;else W=max(0.,W-m);}} // Material: 5 Erde, 6 Kies
 o=vec4(R,max(S,0.),W,a.w);}`;
// Material-Pass: gleiche Flüsse wie oben (ex), Material kommt mit dem Sand mit (Mehrheit nach Masse); Erde ↔ Schlamm nach Nässe
export const MAT_SAND=SAND_FN+`
void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=ld(A,c),m=ld(M,c);float ms[7],id[7],g[7];for(int i=0;i<7;i++){ms[i]=0.;id[i]=0.;g[i]=0.;}
 ms[0]=max(a.y-dot(ex(c),vec4(1)),0.);id[0]=m.x;g[0]=m.y;vec4 e,q;
 e=ex(c+L);q=ld(M,c+L);ms[1]=e.y;id[1]=q.x;g[1]=q.y;e=ex(c+Rr);q=ld(M,c+Rr);ms[2]=e.x;id[2]=q.x;g[2]=q.y;
 e=ex(c+B);q=ld(M,c+B);ms[3]=e.w;id[3]=q.x;g[3]=q.y;e=ex(c+T);q=ld(M,c+T);ms[4]=e.z;id[4]=q.x;g[4]=q.y;
 if(FM>0.&&c==ivec2(FP.zw)){q=ld(M,ivec2(FP.xy));ms[5]=min(ld(A,ivec2(FP.xy)).y,FM);id[5]=q.x;g[5]=q.y;}
 if(BR.z>0.&&(BM==1||BM>=5)){float d=length(vec2(c)*CS-BR.xy)/BR.z;if(d<1.){int bi=BM==5?1:BM==6?2:0;ms[6]=BR.w*(1.-d*d);id[6]=float(bi);g[6]=MCO[bi];}}
 vec2 r=mische(ms,id,g,m.xy);int k=mid(r.x);
 if(k==1||k==3){if(a.w>.9)r.y-=.0004;else if(a.w<.5)r.y+=.0003;r.y=clamp(r.y,0.,1.);if(r.y<.3)r.x=3.;else if(r.y>.7)r.x=1.;}
 o=vec4(r,0,0);}`;
