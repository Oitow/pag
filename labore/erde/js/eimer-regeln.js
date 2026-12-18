// Ein Kessel für den ganzen Vorrat. Frisches Rohwasser setzt die Kochung zurück.
import { createHandfeuer } from './handfeuer-regeln.js';
export function createKochstelle() {
  const feuer=createHandfeuer({steinring:true});
  let liter=0, temperatur=12, sauber=false, getrunken=0;
  function giessen(eimer, menge) {
    if (!(menge>0)) return 0;
    const zugang=-eimer.aendereLiter(-Math.min(menge,12-liter));
    if (!(zugang>0)) return 0;
    temperatur=(temperatur*liter+12*zugang)/(liter+zugang);
    liter+=zugang;
    sauber=false;
    return zugang;
  }
  function trinken(leben) {
    if (!sauber || !liter || leben.tot) return 0;
    const menge=leben.trinkeLiter(Math.min(.5,liter));
    liter-=menge; getrunken+=menge;
    if(liter<1e-8) { liter=0; sauber=false; }
    return menge;
  }
  function update(dt,regen,zuenden) {
    feuer.update(dt,regen);
    feuer.halte(dt,zuenden,regen);
    if(liter>0) {
      // Verkürzte Spielzeit. Doppelte Wassermasse braucht doppelt so lange.
      temperatur=Math.min(100,temperatur+dt*(66*feuer.hitze/Math.max(1,liter)-.014*(temperatur-12)));
      if(temperatur>=100) sauber=true;
    }
  }
  return {feuer,giessen,trinken,update,get liter(){return liter;},get sauber(){return sauber;},
    get temperatur(){return temperatur;},get getrunken(){return getrunken;},
    get ziel(){return sauber && liter>=6 && getrunken>0;}};
}
