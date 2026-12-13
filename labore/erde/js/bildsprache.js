// Wildgrunds Materialfarben in sRGB. Die Beleuchtung folgt weiterhin der Weltzeit.
import * as T from 'three';
export const stoffe=Object.freeze({
  wolle:'#406565', saum:'#c09a60', tuch:'#9d4933', leder:'#68432f',
  eiche:0x96603b, daube:0xa77249, eisen:0x3e4443, messing:0xd9ad66,
  fahne:0x256467, wasser:0x408c96, schimmer:0x102e34, apfel:0xba3929
});

// In linearem RGB nach ACES. Leichte Trennung kühler Schatten und warmer
// Lichter. Unbeleuchtetes Schwarz bleibt schwarz. Kein zusätzlicher Renderpass.
const kurve=`vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping(color);
  float y = dot(c,vec3(.2126,.7152,.0722));
  float s = 1.0 - smoothstep(.015,.42,y);
  c = mix(vec3(y),c,.86 + .07*s);
  c *= mix(vec3(1.035,1.005,.94),vec3(.80,.99,1.08),s);
  c += s * min(1.,y*65.) * vec3(.0015,.005,.008);
  c *= .90 + .12 * smoothstep(.13,.74,y);
  return clamp(c,0.,1.);
}`;

// Der Three-0.170-Platzhalter ist nur für CustomToneMapping vorgesehen.
// An der üblichen ACES-Ausgabe und an Datenpuffern ändert sich nichts.
export function bildstil(renderer,parameter,knopf) {
  const name='tonemapping_pars_fragment',code=T.ShaderChunk[name];
  const leer='vec3 CustomToneMapping( vec3 color ) { return color; }';
  if(parameter.get('ton')==='aus' || (!code.includes(leer) && !code.includes(kurve))) {
    knopf.hidden=true;
    return;
  }
  if(code.includes(leer)) T.ShaderChunk[name]=code.replace(leer,kurve);
  function setze(an) {
    renderer.toneMapping=an?T.CustomToneMapping:T.ACESFilmicToneMapping;
    knopf.textContent=an?'Farben · Abendlicht':'Farben · Original';
    knopf.setAttribute('aria-pressed',String(an));
  }
  knopf.onclick=()=>setze(renderer.toneMapping!==T.CustomToneMapping);
  setze(parameter.get('bildstil')!=='original');
}

// Weicher Kontakt an den Stiefeln. Eine einzelne kleine Fläche, nur auf
// festem Grund. Höhe über dem lokalen Boden an vier Punkten abtasten.
export function standschatten(welt) {
  const g=new T.PlaneGeometry(.96,.72,8,6).rotateX(-Math.PI/2);
  const pos=g.attributes.position,farb=new T.BufferAttribute(new Float32Array(pos.count*4),4);
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i),z=pos.getZ(i);
    const schatten=Math.max(0,1-(x/.48)**2-(z/.36)**2);
    farb.setXYZW(i,1,1,1,schatten*schatten);
  }
  g.setAttribute('color',farb);
  const mat=new T.MeshBasicMaterial({color:0x132120,vertexColors:true,transparent:true,opacity:.6,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const fleck=new T.Mesh(g,mat);
  fleck.visible=false;
  welt.anker.add(fleck);
  const n=welt.nahwelt,alt=new T.Vector3(),v=new T.Vector3(),r=new T.Vector3(),m=new T.Matrix4(),o={};
  let stand=-1;
  function update(fuss,zeigen) {
    fleck.visible=false;
    if(!zeigen || !n) return;
    if(stand===n.version && alt.distanceToSquared(fuss)<.0004) {fleck.visible=true;return;}
    n.zuLokal(fuss.x,fuss.y,fuss.z,o);
    const h=n.bodenHoehe;
    const a=h(o.x-.28,o.z),b=h(o.x+.28,o.z),c=h(o.x,o.z-.28),d=h(o.x,o.z+.28);
    if(Math.abs((a+b+c+d)*.25-o.y)>.16 || Math.max(a,b,c,d)-Math.min(a,b,c,d)>.58) return;
    alt.copy(fuss);stand=n.version;
    r.fromArray(n.zuWelt(o.x+1,o.y,o.z)).sub(fuss).projectOnPlane(welt.oben).normalize();
    v.crossVectors(r,welt.oben);
    fleck.quaternion.setFromRotationMatrix(m.makeBasis(r,welt.oben,v));
    fleck.position.copy(fuss).addScaledVector(welt.oben,.022);
    for(let i=0;i<pos.count;i++) pos.setY(i,((b-a)*pos.getX(i)+(d-c)*pos.getZ(i))/.56);
    pos.needsUpdate=true;
    fleck.visible=true;
  }
  return {update,dispose(){fleck.removeFromParent();g.dispose();mat.dispose();}};
}
