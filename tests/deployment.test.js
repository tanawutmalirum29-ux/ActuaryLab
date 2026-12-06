import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
const read=p=>readFile(new URL('../'+p,import.meta.url),'utf8');
test('Cloudflare deploys source assets without relying on build output',async()=>{const c=JSON.parse(await read('wrangler.jsonc'));assert.equal(c.name,'actuarylab');assert.equal(c.assets.directory,'./public');assert.equal(c.workers_dev,true);assert.equal(c.preview_urls,true);await access(new URL('../public/index.html',import.meta.url));});
test('release manifest matches package and website version',async()=>{const v=JSON.parse(await read('public/version.json')),p=JSON.parse(await read('package.json')),h=await read('public/index.html');assert.equal(v.version,p.version);assert.ok(h.includes('v'+v.version));assert.equal(v.status,'ready')});
test('browser module imports resolve from the source directory',async()=>{const queue=['public/app.js'],seen=new Set();while(queue.length){const path=queue.pop();if(seen.has(path))continue;seen.add(path);const s=await read(path);for(const m of s.matchAll(/from\s+['"](\.\/[^'"]+)['"]/g)){const next=dirname(path)+'/'+m[1].slice(2);await access(new URL('../'+next,import.meta.url));queue.push(next)}}assert.ok(seen.size>=8)});
