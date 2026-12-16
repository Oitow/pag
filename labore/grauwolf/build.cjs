process.chdir(__dirname)
let fs=require('fs')
let s=require('esbuild').buildSync({entryPoints:['view.js'],write:false,bundle:true,minify:true,legalComments:'inline'}).outputFiles[0].text
for (let [id,path] of [['DATA_PS1','Wolf-PS1.glb'],['DATA_PS2','Wolf-PS2.glb'],['DATA_ORIGINAL','Wolf.glb']])s=s.replace(id,()=>fs.readFileSync(path).toString('base64'))
fs.writeFileSync('index.html',fs.readFileSync('index.src','utf8').replace('COUNT1',cnt(1)).replace('COUNT2',cnt(2)).replace('JS_BLOCK',()=>s.replace(/<\/script/gi,'<\\/script'))+'<!-- '+fs.readFileSync('../../node_modules/three/LICENSE','utf8')+' -->')
function cnt(k){
 let buf=fs.readFileSync('Wolf-PS'+k+'.glb')
 let d=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)))
 let parts=d.meshes.flatMap(m=>m.primitives)
 let n=parts.reduce((s,p)=>s+d.accessors[p.indices].count/3,0)
 console.log(k,n,parts.reduce((s,p)=>s+d.accessors[p.attributes.POSITION].count,0),buf.length)
 return n.toLocaleString('de-DE')
}
