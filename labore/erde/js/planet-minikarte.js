import { clamp, lerp } from '../../../engine/core/math.js';
import { BIOM } from './klima.js';
import { createRegionAbfrage } from './planet-region.js';
import { landepunktVon } from './planet-spawn.js';

const AUFLOESUNG = 55;
const ZEILEN_JE_BILD = 8;   // ~440 Proben je Aufruf (alle 80 ms) → neue Karte nach ~0,6 s
const BIOM_FARBEN = {
  [BIOM.EIS]: [207, 224, 225], [BIOM.TUNDRA]: [140, 150, 129],
  [BIOM.NADELWALD]: [54, 103, 82], [BIOM.MISCHWALD]: [77, 119, 83],
  [BIOM.LAUBWALD]: [92, 135, 79], [BIOM.GRASLAND]: [132, 151, 88],
  [BIOM.STEPPE]: [168, 150, 99], [BIOM.WUESTE]: [196, 165, 106],
  [BIOM.SAVANNE]: [160, 159, 89], [BIOM.REGENWALD]: [50, 113, 72],
};

function zeichneKarte(ctx, { daten, abstand, n }) {
  const bild = ctx.createImageData(n, n);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, probe = daten[i];
    const links = daten[x ? i - 1 : i].hoehe, oben = daten[z ? i - n : i].hoehe;
    const neigung = (probe.hoehe - links) * 0.28 + (probe.hoehe - oben) * 0.42;
    const schatten = clamp(1 + neigung / abstand, 0.62, 1.35);
    const tiefe = clamp(probe.wasserTiefe / 18, 0, 1);
    const farbe = tiefe ? [lerp(61, 20, tiefe), lerp(157, 65, tiefe), lerp(189, 108, tiefe)]
      : probe.lava > 0 ? [240, 110, 37] : BIOM_FARBEN[probe.biom];
    const hell = tiefe ? 1 : schatten;
    for (let c = 0; c < 3; c++) bild.data[i * 4 + c] = farbe[c] * hell;
    bild.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(bild, 0, 0);
}

export function createPlanetMinikarte({ container, planet }) {
  const canvas = container.querySelector('canvas');
  const pfeil = container.querySelector('.minikarte-pfeil');
  const knopf = container.querySelector('.minikarte-ausschnitt');   // Antippen: groß/klein (Klasse „gross“, Größe in wildgrund-ui.css)
  const weite = Math.min(220, planet.radius);
  const halbeWeite = weite / 2;
  canvas.width = AUFLOESUNG;
  canvas.height = AUFLOESUNG;
  const ctx = canvas.getContext('2d');
  const massstab = container.querySelector('.minikarte-massstab');
  massstab.textContent = weite >= 100 ? '50 m' : Math.round(weite / 4) + ' m';
  massstab.style.width = (weite >= 100 ? 50 / weite : 0.25) * 100 + '%';

  let region = null, zuletzt = -Infinity, karteVersion = -1;
  // Neue Karte schrittweise (ZEILEN_JE_BILD Zeilen je Aufruf): 3025 Höhenproben auf einmal gaben am Handy einen spürbaren Ruckler.
  // Bis sie fertig ist, bleibt die alte Karte samt Bezugspunkt stehen.
  let neu = null;
  const abstand = weite / AUFLOESUNG;
  function rasterWeiter(alles) {
    const n = AUFLOESUNG;
    for (let zeilen = 0; neu.z < n && (alles || zeilen < ZEILEN_JE_BILD); neu.z++, zeilen++) {
      for (let x = 0; x < n; x++) neu.daten.push(neu.region.probe((x + 0.5) * abstand - weite / 2, (neu.z + 0.5) * abstand - weite / 2));
    }
    if (neu.z < n) return false;
    zeichneKarte(ctx, { daten: neu.daten, abstand, n });
    region = neu.region; karteVersion = neu.version; neu = null;
    return true;
  }
  knopf.addEventListener('click', () => {
    const gross = container.classList.toggle('gross');
    knopf.setAttribute('aria-expanded', String(gross));
    knopf.setAttribute('aria-label', gross ? 'Karte verkleinern' : 'Karte vergrößern');
  });

  function update({ sichtbar, oben, vorn, jetzt, version }) {
    if (container.hidden === sichtbar) container.hidden = !sichtbar;
    if (!sichtbar || jetzt - zuletzt < 80) return;
    zuletzt = jetzt;

    let p = region?.position([oben.x, oben.y, oben.z]);
    if (!neu && (!p || Math.hypot(p.x, p.z) > weite * 0.24 || version !== karteVersion)) {
      neu = { region: createRegionAbfrage(planet, landepunktVon(oben)), daten: [], z: 0, version };
    }
    // erste Karte (oder nach einem Sprung weit weg) sofort ganz, sonst verteilt
    if (neu && rasterWeiter(!p || Math.hypot(p.x, p.z) > weite * 0.45)) p = region.position([oben.x, oben.y, oben.z]);

    const schritt = 3 / planet.radius;
    const ziel = region.position([oben.x + vorn.x * schritt, oben.y + vorn.y * schritt, oben.z + vorn.z * schritt]);
    const winkel = Math.atan2(ziel.x - p.x, p.z - ziel.z);
    pfeil.style.left = (halbeWeite + p.x) / weite * 100 + '%';
    pfeil.style.top = (halbeWeite + p.z) / weite * 100 + '%';
    pfeil.style.setProperty('--winkel', winkel + 'rad');
  }

  return { update };
}
