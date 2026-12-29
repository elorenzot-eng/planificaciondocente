"use client";
import {useState,type CSSProperties} from "react";
import {calculateGrade,calculateHours} from "../lib/calculadoras-docentes";

const panel:CSSProperties={padding:"clamp(16px,4vw,30px)",borderRadius:18,border:"1px solid #dce4ef",background:"#f6f9fc"};
const grid:CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,210px),1fr))",gap:18};
const input:CSSProperties={display:"block",width:"100%",boxSizing:"border-box",border:"1px solid #93a8bd",borderRadius:9,padding:12,font:"inherit",background:"white",color:"#14213d"};
const result:CSSProperties={background:"#fff",border:"1px solid #dce4ef",borderRadius:12,padding:18,marginTop:20};
const number=(v:string)=>v.trim()===""?NaN:Number(v.replace(",","."));
const fmt=(v:number)=>new Intl.NumberFormat("es-CL",{maximumFractionDigits:2}).format(v);
function Field({label,value,set,min,max,step="any"}:{label:string;value:string;set:(v:string)=>void;min:number;max?:number;step?:string}){
 return <label style={{fontWeight:700}}>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={e=>set(e.target.value)} style={input}/></label>;
}
export function GradeCalculator(){
 const [max,setMax]=useState("60"),[score,setScore]=useState("45"),[exigency,setExigency]=useState("60");
 const value=calculateGrade(number(max),number(score),number(exigency));
 return <section aria-label="Calculadora de notas" style={panel}>
   <div style={grid}><Field label="Puntaje máximo" value={max} set={setMax} min={0.01}/><Field label="Puntaje obtenido" value={score} set={setScore} min={0}/><Field label="Exigencia (%)" value={exigency} set={setExigency} min={1} max={99}/></div>
   <div role="status" aria-live="polite" style={result}>
     {value?<><p style={{margin:0,color:"#46536b"}}>Nota estimada (escala 1,0 a 7,0)</p><p style={{fontSize:48,fontWeight:800,lineHeight:1.1,margin:"8px 0",color:"#123f6d"}}>{value.grade.toFixed(1).replace(".",",")}</p><p>Logro: <strong>{fmt(value.percentage)} %</strong> · Puntaje para nota 4,0: <strong>{fmt(value.required)}</strong></p></>:<p>Ingresa puntajes válidos: máximo mayor que cero, obtenido entre cero y el máximo, y exigencia superior a 0 e inferior a 100 %.</p>}
   </div>
 </section>;
}
export function HoursCalculator(){
 const [weeks,setWeeks]=useState("38"),[weekly,setWeekly]=useState("6"),[unavailable,setUnavailable]=useState("12"),[reserve,setReserve]=useState("12");
 const value=calculateHours(number(weeks),number(weekly),number(unavailable),number(reserve));
 return <section aria-label="Calculadora de horas pedagógicas" style={panel}>
   <div style={grid}><Field label="Semanas lectivas" value={weeks} set={setWeeks} min={1} max={53} step="1"/><Field label="Horas pedagógicas por semana" value={weekly} set={setWeekly} min={0.01}/><Field label="Horas no disponibles" value={unavailable} set={setUnavailable} min={0}/><Field label="Horas reservadas para evaluación o refuerzo" value={reserve} set={setReserve} min={0}/></div>
   <div role="status" aria-live="polite" style={result}>
    {value?<><p style={{margin:0,color:"#46536b"}}>Horas disponibles para distribuir en unidades</p><p style={{fontSize:48,fontWeight:800,lineHeight:1.1,margin:"8px 0",color:"#123f6d"}}>{fmt(value.teaching)}</p><p>Horas previstas: <strong>{fmt(value.planned)}</strong> · Horas disponibles tras descontar suspensiones: <strong>{fmt(value.available)}</strong> · Equivalencia de unidades: <strong>{fmt(value.minutes/60)} horas cronológicas</strong></p></>:<p>Ingresa semanas enteras entre 1 y 53 y horas no negativas. Los descuentos y las reservas no pueden superar las horas previstas.</p>}
   </div>
 </section>;
}
