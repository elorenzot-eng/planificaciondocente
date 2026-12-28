import {instrumentSpec,instrumentUsesQuestions,instrumentCount,instrumentPrompt,normalizeAssessmentInstrument} from "../../../lib/assessment-instruments";
import {assessmentStudentInstructions} from "../../../lib/assessment-export-format";
import {assessmentTypeLabel} from "../../../lib/assessment-header";
import {balanceAssessmentChoices} from "../../../lib/assessment-choice-balance";
import {hcCatalogCourse,hcCatalogLevel,hcCatalogSubject} from "../../../lib/hc-catalog-scope";
import { NextResponse,after } from "next/server";
import type {Prisma} from "@prisma/client";
import {assessmentVisualSvg,safeRaster,visualModes,visualMatchesMode,normalizeAssessmentVisual,assessmentVisualInstruction,type VisualMode} from "../../../lib/assessment-visual";
import {parseDifficulty,difficultyCounts,difficultyMatches,difficultyBands,isWrittenAssessment} from "../../../lib/assessment-difficulty";
import { prisma } from "../../../lib/prisma";
import { generateEducationalImage } from "../../../lib/generate-educational-image";
import { getSession } from "../../../lib/auth";
import {reserveAiUse,releaseAiUse,checkAiEntitlement} from "../../../lib/ai-entitlement";

