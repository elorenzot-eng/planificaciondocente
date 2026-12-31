"use client";
import {useEffect,useRef,useState} from "react";
import {annualSessions,type AnnualPlanWithLessons,type AnnualLesson,type AnnualSession} from "../lib/annual-planning";
type Props={plan:AnnualPlanWithLessons;planId:string|null;canGenerate:boolean;onDownloadAnnualWord?:()=>void;annualWordBusy?:boolean;unitFilter:string;setUnitFilter:(value:string)=>void;onBusy:(v:boolean)=>void;blocked:boolean;onLesson:(id:string,lesson:AnnualLesson)=>void};
type NextStepProps={saved:boolean;busy:boolean;canGenerate:boolean;saveLabel:string;onOpen:()=>void};
export function AnnualClassNextStep({saved,busy,canGenerate,saveLabel,onOpen}:NextStepProps){
 return <aside className="annualNextStep noPrint" aria-label="Siguiente paso: planificación clase a clase">
  <div><h3>{saved?"Continúa con tus planificaciones clase a clase":"¿Cómo pasar de la planificación anual a las clases?"}</h3>
   <p>{saved
    ?canGenerate?"Tu distribución anual está guardada. Ahora puedes generar las clases vinculadas a sus unidades, OA, semanas y duración de las sesiones.":"Tu distribución anual está guardada. Para generar nuevas clases debes recuperar el acceso vigente; puedes revisar las que ya estén guardadas."
    :<>Revisa las unidades, OA, calendario, duración de las sesiones y DUA. Pulsa <strong>{saveLabel}</strong> cuando la distribución esté lista; solo después podrás generar las clases con IA.</>}</p>
  </div>
  {saved&&<button type="button" className="primary" disabled={busy} onClick={onOpen}>Ir a planificación clase a clase ↓</button>}
 </aside>
}
export default function AnnualSessions({plan,planId,canGenerate,onDownloadAnnualWord,annualWordBusy,unitFilter,setUnitFilter,onBusy,blocked,onLesson}:Props){
 const sessions=annualSessions(plan),visible=sessions.filter(s=>!unitFilter||s.segments.some(p=>p.unitId===unitFilter));
 const lessons=plan.lessons||{},completed=sessions.filter(s=>lessons[s.id]).length,pendingCount=visible.filter(s=>!lessons[s.id]).length;
 const [running,setRunning]=useState(false),[status,setStatus]=useState(""),[error,setError]=useState(""),[page,setPage]=useState(0);
 const stop=useRef(false),lock=useRef(false),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;stop.current=true}},[]);
 useEffect(()=>{setPage(0)},[unitFilter,planId]);
 async function generate(target:AnnualSession[]){
  if(!planId||!canGenerate||lock.current||blocked)return;
  const pending=target.filter(s=>!lessons[s.id]);if(!pending.length)return;
  if(pending.length>1&&!window.confirm("Generar "+pending.length+" sesiones pendientes. Cada sesión IA utiliza una generación de tu cupo si corresponde. Puedes detener y continuar más adelante. ¿Continuar?"))return;
  lock.current=true;stop.current=false;setRunning(true);onBusy(true);setError("");let done=0;
  try{for(const session of pending){if(stop.current)break;setStatus("Generando sesión "+session.number+" · "+(done+1)+" de "+pending.length);
    // Do not automatically repeat a request after an ambiguous network failure: the server may have already consumed a generation.
    let r:Response;
    try{r=await fetch("/api/annual-planning",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"generate-session",id:planId,sessionId:session.id})});}
    catch{throw new Error("Se interrumpió la conexión. Las sesiones guardadas se conservan; vuelve a abrir el plan y continúa desde las pendientes.");}
    const data=await r.json();if(!r.ok)throw new Error(data.error||"No se pudo generar la sesión");
    if(mounted.current)onLesson(session.id,data.lesson);done++;
  }if(mounted.current)setStatus(done+" sesiones guardadas. "+(stop.current?"Proceso detenido; puedes continuar después.":"Generación finalizada."));
  }catch(e){if(mounted.current){setError(e instanceof Error?e.message:"No se pudo generar la sesión");setStatus(done+" sesiones nuevas guardadas. Puedes continuar desde las pendientes.");}}
  finally{lock.current=false;if(mounted.current){setRunning(false);onBusy(false);}}
 }
 async function downloadWord(single?:AnnualSession){
  const selected=single?[single]:visible;
  const ready=selected.filter(session=>!!lessons[session.id]);
  if(!ready.length){setError("Primero genera al menos una planificación.");return;}
  try{
   const {Document,Packer,Paragraph,TextRun,Table,TableRow,TableCell,WidthType,PageOrientation,HeadingLevel}=await import("docx");
   const cell=(label:string,value:string)=>new TableCell({width:{size:33.33,type:WidthType.PERCENTAGE},children:[new Paragraph({children:[new TextRun({text:label,bold:true})]}),new Paragraph({text:value||"—"})]});
   const heading=(label:string,value:string)=>new Paragraph({children:[new TextRun({text:label+" ",bold:true}),new TextRun(value||"—")],spacing:{after:100}});
   const children:any[]=[];
   ready.forEach((session,index)=>{
    const lesson=lessons[session.id];
    if(index)children.push(new Paragraph({text:"",pageBreakBefore:true}));
    children.push(new Paragraph({text:"PLANIFICACIÓN CLASE A CLASE · EDUCANTAY",heading:HeadingLevel.HEADING_1}));
    children.push(heading("Número de sesión:",String(session.number)+" · Semana "+session.week+" · "+session.minutes+" minutos"));
    children.push(heading("Asignatura:",plan.input.subject+" · "+plan.input.level));
    children.push(heading("OA:",session.segments.flatMap(segment=>segment.objectives.map(objective=>objective.code+" "+(objective.text||""))).join(" | ")));
    children.push(heading("Objetivo de la clase:",lesson.objetivoClase));
    children.push(heading("Indicadores:",lesson.indicadores.join(" · ")));
    const moment=(key:"inicio"|"desarrollo"|"cierre")=>{const part=lesson[key];return part.minutos+" minutos · Docente: "+part.actividadesDocente+" · Estudiantes: "+part.actividadesEstudiantes;};
    children.push(new Table({width:{size:100,type:WidthType.PERCENTAGE},rows:[
     new TableRow({children:[cell("Inicio",moment("inicio")),cell("Desarrollo",moment("desarrollo")),cell("Cierre",moment("cierre"))]}),
     new TableRow({children:[cell("Recursos",lesson.recursos.join(" · ")),cell("DUA",lesson.dua.join(" · ")||"No solicitado"),cell("","")]}),
     new TableRow({children:[cell("Evaluación Formativa",lesson.evaluacionFormativa),cell("Evidencia",lesson.evidencia),cell("Ticket de Salida",lesson.ticketSalida)]})
    ]}));
   });
   const doc=new Document({sections:[{properties:{page:{size:{orientation:PageOrientation.LANDSCAPE},margin:{top:900,bottom:900,left:900,right:900}}},children}]});
   const blob=await Packer.toBlob(doc);
   const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="EducAntay_Planificaciones_"+plan.input.year+(single?"_Clase_"+single.number:"")+".docx";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{setError("No se pudo crear el archivo Word. Intenta nuevamente.");}
 }
 async function download(){
  try{const x=await import("xlsx"),wb=x.utils.book_new(),rows=[["Sesión","Semana","Minutos","Unidad","OA","Título","Objetivo","Indicadores","Inicio","Desarrollo","Cierre","Recursos","Evaluación","DUA","Evidencia","Ticket de salida"]];
  for(const s of visible){const l=lessons[s.id];if(!l)continue;const moment=(m:AnnualLesson["inicio"])=>m.minutos+" min · Docente: "+m.actividadesDocente+" · Estudiantes: "+m.actividadesEstudiantes;rows.push([String(s.number),String(s.week),String(s.minutes),s.segments.map(p=>p.title).join(" / "),s.segments.flatMap(p=>p.objectives.map(o=>o.code)).join(", "),l.titulo,l.objetivoClase,l.indicadores.join("; "),moment(l.inicio),moment(l.desarrollo),moment(l.cierre),l.recursos.join("; "),l.evaluacionFormativa,l.dua.join("; "),l.evidencia,l.ticketSalida]);}
  x.utils.book_append_sheet(wb,x.utils.aoa_to_sheet(rows),"Clases");x.writeFile(wb,"EducAntay_Clases_"+plan.input.year+".xlsx");
  }catch{setError("No se pudo descargar las clases.")}
 }
 function printLessons(){
  const popup=window.open("","_blank");if(!popup){setError("Permite ventanas emergentes para imprimir las clases.");return;}
  const doc=popup.document;doc.title="EducAntay · Planificaciones clase a clase";
  const style=doc.createElement("style");style.textContent="body{font:14px system-ui;margin:26px;color:#182230}section{break-after:page}section:last-child{break-after:auto}h1{font-size:20px}h2{font-size:16px}p{white-space:pre-wrap}";doc.head.append(style);
  for(const s of visible){const l=lessons[s.id];if(!l)continue;const section=doc.createElement("section");const add=(tag:string,v:string)=>{const el=doc.createElement(tag);el.textContent=v;section.append(el);};add("h1","EducAntay · Sesión "+s.number+" · "+l.titulo);add("p",plan.input.subject+" · "+plan.input.level+" · Semana "+s.week+" · "+s.minutes+" minutos");add("p","OA: "+s.segments.flatMap(p=>p.objectives.map(o=>o.code+" "+(o.text||""))).join(" | "));add("h2","Objetivo");add("p",l.objetivoClase);add("h2","Indicadores");add("p",l.indicadores.join("\n"));for(const key of ["inicio","desarrollo","cierre"] as const){const m=l[key];add("h2",key+" · "+m.minutos+" min");add("p","Docente: "+m.actividadesDocente+"\nEstudiantes: "+m.actividadesEstudiantes);}for(const [label,value] of [["Recursos",l.recursos.join("\n")],["DUA",l.dua.join("\n")],["Evaluación formativa",l.evaluacionFormativa],["Evidencia",l.evidencia],["Ticket de salida",l.ticketSalida]]){add("h2",label);add("p",value);}doc.body.append(section);}popup.focus();popup.print();
 }
 return <section id="annual-session-panel" className="annualSessions noPrint">
  <h3 id="annual-session-heading" tabIndex={-1}>Planificación clase a clase con IA</h3>
  <p className="annualHint">{sessions.length} sesiones previstas · {completed} generadas. Las sesiones se distribuyen por semana, sin asignar días específicos: ajusta según tu horario real.</p>
  <div className="annualSessionGuide">
   <h4>Cómo generar tus clases</h4>
   <ol>
    <li><strong>Guarda la planificación anual.</strong> Debe estar guardada y tu cuenta debe tener acceso vigente y cupos IA disponibles cuando corresponda.</li>
    <li><strong>Elige qué generar.</strong> Selecciona una unidad y pulsa <b>Generar unidad</b>, o elige <b>Todas las unidades</b> y pulsa <b>Generar año completo</b>. Para una sola sesión, abre la clase pendiente y pulsa <b>Generar esta clase</b>.</li>
    <li><strong>Espera la generación.</strong> Mantén la página abierta. Cada clase nueva utiliza un cupo IA cuando corresponde; se guarda automáticamente. Puedes detener el proceso y retomarlo más adelante desde las pendientes.</li>
    <li><strong>Revisa y descarga.</strong> Abre las clases generadas para revisar sus OA, actividades, inicio, desarrollo, cierre y DUA si se solicitó. Descarga las clases de la selección en Word horizontal, Excel o PDF. Para reunir la planificación anual y todas sus clases en un archivo, usa Word anual completo.</li>
   </ol>
  </div>
  {!planId&&<p className="annualWarning">Aún no puedes generar clases: <a href="#annual-save-plan">regresa a Guardar plan o Actualizar plan</a> y guarda la distribución actual.</p>}
  {!canGenerate&&<p className="annualWarning">Generación no disponible. Revisa el estado de tu licencia o prueba en Mi cuenta y suscripción.</p>}
  <label>Unidad<select disabled={running||blocked} value={unitFilter} onChange={e=>setUnitFilter(e.target.value)}><option value="">Todas las unidades</option>{plan.units.filter(u=>u.hours>0).map(u=><option key={u.id} value={u.id}>{u.title}</option>)}</select></label>
  <p className="annualSelectionSummary" role="status">{visible.length} clases en esta selección · {pendingCount} pendientes de generar{pendingCount>0?" (puedes generar solo las pendientes).":"."}</p>
  <div className="annualActions"><button type="button" className="annualGenerateButton" disabled={!planId||!canGenerate||running||blocked||pendingCount===0} onClick={()=>generate(visible)}>{unitFilter?"Generar unidad":"Generar año completo"}</button>{running&&<button type="button" onClick={()=>{stop.current=true;setStatus("Deteniendo después de la sesión en curso…")}}>Detener</button>}{onDownloadAnnualWord&&<button type="button" disabled={annualWordBusy||running||blocked} onClick={onDownloadAnnualWord}>Word anual completo</button>}<button type="button" disabled={!visible.some(s=>!!lessons[s.id])} onClick={()=>void downloadWord()}>Word horizontal</button><button type="button" disabled={!visible.some(s=>!!lessons[s.id])} onClick={download}>Excel de clases</button><button type="button" disabled={!visible.some(s=>!!lessons[s.id])} onClick={printLessons}>Imprimir clases / PDF</button></div>
  {running&&<div role="status" aria-live="polite" aria-busy="true" className="annualWarning" style={{padding:"20px",borderRadius:"12px",margin:"16px 0",textAlign:"center"}}><div style={{fontSize:"1.15rem",fontWeight:700}}>Generando planificaciones clase a clase con IA…</div><p style={{margin:"8px 0"}}>{status||"Preparando las sesiones pendientes…"}</p><progress aria-label="Avance de planificaciones generadas" value={completed} max={Math.max(1,sessions.length)} style={{width:"100%",height:"14px"}}/><p>{completed} de {sessions.length} planificaciones guardadas ({Math.round(completed/Math.max(1,sessions.length)*100)}%).</p><p style={{fontSize:".9rem"}}>Por favor, mantén esta página abierta. Las clases terminadas se guardan automáticamente y podrás continuar desde las pendientes si se interrumpe la conexión.</p></div>}
  {!running&&<progress aria-label="Avance de planificaciones generadas" value={completed} max={Math.max(1,sessions.length)}/>}{!running&&<p role="status">{status}</p>}{error&&<p role="alert" className="annualError">{error}</p>}
  {visible.slice(page*15,page*15+15).map(s=>{const l=lessons[s.id];return <details key={s.id} className="annualUnit"><summary>Clase {s.number} · Semana {s.week} · {s.minutes} min <span>{l?"Generada":"Pendiente"}</span></summary><p>{s.segments.map(p=>p.title+" ("+p.minutes+" min) · "+p.objectives.map(o=>o.code).join(", ")).join(" / ")}</p>{l?<div><button type="button" onClick={()=>void downloadWord(s)}>Descargar esta clase en Word</button><h4>{l.titulo}</h4><p><b>Objetivo:</b> {l.objetivoClase}</p><p><b>Indicadores:</b> {l.indicadores.join(" · ")}</p>{(["inicio","desarrollo","cierre"] as const).map(k=><div key={k}><h4>{k} · {l[k].minutos} min</h4><p><b>Docente:</b> {l[k].actividadesDocente}</p><p><b>Estudiantes:</b> {l[k].actividadesEstudiantes}</p></div>)}<p><b>Recursos:</b> {l.recursos.join(" · ")}</p><p><b>DUA:</b> {l.dua.join(" · ")||"No solicitado"}</p><p><b>Evaluación formativa:</b> {l.evaluacionFormativa}</p><p><b>Evidencia:</b> {l.evidencia}</p><p><b>Ticket de salida:</b> {l.ticketSalida}</p></div>:<button type="button" disabled={!planId||!canGenerate||running||blocked} onClick={()=>generate([s])}>Generar esta clase</button>}</details>})}
  {visible.length>15&&<div className="annualActions"><button type="button" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Anterior</button><span>Página {page+1} de {Math.ceil(visible.length/15)}</span><button type="button" disabled={(page+1)*15>=visible.length} onClick={()=>setPage(p=>p+1)}>Siguiente</button></div>}
 </section>
}
