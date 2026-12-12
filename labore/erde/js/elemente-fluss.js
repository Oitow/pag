// Geländehöhen und Schichtdicken in Metern. Ein Schritt entspricht 1/15 s.
// „wasser“ ist der Pegel der Welt, „guss“ ein endlicher Wasservorrat pro Zelle.
export function createSchichten({boden, wasser, n, dx, heiss=null, mitGuss=false, strom=null, sickerung=.0014}) {
  const lava=new Float32Array(n*n), basalt=lava.slice(), delta=lava.slice();
  const guss=mitGuss ? lava.slice() : null;
  const nachbarn=[1,-1,n,-n,n+1,n-1,-n+1,-n-1], gefaelle=new Float32Array(8);
  const flaeche=dx*dx;
  let erstarrt=0, meer=0, verdampft=0, versickert=0, abfluss=0, aktiv=false;
  function zufluss(i,dicke,art='lava') {
    if (!(dicke>0) || !Number.isFinite(dicke) || i<0 || i>=lava.length) return;
    (art==='wasser'?guss:lava)[i]+=dicke;
    aktiv=true;
  }
  // Je Flüssigkeit erst alle Abflüsse aufsummieren. Neu eingetroffene Masse
  // darf erst im nächsten Zeitschritt weiterlaufen, unabhängig von der Richtung.
  function verteile(f,istWasser) {
    delta.fill(0);
    for(let i=0;i<f.length;i++) {
      const l=f[i];
      if(!l) continue;
      const rand=i<n || i>=n*(n-1) || i%n===0 || i%n===n-1;
      if(istWasser && (rand || wasser[i]>boden[i]+basalt[i])) {
        abfluss+=l*flaeche;
        f[i]=0;
        continue;
      }
      aktiv=true;
      if(rand) continue;
      const oben=boden[i]+basalt[i]+lava[i]+(istWasser?l:0);
      let summe=0, max=0;
      for(let k=0;k<8;k++) {
        const j=i+nachbarn[k];
        const diff=oben-(boden[j]+basalt[j]+lava[j]+(istWasser?guss[j]:0));
        const fall=Math.max(0,diff)*(k<4?1:Math.SQRT1_2);
        max=Math.max(max,fall);
        summe+=gefaelle[k]=istWasser?fall*fall:fall**3;
      }
      if(!summe) continue;
      const ab=Math.min(l*(istWasser ? .85 : .72),max*.4);
      delta[i]-=ab;
      for(let k=0;k<8;k++) delta[i+nachbarn[k]]+=ab*gefaelle[k]/summe;
    }
    for(let i=0;i<f.length;i++) f[i]+=delta[i];
  }
  function schritt(regen=0,dampf) {
    if(!aktiv) return;
    aktiv=false;
    for(let i=0;i<lava.length;i++) {
      const l=lava[i], w=guss?.[i] || 0;
      if(!l && !w) continue;
      const unten=boden[i]+basalt[i], nass=wasser[i]>unten;
      // Spielregel: ein Liter Guss erstarrt höchstens zwei Liter Schmelze.
      const kontakt=nass?0:Math.min(w,l*.5);
      const fest=Math.min(l,nass?wasser[i]-unten+.05:.0018+.012*regen+kontakt*2);
      basalt[i]+=fest;
      lava[i]-=fest;
      erstarrt+=fest*flaeche;
      if(nass) meer+=fest*flaeche;
      // Die natürlichen Lavaseen der Geologie sind dauerhafte Wärmequellen.
      const dampfW=kontakt+(heiss?.[i]>.3 ? Math.min(w-kontakt,.045) : 0);
      if(w) {
        const verlust=Math.min(w-dampfW,sickerung);
        guss[i]=w-dampfW-verlust;
        verdampft+=dampfW*flaeche;
        versickert+=verlust*flaeche;
      }
      if(nass || regen>0 || dampfW>0) dampf?.(i,Math.max(fest,dampfW),nass||dampfW>0);
    }
    verteile(lava,false);
    if(guss && strom) {
      const fluss=strom.schritt(guss,boden,basalt,lava,wasser);
      abfluss+=fluss.raus*flaeche;
      aktiv ||= fluss.aktiv;
    } else if(guss) verteile(guss,true);
  }
  return {lava,basalt,boden,wasser,guss,zufluss,schritt,
    get aktiv(){return aktiv;},get erstarrt(){return erstarrt;},get meer(){return meer;},
    get verdampft(){return verdampft;},get versickert(){return versickert;},get abfluss(){return abfluss;}};
}
