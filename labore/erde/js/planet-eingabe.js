/**
 * @modul    planet-eingabe
 * @zweck    Wildgrund-Steuerung: Tasten, Touch-Stick (links), Blick ziehen (rechts), Hoch/Runter-Knöpfe; alles los beim App-Wechsel
 * @api      createPlanetEingabe({canvas, joyEl, knopfEl, hochEl, runterEl, drehe, beiEingriff}) -> {tasten, stick, hochRunter, zuruecksetzen(), dispose()}
 * @version  1.0.0
 * @three    nein
 */
const RADIUS = 55;   // Stick-Ausschlag in px

export function createPlanetEingabe(o) {
  const { canvas: cv, joyEl, knopfEl, hochEl, runterEl, drehe = () => {}, beiEingriff = () => {} } = o;
  const tasten = new Set();
  const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
  const blickZ = { id: null, x: 0, y: 0 };
  let hochRunter = 0;
  const weg = [];   // [ziel, typ, f] zum Abmelden
  const an = (ziel, typ, f, opt) => { ziel.addEventListener(typ, f, opt); weg.push([ziel, typ, f]); };
  cv.classList.add('spiel-flaeche');

  function stickBewegen(x, y) {
    const dx = x - stick.x0, dy = y - stick.y0;
    const m = Math.max(RADIUS, Math.hypot(dx, dy));
    stick.x = dx / m;
    stick.y = dy / m;
    knopfEl.style.transform = `translate(${stick.x * RADIUS}px,${stick.y * RADIUS}px)`;
  }
  function zeigerStart(e) {
    const amStick = e.currentTarget === joyEl;
    if (amStick && stick.id !== null) return;
    const grenzen = cv.getBoundingClientRect();
    const links = e.clientX < grenzen.left + grenzen.width / 2;
    if (amStick || (e.pointerType !== 'mouse' && links && stick.id === null)) {
      const rect = amStick ? joyEl.getBoundingClientRect() : null;
      stick.id = e.pointerId;
      stick.x0 = rect ? rect.left + rect.width / 2 : e.clientX;
      stick.y0 = rect ? rect.top + rect.height / 2 : e.clientY;
      if (!amStick) {
        joyEl.style.left = (e.clientX - RADIUS) + 'px';
        joyEl.style.top = (e.clientY - RADIUS) + 'px';
      }
      joyEl.classList.add('aktiv');
      stickBewegen(e.clientX, e.clientY);
    } else if (blickZ.id === null) {
      Object.assign(blickZ, { id: e.pointerId, x: e.clientX, y: e.clientY });
    } else return;
    e.preventDefault();
    // Fenster-Hörer übernehmen, wenn Pointer Capture fehlschlägt.
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* Eingabe läuft weiter. */ }
  }
  function zeigerLos(e) {
    if (!e || e.pointerId === stick.id) {
      stick.id = null;
      stick.x = stick.y = 0;
      knopfEl.style.transform = '';
      joyEl.style.left = joyEl.style.top = '';
      joyEl.classList.remove('aktiv');
    }
    if (!e || e.pointerId === blickZ.id) blickZ.id = null;
  }
  function zuruecksetzen() {
    zeigerLos();
    tasten.clear();
    hochRunter = 0;
  }

  an(globalThis, 'keydown', (e) => tasten.add(e.code));
  an(globalThis, 'keyup', (e) => tasten.delete(e.code));
  for (const flaeche of [cv, joyEl]) {
    an(flaeche, 'pointerdown', zeigerStart);
    an(flaeche, 'lostpointercapture', zeigerLos);
    an(flaeche, 'contextmenu', (e) => e.preventDefault());
  }
  an(globalThis, 'pointermove', (e) => {
    if (e.pointerId === stick.id) stickBewegen(e.clientX, e.clientY);
    else if (e.pointerId === blickZ.id) {
      drehe(-(e.clientX - blickZ.x) * 0.004, -(e.clientY - blickZ.y) * 0.004);
      blickZ.x = e.clientX;
      blickZ.y = e.clientY;
      beiEingriff();
    }
  });
  an(globalThis, 'pointerup', zeigerLos);
  an(globalThis, 'pointercancel', zeigerLos);
  an(globalThis, 'blur', zuruecksetzen);
  an(document, 'visibilitychange', () => { if (document.hidden) zuruecksetzen(); });
  for (const [el, w] of [[hochEl, 1], [runterEl, -1]]) {
    an(el, 'pointerdown', (e) => { e.preventDefault(); hochRunter = w; beiEingriff(); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) an(el, ev, () => { hochRunter = 0; });
  }

  return {
    tasten, stick, zuruecksetzen,
    get hochRunter() { return hochRunter; },
    dispose() { for (const [z, t, f] of weg) z.removeEventListener(t, f); weg.length = 0; },
  };
}
