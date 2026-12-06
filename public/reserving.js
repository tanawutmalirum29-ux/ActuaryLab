// Actual cumulative incurred development snapshots, not reconstructed from latest claim values.
export function reserveComparison(matrix,premiums,outstanding,{expectedLossRatio=null,tail=1,stress=0,selectedFactors=null}={}){
 const n=matrix.length;
 if(n<2||n>25||matrix.some((row,i)=>row.length!==n||row.some((v,j)=>j<n-i?(!Number.isFinite(v)||v<0):v!==null)))throw Error('ตารางพัฒนาสินไหมไม่ถูกต้อง');
 if(premiums.length!==n||premiums.some(x=>!Number.isFinite(x)||x<0)||!Number.isFinite(outstanding)||outstanding<0||!Number.isFinite(tail)||tail<1||tail>3||!Number.isFinite(stress)||stress<0||stress>3||!(expectedLossRatio===null||Number.isFinite(expectedLossRatio)&&expectedLossRatio>=0&&expectedLossRatio<=10))throw Error('สมมติฐานเงินสำรองไม่ถูกต้อง');
 const observed=Array.from({length:n-1},(_,d)=>{const pairs=matrix.filter(row=>row[d+1]!==null&&row[d]!==null),den=pairs.reduce((s,r)=>s+r[d],0),num=pairs.reduce((s,r)=>s+r[d+1],0);return {development:d,denominator:den,numerator:num,pairs:pairs.length,factor:den>0&&num>0?num/den:null}});
 if(selectedFactors!==null&&(!Array.isArray(selectedFactors)||selectedFactors.length!==n-1||selectedFactors.some(v=>!Number.isFinite(v)||v<=0||v>100)))throw Error('ตัวคูณที่เลือกไม่ถูกต้อง');
 const factors=selectedFactors??observed.map(r=>r.factor);
 if(factors.some(v=>v===null))throw Error('พบ development factor ที่คำนวณไม่ได้ โปรดระบุตัวคูณที่เลือกทุกช่วงพร้อมเหตุผล');
 const rows=matrix.map((r,i)=>{const latest=r[n-i-1],cdf=factors.slice(n-i-1).reduce((a,b)=>a*b,tail);if(!Number.isFinite(cdf)||cdf<=0||cdf>1e10)throw Error('CDF อยู่นอกขอบเขต');const completion=1/cdf,clUltimate=latest*cdf,clIBNR=clUltimate-latest,bfIBNR=expectedLossRatio===null||cdf<1?null:premiums[i]*expectedLossRatio*(1-completion);return {latest,cdf,completion,clUltimate,clIBNR,bfIBNR,bfUltimate:bfIBNR===null?null:latest+bfIBNR}});
 const sum=k=>rows.reduce((s,r)=>s+r[k],0),clIBNR=sum('clIBNR'),bfIBNR=rows.some(r=>r.bfIBNR===null)?null:sum('bfIBNR'), stressed=x=>outstanding+x+Math.abs(x)*stress;
 return {assumptions:{expectedLossRatio,tail,stress,selectedFactors},observed,factors,rows,totals:{outstanding,clIBNR,bfIBNR,clReserve:outstanding+clIBNR,bfReserve:bfIBNR===null?null:outstanding+bfIBNR,stressCL:stressed(clIBNR),stressBF:bfIBNR===null?null:stressed(bfIBNR)},warnings:[...(rows.some(r=>r.clIBNR<0)?['พบ IBNR ติดลบจากพัฒนาการลดลง ต้องทบทวนยอดและตัวคูณ ไม่ปัดให้เป็นศูนย์อัตโนมัติ']:[]),...(expectedLossRatio!==null&&bfIBNR===null?['BF ไม่คำนวณเมื่อ CDF ต่ำกว่า 1 กรุณาทบทวนวิธีหรือเลือกตัวคูณที่เหมาะสม']:[])]};
}
