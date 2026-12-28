import {assessmentInstrumentSections} from "./assessment-instruments";
import * as d from "docx";
import sharp from "sharp";
import {assessmentHeader,assessmentContext} from "./assessment-header";
import {assessmentAnswer,assessmentOption,assessmentStudentInstructions,assessmentText as text} from "./assessment-export-format";
import {assessmentVisualSource} from "./assessment-visual";
import {difficultySummary,difficultyBands} from "./assessment-difficulty";

export const ASSESSMENT_WORD_FORMAT = "2026-12-28-v5";
export const ASSESSMENT_WORD_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export function assessmentWordFilename(teacher:boolean) {
 return "EducAntay_Evaluacion_Formato_v5_"+(teacher?"Pauta_Docente":"Estudiante")+".docx";
}

async function visualPng(item:any) {
 const src=assessmentVisualSource(item);
 if(!src)return null;
 const split=src.indexOf(",");
 const isSvg=src.startsWith("data:image/svg+xml");
 const bytes=isSvg?Buffer.from(decodeURIComponent(src.slice(split+1))):Buffer.from(src.slice(split+1),"base64");
 const result=await sharp(bytes,{limitInputPixels:20_000_000,...(isSvg?{density:144}:{})}).resize({width:isSvg?1440:1000,height:isSvg?1000:640,fit:"inside",withoutEnlargement:true}).flatten({background:"#ffffff"}).png().toBuffer({resolveWithObject:true});
 const scale=Math.min(1,(isSvg?590:500)/result.info.width,(isSvg?410:320)/result.info.height);
 return {bytes:result.data,width:Math.max(1,Math.round(result.info.width*scale)),height:Math.max(1,Math.round(result.info.height*scale))};
}

