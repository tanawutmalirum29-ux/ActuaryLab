import test from 'node:test';
import assert from 'node:assert/strict';
import {reserveComparison} from '../public/reserving.js';
import {chainLadder,generate,triangle,summarize} from '../public/engine.js';
const t=[[100,150,180],[200,300,null],[300,null,null]],premiums=[1000,1000,1000],outstanding=75;
test('BF uses expected ultimate times unreported proportion',()=>{const r=reserveComparison(t,premiums,outstanding,{expectedLossRatio:.6,tail:1,stress:0});assert.ok(Math.abs(r.rows[1].bfIBNR-100)<1e-8);assert.ok(Math.abs(r.rows[2].bfIBNR-600*(1-1/1.8))<1e-8);assert.equal(r.rows[0].bfIBNR,0);assert.equal(r.totals.clIBNR,chainLadder(t).ibnr)});
test('tail raises both IBNR estimates and never changes outstanding',()=>{const a=reserveComparison(t,premiums,outstanding),b=reserveComparison(t,premiums,outstanding,{tail:1.1});assert.ok(b.totals.clIBNR>a.totals.clIBNR);assert.ok(b.totals.bfIBNR>a.totals.bfIBNR);assert.equal(b.totals.outstanding,outstanding)});
test('stress affects IBNR only',()=>{const r=reserveComparison(t,premiums,outstanding,{stress:.25});assert.ok(Math.abs(r.totals.stressBF-(outstanding+r.totals.bfIBNR*1.25))<1e-8)});
test('synthetic portfolio and invalid assumptions',()=>{const d=generate(),p=[2022,2023,2024,2025,2026].map(y=>summarize(d.policies.filter(x=>x.year===y),d.claims).premium),r=reserveComparison(triangle(d.claims),p,summarize(d.policies,d.claims).outstanding);assert.ok(r.totals.clReserve>=r.totals.outstanding);assert.ok(r.totals.bfReserve>=r.totals.outstanding);assert.throws(()=>reserveComparison(t,premiums,outstanding,{tail:.8}));assert.throws(()=>reserveComparison(t,[1],outstanding));});
