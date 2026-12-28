export type Objective = {id:string; code:string; sourceUrl?:string|null; text?:string; learningOutcomes?:string[]};
export type Unit = {id:string; title:string; objectiveIds:string[]; recommendedHours?:number};
export type AnnualInput = {year:number; level:string; subject:string; course:string; firstMonday:string; calendarWeeks:number; hoursPerWeek:number; excludedWeeks:number[]; reserveWeeks:number; notes:string; manualLinks?:{objectiveId:string;unitId:string}[]; unitOrder?:string[]; excludedDates?:string[]; selectedObjectiveIds?:string[]; selectedUnitIds?:string[]; sessionMinutes?:45|90; dua?:string[]};
const DAY=86400000;
export function validateAnnualInput(raw:unknown):AnnualInput {
 if(!raw||typeof raw!=="object")throw new Error("Datos requeridos.");
 const v=raw as Record<string,unknown>;
 const integer=(key:string,min:number,max:number)=>{const n=v[key];if(typeof n!=="number"||!Number.isInteger(n)||n<min||n>max)throw new Error(`Valor no válido: ${key}`);return n;};
 const str=(key:string,max:number,required=true)=>{const x=v[key];if(typeof x!=="string"||x.length>max||(required&&!x.trim()))throw new Error(`Valor no válido: ${key}`);return x.trim();};
 const year=integer("year",2020,2100),firstMonday=str("firstMonday",10),date=new Date(firstMonday+"T00:00:00Z");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(firstMonday)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==firstMonday||date.getUTCDay()!==1||date.getUTCFullYear()!==year)throw new Error("La fecha inicial debe ser un lunes válido del año seleccionado.");
 const calendarWeeks=integer("calendarWeeks",1,52),hoursPerWeek=integer("hoursPerWeek",1,44),reserveWeeks=integer("reserveWeeks",0,51);
 if(new Date(date.getTime()+((calendarWeeks-1)*7+4)*DAY).getUTCFullYear()!==year)throw new Error("El calendario no puede terminar en otro año.");
 if(!Array.isArray(v.excludedWeeks)||v.excludedWeeks.some(n=>!Number.isInteger(n)||n<1||n>calendarWeeks))throw new Error("Las semanas excluidas deben estar dentro del calendario.");
 const excludedWeeks=[...new Set(v.excludedWeeks as number[])].sort((a,b)=>a-b);
 if(calendarWeeks-excludedWeeks.length<=reserveWeeks)throw new Error("Debe quedar al menos una semana de enseñanza después de las exclusiones y reserva.");
 const manualLinks=v.manualLinks===undefined?[]:v.manualLinks;
 if(!Array.isArray(manualLinks)||manualLinks.length>500||manualLinks.some(x=>!x||typeof x!=="object"||typeof x.objectiveId!=="string"||typeof x.unitId!=="string"||!x.objectiveId||!x.unitId||x.objectiveId.length>100||x.unitId.length>100)||new Set(manualLinks.map(x=>x.objectiveId)).size!==manualLinks.length)throw new Error("Asignaciones manuales no válidas.");
 const unitOrder=v.unitOrder===undefined?[]:v.unitOrder;
 if(!Array.isArray(unitOrder)||unitOrder.length>200||unitOrder.some(x=>typeof x!=="string"||!x||x.length>100)||new Set(unitOrder).size!==unitOrder.length)throw new Error("Orden de unidades no válido.");
 const excludedDates=v.excludedDates===undefined?[]:v.excludedDates;
 if(!Array.isArray(excludedDates)||excludedDates.length>366||excludedDates.some(x=>typeof x!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x+"T00:00:00Z"))||new Date(x+"T00:00:00Z").toISOString().slice(0,10)!==x||!x.startsWith(String(year))))throw new Error("Fechas sin clases no válidas.");
 const selection=(key:string,max:number):string[]|undefined=>{const x=v[key];if(x===undefined)return undefined;if(!Array.isArray(x)||!x.length||x.length>max||x.some(id=>typeof id!=="string"||!id||id.length>100)||new Set(x).size!==x.length)throw new Error("Selección curricular no válida: "+key);return x as string[];};
 const sessionMinutes=v.sessionMinutes===undefined?90:v.sessionMinutes;if(sessionMinutes!==45&&sessionMinutes!==90)throw new Error("Duración de sesión no válida.");
 const dua=v.dua===undefined?[]:v.dua;if(!Array.isArray(dua)||dua.length>3||dua.some(x=>!["compromiso","representacion","accion"].includes(x))||new Set(dua).size!==dua.length)throw new Error("Principios DUA no válidos.");
 return {selectedObjectiveIds:selection("selectedObjectiveIds",500),selectedUnitIds:selection("selectedUnitIds",200),sessionMinutes,dua:dua as string[],unitOrder:unitOrder as string[],excludedDates:[...new Set(excludedDates as string[])],year,level:str("level",100),subject:str("subject",200),course:str("course",100,false),firstMonday,calendarWeeks,hoursPerWeek,excludedWeeks,reserveWeeks,notes:str("notes",3000,false),manualLinks:manualLinks as AnnualInput["manualLinks"]};
}
export function buildAnnualPlan(input:AnnualInput,objectives:Objective[],units:Unit[]){
 const allObjectiveIds=new Set(objectives.map(o=>o.id)),allUnitIds=new Set(units.map(u=>u.id)),officiallyAssigned=new Set(units.flatMap(u=>u.objectiveIds));
 if(input.selectedObjectiveIds?.some(id=>!allObjectiveIds.has(id))||input.selectedUnitIds?.some(id=>!allUnitIds.has(id)))throw new Error("La selección no corresponde al catálogo de nivel y asignatura.");
 if(input.selectedObjectiveIds)objectives=objectives.filter(o=>input.selectedObjectiveIds!.includes(o.id));
 if(input.selectedUnitIds)units=units.filter(u=>input.selectedUnitIds!.includes(u.id));
 if(!objectives.length)throw new Error("No hay OA disponibles en el catálogo para esta selección.");
 const catalog=new Map(objectives.map(o=>[o.id,o])); const assigned=new Set<string>();
 const allGroups=units.map(u=>{const ids=[...new Set(u.objectiveIds)].filter(id=>catalog.has(id));ids.forEach(id=>assigned.add(id));return {...u,objectiveIds:ids,manualObjectiveIds:[] as string[]};});
 const byUnit=new Map(allGroups.map(u=>[u.id,u]));
 for(const link of input.manualLinks||[]){if(input.selectedObjectiveIds&&!input.selectedObjectiveIds.includes(link.objectiveId))continue;if(input.selectedUnitIds&&!input.selectedUnitIds.includes(link.unitId))continue;const unit=byUnit.get(link.unitId);if(!unit||!catalog.has(link.objectiveId)||assigned.has(link.objectiveId)||officiallyAssigned.has(link.objectiveId))throw new Error("Solo se permite vincular OA sin unidad oficial al catálogo seleccionado.");unit.objectiveIds.push(link.objectiveId);unit.manualObjectiveIds.push(link.objectiveId);assigned.add(link.objectiveId);}
 const groups=allGroups.filter(u=>u.objectiveIds.length);
 const missing=[...catalog.keys()].filter(id=>!assigned.has(id));
 if(missing.length)groups.push({id:"unlinked",title:"OA sin unidad vinculada · agrupación de trabajo",objectiveIds:missing,manualObjectiveIds:[]});
 const order=new Map((input.unitOrder||[]).map((id,index)=>[id,index]));
 groups.sort((a,b)=>(order.get(a.id)??9999)-(order.get(b.id)??9999));
 const base=Date.parse(input.firstMonday+"T00:00:00Z");
 const calendarExclusions=new Set(input.excludedWeeks);
 const excludedDates=new Set(input.excludedDates||[]);
 for(let i=0;i<input.calendarWeeks;i++){const monday=base+i*7*DAY;let excludedDays=0;for(let d=0;d<5;d++){if(excludedDates.has(new Date(monday+d*DAY).toISOString().slice(0,10)))excludedDays++;}if(excludedDays===5)calendarExclusions.add(i+1);}
 const teachingWeeks=input.calendarWeeks-calendarExclusions.size-input.reserveWeeks;
 if(teachingWeeks<1)throw new Error("El calendario debe conservar al menos una semana lectiva después de las exclusiones y reserva.");
 const teachingHours=teachingWeeks*input.hoursPerWeek, minimum=groups.reduce((sum,u)=>sum+u.objectiveIds.length,0);
 if(teachingHours<minimum)throw new Error(`Horas insuficientes: se requieren al menos ${minimum} horas para asignar una a cada OA por unidad. Ajusta semanas, horas o reserva.`);
 const remaining=teachingHours-minimum;
 const weights=groups.map(u=>u.objectiveIds.length),ideal=weights.map(w=>remaining*w/minimum),extras=ideal.map(Math.floor);
 let leftovers=remaining-extras.reduce((a,b)=>a+b,0);
 const ranks=ideal.map((x,i)=>({i,r:x-extras[i]})).sort((a,b)=>b.r-a.r||a.i-b.i);
 for(let j=0;j<leftovers;j++)extras[ranks[j].i]++;
 // Prefer verified curricular time estimates for full programs where all units have them.
 const suggested=groups.map(u=>("recommendedHours" in u?u.recommendedHours:undefined) as number|undefined);
 let allocation=weights.map((w,i)=>w+extras[i]);
 if((!input.selectedUnitIds||input.selectedUnitIds.length===allUnitIds.size)&&(!input.selectedObjectiveIds||input.selectedObjectiveIds.length===allObjectiveIds.size)&&suggested.every(h=>typeof h==="number"&&Number.isFinite(h)&&h>0)){
  const total=suggested.reduce<number>((s,h)=>s+(h||0),0);
  const exact=suggested.map(h=>teachingHours*h!/total),candidate=exact.map(Math.floor);
  const order=exact.map((h,i)=>({i,f:h-candidate[i]})).sort((a,b)=>b.f-a.f||a.i-b.i);
  const missingHours=teachingHours-candidate.reduce((s,h)=>s+h,0);
  for(let j=0;j<missingHours;j++)candidate[order[j].i]++;
  if(candidate.every((h,i)=>h>=weights[i]))allocation=candidate;
 }
 const allocated=groups.map((u,i)=>({...u,hours:allocation[i],objectives:u.objectiveIds.map(id=>catalog.get(id)!)}));
 let activeWeek=0,groupIndex=0,used=0;
 const weeks=Array.from({length:input.calendarWeeks},(_,i)=>{
  const number=i+1,start=new Date(base+i*7*DAY).toISOString().slice(0,10),end=new Date(base+(i*7+4)*DAY).toISOString().slice(0,10);
  const segments:{unitId:string;title:string;hours:number;codes:string[]}[]=[];
  if(calendarExclusions.has(number))return {number,start,end,kind:"excluded" as const,hours:0,segments};
  activeWeek++;
  if(activeWeek>teachingWeeks)return {number,start,end,kind:"reserve" as const,hours:input.hoursPerWeek,segments};
  let capacity=input.hoursPerWeek;
  while(capacity>0){const group=allocated[groupIndex];const h=Math.min(capacity,group.hours-used);const baseHours=Math.floor(group.hours/group.objectives.length),remainder=group.hours%group.objectives.length;let offset=0;const codes=group.objectives.filter((_,index)=>{const end=offset+baseHours+(index<remainder?1:0);const overlaps=offset<used+h&&end>used;offset=end;return overlaps;}).map(o=>o.code);segments.push({unitId:group.id,title:group.title,hours:h,codes});capacity-=h;used+=h;if(used===group.hours){groupIndex++;used=0;}}
  return {number,start,end,kind:"teaching" as const,hours:input.hoursPerWeek,segments};
 });
 const allocationById=new Map(allocated.map(u=>[u.id,u]));
 const resultUnits=[...allGroups.map(u=>allocationById.get(u.id)||{...u,hours:0,objectives:[] as Objective[]}),...allocated.filter(u=>u.id==="unlinked")];
 return {input,units:resultUnits,weeks,teachingWeeks,teachingHours,reserveHours:input.reserveWeeks*input.hoursPerWeek,totalHours:(input.calendarWeeks-calendarExclusions.size)*input.hoursPerWeek,objectiveCount:catalog.size,unlinkedCount:missing.length};
}
export type AnnualPlan=ReturnType<typeof buildAnnualPlan>;

