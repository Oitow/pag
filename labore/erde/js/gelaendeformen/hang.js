// Hangfeld: Gefälle der groben Geologie-Höhe je Zelle (aus den 8 Nachbarn), billig und stetig interpoliert.
// Reine Logik ohne THREE. Je Zelle einmal gerechnet (träge), danach nur 4 Tabellenzugriffe je Höhenabfrage.
export function createHangFeld({ G, GH, R }) {
  const nz = G.nb.length / 8;
  const SK = 2000, NEU = -32768;
  const gr = new Int16Array(nz * 4).fill(NEU);   // 8 Byte je Zelle (Cache!), NEU = noch nicht gerechnet; Steigung in 1/2000 m/m
  const { dir, nb } = G;
  function rechne(c) {
    const cx = dir[c * 3], cy = dir[c * 3 + 1], cz = dir[c * 3 + 2];
    let a = 0, b = 0, d = 0, e = 0, f = 0, g = 0, bx = 0, by = 0, bz = 0, s2 = 0;
    for (let k = 0; k < 8; k++) {
      const m = nb[c * 8 + k];
      if (m < 0) continue;
      const ex = dir[m * 3] - cx, ey = dir[m * 3 + 1] - cy, ez = dir[m * 3 + 2] - cz, dh = GH[m] - GH[c];
      a += ex * ex; b += ex * ey; d += ex * ez; e += ey * ey; f += ey * ez; g += ez * ez;
      bx += ex * dh; by += ey * dh; bz += ez * dh; s2 += ex * ex + ey * ey + ez * ez;
    }
    // Normalkomponente festnageln (Höhenunterschiede enthalten keine Radialinformation)
    const p = s2 / 8;
    a += p * cx * cx; b += p * cx * cy; d += p * cx * cz; e += p * cy * cy; f += p * cy * cz; g += p * cz * cz;
    const det = a * (e * g - f * f) - b * (b * g - f * d) + d * (b * f - e * d);
    if (Math.abs(det) < 1e-30) { gr[c * 4] = gr[c * 4 + 1] = gr[c * 4 + 2] = 0; return; }
    const ix = (bx * (e * g - f * f) - b * (by * g - f * bz) + d * (by * f - e * bz)) / det;
    const iy = (a * (by * g - bz * f) - bx * (b * g - f * d) + d * (b * bz - by * d)) / det;
    const iz = (a * (e * bz - f * by) - b * (b * bz - by * d) + bx * (b * f - e * d)) / det;
    const q = (v) => Math.max(-32000, Math.min(32000, Math.round(v / R * SK)));
    gr[c * 4] = q(ix); gr[c * 4 + 1] = q(iy); gr[c * 4 + 2] = q(iz);
  }
  return {
    /** Schreibt ort.hang (Steigung m/m) und ort.fall (tangentiale Einheitsrichtung bergab). gw = Gitter-Gewichte. */
    lese(gw, ort, rx, ry, rz) {
      let gx = 0, gy = 0, gz = 0;
      for (let i = 0; i < 4; i++) {
        const c = gw.z[i], w = gw.w[i];
        if (gr[c * 4] === NEU) rechne(c);
        gx += w * gr[c * 4]; gy += w * gr[c * 4 + 1]; gz += w * gr[c * 4 + 2];
      }
      gx /= SK; gy /= SK; gz /= SK;
      const rd = gx * rx + gy * ry + gz * rz; gx -= rd * rx; gy -= rd * ry; gz -= rd * rz;   // tangential
      const l = Math.sqrt(gx * gx + gy * gy + gz * gz);
      ort.hang = l;
      if (l > 1e-9) { ort.fall[0] = -gx / l; ort.fall[1] = -gy / l; ort.fall[2] = -gz / l; }
      else { ort.fall[0] = ort.fall[1] = ort.fall[2] = 0; }
    },
  };
}
