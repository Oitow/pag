const pfade={
 zurueck:'M8 5 3 10l5 5M3 10h11a6 6 0 0 1 6 6v3',
 vor:'M16 5l5 5-5 5m5-5H10a6 6 0 0 0-6 6v3',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 buch:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
 laden:'M5 10 12 17 19 10 M12 17V2M3 16v5h18v-5',
 stift:'M4 16 17 3l4 4L8 20l-5 1Z M14 6l4 4',
 wuerfel:'M12 2 22 8 12 14 2 8Z M2 8v9l10 5 10-5V8M12 14v8M12 8h.6M5 12.5h.3M8 16.8h.3M18 14h.3',
 portrait:'M8 3H3v5M16 3h5v5M3 16v5h5m8 0h5v-5M8.5 10a3.5 4 0 1 0 7 0 3.5 4 0 1 0-7 0M6 19q6-8 12 0',
 drehen:'M5 9c-9 5 3 11 13 7 9-4 0-9-9-8l3-3M9 8l3 3',
 netz:'M2 7 12 2 22 7 12 12Z M2 7v10l10 5 10-5V7M12 12v10 M2 7l10 15L22 7 M2 7h20',
 pause:'M7 5h2v14H7zM15 5h2v14h-2z',start:'M6 4v16l13-8Z',
 tier:'M2 3 9 7 12 5 15 7 22 3 20 12 21 15 15 18 12 22 9 18 3 15 4 12Z M2 3l7 10 2 4h2l2-4 7-10M6 12l3 1M18 12l-3 1',
 schild:'M12 2q4 3 9 3c0 11-2 13-9 17C5 18 3 16 3 5q5 0 9-3Z M12 6l4 5-4 6-4-6Z',
 tropfen:'M12 2C10 6 4 11 4 15a8 7 0 0 0 16 0c0-4-6-9-8-13Z M8 14q0 3 3 4',
 zu:'M5 5l14 14M19 5 5 19',plus:'M4 12h16M12 4v16',ordner:'M2 18V4h7l3 3h8v3 M2 20l3-10h18l-3 10Z',
 haken:'M4 12l5 5L20 6'
}
export function icon(name){
 return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+pfade[name]+'"/></svg>'
}
