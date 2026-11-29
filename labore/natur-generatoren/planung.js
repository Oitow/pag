import { verteile } from '../../engine/world/worldgen/worldgen-scatter.js';
import { STANDARD_OBJEKTE, URWALD_OBJEKTE } from '../../engine/world/worldgen/worldgen-vegetation.js';
import { createNoise2D } from '../../engine/core/noise.js';
import { hashSeed } from '../../engine/core/rng.js';
export const PROFILE=['urwald','laubwald','nadelwald','wiese','sumpf'];
export function planeNatur({seed=7,profil='urwald',dichte=1,groesse=80}={}){
 if(!PROFILE.includes(profil))throw new RangeError('Unbekanntes Biom');
 groesse=Math.max(16,Math.min(160,Math.round(groesse)));
 const noise=createNoise2D(hashSeed(seed,'studio')),belegt=new Set(),key=(x,z)=>Math.round(x)+':'+Math.round(z);
 const hoehe=(x,z)=>2.5*noise(x/35,z/35)+.5*noise(x/9,z/9);
 const quelle={punkt(x,z,a){a[0]=0;a[1]=Math.hypot(hoehe(x+.5,z)-hoehe(x-.5,z),hoehe(x,z+.5)-hoehe(x,z-.5))/8;a[2]=.5+hoehe(x,z)/100;a[3]=20;a[4]=0;a[5]=belegt.has(key(x,z))?1:0;a[6]=.55;a[7]=.65+.25*noise(x/25,z/25);a[8]=a[2];return true},belege(x,z,r){for(let i=Math.floor(x-r);i<=Math.ceil(x+r);i++)for(let j=Math.floor(z-r);j<=Math.ceil(z+r);j++)if(Math.hypot(i-x,j-z)<=r)belegt.add(key(i,j))},dichte(x,z){return Math.min(1,Math.max(0,(Math.abs(x)-2)/3))}};
 const arten=[...(profil==='urwald'?URWALD_OBJEKTE.filter(a=>a.key!=='riese'):[]),...STANDARD_OBJEKTE];
 const objekte=verteile(quelle,arten,{seed,dichte:Math.max(0,Math.min(2,dichte)),biome:[{key:profil}],massstab:groesse,zelle:1},{x0:-groesse/2,y0:-groesse/2,x1:groesse/2,y1:groesse/2});
 return {objekte,hoehe,groesse};
}
