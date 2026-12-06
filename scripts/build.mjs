import {cp,mkdir,rm,access} from 'node:fs/promises';
for(const f of ['index.html','style.css','app.js','engine.js']) await access('public/'+f);
await rm('dist',{recursive:true,force:true}); await mkdir('dist'); await cp('public','dist',{recursive:true}); console.log('Built dist/');
