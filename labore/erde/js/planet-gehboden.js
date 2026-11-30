// Füße und Steigungsprüfung nutzen dieselben sichtbaren Höhen wie die Natur.
export function createGehboden({ planet, bodenNetz, minStufe }) {
  return function fussHoehe(x, y, z, probe = planet.probe(x, y, z, 0.5)) {
    // Wasser und Ufer mit fehlender Mesh-Probe behalten ihre kontinuierliche Höhe.
    if (probe.wasser > probe.h + 0.02) return probe.h;
    const radius = bodenNetz.radius(x, y, z, minStufe);
    return Number.isFinite(radius) ? radius - planet.radius : probe.h;
  };
}
