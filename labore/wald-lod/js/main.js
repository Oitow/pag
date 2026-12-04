import * as THREE from 'three';
import { bodenHoehe, createWaldLabor } from './wald.js';

const $ = (id) => document.getElementById(id);
const profil = $('budget'), verfahren = $('verfahren'), fahrt = $('fahrt');
const ort = new URLSearchParams(location.search).get('ort');
fahrt.value = ort === 'panorama' ? 100 : ort === 'waldrand' ? 55 : 0;
const status = $('status');
const canvas = $('wald');

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const szene = new THREE.Scene();
  szene.background = new THREE.Color(0xbaccc0);
  szene.fog = new THREE.FogExp2(0xbaccc0, 0.0040);
  szene.add(new THREE.HemisphereLight(0xfff0ce, 0x87948c, 1.65));
  const sonne = new THREE.DirectionalLight(0xffdfad, 2.0);
  sonne.position.set(-40, 35, 18);
  szene.add(sonne);

  const kamera = new THREE.PerspectiveCamera(57, 1, 0.4, 810);
  const wald = createWaldLabor({ renderer, szene });
  const zahlen = new Intl.NumberFormat('de-DE');
  let aenderung = true, hoehe = 1, bereit = false;
  let fensterBeginn = 0, bilder = 0, letzteCalls = -1;

  const aktualisiereAuswahl = () => {
    profil.disabled = verfahren.value === 'abstand';
    aenderung = true;
  };
  verfahren.addEventListener('change', aktualisiereAuswahl);
  profil.addEventListener('change', aktualisiereAuswahl);
  fahrt.addEventListener('input', aktualisiereAuswahl);
  const groesse = new ResizeObserver(() => {
    const breite = Math.max(1, canvas.clientWidth);
    hoehe = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
    renderer.setSize(breite, hoehe, false);
    kamera.aspect = breite / hoehe;
    kamera.updateProjectionMatrix();
    aenderung = true;
  });
  groesse.observe(canvas);

  renderer.setAnimationLoop((ms) => {
    if (!bereit) {
      bereit = wald.laden();
      if (!bereit) return;
      status.hidden = true;
    }
    if (aenderung) {
      const t = Number(fahrt.value) / 100;
      const x = 6 + 72 * t, z = 29 + 121 * t;
      kamera.position.set(x, bodenHoehe(x, z) + 2.4 + 127 * t ** 1.7, z);
      kamera.lookAt(-4 + 11 * t, 5 + 5 * t, -51 - 80 * t);
      const werte = wald.verteilen({
        kamera, hoehePx: hoehe, bildgroesse: verfahren.value === 'bild', budget: Number(profil.value),
      });
      $('dreiecke').textContent = zahlen.format(werte.dreiecke);
      $('stufen').textContent = werte.stufen.map((n) => zahlen.format(n)).join(' / ');
      fensterBeginn = ms;
      bilder = 0;
      $('fps').textContent = '–';
      aenderung = false;
    }
    wald.update(ms / 1000);
    renderer.render(szene, kamera);
    if (letzteCalls !== renderer.info.render.calls) {
      letzteCalls = renderer.info.render.calls;
      $('draws').textContent = letzteCalls;
    }
    bilder++;
    if (ms - fensterBeginn >= 800) {
      $('fps').textContent = Math.round(bilder * 1000 / (ms - fensterBeginn));
      fensterBeginn = ms;
      bilder = 0;
    }
  });

  addEventListener('pagehide', (ereignis) => {
    if (ereignis.persisted) return;
    groesse.disconnect();
    renderer.setAnimationLoop(null);
    wald.dispose();
    renderer.dispose();
  });
}

try {
  start();
} catch (fehler) {
  status.textContent = 'Der Wald konnte nicht gestartet werden.';
  console.error(fehler);
}
