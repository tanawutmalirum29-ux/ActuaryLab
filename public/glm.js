// Educational log-link GLMs. The training/validation split is by accident year.
const catalog=[
 {key:'age',label:'อายุผู้ขับ',columns:[['young','อายุต่ำกว่า 25',p=>p.age<25?1:0],['senior','อายุ 60 ขึ้นไป',p=>p.age>=60?1:0]]},
 {key:'carAge',label:'อายุรถ',columns:[['oldCar','รถอายุเกิน 9 ปี',p=>p.carAge>9?1:0]]},
 {key:'region',label:'ภูมิภาค',columns:[['bangkok','กรุงเทพฯ',p=>p.region==='กรุงเทพฯ'?1:0]]},
 {key:'type',label:'ประเภทรถ',columns:[['pickup','กระบะ',p=>p.type==='กระบะ'?1:0],['suv','SUV',p=>p.type==='SUV'?1:0]]},
 {key:'year',label:'แนวโน้มตามปี',columns:[['year','ปีเพิ่มขึ้น 1 ปี',p=>p.year-2024]]}
];
export const featureOptions=catalog.map(({key,label})=>({key,label}));
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const columnsFor=keys=>[['intercept','ค่าฐาน',()=>1],...catalog.filter(f=>keys.includes(f.key)).flatMap(f=>f.columns)];
function solve(matrix,rhs){
 const a=matrix.map((r,i)=>[...r,rhs[i]]),n=rhs.length;
 for(let j=0;j<n;j++){let k=j;for(let i=j+1;i<n;i++)if(Math.abs(a[i][j])>Math.abs(a[k][j]))k=i;[a[j],a[k]]=[a[k],a[j]];if(Math.abs(a[j][j])<1e-12)throw Error('เมทริกซ์ไม่สามารถแก้ได้');
 const pivot=a[j][j];for(let k=j;k<=n;k++)a[j][k]/=pivot;for(let i=0;i<n;i++)if(i!==j){const c=a[i][j];for(let k=j;k<=n;k++)a[i][k]-=c*a[j][k]}}
 return a.map(r=>r[n]);
}
function fit(rows,family,ridge=.1){
 if(!rows.length)throw Error('ไม่พบข้อมูลฝึก');const n=rows[0].x.length,total=rows.reduce((s,r)=>s+r.y,0), exposure=rows.reduce((s,r)=>s+r.exposure,0);
 if(total<=0)throw Error('ต้องมีสินไหมในชุดฝึก');let beta=Array(n).fill(0);beta[0]=Math.log(total/(family==='poisson'?exposure:rows.length));
 const mu=(r,b)=>Math.exp(clamp(dot(r.x,b),-25,25))*(family==='poisson'?r.exposure:1);
 const loss=b=>rows.reduce((s,r)=>{const m=mu(r,b);return s+(family==='poisson'?m-r.y*Math.log(m):r.y/m+Math.log(m))},0)+ridge*b.slice(1).reduce((s,v)=>s+v*v,0)/2;
 let objective=loss(beta),converged=false,iterations=0;
 for(let it=0;it<100;it++){
  const h=Array.from({length:n},()=>Array(n).fill(0)),g=Array(n).fill(0);
  for(const r of rows){const m=mu(r,beta),w=family==='poisson'?m:1,res=family==='poisson'?r.y-m:r.y/m-1;
   for(let j=0;j<n;j++){g[j]+=r.x[j]*res;for(let k=0;k<n;k++)h[j][k]+=w*r.x[j]*r.x[k]}}
  for(let j=1;j<n;j++){h[j][j]+=ridge;g[j]-=ridge*beta[j]}
  const step=solve(h,g);let accepted=false;
  for(let alpha=1;alpha>=1/4096;alpha/=2){const next=beta.map((b,j)=>b+alpha*step[j]),v=loss(next);if(Number.isFinite(v)&&v<=objective+1e-9){const delta=Math.max(...next.map((b,j)=>Math.abs(b-beta[j])));beta=next;objective=v;accepted=true;iterations=it+1;if(delta<1e-7)converged=true;break}}
  if(!accepted)break;if(converged)break;
 }
 return {beta,family,iterations,converged,ridge};
}
function predict(model,x,exposure=1){return Math.exp(clamp(dot(x,model.beta),-25,25))*(model.family==='poisson'?exposure:1)}
function deviance(y,m,family){return family==='poisson'?2*(y===0?m:y*Math.log(y/m)-y+m):2*(y/m-1-Math.log(y/m))}
function checkFeatures(keys){if(!Array.isArray(keys)||keys.some(k=>!catalog.some(x=>x.key===k))||new Set(keys).size!==keys.length)throw Error('ตัวแปรไม่ถูกต้อง')}
export function fitPortfolio(data,{frequencyFeatures=['age','carAge','region','year'],severityFeatures=['year'],ridge=.1,targetYear=2027}={}){
 checkFeatures(frequencyFeatures);checkFeatures(severityFeatures);if(!Number.isFinite(ridge)||ridge<.01||ridge>100||!Number.isInteger(targetYear)||targetYear<2026||targetYear>2030)throw Error('พารามิเตอร์ไม่ถูกต้อง');
 const fCols=columnsFor(frequencyFeatures),sCols=columnsFor(severityFeatures),policies=new Map(data.policies.map(p=>[p.id,p])),counts=new Map();
 const observed=data.claims.filter(c=>c.reportYear<=2026&&policies.has(c.policy));
 for(const c of observed)counts.set(c.policy,(counts.get(c.policy)||0)+1);
 const rowF=(p,cols)=>({x:cols.map(c=>c[2](p)),y:counts.get(p.id)||0,exposure:p.exposure});
 const rowS=(c,cols)=>({x:cols.map(f=>f[2](policies.get(c.policy))),y:c.amount,exposure:1});
 const trainP=data.policies.filter(p=>p.year>=2022&&p.year<=2024),testP=data.policies.filter(p=>p.year===2025),scoreP=data.policies.filter(p=>p.year===2026);
 const trainC=observed.filter(c=>c.year>=2022&&c.year<=2024&&c.amount>0),testC=observed.filter(c=>c.year===2025&&c.amount>0);
 if(!trainP.length||!testP.length||!scoreP.length||!trainC.length||!testC.length)throw Error('ต้องมีข้อมูลฝึก 2022–2024 ทดสอบ 2025 และพอร์ตปี 2026');
 const trainF=trainP.map(p=>rowF(p,fCols)),trainS=trainC.map(c=>rowS(c,sCols)),testF=testP.map(p=>rowF(p,fCols)),testS=testC.map(c=>rowS(c,sCols));
 const fm=fit(trainF,'poisson',ridge),sm=fit(trainS,'gamma',ridge);
 const baselineFreq=trainF.reduce((s,r)=>s+r.y,0)/trainF.reduce((s,r)=>s+r.exposure,0),baselineSev=trainS.reduce((s,r)=>s+r.y,0)/trainS.length;
 const evaluate=(rows,model,baseline)=>{let actual=0,predicted=0,modelDev=0,baseDev=0;for(const r of rows){const m=predict(model,r.x,r.exposure),b=baseline*(model.family==='poisson'?r.exposure:1);actual+=r.y;predicted+=m;modelDev+=deviance(r.y,m,model.family);baseDev+=deviance(r.y,b,model.family)}return {actual,predicted,ratio:actual/predicted,deviance:modelDev/rows.length,baselineDeviance:baseDev/rows.length,n:rows.length}};
 const exposure=scoreP.reduce((s,p)=>s+p.exposure,0),premium=scoreP.reduce((s,p)=>s+p.premium,0);
 const predictions=scoreP.map(p=>{const x={...p,year:targetYear},frequency=predict(fm,fCols.map(c=>c[2](x))),severity=predict(sm,sCols.map(c=>c[2](x)));return {id:p.id,region:p.region,type:p.type,ageBand:p.age<25?'18–24':p.age>=60?'60+':'25–59',carAgeBand:p.carAge>9?'10+':'0–9',exposure:p.exposure,frequency,severity,loss:frequency*severity,expectedCount:frequency*p.exposure,expectedLoss:frequency*severity*p.exposure}});
 const sum=(rows,key)=>rows.reduce((s,p)=>s+p[key],0);
 const expectedCount=sum(predictions,'expectedCount'),expectedLoss=sum(predictions,'expectedLoss');
 const segments={};for(const key of ['ageBand','carAgeBand','region','type']){segments[key]=[...new Set(predictions.map(p=>p[key]))].sort().map(group=>{const rows=predictions.filter(p=>p[key]===group),exp=sum(rows,'exposure'),count=sum(rows,'expectedCount'),loss=sum(rows,'expectedLoss');return {group,exposure:exp,frequency:count/exp,severity:count?loss/count:0,purePremium:loss/exp,relative:(loss/exp)/(expectedLoss/exposure)}})}
 const coeff=(m,cols)=>cols.map((c,i)=>({key:c[0],label:c[1],coefficient:m.beta[i],relativity:Math.exp(m.beta[i])}));
 const testPrediction=testP.map(p=>{const f=predict(fm,fCols.map(c=>c[2](p)),p.exposure),s=predict(sm,sCols.map(c=>c[2](p)));return {id:p.id,ageBand:p.age<25?'18–24':p.age>=60?'60+':'25–59',exposure:p.exposure,expectedCount:f,expectedLoss:f*s}});
 const losses=new Map();for(const c of observed.filter(c=>c.year===2025))losses.set(c.policy,(losses.get(c.policy)||0)+c.amount);
 const calibration=[...new Set(testPrediction.map(p=>p.ageBand))].sort().map(group=>{const rows=testPrediction.filter(p=>p.ageBand===group),exp=sum(rows,'exposure'),actualCount=rows.reduce((s,p)=>s+(counts.get(p.id)||0),0),actualLoss=rows.reduce((s,p)=>s+(losses.get(p.id)||0),0),predictedCount=sum(rows,'expectedCount'),predictedLoss=sum(rows,'expectedLoss');return {group,exposure:exp,actualCount,predictedCount,actualLoss,predictedLoss,ratio:predictedLoss?actualLoss/predictedLoss:0}});
 return {config:{frequencyFeatures,severityFeatures,ridge,targetYear},training:{policies:trainP.length,claims:trainC.length,years:[2022,2023,2024]},validation:{year:2025,policies:testP.length,claims:testC.length,frequency:evaluate(testF,fm,baselineFreq),severity:evaluate(testS,sm,baselineSev),actualLoss:testPrediction.reduce((s,p)=>s+(losses.get(p.id)||0),0),predictedLoss:sum(testPrediction,'expectedLoss'),calibration},frequency:{...fm,coefficients:coeff(fm,fCols)},severity:{...sm,coefficients:coeff(sm,sCols)},portfolio:{exposure,premium,expectedCount,expectedLoss,frequency:expectedCount/exposure,severity:expectedCount?expectedLoss/expectedCount:0,purePremium:expectedLoss/exposure},segments,predictions};
}
