import {rng,price} from './engine.js';
function parseCSV(input){
 if(typeof input!=="string"||input.length>2_000_000)throw Error("ไฟล์ CSV ต้องมีขนาดไม่เกิน 2 ล้านตัวอักษร");
 const s=input.replace(/^\uFEFF/,""), rows=[];let row=[],field="",quoted=false,closed=false,started=false;
 const endField=()=>{row.push(field);field="";closed=false;started=false};
 const endRow=()=>{endField();if(row.some(x=>x.trim()!==""))rows.push(row);row=[];if(rows.length>20001)throw Error("รองรับไม่เกิน 20,000 รายการต่อไฟล์")};
 for(let i=0;i<s.length;i++){const c=s[i];if(quoted){if(c==='"'){if(s[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
  if(c===','){endField();continue}if(c==='\r'||c==='\n'){if(c==='\r'&&s[i+1]==='\n')i++;endRow();continue}
  if(closed)throw Error("รูปแบบ CSV ไม่ถูกต้อง: มีข้อความหลังเครื่องหมายคำพูด");
  if(c==='"'){if(started)throw Error("รูปแบบ CSV ไม่ถูกต้อง: เครื่องหมายคำพูดกลางช่อง");quoted=true;started=true}else{field+=c;started=true}
 }
 if(quoted)throw Error("รูปแบบ CSV ไม่ถูกต้อง: เครื่องหมายคำพูดปิดไม่ครบ");if(row.length||field||started||closed)endRow();
 if(!rows.length)throw Error("ไม่พบหัวคอลัมน์ CSV");const keys=rows.shift().map(x=>x.trim());
 if(keys.some(x=>!x)||new Set(keys).size!==keys.length)throw Error("ชื่อคอลัมน์ว่างหรือซ้ำ");
 return {headers:keys,rows:rows.map((r,i)=>({record:i+2,cells:r}))};
}

function validatePortfolio(policyText,claimText,valuationYear=2026){
 if(!Number.isInteger(valuationYear)||valuationYear<1900||valuationYear>2100)throw Error("ปีประเมินไม่ถูกต้อง");
 const errors=[],policies=[],claims=[],policyMap=new Map(),claimIDs=new Set();let issueCount=0;
 const issue=(file,record,message)=>{issueCount++;if(errors.length<100)errors.push({file,record,message})};
 const get=(text,file,required)=>{let p;try{p=parseCSV(text)}catch(e){issue(file,1,e.message);return []}const missing=required.filter(k=>!p.headers.includes(k));if(missing.length){issue(file,1,"ขาดคอลัมน์ "+missing.join(", "));return []}
 return p.rows.flatMap(({record,cells})=>{if(cells.length!==p.headers.length){issue(file,record,"จำนวนช่องไม่ตรงหัวคอลัมน์");return []}return [{record,values:Object.fromEntries(p.headers.map((k,i)=>[k,cells[i].trim()]))}]})};
 const number=(x)=>x===undefined||x===""||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x)?NaN:Number(x);
 const id=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(x);
 const validYear=y=>Number.isInteger(y)&&y>=1900&&y<=valuationYear;
 for(const {record,values:v} of get(policyText,"กรมธรรม์",["id","year","exposure","premium"])){
  const before=issueCount,y=number(v.year),e=number(v.exposure),p=number(v.premium);
  if(!id(v.id))issue("กรมธรรม์",record,"รหัสกรมธรรม์ไม่ถูกต้อง");else if(policyMap.has(v.id))issue("กรมธรรม์",record,"รหัสกรมธรรม์ซ้ำ: "+v.id);
  if(!validYear(y))issue("กรมธรรม์",record,"ปีกรมธรรม์ไม่อยู่ในช่วงวันประเมิน");
  if(!Number.isFinite(e)||e<=0||e>1)issue("กรมธรรม์",record,"Exposure ต้องมากกว่า 0 และไม่เกิน 1");
  if(!Number.isFinite(p)||p<=0||p>1e9)issue("กรมธรรม์",record,"เบี้ยรับรู้ต้องมากกว่า 0 และไม่เกิน 1 พันล้านบาท");
  if(before===issueCount){const row={id:v.id,year:y,exposure:e,premium:p};policies.push(row);policyMap.set(v.id,row)}
 }
 if(!policies.length)issue("กรมธรรม์",1,"ต้องมีกรมธรรม์ที่ถูกต้องอย่างน้อยหนึ่งรายการ");
 for(const {record,values:v} of get(claimText,"สินไหม",["id","policy","year","reportYear","amount","paid"])){
  const before=issueCount,y=number(v.year),ry=number(v.reportYear),a=number(v.amount),paid=number(v.paid),p=policyMap.get(v.policy);
  if(!id(v.id))issue("สินไหม",record,"รหัสเคลมไม่ถูกต้อง");else if(claimIDs.has(v.id))issue("สินไหม",record,"รหัสเคลมซ้ำ: "+v.id);
  if(!p)issue("สินไหม",record,"ไม่พบกรมธรรม์ที่อ้างอิง");
  if(!validYear(y)||(p&&p.year!==y))issue("สินไหม",record,"ปีเกิดเหตุไม่ตรงปีกรมธรรม์หรือเกินวันประเมิน");
  if(!validYear(ry)||ry<y)issue("สินไหม",record,"ปีรายงานต้องไม่น้อยกว่าปีเกิดเหตุและไม่เกินวันประเมิน");
  if(!Number.isFinite(a)||a<0||a>1e9)issue("สินไหม",record,"ต้นทุนสินไหมต้องอยู่ระหว่าง 0 ถึง 1 พันล้านบาท");
  if(!Number.isFinite(paid)||paid<0||paid>a)issue("สินไหม",record,"ยอดจ่ายต้องไม่ติดลบและไม่เกินต้นทุน");
  if(before===issueCount){claims.push({id:v.id,policy:v.policy,year:y,reportYear:ry,amount:a,paid});claimIDs.add(v.id)}
 }
 return {ok:issueCount===0,issueCount,errors,policies,claims,valuationYear};
}

function normal(r){return Math.sqrt(-2*Math.log(Math.max(r(),1e-15)))*Math.cos(2*Math.PI*r())}

function logFactorial(k){
 if(k<2)return 0;if(k<32){let s=0;for(let i=2;i<=k;i++)s+=Math.log(i);return s}
 return (k+.5)*Math.log(k)-k+.5*Math.log(2*Math.PI)+1/(12*k)-1/(360*k*k*k);
}

function poisson(lambda,r){
 if(lambda===0)return 0;
 if(lambda<30){const limit=Math.exp(-lambda);let p=1,k=0;do{k++;p*=r()}while(p>limit);return k-1}
 const b=.931+2.53*Math.sqrt(lambda),a=-.059+.02483*b,invAlpha=1.1239+1.1328/(b-3.4),vR=.9277-3.6224/(b-2);
 for(let i=0;i<10000;i++){const u=r()-.5,v=r(),us=.5-Math.abs(u);if(us<=0)continue;const k=Math.floor((2*a/us+b)*u+lambda+.43);
 if(us>=.07&&v<=vR&&k>=0)return k;if(k<0||(us<.013&&v>us))continue;
 if(Math.log(Math.max(v,1e-15)*invAlpha/(a/(us*us)+b))<=-lambda+k*Math.log(lambda)-logFactorial(k))return k}
 throw Error("การสุ่ม Poisson ไม่ลู่เข้า");
}

function gamma(shape,scale,r){
 if(shape<=0||scale===0)return 0;if(shape<1)return gamma(shape+1,scale,r)*Math.pow(Math.max(r(),1e-15),1/shape);
 const d=shape-1/3,c=1/Math.sqrt(9*d);
 for(let i=0;i<10000;i++){const x=normal(r);let v=1+c*x;if(v<=0)continue;v=v*v*v;const u=Math.max(r(),1e-15);if(u<1-.0331*x*x*x*x||Math.log(u)<.5*x*x+d*(1-v+Math.log(v)))return d*v*scale}
 throw Error("การสุ่ม Gamma ไม่ลู่เข้า");
}

function quantile(sorted,p){const i=(sorted.length-1)*p,l=Math.floor(i),h=Math.ceil(i);return sorted[l]+(sorted[h]-sorted[l])*(i-l)}

function simulateRisk(a,{runs=1000,seed=42,cv=1,frequencyStress=0,severityStress=0}={}){
 const baseline=price(a);
 if(!Number.isInteger(runs)||runs<100||runs>10000||!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isFinite(cv)||cv<.1||cv>3||![frequencyStress,severityStress].every(x=>Number.isFinite(x)&&x>=-1&&x<=3))throw Error("พารามิเตอร์จำลองไม่ถูกต้อง");
 const lambda=a.exposure*baseline.expectedFrequency*(1+frequencyStress),mean=baseline.expectedSeverity*(1+severityStress);
 if(!Number.isFinite(lambda)||lambda>20_000_000||!Number.isFinite(mean)||mean>1e9)throw Error("ขนาดความเสี่ยงเกินขอบเขตของห้องทดลอง");
 const r=rng(seed), rows=[],losses=[],profits=[],fixed=baseline.revenue-baseline.expenses;
 for(let i=0;i<runs;i++){const count=poisson(lambda,r),loss=count===0||mean===0?0:gamma(count/(cv*cv),mean*cv*cv,r),profit=fixed-loss;rows.push({run:i+1,count,loss,profit});losses.push(loss);profits.push(profit)}
 losses.sort((a,b)=>a-b);profits.sort((a,b)=>a-b);
 const avg=x=>x.reduce((s,v)=>s+v,0)/x.length, meanLoss=avg(losses), meanProfit=avg(profits), var95=quantile(losses,.95),var99=quantile(losses,.99),tailCount=Math.ceil(runs*.01-1e-9),es99=avg(losses.slice(-tailCount)),min=profits[0],max=profits.at(-1),bins=12,width=max===min?1:(max-min)/bins;
 const histogram=Array.from({length:bins},(_,i)=>({from:min+i*width,to:min+(i+1)*width,count:0}));for(const p of profits)histogram[Math.min(bins-1,Math.max(0,Math.floor((p-min)/width)))].count++;
 return {rows,runs,seed,cv,lambda,meanSeverity:mean,expectedLoss:lambda*mean,meanLoss,meanProfit,probLoss:profits.filter(x=>x<0).length/runs,profitP05:quantile(profits,.05),profitP50:quantile(profits,.5),var95,var99,es99,histogram};
}
export {parseCSV,validatePortfolio,simulateRisk};
