import {cp,mkdir,rm,access,readdir} from 'node:fs/promises';
for(const f of ['index.html','style.css','app.js','engine.js','advanced.js','portfolio.js','glm.js','reserving.js','version.json','_headers']) await access('public/'+f);
const forbidden=['advanced-ui.js','glm-ui.js','reserving-ui.js'];for(const f of await readdir('public'))if(forbidden.includes(f))throw Error('Legacy simulation module: '+f);
await rm('dist',{recursive:true,force:true}); await mkdir('dist'); await cp('public','dist',{recursive:true}); console.log('Built dist/');
