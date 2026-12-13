// Sonnenschatten mit Zwischenspeicher („Schatten-Cache“) für Wildgrund.
// Bisher wurde die Sonnenschattenkarte (Gelände, Bäume, Bauten, Figur, Tiere: ~100 Draw-Calls, ~300k Dreiecke) JEDES Bild neu
// gezeichnet. Jetzt:
//  • Ruhendes (Ebene 0) zeichnet ein Hilfslicht nur bei Bedarf in eine eigene Karte (Kamera > 1,5 m gewandert, Sonne > 0,3° weiter,
//    Welt geändert). Dazwischen bleibt der Schattenkasten fest an seinem Ort (Floating Origin: um den Kameraweg zurückgeschoben).
//  • Jedes Bild entsteht die Sonnenkarte billig: ein Rechteck kopiert die gespeicherte Tiefe (mit echter Tiefe, damit verdeckte
//    Figuren richtig verdeckt bleiben), dann nur Bewegtes (Figur, Tiere; Ebene EBENE_BEWEGT) obendrauf. Eine Karte, ein Abtasten.
//  • Licht-Sparen: Richtungslichter ohne Helligkeit (Fernschatten-Träger) rechnen im Shader weder Schatten noch Licht,
//    Punktlichter (Fackel) nur dort, wo sie wirklich leuchten.
// Eingehängt in renderer.shadowMap.render (läuft innerhalb von renderer.render, dort ist THREEs Zustand gültig).
import * as THREE from 'three';

export const EBENE_BEWEGT = 6, EBENE_CACHE = 7;
const WEG = 1.5;                       // m Kameraweg bis zur Neuberechnung (Kasten ±40 m, Nahschatten nötig bis 38 m)
const SONNE_COS = Math.cos(THREE.MathUtils.degToRad(0.3));

// Gesucht im Licht-Baustein von THREE 0.170 (geprüft in tests/erde-licht-sparen.test.mjs, läuft mit three in der CI)
const RE_DIREKT = '\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n';
export const LICHT_SPAREN = {
  schatten: '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
  richtung: RE_DIREKT + '#if ( NUM_RECT_AREA_LIGHTS > 0 )',     // Ende der Richtungslicht-Schleife
  punkt: RE_DIREKT + '#if ( NUM_SPOT_LIGHTS > 0 )',             // Ende der Punktlicht-Schleife (Fackel-Lichter)
};
const NUR_WENN_HELL = '\t\tif ( dot( directLight.color, vec3( 1.0 ) ) > 0.0 ) RE_Direct(';

let _da = false;
/** Einmal vor dem ersten Übersetzen eines Materials. Gibt zurück, welche Teile eingebaut wurden. */
export function installiereLichtSparen(C = THREE.ShaderChunk) {
  const ok = { richtung: false, punkt: false };
  if (_da) return ok; _da = true;
  let t = C.lights_fragment_begin;
  // Richtungslichter: Gleichförmige Bedingung (Uniform) → kein Divergenz-Nachteil; Ergebnis identisch, da so ein Licht nichts beiträgt
  if (t.includes(LICHT_SPAREN.schatten) && t.includes(LICHT_SPAREN.richtung)) {
    t = t.replace(LICHT_SPAREN.schatten, '( directLight.visible && receiveShadow && directionalLightShadow.shadowIntensity > 0.0 && dot( directLight.color, vec3( 1.0 ) ) > 0.0 ) ? getShadow( directionalShadowMap[ i ]')
      .replace(LICHT_SPAREN.richtung, LICHT_SPAREN.richtung.replace('\t\tRE_Direct(', NUR_WENN_HELL));
    ok.richtung = true;
  }
  // Punktlichter (zwei Fackel-Lichter liegen immer in der Szene, meist mit Stärke 0, damit beim Anzünden nichts neu übersetzt wird):
  // ohne Licht an diesem Pixel (aus oder weiter als die Reichweite) entfällt die ganze Lichtrechnung. Ergebnis identisch (Beitrag 0).
  if (t.includes(LICHT_SPAREN.punkt)) { t = t.replace(LICHT_SPAREN.punkt, LICHT_SPAREN.punkt.replace('\t\tRE_Direct(', NUR_WENN_HELL)); ok.punkt = true; }
  if (!ok.richtung || !ok.punkt) console.warn('schatten-cache: Licht-Baustein unbekannt – Licht-Sparen teilweise aus', ok);
  C.lights_fragment_begin = t;
  return ok;
}

