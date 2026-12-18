// Runen-Leiste (Form / Element / Verstärker per Tippen kombinieren) und Runenbaum-Ansicht (Wahl 1 aus 3) der Zauberwerkstatt.
import { RUNEN_FORMEN, RUNEN_ELEMENTE, RUNEN_VERSTAERKER, RUNEN_MATERIALIEN, berechne, synergien } from '../../../engine/gameplay/runen-zauber.js';
import { MEISTER } from '../../../engine/gameplay/runen-fortschritt.js';

const $ = (id) => document.getElementById(id);
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const MAT = { fleisch: 'Fleisch', leder: 'Leder', stroh: 'Stroh', holz: 'Holz', metall: 'Metall', stein: 'Stein' };
const ZUSTAND = { nass: 'Nasses', brennend: 'Brennendes', gefroren: 'Gefrorenes', kalt: 'Kaltes', geladen: 'Geladenes' };
const EL = { feuer: 'Feuer', wasser: 'Wasser', erde: 'Erde', luft: 'Luft', wind: 'Luft', frost: 'Frost', blitz: 'Blitz' };

function nameVon(id) {
  return RUNEN_FORMEN[id]?.name || RUNEN_ELEMENTE[id]?.name || RUNEN_VERSTAERKER[id]?.name || MEISTER[id]?.name || id;
}
function textVon(id) {
  return RUNEN_FORMEN[id]?.text || RUNEN_ELEMENTE[id]?.text || RUNEN_VERSTAERKER[id]?.text || MEISTER[id]?.text || '';
}

