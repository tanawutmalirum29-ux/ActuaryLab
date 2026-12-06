// Frequency and positive-severity models on user-provided, anonymized data.
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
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

export function fitPortfolio(data,{holdoutYear,scoreYear,targetYear,useSegment=false,useYear=false,ridge=.1}={}){
 if(!data?.ok||!Number.isInteger(holdoutYear)||holdoutYear>=data.valuationYear||!Number.isInteger(scoreYear)||scoreYear>data.valuationYear||!Number.isInteger(targetYear)||targetYear<scoreYear||targetYear>2100||!Number.isFinite(ridge)||ridge<.01||ridge>100)throw Error('ระบุปีและค่าปรับโมเดลให้ถูกต้อง โดยปีทดสอบต้องก่อนปีประเมิน');
 const trainP=data.policies.filter(p=>p.year<holdoutYear),testP=data.policies.filter(p=>p.year===holdoutYear),scoreP=data.policies.filter(p=>p.year===scoreYear);
 const trainYears=[...new Set(trainP.map(p=>p.year))].sort((a,b)=>a-b);
 if(!trainP.length||!testP.length||!scoreP.length)throw Error('ต้องมีข้อมูลฝึกก่อนปีทดสอบ ข้อมูลทดสอบ และพอร์ตสำหรับคาดการณ์');
 const policyMap=new Map(data.policies.map(p=>[p.id,p])),counts=new Map(),losses=new Map();
 for(const c of data.claims){counts.set(c.policy,(counts.get(c.policy)||0)+1);losses.set(c.policy,(losses.get(c.policy)||0)+c.amount)}
 const trainC=data.claims.filter(c=>c.year<holdoutYear&&c.amount>0),testC=data.claims.filter(c=>c.year===holdoutYear&&c.amount>0);
 if(trainC.length<20||testC.length<5||trainP.length<30||testP.length<10)throw Error('ชุดข้อมูลมีข้อมูลน้อยเกินเกณฑ์ขั้นต่ำของเครื่องมือ (ฝึก 30 หน่วยเสี่ยง/20 เคลมบวก ทดสอบ 10 หน่วยเสี่ยง/5 เคลมบวก)');
 if(useYear&&trainYears.length<2)throw Error('ต้องมีปีฝึกอย่างน้อย 2 ปีเพื่อประมาณแนวโน้มปี');
 const zeroCountTrain=trainP.reduce((n,p)=>n+(counts.get(p.id)||0),0)-trainC.length;
 const zeroCountTest=testP.reduce((n,p)=>n+(counts.get(p.id)||0),0)-testC.length;
 if(zeroCountTrain>0||zeroCountTest>0)throw Error('มีเคลมต้นทุนศูนย์ในชุดฝึก/ทดสอบ โปรดกำหนดนิยามเคลมที่ใช้โมเดลให้สอดคล้องกันก่อนนำเข้า');
 const levels=useSegment?[...new Set(trainP.map(p=>p.segment))].sort():[];
 if(useSegment&&(levels.length<2||levels.length>20||levels.includes('')||[...testP,...scoreP].some(p=>!levels.includes(p.segment))))throw Error('กลุ่มความเสี่ยงต้องมี 2–20 กลุ่มในชุดฝึก ไม่ว่าง และทุกกลุ่มทดสอบ/คาดการณ์ต้องเคยพบในชุดฝึก');
 const columns=[{key:'intercept',label:'ค่าฐาน',fn:()=>1},...levels.slice(1).map((l,i)=>({key:'segment_'+(i+1),label:l+' เทียบ '+levels[0],fn:p=>p.segment===l?1:0})),...(useYear?[{key:'year',label:'ปีเพิ่ม 1 ปี (จาก '+holdoutYear+')',fn:p=>p.year-holdoutYear}]:[])];
 const x=p=>columns.map(c=>c.fn(p)),rowF=p=>({x:x(p),y:counts.get(p.id)||0,exposure:p.exposure}),rowS=c=>({x:x(policyMap.get(c.policy)),y:c.amount,exposure:1});
 const tf=trainP.map(rowF),ts=trainC.map(rowS),vf=testP.map(rowF),vs=testC.map(rowS);
 if(trainC.length<10*columns.length)throw Error('จำนวนเคลมฝึกไม่พอต่อจำนวนพารามิเตอร์ (ขั้นต่ำ 10 เคลมบวกต่อพารามิเตอร์)');
 const fm=fit(tf,'poisson',ridge),sm=fit(ts,'gamma',ridge);
 const baselineFreq=tf.reduce((s,r)=>s+r.y,0)/tf.reduce((s,r)=>s+r.exposure,0),baselineSev=ts.reduce((s,r)=>s+r.y,0)/ts.length;
 const evaluate=(rows,model,base)=>{let actual=0,predicted=0,modelDev=0,baseDev=0;for(const r of rows){const m=predict(model,r.x,r.exposure),b=base*(model.family==='poisson'?r.exposure:1);actual+=r.y;predicted+=m;modelDev+=deviance(r.y,m,model.family);baseDev+=deviance(r.y,b,model.family)}return {actual,predicted,ratio:actual/predicted,deviance:modelDev/rows.length,baselineDeviance:baseDev/rows.length,n:rows.length}};
 const score=scoreP.map(p=>{const row={...p,year:targetYear},f=predict(fm,x(row)),s=predict(sm,x(row));return {segment:p.segment||'ไม่ระบุกลุ่ม',exposure:p.exposure,expectedCount:f*p.exposure,expectedLoss:f*s*p.exposure}});
 const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0),exposure=sum(score,'exposure'),expectedCount=sum(score,'expectedCount'),expectedLoss=sum(score,'expectedLoss');
 const groupMap=new Map();for(const p of score){let g=groupMap.get(p.segment);if(!g){g={segment:p.segment,exposure:0,count:0,loss:0};groupMap.set(p.segment,g)}g.exposure+=p.exposure;g.count+=p.expectedCount;g.loss+=p.expectedLoss}
 const groups=[...groupMap.values()].sort((a,b)=>a.segment.localeCompare(b.segment)).map(g=>({segment:g.segment,exposure:g.exposure,frequency:g.count/g.exposure,severity:g.loss/g.count,purePremium:g.loss/g.exposure}));
 const holdout=testP.map(p=>{const f=predict(fm,x(p),p.exposure),s=predict(sm,x(p));return {segment:p.segment||'ไม่ระบุกลุ่ม',actualCount:counts.get(p.id)||0,actualLoss:losses.get(p.id)||0,predictedCount:f,predictedLoss:f*s}});
 const coeff=m=>columns.map((c,i)=>({label:c.label,coefficient:m.beta[i],relativity:Math.exp(m.beta[i])}));
 return {config:{holdoutYear,scoreYear,targetYear,useSegment,useYear,ridge},train:{years:trainYears,policies:trainP.length,claims:trainC.length},validation:{year:holdoutYear,policies:testP.length,claims:testC.length,frequency:evaluate(vf,fm,baselineFreq),severity:evaluate(vs,sm,baselineSev),actualLoss:sum(holdout,'actualLoss'),predictedLoss:sum(holdout,'predictedLoss')},frequency:{...fm,coefficients:coeff(fm)},severity:{...sm,coefficients:coeff(sm)},portfolio:{exposure,expectedCount,expectedLoss,frequency:expectedCount/exposure,severity:expectedLoss/expectedCount,purePremium:expectedLoss/exposure},groups,warnings:['ใช้ยอดรายงาน ณ ปีประเมินปัจจุบัน ไม่ใช่ข้อมูล as-of ณ ปีทดสอบ; ต้องตรวจ maturity และการเปลี่ยนองค์ประกอบพอร์ต','เกณฑ์ขั้นต่ำไม่รับประกันความน่าเชื่อถือทางสถิติ; ไม่มีช่วงความเชื่อมั่นหรือการตรวจสอบภายนอก']};
}
