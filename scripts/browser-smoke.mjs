import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('dist'),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!path.startsWith(root+sep))throw Error('invalid path');res.writeHead(200,{'Content-Type':mime[extname(path)]||'application/octet-stream'});res.end(await readFile(path))}catch{res.writeHead(404);res.end('not found')}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1366,height:850}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());const url='http://127.0.0.1:'+server.address().port;
 const click=id=>page.locator('#'+id).click(),nav=async id=>{await page.locator('[data-page="'+id+'"]').click();await page.waitForURL('**/#'+id)},visible=async id=>{await page.locator('#'+id).waitFor({state:'visible'})};
 await page.goto(url);await page.locator('h1').waitFor();assert.equal(await page.locator('#nav button').count(),10);
 await nav('tasks');await page.locator('main .task').first().waitFor();
 await nav('data');await visible('year');
 await nav('import');await click('dirtySample');await click('validateCSV');await page.locator('#importResult h2').waitFor();assert.match(await page.locator('#importResult h2').innerText(),/พบ/);
 await click('cleanSample');await click('validateCSV');await visible('applyImport');assert.equal(await page.locator('#applyImport').isEnabled(),true);await click('applyImport');await visible('pricingForm');
 await nav('glm');await page.locator('#glmForm button[type="submit"]').click();await visible('glmGroup');assert.equal(await page.locator('#applyGLM').isEnabled(),true);await page.locator('#glmGroup').selectOption('region');await click('applyGLM');await visible('pricingForm');assert.equal(Number(await page.locator('#trend').inputValue()),0);await click('saveRun');
 await nav('reserve');await page.locator('table').first().waitFor();await visible('bfForm');await page.locator('#bfELR').fill('75');await page.locator('#bfForm button[type="submit"]').click();await visible('bfExport');assert.match(await page.locator('#bfResult').innerText(),/Bornhuetter/);
 await nav('risk');await page.locator('#riskRuns').fill('100');await page.locator('#riskForm button[type="submit"]').click();await visible('riskExport');
 await nav('sim');await click('advance');await page.locator('main table').waitFor();
 await nav('reports');await page.locator('#reportTitle').fill('Smoke report');await page.locator('#reportText').fill('This report documents model assumptions, uncertainty, and a proposed rate.');await page.locator('#reportRun').selectOption({index:1});await page.locator('#reportForm button[type="submit"]').click();assert.match(await page.locator('main').innerText(),/Smoke report/);await page.reload();await visible('reportForm');assert.match(await page.locator('main').innerText(),/Smoke report/);
 await page.setViewportSize({width:390,height:844});for(const id of ['home','tasks','data','import','glm','pricing','reserve','sim','risk','reports']){await nav(id);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile overflow on '+id)}
 assert.deepEqual(errors,[]);console.log('Browser smoke passed: 10 views, CSV validation, GLM fit/apply, pricing, risk, simulation, report persistence, mobile layout.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