export type AnnualSession={id:string;number:number;week:number;minutes:45|90;segments:{unitId:string;title:string;minutes:number;objectives:Objective[]}[]};
export type LessonMoment={minutos:number;actividadesDocente:string;actividadesEstudiantes:string};
export type AnnualLesson={titulo:string;objetivoClase:string;indicadores:string[];inicio:LessonMoment;desarrollo:LessonMoment;cierre:LessonMoment;recursos:string[];evaluacionFormativa:string;dua:string[];evidencia:string;ticketSalida:string};
export type AnnualPlanWithLessons=AnnualPlan&{lessons?:Record<string,AnnualLesson>};
export function annualSessions(plan:AnnualPlan):AnnualSession[]{
 const result:AnnualSession[]=[], used=new Map<string,number>(),unitById=new Map(plan.units.map(u=>[u.id,u]));
 const block=plan.input.sessionMinutes===45?1:2;
 for(const week of plan.weeks){
  if(week.kind!=="teaching")continue;
  const slots:AnnualSession["segments"]=[];
  for(const segment of week.segments){
   const unit=unitById.get(segment.unitId);if(!unit||!unit.objectives.length)throw new Error("Unidad sin OA en la distribución.");
   const base=Math.floor(unit.hours/unit.objectives.length),remainder=unit.hours%unit.objectives.length;
   let offset=used.get(unit.id)||0;
   for(let h=0;h<segment.hours;h++,offset++){
    let end=0;const objective=unit.objectives.find((_,idx)=>{end+=base+(idx<remainder?1:0);return offset<end;});
    if(!objective)throw new Error("Distribución de OA inconsistente.");
    slots.push({unitId:unit.id,title:unit.title,minutes:45,objectives:[objective]});
   }
   used.set(unit.id,offset);
  }
  for(let i=0;i<slots.length;i+=block){
   const part=slots.slice(i,i+block),segments:AnnualSession["segments"]=[];
   for(const slot of part){const last=segments[segments.length-1];if(last?.unitId===slot.unitId){last.minutes+=45;if(!last.objectives.some(o=>o.id===slot.objectives[0].id))last.objectives.push(slot.objectives[0]);}else segments.push({...slot,objectives:[...slot.objectives]});}
   const number=result.length+1;result.push({id:"s"+number,number,week:week.number,minutes:part.length===2?90:45,segments});
  }
 }
 return result;
}
export function validateAnnualLesson(raw:unknown,duration:45|90,requireDua:boolean):AnnualLesson{
 if(!raw||typeof raw!=="object")throw new Error("Respuesta IA inválida.");
 const v=raw as Record<string,unknown>;
 const str=(x:unknown)=>{if(typeof x!=="string"||!x.trim()||x.length>8000)throw new Error("Texto pedagógico incompleto.");return x.trim();};
 const list=(x:unknown,required=true)=>{if(!Array.isArray(x)||x.length>20||(required&&!x.length))throw new Error("Lista pedagógica incompleta.");return x.map(str);};
 const moment=(key:string):LessonMoment=>{const x=v[key] as Record<string,unknown>;if(!x||typeof x.minutos!=="number"||!Number.isInteger(x.minutos)||x.minutos<1)throw new Error("Minutos inválidos.");return {minutos:x.minutos,actividadesDocente:str(x.actividadesDocente),actividadesEstudiantes:str(x.actividadesEstudiantes)};};
 const inicio=moment("inicio"),desarrollo=moment("desarrollo"),cierre=moment("cierre");
 if(inicio.minutos+desarrollo.minutos+cierre.minutos!==duration)throw new Error("La duración generada no coincide con la sesión.");
 return {titulo:str(v.titulo),objetivoClase:str(v.objetivoClase),indicadores:list(v.indicadores),inicio,desarrollo,cierre,recursos:list(v.recursos),evaluacionFormativa:str(v.evaluacionFormativa),dua:list(v.dua,requireDua),evidencia:str(v.evidencia),ticketSalida:str(v.ticketSalida)};
}


