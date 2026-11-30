/* aenderungen.js – Unterschiede der Welt zum Seed (Graben, Sand, Wasser, Material), sparsam je K×K-Kachel; rein, ohne GL und DOM
 * Vertrag: createAenderungen({K,saat,saatM}) → {K, sichere(tx,tz,daten,datenM), lade(tx,tz), ladeM(tx,tz), saatKachel(tx,tz), saatKachelM(tx,tz), anzahl, bytes, leeren()}
 *          saat(cx,cz,o,k) schreibt (Fels,lose Schicht,Wasser,Nässe) der Weltzelle cx,cz nach o[k..k+3]
 *          saatM(cx,cz,o,k) (optional) schreibt (Material-ID,Zusammenhalt,0,0); ohne saatM ist M überall 0 (Sand)
 *          zoneVerschieben(arr,N,ox,oz,dx,dz,aend,arrM) – Zonenspiegel N×N×4 (und optional Material-Spiegel) um dx,dz Zellen
 *          (Vielfache von K) schieben: verlassene Kacheln sichern, neue aus Änderungen/Seed füllen → [{lx,lz,daten,datenM}] für den GPU-Upload
 * Gespeichert wird der volle Kachelzustand (verlustfrei), aber nur, wenn er sich vom Seed unterscheidet.
 * Material zählt nur dort als Unterschied, wo lose Schicht liegt (sonst ist die ID unsichtbar). */
export function createAenderungen({K=16,saat,saatM=null,schwelle=[.003,.003,.01]}){
 const m=new Map(),key=(tx,tz)=>tx+','+tz;
 function saatKachel(tx,tz){const o=new Float32Array(K*K*4);for(let j=0;j<K;j++)for(let i=0;i<K;i++)saat(tx*K+i,tz*K+j,o,(j*K+i)*4);return o}
 function saatKachelM(tx,tz){const o=new Float32Array(K*K*4);if(saatM)for(let j=0;j<K;j++)for(let i=0;i<K;i++)saatM(tx*K+i,tz*K+j,o,(j*K+i)*4);return o}
 function sichere(tx,tz,daten,datenM=null){const s=saatKachel(tx,tz);let anders=false;
  for(let i=0;i<K*K*4&&!anders;i+=4)for(let c=0;c<3;c++)if(Math.abs(daten[i+c]-s[i+c])>schwelle[c]){anders=true;break}
  if(!anders&&datenM){const sm=saatKachelM(tx,tz);
   for(let i=0;i<K*K*4;i+=4)if(Math.max(daten[i+1],s[i+1])>schwelle[1]&&(Math.abs(datenM[i]-sm[i])>.5||Math.abs(datenM[i+1]-sm[i+1])>.05)){anders=true;break}}
  if(anders)m.set(key(tx,tz),{a:Float32Array.from(daten),m:datenM?Float32Array.from(datenM):null});else m.delete(key(tx,tz));return anders}
 function lade(tx,tz){const d=m.get(key(tx,tz));return d?Float32Array.from(d.a):saatKachel(tx,tz)}
 function ladeM(tx,tz){const d=m.get(key(tx,tz));return d&&d.m?Float32Array.from(d.m):saatKachelM(tx,tz)}
 return{K,sichere,lade,ladeM,saatKachel,saatKachelM,get anzahl(){return m.size},get bytes(){let b=0;for(const d of m.values())b+=d.a.byteLength+(d.m?d.m.byteLength:0);return b},leeren(){m.clear()}}}
function kopiere(arr,N,x0,z0,K,kd,rein){for(let j=0;j<K;j++){const a=((z0+j)*N+x0)*4;if(rein)arr.set(kd.subarray(j*K*4,(j+1)*K*4),a);else kd.set(arr.subarray(a,a+K*4),j*K*4)}}
function schiebe(arr,N,dx,dz){const alt=arr.slice();arr.fill(0);const x0=Math.max(0,-dx),x1=Math.min(N,N-dx);
 if(x1>x0)for(let z=0;z<N;z++){const sz=z+dz;if(sz>=0&&sz<N)arr.set(alt.subarray((sz*N+x0+dx)*4,(sz*N+x1+dx)*4),(z*N+x0)*4)}}
export function zoneVerschieben(arr,N,ox,oz,dx,dz,aend,arrM=null){const K=aend.K,T=N/K,ax=dx/K,az=dz/K,kd=new Float32Array(K*K*4),km=new Float32Array(K*K*4),drin=(a,b)=>a>=0&&b>=0&&a<T&&b<T;
 for(let b=0;b<T;b++)for(let a=0;a<T;a++)if(!drin(a-ax,b-az)){kopiere(arr,N,a*K,b*K,K,kd,false);if(arrM)kopiere(arrM,N,a*K,b*K,K,km,false);aend.sichere(ox/K+a,oz/K+b,kd,arrM?km:null)}
 schiebe(arr,N,dx,dz);if(arrM)schiebe(arrM,N,dx,dz);
 const neu=[];for(let b=0;b<T;b++)for(let a=0;a<T;a++)if(!drin(a+ax,b+az)){const tx=(ox+dx)/K+a,tz=(oz+dz)/K+b,d=aend.lade(tx,tz),dm=aend.ladeM(tx,tz);
  kopiere(arr,N,a*K,b*K,K,d,true);if(arrM)kopiere(arrM,N,a*K,b*K,K,dm,true);neu.push({lx:a*K,lz:b*K,daten:d,datenM:dm})}
 return neu}
