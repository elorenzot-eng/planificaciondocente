import {annualSessions,type AnnualPlanWithLessons,type AnnualSession,type AnnualLesson} from "./annual-planning";
import type {Paragraph as WordParagraph,Table as WordTable} from "docx";

const monthNames=["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const dateLabel=(date:string)=>date.slice(8,10)+"/"+date.slice(5,7);
const unitTitle=(session:AnnualSession)=>session.segments.map(s=>s.title).join("; ");
const sessionCodes=(session:AnnualSession)=>[...new Set(session.segments.flatMap(s=>s.objectives.map(o=>o.code)))].join(", ");
const duaLabels:Record<string,string>={compromiso:"Múltiples formas de compromiso",representacion:"Múltiples formas de representación",accion:"Múltiples formas de acción y expresión"};
const A4_WIDTH=11906,A4_HEIGHT=16838,MARGIN=1080,CONTENT_WIDTH=A4_HEIGHT-2*MARGIN;

// Export the complete annual distribution and every generated lesson, independent of the unit filter.
export async function createAnnualPlanningWord(plan:AnnualPlanWithLessons,teacherName:string):Promise<Blob>{
 const {Document,Packer,Paragraph,TextRun,HeadingLevel,PageOrientation,SectionType,VerticalAlignSection,VerticalAlignTable,AlignmentType,Table,TableRow,TableCell,TableLayoutType,WidthType,BorderStyle,ShadingType,Footer,PageNumber}=await import("docx");
 const teacher=teacherName.trim();if(!teacher)throw new Error("Completa el nombre del profesor para la portada.");
 const course=plan.input.course?.trim()||plan.input.level;
 const sessions=annualSessions(plan),lessons=plan.lessons||{},ready=sessions.filter(s=>!!lessons[s.id]),pending=sessions.filter(s=>!lessons[s.id]);
 const ids=[...new Set(plan.weeks.flatMap(w=>w.segments.map(s=>s.unitId)))];
 const units=[...ids.map(id=>plan.units.find(u=>u.id===id)!).filter(Boolean),...plan.units.filter(u=>!ids.includes(u.id))];
 const months=[...new Set(plan.weeks.map(w=>w.start.slice(0,7)))].sort();
 const monthHours=(id:string,month:string)=>plan.weeks.filter(w=>w.start.startsWith(month)).flatMap(w=>w.segments).filter(s=>s.unitId===id).reduce((n,s)=>n+s.hours,0);
 const font="Arial",ink="213447",blue="174F87",muted="4C5E6F";
 const text=(value:string,bold=false,size=22,color=ink)=>new TextRun({text:value,font,bold,size,color});
 const runs=(value:string,bold=false,size=22,color=ink)=>String(value||"—").split(/\r?\n/).map((v,i)=>new TextRun({text:v,font,bold,size,color,...(i?{break:1}:{})}));
 const p=(value:string,opts:{bold?:boolean;size?:number;color?:string;center?:boolean;after?:number;before?:number;keepNext?:boolean}={})=>new Paragraph({alignment:opts.center?AlignmentType.CENTER:AlignmentType.LEFT,keepNext:opts.keepNext,spacing:{before:opts.before??0,after:opts.after??100,line:265},children:runs(value,opts.bold,opts.size,opts.color)});
 const h=(value:string,level:1|2=1,breakBefore=false)=>new Paragraph({heading:level===1?HeadingLevel.HEADING_1:HeadingLevel.HEADING_2,pageBreakBefore:breakBefore,keepNext:true,keepLines:true,spacing:{before:level===1?0:120,after:130},children:[text(value,true,level===1?32:26,blue)]});
 const field=(label:string,value:string,keepNext=false)=>new Paragraph({keepNext,spacing:{after:100,line:265},children:[text(label+": ",true,22),...runs(value)]});
 type Cell={value:string|string[];active?:boolean;center?:boolean};
 const cell=(data:Cell,width:number,header=false,small=false)=>new TableCell({width:{size:width,type:WidthType.DXA},verticalAlign:VerticalAlignTable.TOP,shading:{type:ShadingType.CLEAR,fill:header?"E6EDF4":data.active?"D3E8F7":"FFFFFF",color:"auto"},margins:{top:80,bottom:80,left:100,right:100},children:(Array.isArray(data.value)?data.value:[data.value]).map(value=>new Paragraph({alignment:data.center?AlignmentType.CENTER:AlignmentType.LEFT,spacing:{after:50,line:245},children:runs(String(value),header||!!data.active,small?19:21,header?blue:ink)}))});
 const border={style:BorderStyle.SINGLE,size:4,color:"D1DCE7"};
 function table(headers:string[],widths:number[],rows:Cell[][],small=false,splitRows=false){
  return new Table({width:{size:widths.reduce((a,b)=>a+b,0),type:WidthType.DXA},columnWidths:widths,layout:TableLayoutType.FIXED,borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},rows:[new TableRow({tableHeader:true,cantSplit:true,children:headers.map((value,i)=>cell({value,center:i>0&&widths[i]<2500},widths[i],true,small))}),...rows.map(row=>new TableRow({cantSplit:!splitRows,children:row.map((c,i)=>cell(c,widths[i],false,small))}))]});
 }
 const cover=[
  new Paragraph({heading:HeadingLevel.TITLE,alignment:AlignmentType.CENTER,keepNext:true,spacing:{after:300},children:[text("PLANIFICACIÓN DE LA ASIGNATURA",true,34,blue)]}),
  p(plan.input.subject,{center:true,bold:true,size:42,after:480,keepNext:true}),
  p("Curso: "+course,{center:true,size:28,after:190,keepNext:true}),
  p("Nombre del profesor: "+teacher,{center:true,size:28,after:190,keepNext:true}),
  p("Año escolar: "+plan.input.year,{center:true,size:28,after:430,keepNext:true}),
  p("EducAntay",{center:true,bold:true,color:blue,size:26,after:0})
 ];
 const children:(WordParagraph|WordTable)[]=[];
 // 1. Weekly chronology. Use dates and hours from the saved plan, never inferred attendance.
 children.push(h("Cronograma anual"),p(course+" — "+plan.input.subject+" — "+plan.input.year,{color:muted,size:21}),field("Semanas de enseñanza",String(plan.teachingWeeks)),field("Horas pedagógicas de enseñanza",String(plan.teachingHours)),field("Horas pedagógicas de reserva",String(plan.reserveHours)),field("Total de horas pedagógicas",String(plan.totalHours)),p("Una hora pedagógica equivale a 45 minutos. El cronograma es una distribución prevista; no certifica ejecución ni logro de aprendizajes.",{color:muted,size:20,after:130,keepNext:true}));
 children.push(table(["Semana","Período","Unidad / actividad","OA previstos","Horas"],[1200,2000,5700,CONTENT_WIDTH-1200-2000-5700-1100,1100],plan.weeks.map(w=>[
  {value:String(w.number),center:true},{value:dateLabel(w.start)+" al "+dateLabel(w.end),center:true},
  {value:w.kind==="excluded"?"Sin clases":w.kind==="reserve"?"Reserva: reforzamiento, evaluación o contingencias":w.segments.map(s=>s.title+" ("+s.hours+" h)")},
  {value:w.kind==="teaching"?w.segments.map(s=>s.codes.join(", ")):"—"},{value:String(w.hours),center:true}
 ]),false,true));
 // Visual annual timeline: a native Word chart-like table, using the same month data and
 // color palette as the on-screen timeline. Merge only consecutive active months, so
 // interruptions are not represented as planned teaching. Nothing depends on screenshots or fonts.
 children.push(h("Vista visual del cronograma anual",1,true),p("Secuencia prevista de unidades de aprendizaje por mes. Las barras de colores indican los meses con horas pedagógicas asignadas; los espacios claros indican meses sin actividad de esa unidad.",{color:muted,size:20,after:180,keepNext:true}));
 const timelineUnitWidth=4000,timelineTotalWidth=1100;
 const timelineMonthWidth=Math.floor((CONTENT_WIDTH-timelineUnitWidth-timelineTotalWidth)/Math.max(1,months.length));
 const timelineWidths=[timelineUnitWidth,...months.map(()=>timelineMonthWidth),timelineTotalWidth+(CONTENT_WIDTH-timelineUnitWidth-timelineTotalWidth-timelineMonthWidth*months.length)];
 const palette=["11998E","2563EB","A78BFA","D89B69"];
 const timelineCell=(value:string,width:number,fill:string,span=1,header=false,center=false,bar=false)=>new TableCell({
  width:{size:width,type:WidthType.DXA},columnSpan:span>1?span:undefined,
  verticalAlign:VerticalAlignTable.CENTER,
  shading:{type:ShadingType.CLEAR,fill,color:"auto"},
  margins:{top:128,bottom:128,left:80,right:80},
  children:[new Paragraph({alignment:center?AlignmentType.CENTER:AlignmentType.LEFT,spacing:{after:0,line:245},children:[text(value,header,20,header?blue:ink)]})],
  ...(bar?{borders:{left:{style:BorderStyle.NONE,size:0,color:fill},right:{style:BorderStyle.NONE,size:0,color:fill}}}:{})
 });
 const visualUnits=units.filter(u=>u.hours>0);
 const timelineRows=visualUnits.map((u,i)=>{
  const cells=[timelineCell(u.title,timelineUnitWidth,"FFFFFF")];
  for(let j=0;j<months.length;){
   const active=monthHours(u.id,months[j])>0;
   let end=j+1;
   if(active)while(end<months.length&&monthHours(u.id,months[end])>0)end++;
   const span=end-j;
   cells.push(timelineCell("",timelineMonthWidth*span,active?palette[i%palette.length]:"F1F5F9",span,false,true,active));
   j=end;
  }
  cells.push(timelineCell(String(u.hours)+" h",timelineWidths[timelineWidths.length-1],"FFFFFF",1,false,true));
  return new TableRow({cantSplit:true,children:cells});
 });
 children.push(new Table({width:{size:CONTENT_WIDTH,type:WidthType.DXA},columnWidths:timelineWidths,layout:TableLayoutType.FIXED,
  borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:{style:BorderStyle.SINGLE,size:6,color:"FFFFFF"},insideVertical:{style:BorderStyle.SINGLE,size:3,color:"DCE4ED"}},
  rows:[new TableRow({tableHeader:true,cantSplit:true,children:["Unidad de aprendizaje",...months.map(m=>monthNames[Number(m.slice(5))-1]),"Total"].map((value,i)=>timelineCell(value,timelineWidths[i],"E6EDF4",1,true,i>0))}),...timelineRows]}));
 children.push(p("El total corresponde a las horas de enseñanza de cada unidad. La asignación mensual toma como referencia el inicio de cada semana; no representa un registro de avance real.",{color:muted,size:20,before:150,after:50}));
 // 2. Monthly Gantt uses native, fully editable shaded cells and exact hours.
 children.push(h("Diagrama Gantt",1,true),p("Distribución mensual de horas pedagógicas por unidad. Las celdas coloreadas representan actividad prevista. Cada semana se asigna al mes de su inicio.",{color:muted,size:20,after:140,keepNext:true}));
 const unitWidth=3550,totalWidth=1000,monthWidth=Math.floor((CONTENT_WIDTH-unitWidth-totalWidth)/Math.max(1,months.length));
 const ganttWidths=[unitWidth,...months.map(()=>monthWidth),totalWidth+(CONTENT_WIDTH-unitWidth-totalWidth-monthWidth*months.length)];
 const ganttRows:Cell[][]=units.map(u=>[{value:u.title},...months.map(m=>{const value=monthHours(u.id,m);return{value:value?String(value):"—",active:value>0,center:true}}),{value:String(u.hours),center:true}]);
 ganttRows.push([{value:"Total horas de enseñanza"},...months.map(m=>({value:String(units.reduce((sum,u)=>sum+monthHours(u.id,m),0)),center:true})),{value:String(plan.teachingHours),center:true}]);
 children.push(table(["Unidad de aprendizaje",...months.map(m=>monthNames[Number(m.slice(5))-1]),"Total"],ganttWidths,ganttRows,true));
 // 3. Curriculum allocation, with the actual unit ordering and full OA descriptions.
 children.push(h("Distribución anual",1,true),field("Asignatura",plan.input.subject),field("Curso",course),field("OA seleccionados",String(plan.objectiveCount)),field("Bloque preferente",(plan.input.sessionMinutes===45?"45":"90")+" minutos"));
 if(plan.unlinkedCount>0)children.push(p(plan.unlinkedCount+" OA sin unidad oficial vinculada; corresponden a una agrupación de trabajo.",{color:muted,size:20}));
 for(const [index,u] of units.entries()){
  const weeks=plan.weeks.filter(w=>w.segments.some(s=>s.unitId===u.id)).map(w=>w.number);
  children.push(h((index+1)+". "+u.title,2),p("Horas pedagógicas: "+u.hours+"; OA: "+u.objectives.length+(weeks.length?"; semanas "+weeks[0]+" a "+weeks[weeks.length-1]:""),{bold:true,after:100,keepNext:true}));
  if(!u.objectives.length)children.push(p("Sin OA vinculados en esta distribución."));
  for(const o of u.objectives){
   const note=u.manualObjectiveIds?.includes(o.id)?" (asociación docente)":"";
   children.push(field(o.code+note,o.text?.trim()||"Descripción curricular no disponible en el plan guardado."));
  }
 }
 if(plan.input.dua?.length)children.push(h("Principios DUA seleccionados",2),p(plan.input.dua.map(k=>duaLabels[k]||k).join("; ")));
 if(plan.input.notes?.trim())children.push(h("Observaciones pedagógicas",2),p(plan.input.notes));
 // 4. Detailed classes. Pending sessions are listed transparently, never populated with invented activities.
 children.push(h("Planificación anual clase a clase",1,true),p(ready.length+" de "+sessions.length+" planificaciones generadas; "+pending.length+" pendientes.",{bold:true,after:120}));
 if(pending.length){
  children.push(p("Las siguientes sesiones están previstas en el cronograma, pero aún no tienen planificación detallada generada con IA.",{color:muted,size:20,keepNext:true}));
  children.push(table(["Clase","Semana","Duración","Unidad / OA previstos","Estado"],[1200,1300,1600,CONTENT_WIDTH-1200-1300-1600-2000,2000],pending.map(s=>[{value:String(s.number),center:true},{value:String(s.week),center:true},{value:s.minutes+" min",center:true},{value:[unitTitle(s),sessionCodes(s)]},{value:"Pendiente",center:true}]),false,true));
 }
 for(const [index,session] of ready.entries()){
  const lesson:AnnualLesson=lessons[session.id];
  children.push(h("Clase "+session.number+": "+lesson.titulo,2,index>0||pending.length>0),p("Semana "+session.week+"; "+session.minutes+" minutos",{bold:true,keepNext:true}),field("Unidad",unitTitle(session)),field("OA",session.segments.flatMap(s=>s.objectives.map(o=>o.code+(o.text?" — "+o.text:""))).join("\n")),field("Objetivo de la clase",lesson.objetivoClase),field("Indicadores",lesson.indicadores.join("; ")));
  const moments=(["inicio","desarrollo","cierre"] as const).map(key=>{const m=lesson[key];return[{value:key.charAt(0).toUpperCase()+key.slice(1)+" ("+m.minutos+" min)"},{value:m.actividadesDocente},{value:m.actividadesEstudiantes}]});
  children.push(table(["Momento","Actividades del docente","Actividades de los estudiantes"],[2200,Math.floor((CONTENT_WIDTH-2200)/2),Math.ceil((CONTENT_WIDTH-2200)/2)],moments,false,true),field("Recursos",lesson.recursos.join("; ")),field("DUA",lesson.dua.join("; ")||"No solicitado"),field("Evaluación formativa",lesson.evaluacionFormativa),field("Evidencia",lesson.evidencia),field("Ticket de salida",lesson.ticketSalida));
 }
 const doc=new Document({creator:"EducAntay",title:"Planificación de la asignatura — "+plan.input.subject,description:"Planificación anual, cronograma visual, Gantt y clases",styles:{default:{document:{run:{font,size:22,color:ink},paragraph:{spacing:{after:100,line:265}}}}},sections:[
  {properties:{page:{size:{width:A4_WIDTH,height:A4_HEIGHT,orientation:PageOrientation.PORTRAIT},margin:{top:1440,bottom:1440,left:1440,right:1440}},verticalAlign:VerticalAlignSection.CENTER},children:cover},
  {properties:{type:SectionType.NEXT_PAGE,page:{size:{width:A4_WIDTH,height:A4_HEIGHT,orientation:PageOrientation.LANDSCAPE},margin:{top:MARGIN,bottom:MARGIN,left:MARGIN,right:MARGIN}},verticalAlign:VerticalAlignSection.TOP},footers:{default:new Footer({children:[new Paragraph({alignment:AlignmentType.CENTER,children:[text("EducAntay — Página ",false,18,muted),new TextRun({children:[PageNumber.CURRENT],font,size:18,color:muted})]})]})},children}
 ]});
 return Packer.toBlob(doc);
}
export async function downloadAnnualPlanningWord(plan:AnnualPlanWithLessons,teacherName:string){
 const blob=await createAnnualPlanningWord(plan,teacherName);
 const url=URL.createObjectURL(blob),link=document.createElement("a");
 link.href=url;link.download=("EducAntay_Planificacion_Anual_"+plan.input.subject+"_"+(plan.input.course||plan.input.level)+"_"+plan.input.year).replace(/[\\/:*?"<>|]+/g,"-").slice(0,140)+".docx";
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
