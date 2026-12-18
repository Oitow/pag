// Getragener Eimer: die Hand federt Richtungswechsel ab. Das Wasser reagiert
// im selben Bezugssystem wie die Weltbewegung, unabhängig von der Blickrichtung.
import { clamp, numOr } from '../../../engine/core/math.js';
import { createSchwapptank } from '../../../engine/gameplay/schwapptank.js';

export const KAPAZITAET = 8; // Liter
export const RADIUS = 0.115;
export const HOEHE = KAPAZITAET / (Math.PI * RADIUS * RADIUS * 1000);

const DT = 1 / 60;
const folge = 1 - Math.exp(-DT / 0.16);

export function createEimerPhysik({ onWasser } = {}) {
  const tank = createSchwapptank({
    radius: RADIUS, hoehe: HOEHE, fuellung: 0, anzahl: 0, onWasser,
  });
  let rest = 0, phase = 0, handX = 0, handY = 0, handZ = 0;

  function neustart(liter = 0) {
    rest = phase = handX = handY = handZ = 0;
    tank.neustart(numOr(liter, 0) / KAPAZITAET);
  }

  // vx/vz: Geschwindigkeit in festen waagerechten Achsen (m/s), vy nach oben.
  // Aufgestaute Zeit nach App-Wechsel nicht als langen Sprint nachholen.
  function update(dt, { vx = 0, vy = 0, vz = 0, amBoden = true } = {}) {
    rest += clamp(numOr(dt, 0), 0, 0.25);
    vx = numOr(vx, 0); vy = numOr(vy, 0); vz = numOr(vz, 0);
    while (rest + 1e-10 >= DT) {
      rest -= DT;
      const dx = (vx - handX) * folge;
      const dy = (vy - handY) * folge;
      const dz = (vz - handZ) * folge;
      handX += dx; handY += dy; handZ += dz;

      // Der frei hängende Henkel kompensiert einen Teil der Beschleunigung.
      // Bei jedem Schritt verlagert sich das Gewicht zur anderen Seite.
      const tempo = Math.hypot(handX, handZ);
      const gang = amBoden ? Math.min(1, tempo / 4.2) : 0;
      phase += Math.PI * DT * Math.min(3.3, 1.15 + 0.55 * tempo, 1.65 * tempo);
      const quer = 2.3 * gang * gang * Math.sin(phase) / Math.max(tempo, 0.01);
      const hub = 3.2 * gang * Math.cos(phase * 2);
      tank.schritt(-0.38 * dx / DT - handZ * quer,
        -9.81 - clamp(dy / DT, -9.81, 18) - hub,
        -0.38 * dz / DT + handX * quer);
    }
  }

  return {
    neustart, update, pegel: tank.pegel, aendereLiter: tank.aendereLiter,
    get liter() { return tank.liter; },
    get verlust() { return tank.verlust; },
    dispose: tank.dispose,
  };
}
