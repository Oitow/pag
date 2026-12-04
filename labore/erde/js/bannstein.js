import * as THREE from 'three';

// Die fünf Angriffswellen der Wichtflut, an die Gegnergrenze der Planetenwelt angepasst.
const WELLEN = [
  { ab: 0, anteil: 0.1, richtungen: [-Math.PI / 2] },
  { ab: 18, anteil: 0.12, richtungen: [0, Math.PI / 2] },
  { ab: 40, anteil: 0.16, richtungen: [Math.PI, -Math.PI / 2] },
  { ab: 66, anteil: 0.2, richtungen: [-Math.PI / 2, 0, Math.PI / 2, Math.PI] },
  { ab: 92, anteil: 0.24, richtungen: [-Math.PI / 2, 0, Math.PI / 2, Math.PI] },
];

export function createBannstein({ gruppe, welt, horde, max, zufall, melde }) {
  const stein = new THREE.Mesh(new THREE.OctahedronGeometry(1.7),
    new THREE.MeshStandardMaterial({ color: 0xaaf2e4, emissive: 0x32796a, roughness: 0.3 }));
  stein.scale.y = 1.8;
  stein.visible = false;
  gruppe.add(stein);
  let punkt = null, leben = 0, zeit = 0, welle = 0;
  function beende(text) {
    punkt = null;
    stein.visible = false;
    if (text) melde(text);
  }
  return {
    get ziel() { return punkt; },
    get status() { return punkt ? ' · Bannstein ' + Math.ceil(leben) + ' LP · Welle ' + welle + '/5' : ''; },
    starte(ziel) {
      punkt = { ...ziel, radius: 2 };
      leben = 600; zeit = 0; welle = 0;
      stein.visible = true;
      return 'Verteidige den Bannstein gegen fünf Wellen.';
    },
    beende,
    update(dt, ereignisse) {
      if (!punkt) return;
      zeit += dt;
      punkt.y = welt.bodenHoehe(punkt.x, punkt.z);
      stein.position.set(punkt.x, punkt.y + 3, punkt.z);
      stein.rotation.y += dt;
      for (const e of ereignisse) if (e.typ === 'biss') leben -= e.schaden;
      if (leben <= 0) return beende('Der Bannstein ist gefallen.');
      const angriff = WELLEN[welle];
      if (!angriff) {
        if (!horde.anzahl) beende('Der Bannstein hält. Alle fünf Wellen besiegt!');
        return;
      }
      if (zeit < angriff.ab) return;
      welle++;
      const anzahl = Math.ceil(max * angriff.anteil);
      for (let i = 0; i < anzahl; i++) {
        const a = angriff.richtungen[i % angriff.richtungen.length] + (zufall() - 0.5) * 0.6;
        const r = 23 + zufall() * 12, x = punkt.x + Math.cos(a) * r, z = punkt.z + Math.sin(a) * r;
        if (welt.bodenHoehe(x, z) >= welt.wasserHoehe(x, z)) horde.spawne(i % 12 ? 'ratte' : 'riesenratte', x, z);
      }
    },
  };
}
