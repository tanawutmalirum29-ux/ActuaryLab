function rng(seed){let x=seed>>>0;return ()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}

function generate(seed=20261206){
 const r=rng(seed), policies=[], claims=[];
 const regions=["กรุงเทพฯ","ภาคกลาง","ภาคเหนือ","ภาคอีสาน","ภาคใต้"], types=["รถเก๋ง","กระบะ","SUV"];
 for(let year=2022;year<=2026;year++)for(let i=0;i<2000;i++){
  const id="P"+year+"-"+String(i+1).padStart(4,"0"), region=regions[Math.floor(r()*5)], type=types[Math.floor(r()*3)], age=18+Math.floor(r()*53), carAge=Math.floor(r()*16), exposure=r()<.16?.5:1, risk=(age<25?1.5:1)*(carAge>9?1.2:1)*(region===regions[0]?1.15:1), premium=Math.round((3600+300*risk+carAge*25)*(1+(year-2022)*.025)*exposure);
  policies.push({id,customer:"C"+year+"-"+(i+1),year,region,type,age,carAge,exposure,premium});
  if(r()<(.065+(year-2022)*.004)*risk*exposure){
   const month=1+Math.floor(r()*12), amount=Math.round((14000+(-Math.log(Math.max(r(),1e-9)))*17000)*(1+(year-2022)*.045)), lag=Math.floor(r()*4), reportYear=year+Math.floor((month-1+lag)/12), reportMonth=(month-1+lag)%12+1;
   // Valuation at 31 Dec 2026: only claims already reported are observable.
   if(reportYear>2026)continue;
   const delay=r()<.75?0:1+Math.floor(r()*3), paymentYear=reportYear+delay;
   const paid=paymentYear<=2026?amount:0;
   claims.push({id:"CL"+String(claims.length+1).padStart(5,"0"),policy:id,year,month,reportYear,reportMonth,paymentYear,amount,paid,status:paid===amount?"ปิดแล้ว":"ค้างจ่าย"});
  }
 }
 return {policies,claims};
}

function summarize(policies,claims){
 const ids=new Set(policies.map(p=>p.id)), selected=claims.filter(c=>ids.has(c.policy)), exposure=policies.reduce((s,p)=>s+p.exposure,0), premium=policies.reduce((s,p)=>s+p.premium,0), incurred=selected.reduce((s,c)=>s+c.amount,0), paid=selected.reduce((s,c)=>s+c.paid,0);
 return {policies:policies.length,exposure,premium,count:selected.length,incurred,paid,outstanding:incurred-paid,frequency:exposure?selected.length/exposure:0,severity:selected.length?incurred/selected.length:0,lossRatio:premium?incurred/premium:0};
}

function price(input){
 const {exposure,frequency,severity,trend,frequencyTrend,expense,premium,target}=input;
 if(!Object.values({exposure,frequency,severity,trend,frequencyTrend,expense,premium,target}).every(Number.isFinite)||exposure<=0||frequency<0||severity<0||trend< -1||frequencyTrend< -1||expense<0||premium<=0||target<0||target>=1)throw Error("ค่าที่กรอกไม่ถูกต้อง");
 const expectedFrequency=frequency*(1+frequencyTrend), expectedSeverity=severity*(1+trend), loss=expectedFrequency*expectedSeverity, cost=loss+expense, indicated=cost/(1-target), revenue=exposure*premium, incurred=exposure*loss, expenses=expense*exposure;
 return {expectedFrequency,expectedSeverity,loss,cost,indicated,revenue,incurred,expenses,profit:revenue-incurred-expenses,lossRatio:loss/premium,combined:cost/premium,change:indicated/premium-1};
}

function triangle(claims,first=2022,last=2026){
 return Array.from({length:last-first+1},(_,i)=>{const year=first+i;return Array.from({length:last-first+1},(_,d)=>year+d>last?null:claims.filter(c=>c.year===year&&c.reportYear<=year+d).reduce((s,c)=>s+c.amount,0))});
}

function chainLadder(t){
 if(!Array.isArray(t)||t.length<2||t.some((row,i)=>!Array.isArray(row)||row.length!==t.length||row.some((v,j)=>j<t.length-i?(!Number.isFinite(v)||v<0||(j>0&&v<row[j-1])):v!==null)))throw Error("ตารางพัฒนาสินไหมไม่ถูกต้อง");
 const n=t.length,factors=[];
 for(let d=0;d<n-1;d++){const pairs=t.filter(row=>row[d]!=null&&row[d+1]!=null);const den=pairs.reduce((s,row)=>s+row[d],0),num=pairs.reduce((s,row)=>s+row[d+1],0);factors.push(den>0?num/den:1)}
 const rows=t.map((row,i)=>{const latest=row[n-i-1],ultimate=latest*factors.slice(n-i-1).reduce((a,b)=>a*b,1);return {latest,ultimate,ibnr:Math.max(0,ultimate-latest)}});
 return {factors,rows,ibnr:rows.reduce((s,r)=>s+r.ibnr,0)};
}

function advance(sim,assumptions){
 if(sim.month>=12)throw Error("ปิดปีแล้ว");
 const month=sim.month+1,r=rng((sim.seed+Math.imul(month,2654435761))>>>0), n=assumptions.exposure/12, event=month===7?"ค่าซ่อมสูงขึ้น":month===9?"ฝนตกหนัก":month===12?"ปิดปี":"ดำเนินงานปกติ", frequency=assumptions.frequency*(1+assumptions.frequencyTrend)*(month===9?1.35:1), severity=assumptions.severity*(1+assumptions.trend)*(month>=7?1.12:1), lambda=n*frequency;
 // Poisson sampled by splitting into independent small Poisson variables.
 let count=0;const chunks=Math.max(1,Math.ceil(lambda/20));for(let i=0;i<chunks;i++){const limit=Math.exp(-lambda/chunks);let p=1,k=0;do{k++;p*=r()}while(p>limit);count+=k-1}
 let loss=0;for(let i=0;i<count;i++)loss+=-Math.log(Math.max(r(),1e-9))*severity;
 const row={month,event,count,loss:Math.round(loss),revenue:n*assumptions.premium,expense:n*assumptions.expense};
 return {...sim,month,rows:[...sim.rows,row]};
}

function csv(rows){
 if(!rows.length)return "";const keys=Object.keys(rows[0]);const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';return [keys.map(quote).join(","),...rows.map(r=>keys.map(k=>quote(r[k])).join(","))].join("\r\n");
}
export {rng,generate,summarize,price,triangle,chainLadder,advance,csv};
