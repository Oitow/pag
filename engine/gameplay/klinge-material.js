/**
 * @modul    klinge-material
 * @zweck    Material-Tabelle für Klingen-Treffer (und Zauber auf Stein/Holz): Härte, Schnittwiderstand, Abtrenn-Schwelle, Abprall, Steckenbleiben, Funken, Klang, Deckelfarbe der Schnittfläche – reine Daten
 * @api      KLINGE_MATERIAL ; klingeMaterial(name) -> eintrag ; KLINGE_WAFFEN
 * @beispiel
 *   import { klingeMaterial, KLINGE_WAFFEN } from '../../engine/gameplay/klinge-material.js';
 *   const m = klingeMaterial('holz');      // { haerte: 0.45, widerstand: 7, abtrennen: 20, abprall: 0.35, stecken: true, funken: false, klang: 'holz', … }
 *   const wucht = geschwindigkeit * KLINGE_WAFFEN.schwert.masse;
 * @tags     kampf, klinge, schwert, material, haerte, schnitt, abprall, daten
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */

/**
 * Einheiten: Wucht = Geschwindigkeit am Kontaktpunkt (m/s) × Waffenmasse (kg) × Schnittgüte (0…1) × Schärfe.
 * Ein ruhiger Schwertschlag hat ~5, ein kräftiger ~12, ein voller Hieb ~18.
 * - haerte 0…1: wie sehr die Klinge zurückgeworfen wird (auch Rückstoß-Stärke)
 * - widerstand: Wucht, ab der die Klinge überhaupt einschneidet (darunter: Abprall)
 * - abtrennen: Wucht, ab der ein Teil mit Radius 6 cm ganz durchtrennt wird (skaliert mit dem Radius); Infinity = nie
 * - abprall 0…1: Anteil der Schwunggeschwindigkeit, der beim Abprall umkehrt
 * - bremse 0…1: Anteil des Schwungs, den ein Schnitt kostet (Rest schwingt weiter)
 * - stecken: Klinge bleibt nach dem Einschneiden stecken (statt durchzugehen), dünne Teile werden trotzdem abgetrennt
 * - funken / partikel: was beim Treffer sprüht ('funken' | 'splitter' | 'stroh' | 'spritzer' | 'staub')
 * - klang: Art des Treffer-Geräuschs, deckel: Farbe der Schnittfläche (Hex)
 */
export const KLINGE_MATERIAL = Object.freeze({
  fleisch: Object.freeze({ haerte: 0.15, widerstand: 2.5, abtrennen: 13, abprall: 0.1, bremse: 0.3, stecken: false, schneidbar: true, funken: false, partikel: 'spritzer', klang: 'fleisch', deckel: 0x6a2a24 }),
  leder: Object.freeze({ haerte: 0.3, widerstand: 5, abtrennen: 14, abprall: 0.2, bremse: 0.4, stecken: false, schneidbar: true, funken: false, partikel: 'staub', klang: 'dumpf', deckel: 0x7a5236 }),
  stroh: Object.freeze({ haerte: 0.05, widerstand: 1.5, abtrennen: 4, abprall: 0.05, bremse: 0.15, stecken: false, schneidbar: true, funken: false, partikel: 'stroh', klang: 'stroh', deckel: 0xd8b860 }),
  holz: Object.freeze({ haerte: 0.45, widerstand: 7, abtrennen: 20, abprall: 0.35, bremse: 0.9, stecken: true, schneidbar: true, funken: false, partikel: 'splitter', klang: 'holz', deckel: 0xc89a62 }),
  metall: Object.freeze({ haerte: 0.95, widerstand: 60, abtrennen: Infinity, abprall: 0.6, bremse: 1, stecken: false, schneidbar: false, funken: true, partikel: 'funken', klang: 'metall', deckel: 0x9aa0a8 }),
  stein: Object.freeze({ haerte: 1, widerstand: Infinity, abtrennen: Infinity, abprall: 0.7, bremse: 1, stecken: false, schneidbar: false, funken: true, partikel: 'funken', klang: 'stein', deckel: 0x8a8680 }),
});

/** Waffen für die Klinge: masse (kg), laenge (m, Griff → Spitze), schaerfe (Faktor auf die Wucht). */
export const KLINGE_WAFFEN = Object.freeze({
  schwert: Object.freeze({ masse: 1.3, laenge: 1.0, schaerfe: 1 }),
  axt: Object.freeze({ masse: 1.8, laenge: 0.8, schaerfe: 0.85 }),
  dolch: Object.freeze({ masse: 0.4, laenge: 0.4, schaerfe: 1.1 }),
  stock: Object.freeze({ masse: 0.9, laenge: 1.1, schaerfe: 0 }),
});

/** Eintrag zu einem Materialnamen; Unbekanntes zählt als Holz (sicherer Mittelwert). */
export function klingeMaterial(name) {
  return KLINGE_MATERIAL[name] || KLINGE_MATERIAL.holz;
}
