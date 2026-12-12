// Flachwasser-Näherung für die örtlichen 1-m-Felder. Jede gemeinsame Kante
// führt EINEN gerichteten Volumenstrom. Druckgefälle ändert dessen Schwung.
export function createStrom(n) {
  const feld=()=>new Float32Array(n*n);
  const x=feld(), z=feld(), faktor=feld(), grund=feld();
  const dt=1/15;
  function kante(i,j,q,w) {
    const h=w[i], k=w[j];
    if(!h && !k) return 0;
    const a=grund[i]+h,b=grund[j]+k;
    // Nur die Schicht über der höheren Sohle kann die Kante überqueren.
    const schwelle=Math.max(grund[i],grund[j]);
    const d=Math.max(a,b)-schwelle;
    if(d<=0) return 0;
    const reibung=.36+.17/Math.max(.06,d)+.04*Math.abs(q)/d;
    const neu=(q+dt*9.81*Math.min(4,d)*(a-b))/(1+dt*reibung);
    const frei=(neu>0?a:b)-schwelle;
    return frei>0 ? Math.max(-7*frei,Math.min(7*frei,neu)) : 0;
  }
  function schritt(w,boden,basalt,lava,pegel) {
    let raus=0,aktiv=false;
    for(let i=0;i<w.length;i++) grund[i]=boden[i]+basalt[i]+lava[i];
    for(let i=0;i<w.length;i++){
      if(i%n!==n-1) x[i]=kante(i,i+1,x[i],w);
      if(i<w.length-n) z[i]=kante(i,i+n,z[i],w);
      if(!w[i]) {faktor[i]=0;continue;}
      const ab=Math.max(0,x[i])+Math.max(0,z[i])+Math.max(0,-(x[i-1]||0))+Math.max(0,-(z[i-n]||0));
      faktor[i]=ab>0?Math.min(1,.95*w[i]/(dt*ab)):1;
    }
    // Alle Ausgänge einer Zelle gemeinsam begrenzen, dann konservativ buchen.
    for(let i=0;i<w.length;i++){
      if(x[i]) {x[i]*=faktor[x[i]>0?i:i+1]; w[i]-=x[i]*dt; w[i+1]+=x[i]*dt;}
      if(z[i]) {z[i]*=faktor[z[i]>0?i:i+n]; w[i]-=z[i]*dt; w[i+n]+=z[i]*dt;}
      if(w[i] && (i<n || i>=w.length-n || i%n===0 || i%n===n-1 || grund[i]<pegel[i])){
        raus+=w[i]; w[i]=0;
      }
      if(w[i]) aktiv=true;
    }
    return {raus,aktiv};
  }
  return {x,z,schritt};
}
