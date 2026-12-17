// Das Register liest ausschließlich Daten. Kein eval von Quelltext aus dem Netz.
export function katalog(md, tests) {
 const result=[];
 for(const z of md.split('\n### ').slice(1)) {
   const kopf=z.match(/^(.+?) · \x60(engine\/[\w./-]+\.m?js)\x60 · v([\d.]+) · ([^\n]+)/);
   if(!kopf)throw Error('Katalogeintrag unvollständig');
   const [,id,p,version,status]=kopf;
   const zweck=z.slice(kopf[0].length+1).split('\n\n')[0].replace(/\s+/g,' ');
   const nutzer=z.match(/\nGenutzt von: (.+?) · Tags:/)?.[1];
   result.push([id,p,status.trim(),tests.has(p.replace(/\.m?js$/,'.test.mjs')),version,zweck,nutzer==='–'?'':nutzer||'']);
 }
 if(!result.length)throw Error('Katalog nicht lesbar');
 return result;
}
export function leseRegister(quellen, tests) {
 const [md, wild, reg, zentr]=quellen;
 const wg=wild.match(/const LISTE\s*=\s*\[([^\]]+)\]/)[1].split(',').map(s=>s.trim()).filter(Boolean).map(name=>{
  const m=[...wild.matchAll(/import\s*\{\s*(\w+)\s*\}\s*from\s*['"]\.\/([\w./-]+)/g)].find(x=>x[1]===name);
  if(!m)throw Error('Erweiterung '+name+' unbekannt');
  return [name,'labore/erde/js/'+m[2]];
 });
 const register=[...reg.matchAll(/\{\s*name:\s*'([\w-]+)',\s*titel:\s*'([^']+)',\s*stufe:\s*'(\w+)'/g)]
    .map(([,id,t,s])=>[id,t.replace(/^\S+\s+/,''),s]);
 const demos=[...zentr.matchAll(/const (data|assets)=\x60([^\x60]+)\x60/g)].flatMap(([,typ,t])=>t.trim().split('\n').map(line=>{
   const [id,name,gruppe,,stufe,version,,link,,offen,probe]=line.split('|');
   if(!/^(?:\?|(?:labore|spiele)\/)/.test(link))throw Error('Unbekannter Einstieg');
   return [id,name,gruppe,+stufe,version,link.startsWith('?')?'labore/erde/'+link:link,offen,probe,typ];
 }));
 if(!wg.length||!register.length||!demos.length)throw Error('Register unvollständig');
 return {K:katalog(md,tests),wg,register,demos};
}
export function importe(p,text) {
 const ziele=new Set();
 const treffer=text.matchAll(/(?:^\s*(?:import|export)\s+(?:[^;'"]*?\sfrom\s*)?|\bimport\s*\(\s*)['"]([^'"?#]+)(?:[?#][^'"]*)?['"]/gm);
 for(const [,ziel] of treffer){
  if(!ziel.startsWith('.'))continue;
  const seg=p.split('/').slice(0,-1);
  for(const teil of ziel.split('/')){
   if(teil==='..')seg.pop();else if(teil&&teil!=='.')seg.push(teil);
  }
  if(/^[\w./-]+\.m?js$/.test(seg.join('/')))ziele.add(seg.join('/'));
 }
 return [...ziele].sort();
}
