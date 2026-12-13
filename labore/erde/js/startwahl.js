import { panorama } from './bildsprache-panorama.js';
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

/**
 * Zeigt die Auswahl. zonen = KLIMAZONEN ([{key,name}]); beiWahl({ jahreszeit, region }) mit
 * jahreszeit 'fruehling'|'sommer'|'herbst'|'winter'|'zufall', region 'gemaessigt'|<zonen-key>|'zufall'.
 * Gibt eine Funktion zum Entfernen zurück.
 */
export function zeigeStartwahl({ zonen = [], beiWahl = () => {} } = {}) {
  const wahl = { jahreszeit: 'sommer', region: 'gemaessigt' };
  const wurzel = document.createElement('div'); wurzel.id = 'startwahl';
  const karte = document.createElement('div'); karte.className = 'karte';
  wurzel.setAttribute('role','dialog');
  wurzel.setAttribute('aria-labelledby','weltTitel');
  wurzel.append(karte);
  const knoepfe = { jahreszeit: [], region: [] };
  const knopf = (gruppe, wert, text, klein) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    if (klein) { const s = document.createElement('small'); s.textContent = klein; b.append(s); }
    b.dataset.wert=wert;
    b.setAttribute('aria-pressed',String(wahl[gruppe]===wert));
    b.onclick=()=>{
      wahl[gruppe]=wert;
      for(const [w,e] of knoepfe[gruppe]) e.setAttribute('aria-pressed',String(w===wert));
    };
    knoepfe[gruppe].push([wert, b]);
    return b;
  };
  const abschnitt = (titel, gruppe, eintraege) => {
    const h = document.createElement('h3'); h.textContent = titel;
    const r = document.createElement('div'); r.className = 'reihe';
    r.append(...eintraege.map(([w, t, k]) => knopf(gruppe, w, t, k)));
    r.setAttribute('role','group');r.setAttribute('aria-label',titel);
    r.classList.add(gruppe);
    karte.append(h, r);
  };
  const kopf = document.createElement('header');
  kopf.innerHTML=panorama()+'<h1 id="weltTitel">Wildgrund</h1>';
  karte.append(kopf);
  abschnitt('Jahreszeit', 'jahreszeit', [
    ['fruehling', 'Frühling'], ['sommer', 'Sommer', 'empfohlen'], ['herbst', 'Herbst'], ['winter', 'Winter'], ['zufall', 'Zufall', 'Hardcore'],
  ]);
  abschnitt('Startregion', 'region', [
    ['gemaessigt', 'Gemäßigt', 'Standardstart'], ...zonen.map((z) => [z.key, z.name]), ['zufall', 'Zufall', 'Hardcore'],
  ]);
  const los = document.createElement('button'); los.type = 'button'; los.className = 'los'; los.textContent = 'Welt betreten';
  const weg = () => wurzel.remove();
  los.onclick = () => { weg(); beiWahl({ ...wahl }); };
  karte.append(los);
  document.body.append(wurzel);
  return weg;
}
