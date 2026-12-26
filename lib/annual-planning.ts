export type Objective = {id:string; code:string; sourceUrl?:string|null};
export type Unit = {id:string; title:string; objectiveIds:string[]};
export type AnnualInput = {year:number; level:string; subject:string; course:string; firstMonday:string; calendarWeeks:number; hoursPerWeek:number; excludedWeeks:number[]; reserveWeeks:number; notes:string; manualLinks?:{objectiveId:string;unitId:string}[]; unitOrder?:string[]; excludedDates?:string[]};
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
 if(!Array.isArray(excludedDates)||excludedDates.length>366||excludedDates.some(x=>typeof x!=="string"||!/^\\d{4}-\\d{2}-\\d{2}$/.test(x)||!Number.isFinite(Date.parse(x+"T00:00:00Z"))||new Date(x+"T00:00:00Z").toISOString().slice(0,10)!==x||!x.startsWith(String(year))))throw new Error("Fechas sin clases no válidas.");
 return {unitOrder:unitOrder as string[],excludedDates:[...new Set(excludedDates as string[])],year,level:str("level",100),subject:str("subject",200),course:str("course",100,false),firstMonday,calendarWeeks,hoursPerWeek,excludedWeeks,reserveWeeks,notes:str("notes",3000,false),manualLinks:manualLinks as AnnualInput["manualLinks"]};
}
export function buildAnnualPlan(input:AnnualInput,objectives:Objective[],units:Unit[]){
 if(!objectives.length)throw new Error("No hay OA disponibles en el catálogo para esta selección.");
 const catalog=new Map(objectives.map(o=>[o.id,o])); const assigned=new Set<string>();
 const allGroups=units.map(u=>{const ids=[...new Set(u.objectiveIds)].filter(id=>catalog.has(id));ids.forEach(id=>assigned.add(id));return {...u,objectiveIds:ids,manualObjectiveIds:[] as string[]};});
 const byUnit=new Map(allGroups.map(u=>[u.id,u]));
 for(const link of input.manualLinks||[]){const unit=byUnit.get(link.unitId);if(!unit||!catalog.has(link.objectiveId)||assigned.has(link.objectiveId))throw new Error("Solo se permite vincular OA sin unidad oficial al catálogo seleccionado.");unit.objectiveIds.push(link.objectiveId);unit.manualObjectiveIds.push(link.objectiveId);assigned.add(link.objectiveId);}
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
 const allocated=groups.map((u,i)=>({...u,hours:weights[i]+extras[i],objectives:u.objectiveIds.map(id=>catalog.get(id)!)}));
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
 return {input,units:resultUnits,weeks,teachingWeeks,teachingHours,reserveHours:input.reserveWeeks*input.hoursPerWeek,totalHours:(input.calendarWeeks-input.excludedWeeks.length)*input.hoursPerWeek,objectiveCount:catalog.size,unlinkedCount:missing.length};
}
export type AnnualPlan=ReturnType<typeof buildAnnualPlan>;
