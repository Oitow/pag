// Planet-Schalter (Erde-Labor): liest die URL-Parameter (?ort=, ?seed=, ?r=, Proben-Flags) einmal und stellt sie als
// ein gefrorenes Objekt bereit. Setzt dabei die Klassen am <html> (Handfeuer, erste Stunde) und ?person=1 für Proben.
// Nur Auswertung der URL – keine Spielzustände (die bleiben in planet.js).
import { kuestenLichtModus } from './kuestenlicht.js';
import { lichtProbe } from './planet-lichtstil.js?v=20261209-g1b';
import { waldrandSchalter } from './waldrand.js';

export const P = new URLSearchParams(location.search);
const TALDEMO = P.get('ort') === 'talflug';
const HOFTEST = P.get('ort') === 'hofprobe';
const GEBIRGSPILOT = P.get('ort') === 'gebirgspilot';
const GRAT = GEBIRGSPILOT && P.get('grat') === 'schulter';
const GRATBLICK = GEBIRGSPILOT && P.get('panorama') === '1' && P.get('gratblick') === '1';
const BERGAUF = GEBIRGSPILOT && (GRAT || P.get('aufstieg') === '1') && P.get('panorama') !== '1';
const BERGHOEHLE = BERGAUF && !GRAT && P.get('hoehlenweg') === '1' && P.get('hoehlen') !== 'aus' && P.get('voxel') !== '1';
const FLUSSKEHRE = P.get('ort') === 'flusskehre';
const FLUSSRAST = FLUSSKEHRE && P.get('fundort') === 'rastplatz' && P.get('panorama') !== '1';
// Standardstart (ohne ?ort / ?landung): „Die erste Stunde“ – Wildstart am Boden mit Feuer von Hand, Nacht und Spielstand.
// Plan: docs/plaene/TASKFORCE-ERSTE-STUNDE.md. Der Turm bleibt über ?ort=turm und das Ortsmenü erreichbar.
const SZENEN_SCHALTER = ['landung', 'lichtprobe', 'abend', 'feuer', 'panorama', 'grabtest', 'stollentest', 'hoehle', 'zeige', 'ueber',
  'gleiter', 'bautest', 'feldtest', 'schmiedetest', 'waldpunkt', 'waldgang', 'licht', 'hangwetter', 'mess'];   // Proben, die ihren eigenen Start brauchen
const ERSTE_STUNDE = (!P.get('ort') || P.get('ort') === 'start') && !SZENEN_SCHALTER.some((k) => P.has(k));
const WILDSTART = P.get('ort') === 'wildstart' || ERSTE_STUNDE;
const ERSTNACHT = WILDSTART && P.get('abend') === '1';
const FEUERHAND = WILDSTART && !ERSTNACHT && (P.get('feuer') === 'hand' || ERSTE_STUNDE);
document.documentElement.classList.toggle('wildgrund-handfeuer',FEUERHAND);
document.documentElement.classList.toggle('wildgrund-erste-stunde',ERSTE_STUNDE);
const GRIFFPROBE = WILDSTART && P.get('physik') === 'griff' && !ERSTNACHT && !FEUERHAND;
const CLUTTER = WILDSTART && !ERSTNACHT && P.get('clutter') === '1';
const PILOT = FLUSSKEHRE || (WILDSTART && !ERSTE_STUNDE) || GEBIRGSPILOT;   // Proben ohne Spielstand; die erste Stunde speichert
const DAEMMERTEST = P.get('ort') === 'daemmerwald';
const DAEMMER_AN = P.get('daemmer') !== '0';
const HOFFLUG = HOFTEST && P.get('hofflug') === '1';
const HANGAUSSCHNITT = GEBIRGSPILOT && P.get('panorama') === '1' && P.get('hangausschnitt') === '1';
const HANGBILD = HANGAUSSCHNITT && P.get('hangbild') === 'neu';
const KUESTEN_LICHT = kuestenLichtModus(P);
const LICHTPROBE = lichtProbe(P);
const WALDRAND = waldrandSchalter(P);
// Die Waldrandprobe behält ihre Vergleichsvarianten. Im Spiel nur die
// Bodenmaske übernehmen, ohne die teurere Kronenprobe einzuschalten.
const WALDSTIL = WALDRAND.probe ? P.get('waldstil') === 'neu'
  : WALDRAND.neu && P.get('waldstil') !== 'alt' && P.get('bodenbild') !== 'aus';
const WALDERDE = WALDSTIL || (WALDRAND.probe && P.get('bodenbild') === 'wald');
if ((WALDRAND.probe || PILOT) && !P.has('person')) P.set('person', '1');
// Alte Küstenprobe behält ihre eigene Referenz. Für Wildgrund ist die gemeinsame Lichtkurve der Standard.
const LICHTSTIL = P.get('lichtstil') !== 'alt' && !KUESTEN_LICHT;
const SEED = +(P.get('seed') || 7);
const R = (+(P.get('r') || 100)) * 1000;          // Radius in m (Standard 100 km)
const ATMO = R * 0.25;                             // Dicke der Lufthülle (Himmel wird ab ~6 km dunkler)

export const SCHALTER = Object.freeze({ TALDEMO, HOFTEST, GEBIRGSPILOT, GRAT, GRATBLICK, BERGAUF, BERGHOEHLE, FLUSSKEHRE, FLUSSRAST, SZENEN_SCHALTER, ERSTE_STUNDE, WILDSTART, ERSTNACHT, FEUERHAND, GRIFFPROBE, CLUTTER, PILOT, DAEMMERTEST, DAEMMER_AN, HOFFLUG, HANGAUSSCHNITT, HANGBILD, KUESTEN_LICHT, LICHTPROBE, WALDRAND, WALDSTIL, WALDERDE, LICHTSTIL, SEED, R, ATMO });
