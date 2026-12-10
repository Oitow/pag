// Gemeinsamer Zielstrahl (Erde-Labor): was das Fadenkreuz in der Bildmitte trifft, treffen auch Graben, Bauen, Zauber, Jagd.
// Ich-Sicht: Augenpunkt + Blick. Schulteransicht: die Renderkamera sitzt versetzt – der Strahl läuft durch die Bildmitte
// und beginnt am Punkt, der dem Spieler am nächsten liegt (so zählt die Reichweite ab Spieler, nicht ab Kamera).
// planet-kamera.js schreibt je Bild, alle Zielnutzer lesen `zielO` (Ursprung, absolut wie `cam`) und `zielD` (Einheitsvektor).
import * as THREE from 'three';

export const zielO = new THREE.Vector3();
export const zielD = new THREE.Vector3(0, 0, -1);
