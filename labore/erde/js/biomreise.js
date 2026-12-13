// Wildgrund: Die Landschaft verrät beim Ankommen, wo sich das Graben lohnt.
// Eine gefundene Probe erschließt nur die Wege ihres eigenen Gebiets.
import { gebiet } from './biomfunde.js';

const TAKT = 0.5;
const VORSPRUNG = 1.15;
const textIds = liste => Array.isArray(liste) ? liste.filter(id => typeof id === 'string' && id) : [];

export function createBiomreise(welt, bestimme = gebiet) {
  const bekannt = new Set(), erschlossen = new Set();
  let aktuell = null, kandidat = null, folge = 0, zeit = 0, ruhe = 0, meldung = 0;
  let vorOrt = false;

  function fund() {
    if (!aktuell || !vorOrt || erschlossen.has(aktuell.id) || !welt.inventar.hat(aktuell.stoff, 1)) return;
    erschlossen.add(aktuell.id);
    // Erst die eigentliche Fundmeldung auslaufen lassen.
    meldung = 2.4;
    welt.speichern();
  }

  const abmelden = welt.inventar.onAenderung(fund);
  const dienst = {
    get aktuell() { return aktuell; },
    status(id) { return erschlossen.has(id) ? 'Erschlossen' : bekannt.has(id) ? 'Entdeckt' : 'Unbekannt'; },
    get entdeckt() { return bekannt.size; },
    get erschlossen() { return erschlossen.size; },
    get tempo() { return vorOrt && erschlossen.has(aktuell?.id) ? VORSPRUNG : 1; },
  };
  welt.dienste.biomreise = dienst;

  function update(dt) {
    zeit += dt;
    ruhe = Math.max(0, ruhe - dt);
    if (zeit < TAKT) return;
    const schritt = zeit;
    zeit %= TAKT;
    const { gehen, schwimmt } = welt.spieler();
    const { x, y, z } = welt.cam;
    const r = Math.hypot(x, y, z);
    // Überflug, Tod und Schwimmen erschließen keine Wege.
    const boden = gehen && !schwimmt && !welt.dienste.ueberleben?.tot && r > 0;
    const ort = boden ? bestimme(welt.planet.probe(x/r, y/r, z/r, 0.5)) : null;
    vorOrt = !!ort && ort.id === aktuell?.id;
    if (!vorOrt) meldung = 0;
    if (!ort) { kandidat = null; folge = 0; return; }
    if (kandidat !== ort.id) { kandidat = ort.id; folge = 0; }
    // Drei aufeinanderfolgende Messungen verhindern Meldungsflackern an Grenzen.
    if (++folge < 3) return;
    if (!vorOrt) {
      aktuell = ort;
      vorOrt = true;
      const neu = !bekannt.has(ort.id);
      if (neu) { bekannt.add(ort.id); welt.speichern(); }
      if (!ruhe) {
        const hinweis = erschlossen.has(ort.id) ? '+15 % Gehtempo' : ort.hinweis;
        welt.melde((neu ? 'Entdeckt · ' : '') + ort.name + ' · ' + hinweis);
        ruhe = 7;
      }
    }
    if (folge === 3) fund();
    else if (meldung > 0 && (meldung -= schritt) <= 0) {
      welt.melde(aktuell.name + ' · Wege erschlossen · +15 % Gehtempo');
    }
  }

  return {
    name: 'biomreise', update,
    zustand: () => ({ bekannt: [...bekannt], erschlossen: [...erschlossen] }),
    lade(z) {
      bekannt.clear(); erschlossen.clear();
      for (const id of textIds(z?.bekannt)) bekannt.add(id);
      for (const id of textIds(z?.erschlossen)) if (bekannt.has(id)) erschlossen.add(id);
      aktuell = kandidat = null; vorOrt = false;
      folge = zeit = ruhe = meldung = 0;
    },
    dispose() {
      abmelden();
      if (welt.dienste.biomreise === dienst) delete welt.dienste.biomreise;
    },
  };
}
