/**
 * @modul    gelaende-journal
 * @zweck    Eine geordnete Liste aller Eingriffe in die Welt (Graben, Aufschütten, Krater, Stollen, entfernte Natur, Zauber) – ein Weg zum Anwenden, ein Ereignis, ein Speicherformat; Eingriffe mit Dauer laufen ab; unbekannte Arten bleiben beim Speichern erhalten
 * @api      createGelaendeJournal({arten,jetzt,max}) -> {registriere(typ,art),setze(typ,daten,{dauer})->{id,ergebnis},merke(typ,daten,{dauer})->id,entferne(id)->bool,update()->abgelaufen,export()->{v,ops},import(z)->anzahl,onAenderung(fn)->ab,ops,anzahl,version,dispose()}
 * @beispiel
 *   import { createGelaendeJournal } from '../../engine/world/gelaende-journal.js';
 *   const journal = createGelaendeJournal({ arten: {
 *     grube: { anwenden: (d, { laden }) => feld.setze(d), packe: (d) => [d.x, d.z, d.r], entpacke: ([x, z, r]) => ({ x, z, r }) },
 *   }, jetzt: () => uhr.tag });
 *   journal.import(stand?.gelaende);                                   // Spielstand nachspielen (laden: true)
 *   journal.onAenderung(({ art, op }) => nahwelt.invalidiere());
 *   journal.setze('grube', { x: 3, z: 4, r: 1.2 });                    // anwenden + merken + melden
 *   speicher.gelaende = journal.export();
 * @tags     welt, gelaende, graben, eingriffe, journal, spielstand, speichern, zauber, mehrspieler, deterministisch
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 *
 * Art = { anwenden(daten, { laden }) → ergebnis, aufheben?(daten), packe?(daten) → Array, entpacke?(Array) → daten }.
 *   laden = true beim Nachspielen eines Spielstands (keine Effekte, kein Neubau je Eingriff – der Aufrufer baut einmal am Ende).
 *   Ohne packe/entpacke wird `daten` so gespeichert, wie es ist (muss JSON-tauglich sein).
 * Reihenfolge zählt: Nachspielen wendet in der gespeicherten Reihenfolge an. Arten, die beim Laden noch fehlen, warten:
 *   registriere(typ, art) holt sie in Reihenfolge nach. Was nie registriert wird, bleibt im Export unverändert erhalten.
 * Eingriffe mit Dauer (Spielzeit aus `jetzt()`): update() hebt abgelaufene auf (art.aufheben) und meldet { art: 'weg' }.
 * Gleiche Ops in gleicher Reihenfolge → gleiche Welt (Spielstand, später Mehrspieler).
 */

const VERSION = 1;

