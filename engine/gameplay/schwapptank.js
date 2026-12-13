/**
 * @modul    schwapptank
 * @zweck    Offener runder Behälter mit schwappendem Wasser, Überlauf und schwimmender Ladung in lokalen Metern
 * @api      createSchwapptank({radius,hoehe,fuellung,anzahl,seed,onWasser,onApfel}) -> {aendereLiter(delta),schritt(ax,ay,az),pegel(x,z),aepfel,liter,verlust,ruht,neustart(fuellgrad?),dispose()}
 * @beispiel
 *   import { createSchwapptank } from '../../engine/gameplay/schwapptank.js';
 *   const tank = createSchwapptank({ fuellung: 0.9, anzahl: 6 });
 *   tank.schritt(0, -9.81, -6);  // genau 1/60 s, Vollbremsung bei Fahrt in Richtung -z
 *   const rand = tank.pegel(0, -0.45);
 * @tags     physik, wasser, ladung, auftrieb, ueberlauf
 * @version  1.1.0
 * @status   entwurf
 * @three    nein
 *
 * Ursprung mittig am Boden. Beschleunigung inkl. Schwerkraft im mitbewegten System.
 * onWasser({x,y,z,vx,vy,vz,liter}) und onApfel({id,x,y,z,vx,vy,vz,radius}) übergeben
 * Ausgetretenes an die Außenwelt. Die Geschwindigkeiten sind relativ zum Gefäß.
 * Eine Grundschwingung pro Achse, kein Volumengitter. Die Literbilanz zählt nur Wasser.
 * Die Äpfel verdrängen kein Wasser. Gedacht für aufrechte, handkarrengroße Behälter.
 */
import { clamp, numOr } from '../core/math.js';
import { rng } from '../core/rng.js';

const dt = 1 / 60, g = 9.81;

// Gleiche Massen, nur der schließende Anteil der Relativgeschwindigkeit stößt ab.
function kontakt(a, b) {
  let x = a.x - b.x, y = a.y - b.y, z = a.z - b.z;
  const d2 = x * x + y * y + z * z, soll = a.radius + b.radius;
  if (d2 >= soll * soll) return;
  const d = Math.sqrt(d2);
  if (d > 0) { x /= d; y /= d; z /= d; } else x = 1;
  const korrektur = (soll - d) * 0.5;
  a.x += x * korrektur; a.y += y * korrektur; a.z += z * korrektur;
  b.x -= x * korrektur; b.y -= y * korrektur; b.z -= z * korrektur;
  const stoss = -0.6 * Math.min(0, x * (a.vx - b.vx) + y * (a.vy - b.vy) + z * (a.vz - b.vz));
  a.vx += x * stoss; a.vy += y * stoss; a.vz += z * stoss;
  b.vx -= x * stoss; b.vy -= y * stoss; b.vz -= z * stoss;
}

