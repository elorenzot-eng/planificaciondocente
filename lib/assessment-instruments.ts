/** One contract for the 14 instruments offered by Evaluaciones IA. */
export const assessmentInstruments = {
 "Prueba mixta": {kind:"questions",label:"Cantidad de ítems",min:1,max:60,initial:20},
 "Prueba de respuesta abierta": {kind:"questions",label:"Cantidad de preguntas",min:1,max:60,initial:10},
 "Prueba objetiva": {kind:"questions",label:"Cantidad de ítems",min:1,max:60,initial:20},
 "Ticket de salida": {kind:"questions",label:"Cantidad de consignas",min:2,max:4,initial:3},
 "Rúbrica": {kind:"rubric",label:"Cantidad de criterios",min:2,max:12,initial:4},
 "Mapa conceptual o mental": {kind:"rubric",label:"Cantidad de criterios de valoración",min:2,max:12,initial:4},
 "Lista de cotejo": {kind:"checklist",label:"Cantidad de indicadores",min:2,max:16,initial:6},
 "Escala de valoración": {kind:"scale",label:"Cantidad de indicadores",min:2,max:12,initial:5},
 "Pauta de observación": {kind:"observation",label:"Cantidad de indicadores",min:2,max:12,initial:5},
 "Cuaderno del estudiante": {kind:"notebook",label:"Cantidad de indicadores",min:2,max:12,initial:5},
 "Autoevaluación": {kind:"scale",label:"Cantidad de criterios",min:2,max:12,initial:5},
 "Coevaluación": {kind:"scale",label:"Cantidad de criterios",min:2,max:12,initial:5},
 "Portafolio": {kind:"portfolio",label:"Cantidad de evidencias",min:2,max:12,initial:4},
 "Registro anecdótico": {kind:"anecdote",label:"Ficha de observación",min:1,max:1,initial:1},
} as const;
export type InstrumentName=keyof typeof assessmentInstruments;
export const instrumentSpec=(name:string)=>Object.hasOwn(assessmentInstruments,name)?assessmentInstruments[name as InstrumentName]:null;
export const instrumentUsesQuestions=(name:string)=>instrumentSpec(name)?.kind==="questions";
export const instrumentCount=(name:string,value:unknown)=>{
 const spec=instrumentSpec(name);if(!spec)return 1;
 const n=Number(value);return Math.max(spec.min,Math.min(spec.max,Number.isFinite(n)&&n>0?Math.round(n):spec.initial));
};
const obj=(value:any):value is Record<string,any>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const str=(v:any):string=>typeof v==="string"?v.trim():typeof v==="number"&&Number.isFinite(v)?String(v):"";
const field=(v:any,...keys:string[]):string=>str(v)|| (obj(v)?keys.map(k=>str(v[k])).find(Boolean)||"":"");
const norm=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ").trim();
const list=(v:any):any[]=>Array.isArray(v)?v:[];
const texts=(v:any):string[]=>Array.isArray(v)?v.map(x=>field(x,"texto","descripcion","nombre","indicacion")).filter(Boolean):str(v)?[str(v)]:[];
const round=(n:number)=>Math.round(n*100)/100;
const nonempty=(v:any)=>typeof v==="string"&&v.trim().length>0;
const unique=(a:string[])=>new Set(a.map(norm)).size===a.length;
const score=(v:any):number|null=>v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
export function distributeAssessmentPoints(total:number,count:number):number[]{
 const cents=Math.round(total*100),base=Math.floor(cents/count),remainder=cents%count;
 return Array.from({length:count},(_,i)=>(base+(i<remainder?1:0))/100);
}
function oaFor(value:any,codes:string[]):string {
 if(!codes.length)return field(value,"codigo","code");
 const requested=Array.isArray(value)?value.map(x=>field(x,"codigo","code")):[field(value,"codigo","code")];
 const split=requested.flatMap(x=>x.split(/[,;|]+|\s+\/\s+/)).map(norm).filter(Boolean);
 if(!split.length&&codes.length===1)return codes[0];
 if(!split.length||split.some(c=>!codes.some(x=>norm(x)===c)))return "";
 return [...new Set(split.map(c=>codes.find(x=>norm(x)===c)!))].join(", ");
}
function levelNames(value:any,min:number,max:number):string[]|null{
 const names=list(value).map(x=>field(x,"nombre","nivel","etiqueta","categoria","descripcion"));
 return names.length>=min&&names.length<=max&&names.every(Boolean)&&unique(names)?names:null;
}
function descriptorsFor(value:any,levels:string[]):string[]|null{
 let rows:string[]=[];
 if(Array.isArray(value)){
  const named=value.every(x=>obj(x)&&field(x,"nivel","nombre","categoria"));
  if(named)rows=levels.map(level=>field(value.find(x=>norm(field(x,"nivel","nombre","categoria"))===norm(level)),"descriptor","descripcion","texto"));
  else rows=value.map(x=>field(x,"descriptor","descripcion","texto","criterio"));
 }else if(obj(value)){
  rows=levels.map((level,i)=>field(value[level]??value[Object.keys(value).find(k=>norm(k)===norm(level))||""]??value[String(i)],"descriptor","descripcion","texto"));
 }
 return rows.length===levels.length&&rows.every(Boolean)&&unique(rows)?rows:null;
}
function requireRows(value:any,count:number,codes:string[],name:string,levels?:string[]){
 if(!Array.isArray(value)||value.length!==count)throw Error("Se requieren exactamente "+count+" "+name+".");
 const rows=value.map((row:any)=>{
  const label=field(row,"criterio","indicador","descripcion","nombre","evidencia");
  const oa=oaFor(row?.oa??row?.objetivo??row?.codigoOA,codes);
  if(!label||!oa)throw Error("Cada "+name+" debe ser observable y vincularse con un OA seleccionado.");
  const desc=levels?descriptorsFor(row?.descriptores??row?.niveles??row?.descripciones,levels):null;
  if(levels&&!desc)throw Error("Cada criterio necesita un descriptor distinto y completo por nivel.");
  return {label,oa,descriptores:desc,evidenciaEsperada:field(row?.evidenciaEsperada??row?.evidencia,"texto","descripcion")};
 });
 if(!unique(rows.map(r=>r.label)))throw Error("Los indicadores o criterios no pueden repetirse.");
 return rows;
}
const scoreRow=(max:number,numLevels:number)=>({puntajeMaximo:max,puntajes:Array.from({length:numLevels},(_,i)=>round(max*(numLevels-1-i)/(numLevels-1)))});
export function instrumentPrompt(name:string,count:number):string{
 const kind=instrumentSpec(name)?.kind;
 if(kind==="questions"){
  const types=name==="Prueba objetiva"?"Solo selección múltiple, verdadero/falso, completación o términos pareados. Para pareados incluye ambas columnas en el enunciado sin revelar la correspondencia correcta.":name==="Prueba de respuesta abierta"?"Solo preguntas abiertas: respuesta breve, desarrollo, ensayo, resolución, análisis. No uses alternativas.":name==="Ticket de salida"?"Consignas muy breves sobre evidencia del aprendizaje, reflexión o dificultades; no generes una prueba extensa.":"Combina tipos de preguntas pertinentes; incluye las columnas o datos completos para responder.";
  return types+" Genera exactamente "+count+" ítems en items. Cada ítem necesita numero, tipo, enunciado, alternativas (array vacío si respuesta abierta), respuestaCorrecta (o respuesta esperada), puntaje, oa y pauta con criterios específicos.";
 }
 const common="INSTRUMENTO ESTRUCTURADO, NO ES UNA PRUEBA DE PREGUNTAS. Devuelve items:[], escala:[] y pautaCorreccion:[]; no generes preguntas ni alternativas ficticias. Usa OA reales seleccionados, un código exacto por fila; criterios observables, distintos y alineados al propósito. Incluye interpretacionResultados (texto sobre cómo aplicar/interpretar el instrumento, sin inventar resultados). ";
 const countText="Exactamente "+count+" ";
 switch(kind){
 case "rubric":return common+countText+"criterios. Devuelve rubricaMatriz:{niveles:[{nombre}],criterios:[{criterio,oa,descriptores:[texto por nivel]}]}. Cuatro niveles de mayor a menor logro, cuatro descriptores cualitativamente distintos por fila. No repitas descriptores genéricos. "+(name==="Mapa conceptual o mental"?"Incluye el campo de primer nivel actividad (consigna completa para elaborar el mapa, sin resolverlo) y criterios de jerarquía, relaciones, precisión y organización.":"La matriz rubricaMatriz es el contenido obligatorio. Si el docente indicó una tarea concreta, incluye el campo de primer nivel actividad como texto; de lo contrario actividad es opcional y puede quedar vacía. Una rúbrica autónoma es válida sin una consigna específica.");
 case "checklist":return common+countText+"indicadores. Devuelve listaCotejo:{categorias:[\"Sí\",\"No\"],indicadores:[{indicador,oa,evidenciaEsperada}]}. Solo respuesta dicotómica; no niveles intermedios.";
 case "scale":return common+countText+"indicadores. Devuelve escalaValoracion:{niveles:[nombres de mayor a menor logro],indicadores:[{indicador,oa,descriptores:[un texto distinto por nivel]}]}. Usa 3 o 4 niveles. "+(["Autoevaluación","Coevaluación"].includes(name)?"Incluye reflexion:[preguntas de reflexión o retroalimentación que responderá la persona evaluadora] y criterios en lenguaje accesible.":"");
 case "observation":case "notebook":return common+countText+"indicadores. Devuelve "+(kind==="observation"?"pautaObservacion":"pautaCuaderno")+":{escala:[nombres de mayor a menor logro],indicadores:[{indicador,oa,evidenciaEsperada}]}. Incluye 3 o 4 categorías claras y observaciones para completar.";
 case "portfolio":return common+countText+"evidencias. Devuelve portafolio:{evidencias:[{evidencia,oa,criterio,fechaEntrega}],hitosRevision:[texto],reflexionEstudiante:[preguntas para responder],retroalimentacionDocente:\"\"}. No inventes fechas, resultados ni feedback realizado.";
 case "anecdote":return common+"Devuelve registroAnecdotico:{contexto,oaRelacionado,focoObservacion,fecha:\"\",situacionObservada:\"\",descripcionObjetiva:\"\",interpretacionPedagogica:\"\",accionesSeguimiento:\"\",observaciones:\"\"}. Ficha cualitativa para completar durante la observación: nunca inventes un suceso, diagnóstico, evidencia o registro del estudiante.";
 default:return "";
 }
}
type NormalizeOptions={instrument:string;count:number;codes:string[];total?:number;itemScores?:number[];composition?:{type:string;count:number}[]};
function questionType(v:any){
 const t=norm(str(v));
 if(/seleccion|opcion multiple|respuesta multiple|alternativa|multiple choice/.test(t))return "multiple";
 if(/verdadero|falso/.test(t))return "truefalse";
 if(/paread|asocia|correspond/.test(t))return "matching";
 if(/completa/.test(t))return "completion";
 if(/respuesta breve|respuesta corta/.test(t))return "short";
 if(/desarrollo|ensayo|respuesta abierta|reflexion|metacognicion/.test(t))return "open";
 if(/resoluci|problema/.test(t))return "problem";
 if(/analisis|caso/.test(t))return "case";
 return "";
}
export function normalizeAssessmentInstrument(candidate:any,options:NormalizeOptions):{ok:true}|{ok:false;reason:string}{
 try{
  const {instrument,count,codes,total,itemScores,composition}=options;
  const kind=instrumentSpec(instrument)?.kind;if(!kind)throw Error("Instrumento no reconocido.");
  candidate.instrumento=instrument;
  if(kind==="questions"){
   const items=list(candidate.items);
   if(items.length!==count)throw Error("La evaluación debe contener exactamente "+count+" ítems.");
   const types=items.map(item=>questionType(item?.tipo));
   if(items.some((item,i)=>!obj(item)||!field(item,"enunciado","pregunta")||!types[i]||!oaFor(item.oa,codes)))throw Error("Cada ítem necesita tipo, enunciado y un OA seleccionado.");
   if(instrument==="Prueba objetiva"&&types.some(t=>!["multiple","truefalse","matching","completion"].includes(t)))throw Error("La prueba objetiva solo admite ítems objetivos.");
   if(instrument==="Prueba de respuesta abierta"&&types.some(t=>!["short","open","problem","case"].includes(t)))throw Error("La prueba abierta no admite selección múltiple ni verdadero/falso.");
   if(composition?.length){
    const requested=composition.reduce<Record<string,number>>((a,r)=>{const t=questionType(r.type);a[t]=(a[t]||0)+r.count;return a},{});
    const actual=types.reduce<Record<string,number>>((a,t)=>{a[t]=(a[t]||0)+1;return a},{});
    if(Object.keys(requested).some(t=>!t||actual[t]!==requested[t])||Object.keys(actual).some(t=>requested[t]!==actual[t]))throw Error("La composición de tipos de ítem no coincide con la solicitada.");
   }
   const itemNumbers=items.map((item,i)=>Number(item.numero??i+1));
   if(itemNumbers.some(n=>!Number.isInteger(n)||n<1)||new Set(itemNumbers).size!==items.length)throw Error("La numeración de los ítems no es única.");
   const aiScores=items.map(x=>score(x.puntaje));
   const fixed=total===undefined?null:itemScores?.length===count&&Math.abs(itemScores.reduce((a,b)=>a+b,0)-total)<.005?itemScores:aiScores.every(x=>x!==null)&&Math.abs(aiScores.reduce<number>((a,b)=>a+(b??0),0)-total)<.005?(aiScores as number[]):distributeAssessmentPoints(total,count);
   const keyRows=list(candidate.pautaCorreccion);
   candidate.items=items.map((item,i)=>{
    const number=itemNumbers[i],category=types[i];
    const matchingKey=keyRows.find(row=>obj(row)&&Number(row.numero??row.item)===number);
    const alternativas=list(item.alternativas);
    const updated={...item,numero:number,enunciado:field(item,"enunciado","pregunta"),oa:oaFor(item.oa,codes),alternativas,...(fixed?{puntaje:fixed[i]}:{})};
    if(category!=="multiple"){
     const raw=item.respuestaCorrecta??item.respuestaEsperada??item.respuesta??item.solucion??matchingKey?.respuestaCorrecta??matchingKey?.respuestaEsperada;
     let answer=field(raw,"texto","descripcion","respuesta")||texts(raw).join("; ")||field(item.criteriosCorreccion,"texto","descripcion")||texts(matchingKey?.criterios??matchingKey?.criteriosCorreccion).join("; ");
     if(category==="truefalse"){
      const value=typeof raw==="boolean"?(raw?"verdadero":"falso"):norm(answer).replace(/[.:!]$/,"");
      if(!["verdadero","falso","v","f"].includes(value))throw Error("Cada verdadero/falso necesita una clave inequívoca.");
      answer=value==="verdadero"||value==="v"?"Verdadero":"Falso";
      updated.alternativas=["Verdadero","Falso"];
     }else if(["short","open","problem","case"].includes(category)){
      updated.alternativas=[];
     }
     if(!answer)throw Error("Cada pregunta requiere una respuesta esperada o criterios de corrección.");
     updated.respuestaCorrecta=answer;
    }
    return updated;
   });
   if(fixed)candidate.pautaCorreccion=keyRows.map(row=>{
    if(!obj(row))return row;
    const index=itemNumbers.indexOf(Number(row.numero??row.item));return index>=0?{...row,puntaje:fixed[index]}:row;
   });
   candidate.criterios=(Array.isArray(candidate.criterios)?candidate.criterios:candidate.criterios?[candidate.criterios]:[]).map((x:any)=>obj(x)?{criterio:field(x,"criterio","indicador","descripcion"),oa:field(x.oa,"texto")}:field(x)).filter((x:any)=>typeof x==="string"?!!x:!!x.criterio);
   candidate.escala=texts(candidate.escala);
   if(fixed)candidate.puntajeTotal=total;
   return {ok:true};
  }
  const maxima=total===undefined?[]:distributeAssessmentPoints(total,count);
  // The requested instrument owns its structure; remove unrelated fabricated sections.
  const keys=["rubricaMatriz","listaCotejo","escalaValoracion","pautaObservacion","pautaCuaderno","portafolio","registroAnecdotico"];
  const key=kind==="rubric"?"rubricaMatriz":kind==="checklist"?"listaCotejo":kind==="scale"?"escalaValoracion":kind==="observation"?"pautaObservacion":kind==="notebook"?"pautaCuaderno":kind==="portfolio"?"portafolio":"registroAnecdotico";
  const raw=candidate[key];if(!obj(raw))throw Error("Falta la estructura "+key+".");
  for(const k of keys)if(k!==key)delete candidate[k];
  candidate.items=[];candidate.escala=[];candidate.pautaCorreccion=[];candidate.tablaEspecificaciones=[];candidate.nivelesLogro=[];
  if(kind==="rubric"||kind==="scale"){
   const levels=levelNames(raw.niveles,kind==="rubric"?3:2,5);
   if(!levels)throw Error("Se requieren niveles de desempeño distintos y ordenados.");
   const rows=requireRows(kind==="rubric"?raw.criterios:raw.indicadores,count,codes,"criterios",levels);
   const normalized=rows.map((r,i)=>({[kind==="rubric"?"criterio":"indicador"]:r.label,oa:r.oa,descriptores:r.descriptores,...(maxima.length?scoreRow(maxima[i],levels.length):{})}));
   candidate[key]=kind==="rubric"?{niveles:levels.map(nombre=>({nombre})),criterios:normalized}:{niveles:levels,indicadores:normalized};
   candidate.criterios=rows.map(r=>({criterio:r.label,oa:r.oa}));
   if(kind==="rubric"){
    // A complete rubric can evaluate any performance aligned with its criteria.
    // Missing optional task text must never invalidate the actual matrix.
    const sources=[candidate.actividad,candidate.actividadEvaluada,candidate.tarea,candidate.consigna,raw.actividad,raw.tarea,raw.consigna];
    const activity=sources.map(value=>field(value,"texto","descripcion","enunciado","consigna","tarea")).find(Boolean);
    candidate.actividad=activity||(instrument==="Mapa conceptual o mental"?
     "Elabora un mapa conceptual o mental sobre los contenidos de los OA seleccionados. Organiza los conceptos principales y establece relaciones explícitas entre ellos. Revisa los criterios de valoración antes de entregar.":"");
   }
   if(["Autoevaluación","Coevaluación"].includes(instrument)){
    candidate.reflexion=texts(candidate.reflexion);if(!candidate.reflexion.length)throw Error("Faltan las consignas de reflexión.");
   }
  }else if(kind==="checklist"||kind==="observation"||kind==="notebook"){
   const levels=levelNames(kind==="checklist"?raw.categorias:raw.escala,2,kind==="checklist"?2:5);
   if(!levels)throw Error("Faltan categorías de valoración válidas.");
   if(kind==="checklist"){
    const pair=levels.map(norm).join("|");
    if(!["si|no","logrado|no logrado","presente|ausente","cumple|no cumple"].includes(pair))throw Error("La lista de cotejo requiere Sí/No o Logrado/No logrado, sin niveles intermedios.");
   }
   const rows=requireRows(raw.indicadores,count,codes,"indicadores");
   const normalized=rows.map((r,i)=>({indicador:r.label,oa:r.oa,evidenciaEsperada:r.evidenciaEsperada,...(maxima.length?scoreRow(maxima[i],levels.length):{})}));
   candidate[key]={[kind==="checklist"?"categorias":"escala"]:levels,indicadores:normalized};
   candidate.criterios=rows.map(r=>({criterio:r.label,oa:r.oa}));
  }else if(kind==="portfolio"){
   if(list(raw.evidencias).length!==count)throw Error("El portafolio necesita exactamente "+count+" evidencias.");
   const evidencias=raw.evidencias.map((v:any,i:number)=>{
    const evidencia=field(v,"evidencia","nombre","producto"),oa=oaFor(v?.oa,codes),criterio=field(v?.criterio,"texto","descripcion");
    if(!evidencia||!oa||!criterio)throw Error("Cada evidencia debe incluir producto, criterio y OA.");
    return {evidencia,oa,criterio,fechaEntrega:field(v.fechaEntrega,"texto"),...(maxima.length?{puntajeMaximo:maxima[i]}:{})};
   });
   if(!unique(evidencias.map((r:any)=>r.evidencia)))throw Error("Las evidencias deben ser diferentes.");
   const hitos=texts(raw.hitosRevision),reflection=texts(raw.reflexionEstudiante);
   if(!hitos.length||!reflection.length)throw Error("Faltan hitos de revisión o reflexión del estudiante.");
   candidate.portafolio={evidencias,hitosRevision:hitos,reflexionEstudiante:reflection,retroalimentacionDocente:""};
   candidate.criterios=evidencias.map((r:any)=>({criterio:r.criterio,oa:r.oa}));
  }else{
   const oa=oaFor(raw.oaRelacionado??raw.oa,codes),contexto=field(raw.contexto,"texto","descripcion"),foco=field(raw.focoObservacion,"texto","descripcion");
   if(!oa||!contexto||!foco)throw Error("La ficha necesita contexto, foco de observación y OA.");
   candidate.registroAnecdotico={fecha:"",contexto,oaRelacionado:oa,focoObservacion:foco,situacionObservada:"",descripcionObjetiva:"",interpretacionPedagogica:"",accionesSeguimiento:"",observaciones:""};
   candidate.criterios=[{criterio:foco,oa}];
  }
  if(!texts(candidate.instrucciones).length)candidate.instrucciones=["Lee la actividad y los criterios del instrumento antes de comenzar."];
  candidate.interpretacionResultados=field(candidate.interpretacionResultados,"texto","descripcion")|| (maxima.length?"Selecciona un nivel o valora cada evidencia conforme al criterio y suma los puntajes obtenidos.":"Registra la evidencia observada y utiliza los criterios para orientar la retroalimentación.");
  if(total!==undefined)candidate.puntajeTotal=total;else delete candidate.puntajeTotal;
  return {ok:true};
 }catch(e){return {ok:false,reason:e instanceof Error?e.message:"Estructura inválida."}}
}

