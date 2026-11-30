/* material.js – Materialtabelle der losen Schicht (Sand, Erde, Kies, Schlamm) + GLSL-Auszug + Mischregel
 * Vertrag: MATERIAL[id] = {name,dichte,trocken,nass,zusammenhalt,spuel,fliess,farbe}; glslMaterial() → GLSL-Text (Konstanten + mische());
 *          mische(teile,alt) → {id,g} (CPU-Gegenstück zur GLSL-Funktion; Mehrheit nach Masse, Zusammenhalt gewichtet)
 * Herkunft: Phase 3 „Material“ (docs/plaene/LEBENDE-WELT.md). Textur M: R = Material-ID, G = Zusammenhalt (Erde↔Schlamm). */
export const SAND=0,ERDE=1,KIES=2,SCHLAMM=3;
// Winkel in Grad (Sand-Regler überschreiben nur die Basis 33°/42°, andere Stoffe skalieren relativ dazu)
export const MATERIAL=[
 {id:0,name:'Sand',   dichte:1600,trocken:33,nass:42,zusammenhalt:0,  spuel:1,   fliess:1,   farbe:[.88,.76,.53]},
 {id:1,name:'Erde',   dichte:1500,trocken:40,nass:48,zusammenhalt:1,  spuel:.45, fliess:1,   farbe:[.36,.25,.16]},
 {id:2,name:'Kies',   dichte:1800,trocken:38,nass:40,zusammenhalt:0,  spuel:.2,  fliess:1,   farbe:[.55,.53,.50]},
 {id:3,name:'Schlamm',dichte:1700,trocken:6, nass:6, zusammenhalt:.1, spuel:1.6, fliess:.25, farbe:[.24,.17,.12]}];
const f=x=>{const s=String(+x.toFixed(4));return/[.e]/.test(s)?s:s+'.'};
const arr=(n,fn,t='float')=>`const ${t} ${n}[${MATERIAL.length}]=${t}[](${MATERIAL.map(fn).join(',')});`;
const tan=g=>Math.tan(g*Math.PI/180);
export function glslMaterial(){
 return `const int NM=${MATERIAL.length};
${arr('MKD',m=>f(tan(m.trocken)/tan(33)))}
${arr('MKW',m=>f(tan(m.nass)/tan(33)))}
${arr('MSP',m=>f(m.spuel))}
${arr('MFL',m=>f(m.fliess))}
${arr('MCO',m=>f(m.zusammenhalt))}
${arr('MCOL',m=>`vec3(${m.farbe.map(f).join(',')})`,'vec3')}
int mid(float r){return clamp(int(r+.5),0,NM-1);}
vec2 mische(float ms[7],float id[7],float g[7],vec2 alt){float T=0.,gs=0.,best=-1.,bid=alt.x;
 for(int i=0;i<7;i++){T+=ms[i];gs+=ms[i]*g[i];float t=0.;for(int j=0;j<7;j++)if(abs(id[j]-id[i])<.5)t+=ms[j];if(ms[i]>0.&&t>best){best=t;bid=id[i];}}
 return T>1e-6?vec2(bid,gs/T):alt;}`}
export function mische(teile,alt={id:0,g:1}){let T=0,gs=0,best=-1,bid=alt.id;
 for(const a of teile){T+=a.masse;gs+=a.masse*a.g;const t=teile.reduce((s,b)=>s+(b.id===a.id?b.masse:0),0);if(a.masse>0&&t>best){best=t;bid=a.id}}
 return T>1e-6?{id:bid,g:gs/T}:alt}
