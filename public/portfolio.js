import {parseCSV} from './advanced.js';
const policyRequired=['id','year','exposure','premium'],policyOptional=['segment'],claimRequired=['id','policy','year','reportYear','amount','paid'];
export const schemas={policies:policyRequired.concat(policyOptional),claims:claimRequired,triangle:['year','development','cumulative']};
const finiteNumber=x=>typeof x==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x.trim())?Number(x):NaN;
const goodID=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(x);
const goodYear=(y,valuation)=>Number.isInteger(y)&&y>=1900&&y<=valuation;
function collector(){
 let count=0;const errors=[];const issue=(file,record,message)=>{count++;if(errors.length<150)errors.push({file,record,message})};
 return {issue,errors,get count(){return count}};
}
function records(text,file,required,optional,issues){
 let parsed;try{parsed=parseCSV(text)}catch(e){issues.issue(file,1,e.message);return []}
 const missing=required.filter(k=>!parsed.headers.includes(k)),extra=parsed.headers.filter(k=>!required.includes(k)&&!optional.includes(k));
 if(missing.length)issues.issue(file,1,'ขาดคอลัมน์ที่จำเป็น: '+missing.join(', '));
 if(extra.length)issues.issue(file,1,'พบคอลัมน์นอกสคีมา '+extra.length+' คอลัมน์ (กรุณาเอาออก รวมถึงข้อมูลระบุตัวบุคคล)');
 if(missing.length||extra.length)return [];
 return parsed.rows.flatMap(({record,cells})=>{if(cells.length!==parsed.headers.length){issues.issue(file,record,'จำนวนช่องไม่ตรงหัวคอลัมน์');return []}return [{record,v:Object.fromEntries(parsed.headers.map((k,i)=>[k,cells[i].trim()]))}]});
}
export function validatePortfolio(policyText,claimText,valuationYear){
 if(!Number.isInteger(valuationYear)||valuationYear<1900||valuationYear>2100)throw Error('กรุณาระบุปีประเมิน (ค.ศ.) ที่ถูกต้อง');
 const issues=collector(),policies=[],claims=[],pmap=new Map(),seenP=new Set(),seenC=new Set();
 for(const {record,v} of records(policyText,'กรมธรรม์',policyRequired,policyOptional,issues)){
  const before=issues.count,year=finiteNumber(v.year),exposure=finiteNumber(v.exposure),premium=finiteNumber(v.premium),segment=v.segment||'';
  if(!goodID(v.id))issues.issue('กรมธรรม์',record,'รหัสความเสี่ยงไม่ถูกต้อง (ใช้รหัสนามแฝง ASCII)');
  else if(seenP.has(v.id))issues.issue('กรมธรรม์',record,'รหัสความเสี่ยงซ้ำ');
  seenP.add(v.id);
  if(!goodYear(year,valuationYear))issues.issue('กรมธรรม์',record,'ปีความเสี่ยงไม่อยู่ในช่วงประเมิน');
  if(!Number.isFinite(exposure)||exposure<=0||exposure>1)issues.issue('กรมธรรม์',record,'Exposure ต้องมากกว่า 0 และไม่เกิน 1 ต่อหน่วยเสี่ยง-ปี');
  if(!Number.isFinite(premium)||premium<0||premium>1e9)issues.issue('กรมธรรม์',record,'เบี้ยรับรู้ต้องไม่ติดลบและไม่เกิน 1 พันล้านบาท');
  if(segment.length>60||/[\r\n\t\u0000-\u001f]/.test(segment)||/^[=+@-]/.test(segment))issues.issue('กรมธรรม์',record,'ชื่อกลุ่มความเสี่ยงไม่ถูกต้อง');
  if(before===issues.count){const row={id:v.id,year,exposure,premium,segment};policies.push(row);pmap.set(v.id,row)}
 }
 if(!policies.length)issues.issue('กรมธรรม์',1,'ต้องมีหน่วยเสี่ยงที่ถูกต้องอย่างน้อยหนึ่งรายการ');
 for(const {record,v} of records(claimText,'สินไหม',claimRequired,[],issues)){
  const before=issues.count,year=finiteNumber(v.year),reportYear=finiteNumber(v.reportYear),amount=finiteNumber(v.amount),paid=finiteNumber(v.paid),p=pmap.get(v.policy);
  if(!goodID(v.id))issues.issue('สินไหม',record,'รหัสสินไหมไม่ถูกต้อง (ใช้รหัสนามแฝง ASCII)');
  else if(seenC.has(v.id))issues.issue('สินไหม',record,'รหัสสินไหมซ้ำ');
  seenC.add(v.id);
  if(!p)issues.issue('สินไหม',record,'ไม่พบหน่วยเสี่ยงที่อ้างอิง');
  if(!goodYear(year,valuationYear)||(p&&p.year!==year))issues.issue('สินไหม',record,'ปีเกิดเหตุต้องตรงปีหน่วยเสี่ยง');
  if(!goodYear(reportYear,valuationYear)||reportYear<year)issues.issue('สินไหม',record,'ปีแจ้งต้องไม่น้อยกว่าปีเกิดเหตุและไม่เกินปีประเมิน');
  if(!Number.isFinite(amount)||amount<0||amount>1e9)issues.issue('สินไหม',record,'สินไหมรายงานรวมต้องไม่ติดลบและไม่เกิน 1 พันล้านบาท');
  if(!Number.isFinite(paid)||paid<0||paid>amount)issues.issue('สินไหม',record,'ยอดจ่ายต้องไม่ติดลบและไม่เกินสินไหมรายงานรวม');
  if(before===issues.count)claims.push({id:v.id,policy:v.policy,year,reportYear,amount,paid});
 }
 return {ok:issues.count===0,issueCount:issues.count,errors:issues.errors,policies,claims,valuationYear};
}
export function validateTriangle(text,valuationYear){
 if(!goodYear(valuationYear,2100))throw Error('ปีประเมินไม่ถูกต้อง');
 const issues=collector(),cells=new Map(),years=new Set();
 for(const {record,v} of records(text,'สามเหลี่ยม',schemas.triangle,[],issues)){
  const before=issues.count,year=finiteNumber(v.year),dev=finiteNumber(v.development),amount=finiteNumber(v.cumulative),key=year+':'+dev;
  if(!goodYear(year,valuationYear)||!Number.isInteger(dev)||dev<0||dev>24||year+dev>valuationYear)issues.issue('สามเหลี่ยม',record,'ปีหรือ development ไม่สอดคล้องกับปีประเมิน');
  if(!Number.isFinite(amount)||amount<0||amount>1e15)issues.issue('สามเหลี่ยม',record,'ยอดสะสมต้องเป็นจำนวนไม่ติดลบ');
  if(cells.has(key))issues.issue('สามเหลี่ยม',record,'คู่ปีและ development ซ้ำ');
  if(before===issues.count){cells.set(key,amount);years.add(year)}
 }
 const ordered=[...years].sort((a,b)=>a-b),n=ordered.length;
 if(n<2||n>25||ordered.at(-1)!==valuationYear||ordered.some((y,i)=>y!==valuationYear-n+1+i))issues.issue('สามเหลี่ยม',1,'ต้องมีปีต่อเนื่อง 2–25 ปี สิ้นสุดที่ปีประเมิน');
 const matrix=ordered.map(y=>Array.from({length:n},(_,d)=>{if(y+d>valuationYear)return null;const x=cells.get(y+':'+d);if(x===undefined)issues.issue('สามเหลี่ยม',1,'ขาดช่องปี '+y+' development '+d);return x??null}));
 return {ok:issues.count===0,issueCount:issues.count,errors:issues.errors,years:ordered,matrix};
}
export function reconcileTriangle(portfolio,triangle){
 const pYears=new Set(portfolio.policies.map(p=>p.year)),amounts=new Map(),paid=new Map(),premium=new Map();
 for(const p of portfolio.policies)premium.set(p.year,(premium.get(p.year)||0)+p.premium);
 for(const c of portfolio.claims){amounts.set(c.year,(amounts.get(c.year)||0)+c.amount);paid.set(c.year,(paid.get(c.year)||0)+c.paid)}
 const rows=triangle.years.map((year,i)=>{const diagonal=triangle.matrix[i][triangle.years.length-i-1],claims=amounts.get(year)||0;return {year,diagonal,claims,difference:diagonal-claims,premium:premium.get(year)||0,outstanding:claims-(paid.get(year)||0),hasExposure:pYears.has(year)}});
 return {ok:rows.every(x=>x.hasExposure&&Math.abs(x.difference)<=.01),rows};
}
