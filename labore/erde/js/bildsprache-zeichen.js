// Eigene Linienzeichen auf derselben 24er Zeichenfläche. Text und
// Beschriftungen der Knöpfe bleiben auch nach dynamischen Updates erhalten.
const pfad={
  haken:'M3 12l6 6L21 5',
  schaufel:'M4 20q0-7 4-10l6 6Q10 20 4 20Zm7-7 6-6m-2-2 3-3 4 4-3 3Z',
  axt:'M3 22 17 4m-5 0 3-2 7 6-1 5-6-4-4-1Z',
  pilz:'M2 12C2 1 22 1 22 12H2Zm8 0-2 8q4 2 8 0l-2-8M7 9h1m5-2h1',
  fisch:'M2 12q6-10 15-2l5-3v10l-5-3Q8 22 2 12ZM7 11h1',
  berg:'M1 19 9 6l4 6 3-4 7 11H1ZM6 11l3 2 2-3m0 9 5-11 M13 5a2 2 0 1 1 4 0',
  flug:'M3 19C3 11 8 4 22 3l-4 6-5 1 2 2-5 4-5 1m-3 5L16 8',
  schritt:'M13 5a2 2 0 1 0 0-4 2 2 0 1 0 0 4M6 13l1-4 5-2 2 4 5 2m-7-6-2 7 5 3 1 5m-6-8-2 4-5 3',
  menue:'M3 6h18M6 12h12M3 18h18',
  hand:'M7 14V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v9q0 3-3 6h-6l-7-9q-1-3 2-2l2 3Z',
  sprung:'m4 14 8-8 8 8M7 18l5-5 5 5',
  herz:'M12 21 3.8 13C-2 6 7 0 12 7c5-7 14-1 8.2 6L12 21Z',
  wasser:'M12 2C10 6 5 11 5 15a7 7 0 1 0 14 0c0-4-5-9-7-13Z M9 15q0 2 2 3',
  essen:'M2 12h20q-1 8-10 8T2 12ZM9 9Q6 7 9 4m5 5q-3-3 0-7',
  buch:'M12 7Q8 4 2 5v14q6-1 10 2 4-3 10-2V5q-6-1-10 2v14M6 9h2m-2 4h2',
  klinge:'M7 16 18 3l4-1-1 4L9 18m-5-5 8 8M2 22l6-6',
  schild:'M12 2 3 5v5q1 8 9 12 8-4 9-12V5L12 2Zm0 4v12',
  sprungseite:'M2 7h7L4 17h7l-1 5 11-13h-7l2-7-7 5',
  hacke:'m3 20 12-15 2 2L5 22Z M4 3q14-2 17 13L16 9l-5-4Z',
  sack:'M5 10q0-5 7-5t7 5l1 10q0 2-8 2t-8-2ZM9 5q0-4 3-4t3 4M5 10q7 4 14 0m-7 1v4M8 16v3h8v-3',
  stein:'m2 15 4-8 9-3 6 6 1 7-7 4-10-2Zm4-8 5 6 10-3m-10 3 4 8',
  funke:'M10 3q1 10 8 10-7 1-8 9-1-8-8-9 7 0 8-10ZM18 2v6m-3-3h6',
  hammer:'M3 21 14 9l2 2L5 22Zm6-15 5-4 8 8-4 5Z',
  saat:'M12 22q0-10-6-13m5 7Q1 15 2 6q9 0 9 10Zm1 1q0-11 10-13 0 9-9 10',
  werk:'m2 9 10-5 10 5-10 5ZM2 9v8l10 5 10-5V9M12 14v8M7 7l10 5v4',
  segel:'M2 13Q3 3 12 3t10 10l-10 8Zm0 0 10-3 10 3m-10 8V10m-5 1q1-6 5-8 4 2 5 8',
  ton:'M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q6 7 0 14',
  still:'M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m-6 0 6-6',
  feuer:'M10 2q2 5-3 9l-1-3Q-2 23 12 22q13-1 6-15l-2 5Q15 6 10 2Zm2 12q-6 6 0 8 5-2 0-8',
  holz:'M2 15a5 5 0 1 0 10 0 5 5 0 1 0-10 0Zm2-4 10-8q7-2 8 7l-11 8M7 13v4',
  blatt:'M4 20Q-1 7 21 3q0 20-17 17Zm-2 2 13-13',
  beere:'M7 12a4 4 0 1 0 .1 0M16 11a4 4 0 1 0 .1 0M11 12q0-8 5-10M11 9Q3 9 3 3q7-1 8 6',
  kleid:'M7 3q5 5 10 0l6 6-4 4-2-2v10H7V11l-2 2-4-4Z'
};
const felder={aGraben:'hacke',aBauen:'berg',aRucksack:'sack',aWerfen:'stein',bZauberFach:'funke',kBauen:'hammer',aSaeen:'saat',aHerstellen:'werk',aEssen:'essen',aGleiter:'segel',kFackel:'feuer',kSchlag:'klinge',kBlock:'schild',kAusweich:'sprungseite',aTon:'ton'};
const variante={'♠':'schaufel','🍄':'pilz','🐟':'fisch','🪵':'holz','🪨':'stein','🌿':'blatt','🫐':'beere','🪓':'axt','⛏':'hacke','🧥':'kleid','🪂':'segel','🥣':'essen','🥩':'essen','🍞':'essen','⚒':'werk'};
export const taschenZeichen=(bild,id='')=>id.startsWith('saat')?'saat':variante[bild]||'werk';
export function zeichenEinrichten(doc) {
  const regeln=[];
  for(const [name,d] of Object.entries(pfad)){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke="black" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round" d="'+d+'"/></svg>';
    regeln.push('--wg-'+name+':url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  }
  const stil=doc.createElement('style');
  stil.textContent=':root{'+regeln.join(';')+'}'+Object.entries(felder).map(([id,name])=>'#'+id+' .s{--zeichen:var(--wg-'+name+')}').join('');
  doc.head.append(stil);
}
