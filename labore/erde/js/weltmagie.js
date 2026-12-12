import { createElementReaktionen } from '../../../engine/gameplay/element-reaktionen.js';
import { createZauberAnzeige } from '../../../engine/spiel/zauber-anzeige.js';
import { createZauberbuch, ZAUBER } from '../../../engine/gameplay/zauber.js';
import { ERLENWACHT_ZAUBER } from '../../../engine/spiel/modul-zauber.js';

const grundzauber = Object.fromEntries(
  ['wasserguss', 'feuerball', 'eislanze', 'blitz', 'windstoss', 'erdstachel', 'frostnova', 'sog', 'arkan']
    .map(name => [name, ERLENWACHT_ZAUBER[name] ?? ZAUBER[name]])
);

// Varianten der fünf Schulen aus der Zauber-Sandbox auf den gemeinsamen Engine-Effekten.
export const WELTZAUBER = {
  ...grundzauber,
  funken: { ...ZAUBER.arkan, name: 'Funkenflug', element: 'feuer', farbe: 0xff9933, suchend: 0, abkling: 0.7 },
  splitter: { ...grundzauber.eislanze, name: 'Frostsplitter', anzahl: 4, schaden: 9, durchschlag: 1 },
  eiszeit: { ...grundzauber.frostnova, name: 'Eiszeit', radius: 17, abkling: 12, verlangsamt: 6 },
  stein: { ...ZAUBER.feuerball, name: 'Steinwurf', element: 'erde', farbe: 0xb09070, feld: null, umwerfen: true },
  singular: { ...ZAUBER.sog, name: 'Singularität', radius: 13, abkling: 24,
    feld: { ...ZAUBER.sog.feld, dauer: 4, sog: 18 }, feldEnde: { ...ZAUBER.sog.feldEnde, radius: 8 } },
};

export const URGEWALTEN = {
  riss: 'Erdriss', schauer: 'Meteorschauer', sintflut: 'Sintflut', blitzsturm: 'Blitzsturm',
  hurrikan: 'Hurrikan', beben: 'Erdbeben', blink: 'Blinzeln',
};

export function createWeltmagie({ welt, gruppe, horde, fx, melde, guss }) {
  const elemente = createElementReaktionen({ maxFlecken: 40 });
  const anzeige = createZauberAnzeige({ szene: gruppe, welt, fx, anteil: 0.6 });
  const buch = createZauberbuch({ welt, zauber: WELTZAUBER, freiesMana: true });
  function reaktion(r, pos) {
    if (!r.reaktion) return;
    melde(r.reaktion.text);
    for (const f of r.folgen) {
      anzeige.reaktion(f, pos);
      if (f.art !== 'flaeche') continue;
      for (const w of horde.ziele) {
        if (w === pos || w.tot || Math.hypot(w.x - pos.x, w.z - pos.z) > f.radius) continue;
        if (f.nurMit && !elemente.hat(w.id, f.nurMit) && !elemente.bodenBei(w.x, w.z).some(b => b.zustand === f.nurMit)) continue;
        const folge = elemente.treffer(w.id, f.element, { x: w.x, z: w.z, menge: 12 * f.faktor, folge: true });
        horde.schade(w, folge.menge);
      }
    }
  }
  function boden(element, pos, radius) {
    reaktion(elemente.boden(element, pos.x, pos.z, radius), pos);
  }
  function treffer(t, element) {
    const w = t.ziel;
    const r = elemente.treffer(w.id, element, { x: w.x, z: w.z, menge: t.schaden });
    horde.schade(w, r.menge, t);
    if (!w.tot && r.betaeubt > 0) {
      w.zustand = 'benommen'; w.t = 0; w.benommen = r.betaeubt;
    }
    reaktion(r, w);
  }
  return {
    boden, treffer,
    wirke(name, punkt, yaw) {
      const def = WELTZAUBER[name];
      // In der Werkstatt entsteht der Zauber unmittelbar vor dem anvisierten Bodenpunkt.
      const abstand = def.art === 'nova' ? 0 : Math.min(7, def.reichweite * 0.5);
      const x = punkt.x - Math.sin(yaw) * abstand, z = punkt.z - Math.cos(yaw) * abstand;
      const fuss = { x, y: welt.bodenHoehe(x, z), z };
      let nahe = null, distanz = 6;
      for (const w of horde.ziele) {
        const d = Math.hypot(w.x - punkt.x, w.z - punkt.z);
        if (!w.tot && d < distanz) { nahe = w; distanz = d; }
      }
      const r = buch.wirke(name, { ziel: () => ({ von: { ...fuss, y: fuss.y + 1.4 }, fuss, yaw, punkt, ziel: nahe }) });
      return r.ok ? def.name : r.grund === 'abklingzeit' ? 'Zauber klingt ab.' : 'Ein Zauber lädt bereits.';
    },
    update(dt) {
      for (const e of buch.update(dt, horde.ziele)) {
        const farbe = e.def.farbe;
        for (const t of e.treffer) treffer(t, e.def.element);
        if (e.geschossId != null && e.typ === 'einschlag') fx.entferneKugel(e.geschossId);
        if (e.typ === 'kegel') {
          const richtung = { x: Math.sin(e.yaw), y: 0.1, z: Math.cos(e.yaw) };
          fx.funken(e.von, { farbe, richtung, anzahl: 35, tempo: 18, dauer: 0.6 });
          boden('wind', { x: e.von.x + richtung.x * 5, z: e.von.z + richtung.z * 5 }, 5);
        }
        if (e.typ === 'strahl' && e.punkte.length) boden('blitz', e.punkte.at(-1), 2);
        if (e.typ === 'strahl') fx.blitz(e.punkte, { farbe });
        if (e.pos && ['einschlag', 'nova', 'feld', 'feldTakt', 'ankuendigung'].includes(e.typ)) {
          fx.ring(e.pos, { radius: e.radius || 1, farbe, dauer: 0.45 });
          if (e.typ === 'einschlag' && e.def.element === 'wasser') guss?.(e.pos);
          if (e.typ === 'einschlag' || e.typ === 'nova') boden(e.def.element, e.pos, e.radius || 1);
        }
      }
      for (const g of buch.geschosse) fx.kugel(g.id, g, { farbe: g.def.farbe, groesse: 0.32 });
      for (const tick of elemente.update(dt)) horde.schade(horde.wesen.find(w => w.id === tick.id), tick.menge);
      anzeige.flecken(elemente.flecken);
      anzeige.update(dt);
    },
    dispose() {
      for (const g of buch.geschosse) fx.entferneKugel(g.id);
      buch.dispose(); anzeige.dispose(); elemente.dispose();
    },
  };
}