export function createRunenUi({ fortschritt, beiAenderung = () => {}, beiWahl = () => {} }) {
  const rezept = { form: 'bolzen', element: fortschritt.elemente[0], verstaerker: [] };
  let werte = berechne(rezept, fortschritt.mods);

  function chip(reihe, id, { frei, an, farbe, zeichen, klick, grund }) {
    const b = document.createElement('button');
    b.className = 'chip' + (an ? ' an' : '') + (frei ? '' : ' zu');
    b.innerHTML = `<span class="z">${frei ? zeichen : '🔒'}</span>${nameVon(id)}`;
    if (farbe != null) b.style.setProperty('--f', hex(farbe));
    b.title = frei ? textVon(id) : grund || 'Im Runenbaum freischalten';
    b.onclick = () => (frei ? klick() : toast(b.title, 0x888888));
    reihe.appendChild(b);
  }

  function aktualisiere() {
    // ungültig gewordene Verstärker (Form passt nicht, Plätze voll) fallen weg
    rezept.verstaerker = rezept.verstaerker.filter((v) => fortschritt.hat(v) && (!RUNEN_VERSTAERKER[v].nur || RUNEN_VERSTAERKER[v].nur.includes(rezept.form)));
    while (rezept.verstaerker.length > fortschritt.maxVerstaerker) rezept.verstaerker.pop();
    werte = berechne(rezept, fortschritt.mods);
    const fr = $('formen'), el = $('elemente'), vs = $('verstaerker');
    fr.innerHTML = el.innerHTML = vs.innerHTML = '';
    for (const id in RUNEN_FORMEN) chip(fr, id, { frei: fortschritt.hat(id), an: rezept.form === id, zeichen: RUNEN_FORMEN[id].zeichen, klick: () => { rezept.form = id; aktualisiere(); } });
    for (const id in RUNEN_ELEMENTE) chip(el, id, { frei: fortschritt.hat(id), an: rezept.element === id, farbe: RUNEN_ELEMENTE[id].farbe, zeichen: '◆', klick: () => { rezept.element = id; aktualisiere(); } });
    for (const id in RUNEN_VERSTAERKER) {
      const d = RUNEN_VERSTAERKER[id], passt = !d.nur || d.nur.includes(rezept.form);
      chip(vs, id, { frei: fortschritt.hat(id) && passt, an: rezept.verstaerker.includes(id), zeichen: d.zeichen,
        grund: fortschritt.hat(id) ? `${d.name} passt nicht zu ${RUNEN_FORMEN[rezept.form].name}` : null,
        klick: () => {
          const i = rezept.verstaerker.indexOf(id);
          if (i >= 0) rezept.verstaerker.splice(i, 1);
          else if (fortschritt.maxVerstaerker === 0) return toast('Noch kein Verstärker-Platz', 0x888888);
          else { rezept.verstaerker.push(id); if (rezept.verstaerker.length > fortschritt.maxVerstaerker) rezept.verstaerker.shift(); }
          aktualisiere();
        } });
    }
    const w = werte;
    $('name').innerHTML = `<b style="color:${hex(w.farbe)}">${w.zeichen} ${w.name}</b>`;
    $('werte').textContent = `${w.schaden}${w.proSekunde ? '/s' : ''} Schaden${w.anzahl > 1 ? ' ×' + w.anzahl : ''} · ${w.kosten} Mana · ${w.abkling} s`
      + (w.radius >= 1 ? ` · ⌀ ${(w.radius * 2).toFixed(1)} m` : '') + (w.dauer ? ` · ${w.dauer} s lang` : '') + (w.verzoegerung ? ` · +${w.verzoegerung} s Rune` : '') + (w.ladezeit ? ` · ${w.ladezeit} s laden` : '');
    const m = RUNEN_MATERIALIEN.map((k) => [k, w.material[k] / Math.max(0.01, w.schaden)]).sort((a, b) => b[1] - a[1]);
    const syn = synergien(w.element).filter((s) => s.rolle === 'loest').slice(0, 2).map((s) => `${ZUSTAND[s.mit] || s.mit} → ${s.text.replace('!', '')}`);
    const vor = synergien(w.element).filter((s) => s.rolle === 'bereitet').slice(0, 2).map((s) => `${EL[s.mit]}: ${s.text.replace('!', '')}`);
    $('info').innerHTML = `stark: ${m.slice(0, 2).map(([k, f]) => `${MAT[k]} ×${f.toFixed(1)}`).join(', ')} · schwach: ${MAT[m[5][0]]} ×${m[5][1].toFixed(1)}`
      + (syn.length ? `<br>trifft ${syn.join(', ')}` : '') + (vor.length ? ` · bereitet vor (${vor.join(', ')})` : '');
    $('plaetze').textContent = `Verstärker ${rezept.verstaerker.length}/${fortschritt.maxVerstaerker}`;
    const a = fortschritt.angebot();
    $('splitter').textContent = `◆ ${fortschritt.splitter}`;
    $('baumKnopf').textContent = a ? `Runenbaum ${a.stufe}/7` : 'Runenbaum ✓';
    $('baumKnopf').classList.toggle('bereit', !!a?.leistbar);
    beiAenderung(werte);
  }

  function zeigeBaum() {
    const a = fortschritt.angebot(), box = $('baumInhalt');
    box.innerHTML = '';
    const kopf = document.createElement('div'); kopf.className = 'baumKopf';
    kopf.innerHTML = a ? `<b>Stufe ${a.stufe}: ${a.titel}</b><br>Kosten ◆ ${a.kosten} (du hast ${fortschritt.splitter}). Nimm <b>eine</b> – die anderen beiden sind dann für diese Stufe weg.`
      : '<b>Runenbaum vollständig.</b>';
    box.appendChild(kopf);
    if (a) {
      const karten = document.createElement('div'); karten.className = 'karten';
      for (const id of a.optionen) {
        const k = document.createElement('button'); k.className = 'karte' + (a.leistbar ? '' : ' teuer');
        const farbe = RUNEN_ELEMENTE[id]?.farbe;
        k.innerHTML = `<span class="kz" ${farbe ? `style="color:${hex(farbe)}"` : ''}>${RUNEN_FORMEN[id]?.zeichen || RUNEN_VERSTAERKER[id]?.zeichen || (farbe ? '◆' : '✦')}</span><b>${nameVon(id)}</b><small>${textVon(id)}</small>`;
        k.onclick = () => {
          const r = fortschritt.waehle(id);
          if (!r.ok) return toast(r.grund, 0xff8866);
          toast(`${nameVon(id)} gelernt`, 0xffe08a);
          if (RUNEN_FORMEN[id]) rezept.form = id; else if (RUNEN_ELEMENTE[id]) rezept.element = id;
          beiWahl(id); aktualisiere(); zeigeBaum();
        };
        karten.appendChild(k);
      }
      box.appendChild(karten);
    }
    const verlauf = document.createElement('div'); verlauf.className = 'verlauf';
    verlauf.innerHTML = `<div>Start: Bolzen + ${nameVon(fortschritt.zustand().start)}</div>` + fortschritt.verlauf.map((v) =>
      `<div>${v.stufe}. <b>${nameVon(v.gewaehlt)}</b> <s>${v.verworfen.map(nameVon).join(', ')}</s></div>`).join('');
    box.appendChild(verlauf);
    $('baum').hidden = false;
  }

  let toastT = 0;
  function toast(text, farbe = 0xffffff) {
    const t = $('toast'); t.textContent = text; t.style.color = hex(farbe); t.style.opacity = 1;
    clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; }, 1400);
  }

  $('baumKnopf').onclick = zeigeBaum;
  $('baumZu').onclick = () => { $('baum').hidden = true; };
  aktualisiere();
  return {
    rezept, aktualisiere, zeigeBaum, toast,
    get werte() { return werte; },
    setzeRezept(r) { Object.assign(rezept, { verstaerker: [], ...r }); aktualisiere(); },
    mana(m, max, abkling) {
      $('manaFuell').style.width = `${(100 * m) / max}%`;
      $('manaText').textContent = `${Math.floor(m)} / ${max}`;
      $('abkling').style.width = `${Math.min(100, abkling * 100)}%`;
    },
  };
}