/** A single server-side generator for all saved and newly generated evaluations. */
export async function buildAssessmentWord(assessment:any,showAnswers:boolean) {
 const p=assessment?.content;
 if(!p||typeof p!=="object")throw Error("Evaluación sin contenido");
 const subject=assessment?.subject||p?.encabezado?.asignatura||p?.asignatura||p?.subject||p?.datosGenerales?.asignatura||assessment?.objectives?.find((o:any)=>o.objective?.subject)?.objective?.subject||"";
 const context=assessmentContext(assessment,subject);
 const h=assessmentHeader(p,context);
 const fields=Object.fromEntries(h.rows.flat().map(f=>[f.label,f.value]));
 const children:(d.Paragraph|d.Table)[]=[];
 const paragraph=(value:any,opts:{bold?:boolean;size?:number;center?:boolean;before?:number;after?:number;keepNext?:boolean;color?:string}={})=>new d.Paragraph({
   children:[new d.TextRun({text:text(value),font:"Arial",size:opts.size??22,bold:opts.bold??false,color:opts.color??"000000"})],
   alignment:opts.center?d.AlignmentType.CENTER:d.AlignmentType.LEFT,
   spacing:{before:opts.before??0,after:opts.after??95,line:275},
   keepNext:opts.keepNext??false,
 });
 const add=(v:any,opts:Parameters<typeof paragraph>[1]={})=>children.push(paragraph(v,opts));
 const title=(v:string)=>add(v,{bold:true,size:28,before:180,after:70,keepNext:true});
 const list=(v:any)=>{if(Array.isArray(v)){for(const item of v)add(text(item))}else if(v!=null&&text(v).trim())add(v);else add("__________________________________________________________________");};
 const center=(v:string,size:number,bold=false,color="000000")=>add(v,{size,bold,color,center:true,after:70,keepNext:true});
 center(h.school||"Establecimiento: __________________________________",36,true,"2E74B5");
 center((showAnswers?"PAUTA DE CORRECCIÓN · ":"")+h.title,32,true);
 center("Asignatura: "+(fields.Asignatura||"_________________________"),32);
 center("Profesor(a): "+(fields["Nombre docente"]||"_________________________"),32);
 if(h.department||h.year)center([h.department,h.year&&"Año escolar "+h.year].filter(Boolean).join(" · "),22);
 const border={style:d.BorderStyle.NONE,size:0,color:"FFFFFF"};
 const table=(cells:{label:string;value:string;blank:string;width:number}[])=>new d.Table({
  width:{size:10106,type:d.WidthType.DXA},columnWidths:cells.map(c=>c.width),layout:d.TableLayoutType.FIXED,
  borders:{top:border,bottom:border,left:border,right:border,insideHorizontal:border,insideVertical:border},
  rows:[new d.TableRow({cantSplit:true,children:cells.map(c=>new d.TableCell({
    width:{size:c.width,type:d.WidthType.DXA},margins:{top:80,bottom:80,left:0,right:70},
    children:[new d.Paragraph({children:[new d.TextRun({text:c.label+": ",font:"Arial",size:22,bold:true}),new d.TextRun({text:c.value||c.blank,font:"Arial",size:22})],spacing:{after:0}})]
  }))})],
 });
 children.push(table([
  {label:"Nombre alumno(a)",value:"",blank:"____________________",width:5100},
  {label:"Curso",value:fields.Curso,blank:"________",width:2500},
  {label:"Fecha",value:"",blank:"________",width:2506},
 ]));
 children.push(table([
  {label:"Puntaje Total",value:fields["Puntaje total"],blank:"______",width:2700},
  {label:"Puntaje de Corte",value:fields["Puntaje de corte"],blank:"______",width:2700},
  {label:"Puntaje Obtenido",value:"",blank:"______",width:3000},
  {label:"Nota",value:"",blank:"_____",width:1706},
 ]));
 add("Exigencia: "+(fields.Exigencia||"________"),{size:22,after:120});
 title("1.- Objetivo de la Evaluación");
 if(p.objetivoEvaluacion)list(p.objetivoEvaluacion);
 if(context.objectives?.length)for(const oa of context.objectives)add([oa.code,oa.text].filter(Boolean).join(" · "));
 else if(!p.objetivoEvaluacion)list(null);
 title("2.- Contenidos a evaluar");list(p.contenidosEvaluar??p.contenidos);
 title("3.- Criterios e indicadores de la evaluación");
 if(Array.isArray(p.criterios)&&p.criterios.length)p.criterios.forEach((c:any,i:number)=>add((i+1)+". "+text(c?.criterio??c?.indicador??c?.descripcion??c)+(c?.oa?" · OA: "+text(c.oa):"")));else list(p.criterios);
 title("4.- Instrucciones:");const instructions=assessmentStudentInstructions(p);list(instructions.length?instructions:null);
 if(Array.isArray(p.escala)&&p.escala.length){title("Escala");list(p.escala)}
 const items=Array.isArray(p.items)?p.items:[];
 if(items.length){title("Ítems");for(const [i,x] of items.entries()){
   add(text(x.numero??i+1)+". "+text(x.enunciado??x.pregunta??x.indicador)+(x.puntaje!=null?" ("+text(x.puntaje)+" pts.)":""),{bold:true,keepNext:true,before:100});
   const visual=await visualPng(x);
   if(visual)children.push(new d.Paragraph({children:[new d.ImageRun({type:"png",data:visual.bytes,transformation:{width:visual.width,height:visual.height}})],alignment:d.AlignmentType.CENTER,spacing:{after:95}}));
   const alternatives=Array.isArray(x.alternativas)?x.alternativas:[];
   alternatives.forEach((a:any,j:number)=>add(assessmentOption(a,j)));
   if(!alternatives.length)add("__________________________________________________________________");
 }}
 for(const section of assessmentInstrumentSections(p)){
   if(section.title==="Interpretación de resultados"&&section.fields?.length===1){add(section.title+": "+section.fields[0].value,{size:20,before:100,after:45});continue;}
   title(section.title);
   if(section.columns&&section.rows){
    const columns=section.columns,keyWidth=section.columns.length>=5?2700:3400;
    const widths=columns.map((_,i)=>i===0?keyWidth:Math.floor((10106-keyWidth)/(columns.length-1)));
    const cell=(value:string,i:number,header=false)=>new d.TableCell({
     width:{size:widths[i],type:d.WidthType.DXA},
     margins:{top:65,bottom:65,left:75,right:75},
     ...(header?{shading:{fill:"E8EEF4"}}:{}),
     children:value.split("\n").map(v=>paragraph(v,{size:20,bold:header||i===0,after:45}))
    });
    const rows=[new d.TableRow({tableHeader:true,cantSplit:true,children:columns.map((v,i)=>cell(v,i,true))}),
     ...section.rows.map(row=>new d.TableRow({cantSplit:true,children:row.map((v,i)=>cell(v,i))}))];
    children.push(new d.Table({rows,columnWidths:widths,width:{size:10106,type:d.WidthType.DXA},layout:d.TableLayoutType.FIXED}));
   }
   if(section.fields)for(const field of section.fields){add(field.label+":",{bold:true,keepNext:true});for(const line of field.value.split("\n"))add(line);}
 }
 if(showAnswers){
   const summary=difficultySummary(p.configuracionDificultad);
   if(summary){title("Grado de dificultad");add(summary);if(p.configuracionDificultad.cantidades)add("Ítems planificados: "+difficultyBands.map(k=>k+": "+p.configuracionDificultad.cantidades[k]).join(" · "))}
   if(items.length||(Array.isArray(p.pautaCorreccion)?p.pautaCorreccion.length:!!p.pautaCorreccion))title("Pauta de respuestas y corrección");
   items.forEach((x:any,i:number)=>add(text(x.numero??i+1)+". "+(assessmentAnswer(x)||"Respuesta abierta: revisar criterios de corrección")+(x.oa?" · OA: "+text(x.oa):"")+(p.configuracionDificultad&&x.dificultad?" · Dificultad: "+text(x.dificultad):"")));
   if(p.pautaCorreccion)list(p.pautaCorreccion);
 }
 const document=new d.Document({creator:"EducAntay",title:h.title,description:"Formato de evaluaciones EducAntay "+ASSESSMENT_WORD_FORMAT,styles:{default:{document:{run:{font:"Arial",size:22,color:"000000"}}}},sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:900,right:900,bottom:900,left:900}}},children}]});
 return d.Packer.toBuffer(document);
}
