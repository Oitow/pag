/* aenderungen.js – Unterschiede der Welt zum Seed (Graben, Sand, Wasser), sparsam je K×K-Kachel; rein, ohne GL und DOM
 * Vertrag: createAenderungen({K,saat}) → {K, sichere(tx,tz,daten), lade(tx,tz), saatKachel(tx,tz), anzahl, bytes, leeren()}
 *          saat(cx,cz,o,k) schreibt (Fels,Sand,Wasser,Nässe) der Weltzelle cx,cz nach o[k..k+3]
 *          zoneVerschieben(arr,N,ox,oz,dx,dz,aend) – Zonenspiegel N×N×4 um dx,dz Zellen (Vielfache von K) schieben:
 *          verlassene Kacheln sichern, neue aus Änderungen/Seed füllen → [{lx,lz,daten}] für den GPU-Upload
 * Gespeichert wird der volle Kachelzustand (verlustfrei), aber nur, wenn er sich vom Seed unterscheidet. */
export function createAenderungen({K=16,saat,schwelle=[.003,.003,.01]}){
 const m=new Map(),key=(tx,tz)=>tx+','+tz;
 function saatKachel(tx,tz){const o=new Float32Array(K*K*4);for(let j=0;j<K;j++)for(let i=0;i<K;i++)saat(tx*K+i,tz*K+j,o,(j*K+i)*4);return o}
 function sichere(tx,tz,daten){const s=saatKachel(tx,tz);let anders=false;
  for(let i=0;i<K*K*4&&!anders;i+=4)for(let c=0;c<3;c++)if(Math.abs(daten[i+c]-s[i+c])>schwelle[c]){anders=true;break}
  if(anders)m.set(key(tx,tz),Float32Array.from(daten));else m.delete(key(tx,tz));return anders}
 function lade(tx,tz){const d=m.get(key(tx,tz));return d?Float32Array.from(d):saatKachel(tx,tz)}
 return{K,sichere,lade,saatKachel,get anzahl(){return m.size},get bytes(){return m.size*K*K*16},leeren(){m.clear()}}}
function kopiere(arr,N,x0,z0,K,kd,rein){for(let j=0;j<K;j++){const a=((z0+j)*N+x0)*4;if(rein)arr.set(kd.subarray(j*K*4,(j+1)*K*4),a);else kd.set(arr.subarray(a,a+K*4),j*K*4)}}
export function zoneVerschieben(arr,N,ox,oz,dx,dz,aend){const K=aend.K,T=N/K,ax=dx/K,az=dz/K,kd=new Float32Array(K*K*4),drin=(a,b)=>a>=0&&b>=0&&a<T&&b<T;
 for(let b=0;b<T;b++)for(let a=0;a<T;a++)if(!drin(a-ax,b-az)){kopiere(arr,N,a*K,b*K,K,kd,false);aend.sichere(ox/K+a,oz/K+b,kd)}
 const alt=arr.slice();arr.fill(0);const x0=Math.max(0,-dx),x1=Math.min(N,N-dx);
 if(x1>x0)for(let z=0;z<N;z++){const sz=z+dz;if(sz>=0&&sz<N)arr.set(alt.subarray((sz*N+x0+dx)*4,(sz*N+x1+dx)*4),(z*N+x0)*4)}
 const neu=[];for(let b=0;b<T;b++)for(let a=0;a<T;a++)if(!drin(a+ax,b+az)){const d=aend.lade((ox+dx)/K+a,(oz+dz)/K+b);kopiere(arr,N,a*K,b*K,K,d,true);neu.push({lx:a*K,lz:b*K,daten:d})}
 return neu}
