const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {stripTypeScriptTypes}=require('node:module');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(readFileSync('lib/annual-planning.ts','utf8'))).toString('base64'));
const raw={year:2027,level:'4° Básico',subject:'Matemática',course:'4° A',firstMonday:'2027-03-01',calendarWeeks:40,hoursPerWeek:6,excludedWeeks:[18,19],reserveWeeks:2,notes:''};
const objectives=Array.from({length:5},(_,i)=>({id:"o"+i,code:"OA "+i,text:"Texto "+i}));
const units=[{id:'u1',title:'Unidad 1',objectiveIds:['o0','o1']},{id:'u2',title:'Unidad 2',objectiveIds:['o2','o3']}];
test('selection, DUA and exact session accounting at both durations',async()=>{const {validateAnnualInput,buildAnnualPlan,annualSessions}=await load();for(const duration of [45,90]){const p=buildAnnualPlan(validateAnnualInput({...raw,sessionMinutes:duration,dua:['compromiso','accion'],selectedObjectiveIds:['o0','o2','o4'],selectedUnitIds:['u1','u2']}),objectives,units);assert.equal(p.objectiveCount,3);assert.deepEqual(p.input.dua,['compromiso','accion']);const sessions=annualSessions(p);assert.equal(sessions.length,216*45/duration);assert.equal(sessions.reduce((s,x)=>s+x.minutes,0),216*45);assert.ok(sessions.every(s=>s.minutes===duration&&!([18,19,39,40].includes(s.week))));assert.deepEqual([...new Set(sessions.flatMap(s=>s.segments.flatMap(p=>p.objectives.map(o=>o.id))))].sort(),['o0','o2','o4']);for(const u of p.units){assert.equal(sessions.flatMap(s=>s.segments).filter(s=>s.unitId===u.id).reduce((s,p)=>s+p.minutes,0),u.hours*45);}assert.equal(new Set(sessions.map(s=>s.id)).size,sessions.length);}});
test('odd hours and cross-unit sessions preserve unit and OA allocations',async()=>{const {validateAnnualInput,buildAnnualPlan,annualSessions}=await load();const p=buildAnnualPlan(validateAnnualInput({...raw,calendarWeeks:3,hoursPerWeek:3,excludedWeeks:[],reserveWeeks:0,sessionMinutes:90}),objectives,units);const sessions=annualSessions(p);assert.equal(sessions.length,6);assert.equal(sessions.filter(s=>s.minutes===45).length,3);assert.equal(sessions.reduce((s,x)=>s+x.minutes,0),405);assert.ok(sessions.some(s=>s.segments.length>1));for(const s of sessions)assert.equal(s.segments.reduce((a,x)=>a+x.minutes,0),s.minutes);});
test('empty or out-of-catalog selection, invalid DUA, duration and official reassignment rejected',async()=>{const {validateAnnualInput,buildAnnualPlan}=await load();for(const patch of [{selectedObjectiveIds:[]},{selectedUnitIds:[]},{sessionMinutes:135},{dua:['invalid']}])assert.throws(()=>validateAnnualInput({...raw,...patch}));assert.throws(()=>buildAnnualPlan(validateAnnualInput({...raw,selectedObjectiveIds:['other']}),objectives,units));assert.throws(()=>buildAnnualPlan(validateAnnualInput({...raw,selectedUnitIds:['other']}),objectives,units));assert.throws(()=>buildAnnualPlan(validateAnnualInput({...raw,selectedUnitIds:['u1'],manualLinks:[{objectiveId:'o2',unitId:'u1'}]}),objectives,units));const p=buildAnnualPlan(validateAnnualInput({...raw,selectedUnitIds:['u1'],selectedObjectiveIds:['o0','o2']}),objectives,units);assert.equal(p.unlinkedCount,1);assert.equal(p.units.find(u=>u.id==='unlinked').objectiveIds[0],'o2');});
test('AI output must be complete, preserve exact duration, and contain DUA when requested',async()=>{const {validateAnnualLesson}=await load();const moment=minutos=>({minutos,actividadesDocente:'Guía',actividadesEstudiantes:'Practican'});const lesson={titulo:'Clase',objetivoClase:'Aplicar',indicadores:['Resuelve'],inicio:moment(10),desarrollo:moment(25),cierre:moment(10),recursos:['Guía'],evaluacionFormativa:'Preguntas',dua:['Alternativas visuales'],evidencia:'Ejercicio',ticketSalida:'Pregunta'};assert.equal(validateAnnualLesson(lesson,45,true).inicio.minutos,10);assert.throws(()=>validateAnnualLesson(lesson,90,true));assert.throws(()=>validateAnnualLesson({...lesson,dua:[]},45,true));assert.throws(()=>validateAnnualLesson({...lesson,ticketSalida:''},45,true));assert.doesNotThrow(()=>validateAnnualLesson({...lesson,dua:[]},45,false));});

