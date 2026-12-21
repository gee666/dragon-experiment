import {build} from 'esbuild';import fs from 'node:fs';
const entry=process.argv[2]||'src/main.js',out=process.argv[3]||'index.html',shell=process.argv[4]||'src/shell.html';
const r=await build({entryPoints:[entry],bundle:true,format:'esm',minify:!process.argv.includes('--dev'),write:false,target:'es2022',loader:{'.vtx':'binary','.idx':'binary','.bin':'binary','.glsl':'text'},legalComments:'none'});
const js=r.outputFiles[0].text.replace(/<\/script/g,'<\\/script');
fs.writeFileSync(out,fs.readFileSync(shell,'utf8').replace('/*BUNDLE*/',()=>js));console.log(out,(fs.statSync(out).size/1e6).toFixed(2)+' MB');
