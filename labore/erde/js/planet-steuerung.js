// Planet-Steuerung (Erde-Labor): Knöpfe des Ortsmenüs und der Ansicht – Orbit-Test (automatisch vom All zum Boden und zurück),
// Sprünge zu Orten und zum Turm, Fernwald-Schalter, Sichtweite-Panel, Stufenfarben (LOD) und neuer Seed.
// `sv` hält die Sichtweite (Wert + letzte Messzeit); `auto` und `stufenFarben` gehören planet.js und kommen als Getter/Setter über `k`.
import { P } from './planet-schalter.js';

/**
 * k: { R, cam, boden, welt, fernMat, markenMat, stufenMat, bodenMat, MENUE, menueZeigen, setzeOrt, setzeGehen, sprungZumTurm, sprungZumTurmfuss,
 *      Getter+Setter: auto, stufenFarben }
 */
export function createPlanetSteuerung(k) {
  const { R, cam, boden, welt, fernMat, markenMat, stufenMat, bodenMat, MENUE, menueZeigen, setzeOrt, sprungZumTurm, sprungZumTurmfuss } = k;
  const sv = { sichtweite: 0, sichtMesszeit: -Infinity };
  const AUTO_STUFEN = [1_500_000, 200_000, 20_000, 2_000, 200, 20, 2];
  document.getElementById('bOrbit').onclick = () => {
    setzeOrt('kueste'); k.setzeGehen(false);
    const d = cam.clone().normalize();
    cam.copy(d).multiplyScalar(R + boden(d) + AUTO_STUFEN[0]);
    k.auto = { stufen: [...AUTO_STUFEN, ...AUTO_STUFEN.slice(0, -1).reverse()], pause: 0, punkt: d };
  };
  for (const [id, ort] of [['bAll', 'orbit'], ['bBerg', 'berg'], ['bKueste', 'kueste'], ['bFjord', 'fjord'], ['bBoden', 'boden'], ['bFluss', 'fluss'], ['bSee', 'see'], ['bVulkan', 'vulkan'], ['bWald', 'wald']])
    document.getElementById(id).onclick = () => setzeOrt(ort);
  function ansichtFreigeben() {
    MENUE.auf = false;
    menueZeigen();
  }
  document.getElementById('bTurm').onclick = () => { sprungZumTurm(); ansichtFreigeben(); };
  document.getElementById('bTurmFuss').onclick = () => { sprungZumTurmfuss(); ansichtFreigeben(); };
  const sichtKnopf = document.getElementById('bSichttest');
  const sichtPanel = document.getElementById('sichttest');
  const sichtMessung = document.getElementById('sichtMessung');
  document.getElementById('bFernwald').onclick = ({ currentTarget }) => {
    const aktiv = !fernMat.visible;
    fernMat.visible = markenMat.visible = aktiv;
    currentTarget.classList.toggle('on', aktiv);
    currentTarget.setAttribute('aria-pressed', String(aktiv));
    currentTarget.textContent = aktiv ? 'Fernwald an' : 'Fernwald aus';
  };
  const sichtOptionen = [...sichtPanel.querySelectorAll('[data-weite]')];
  const sichtURL = +(P.get('sicht') || 0) * 1000;
  sv.sichtweite = sichtOptionen.some(b => +b.dataset.weite === sichtURL) ? sichtURL : 0;

  function sichtPanelZeigen(auf) {
    sichtPanel.hidden = !auf;
    sichtKnopf.setAttribute('aria-expanded', String(auf));
    if (auf) ansichtFreigeben();
  }
  function markiereSichtweite() {
    for (const knopf of sichtOptionen) {
      const aktiv = +knopf.dataset.weite === sv.sichtweite;
      knopf.classList.toggle('on', aktiv);
      knopf.setAttribute('aria-pressed', String(aktiv));
    }
  }
  markiereSichtweite();
  sichtKnopf.onclick = () => sichtPanelZeigen(true);
  document.getElementById('sichtZu').onclick = () => sichtPanelZeigen(false);
  for (const knopf of sichtOptionen) knopf.onclick = () => {
    const weite = +knopf.dataset.weite;
    if (sv.sichtweite === weite) return;
    sv.sichtweite = weite;
    sichtMessung.textContent = 'Sichtweite wird geändert …';
    markiereSichtweite();
  };
  document.getElementById('bLod').onclick = (e) => {
    k.stufenFarben = !k.stufenFarben;
    e.currentTarget.classList.toggle('on', k.stufenFarben);
    welt.children.forEach((m) => { m.material = k.stufenFarben ? stufenMat[m.userData.L] : bodenMat; });
  };
  document.getElementById('bSeed').onclick = () => {
    const p = new URLSearchParams(location.search);
    p.set('seed', String(1 + Math.floor(Math.random() * 99999)));
    p.delete('landung');
    location.search = p.toString();
  };
  return { sv, sichtPanel, sichtMessung };
}
