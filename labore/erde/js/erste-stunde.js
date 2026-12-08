// Ablauf der ersten Spielstunde als Zustandsfolge. Reine Logik: kein THREE, kein DOM.
// Schritte gehen nie zurück; ist eine spätere Bedingung schon erfüllt, wird in einem Bild weitergesprungen.
export const SCHRITTE = ['material', 'werkzeug', 'feuer', 'nacht', 'morgen', 'fluss', 'angekommen'];
const HORIZONT = 0.02; // wie erste-nacht.js: dunkel < -0.02, hell > 0.02
const NACHT = SCHRITTE.indexOf('nacht');

const mehr = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

function materialZiel(l) {
  const s = Math.max(0, 2 - l.steine), k = Math.max(0, 2 - l.stoecke);
  const teile = [];
  if (s) teile.push(mehr(s, 'Stein', 'Steine'));
  if (k) teile.push(mehr(k, 'Stock', 'Stöcke'));
  return `Sammle ${s && k ? '' : 'noch '}${teile.join(' und ')}`;
}

const ZIELE = {
  material: materialZiel,
  werkzeug: () => 'Bau eine Steinaxt (Herstellen)',
  feuer: () => 'Leg einen Steinring und entzünde Feuer',
  nacht: () => 'Bleib nachts am Feuer',
  morgen: () => 'Such den Fluss im Tal',
  fluss: () => 'Furt oder trockener Rücken? Entscheide',
  angekommen: () => 'Du hast die erste Stunde überstanden',
};

export function createErsteStunde(start = null) {
  let idx = 0, dunkel = false;

  function lade(z) {
    const i = SCHRITTE.indexOf(z && z.schritt);
    idx = i >= 0 ? i : 0;
    dunkel = !!(z && z.dunkel) && idx === NACHT;
  }

  function zustand() { return { schritt: SCHRITTE[idx], dunkel }; }

  // Ist der aktuelle Schritt erledigt? (Nacht pflegt dabei ihren Dunkel-Merker.)
  function erledigt(l) {
    switch (SCHRITTE[idx]) {
      case 'material': return (l.steine >= 2 && l.stoecke >= 2) || l.hatAxt || l.feuerBrennt;
      case 'werkzeug': return l.hatAxt || l.feuerBrennt;
      case 'feuer': return l.feuerBrennt;
      case 'nacht':
        if (l.tot) { dunkel = false; return false; }
        if (l.sonne < -HORIZONT) dunkel = true;
        return dunkel && l.sonne > HORIZONT;
      case 'morgen': return l.amFluss || l.flussGequert || l.flussUmgangen;
      case 'fluss': return l.flussGequert || l.flussUmgangen;
      default: return false;
    }
  }

  function bild(lage = {}) {
    const l = {
      steine: 0, stoecke: 0, hatAxt: false, holz: 0, feuerBrennt: false, feuerNah: false,
      sonne: 1, tot: false, amFluss: false, flussGequert: false, flussUmgangen: false,
      ...lage, ...(zugriff && zugriff.lage),
    };
    let neu = false;
    while (idx < SCHRITTE.length - 1 && erledigt(l)) {
      idx++; neu = true; dunkel = false;
    }
    if (SCHRITTE[idx] === 'nacht') erledigt(l); // frisch betreten: dunkle Lage gleich merken
    return { schritt: SCHRITTE[idx], ziel: ZIELE[SCHRITTE[idx]](l), neu };
  }

  // Test-Zugang: nur bei ?test=1 (Durchlauf-Test im Browser setzt damit Lage-Werte fest, tests/erde-durchlauf.browser.mjs)
  const zugriff = typeof window !== 'undefined' && /[?&]test=1(&|$)/.test(window.location?.search || '')
    ? (window.__ersteStunde = { lage: null, zustand, setze(l) { this.lage = l; } }) : null;
  lade(start);
  return { bild, zustand, lade, get schritt() { return SCHRITTE[idx]; } };
}
