// Asset-Baukasten-Labor: begehbare Gebäude (P3, gebaeude.js) oder einzelne Bauteile drehbar ansehen (P1, bauwerk.js).
const q = new URLSearchParams(location.search);
const GEBAEUDE = ['huette', 'haus', 'taverne', 'turm', 'ruine'];
const $ = s => document.querySelector(s);
const objekt = $('#objekt');
const ort = q.get('ort') || 'haus';
objekt.value = [...objekt.options].some(o => o.value === ort) ? ort : 'haus';
const gebaeude = GEBAEUDE.includes(objekt.value);
document.body.dataset.modus = gebaeude ? 'gebaeude' : 'teile';
const neu = (aendern) => { const n = new URLSearchParams(location.search); aendern(n); location.search = n.toString(); };
objekt.addEventListener('change', () => neu(n => { n.set('ort', objekt.value); n.delete('blick'); }));

if (gebaeude) {
  $('#gstil').value = q.get('stil') ?? '';
  $('#gstil').addEventListener('change', () => neu(n => { if ($('#gstil').value) n.set('stil', $('#gstil').value); else n.delete('stil'); }));
  $('#seed').addEventListener('click', () => neu(n => { n.set('seed', String(Math.floor(Math.random() * 9999))); n.delete('blick'); }));
  import('./gebaeude.js').then(({ starteGebaeude }) => {
    const lauf = starteGebaeude({ ansicht: $('#ansicht'), info: $('#info'), q });
    $('#tuer').addEventListener('click', lauf.zurTuer);
  });
} else import('./bauwerk.js');
