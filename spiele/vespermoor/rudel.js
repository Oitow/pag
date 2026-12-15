export const namen=['Ritterin','Hirschkönig','Skarra','Silberratte','Nachtpfote','Eisenrücken']
export const rollen=['Duellantin · schnelle Hiebe','Wächter · Flächenschaden','Drache · Feueratem','Jäger · schneller Biss','Jäger · jeder dritte Biss doppelt','Panzer · halbierter Schaden']
export function bestand(s){
 const frei=[true,s.gold>=30,s.queen,s.bond,s.seen[1]>=12,s.seen[2]>=8]
 const alt=s.aktiv??[0]
 s.aktiv=[...new Set(alt)].filter(i=>Number.isInteger(i)&&frei[i]).slice(0,4)
 if(!s.aktiv.length)s.aktiv=[0]
 s.stufen??=[1,1,1,1,1,1]
 s.verbraucht??=0
 const neu=[0,3,1,2,4,5].filter(i=>frei[i]&&!s.bekannt?.includes(i))
 for(const i of neu)if(s.aktiv.length<4&&!s.aktiv.includes(i))s.aktiv.push(i)
 s.bekannt=frei.flatMap((f,i)=>f?[i]:[])
 return neu
}
export function training(s,i){
 const preis=10*s.stufen[i]
 if(!s.bekannt.includes(i)||s.stufen[i]>=10||s.gold-s.verbraucht<preis)return false
 s.verbraucht+=preis;s.stufen[i]++;return true
}
