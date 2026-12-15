import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
process.chdir(new URL('.',import.meta.url).pathname)
const js=await build({entryPoints:['wild.js'],bundle:true,minify:true,write:false})
writeFileSync('index.html',readFileSync('wild.html','utf8').replace('<script type="module" src="./wild.js"></script>',()=>'<script>'+js.outputFiles[0].text+'</script>')+'<!--'+readFileSync('vendor/LICENSE','utf8')+'-->')
