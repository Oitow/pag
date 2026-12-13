/**
 * @modul    fahrwerk
 * @zweck    Gefederte Ladefläche über vier Bodenproben. Liefert Neigung und effektive Beschleunigung für lose Fracht im Wagen.
 * @api      createFahrwerk({boden,halbspur,halbstand}) -> {schritt(x,z,ax,az,masse),lage,reset(x,z),dispose()}
 * @beispiel
 *   import { createFahrwerk } from '../../engine/gameplay/fahrwerk.js';
 *   const wagen = createFahrwerk({ boden: (x,z) => 0 });
 *   const lage = wagen.schritt(0, -1, 0, -2, 500); // 60 Hz, kg und m/s²
 * @tags     physik, fahrzeug, boden, federung, ladung
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */
import { clamp } from '../core/math.js';

// Fahrtrichtung −z. Radfolge vorn links, vorn rechts, hinten links, hinten rechts.
// Starre Achsrichtung. Winkel in rad, Hub relativ zum ebenen Boden, kleine Neigungen.
export function createFahrwerk({boden = () => 0, halbspur = 1, halbstand = .7} = {}) {
  const lage = {raeder: new Float64Array(4)};
  const h = 1/60, g = 9.81;
  let vy, nickV, rollV;
  function abtasten(x,z) {
    const r = lage.raeder;
    r[0] = boden(x-halbspur,z-halbstand);
    r[1] = boden(x+halbspur,z-halbstand);
    r[2] = boden(x-halbspur,z+halbstand);
    r[3] = boden(x+halbspur,z+halbstand);
    lage.basis = (r[0]+r[1]+r[2]+r[3])*.25;
    lage.laengs = Math.atan2(r[0]+r[1]-r[2]-r[3], 4*halbstand);
    lage.quer = Math.atan2(r[1]+r[3]-r[0]-r[2], 4*halbspur);
  }
  function reset(x=0,z=0) {
    abtasten(x,z);
    lage.vy = vy = nickV = rollV = 0;
    lage.hub = lage.basis;
    lage.nick = lage.laengs;
    lage.roll = lage.quer;
    lage.ax = -g*Math.sin(lage.roll);
    lage.ay = -g;
    lage.az = g*Math.sin(lage.nick);
  }
  function schritt(x,z,ax=0,az=0,masse=500) {
    abtasten(x,z);
    const w = 18*Math.sqrt(500/clamp(masse,200,1500));
    // Feder um die statische Ruhelage. Beim Abheben höchstens freier Fall.
    const ay = clamp((lage.basis-lage.hub)*w*w - 1.03*w*vy,-g,55);
    vy += ay*h;
    lage.hub += vy*h;
    const nickA = (lage.laengs-az*.009-lage.nick)*w*w - 1.1*w*nickV;
    const rollA = (lage.quer+ax*.009-lage.roll)*w*w - 1.1*w*rollV;
    nickV += nickA*h;
    rollV += rollA*h;
    lage.nick += nickV*h;
    lage.roll += rollV*h;
    // Trägheit im mitfahrenden Bezugssystem, Frachtmitte 45 cm über der Wankachse.
    lage.ax = -ax - (g+ay)*Math.sin(lage.roll) + .45*rollA;
    lage.ay = -(g+ay);
    lage.az = -az + (g+ay)*Math.sin(lage.nick) - .45*nickA;
    lage.vy = vy;
    return lage;
  }
  reset();
  return {schritt,lage,reset,dispose:()=>reset()};
}
