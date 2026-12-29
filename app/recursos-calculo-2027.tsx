"use client";
import {useState,type CSSProperties} from "react";
import {gradeScale,curriculumCoverage} from "../lib/recursos-calculo-2027";

const panel:CSSProperties={background:"#f6f9fc",border:"1px solid #dce4ef",padding:"clamp(16px,4vw,28px)",borderRadius:16};
const grid:CSSProperties={display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,200px),1fr))",gap:16};
const input:CSSProperties={display:"block",width:"100%",boxSizing:"border-box",padding:12,border:"1px solid #93a8bd",borderRadius:8,font:"inherit",background:"white",color:"#14213d"};
const button:CSSProperties={background:"#123f6d",color:"white",border:0,borderRadius:9,padding:"12px 18px",font:"inherit",fontWeight:700,cursor:"pointer"};
const num=(v:string)=>v.trim()===""?NaN:Number(v);
const fmt=(v:number)=>new Intl.NumberFormat("es-CL",{maximumFractionDigits:2}).format(v);
function Field({label,value,set,min,max,step="1"}:{label:string;value:string;set:(v:string)=>void;min:number;max:number;step?:string}){
 return <label style={{fontWeight:700}}>{label}<input style={input} type="number" inputMode="decimal" min={min} max={max} step={step} value={value} onChange={e=>set(e.target.value)}/></label>;
}
const cell:CSSProperties={padding:"8px 14px",borderBottom:"1px solid #dce4ef",textAlign:"right"};
export function GradeScale(){
 const [maximum,setMaximum]=useState("60"),[threshold,setThreshold]=useState("60"),[step,setStep]=useState("1"),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const data=gradeScale(num(maximum),num(threshold),num(step));
 async function download(){
  if(!data||busy)return;
  setBusy(true);setError("");
  try{
   const XLSX=await import("xlsx");
   const sheet=XLSX.utils.aoa_to_sheet([
    ["EducAntay - Escala de notas referencial"],["Puntaje máximo",num(maximum)],["Exigencia (%)",num(threshold)],["Puntaje teórico para 4,0",data.required],[],
    ["Puntaje","Nota","Logro (%)"],...data.rows.map(r=>[r.score,r.grade,r.percentage])
   ]);
   sheet["!cols"]=[{wch:34},{wch:16},{wch:18}];
   for(let i=7;i<7+data.rows.length;i++)if(sheet["B"+i])sheet["B"+i].z="0.0";
   const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,"Escala");XLSX.writeFile(book,"EducAntay_escala_de_notas.xlsx");
  }catch{setError("No se pudo descargar Excel. Inténtalo nuevamente o utiliza la opción de imprimir.");}
  finally{setBusy(false);}
 }
 return <section aria-label="Generador de escala de notas" style={panel}>
  <div style={grid} className="resource-controls"><Field label="Puntaje máximo" value={maximum} set={setMaximum} min={1} max={500}/><Field label="Exigencia (%)" value={threshold} set={setThreshold} min={1} max={99} step="any"/><label style={{fontWeight:700}}>Intervalo de puntaje<select value={step} onChange={e=>setStep(e.target.value)} style={input}><option value="1">1 punto</option><option value="0.5">0,5 puntos</option></select></label></div>
  <div role="status" aria-live="polite" style={{marginTop:18}}>{data?<p><strong>{data.rows.length} notas</strong> · Puntaje máximo: {fmt(num(maximum))} · Exigencia: {fmt(num(threshold))} % · Puntaje teórico para 4,0: {fmt(data.required)}</p>:<p>Ingresa un máximo entero entre 1 y 500 puntos y una exigencia entre 1 y 99 %.</p>}</div>
  {data&&<><div className="resource-controls" style={{display:"flex",flexWrap:"wrap",gap:10,margin:"16px 0"}}><button type="button" style={button} onClick={download} disabled={busy}>{busy?"Preparando…":"Descargar Excel (.xlsx)"}</button><button type="button" style={{...button,background:"#fff",color:"#123f6d",border:"1px solid #123f6d"}} onClick={()=>window.print()}>Imprimir / guardar PDF</button></div>{error&&<p role="alert">{error}</p>}<div className="resource-table" style={{maxHeight:480,overflow:"auto",border:"1px solid #dce4ef",borderRadius:8,background:"white"}}><table style={{width:"100%",borderCollapse:"collapse"}}><caption style={{padding:10,fontWeight:700}}>Escala referencial de 1,0 a 7,0</caption><thead style={{background:"#e5edf6"}}><tr>{["Puntaje","Nota","Logro (%)"].map(h=><th key={h} scope="col" style={cell}>{h}</th>)}</tr></thead><tbody>{data.rows.map(r=><tr key={r.score}><td style={cell}>{fmt(r.score)}</td><td style={{...cell,fontWeight:700,color:r.grade>=4?"#175e42":"#9b302a"}}>{r.grade.toFixed(1).replace(".",",")}</td><td style={cell}>{fmt(r.percentage)} %</td></tr>)}</tbody></table></div></>}
  <style>{`@media print{.resource-controls{display:none!important}.resource-table{max-height:none!important;overflow:visible!important}thead{display:table-header-group}tr{break-inside:avoid}}`}</style>
 </section>;
}
export function CoverageCalculator(){
 const [planned,setPlanned]=useState("32"),[taught,setTaught]=useState("24"),[assessed,setAssessed]=useState("18");
 const data=curriculumCoverage(num(planned),num(taught),num(assessed));
 return <section aria-label="Calculadora de cobertura curricular" style={panel}>
  <div style={grid}><Field label="OA planificados" value={planned} set={setPlanned} min={1} max={1000}/><Field label="OA trabajados" value={taught} set={setTaught} min={0} max={1000}/><Field label="OA trabajados y evaluados" value={assessed} set={setAssessed} min={0} max={1000}/></div>
  <div role="status" aria-live="polite" style={{marginTop:20}}>{data?<><div style={grid}>{[["Cobertura de OA trabajados",data.coverage],["OA trabajados y evaluados",data.assessment]].map(([label,value])=><div key={label} style={{background:"white",padding:18,borderRadius:12}}><p style={{margin:0}}>{label}</p><strong style={{fontSize:36,color:"#123f6d"}}>{fmt(Number(value))} %</strong><div style={{height:10,background:"#dce4ef",borderRadius:6,overflow:"hidden"}} aria-hidden="true"><div style={{width:value+"%",height:10,background:"#167568"}}/></div></div>)}</div><p><strong>{data.pending}</strong> OA pendientes de trabajar · <strong>{data.unassessed}</strong> OA trabajados aún no evaluados.</p></>:<p>Ingresa enteros válidos: 1 a 1.000 OA planificados, trabajados entre 0 y el total, y evaluados entre 0 y los trabajados.</p>}</div>
 </section>;
}
