// Ein asymmetrischer Gebirgssporn zwischen zwei bereits generierten Landmarken.
// Die Längsrippe hat Felsstufen, ihre geschwungene Schulter trägt einen gleichmäßigen Schuttanstieg.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
const weich=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
function schulter(t,breite){return breite*Math.sin(Math.PI*t)*(.55+.27*Math.sin(4*Math.PI*t));}

export function beschreibeMassiv(start,R,basis){
  const oben=start.richtung,vorn=start.vorn,quer=[vorn[1]*oben[2]-vorn[2]*oben[1],vorn[2]*oben[0]-vorn[0]*oben[2],vorn[0]*oben[1]-vorn[1]*oben[0]];
  const laenge=R*dot(start.ziel,vorn)/dot(start.ziel,oben);
  const breite=Math.min(480,laenge*.19);
  // Die Schulter folgt der Seite, auf der das Ausgangsgelände schon näher am Anstiegsprofil liegt.
  function abweichung(seite){
    let summe=0;
    for(const t of [.22,.44,.66,.83]){
      const x=seite*schulter(t,breite),z=t*laenge;
      const d=norm(oben.map((a,j)=>a+(x*quer[j]+z*vorn[j])/R));
      summe+=Math.abs(basis.hoehe(...d,2)-start.boden-t*start.relief);
    }
    return summe;
  }
  const seite=abweichung(1)<=abweichung(-1)?1:-1;
  return {oben,vorn,quer:quer.map(v=>v*seite),seite,laenge,breite,fuss:start.boden,anstieg:start.relief,R};
}

export function massivHoehe(m,X,Y,Z,h){
  const {oben,vorn,quer,R,laenge,breite}=m;
  // Die meisten Kacheln liegen außerhalb der kleinen Kugelkappe.
  const n=X*oben[0]+Y*oben[1]+Z*oben[2];
  if(n<1-2*(laenge/R)**2)return h;
  const z=(X*vorn[0]+Y*vorn[1]+Z*vorn[2])*R/n,t=z/laenge;
  if(t<=-.06||t>=1.09)return h;
  const x=(X*quer[0]+Y*quer[1]+Z*quer[2])*R/n;
  if(Math.abs(x)>=breite*1.4)return h;
  const s=Math.min(1,Math.max(0,t)),w=schulter(s,breite);
  const rand=weich((1.4-Math.abs(x)/breite)/.46)*weich((t+.06)/.06)*weich((1.09-t)/.09);
  const huelle=Math.sin(Math.PI*s);
  const flanke=(x-w)/breite;
  // Ein flacherer Sattel unter dem letzten Aufschwung. Die Schulter biegt um die Felsstufen.
  const sattel=.022*Math.sin(4*Math.PI*s)*Math.sin(Math.PI*s);
  const sockel=m.fuss+m.anstieg*(t+sattel);
  const rippe=Math.exp(-((flanke+.48)**2)/.055);
  const stufen=.5+.5*Math.tanh(2.8*Math.sin(9*Math.PI*s+2*flanke));
  const rinne=Math.exp(-((flanke-.60)**2)/.07);
  const relief=breite*huelle*(rippe*(.25+.34*stufen)-.33*rinne);
  const saum=weich(Math.abs(flanke)/.28);
  // Das vorhandene Felsrelief bleibt in den Flanken sichtbar, an der Schulter klingt es aus.
  const felsdetail=18*Math.tanh((h-sockel)/110)+3*Math.sin(h*.041);
  const ziel=sockel+(relief+felsdetail*huelle)*saum;
  return h+(ziel-h)*rand;
}

export function schulterweg(m,planet){
  const {oben,vorn,quer,R,laenge,breite}=m,punkte=[];
  const n=Math.ceil(laenge/32);
  let meter=0;
  for(let i=0;i<=n;i++){
    const t=i/n,z=t*laenge,x=schulter(t,breite);
    const richtung=norm(oben.map((a,j)=>a+(x*quer[j]+z*vorn[j])/R));
    const boden=planet.hoehe(...richtung,.5),vor=punkte.at(-1);
    if(vor)meter+=Math.hypot(x-vor.x,z-vor.z,boden-vor.boden);
    punkte.push({x,z,richtung,boden});
  }
  const erster=punkte[1];
  return {oben,vorn,quer,punkte,antritt:norm(vorn.map((v,j)=>v*erster.z+quer[j]*erster.x)),laenge:meter,hoehenmeter:punkte.at(-1).boden-punkte[0].boden};
}
