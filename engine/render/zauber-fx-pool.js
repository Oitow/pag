/**
 * @modul    zauber-fx-pool
 * @zweck    Fester Partikel-Pool für Zauber-Effekte (reine Logik, ohne THREE): Bewegung, Schwerkraft, Dämpfung, Farbverlauf, Ausblenden
 * @api      createPartikelPool(max) -> { max, anzahl, emit({pos,vel,leben,gr0,gr1,farbe0,farbe1,deck,grav,daempf}) -> bool, update(dt), schreibe(position, farbe, groesse) -> anzahl, leere() }
 * @beispiel
 *   const pool = createPartikelPool(500);
 *   pool.emit({ pos: [0, 1, 0], vel: [0, 3, 0], leben: 0.8, gr0: 0.3, gr1: 0.05, farbe0: [1, .6, .2], farbe1: [.3, .05, 0] });
 *   pool.update(1 / 60); pool.schreibe(posArray, farbeArray, groesseArray);
 * @tags     partikel, effekt, zauber, pool, handy
 * @version  1.0.0
 * @status   entwurf
 * @three    nein
 */

const S = 19; // Felder je Partikel: 0-2 Pos, 3-5 Tempo, 6 Alter, 7 Leben, 8-9 Größe von/bis, 10-12 Farbe von, 13-15 Farbe bis, 16 Deckkraft (0 = additiv), 17 Schwerkraft, 18 Dämpfung

export function createPartikelPool(max = 1000) {
  const d = new Float32Array(max * S);
  let n = 0;
  return {
    max,
    get anzahl() { return n; },
    /** Neues Partikel; false, wenn der Pool voll ist (Obergrenze hart). */
    emit(o) {
      if (n >= max) return false;
      const i = n++ * S, p = o.pos, v = o.vel || [0, 0, 0], a = o.farbe0 || [1, 1, 1], b = o.farbe1 || a;
      d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2];
      d[i + 3] = v[0]; d[i + 4] = v[1]; d[i + 5] = v[2];
      d[i + 6] = 0; d[i + 7] = Math.max(0.01, o.leben ?? 1);
      d[i + 8] = o.gr0 ?? 0.2; d[i + 9] = o.gr1 ?? d[i + 8];
      d[i + 10] = a[0]; d[i + 11] = a[1]; d[i + 12] = a[2];
      d[i + 13] = b[0]; d[i + 14] = b[1]; d[i + 15] = b[2];
      d[i + 16] = o.deck ?? 0; d[i + 17] = o.grav ?? 0; d[i + 18] = o.daempf ?? 0;
      return true;
    },
    update(dt) {
      for (let k = 0; k < n; k++) {
        const i = k * S;
        d[i + 6] += dt;
        if (d[i + 6] >= d[i + 7]) { // abgelaufen: letztes Partikel hierher kopieren
          n--;
          if (k !== n) d.copyWithin(i, n * S, n * S + S);
          k--; continue;
        }
        const dm = Math.max(0, 1 - d[i + 18] * dt);
        d[i + 3] *= dm; d[i + 4] = d[i + 4] * dm - d[i + 17] * dt; d[i + 5] *= dm;
        d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt;
      }
    },
    /** Füllt die GPU-Puffer: Farbe (rgba, Alpha = Deckkraft·Ausblendung) ist vormultipliziert-tauglich. */
    schreibe(pos, farbe, gr) {
      for (let k = 0; k < n; k++) {
        const i = k * S, t = d[i + 6] / d[i + 7];
        const ein = Math.min(1, t * 12), f = ein * (1 - t) * (1 - t * 0.3);
        pos[k * 3] = d[i]; pos[k * 3 + 1] = d[i + 1]; pos[k * 3 + 2] = d[i + 2];
        farbe[k * 4] = (d[i + 10] + (d[i + 13] - d[i + 10]) * t) * f;
        farbe[k * 4 + 1] = (d[i + 11] + (d[i + 14] - d[i + 11]) * t) * f;
        farbe[k * 4 + 2] = (d[i + 12] + (d[i + 15] - d[i + 12]) * t) * f;
        farbe[k * 4 + 3] = d[i + 16] * f;
        gr[k] = d[i + 8] + (d[i + 9] - d[i + 8]) * t;
      }
      return n;
    },
    leere() { n = 0; },
  };
}
