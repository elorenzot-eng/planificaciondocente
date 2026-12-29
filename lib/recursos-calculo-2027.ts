import {calculateGrade} from "./calculadoras-docentes";

/** Integer or half-point tables, capped to keep the public page responsive. */
export function gradeScale(max:number,exigency:number,step:number){
 if(!Number.isInteger(max)||max<1||max>500||!Number.isFinite(exigency)||exigency<1||exigency>99||![0.5,1].includes(step))return null;
 const rows=Array.from({length:max/step+1},(_,i)=>{
  const score=i*step;
  const result=calculateGrade(max,score,exigency)!;
  return {score,grade:result.grade,percentage:Math.round(result.percentage*100)/100};
 });
 return {rows,required:max*exigency/100};
}

/** Coverage counts distinct OA, not lessons or demonstrated mastery. */
export function curriculumCoverage(planned:number,taught:number,assessed:number){
 if(![planned,taught,assessed].every(Number.isInteger)||planned<1||planned>1000||taught<0||taught>planned||assessed<0||assessed>taught)return null;
 const pct=(n:number)=>Math.round(n/planned*1000)/10;
 return {planned,taught,assessed,pending:planned-taught,unassessed:taught-assessed,coverage:pct(taught),assessment:pct(assessed)};
}
