// Core calculations: no generated or preloaded portfolio. Currency is THB.
export function rng(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
export function summarize(policies,claims){
 const ids=new Set(policies.map(p=>p.id)),selected=claims.filter(c=>ids.has(c.policy)),exposure=policies.reduce((s,p)=>s+p.exposure,0),premium=policies.reduce((s,p)=>s+p.premium,0),incurred=selected.reduce((s,c)=>s+c.amount,0),paid=selected.reduce((s,c)=>s+c.paid,0),count=selected.length;
 return {policies:policies.length,exposure,premium,count,incurred,paid,outstanding:incurred-paid,frequency:exposure>0?count/exposure:null,severity:count>0?incurred/count:null,lossRatio:premium>0?incurred/premium:null,purePremium:exposure>0?incurred/exposure:null};
}
export function price(input){
 const {exposure,frequency,severity,trend,frequencyTrend,expense,premium,target,expenseRatio=0}=input;
 if(![exposure,frequency,severity,trend,frequencyTrend,expense,premium,target,expenseRatio].every(Number.isFinite)||exposure<=0||exposure>1e8||frequency<0||frequency>100||severity<0||severity>1e9||trend< -1||trend>10||frequencyTrend< -1||frequencyTrend>10||expense<0||expense>1e9||premium<=0||premium>1e9||target<0||expenseRatio<0||target+expenseRatio>=1)throw Error('สมมติฐานไม่ถูกต้อง: ค่าใช้จ่ายผันแปรและเป้ากำไรรวมต้องต่ำกว่า 100%');
 const expectedFrequency=frequency*(1+frequencyTrend),expectedSeverity=severity*(1+trend),loss=expectedFrequency*expectedSeverity,cost=loss+expense,indicated=cost/(1-target-expenseRatio),breakEven=cost/(1-expenseRatio),revenue=exposure*premium,incurred=exposure*loss,expenses=exposure*expense+expenseRatio*revenue;
 return {expectedFrequency,expectedSeverity,loss,cost,indicated,breakEven,revenue,incurred,expenses,profit:revenue-incurred-expenses,lossRatio:incurred/revenue,combined:(incurred+expenses)/revenue,change:indicated/premium-1};
}
// Protect spreadsheet consumers from formula execution in text fields.
export function csv(rows,columns){
 const keys=columns||Object.keys(rows[0]||{});if(!keys.length)return '';
 const quote=v=>{let s=String(v??'');if(typeof v==='string'&&/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 return [keys.map(quote).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\r\n');
}
