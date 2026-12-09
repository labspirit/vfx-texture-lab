import {build} from 'esbuild';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const here=new URL('./',import.meta.url);
const worker=await build({entryPoints:[fileURLToPath(new URL('preview-worker.mjs',here))],bundle:true,format:'iife',minify:true,write:false,target:'es2022'});
const {outputFiles}=await build({entryPoints:[fileURLToPath(new URL('workbench.mjs',here))],define:{PREVIEW_WORKER_SOURCE:JSON.stringify(worker.outputFiles[0].text)},loader:{'.cs':'text','.py':'text'},bundle:true,format:'iife',minify:true,legalComments:'inline',write:false,target:'es2022'});
const html=await fs.readFile(new URL('shell.html',here),'utf8');
const libraries=['three','three-bvh-csg','three-mesh-bvh','cannon-es','fast-png','fflate','iobuffer'];
const notices=await Promise.all(libraries.map(async name=>name+'\n'+await fs.readFile(new URL('../node_modules/'+name+'/LICENSE',here),'utf8')));
const theme=await fs.readFile(new URL('editor.css',here),'utf8');
const standalone=html.replace('/* EDITOR THEME */',()=>theme).replace('/* WORKBENCH */',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
await fs.writeFile(new URL('../Workbench.html',here),standalone.replace('</body>',()=>'<script type="text/plain" id="third-party-notices">'+notices.join('\n\n')+'</script></body>'));