// Visión global del año, MINEDUC, programas de Matemática 3° y 4° básico, pp. 46–49.
// Only these two audited matrices override old, incomplete database links.
const verifiedMathUnits:Record<string,number[][]>={
 "3° Básico":[[1,2,3,4,5,6,7],[8,9,12,13,15,16,21],[8,9,12,19,20,23,24,25,26],[10,11,14,17,18,22]],
 "4° Básico":[[1,2,3,4,5,6,7],[13,15,16,20,21,22],[8,9,10,14,17,18,19],[11,12,23,24,25,26,27]]
};
// Keep the annual planner correct immediately even before a catalog reseed.
const verifiedMusic1Descriptions=["Valorar auditivamente músicas chilenas y de otros países, de transmisión oral, escrita y popular; comunicar la apreciación con palabras, imágenes, sonidos o movimiento.","Contrastar músicas mediante rasgos del lenguaje musical, procedimientos de composición y su relación con la intención expresiva.","Cantar y tocar repertorios vinculados a lo escuchado, reconociendo estilos y partes del conjunto, comunicando intenciones expresivas y trabajando con dedicación.","Ejecutar repertorios variados a una o varias voces con fluidez y precisión, empleando medios de registro y comunicación para organizar y presentar el trabajo musical.","Experimentar con sonidos para improvisar y componer, elaborar arreglos o secciones musicales a partir de ideas sonoras y extramusicales.","Examinar aciertos y oportunidades de mejora en escucha, ejecución, creación y reflexión, considerando sus efectos individuales y grupales y proponiendo acciones de progreso.","Valorar el papel singular de las manifestaciones musicales en la formación y continuidad de las identidades y culturas."];
export function verifiedAnnualObjectives(level:string,subject:string,objectives:Objective[]):Objective[]{
 if(level!=="1° Medio"||subject!=="Música")return objectives;
 return objectives.map(o=>{const match=o.code.match(/^MU1M\s*OA\s*0?([1-7])$/i);return match?{...o,text:verifiedMusic1Descriptions[Number(match[1])-1],sourceUrl:"https://www.curriculumnacional.cl/614/articles-34426_programa.pdf"}:o;});
}
export function verifiedAnnualUnits(level:string,subject:string,objectives:Objective[],units:(Unit&{number:number})[]):Unit[]{
 const music=subject==="Música"&&level==="1° Medio";
 // MINEDUC Historia 1° y 2° medio, visión global de OA por unidad:
 // https://www.curriculumnacional.cl/614/articles-34440_programa.pdf (pp. 68-73)
 // https://www.curriculumnacional.cl/614/articles-34441_programa.pdf (pp. 64-69)
 const history=subject==="Historia, Geografía y Ciencias Sociales"&&(level==="1° Medio"||level==="2° Medio");
 const historyMatrix=level==="1° Medio"?[[1,2,3,8,9,11],[4,5,25,6,7,10,16,17,18,23],[12,13,14,15,24],[19,20,21,22]]:[[1,2,3,4,5,6,7],[8,9,10,11,12,13,14,15],[16,17,18,19,20,21],[22,23,24,25]];
 const matrix=history?historyMatrix:music?[[1,3,7],[2,4,5,6,7],[1,2,3,5,7],[1,4,5,6,7]]:subject==="Matemática"?verifiedMathUnits[level]:undefined;
 if(!matrix||units.length!==matrix.length||new Set(units.map(u=>u.number)).size!==matrix.length||units.some(u=>u.number<1||u.number>matrix.length))return units.map(({id,title,objectiveIds})=>({id,title,objectiveIds}));
 const prefix=history?(level==="1° Medio"?"HI1M":"HI2M"):music?"MU1M":level==="3° Básico"?"MA03":"MA04";
 const lookup=new Map(objectives.map(o=>{let code=o.code.toUpperCase().replace(/\s+/g,"").replace(/OA0+(\d+)/,"OA$1");if(history&&/^OA\d+$/.test(code))code=prefix+code;return [code,o.id]}));
 if(!history&&matrix.flat().some(n=>!lookup.has(prefix+"OA"+n)))return units.map(({id,title,objectiveIds})=>({id,title,objectiveIds}));
 return units.map(u=>({id:u.id,title:u.title,objectiveIds:matrix[u.number-1]?.every(n=>lookup.has(prefix+"OA"+n))?matrix[u.number-1].map(n=>lookup.get(prefix+"OA"+n)!):u.objectiveIds,...(music?{recommendedHours:[20,18,20,18][u.number-1]}:{})}));
}
// The OA number is not globally unique in TP: use specialty and mention to resolve the exact seed code.
export function tpObjectiveCode(module:{specialty:string;mention?:string},code:string):string|null{
 if(/^OAG [A-L]$/.test(code))return code;
 const prefix=module.specialty==="Electricidad"?"EL":module.specialty==="Mecánica Industrial"?(module.mention==="Mantenimiento Electromecánico"?"MI-ME":module.mention==="Máquinas-Herramientas"?"MI-MH":!module.mention?"MI":null):module.specialty==="Administración"?(module.mention==="Logística"?"ADM-LOG":module.mention==="Recursos Humanos"?"ADM-RRHH":!module.mention?"ADM":null):null;
 return prefix&&/^OA \d+$/.test(code)?prefix+" "+code:null;
}
export function tpAnnualObjectives(module:{code:string;specialty:string;mention?:string;oa:readonly string[]},rows:{code:string;text:string;sourceUrl?:string|null}[],learningOutcomes:string[]=[]):Objective[]{
 return module.oa.map((code,index)=>{
  const exact=tpObjectiveCode(module,code), matches=rows.filter(o=>o.code===exact&&o.text.trim().length>10&&o.text.trim()!==o.code);
  const found=matches.length===1?matches[0]:undefined;
  return {id:`tp:${module.code}:${index}`,code:`${module.code} · ${code}`,text:found?.text||"",sourceUrl:found?.sourceUrl||null,...(learningOutcomes.length?{learningOutcomes}: {})};
 });
}
// Derive progression from the saved schedule even when classes are generated out of order.
export function annualLessonContext(plan:AnnualPlanWithLessons,session:AnnualSession){
 const sessions=annualSessions(plan),index=session.number-1;
 const keys=(s:AnnualSession)=>new Set(s.segments.flatMap(seg=>seg.objectives.map(o=>seg.unitId+"|"+o.id)));
 const selected=keys(session);
 const progression=[...selected].map(key=>{
  const occurrences=sessions.filter(s=>keys(s).has(key)),position=occurrences.findIndex(s=>s.id===session.id)+1;
  const phase=occurrences.length===1?"integración":position===1?"introducción":position===occurrences.length?"consolidación":position/occurrences.length<=0.5?"práctica guiada":"aplicación y profundización";
  const segment=session.segments.find(seg=>seg.objectives.some(o=>seg.unitId+"|"+o.id===key));
  const objective=segment?.objectives.find(o=>segment.unitId+"|"+o.id===key);
  const unitSessions=segment?sessions.filter(s=>s.segments.some(seg=>seg.unitId===segment.unitId)):[];
  const unitPosition=unitSessions.findIndex(s=>s.id===session.id);
  const outcomes=objective?.learningOutcomes||[];
  // Planning suggestion only: evenly stage the module's verified AE across its scheduled sessions.
  const focus=outcomes.length&&unitPosition>=0?outcomes[Math.min(outcomes.length-1,Math.floor(unitPosition*outcomes.length/unitSessions.length))]:null;
  return {key,position,total:occurrences.length,phase,learningOutcomeFocus:focus};
 });
 const summary=(s:AnnualSession|undefined)=>s?{number:s.number,week:s.week,segments:s.segments.map(seg=>({unit:seg.title,minutes:seg.minutes,codes:seg.objectives.map(o=>o.code)}))}:null;
 const recent=sessions.slice(0,index).filter(s=>!!plan.lessons?.[s.id]).slice(-3).map(s=>{
  const l=plan.lessons![s.id];return {number:s.number,titulo:l.titulo.slice(0,500),objetivo:l.objetivoClase.slice(0,1000),evidencia:l.evidencia.slice(0,600),ticket:l.ticketSalida.slice(0,600)};
 });
 return {sessionNumber:session.number,totalSessions:sessions.length,progression,previousScheduled:summary(sessions[index-1]),nextScheduled:summary(sessions[index+1]),recentGenerated:recent};
}
