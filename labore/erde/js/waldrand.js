// Kleine Prüfstrecke im echten Gelände: feste Kamera aus Seed und Höhenabfrage, keine neuen Weltobjekte.
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const kreuz = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const WALDRAND_METER = 60;

// Von einer nahen, trockenen Kuppe in Richtung Wald. Kantige Steilwände und offene Gewässer meiden.
export function findeWaldrand(planet, anker) {
  const d = norm(anker), R = planet.radius;
  const e = norm(kreuz(Math.abs(d[1]) > 0.9 ? [1,0,0] : [0,1,0], d)), n = kreuz(d,e);
  const punkt = (x,y) => norm(d.map((v,i) => v * R + e[i]*x + n[i]*y));
  let best = null;
  for (const ende of [0, 40, 85, 145]) for (let i=0; i<10; i++) {
    const winkel = (i / 10 + (Math.abs(planet.seed % 29) / 29)) * Math.PI*2;
    const c = Math.cos(winkel), s = Math.sin(winkel);
    const bei = (m,q=0) => {
      const quer = q + 2.8 * Math.sin(Math.PI*m/WALDRAND_METER);
      return punkt((ende+m-WALDRAND_METER)*c-quer*s, (ende+m-WALDRAND_METER)*s+quer*c);
    };
    let h = null, maxSteig = 0, gesamt = 0, wasser = false;
    for (let m=0;m<=WALDRAND_METER;m+=10) {
      const p=planet.probe(...bei(m),1);
      if (!(p.h > Math.max(0,p.wasser)+1.5) || p.vulkan > 0.35) { wasser=true; break; }
      if (h !== null) maxSteig=Math.max(maxSteig,Math.abs(p.h-h));
      h=p.h;
      gesamt += Math.max(0, p.feuchte - 0.35);
      if (m % 20===0) {
        const links=planet.probe(...bei(m,-4),1), rechts=planet.probe(...bei(m,4),1);
        if (links.h <= Math.max(0,links.wasser)+0.4 || rechts.h <= Math.max(0,rechts.wasser)+0.4) { wasser=true; break; }
        maxSteig=Math.max(maxSteig,Math.abs(links.h-rechts.h)*0.82);
      }
    }
    if (wasser || maxSteig>14) continue;
    const punktzahl = gesamt * 1.8 - maxSteig * 0.52 - ende * 0.014;
    if (!best || punktzahl > best.punktzahl) best={ bei, punktzahl };
  }
  return best?.bei ?? null;
}

export function waldrandSchalter(p) {
  const probe = p.get('ort') === 'waldrand';
  const nummer = p.get('waldpunkt');
  const meter = nummer === '2' ? 26 : nummer === '3' ? 54 : 0;
  return { probe, meter, gang: probe && p.get('waldgang') === '1', neu: p.get('waldboden') !== 'alt' };
}