async function currentUser(){const s=await getSession();if(!s?.id)return null;const u=await prisma.user.findUnique({where:{id:String(s.id)},select:{id:true,name:true,role:true,accountType:true,active:true,organizationId:true,schoolId:true}});return u?.active?u:null}
function outputText(data:any){if(typeof data?.output_text==="string")return data.output_text;return (data?.output||[]).flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==="output_text").map((c:any)=>c.text).join("")}
export async function GET(req:Request){
 const u=await currentUser();if(!u)return NextResponse.json({error:"No autorizado"},{status:401});
 const params=req?new URL(req.url).searchParams:null;const jobId=params?.get("jobId");
 if(jobId){
  const job=await prisma.assessmentGenerationJob.findFirst({where:{id:jobId,userId:u.id}});
  if(!job)return NextResponse.json({error:"Solicitud de evaluación no encontrada."},{status:404});
  if(job.status==="RUNNING"&&Date.now()-job.createdAt.getTime()>7*60_000){
   await prisma.assessmentGenerationJob.updateMany({where:{id:jobId,userId:u.id,status:"RUNNING"},data:{status:"FAILED",error:"La generación se interrumpió. Puedes iniciar una nueva; no se descontó cupo."}});
   const latest=await prisma.assessmentGenerationJob.findFirst({where:{id:jobId,userId:u.id}});
   if(latest?.status!=="COMPLETED")return NextResponse.json({status:"FAILED",error:latest?.error||"La generación se interrumpió."});
   const assessment=await prisma.assessment.findFirst({where:{id:latest.assessmentId!,userId:u.id},include:{course:true,objectives:{include:{objective:true}},result:true}});
   return NextResponse.json({status:"COMPLETED",assessment,warning:latest.warning});
  }
  if(job.status==="COMPLETED"){
   const assessment=await prisma.assessment.findFirst({where:{id:job.assessmentId!,userId:u.id},include:{course:true,objectives:{include:{objective:true}},result:true}});
   if(!assessment)return NextResponse.json({status:"FAILED",error:"La evaluación guardada ya no está disponible."});
   return NextResponse.json({status:"COMPLETED",assessment,warning:job.warning});
  }
  return NextResponse.json({status:job.status,error:job.error});
 }
 const where:any={academicYear:{year:2027}};if(u.role==="DOCENTE"){if(!u.schoolId)return NextResponse.json({error:"Usuario docente sin establecimiento"},{status:403});where.schoolId=u.schoolId;if(u.accountType!=="INDIVIDUAL")where.teachingAssignments={some:{teacherId:u.id}}}else if(u.role==="DIRECTOR"||u.role==="UTP"){if(!u.schoolId)return NextResponse.json({error:"Usuario sin establecimiento"},{status:403});where.schoolId=u.schoolId}else if(u.role==="SOSTENEDOR"){if(!u.organizationId)return NextResponse.json({error:"Usuario sin organización"},{status:403});where.school={organizationId:u.organizationId}};
 const courses=await prisma.course.findMany({where,include:{teachingAssignments:{where:u.role==="DOCENTE"?{teacherId:u.id}:{},select:{subject:true,teacherId:true}},academicYear:true,school:{select:{name:true}}},orderBy:{name:"asc"}});
 const objectives=await prisma.learningObjective.findMany({include:{moduleLinks:{include:{module:true}}},orderBy:[{level:"asc"},{subject:"asc"},{code:"asc"}]}); const tpModules=await prisma.curriculumModule.findMany({where:{active:true},include:{objectives:{include:{objective:true}},units:{where:{active:true},include:{objectives:{include:{objective:true}}},orderBy:{number:"asc"}}},orderBy:[{specialty:"asc"},{level:"asc"},{code:"asc"}]});
 const assessmentScope:any=u.role==="DOCENTE"?{userId:u.id}:u.role==="SOSTENEDOR"?{course:{school:{organizationId:u.organizationId}}}:u.role==="DIRECTOR"||u.role==="UTP"?{course:{schoolId:u.schoolId}}:{};const assessments=params?.get("catalog")==="1"?[]:await prisma.assessment.findMany({where:assessmentScope,include:{course:true,objectives:{include:{objective:true}},result:true},orderBy:{createdAt:"desc"},take:10});
 return NextResponse.json({courses:courses.map(hcCatalogCourse),objectives,tpModules,assessments,aiReady:!!process.env.OPENAI_API_KEY,accountType:u.accountType,teacherName:u.role==="DOCENTE"?u.name:""});
}
export async function POST(req:Request){
 const u=await currentUser();if(!u)return NextResponse.json({error:"No autorizado"},{status:401});if(!process.env.OPENAI_API_KEY)return NextResponse.json({error:"OPENAI_API_KEY no configurada"},{status:503});
 const b=await req.json();
 if(b.jobId!==undefined){
  const jobId=String(b.jobId);
  if(!/^[a-zA-Z0-9-]{20,80}$/.test(jobId))return NextResponse.json({error:"Identificador de solicitud inválido."},{status:400});
  const existing=await prisma.assessmentGenerationJob.findUnique({where:{id:jobId}});
  if(existing)return existing.userId===u.id?NextResponse.json({jobId,status:existing.status},{status:202}):NextResponse.json({error:"Solicitud no autorizada."},{status:403});
  const entitlement=await checkAiEntitlement(u.id);
  if(!entitlement.ok)return NextResponse.json({error:entitlement.error},{status:402});
  const created=await prisma.assessmentGenerationJob.createMany({data:[{id:jobId,userId:u.id}],skipDuplicates:true});
  if(created.count===1){
   after(async()=>{
    try{
     const response=await generateAssessment(u,b,jobId);
     if(response.status!==201){const data=await response.json();await prisma.assessmentGenerationJob.updateMany({where:{id:jobId,userId:u.id,status:"RUNNING"},data:{status:"FAILED",error:String(data.error||"No se pudo generar la evaluación.")}})}
    }catch(error){console.error("[ai-assessment] job_failed",error);await prisma.assessmentGenerationJob.updateMany({where:{id:jobId,userId:u.id,status:"RUNNING"},data:{status:"FAILED",error:"La generación se interrumpió. Puedes intentarlo nuevamente."}}).catch(()=>{})}
   });
  }else{
   const concurrent=await prisma.assessmentGenerationJob.findUnique({where:{id:jobId}});
   if(concurrent?.userId!==u.id)return NextResponse.json({error:"Solicitud no autorizada."},{status:403});
  }
  return NextResponse.json({jobId,status:"RUNNING"},{status:202});
 }
 return generateAssessment(u,b);
}
async function generateAssessment(u:NonNullable<Awaited<ReturnType<typeof currentUser>>>,b:any,jobId?:string){
 const course=await prisma.course.findUnique({where:{id:String(b.courseId||"")},include:{teachingAssignments:true,school:true,academicYear:true}});if(!course)return NextResponse.json({error:"Curso no encontrado"},{status:404});
 if(u.role==="SOSTENEDOR"&&course.school.organizationId!==u.organizationId)return NextResponse.json({error:"Curso no autorizado"},{status:403});if(u.accountType!=="INDIVIDUAL"&&(u.role==="DIRECTOR"||u.role==="UTP"||u.role==="DOCENTE")&&(!u.schoolId||course.schoolId!==u.schoolId))return NextResponse.json({error:"Curso no autorizado"},{status:403});if(u.accountType==="INDIVIDUAL"&&course.schoolId!==u.schoolId)return NextResponse.json({error:"Curso personal no autorizado"},{status:403});
 const catalogLevel=hcCatalogLevel(course.level,course.track);const subject=hcCatalogSubject(catalogLevel,String(b.subject||"").trim());const moduleId=String(b.moduleId||"").trim();if(u.role==="DOCENTE"&&u.accountType!=="INDIVIDUAL"&&!course.teachingAssignments.some(a=>a.teacherId===u.id&&(hcCatalogSubject(catalogLevel,a.subject)===subject||!!moduleId)))return NextResponse.json({error:"No tienes esta asignación docente"},{status:403});
 const ids=Array.isArray(b.objectiveIds)?b.objectiveIds.map(String):[];const objectives=moduleId?await prisma.learningObjective.findMany({where:{id:{in:ids},moduleLinks:{some:{moduleId,module:{active:true}}}}}):await prisma.learningObjective.findMany({where:{id:{in:ids},level:catalogLevel,subject}});if(!objectives.length)return NextResponse.json({error:"Selecciona al menos un OA oficial"},{status:400});if(moduleId){const module=await prisma.curriculumModule.findFirst({where:{id:moduleId,active:true}});if(!module)return NextResponse.json({error:"Módulo TP oficial no encontrado"},{status:400});}
 const type=String(b.type||"SUMMATIVE");if(!["DIAGNOSTIC","FORMATIVE","SUMMATIVE"].includes(type))return NextResponse.json({error:"Tipo de evaluación no válido"},{status:400});
 const header={schoolName:String(b.header?.schoolName||"").trim()||(u.accountType==="INDIVIDUAL"?"":course.school.name),department:String(b.header?.department||"").trim(),schoolYear:String(b.header?.schoolYear||"").trim()||String(course.academicYear.year),assessmentLabel:String(b.header?.assessmentLabel||"").trim()||assessmentTypeLabel(type),teacherName:String(b.header?.teacherName||"").trim()||(u.role==="DOCENTE"?u.name:""),asignatura:subject,curso:course.name,tipo:type};const instrument=String(b.instrument||"Prueba mixta");const spec=instrumentSpec(instrument);
 if(!spec)return NextResponse.json({error:"Instrumento de evaluación no válido."},{status:400});
 const questionBased=instrumentUsesQuestions(instrument);
 if(spec.kind==="anecdote"&&type==="SUMMATIVE")return NextResponse.json({error:"El registro anecdótico es cualitativo. Selecciona evaluación formativa o diagnóstica."},{status:400});
 const generationMode=questionBased&&instrument!=="Ticket de salida"&&b.generationMode==="TEACHER"?"TEACHER":"AI";
 const itemComposition=Array.isArray(b.itemComposition)?b.itemComposition.filter((x:any)=>String(x.type||"").trim()&&Number.isInteger(Number(x.count))&&Number(x.count)>0).map((x:any)=>({type:String(x.type),count:Math.min(60,Number(x.count))})):[];const questions=instrumentCount(instrument,b.questions);
 if(generationMode==="TEACHER"&&itemComposition.reduce((a:number,r:any)=>a+r.count,0)!==questions)return NextResponse.json({error:"La composición de ítems debe sumar exactamente la cantidad solicitada."},{status:400});
 const duration=String(b.duration||"60 minutos");const instructions=String(b.instructions||"");const totalScore=type==="SUMMATIVE"?Math.round(Math.max(1,Math.min(10000,Number(b.totalScore)||questions))*100)/100:undefined;const difficulty=type==="SUMMATIVE"?Math.max(1,Math.min(100,Number(b.difficulty)||60)):undefined;let itemScores=questionBased&&type==="SUMMATIVE"&&Array.isArray(b.itemScores)?b.itemScores.map((x:any)=>Math.max(0,Number(x)||0)).slice(0,questions):[];if(type==="SUMMATIVE"&&itemScores.length===questions&&Math.abs(itemScores.reduce((a:number,v:number)=>a+v,0)-(totalScore||0))>0.001){const base=Number(((totalScore||questions)/questions).toFixed(2));itemScores=Array(questions).fill(base);const delta=Number(((totalScore||0)-itemScores.reduce((a:number,v:number)=>a+v,0)).toFixed(2));itemScores[questions-1]=Number((itemScores[questions-1]+delta).toFixed(2));}const passingScore=type==="SUMMATIVE"?Number(((totalScore||0)*(difficulty||0)/100).toFixed(2)):undefined;
 const difficultyConfig=b.difficultyLevel===undefined&&b.difficultyDistribution===undefined?null:parseDifficulty(b.difficultyLevel,b.difficultyDistribution);if(!difficultyConfig&&(b.difficultyLevel!==undefined||b.difficultyDistribution!==undefined))return NextResponse.json({error:"Grado de dificultad inválido: los porcentajes deben ser enteros entre 0 y 100 y sumar 100%."},{status:400});const targetCounts=difficultyConfig&&isWrittenAssessment(instrument)?difficultyCounts(difficultyConfig.porcentajes,questions):null;
 const complexityText=difficultyConfig?`DIFICULTAD PEDAGÓGICA (independiente de la exigencia de aprobación): ${difficultyConfig.nivel}; distribución solicitada ${difficultyBands.map(k=>k+" "+difficultyConfig.porcentajes[k]+"%").join(", ")}. Baja: recuperación y comprensión directa; Media: aplicación, relación e interpretación; Alta: análisis, resolución de problemas, justificación y transferencia. Ajusta la complejidad al nivel escolar y OA, no a lenguaje innecesariamente difícil. ${targetCounts?`Para los ${questions} ítems genera EXACTAMENTE ${difficultyBands.map(k=>targetCounts[k]+" de dificultad "+k).join(", ")}. Asigna esas cantidades en orden: primero Baja, luego Media, luego Alta, sin alterar el número de preguntas. Cada ítem debe incluir dificultad con uno de los valores exactos Baja, Media o Alta. Comprueba las cantidades antes de responder.`:"Para instrumentos no escritos usa estos porcentajes como orientación pedagógica de las tareas o desempeños, conservando su estructura propia; no confundas dificultad con niveles de logro."} No reveles las etiquetas en los enunciados ni las instrucciones del estudiante; son metadatos docentes.`:"";
 const hasAdaptations=b.adaptationsRequired===true||b.adaptationsRequired==="YES";const adaptationsDescription=String(b.adaptationsDescription||"").trim();if(hasAdaptations&&!adaptationsDescription)return NextResponse.json({error:"Describe las adecuaciones requeridas para la evaluación PIE"},{status:400});const adaptationText=hasAdaptations?`ADECUACIONES DE EVALUACIÓN / PIE: SÍ. Aplica efectivamente estas adecuaciones en TODO el instrumento: ${adaptationsDescription}. Mantén los mismos OA y el foco de aprendizaje; adapta acceso, presentación, extensión, complejidad lingüística, tiempo, modalidad de respuesta o apoyos únicamente según lo solicitado. No disminuyas arbitrariamente el objetivo curricular. Incluye en el JSON un objeto adecuaciones con requerido true, descripcion y aplicacionesRealizadas (array).`:`ADECUACIONES DE EVALUACIÓN / PIE: NO. Incluye en el JSON adecuaciones con requerido false, descripcion "" y aplicacionesRealizadas [].`;const instrumentInstruction=instrumentPrompt(instrument,questions);
 const compositionText=questionBased?(generationMode==="TEACHER"?`ESTRUCTURA OBLIGATORIA DEL DOCENTE: ${itemComposition.map((x:any)=>`${x.count} ítems de ${x.type}`).join("; ")}. Debes respetar exactamente esta composición y producir exactamente ${questions} ítems.`:`La IA puede proponer la combinación de ítems, pero debe producir exactamente ${questions} ítems.`):"Respeta la estructura y cantidad de filas del instrumento; no agregues preguntas.";
 const scoreText=type==="SUMMATIVE"?`CONFIGURACIÓN SUMATIVA OBLIGATORIA: puntaje total ${totalScore}; exigencia ${difficulty}%; puntaje mínimo de aprobación ${passingScore}; ${questionBased?(itemScores.length===questions?`puntajes exactos por ítem en orden: ${itemScores.join(", ")}`:"distribuye los puntajes de modo que sumen exactamente el puntaje total"):"la plataforma asignará puntajes a criterios o evidencias sin crear ítems artificiales"}.`:"No inventes una calificación ni resultados de estudiantes.";
 const requestedImages=questionBased&&b.includeImages!==false;let includeImages=requestedImages;
 const visualMode:VisualMode=b.visualMode===undefined?"auto":b.visualMode;
 const maxVisuals=b.maxVisuals===undefined?4:b.maxVisuals;
 if(!visualModes.includes(visualMode)||!Number.isInteger(maxVisuals)||maxVisuals<1||maxVisuals>4)return NextResponse.json({error:"Configuración visual inválida (selecciona entre 1 y 4 recursos)."}, {status:400});
 const prompt=(withImages:boolean)=>`Genera una evaluación escolar chilena en español. Curso: ${course.name}. Asignatura: ${subject}. Tipo: ${type}. Instrumento: ${instrument}. ${instrumentInstruction} ${compositionText} ${scoreText} ${adaptationText} ${complexityText} Duración: ${duration}. Referencias curriculares MINEDUC seleccionadas: ${objectives.map(o=>o.code+": "+o.text).join(" | ")}. Úsalas para crear una evaluación original y alineada curricularmente. No inventes códigos OA ni atribuyas a MINEDUC textos generados por la IA. Indicaciones del docente: ${instructions||"ninguna"}. Datos de encabezado definidos por el docente: colegio "${header.schoolName||"sin especificar"}"; departamento "${header.department||"sin especificar"}"; año escolar "${header.schoolYear}"; rótulo "${header.assessmentLabel}"; profesor(a) "${header.teacherName||"sin especificar"}".  ${questionBased?"Para selección múltiple, proporciona alternativas independientes sin letras ni prefijos, una sola correcta e identifica respuestaCorrecta con el texto exacto de la alternativa. No uses todas/ninguna de las anteriores ni referencias a posiciones. En pautaCorreccion entrega un objeto por ítem con numero, respuestaCorrecta, puntaje, justificacion o criterios de corrección. En ítems de verdadero/falso incluye las opciones Verdadero y Falso; para respuesta abierta incluye respuesta esperada, y criterios en la pauta.":"La matriz o ficha es el instrumento principal. No incluyas respuestas de estudiantes, resultados observados ni alternativas de selección múltiple."} No incluyas claves de respuesta en instrucciones, observaciones ni otros campos. El campo instrucciones debe ser exclusivamente un array de strings de texto plano dirigidos al estudiante, un string por indicación. No anides encabezados, datos administrativos, indicaciones para docentes ni código JSON dentro de ese campo. Devuelve SOLO JSON válido con: titulo, instrucciones, puntajeTotal, instrumento, criterios, escala, ${questionBased?"tablaEspecificaciones (array de objetos con oa, habilidad, items, puntaje)":"tablaEspecificaciones:[]"}, ${questionBased?`items (array de objetos con numero,tipo,enunciado,alternativas array,respuestaCorrecta,puntaje,oa${targetCounts?",dificultad":""}), pautaCorreccion`:"items:[], pautaCorreccion:[], y la estructura específica solicitada arriba con todos sus campos"}, ${questionBased?"nivelesLogro (array de objetos con nivel,desde,hasta,descripcion)":"nivelesLogro:[]"}, objetivoEvaluacion (texto breve en lenguaje para estudiantes), contenidosEvaluar (array de contenidos o habilidades sin respuestas ni pistas de solución), configuracionSumativa (objeto con puntajeTotal,porcentajeExigencia,puntajeAprobacion), observaciones. ${assessmentVisualInstruction(withImages,visualMode,Math.min(maxVisuals,questions))} Asegura trazabilidad OA y respeta todos los parámetros definidos por el docente.`;
 const entitlement=jobId?{ok:true,reserved:false,error:undefined}:await reserveAiUse(u.id);if(!entitlement.ok)return NextResponse.json({error:entitlement.error},{status:402});let generationSucceeded=false;
 try{
 let generated:any=null;
 let warning="";
 let correction="";
 let lastFailure="La IA no pudo generar una evaluación válida.";
 // One automatic retry within the same reserved generation. Never save a question with a missing required image.
 for(let attempt=0;attempt<2;attempt++){
  let ai:Response;try{ai=await fetch("https://api.openai.com/v1/responses",{method:"POST",signal:AbortSignal.timeout(120000),headers:{"Authorization":`Bearer ${process.env.OPENAI_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-5.6-terra",input:prompt(includeImages)+correction,reasoning:{effort:"low"}})});}catch(e){lastFailure="El servicio de IA no respondió a tiempo.";console.warn("[ai-assessment] provider_timeout",attempt+1);continue}
  const raw=await ai.json().catch(()=>null);
  if(!ai.ok){console.warn("[ai-assessment] provider_error",ai.status);lastFailure="El servicio de IA no pudo completar el instrumento.";if(ai.status===408||ai.status===429||ai.status>=500)continue;return NextResponse.json({error:lastFailure+" No se descontará tu cupo."},{status:502})}
  let candidate:any=null;
  try{candidate=JSON.parse(outputText(raw).trim().replace(/^\`\`\`json\s*/i,"").replace(/\`\`\`$/,"").trim())}catch{}
  if(!candidate||typeof candidate!=="object"||Array.isArray(candidate)){
   lastFailure="La IA respondió en un formato no válido.";correction=" CORRECCIÓN: vuelve a generar el instrumento completo como un único objeto JSON válido, sin bloques Markdown.";console.warn("[ai-assessment] invalid_json",attempt+1);continue;
  }
  candidate.instrucciones=assessmentStudentInstructions(candidate);
  if(!Array.isArray(candidate.items))candidate.items=candidate.items?[candidate.items]:[];
  for(const key of ["tablaEspecificaciones","nivelesLogro","pautaCorreccion"])if(!Array.isArray(candidate[key]))candidate[key]=candidate[key]?[candidate[key]]:[];
  const normalized=normalizeAssessmentInstrument(candidate,{instrument,count:questions,codes:objectives.map(o=>o.code),total:totalScore,itemScores,composition:generationMode==="TEACHER"?itemComposition:undefined});
  if(!normalized.ok){lastFailure="La IA no generó correctamente "+instrument+": "+normalized.reason;correction=" CORRECCIÓN: "+normalized.reason+" Regenera el instrumento completo respetando su estructura específica, cantidad de filas y OA. No incluyas campos de otros instrumentos.";console.warn("[ai-assessment] instrument_validation",instrument,attempt+1,normalized.reason);continue}
  if(targetCounts){
   for(const item of candidate.items){if(item&&typeof item==="object"&&typeof item.dificultad==="string"){const normalized=difficultyBands.find(k=>k.toLowerCase()===item.dificultad.trim().toLowerCase());if(normalized)item.dificultad=normalized}}
   if(!difficultyMatches(candidate.items,targetCounts)){lastFailure="La IA no respetó la distribución solicitada.";correction=" CORRECCIÓN: genera nuevamente el instrumento y verifica cada etiqueta de dificultad y la cantidad exacta antes de responder.";console.warn("[ai-assessment] difficulty_mismatch",attempt+1);continue}
  }
  if(difficultyConfig)candidate.configuracionDificultad={...difficultyConfig,...(targetCounts?{cantidades:targetCounts}:{})};else delete candidate.configuracionDificultad;
  const balanced=questionBased?balanceAssessmentChoices(candidate):{ok:true as const};
  if(!balanced.ok){lastFailure="La IA no identificó de forma inequívoca las alternativas correctas.";correction=" CORRECCIÓN: regenera el instrumento completo. Cada ítem de selección múltiple debe tener alternativas independientes, distintas y una única respuestaCorrecta con el texto exacto de una alternativa; no emplees referencias a letras o posiciones. Entrega pautaCorreccion identificada por número de ítem, conservando criterios de desarrollo, OA, dificultad y puntajes.";console.warn("[ai-assessment] choice_validation",attempt+1,balanced.reason);continue;}
  const normal=candidate.items.every((item:any)=>normalizeAssessmentVisual(item,visualMode));
  const visualItems=candidate.items.filter((item:any)=>item&&((item.visual!==undefined&&item.visual!==null)||String(item.ilustracionPrompt||"").trim()));
  for(const item of candidate.items){if(item&&typeof item==="object"){delete item.ilustracion;delete item.visualSource;}}
  const validVisuals=normal&&visualItems.every((item:any)=>item.visual?!!assessmentVisualSvg(item.visual)&&visualMatchesMode(item.visual,visualMode):typeof item.ilustracionPrompt==="string"&&(visualMode==="auto"||visualMode==="ilustracion")&&item.ilustracionPrompt.length<=1200);
  const tooMany=visualItems.length>(includeImages?Math.min(maxVisuals,questions):0);
  if(!validVisuals||tooMany){
   lastFailure="La IA produjo un recurso visual incompatible o excedió el máximo permitido.";console.warn("[ai-assessment] visual_validation",attempt+1,{mode:visualMode,count:visualItems.length,tooMany});
   if(includeImages){includeImages=false;warning="No fue posible validar los recursos visuales generados. La evaluación se regeneró sin imágenes y puedes añadir las tuyas por ítem.";}
   correction=" CORRECCIÓN: genera el instrumento completo nuevamente, sin imágenes ni referencias a recursos visuales ausentes; incorpora toda la información necesaria dentro de cada enunciado. Conserva OA, dificultad, cantidad y puntajes.";continue;
  }
  const rendered=await Promise.all(visualItems.map(async(item:any)=>{
   if(item.visual)return true;
   const image=await generateEducationalImage(`Evaluación escolar. Curso ${course.level}. Asignatura ${subject}. ${item.ilustracionPrompt.trim()}. Ilustración original, sin cifras, mapas geográficos ni medidas exactas. No revelar la respuesta correcta.`,45000);
   if(!safeRaster(image))return false;item.ilustracion=image;item.visualSource="IA";return true;
  }));
  if(rendered.some(ok=>!ok)){
   lastFailure="No se pudo generar una imagen necesaria para responder.";console.warn("[ai-assessment] visual_render_failed",attempt+1);
   includeImages=false;warning="El servicio de imágenes no respondió correctamente. La evaluación se regeneró sin imágenes y puedes añadir las tuyas por ítem.";
   correction=" CORRECCIÓN: genera nuevamente el instrumento completo sin imágenes, con todos los datos necesarios en el enunciado. Conserva OA, dificultad, cantidad y puntajes.";continue;
  }
  for(const item of visualItems){if(item.visual)item.visualSource="DATOS";delete item.ilustracionPrompt;}
  if(requestedImages&&includeImages&&visualItems.length===0)warning="La IA no incorporó recursos visuales pertinentes. Puedes cargar imágenes propias por ítem.";
  candidate.configuracionVisual={incluyeImagenes:requestedImages,modo:visualMode,maximo:maxVisuals,recursosGenerados:visualItems.length,...(warning?{aviso:warning}:{})};
  generated=candidate;break;
 }
 if(!generated)return NextResponse.json({error:lastFailure+" No se descontará tu cupo."},{status:502});
 // Store the actual selected configuration rather than letting the model invent an approval threshold.
 if(type==="SUMMATIVE")generated.configuracionSumativa={puntajeTotal:totalScore,porcentajeExigencia:difficulty,puntajeAprobacion:passingScore};
 else delete generated.configuracionSumativa;
 const save=(db:Prisma.TransactionClient)=>db.assessment.create({data:{title:String(generated.titulo||`Evaluación ${subject} · ${course.name}`),type:type as any,track:course.track,content:{...generated,encabezado:header,sourcePlanningId:b.sourcePlanningId?String(b.sourcePlanningId):null},userId:u.id,courseId:course.id,academicYearId:course.academicYearId,objectives:{create:objectives.map(o=>({objectiveId:o.id}))}},include:{course:true,objectives:{include:{objective:true}},result:true}});
 const assessment=jobId?await prisma.$transaction(async tx=>{
  const job=await tx.assessmentGenerationJob.updateMany({where:{id:jobId,userId:u.id,status:"RUNNING"},data:{status:"COMPLETED",warning:warning||null}});
  if(job.count!==1)throw Error("Assessment job no longer active");
  const charge=await reserveAiUse(u.id,tx);if(!charge.ok)throw Error(charge.error||"Sin cupo IA disponible");
  const saved=await save(tx);await tx.assessmentGenerationJob.update({where:{id:jobId},data:{assessmentId:saved.id}});return saved;
 }):await save(prisma);generationSucceeded=true;console.info("[ai-assessment] generation_completed",instrument,{count:questions,mode:jobId?"background":"direct"});return NextResponse.json({assessment,...(warning?{warning}:{})},{status:201});}catch(e){console.error("[ai-assessment] unexpected generation error",e);return NextResponse.json({error:"Ocurrió un error inesperado al generar la evaluación. Tu cupo IA no será descontado."},{status:500})}finally{if(entitlement.reserved&&!generationSucceeded)await releaseAiUse(u.id)}
}
export async function PATCH(req:Request){
 const u=await currentUser();if(!u)return NextResponse.json({error:"No autorizado"},{status:401});
 const b=await req.json();const assessment=await prisma.assessment.findUnique({where:{id:String(b.id||"")},include:{course:true}});
 if(!assessment)return NextResponse.json({error:"Evaluación no encontrada"},{status:404});
 if(u.role==="DOCENTE"&&assessment.userId!==u.id)return NextResponse.json({error:"No autorizado"},{status:403});
 if(u.role==="SOSTENEDOR"){const school=await prisma.school.findUnique({where:{id:assessment.course.schoolId},select:{organizationId:true}});if(school?.organizationId!==u.organizationId)return NextResponse.json({error:"No autorizado"},{status:403})}else if(u.accountType!=="INDIVIDUAL"&&u.role!=="SUPERADMIN"&&(!u.schoolId||assessment.course.schoolId!==u.schoolId))return NextResponse.json({error:"No autorizado"},{status:403});else if(u.accountType==="INDIVIDUAL"&&assessment.userId!==u.id)return NextResponse.json({error:"No autorizado"},{status:403});
 if(!b.content||typeof b.content!=="object")return NextResponse.json({error:"Contenido no válido"},{status:400});
 if(Array.isArray(b.content.items)&&b.content.items.some((item:any)=>item?.visualSource==="DOCENTE"&&!safeRaster(item.ilustracion)))return NextResponse.json({error:"Imagen docente inválida. Usa PNG, JPG o WebP."},{status:400});
 const updated=await prisma.assessment.update({where:{id:assessment.id},data:{title:String(b.title||assessment.title),content:b.content}});
 return NextResponse.json({assessment:updated});
}