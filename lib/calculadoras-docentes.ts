/** Pure calculators: no accounts, network requests, or student data. */
export function calculateGrade(max:number,score:number,exigency:number){
 if(![max,score,exigency].every(Number.isFinite)||max<=0||score<0||score>max||exigency<=0||exigency>=100)return null;
 const ratio=score/max, threshold=exigency/100;
 const raw=ratio<=threshold?1+3*ratio/threshold:4+3*(ratio-threshold)/(1-threshold);
 return {grade:Math.round((raw+Number.EPSILON)*10)/10,percentage:ratio*100,required:max*threshold};
}
export function calculateHours(weeks:number,weekly:number,unavailable:number,reserve:number){
 if(![weeks,weekly,unavailable,reserve].every(Number.isFinite)||!Number.isInteger(weeks)||weeks<1||weeks>53||weekly<=0||unavailable<0||reserve<0)return null;
 const planned=weeks*weekly;
 if(!Number.isFinite(planned)||unavailable+reserve>planned)return null;
 return {planned,available:planned-unavailable,teaching:planned-unavailable-reserve,minutes:(planned-unavailable-reserve)*45};
}