/** Presentation contract shared by Word, preview and PDF. No JSON serialization. */
export type InstrumentSection={title:string;columns?:string[];rows?:string[][];fields?:{label:string;value:string}[]};
const fill="________________________________";
const lines=(...values:(string|undefined)[])=>values.filter(Boolean).join("\n");
const points=(n:any)=>score(n)==null?"":String(score(n)).replace(".",",")+" pts.";
export function assessmentInstrumentSections(p:any):InstrumentSection[]{
 if(!p)return [];
 const sections:InstrumentSection[]=[];
 const rubric=p.rubricaMatriz;
 const activity=field(p.actividad,"texto","descripcion","enunciado");
 if(activity)sections.push({title:"Actividad evaluada",fields:[{label:"Tarea o desempeño",value:activity}]});
 else if(p.instrumento==="Rúbrica"&&list(rubric?.niveles).length&&list(rubric?.criterios).length)
  sections.push({title:"Actividad evaluada",fields:[{label:"Tarea o desempeño",value:fill}]});
 if(list(rubric?.niveles).length&&list(rubric?.criterios).length){
  const levels=list(rubric.niveles).map(l=>field(l,"nombre","nivel"));
  sections.push({title:"Rúbrica de evaluación",columns:["Criterio / OA",...levels.map((name,i)=>lines(name,points(rubric.niveles[i]?.puntaje)||undefined))],rows:list(rubric.criterios).map(r=>[
   lines(field(r,"criterio","indicador"),field(r.oa,"texto")?"OA: "+field(r.oa,"texto"):undefined,points(r.puntajeMaximo)? "Máx. "+points(r.puntajeMaximo):undefined),
   ...levels.map((level,i)=>lines(field(Array.isArray(r.descriptores)?r.descriptores[i]:r.descriptores?.[level]??r.descriptores?.[i],"descriptor","descripcion","texto"),points(r.puntajes?.[i])||undefined))
  ])});
 }
 const matrices=[
  ["Lista de cotejo",p.listaCotejo,"categorias",false],
  [["Autoevaluación","Coevaluación"].includes(p.instrumento)?p.instrumento:"Escala de valoración",p.escalaValoracion,"niveles",true],
  ["Pauta de observación",p.pautaObservacion,"escala",false],
  ["Pauta de valoración del cuaderno",p.pautaCuaderno,"escala",false],
 ] as const;
 for(const [title,block,levelKey,descriptive] of matrices){
  const levels=list(block?.[levelKey]).map(x=>field(x,"nombre","nivel","categoria"));
  if(!levels.length||!list(block?.indicadores).length)continue;
  sections.push({title,columns:["Indicador / OA",...levels,"Observaciones"],rows:list(block.indicadores).map(r=>[
   lines(field(r,"indicador","criterio"),field(r.oa,"texto")?"OA: "+field(r.oa,"texto"):undefined,field(r.evidenciaEsperada,"texto")?"Evidencia: "+field(r.evidenciaEsperada,"texto"):undefined,points(r.puntajeMaximo)?"Máx. "+points(r.puntajeMaximo):undefined),
   ...levels.map((level,i)=>lines(descriptive?field(Array.isArray(r.descriptores)?r.descriptores[i]:r.descriptores?.[level],"descriptor","descripcion","texto"):"□",points(r.puntajes?.[i])||undefined)),
   ""
  ])});
 }
 const a=p.registroAnecdotico;
 if(obj(a))sections.push({title:"Registro anecdótico",fields:[
  ["Fecha",a.fecha],["Contexto",a.contexto],["OA relacionado",a.oaRelacionado],["Foco de observación",a.focoObservacion],["Situación observada",a.situacionObservada],["Descripción objetiva",a.descripcionObjetiva],["Interpretación pedagógica",a.interpretacionPedagogica],["Acciones de seguimiento",a.accionesSeguimiento],["Observaciones",a.observaciones]
 ].map(([label,value])=>({label:String(label),value:field(value,"texto","descripcion")||fill}))});
 const portfolio=p.portafolio;
 if(list(portfolio?.evidencias).length){
  sections.push({title:"Portafolio de evidencias",columns:["Evidencia","OA","Criterio","Fecha / hito","Puntaje máximo"],rows:list(portfolio.evidencias).map(e=>[field(e,"evidencia","nombre"),field(e.oa,"texto"),field(e.criterio,"texto","descripcion"),field(e.fechaEntrega,"texto")||"________",points(e.puntajeMaximo)||"—"])});
  sections.push({title:"Seguimiento y reflexión",fields:[
   ...texts(portfolio.hitosRevision).map((value,i)=>({label:"Hito "+(i+1),value})),
   ...texts(portfolio.reflexionEstudiante).map((value,i)=>({label:"Reflexión "+(i+1),value:value+"\n"+fill})),
   {label:"Retroalimentación docente",value:field(portfolio.retroalimentacionDocente,"texto","descripcion")||fill}
  ]});
 }
 const reflection=texts(p.reflexion);
 if(reflection.length)sections.push({title:"Reflexión y retroalimentación",fields:reflection.map((value,i)=>({label:"Pregunta "+(i+1),value:value+"\n"+fill}))});
 const interpretation=field(p.interpretacionResultados,"texto","descripcion");
 if(interpretation&&sections.length)sections.push({title:"Interpretación de resultados",fields:[{label:"Aplicación",value:interpretation}]});
 return sections;
}