export function createSchwapptank({
  radius = 0.45, hoehe = 0.52, fuellung = 0.88, anzahl = 6, seed = 1337, onWasser, onApfel,
} = {}) {
  radius = Math.max(0.1, numOr(radius, 0.45));
  hoehe = Math.max(0.1, numOr(hoehe, 0.52));
  const literProMeter = Math.PI * radius * radius * 1000;
  const r = Math.min(0.055, radius * 0.14, hoehe * 0.22);
  const n = clamp(Math.floor(numOr(anzahl, 6)), 0, 9);
  const aepfel = [];
  let liter, anfang, h, sx, sz, wx, wz, still, ruheX, ruheY, ruheZ, beendet = false;

  function neustart(fuellgrad = fuellung) {
    if (beendet) return;
    h = hoehe * clamp(numOr(fuellgrad, 0.88), 0, 1);
    anfang = liter = h * literProMeter;
    sx = sz = wx = wz = 0;
    ruheX = ruheZ = 0; ruheY = -g; still = true;
    aepfel.length = 0;
    const zufall = rng(seed), phase = zufall() * 2 * Math.PI;
    for (let id = 0; id < n; id++) {
      const winkel = phase + id * 2.399963 + (zufall() - 0.5) * 0.16;
      const d = 0.78 * radius * Math.sqrt((id + 0.3) / n);
      aepfel.push({ id, radius: r, x: d * Math.cos(winkel), y: Math.max(r, h - 0.3 * r),
        z: d * Math.sin(winkel), vx: 0, vy: 0, vz: 0 });
    }
  }

  // Die überlaufende Wellenkuppe am Rand wird nur kurz sichtbar.
  function pegel(x = 0, z = 0) {
    return clamp(h + x * sx + z * sz, 0, hoehe + 0.065);
  }

  function welle(ax, unten, az) {
    const k = 1.841 / radius;
    const faktor = k * Math.tanh(k * h);
    const daempfung = 2.6;
    wx += dt * (faktor * (ax - unten * sx) - daempfung * wx);
    wz += dt * (faktor * (az - unten * sz) - daempfung * wz);
    sx += dt * wx; sz += dt * wz;
    const steigung = Math.sqrt(sx * sx + sz * sz);
    // Die Welle darf weder den Boden durchschneiden noch senkrecht werden.
    const hub = Math.min(h, radius * steigung, radius);
    if (hub < radius * steigung) {
      sx *= hub / (radius * steigung); sz *= hub / (radius * steigung);
      wx *= 0.5; wz *= 0.5;
    }
    const kopf = h + hub - hoehe;
    if (kopf <= 0 || !hub) return;
    // Näherung eines freien Überfalls über den benetzten Randbogen.
    const breite = radius * 1.6 * Math.sqrt(kopf / hub);
    const menge = Math.min(liter, 1650 * breite * kopf * Math.sqrt(kopf) * dt);
    liter -= menge;
    h = liter / literProMeter;
    const x = sx * radius / hub, z = sz * radius / hub;
    const tempo = Math.sqrt(2 * g * kopf);
    onWasser?.({ x: x * radius, y: hoehe, z: z * radius, vx: x * tempo,
      vy: clamp((x * wx + z * wz) * radius * 0.3, 0, 1), vz: z * tempo, liter: menge });
  }

  function bewege(a, ax, ay, az) {
    const tief = liter > 0 ? clamp((pegel(a.x, a.z) - a.y + r) / (2 * r), 0, 1) : 0;
    const nass = Math.min(1, tief * 2);
    // Auftrieb im Gleichgewicht bei 65 % Tauchtiefe. Die bewegte Oberfläche
    // nimmt die Frucht mit, die Trägheit bleibt beim Verlassen erhalten.
    const auftrieb = Math.max(0, -ay) * tief / 0.65;
    const mitnahme = clamp(wx * a.x + wz * a.z, -1.6, 1.6);
    a.vy += (ay + auftrieb + nass * 7 * (mitnahme - a.vy)) * dt;
    const reibung = 1 / (1 + dt * (nass * 3.2 + (a.y <= r ? 5 : 0)));
    a.vx = (a.vx + (ax - auftrieb * sx) * dt) * reibung;
    a.vz = (a.vz + (az - auftrieb * sz) * dt) * reibung;
    a.x += dt * a.vx; a.y += dt * a.vy; a.z += dt * a.vz;
  }

  function wand(a) {
    if (a.y < r) {
      a.y = r;
      if (a.vy < 0) a.vy = a.vy < -0.8 ? -0.2 * a.vy : 0;
    }
    const d2 = a.x * a.x + a.z * a.z;
    if (d2 <= (radius - r) ** 2) return;
    const d = Math.sqrt(d2), nx = a.x / d, nz = a.z / d;
    const oben = a.y - hoehe;
    if (d >= radius && oben > 0) {
      a.y = Math.max(a.y, hoehe + r);
      return true;
    }
    // Über der Wand kann die Kugel noch auf der runden Kante abrollen.
    const hoch = clamp(oben / r, 0, 1), quer = Math.sqrt(1 - hoch * hoch);
    const tiefe = d - (radius - r * quer);
    if (tiefe <= 0) return;
    a.x -= nx * tiefe; a.z -= nz * tiefe;
    const stoss = 1.2 * Math.max(0, quer * (a.vx * nx + a.vz * nz) - hoch * a.vy);
    a.vx -= nx * quer * stoss; a.vz -= nz * quer * stoss; a.vy += hoch * stoss;
  }

  function schritt(ax = 0, ay = -g, az = 0) {
    if (beendet) return;
    ax = clamp(numOr(ax, 0), -40, 40);
    ay = clamp(numOr(ay, -g), -60, 40);
    az = clamp(numOr(az, 0), -40, 40);
    if (still && Math.abs(ax - ruheX) + Math.abs(az - ruheZ) + Math.abs(ay - ruheY) < 0.001) return;
    if (liter > 0) welle(ax, Math.max(0, -ay), az);
    for (let i = 0; i < aepfel.length; i++) bewege(aepfel[i], ax, ay, az);
    // Maximal neun Früchte. Zwei Durchgänge lösen auch Kontakte am Rand.
    for (let k = 0; k < 2; k++) {
      for (let i = aepfel.length - 1; i >= 0; i--) {
        const a = aepfel[i];
        for (let j = 0; j < i; j++) kontakt(a, aepfel[j]);
        if (wand(a)) {
          aepfel.splice(i, 1);
          onApfel?.(a);
        }
      }
    }
    // Auch ein am Hang geparkter Karren kann schlafen. Im freien Fall
    // und solange der Überlauf läuft, muss der Tank weiterrechnen.
    const zielX = liter && ay < -0.1 ? ax / -ay : 0;
    const zielZ = liter && ay < -0.1 ? az / -ay : 0;
    still = ay < -0.1 && Math.abs(sx - zielX) + Math.abs(sz - zielZ) + Math.abs(wx) + Math.abs(wz) < 0.001
      && h + radius * Math.sqrt(zielX * zielX + zielZ * zielZ) <= hoehe;
    for (let i = 0; still && i < aepfel.length; i++) {
      const a = aepfel[i];
      still = Math.abs(a.vx) + Math.abs(a.vy) + Math.abs(a.vz) < 0.001
        && Math.abs(a.y - Math.max(r, pegel(a.x, a.z) - 0.3 * r)) < 0.001;
    }
    if (still) {
      ruheX = ax; ruheY = ay; ruheZ = az;
      sx = zielX; sz = zielZ; wx = wz = 0;
      for (const a of aepfel) {
        a.vx = a.vy = a.vz = 0;
        a.y = Math.max(r, pegel(a.x, a.z) - 0.3 * r);
      }
    }
  }

  // Gezieltes Schöpfen und Ablassen ändern die Bilanzbasis, nur Überlauf zählt
  // als Verlust. Die Äpfel bleiben im Tank und folgen dem neuen Pegel.
  function aendereLiter(delta) {
    if(beendet || !Number.isFinite(delta)) return 0;
    const vorher=liter;
    liter=clamp(liter+delta,0,hoehe*literProMeter);
    const menge=liter-vorher;
    if(!menge) return 0;
    anfang+=menge;
    h=liter/literProMeter;
    if(!liter) sx=sz=wx=wz=0;
    still=false;
    return menge;
  }
  neustart();
  return {aendereLiter,
    aepfel, schritt, pegel, neustart,
    get liter() { return liter; }, get verlust() { return anfang - liter; }, get ruht() { return still; },
    dispose() { beendet = still = true; aepfel.length = 0; onApfel = onWasser = null; },
  };
}
