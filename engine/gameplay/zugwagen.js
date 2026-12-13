/**
 * @modul    zugwagen
 * @zweck    Handwagen mit starrer Deichsel auf einer lokalen x/z-Karte. Nimmt einen Gehschritt an oder stoppt ihn am Hindernis. Liefert signierte Radwege und Beschleunigung der Ladung.
 * @api      createZugwagen({x,z,winkel,laenge,halbspur,halbstand,frei}) -> {s,griff(),anpacken(x,z),abstellen(),schritt(x,z),versetzen(x,z,winkel),dispose()}
 * @beispiel
 *   import { createZugwagen } from '../../engine/gameplay/zugwagen.js';
 *   const wagen = createZugwagen();
 *   wagen.anpacken(0,-2.45);
 *   wagen.schritt(0,-2.49); // Griff in Metern, einmal pro 1/60 s
 * @tags     physik, transport, fahrzeug, deichsel, rad
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { clamp } from '../core/math.js';

// Vorwärts ist −z bei Winkel 0. Die Achse bewegt sich längs, die Deichsel
// schwenkt um die Achse. Seitliches Gehen dreht dadurch zuerst den Wagen.
export function createZugwagen({x=0,z=0,winkel=0,laenge=2.45,halbspur=1.06,halbstand=.67,frei=()=>true}={}) {
  const s={x,z,winkel,zug:false,blockiert:false,rollweg:new Float64Array(4),
    vx:0,vz:0,omega:0,ax:0,az:0,weg:0};
  const punkt={x:0,z:0};
  function griff() {
    punkt.x=s.x-Math.sin(s.winkel)*laenge;
    punkt.z=s.z-Math.cos(s.winkel)*laenge;
    return punkt;
  }
  function anpacken(x,z) {
    const g=griff();
    if(!(Math.hypot(g.x-x,g.z-z)<=1.25)) return false;
    s.zug=true;
    return true;
  }
  function abstellen() { s.zug=false;s.blockiert=false; }
  function versetzen(x,z,winkel) {
    Object.assign(s,{x,z,winkel,vx:0,vz:0,omega:0,ax:0,az:0,blockiert:false});
  }
  function schritt(x,z) {
    const a=s.winkel;
    let dx=0,dz=0,dreh=0;
    s.blockiert=false;
    if(s.zug) {
      const px=x-s.x,pz=z-s.z, d=Math.hypot(px,pz);
      if(!Number.isFinite(d)||Math.abs(d-laenge)>1.3) abstellen();
      else {
        const ziel=Math.atan2(-px,-pz)-a;
        dreh=clamp(Math.atan2(Math.sin(ziel),Math.cos(ziel)),-.05,.05);
        const b=a+dreh;
        dx=px+laenge*Math.sin(b);
        dz=pz+laenge*Math.cos(b);
        const f=.12/Math.max(.12,Math.hypot(dx,dz));
        dx*=f;dz*=f;
        if(Math.abs(dx)+Math.abs(dz)+Math.abs(dreh)>1e-8 && !frei(s.x+dx,s.z+dz,b,s)) {
          dx=dz=dreh=0;
          s.blockiert=true;
        }
      }
    }
    const mitte=a+dreh*.5, sin=Math.sin(mitte),cos=Math.cos(mitte);
    const vor=-dx*sin-dz*cos,quer=dx*cos-dz*sin;
    for(let i=0;i<4;i++) {
      const laengs=vor+(i%2?halbspur:-halbspur)*dreh;
      const seit=quer+(i<2?-halbstand:halbstand)*dreh;
      // Bei seitlichem Schlupf keine zusätzliche Umdrehung der starren Räder.
      const lenk=i<2?clamp(Math.atan2(seit*Math.sign(laengs),Math.abs(laengs)),-.56,.56):0;
      s.rollweg[i]+=laengs*Math.cos(lenk)+seit*Math.sin(lenk);
    }
    const ax=(dx*60-s.vx)*60,az=(dz*60-s.vz)*60;
    // Kontaktspitzen auf die Federzeit verteilen. Eingaberauschen im Stand unterdrücken.
    s.ax+=.26*(clamp(ax*cos-az*sin,-27,27)-s.ax);
    s.az+=.26*(clamp(ax*sin+az*cos,-27,27)-s.az);
    s.vx=dx*60;s.vz=dz*60;s.omega=dreh*60;
    s.winkel+=dreh;s.x+=dx;s.z+=dz;s.weg+=Math.hypot(dx,dz);
    return s;
  }
  return {s,griff,anpacken,abstellen,versetzen,schritt,dispose:abstellen};
}
