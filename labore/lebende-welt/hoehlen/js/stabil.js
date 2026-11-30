/* stabil.js – Stabilitätsregel für Decken (Höhlen, Brücken, Überhänge); rein, ohne GL und DOM
 * Vertrag: STABIL (Konstanten, auch für GLSL), tragweite(dicke,sand), stabilitaet(dicke,sand,abstand), bricht(dicke,sand,abstand),
 *          stuetzAbstaende(D,A,N,CS) → Float32Array (gleiche Regel wie der GPU-Pass, nur bis zum Gleichgewicht iteriert)
 * Textur D je Zelle: (Deckenunterkante y, Deckendicke Fels, Sand auf der Decke, Stützabstand m). Dicke 0 = keine Decke.
 * Regel: Eine Decke trägt umso weiter, je dicker sie ist; Sand obendrauf ist Last. Stütze = Nachbarzelle ohne Hohlraum,
 * deren Fels bis an die Deckenunterkante reicht. Abstand wird von Zelle zu Zelle weitergereicht (begrenzte Reichweite). */
export const STABIL={MIN_DICKE:.3,T0:.5,T1:3,LAST:1,REICHWEITE:8,KONTAKT:.05};

/** Wie weit (m) darf die nächste Stütze entfernt sein? */
export function tragweite(dicke,sand=0){const S=STABIL;return Math.min(S.REICHWEITE,Math.max(0,S.T0+S.T1*dicke-S.LAST*sand))}
/** 1 = direkt an der Stütze, 0 = Grenze, <0 = bricht */
export function stabilitaet(dicke,sand,abstand){const t=tragweite(dicke,sand);return t>0?1-abstand/t:-1}
export function bricht(dicke,sand,abstand){return dicke<STABIL.MIN_DICKE||abstand>=STABIL.REICHWEITE||stabilitaet(dicke,sand,abstand)<0}

/** Stützabstand je Zelle wie im GPU-Pass (4 Nachbarn, Reichweite begrenzt), hier bis zum Gleichgewicht. */
export function stuetzAbstaende(D,A,N,CS){const S=STABIL,w=new Float32Array(N*N).fill(S.REICHWEITE),hat=i=>D[i*4+1]>0;
 for(let i=0;i<N*N;i++)if(hat(i))w[i]=S.REICHWEITE;
 for(let it=0,neu=true;neu&&it<4*N;it++){neu=false;
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=z*N+x;if(!hat(i))continue;let b=S.REICHWEITE;const u=D[i*4],o=u+D[i*4+1];
   for(const[dx,dz]of[[-1,0],[1,0],[0,-1],[0,1]]){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=N||nz>=N)continue;const j=nz*N+nx;
    if(!hat(j)){if(A[j*4]>=u-S.KONTAKT)b=Math.min(b,CS)}else if(D[j*4]<o&&u<D[j*4]+D[j*4+1])b=Math.min(b,w[j]+CS)}
   if(b<w[i]-1e-6){w[i]=b;neu=true}}}
 return w}
