/**
 * @modul    kippkoerper
 * @zweck    Kippender Körper ohne THREE: ein langer Stab (Baum, Pfosten, Säule) kippt um seinen Fuß in eine Richtung, schlägt auf dem echten Boden auf, prallt etwas zurück und bleibt liegen – fester Zeitschritt, deterministisch
 * @api      createKippkoerper({welt,fuss,richtung,laenge,dicke,krone,kroneAb,stumpf,schwerpunkt,traegheit,schwerkraft,start,stoss,sprung,ruhe,schritt,winkel,lage,onAufschlag}) -> {update(dt)->'faellt'|'liegt',winkel,omega,zeit,liegt,drehpunkt,versatz,richtung,drehachse,achse(out?),punkt(f,out?),ursprung(out?),zustand(),dispose()}
 * @beispiel
 *   import { createKippkoerper } from '../../engine/gameplay/kippkoerper.js';
 *   const baum = createKippkoerper({ welt: nahwelt, fuss: { x, y, z }, richtung: { x: dx, z: dz }, laenge: 14, dicke: 0.3, krone: 1.2,
 *     onAufschlag: (tempo, p) => staub(p, tempo) });
 *   // je Bild: baum.update(dt); mesh.quaternion = Drehung(baum.drehachse, baum.winkel) · aufrecht
 * @tags     physik, baum, faellen, kippen, stamm, saeule, einsturz, truemmer, gameplay
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * welt: { bodenHoehe(x, z, y?) } (z. B. nahwelt, kollision). Lokale Meter, y oben. richtung = waagerechte Kipprichtung (wird normiert).
 * Drehpunkt = fuss + stumpf (Standard dicke) nach oben: so liegt der Stamm am Ende mit seiner Dicke auf, statt im Boden zu stecken.
 *   Bild: Netz um den Drehpunkt drehen → sein Fuß liegt bei ursprung().
 * Bewegung: starrer Stab mit Drehpunkt: θ'' = g · schwerpunkt · sin θ / (L · traegheit) (dünner Stab: 0.5 und 1/3).
 * winkel θ: 0 aufrecht … π/2 waagerecht (> π/2 = über die Waagerechte hinaus, hangab). Drehung: um drehachse (rz, 0, −rx) um θ.
 * Boden: Proben entlang des Stabs, Abstand dicke (Stamm) bis kroneAb, dann wachsend bis krone (Spitze) – die Krone setzt früher auf.
 * Kuppe: berührt der Stamm den Boden vor dem Schwerpunkt (Spitze noch in der Luft), kippt er über diese Stelle weiter (Wippe,
 *   der Fuß hebt ab) – bis zu 4 Mal. Laden: lage = zustand() (lokal) → liegt sofort genau so.
 * onAufschlag(tempo, punkt) bei jeder Bodenberührung mit tempo > 0.5 m/s (tempo an der Spitze, punkt = Kronenmitte).
 * Liegt: |ω| nach dem Abprallen < ruhe → bleibt so liegen (kein Rutschen am Hang). Laden: winkel = gespeicherter Winkel → liegt sofort.
 */

const PROBEN = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
const MAX_WINKEL = Math.PI * 0.94;

