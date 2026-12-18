// Reihenfolge einer Geländekachel. Benachbarte Blöcke liegen auch im Indexpuffer
// zusammen. Es bleibt bei einem Zeichenaufruf pro Kachel, einschließlich Schürze.
const muster = new Map();
function blockMuster(n) {
  if (muster.has(n)) return muster.get(n);
  const seite = n % 4 === 0 ? 4 : 1, breite = n / seite, m = n + 1;
  const idx = [], start = [0];
  // Hilbert-Reihenfolge 4×4, damit auch schmale Ausschnitte oft zusammenhängen.
  const folge = seite === 1 ? [0] : [0,1,5,4,8,12,13,9,10,14,15,11,7,6,2,3];
  function rand(a, b, q) {
    const sa = m*m + q, sb = m*m + (q + 1) % (4*n);
    idx.push(a, sa, b, b, sa, sb);
  }
  for (const nr of folge) {
    const x = nr % seite * breite, y = Math.floor(nr / seite) * breite;
    for (let j = y; j < y + breite; j++) for (let i = x; i < x + breite; i++) {
      const a = j*m+i, b = a+1, c = a+m, d = c+1;
      idx.push(a,b,d, a,d,c);
      if (j === 0) rand(a,b,i);
      if (i === n-1) rand(b,d,n+j);
      if (j === n-1) rand(d,c,3*n-1-i);
      if (i === 0) rand(c,a,4*n-1-j);
    }
    start.push(idx.length);
  }
  const plan = { idx: new Uint16Array(idx), start };
  muster.set(n, plan);
  return plan;
}

// Im Worker einmal aus den tatsächlichen Punkten berechnen. Auch verformte
// Böden, steile Klippen und die tiefen Schürzen bleiben vollständig enthalten.
export function kachelBloecke(n, pos) {
  const { idx, start } = blockMuster(n);
  const grenzen = new Float32Array((start.length-1)*6);
  for (let b=0; b<start.length-1; b++) {
    let x0=Infinity, y0=Infinity, z0=Infinity, x1=-Infinity, y1=-Infinity, z1=-Infinity;
    for (let t=start[b]; t<start[b+1]; t++) {
      const p=3*idx[t], x=pos[p], y=pos[p+1], z=pos[p+2];
      if (x<x0) x0=x; if (y<y0) y0=y; if (z<z0) z0=z;
      if (x>x1) x1=x; if (y>y1) y1=y; if (z>z1) z1=z;
    }
    grenzen.set([x0,y0,z0,x1,y1,z1], b*6);
  }
  return grenzen;
}

export const sichtIndex = n => blockMuster(n).idx.slice();

// Die Kachel ist nur verschoben (gleitender Ursprung). Je Ebene genügt die
// vorderste Ecke der Box. 25 cm Reserve gegen Rundungsfehler an der Bildkante.
function sichtbar(box, b, p, ebenen) {
  const i=b*6;
  for (let j=0; j<ebenen.length; j++) {
    const e=ebenen[j], n=e.normal;
    const d = n.x*(p.x+box[i+(n.x>0?3:0)]) + n.y*(p.y+box[i+(n.y>0?4:1)]) + n.z*(p.z+box[i+(n.z>0?5:2)]);
    if (d + e.constant < -.25) return false;
  }
  return true;
}

export function begrenzeKachel(geo, n, box, position, ebenen) {
  const { start } = blockMuster(n);
  let a=0, b=start.length-2;
  while (a<=b && !sichtbar(box,a,position,ebenen)) a++;
  while (a<b && !sichtbar(box,b,position,ebenen)) b--;
  geo.setDrawRange(start[a], start[b+1]-start[a]);
}
