// Vom Repository-Stamm aus mit node projekt/zentrale/bauen.mjs ausführen.
import {build} from 'esbuild'
import {writeFile,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('.',import.meta.url))
const lizenzen=await Promise.all(['react','react-dom','scheduler','lucide-react'].map(async name=>name+'\n'+await readFile('node_modules/'+name+'/LICENSE','utf8')))
await writeFile(dir+'LIZENZEN.txt',lizenzen.join('\n\n'))
await build({entryPoints:[dir+'start.tsx'],bundle:true,jsx:'automatic',format:'iife',target:'es2020',minify:true,legalComments:'none',banner:{js:'/*! Bibliotheken und Lizenztexte siehe LIZENZEN.txt */'},outfile:dir+'zentrale.js'})