export function createKippkoerper({
  welt, fuss, richtung = { x: 1, z: 0 }, laenge = 10, dicke = 0.3, krone = dicke, kroneAb = 0.5, stumpf = dicke, schwerpunkt = 0.5,
  traegheit = 1 / 3, schwerkraft = 9.81, start = 0.06, stoss = 0.3, sprung = 0.2, ruhe = 0.25, schritt = 1 / 60, maxSchritte = 8,
  winkel = null, lage = null, onAufschlag = null,
} = {}) {
  if (!welt || typeof welt.bodenHoehe !== 'function') throw new Error('createKippkoerper: welt.bodenHoehe fehlt');
  const rl = Math.hypot(richtung.x, richtung.z) || 1, rx = richtung.x / rl, rz = richtung.z / rl;
  const L = Math.max(0.5, laenge), SL = schwerpunkt * L;
  // Drehpunkt F liegt `versatz` m vom Stumpf entlang des Stamms (0 = Stumpf; > 0 nach dem Kippen über eine Kuppe)
  const F = lage?.drehpunkt ? { ...lage.drehpunkt } : { x: +fuss?.x || 0, y: (+fuss?.y || 0) + stumpf, z: +fuss?.z || 0 };
  let versatz = Math.max(0, +lage?.versatz || 0), wippen = 0;
  const geladen = Number.isFinite(lage?.winkel ?? winkel);
  let th = geladen ? +(lage?.winkel ?? winkel) : start, om = geladen ? 0 : stoss, liegt = geladen, akku = 0, zeit = 0;
  const p = { x: 0, y: 0, z: 0 };
  // θ'' = k · sin θ – Drehmoment und Trägheit um den aktuellen Drehpunkt (Steiner)
  let k = 0;
  const kNeu = () => { const arm = SL - versatz; k = schwerkraft * arm / (traegheit * L * L - SL * SL + arm * arm); };
  kNeu();

  function punktBei(t, f, out = p) {
    const s = Math.sin(t), l = f * L - versatz;
    out.x = F.x + rx * s * l; out.y = F.y + Math.cos(t) * l; out.z = F.z + rz * s * l;
    return out;
  }
  const dickeBei = (f) => (f <= kroneAb ? dicke : dicke + (krone - dicke) * (f - kroneAb) / (1 - kroneAb));
  let tief = 0;   // Probe mit der kleinsten Lücke (nach luecke)
  // kleinster Abstand der Proben zum Boden (negativ = steckt drin)
  function luecke(t) {
    let m = Infinity;
    for (const f of PROBEN) {
      if (Math.abs(f * L - versatz) < 0.05) continue;   // der Drehpunkt selbst
      punktBei(t, f);
      const g = p.y - dickeBei(f) - welt.bodenHoehe(p.x, p.z, p.y);
      if (g < m) { m = g; tief = f; }
    }
    return m;
  }

  function einSchritt(h) {
    const alt = th;
    om += k * Math.sin(th) * h;
    th += om * h;
    if (th > MAX_WINKEL) { th = MAX_WINKEL; om = 0; liegt = true; return; }
    if (luecke(th) >= 0) return;
    let a = alt, b = th;                                // Berührung genau suchen
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (luecke(m) >= 0) a = m; else b = m; }
    th = a;
    luecke(b);
    const tempo = Math.abs(om) * L, fc = tief;
    if (tempo > 0.5) onAufschlag?.(tempo, punktBei(th, 0.75, { x: 0, y: 0, z: 0 }));
    // Kuppe: Berührung vor dem Schwerpunkt, Spitze frei, Drehung vorwärts → über diese Stelle weiterkippen
    if (om > 0 && wippen < 4 && fc * L > versatz + 0.5 && fc * L < SL - 0.3) {
      punktBei(th, 1);
      if (p.y - krone - welt.bodenHoehe(p.x, p.z, p.y) > 0.3) {
        punktBei(th, fc, F);
        versatz = fc * L; wippen++; kNeu();
        om *= 0.5;
        return;
      }
    }
    om = -om * sprung;
    if (Math.abs(om) < ruhe) { om = 0; liegt = true; }
  }

  /** Weiterrechnen (intern feste Schritte). → 'faellt' | 'liegt' */
  function update(dt) {
    if (liegt) return 'liegt';
    akku += Math.min(Math.max(+dt || 0, 0), schritt * maxSchritte);
    while (akku >= schritt - 1e-9 && !liegt) { akku -= schritt; zeit += schritt; einSchritt(schritt); }
    return liegt ? 'liegt' : 'faellt';
  }

  return {
    update,
    get winkel() { return th; },
    get omega() { return om; },
    get zeit() { return zeit; },
    get liegt() { return liegt; },
    get drehpunkt() { return F; },
    get versatz() { return versatz; },
    get laenge() { return L; },
    get richtung() { return { x: rx, z: rz }; },
    /** Drehachse (waagerecht, ⟂ Kipprichtung): Drehung um sie um `winkel` legt „oben“ in die Kipprichtung */
    get drehachse() { return { x: rz, y: 0, z: -rx }; },
    /** Einheitsvektor Fuß → Spitze */
    achse(out = { x: 0, y: 0, z: 0 }) { const s = Math.sin(th); out.x = rx * s; out.y = Math.cos(th); out.z = rz * s; return out; },
    /** Wo der ursprüngliche Fuß jetzt ist (Ursprung des gedrehten Netzes) */
    ursprung(out = { x: 0, y: 0, z: 0 }) { const s = Math.sin(th), l = versatz + stumpf; out.x = F.x - rx * s * l; out.y = F.y - Math.cos(th) * l; out.z = F.z - rz * s * l; return out; },
    /** Punkt bei Anteil f (0 Stumpf … 1 Spitze) */
    punkt(f, out = { x: 0, y: 0, z: 0 }) { return punktBei(th, f, out); },
    /** lokal: { winkel, versatz, drehpunkt, liegt } – als `lage` wieder hineingeben (drehpunkt beim Speichern in Welt umrechnen) */
    zustand: () => ({ winkel: +th.toFixed(4), versatz: +versatz.toFixed(3), drehpunkt: { ...F }, liegt }),
    dispose() {},
  };
}
