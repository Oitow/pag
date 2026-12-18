// Kleine Zustandsmaschine für wildes Lagerfeuer. Sekunden beziehen sich auf das laufende Spiel, nicht die Wanduhr.
const MAX=170, GLUT_DAUER=34;
const klemme=(x,a,b)=>Math.max(a,Math.min(b,x));
export function createHandfeuer({steinring=false}={}) {
  let phase=steinring?'ring':'leer', vorrat=0, glut=0, funken=0;
  const braucht=(inv,id,n)=>inv.hat(id,n) && inv.nimm(id,n)===n;
  const regen=r=>klemme(Number(r)||0,0,1);
  function aktion(inv) {
    switch(phase) {
      case 'leer':
        if(!braucht(inv,'steine',2))return 'Zwei Steine fehlen.';
        phase='ring'; return '';
      case 'ring':
      case 'kalt':
        if(!braucht(inv,'stoecke',2))return 'Zwei Stöcke fehlen.';
        phase='holz';vorrat=68;return '';
      case 'glut':
      case 'flamme': {
        if(vorrat>=MAX-18)return 'Die Feuerstelle ist schon gut versorgt.';
        const h=braucht(inv,'holz',1);
        if(!h&&!braucht(inv,'stoecke',1))return 'Holz oder ein Stock fehlt.';
        vorrat=Math.min(MAX,vorrat+(h?74:36));
        phase='flamme';glut=0;return '';
      }
      default:return 'Zum Entzünden gedrückt halten.';
    }
  }
  function halte(dt,an,r=0) {
    if(phase!=='holz'||!an){funken=0;return false;}
    funken+=Math.max(0,dt)/(1.25+1.6*regen(r));
    if(funken<1)return false;
    phase='flamme';funken=0;return true;
  }
  function update(dt,r=0) {
    const n=regen(r);let rest=Math.max(0,dt);
    if(phase==='flamme'){
      const tempo=1+1.35*n, bis=vorrat/tempo;
      const t=Math.min(rest,bis);vorrat=Math.max(0,vorrat-t*tempo);rest-=t;
      if(t>=bis){vorrat=0;glut=GLUT_DAUER;phase='glut';}
    }
    if(phase==='glut'){
      glut=Math.max(0,glut-rest*(1+1.7*n));
      if(!glut)phase='kalt';
    }
  }
  return {aktion,halte,update,get phase(){return phase;},get vorrat(){return vorrat;},
    get funken(){return funken;},get hitze(){return phase==='flamme'?1:phase==='glut'?.35*glut/GLUT_DAUER:0;}};
}