test('verified mathematics matrices cover all official OA and retain repeated OA in 3rd grade',async()=>{
 const {verifiedAnnualUnits,buildAnnualPlan,validateAnnualInput}=await load();
 for(const [level,prefix,count,expected] of [['3° Básico','MA03',26,[[1,2,3,4,5,6,7],[8,9,12,13,15,16,21],[8,9,12,19,20,23,24,25,26],[10,11,14,17,18,22]]],['4° Básico','MA04',27,[[1,2,3,4,5,6,7],[13,15,16,20,21,22],[8,9,10,14,17,18,19],[11,12,23,24,25,26,27]]]]){
  const obs=Array.from({length:count},(_,i)=>({id:String(i+1),code:prefix+' OA '+String(i+1).padStart(2,'0'),text:'Texto curricular'}));
  const orig=Array.from({length:4},(_,i)=>({id:'u'+i,number:i+1,title:'Unidad '+(i+1),objectiveIds:i===0?['1']:[]}));
  const verified=verifiedAnnualUnits(level,'Matemática',obs,orig);
  assert.deepEqual(verified.map(u=>u.objectiveIds.map(Number)),expected);
  const p=buildAnnualPlan(validateAnnualInput({...raw,level}),obs,verified);
  assert.equal(p.unlinkedCount,0);assert.equal(p.objectiveCount,count);assert.equal(p.units.length,4);
  assert.deepEqual(verifiedAnnualUnits(level,'Otra asignatura',obs,orig).map(u=>u.objectiveIds),orig.map(u=>u.objectiveIds));
  assert.deepEqual(verifiedAnnualUnits(level,'Matemática',obs.slice(1),orig).map(u=>u.objectiveIds),orig.map(u=>u.objectiveIds));
 }
});
test('TP objectives stay scoped to specialty and mention and never substitute a bare code',async()=>{
 const {tpAnnualObjectives,tpObjectiveCode}=await load();
 assert.equal(tpObjectiveCode({specialty:'Mecánica Industrial',mention:'Mantenimiento Electromecánico'},'OA 1'),'MI-ME OA 1');
 assert.equal(tpObjectiveCode({specialty:'Mecánica Industrial',mention:'Máquinas-Herramientas'},'OA 1'),'MI-MH OA 1');
 assert.equal(tpObjectiveCode({specialty:'Administración',mention:'Logística'},'OA 1'),'ADM-LOG OA 1');
 assert.equal(tpObjectiveCode({specialty:'Administración',mention:'Recursos Humanos'},'OA 1'),'ADM-RRHH OA 1');
 const mod={specialty:'Electricidad',code:'EL-ETRI-M01',oa:['OA 4']};
 const rows=[{code:'MI OA 4',text:'Otro objetivo de otra especialidad'},{code:'EL OA 4',text:'Instalar equipos de calefacción y fuerza motriz',sourceUrl:'https://www.curriculumnacional.cl/'}];
 const [o]=tpAnnualObjectives(mod,rows,['Instalación de motores','Instalación de calefacción']);
 assert.equal(o.id,'tp:EL-ETRI-M01:0');assert.equal(o.text,rows[1].text);assert.equal(o.learningOutcomes.length,2);
 assert.equal(tpAnnualObjectives(mod,rows.slice(0,1))[0].text,'');
 assert.equal(tpAnnualObjectives(mod,[rows[1],rows[1]])[0].text,'');
});
test('lesson progression works for ordered and out-of-order generation without claiming earlier classes exist',async()=>{
 const {validateAnnualInput,buildAnnualPlan,annualSessions,annualLessonContext}=await load();
 const p=buildAnnualPlan(validateAnnualInput({...raw,calendarWeeks:4,hoursPerWeek:4,excludedWeeks:[],reserveWeeks:0}),[objectives[0]],[{...units[0],objectiveIds:['o0']}]);
 const sessions=annualSessions(p);
 const first=annualLessonContext(p,sessions[0]);assert.equal(first.progression[0].phase,'introducción');assert.equal(first.previousScheduled,null);assert.equal(first.nextScheduled.number,2);
 const last=annualLessonContext(p,sessions.at(-1));assert.equal(last.progression[0].phase,'consolidación');assert.equal(last.recentGenerated.length,0);assert.equal(last.nextScheduled,null);
 const withPrevious={...p,lessons:{s1:{titulo:'Inicio',objetivoClase:'Objetivo',evidencia:'Evidencia',ticketSalida:'Ticket'}}};
 const middle=annualLessonContext(withPrevious,sessions[3]);assert.equal(middle.progression[0].position,4);assert.equal(middle.recentGenerated[0].number,1);assert.equal(middle.previousScheduled.number,3);
});
test('all 40 TP modules resolve exact seeded descriptions and expected-learning catalog entries',async()=>{
 const {tpAnnualObjectives,tpObjectiveCode}=await load();
 const {tpModules}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(readFileSync('lib/tp-curriculum.ts','utf8'))).toString('base64'));
 const seeds=require('../scripts/catalogs/tp-priority.cjs'),definition=require('../scripts/catalogs/tp-modules-priority.cjs'),learning=require('../scripts/catalogs/tp-module-units.cjs');
 assert.ok(tpModules.length>=40);
 for(const m of tpModules){
  const rows=seeds.filter(b=>b.level===m.level&&b.specialty===m.specialty).flatMap(b=>b.objectives).concat(definition.oag).map(([code,text])=>({code,text}));
  const declared=definition.modules.find(s=>s.code===m.code),outcomes=learning.find(s=>s.code===m.code);
  assert.ok(declared&&outcomes,m.code);
  if(!declared.generic)assert.deepEqual(m.oa.map(c=>tpObjectiveCode(m,c)),declared.oa,m.code);
  const resolved=tpAnnualObjectives(m,rows,outcomes.titles);
  assert.ok(resolved.every(o=>o.text&&o.learningOutcomes.length),m.code);
 }
});


