// Startwahl (J4): Jahreszeit und Startregion beim allerersten Öffnen ohne Spielstand.
// Reine Logik (startTagFuer, ortFuer) ohne DOM; das Overlay zeigeStartwahl() ist die einzige DOM-Stelle.
// Uhr: 7 Tage je Jahreszeit (engine/core/zeit.js) – Tag 1–7 Frühling, 8–14 Sommer, 15–21 Herbst, 22–28 Winter.

const TAG = { fruehling: 2, sommer: 9, herbst: 16, winter: 23 };   // jeweils der 2. Tag der Jahreszeit
const NAMEN = [['fruehling', 'Frühling'], ['sommer', 'Sommer'], ['herbst', 'Herbst'], ['winter', 'Winter']];

/** Starttag der Spieluhr. 'zufall' würfelt mit `zufall()` (0…1) eine der vier Jahreszeiten. Unbekanntes → Sommer. */
export function startTagFuer(jahreszeit, zufall = Math.random) {
  if (jahreszeit === 'zufall') return TAG[NAMEN[Math.min(3, Math.floor(zufall() * 4))][0]];
  return TAG[jahreszeit] ?? TAG.sommer;
}

/**
 * Ortsname für `?ort=`: 'zone-<key>' für eine Klimazone, bei 'zufall' per `zufall()` eine der `zonen` ([{key}]).
 * null = normaler Start (Gemäßigt, leer, unbekannt).
 */
export function ortFuer(region, zufall = Math.random, zonen = []) {
  if (region === 'zufall') return zonen.length ? 'zone-' + zonen[Math.min(zonen.length - 1, Math.floor(zufall() * zonen.length))].key : null;
  return region && region !== 'gemaessigt' && zonen.some((z) => z.key === region || 'zone-' + z.key === region) ? 'zone-' + String(region).replace(/^zone-/, '') : null;
}

const CSS = `
#startwahl{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box;
  background:rgba(8,12,8,.88);color:var(--text,#f3ead2);font:16px/1.3 system-ui,sans-serif;overflow:auto}
#startwahl .karte{width:min(440px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:16px;border-radius:var(--r,14px);
  background:var(--glas-dicht,rgba(16,20,15,.9));border:1px solid var(--rand,rgba(255,240,210,.14))}
#startwahl h2{margin:0 0 4px;font-size:20px}
#startwahl h3{margin:14px 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;opacity:.8}
#startwahl .reihe{display:flex;flex-wrap:wrap;gap:6px}
#startwahl button{flex:1 1 40%;min-height:48px;padding:6px 10px;border-radius:var(--r,14px);font:600 15px system-ui,sans-serif;
  color:inherit;background:rgba(255,255,255,.06);border:1px solid var(--rand,rgba(255,240,210,.14));cursor:pointer}
#startwahl button.on{background:rgba(231,184,90,.32);border-color:var(--bern,#e7b85a)}
#startwahl button small{display:block;font-weight:400;font-size:11px;opacity:.75}
#startwahl button.los{width:100%;flex-basis:100%;margin-top:16px;min-height:54px;font-size:18px;background:rgba(231,184,90,.45)}
`;

/**
 * Zeigt die Auswahl. zonen = KLIMAZONEN ([{key,name}]); beiWahl({ jahreszeit, region }) mit
 * jahreszeit 'fruehling'|'sommer'|'herbst'|'winter'|'zufall', region 'gemaessigt'|<zonen-key>|'zufall'.
 * Gibt eine Funktion zum Entfernen zurück.
 */
export function zeigeStartwahl({ zonen = [], beiWahl = () => {} } = {}) {
  const wahl = { jahreszeit: 'sommer', region: 'gemaessigt' };
  const st = document.createElement('style'); st.textContent = CSS;
  const wurzel = document.createElement('div'); wurzel.id = 'startwahl';
  const karte = document.createElement('div'); karte.className = 'karte';
  wurzel.append(st, karte);
  const knoepfe = { jahreszeit: [], region: [] };
  const knopf = (gruppe, wert, text, klein) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    if (klein) { const s = document.createElement('small'); s.textContent = klein; b.append(s); }
    b.onclick = () => { wahl[gruppe] = wert; knoepfe[gruppe].forEach(([w, e]) => e.classList.toggle('on', w === wert)); };
    b.classList.toggle('on', wahl[gruppe] === wert);
    knoepfe[gruppe].push([wert, b]);
    return b;
  };
  const abschnitt = (titel, gruppe, eintraege) => {
    const h = document.createElement('h3'); h.textContent = titel;
    const r = document.createElement('div'); r.className = 'reihe';
    r.append(...eintraege.map(([w, t, k]) => knopf(gruppe, w, t, k)));
    karte.append(h, r);
  };
  const kopf = document.createElement('h2'); kopf.textContent = 'Wohin und wann?';
  karte.append(kopf);
  abschnitt('Jahreszeit', 'jahreszeit', [
    ['fruehling', 'Frühling'], ['sommer', 'Sommer', 'empfohlen'], ['herbst', 'Herbst'], ['winter', 'Winter'], ['zufall', 'Zufall', 'Hardcore'],
  ]);
  abschnitt('Startregion', 'region', [
    ['gemaessigt', 'Gemäßigt', 'Standardstart'], ...zonen.map((z) => [z.key, z.name]), ['zufall', 'Zufall', 'Hardcore'],
  ]);
  const los = document.createElement('button'); los.type = 'button'; los.className = 'los'; los.textContent = 'Los';
  const weg = () => wurzel.remove();
  los.onclick = () => { weg(); beiWahl({ ...wahl }); };
  karte.append(los);
  document.body.append(wurzel);
  return weg;
}
