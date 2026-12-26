const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {stripTypeScriptTypes}=require('node:module');
test('annual AI API enforces ownership, quota, exact output, recovery and idempotent reuse',async()=>{
 const lib=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(readFileSync('lib/annual-planning.ts','utf8'))).toString('base64'));
 const input=lib.validateAnnualInput({year:2027,level:'CI',subject:'Math',course:'A',firstMonday:'2027-03-01',calendarWeeks:2,hoursPerWeek:2,excludedWeeks:[],reserveWeeks:0,notes:'',sessionMinutes:90,dua:['accion']});
 const plan=lib.buildAnnualPlan(input,[{id:'o',code:'OA 1',text:'Objetivo de prueba'}],[{id:'u',title:'Unidad',objectiveIds:['o']}]);
 let row={id:'p',userId:'a',content:plan,updatedAt:new Date()},user={id:'a',role:'DOCENTE',accountType:'INDIVIDUAL'},subscription={subscriptionStatus:'ACTIVE',subscriptionEndsAt:new Date(Date.now()+100000)},quota=true,claimed=0,refunded=0,aiCalls=0,conflict=false;
 const valid={titulo:'Clase',objetivoClase:'Aplicar',indicadores:['Resuelve'],inicio:{minutos:15,actividadesDocente:'Guía',actividadesEstudiantes:'Explora'},desarrollo:{minutos:60,actividadesDocente:'Guía',actividadesEstudiantes:'Practica'},cierre:{minutos:15,actividadesDocente:'Evalúa',actividadesEstudiantes:'Responde'},recursos:['Guía'],evaluacionFormativa:'Preguntas',dua:['Alternativas'],evidencia:'Ejercicio',ticketSalida:'Pregunta'};
 let aiOutput=valid, lastPrompt="", curriculumRows=[], planReads=0;
 const tp={code:'EL-ETRI-M01',specialty:'Electricidad',level:'3° Medio TP',name:'Motores',oa:['OA 4']};
 const mocks={...lib,NextResponse:{json:(data,opts)=>Response.json(data,opts)},tpModules:[tp],prisma:{learningObjective:{findMany:async()=>curriculumRows},curriculumModuleUnit:{findMany:async()=>[{title:'Instalar motores'},{title:'Instalar equipos de calefacción'}]},user:{findUnique:async()=>subscription},annualPlan:{findMany:async()=>{planReads++;return [row]},findFirst:async({where})=>where.id===row.id&&where.userId===row.userId?row:null,updateMany:async({where,data})=>{if(conflict||where.updatedAt!==row.updatedAt)return {count:0};row={...row,...data,updatedAt:new Date()};return {count:1};}}},getActiveSessionUser:async()=>user,reserveAiUse:async()=>{if(!quota)return {ok:false,error:'Sin cupo'};claimed++;return {ok:true,reserved:true}},releaseAiUse:async()=>{refunded++}};
 globalThis.__annualApiMock=mocks;const originalFetch=globalThis.fetch,oldKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='test-only';
 globalThis.fetch=async(url,opts)=>{aiCalls++;lastPrompt=JSON.parse(opts.body).input;return Response.json({output_text:JSON.stringify(aiOutput)});};
 try{
  const source=readFileSync('app/api/annual-planning/route.ts','utf8').replace(/^import .*;\n/gm,'');
  const pre='const {NextResponse,prisma,getActiveSessionUser,annualSessions,buildAnnualPlan,validateAnnualInput,validateAnnualLesson,verifiedAnnualUnits,tpAnnualObjectives,annualLessonContext,tpModules,reserveAiUse,releaseAiUse}=globalThis.__annualApiMock;\n';
  const {POST,GET}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(pre+source)).toString('base64'));
  const call=(sessionId='s1',id='p')=>POST(new Request('http://test/api/annual-planning',{method:'POST',body:JSON.stringify({action:'generate-session',id,sessionId})}));
  const list=()=>GET(new Request('http://test/api/annual-planning'));
  user=null;assert.equal((await list()).status,401);assert.equal((await call()).status,401);user={id:'a',role:'DOCENTE',accountType:'INDIVIDUAL'};
  subscription={subscriptionStatus:'ACTIVE',subscriptionEndsAt:new Date(Date.now()-1000)};
  assert.equal((await call()).status,403);
  curriculumRows=[{level:'4° Básico',subject:'Matemática'}];
  const expired=await list();assert.equal(expired.status,200);const expiredData=await expired.json();assert.equal(expiredData.canGenerate,false);assert.ok(expiredData.catalog.some(c=>c.level==='4° Básico'));assert.deepEqual(expiredData.plans,[]);assert.equal(planReads,0);
  for(const action of ['preview','save'])assert.equal((await POST(new Request('http://test/api/annual-planning',{method:'POST',body:JSON.stringify({action,input})}))).status,403);
  subscription={subscriptionStatus:'ACTIVE',subscriptionEndsAt:new Date(Date.now()+100000)};const active=await list();assert.equal(active.status,200);assert.equal((await active.json()).canGenerate,true);assert.equal(planReads,1);curriculumRows=[];
  assert.equal((await call('s1','other')).status,404);assert.equal((await call('s999')).status,404);assert.equal(aiCalls,0);
  quota=false;assert.equal((await call()).status,402);quota=true;assert.equal(aiCalls,0);
  aiOutput={...valid,cierre:{...valid.cierre,minutos:1}};assert.equal((await call()).status,502);assert.equal(refunded,1);assert.equal(row.content.lessons,undefined);
  aiOutput=valid;conflict=true;assert.equal((await call()).status,409);assert.equal(refunded,2);conflict=false;
  assert.equal((await call()).status,201);assert.equal(row.content.lessons.s1.titulo,'Clase');assert.equal(claimed,3);
  const reused=await call();assert.equal(reused.status,200);assert.equal((await reused.json()).reused,true);assert.equal(aiCalls,3);assert.equal(claimed,3);
  const tpInput={...input,level:'3° Medio TP',subject:'Electricidad · EL-ETRI-M01 · Motores'};
  const tpId='tp:EL-ETRI-M01:0';
  row={...row,content:lib.buildAnnualPlan(tpInput,[{id:tpId,code:'EL-ETRI-M01 · OA 4',text:'OA 4'}],[{id:'tp-unit:EL-ETRI-M01',title:'Motores',objectiveIds:[tpId]}])};
  const blocked=await call();assert.equal(blocked.status,409);assert.equal(claimed,3);assert.equal(aiCalls,3);
  curriculumRows=[{code:'EL OA 4',text:'Instalar equipos de calefacción y fuerza motriz',sourceUrl:'https://www.curriculumnacional.cl/'}];
  const cat=await GET(new Request('http://test/api/annual-planning?'+new URLSearchParams({level:tpInput.level,subject:tpInput.subject})));
  assert.equal(cat.status,200);const data=await cat.json();assert.equal(data.objectives[0].id,tpId);assert.equal(data.objectives[0].text,curriculumRows[0].text);assert.equal(data.objectives[0].learningOutcomes.length,2);
  assert.equal((await call()).status,201);assert.equal(aiCalls,4);assert.equal(claimed,4);
  assert.ok(lastPrompt.includes(curriculumRows[0].text));assert.ok(lastPrompt.includes('Instalar motores'));assert.ok(lastPrompt.includes('learningOutcomeFocus'));
  assert.equal(row.content.units[0].objectives[0].text,'OA 4'); // old plan structure preserved
  assert.equal((await call('s2')).status,201);assert.ok(lastPrompt.includes('"learningOutcomeFocus":"Instalar equipos de calefacción"'));
 }finally{globalThis.fetch=originalFetch;delete globalThis.__annualApiMock;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;}
});


