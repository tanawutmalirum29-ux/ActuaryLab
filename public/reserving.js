import {chainLadder} from './engine.js';
// BF uses earned premium times an independently selected expected ultimate loss ratio.
export function reserveComparison(triangle,premiums,outstanding,{expectedLossRatio=.7,tail=1,stress=0}={}){
 const base=chainLadder(triangle),n=triangle.length;
 if(!Array.isArray(premiums)||premiums.length!==n||premiums.some(x=>!Number.isFinite(x)||x<0)||!Number.isFinite(outstanding)||outstanding<0||!Number.isFinite(expectedLossRatio)||expectedLossRatio<0||expectedLossRatio>5||!Number.isFinite(tail)||tail<1||tail>2||!Number.isFinite(stress)||stress<0||stress>2)throw Error('สมมติฐานเงินสำรองไม่ถูกต้อง');
 const rows=base.rows.map((r,i)=>{
  const cdf=base.factors.slice(n-i-1).reduce((a,b)=>a*b,tail),completion=1/cdf,clUltimate=r.latest*cdf,clIBNR=Math.max(0,clUltimate-r.latest),prior=premiums[i]*expectedLossRatio,bfIBNR=prior*(1-completion),bfUltimate=r.latest+bfIBNR;
  return {latest:r.latest,premium:premiums[i],cdf,completion,prior,clUltimate,clIBNR,bfUltimate,bfIBNR,stressCL:clIBNR*(1+stress),stressBF:bfIBNR*(1+stress)};
 });
 const sum=k=>rows.reduce((s,r)=>s+r[k],0),clIBNR=sum('clIBNR'),bfIBNR=sum('bfIBNR'),stressCL=sum('stressCL'),stressBF=sum('stressBF');
 return {assumptions:{expectedLossRatio,tail,stress},rows,totals:{outstanding,clIBNR,bfIBNR,clReserve:outstanding+clIBNR,bfReserve:outstanding+bfIBNR,stressCL:outstanding+stressCL,stressBF:outstanding+stressBF}};
}
