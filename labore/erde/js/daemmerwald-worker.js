// Wurzel-SDF nur einmal und nicht im Render-Thread bauen.
import { baueRiesenbaumRoh } from '../../../engine/models/natur/riesenbaum-netz.js';

self.onmessage = ({ data: optionen }) => {
  const { position, normal, farbe, index } = baueRiesenbaumRoh(optionen);
  self.postMessage({ position, normal, farbe, index }, [position.buffer, normal.buffer, farbe.buffer, index.buffer]);
};