/** sonne = Sonnenlicht (Schattenkasten schon eingestellt), scene, camera = Hauptkamera (sieht EBENE_BEWEGT mit). */
export function createSchattenCache({ renderer, sonne, scene, camera }) {
  installiereLichtSparen();
  camera.layers.enable(EBENE_BEWEGT);
  const sm = renderer.shadowMap;

  // Hilfslicht: zeichnet nur Ruhendes in die gespeicherte Karte (nicht in der Szene, THREE sieht es sonst nie)
  const hilfe = new THREE.DirectionalLight();
  hilfe.castShadow = true;
  hilfe.shadow.autoUpdate = false;
  for (const k of ['left', 'right', 'top', 'bottom', 'near', 'far']) hilfe.shadow.camera[k] = sonne.shadow.camera[k];
  hilfe.shadow.camera.updateProjectionMatrix();
  // „Kameras“ nur für den Ebenen-Test beim Schattenzeichnen (THREE prüft die Ebenen der übergebenen Kamera)
  const ruhendCam = new THREE.Camera();                                             // Ebene 0
  const bildCam = new THREE.Camera(); bildCam.layers.set(EBENE_BEWEGT); bildCam.layers.enable(EBENE_CACHE);
  const vollCam = new THREE.Camera(); vollCam.layers.enable(EBENE_BEWEGT);          // Vergleich: alles jedes Bild (wie früher)

  // Rechteck, das in der Sonnenkarte die gespeicherte Tiefe ausgibt (Farbe = gepackte Tiefe, gl_FragDepth = echte Tiefe)
  const kopie = new THREE.ShaderMaterial({
    uniforms: { karte: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `#include <packing>
uniform sampler2D karte; varying vec2 vUv;
void main() { vec4 c = texture2D(karte, vUv); gl_FragColor = c; gl_FragDepth = unpackRGBAToDepth(c); }`,
  });
  const rechteck = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  rechteck.customDepthMaterial = kopie;
  rechteck.castShadow = true;
  rechteck.frustumCulled = false;
  rechteck.layers.set(EBENE_CACHE);   // die Hauptkamera sieht es nie
  rechteck.visible = false;
  scene.add(rechteck);

  const P0 = new THREE.Vector3(), T0 = new THREE.Vector3(), C0 = new THREE.Vector3(), S0 = new THREE.Vector3(), d = new THREE.Vector3();
  const gruende = { aus: 0, start: 0, an: 0, welt: 0, sonne: 0, weg: 0 };
  let hatKarte = false, version = '', warAn = false, neuN = 0, bilder = 0, aus = false, plan = null;

  // Eingehängt: läuft in renderer.render vor dem Hauptbild (THREEs Zustand gültig, Szene-Matrizen aktuell)
  const original = sm.render;
  sm.render = function (lichter, sz, kam) {
    if (plan && sz === scene) {
      const p = plan; plan = null;
      if (p.neu) {
        hilfe.updateMatrixWorld(); hilfe.target.updateMatrixWorld();
        hilfe.shadow.needsUpdate = true; sm.needsUpdate = true;
        original.call(this, [hilfe], scene, ruhendCam);
        kopie.uniforms.karte.value = hilfe.shadow.map.texture;
        hatKarte = true;
      }
      rechteck.visible = !aus && hatKarte;
      sonne.shadow.needsUpdate = true; sm.needsUpdate = true;
      original.call(this, [sonne], scene, aus ? vollCam : bildCam);
      rechteck.visible = false;
    }
    return original.call(this, lichter, sz, kam);   // übrige Lichter (Fernschatten, Mond); die Sonne ist schon fertig
  };

  function setzeGroesse(n) {
    if (hilfe.shadow.mapSize.x !== n) {
      hilfe.shadow.mapSize.set(n, n);
      if (hilfe.shadow.map) { hilfe.shadow.map.dispose(); hilfe.shadow.map = null; }
    }
    hatKarte = false;
  }

  /** Jedes Bild NACH schattenZiel() und VOR renderer.render(). cam = Kameralage absolut (m); sonneDir = Richtung zur Sonne;
   *  an = Nahschatten sinnvoll; welt = Text, der sich ändert, wenn sich Ruhendes ändert (Graben, Fällen, Bauen, nahe Kacheln …). */
  function update(cam, sonneDir, an, welt, staerke) {
    sonne.shadow.intensity = an ? staerke : 0;
    sonne.shadow.needsUpdate = false;   // die Sonne zeichnet nur der Einhänger
    if (!an) { warAn = false; plan = null; return; }
    bilder++;
    if (hilfe.shadow.mapSize.x !== sonne.shadow.mapSize.x) setzeGroesse(sonne.shadow.mapSize.x);
    const neu = !aus && (!hatKarte || !warAn || welt !== version || cam.distanceToSquared(C0) > WEG * WEG || sonneDir.dot(S0) < SONNE_COS);
    if (neu) gruende[!hatKarte ? 'start' : !warAn ? 'an' : welt !== version ? 'welt' : sonneDir.dot(S0) < SONNE_COS ? 'sonne' : 'weg']++;
    else if (aus) gruende.aus++;
    warAn = true;
    if (neu) {
      // Kasten dort, wo schattenZiel() ihn gerade hingesetzt hat (in Texelschritten eingerastet)
      hilfe.position.copy(sonne.position); hilfe.target.position.copy(sonne.target.position);
      P0.copy(sonne.position); T0.copy(sonne.target.position); C0.copy(cam); S0.copy(sonneDir);
      version = welt; neuN++;
    } else if (!aus) {
      // Kasten bleibt an seinem Ort in der Welt: um den Kameraweg zurückschieben (gleiche Tiefen wie in der gespeicherten Karte)
      d.subVectors(cam, C0);
      sonne.position.copy(P0).sub(d); sonne.target.position.copy(T0).sub(d);
    }
    plan = { neu };
  }

  return {
    update, setzeGroesse,
    /** Teilbaum als „bewegt“ markieren: kommt jedes Bild frisch in die Sonnenkarte, nie in die gespeicherte. */
    bewegt(obj) { obj.traverse((o) => o.layers.set(EBENE_BEWEGT)); },
    /** true = Zwischenspeicher aus (alles jedes Bild neu, wie früher) – zum Vergleichen: ?schattencache=aus */
    set aus(v) { aus = !!v; },
    /** Warum wurde die gespeicherte Karte neu gezeichnet? (Zähler, fürs Messen) */
    gruende,
    /** Anteil der Bilder mit neu gezeichneter Ruhe-Karte seit dem letzten Aufruf (fürs HUD). */
    quote() { const q = bilder ? neuN / bilder : 0; neuN = 0; bilder = 0; return q; },
    dispose() {
      sm.render = original;
      scene.remove(rechteck); rechteck.geometry.dispose(); rechteck.material.dispose(); kopie.dispose();
      hilfe.shadow.map?.dispose();
    },
  };
}
