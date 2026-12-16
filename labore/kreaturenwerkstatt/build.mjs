import {buildSync} from 'esbuild'
import {readFileSync as lies,writeFileSync as schreibe} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const pfade={fein:'../grauwolf/Wolf-HF.glb',mittel:'../grauwolf/Wolf-PS2.glb',grob:'../grauwolf/Wolf-PS1.glb',magier:'modelle/Wolf-Magier.glb',wache:'modelle/Wolf-Waechter.glb'}
const daten=Object.fromEntries(Object.entries(pfade).map(([k,p])=>[k,gzipSync(lies(p),{level:9}).toString('base64')]))
const test=process.argv.includes("--test")
const js=buildSync({entryPoints:[test?'pruefung/modell.js':'src/start.js'],write:false,bundle:true,minify:true,legalComments:'inline'}).outputFiles[0].text
const seite=test?'<!doctype html><meta charset="utf-8"><canvas></canvas><script>JS_BLOCK</script>':lies('editor.html','utf8').replace('CSS_BLOCK',()=>lies('editor.css','utf8'))
const vorlage=seite.replace(/BILD_(wolf|baer|fuchs)/g,(_,name)=>'data:image/webp;base64,'+lies('modelle/'+name+'.webp').toString('base64'))
const html=vorlage.replace('JS_BLOCK',()=>js.replace(/<\/script/gi,'<\\/script').replace('"DATEN_BLOCK"',()=>JSON.stringify(daten)))
schreibe(test?'pruefung/test.html':'index.html',html+'<!-- '+lies('../../node_modules/three/LICENSE','utf8')+' -->')