export function createGelaendeJournal({ arten = {}, jetzt = () => 0, max = 200_000 } = {}) {
  const typen = new Map(Object.entries(arten));
  let ops = [], naechsteId = 1, version = 0, frist = Infinity;   // frist = frühestes Ende eines befristeten Eingriffs
  const hoerer = new Set();
  const melde = (art, op) => { version++; for (const fn of hoerer) fn({ art, op }); };

  function anwenden(op, laden) {
    const t = typen.get(op.typ);
    if (!t) return undefined;
    op.offen = false;
    return t.anwenden ? t.anwenden(op.daten, { laden }) : undefined;
  }

  /** Neuer Eingriff: anwenden, merken, melden. → { id, ergebnis } */
  function setze(typ, daten, { dauer } = {}) {
    if (!typen.has(typ)) throw new Error(`gelaende-journal: unbekannte Art „${typ}“`);
    const op = neu(typ, daten, dauer);
    const ergebnis = anwenden(op, false);
    ops.push(op);
    melde('neu', op);
    return { id: op.id, ergebnis };
  }
  /** Eingriff nur merken (schon anderswo angewendet, z. B. von einem Baustein, der selbst gräbt). → id */
  function merke(typ, daten, { dauer } = {}) {
    const op = neu(typ, daten, dauer);
    op.offen = false;
    ops.push(op);
    melde('neu', op);
    return op.id;
  }
  function neu(typ, daten, dauer) {
    if (ops.length >= max) throw new Error('gelaende-journal: zu viele Eingriffe');
    const op = { id: naechsteId++, typ, daten, offen: true };
    if (dauer > 0) frist = Math.min(frist, op.bis = jetzt() + dauer);
    return op;
  }

  /** Eingriff zurücknehmen (art.aufheben, falls vorhanden). → true, wenn es ihn gab */
  function entferne(id) {
    const i = ops.findIndex((o) => o.id === id);
    if (i < 0) return false;
    aufheben(ops.splice(i, 1)[0]);
    return true;
  }

  function aufheben(op) {
    if (!op.offen) typen.get(op.typ)?.aufheben?.(op.daten);
    melde('weg', op);
  }

  /** Abgelaufene Eingriffe (mit Dauer) aufheben. Billig je Bild: läuft nur über die Liste, wenn etwas fällig ist. → Zahl */
  function update() {
    const t = jetzt();
    if (t < frist) return 0;
    // In einem Durchlauf verdichten, statt für jeden Ablauf erneut zu suchen und zu verschieben.
    // Erst danach melden, damit ein Hörer gefahrlos neue Eingriffe anhängen kann.
    const faellig = [];
    let behalten = 0;
    frist = Infinity;
    for (const op of ops) {
      if (op.bis !== undefined && op.bis <= t) { faellig.push(op); continue; }
      if (op.bis !== undefined) frist = Math.min(frist, op.bis);
      ops[behalten++] = op;
    }
    ops.length = behalten;
    for (let i = faellig.length - 1; i >= 0; i--) aufheben(faellig[i]);
    return faellig.length;
  }

  /** Art nachträglich anmelden: wartende Ops dieser Art in Reihenfolge nachspielen (laden: true). */
  function registriere(typ, art) {
    typen.set(typ, art);
    // Nur wartende Einträge dieser Art kopieren, auch wenn schon viele Gruben da sind.
    for (const op of ops.filter((o) => o.offen && o.typ === typ)) {
      try { op.daten = entpacke(op); anwenden(op, true); }
      catch (err) { ops.splice(ops.indexOf(op), 1); console.warn('gelaende-journal: Eingriff übersprungen', typ, err?.message); }
    }
  }

  function entpacke(op) {
    if (op.roh === undefined) return op.daten;
    const t = typen.get(op.typ), roh = op.roh;
    delete op.roh;
    return t?.entpacke ? t.entpacke(roh) : roh;
  }

  /** Kompakt fürs Speichern: { v, ops: [[typ, daten | gepackt, bis?], …] } */
  function exportiere() {
    return { v: VERSION, ops: ops.map((op) => {
      const t = typen.get(op.typ);
      const d = op.roh ?? (t?.packe ? t.packe(op.daten) : op.daten);
      return op.bis === undefined ? [op.typ, d] : [op.typ, d, op.bis];
    }) };
  }

  /** Spielstand nachspielen (ersetzt den Inhalt). Kaputte Einträge werden übersprungen. → Zahl der Ops */
  function importiere(z) {
    ops = []; naechsteId = 1; frist = Infinity;
    for (const e of Array.isArray(z?.ops) ? z.ops : []) {
      if (!Array.isArray(e) || typeof e[0] !== 'string' || e[1] === undefined) continue;
      const op = { id: naechsteId++, typ: e[0], daten: null, roh: e[1], offen: true };
      if (Number.isFinite(e[2])) frist = Math.min(frist, op.bis = e[2]);
      ops.push(op);
      if (typen.has(op.typ)) {
        try { op.daten = entpacke(op); anwenden(op, true); }
        catch (err) { ops.pop(); console.warn('gelaende-journal: Eingriff übersprungen', e[0], err?.message); }
      }
    }
    version++;
    return ops.length;
  }

  return {
    registriere, setze, merke, entferne, update,
    export: exportiere, import: importiere,
    onAenderung(fn) { hoerer.add(fn); return () => hoerer.delete(fn); },
    get ops() { return ops; },
    get anzahl() { return ops.length; },
    get version() { return version; },
    dispose() { hoerer.clear(); ops = []; },
  };
}