test('Música 1° Medio: 38 weekly 90-minute sessions follow the verified MINEDUC unit durations and OA',async()=>{
 const {validateAnnualInput,buildAnnualPlan,verifiedAnnualUnits,verifiedAnnualObjectives,annualSessions}=await load();
 const seed=require('../scripts/catalogs/oa-1-2-medio.cjs').find(b=>b.level==='1° Medio'&&b.subject==='Música');
 const official=require('../scripts/catalogs/units-1-2-medio-verified.cjs').filter(u=>u.level==='1° Medio'&&u.subject==='Música');
 const objectives=seed.objectives.map(([code,text],i)=>({id:'o'+(i+1),code,text}));
 assert.deepEqual(verifiedAnnualObjectives('1° Medio','Música',objectives.map(o=>({...o,text:'legacy'}))).map(o=>o.text),objectives.map(o=>o.text));
 assert.equal(objectives.length,7);assert.match(objectives[3].text,/voces/);assert.match(objectives[4].text,/improvisar/);
 const units=verifiedAnnualUnits('1° Medio','Música',objectives,official.map(u=>({number:u.number,id:'u'+u.number,title:u.title,objectiveIds:[]})));
 const plan=buildAnnualPlan(validateAnnualInput({...raw,level:'1° Medio',subject:'Música',calendarWeeks:40,excludedWeeks:[18,19],reserveWeeks:0,hoursPerWeek:2,sessionMinutes:90,dua:['compromiso','representacion','accion']}),objectives,units);
 const sessions=annualSessions(plan);assert.equal(plan.teachingWeeks,38);assert.equal(plan.teachingHours,76);assert.equal(plan.objectiveCount,7);assert.equal(plan.unlinkedCount,0);assert.deepEqual(plan.units.map(u=>u.hours),[20,18,20,18]);assert.equal(sessions.length,38);assert.ok(sessions.every(s=>s.minutes===90&&s.segments.length===1));assert.deepEqual(units.map(u=>u.objectiveIds),[['o1','o3','o7'],['o2','o4','o5','o6','o7'],['o1','o2','o3','o5','o7'],['o1','o4','o5','o6','o7']]);assert.deepEqual(units.map(u=>sessions.filter(s=>s.segments[0].unitId===u.id).length),[10,9,10,9]);assert.ok(sessions.every(s=>![18,19].includes(s.week)));
 const explicit=buildAnnualPlan({...plan.input,selectedUnitIds:units.map(u=>u.id),selectedObjectiveIds:objectives.map(o=>o.id)},objectives,units);assert.deepEqual(explicit.units.map(u=>u.hours),[20,18,20,18]);
 const selected=buildAnnualPlan({...plan.input,selectedUnitIds:['u1'],selectedObjectiveIds:['o1']},objectives,units);assert.equal(annualSessions(selected).length,38);assert.equal(selected.objectiveCount,1);assert.equal(selected.units[0].hours,76);
});
