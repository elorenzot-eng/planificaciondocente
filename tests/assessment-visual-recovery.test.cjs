const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
function loadTs(path,mocks={}){
 const source=fs.readFileSync(path,"utf8");
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};
 new Function("require","exports","module",code)(name=>{if(Object.hasOwn(mocks,name))return mocks[name];throw Error("Unexpected import "+name)},mod.exports,mod);
 return mod.exports;
}
const hcScope=loadTs("lib/hc-catalog-scope.ts",{"./hc-curriculum":loadTs("lib/hc-curriculum.ts"),"./subjects-by-level":loadTs("lib/subjects-by-level.ts")});
const balance=loadTs("lib/assessment-choice-balance.ts");
const header=loadTs("lib/assessment-header.ts");
const format=loadTs("lib/assessment-export-format.ts");
const instruments=loadTs("lib/assessment-instruments.ts");
const visual=loadTs("lib/assessment-visual.ts",{"./assessment-visual-glyphs":loadTs("lib/assessment-visual-glyphs.ts")}),difficulty=loadTs("lib/assessment-difficulty.ts");
const raster="data:image/png;base64,AAAA";
const baseItems=()=>["Baja","Media","Alta"].map((dificultad,i)=>({numero:i+1,tipo:"Selección múltiple",enunciado:"Pregunta autónoma "+(i+1),alternativas:["a","b"],respuestaCorrecta:"a",oa:"OA 01",puntaje:2,dificultad}));
const exam=items=>({titulo:"Historia de 1° medio",items,tablaEspecificaciones:[],pautaCorreccion:[],nivelesLogro:[]});
function fixture(responses,image=raster,mode="ilustracion",overrides={}){
 const calls={ai:[],image:0,reserve:0,release:0,saved:[]};
 const prisma={user:{findUnique:async()=>({id:"teacher",active:true,name:"Docente de prueba",role:"DOCENTE",accountType:"INDIVIDUAL",schoolId:"school"})},course:{findUnique:async()=>({id:"course",schoolId:"school",school:{name:"Colegio de prueba"},academicYear:{year:2027},name:"1° Medio",level:"1° Medio",track:"HC",academicYearId:"year",teachingAssignments:[]})},learningObjective:{findMany:async()=>[{id:"oa",code:"OA 01",text:"Analizar transformaciones históricas"}]},assessment:{create:async({data})=>{calls.saved.push(data);return {id:"exam",...data}}}};
 const mocks={"next/server":{NextResponse:{json:(body,opts={})=>({body,status:opts.status||200})}},"../../../lib/prisma":{prisma},"../../../lib/auth":{getSession:async()=>({id:"teacher"})},"../../../lib/ai-entitlement":{reserveAiUse:async()=>{calls.reserve++;return{ok:true,reserved:true}},releaseAiUse:async()=>{calls.release++}},"../../../lib/generate-educational-image":{generateEducationalImage:async()=>{calls.image++;return image}},"../../../lib/assessment-visual":visual,"../../../lib/assessment-difficulty":difficulty,"../../../lib/assessment-header":header,"../../../lib/assessment-export-format":format,"../../../lib/assessment-instruments":instruments,"../../../lib/assessment-choice-balance":balance,"../../../lib/hc-catalog-scope":hcScope};
 const route=loadTs("app/api/ai-assessment/route.ts",mocks);
 const req={json:async()=>({courseId:"course",subject:"Historia, Geografía y Ciencias Sociales",objectiveIds:["oa"],questions:3,totalScore:6,itemScores:[2,2,2],type:"SUMMATIVE",instrument:"Prueba mixta",difficultyLevel:"Mixta",difficultyDistribution:{Baja:30,Media:40,Alta:30},includeImages:true,visualMode:mode,maxVisuals:3,...overrides})};
 const run=async()=>{const originalFetch=global.fetch,oldKey=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="mock";global.fetch=async(_url,opt)=>{calls.ai.push(JSON.parse(opt.body).input);const result=responses.shift();if(!result)throw Error("Unexpected extra generation");return {ok:true,status:200,json:async()=>({output_text:JSON.stringify(result)})}};try{return await route.POST(req)}finally{global.fetch=originalFetch;if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey}};
 return {run,calls};
}
test("Historia 1 medio: illustration nested in visual is normalized; empty metadata is accepted",async()=>{
 const items=baseItems();items[0].visual={tipo:"Ilustración educativa",descripcion:"Recreación de una fábrica"};items[1].visual={};items[1].ilustracionPrompt="";items[2].visual=null;
 const {run,calls}=fixture([exam(items)]);const r=await run();
 assert.equal(r.status,201);assert.equal(calls.ai.length,1);assert.equal(calls.image,1);assert.equal(calls.reserve,1);assert.equal(calls.release,0);
 assert.equal(r.body.assessment.content.items[0].ilustracion,raster);
 assert.equal(r.body.assessment.content.items[0].visualSource,"IA");
 assert.equal(r.body.assessment.content.configuracionVisual.recursosGenerados,1);
 assert.deepEqual(r.body.assessment.content.configuracionSumativa,{puntajeTotal:6,porcentajeExigencia:60,puntajeAprobacion:3.6});
 assert.equal(r.body.assessment.content.encabezado.teacherName,"Docente de prueba");
 assert.equal(r.body.assessment.content.encabezado.schoolName,"");
 assert.equal(r.body.assessment.content.encabezado.schoolYear,"2027");
 assert.equal(r.body.assessment.content.encabezado.curso,"1° Medio");
 assert.ok(!calls.ai[0].includes("Gráficos exactos"));
});
test("incompatible visual regenerates complete text-only assessment, with visible warning and one quota",async()=>{
 const items=baseItems();items[0].visual={tipo:"mapa_geografico"};items[0].enunciado="Mira el mapa ausente";
 const {run,calls}=fixture([exam(items),exam(baseItems())]);const r=await run();
 assert.equal(r.status,201);assert.equal(calls.ai.length,2);assert.equal(calls.reserve,1);assert.equal(calls.release,0);
 assert.match(calls.ai[1],/NO uses imágenes/);assert.match(r.body.warning,/sin imágenes/);
 assert.equal(calls.saved.length,1);assert.ok(!JSON.stringify(calls.saved).includes("Mira el mapa ausente"));
 assert.equal(r.body.assessment.content.configuracionVisual.recursosGenerados,0);
});
test("failed illustration provider also regenerates an autonomous assessment",async()=>{
 const items=baseItems();items[0].ilustracionPrompt="Fábrica histórica";
 const {run,calls}=fixture([exam(items),exam(baseItems())],null);const r=await run();
 assert.equal(r.status,201);assert.equal(calls.image,1);assert.equal(calls.ai.length,2);assert.match(r.body.warning,/servicio de imágenes/);
});
test("second invalid result does not save an incomplete assessment or consume quota",async()=>{
 const items=baseItems();items[0].visual={tipo:"mapa_geografico"};
 const second=baseItems();second[0].ilustracionPrompt="Imagen";
 const {run,calls}=fixture([exam(items),exam(second)]);const r=await run();
 assert.equal(r.status,502);assert.equal(calls.saved.length,0);assert.equal(calls.reserve,1);assert.equal(calls.release,1);
});
test("exact numeric visual wins over redundant illustration prompt in automatic mode",async()=>{
 const items=baseItems();items[0].visual={tipo:"barras",datos:[{etiqueta:"A",valor:1},{etiqueta:"B",valor:2}]};items[0].ilustracionPrompt="Gráfico de barras";
 const {run,calls}=fixture([exam(items)],raster,"auto");const r=await run();
 assert.equal(r.status,201);assert.equal(calls.image,0);assert.equal(r.body.assessment.content.items[0].visualSource,"DATOS");
});
test("difficulty mismatch gets a correction attempt without silently relabeling",async()=>{
 const items=baseItems();items[1].dificultad="Baja";
 const {run,calls}=fixture([exam(items),exam(baseItems())]);const r=await run();
 assert.equal(r.status,201);assert.equal(calls.ai.length,2);assert.match(calls.ai[1],/etiqueta de dificultad/);
 assert.deepEqual(r.body.assessment.content.items.map(x=>x.dificultad),["Baja","Media","Alta"]);
});

function jobFixture(responseItems,owner="teacher",overrides={}){
 const calls={queued:[],reserve:0,release:0,saved:0,ai:0},jobs=new Map(),assessments=new Map();let activeUser=owner;
 const jobDb={findUnique:async({where})=>jobs.get(where.id)||null,findFirst:async({where})=>{const j=jobs.get(where.id);return j?.userId===where.userId?j:null},createMany:async({data})=>{const j=data[0];if(jobs.has(j.id))return {count:0};jobs.set(j.id,{...j,status:"RUNNING",createdAt:new Date()});return {count:1}},updateMany:async({where,data})=>{const j=jobs.get(where.id);if(!j||j.userId!==where.userId||j.status!==where.status)return {count:0};Object.assign(j,data);return {count:1}},update:async({where,data})=>Object.assign(jobs.get(where.id),data)};
 const prisma={assessmentGenerationJob:jobDb,user:{findUnique:async()=>({id:activeUser,active:true,name:"Docente de prueba",role:"DOCENTE",accountType:"INDIVIDUAL",schoolId:"school"})},course:{findUnique:async()=>({id:"course",schoolId:"school",school:{name:"Colegio de prueba"},academicYear:{year:2027},name:"1° Medio",level:"1° Medio",track:"HC",academicYearId:"year",teachingAssignments:[]})},learningObjective:{findMany:async()=>[{id:"oa",code:"OA 01",text:"Analizar transformaciones históricas"}]},assessment:{create:async({data})=>{calls.saved++;const row={id:"exam",...data};assessments.set(row.id,row);return row},findFirst:async({where})=>{const row=assessments.get(where.id);return row?.userId===where.userId?row:null}},$transaction:async fn=>fn(prisma)};
 const route=loadTs("app/api/ai-assessment/route.ts",{"next/server":{after:fn=>calls.queued.push(fn),NextResponse:{json:(body,opts={})=>({body,status:opts.status||200,json:async()=>body})}},"../../../lib/prisma":{prisma},"../../../lib/auth":{getSession:async()=>({id:activeUser})},"../../../lib/ai-entitlement":{checkAiEntitlement:async()=>({ok:true}),reserveAiUse:async(_id,tx)=>{assert.equal(tx,prisma);calls.reserve++;return{ok:true,reserved:true}},releaseAiUse:async()=>{calls.release++}},"../../../lib/generate-educational-image":{generateEducationalImage:async()=>raster},"../../../lib/assessment-visual":visual,"../../../lib/assessment-difficulty":difficulty,"../../../lib/assessment-header":header,"../../../lib/assessment-export-format":format,"../../../lib/assessment-instruments":instruments,"../../../lib/assessment-choice-balance":balance,"../../../lib/hc-catalog-scope":hcScope});
 const jobId="12345678-abcd-efgh-1234-123456789012",req={json:async()=>({jobId,courseId:"course",subject:"Historia, Geografía y Ciencias Sociales",objectiveIds:["oa"],questions:3,totalScore:6,itemScores:[2,2,2],instrument:"Prueba mixta",difficultyLevel:"Mixta",difficultyDistribution:{Baja:30,Media:40,Alta:30},includeImages:true,visualMode:"auto",maxVisuals:2,...overrides})};
 const get=()=>route.GET({url:"https://educantay.cl/api/ai-assessment?jobId="+jobId});
 async function run(fn){const old=global.fetch,key=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY="test";global.fetch=async()=>{calls.ai++;const result=responseItems.shift();if(!result)throw Error("Unexpected generation");return{ok:true,status:200,json:async()=>({output_text:JSON.stringify(result)})}};try{return await fn()}finally{global.fetch=old;if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key}}
 return {calls,jobs,jobId,post:()=>route.POST(req),get,run,as:id=>{activeUser=id}};
}
test("assessment background job returns 202 before AI, idempotently resumes and charges only on atomic save",async()=>{
 const f=jobFixture([exam(baseItems())]);
 await f.run(async()=>{
  assert.equal((await f.post()).status,202);assert.equal(f.calls.ai,0);assert.equal(f.calls.reserve,0);assert.equal((await f.get()).body.status,"RUNNING");
  assert.equal((await f.post()).status,202);assert.equal(f.calls.queued.length,1);
  f.as("other");assert.equal((await f.get()).status,404);assert.equal((await f.post()).status,403);f.as("teacher");
  await f.calls.queued[0]();const result=await f.get();assert.equal(result.body.status,"COMPLETED");assert.equal(result.body.assessment.id,"exam");assert.equal(f.calls.saved,1);assert.equal(f.calls.reserve,1);assert.equal(f.calls.release,0);
 });
});
test("background job reports validation failure and does not charge when both AI responses are invalid",async()=>{
 const f=jobFixture([{},{}]);await f.run(async()=>{await f.post();await f.calls.queued[0]();assert.equal((await f.get()).body.status,"FAILED");assert.equal(f.calls.reserve,0);assert.equal(f.calls.saved,0)});
});
test("interrupted background job can expire and cannot subsequently charge or save",async()=>{
 const f=jobFixture([exam(baseItems())]);await f.run(async()=>{await f.post();f.jobs.get(f.jobId).createdAt=new Date(Date.now()-8*60000);assert.equal((await f.get()).body.status,"FAILED");await f.calls.queued[0]();assert.equal(f.calls.reserve,0);assert.equal(f.calls.saved,0)});
});

test("generation persists shuffled alternatives and regenerated teacher key",async()=>{
 const items=baseItems().map(x=>({...x,alternativas:["Respuesta correcta","Distractor uno","Distractor dos","Distractor tres"],respuestaCorrecta:"A"}));
 const candidate=exam(items);candidate.pautaCorreccion=items.map(x=>({numero:x.numero,respuestaCorrecta:"A",puntaje:x.puntaje}));
 const {run,calls}=fixture([candidate]);const r=await run();assert.equal(r.status,201);const content=calls.saved[0].content;
 const letters=content.items.map(x=>x.respuestaCorrecta[0]);assert.equal(new Set(letters).size,3);
 for(const x of content.items){const idx=x.respuestaCorrecta.charCodeAt(0)-65;assert.equal(x.alternativas[idx],"Respuesta correcta");assert.equal(content.pautaCorreccion.find(p=>p.numero===x.numero).respuestaCorrecta,x.respuestaCorrecta)}
});
test("ambiguous choice never saves or consumes quota after retry",async()=>{
 const items=baseItems();items[0].respuestaCorrecta="respuesta inexistente";
 const {run,calls}=fixture([exam(items),exam(items)]);const r=await run();assert.equal(r.status,502);assert.equal(calls.ai.length,2);assert.equal(calls.saved.length,0);assert.equal(calls.release,1);
});

test("new generations store student directions as plain text, not a nested administrative object",async()=>{
 const response=exam(baseItems());
 response.instrucciones={encabezado:{colegio:"No imprimir"},indicacionesEstudiante:["Lee atentamente.","Marca una alternativa."],indicacionesDocente:["No imprimir"]};
 const {run,calls}=fixture([response]);
 const result=await run();
 assert.equal(result.status,201);
 assert.deepEqual(calls.saved[0].content.instrucciones,["Lee atentamente.","Marca una alternativa."]);
 assert.match(calls.ai[0],/instrucciones debe ser exclusivamente un array de strings/);
 assert.equal(calls.reserve,1);
});

const {fixtures:instrumentFixtures}=require("./fixtures/assessment-instruments.cjs");
for(const [instrument,response] of Object.entries(instrumentFixtures)){
 test("API generation and persistence: "+instrument,async()=>{
  const spec=instruments.instrumentSpec(instrument);
  const structured=spec.kind!=="questions";
  const f=fixture([structuredClone(response)],raster,"auto",{instrument,questions:spec.kind==="anecdote"?1:3,type:spec.kind==="anecdote"?"FORMATIVE":"SUMMATIVE",totalScore:10,itemScores:structured?[]:[3,3,4],includeImages:true});
  const result=await f.run();
  assert.equal(result.status,201,JSON.stringify(result.body));
  assert.equal(f.calls.reserve,1);assert.equal(f.calls.release,0);assert.equal(f.calls.saved.length,1);
  const p=f.calls.saved[0].content;assert.equal(p.instrumento,instrument);
  if(structured){
   assert.deepEqual(p.items,[]);assert.equal(f.calls.image,0);assert.match(f.calls.ai[0],/INSTRUMENTO ESTRUCTURADO, NO ES UNA PRUEBA/);
   assert.ok(instruments.assessmentInstrumentSections(p).length);
   if(spec.kind!=="anecdote")assert.equal(p.configuracionSumativa.puntajeTotal,10);
   else{assert.equal(p.configuracionSumativa,undefined);assert.equal(p.registroAnecdotico.descripcionObjetiva,"");assert.equal(p.registroAnecdotico.situacionObservada,"");}
  }else{
   assert.equal(p.items.length,3);assert.deepEqual(p.items.map(i=>i.puntaje),[3,3,4]);
   assert.equal(p.configuracionSumativa.puntajeTotal,10);
   assert.doesNotMatch(f.calls.ai[0],/INSTRUMENTO ESTRUCTURADO/);
  }
 });
}
test("invalid matrix is automatically retried and does not consume a second quota",async()=>{
 const broken=structuredClone(instrumentFixtures["Rúbrica"]);broken.rubricaMatriz.criterios[0].descriptores=["Descriptor único"];
 const f=fixture([broken,structuredClone(instrumentFixtures["Rúbrica"])],raster,"auto",{instrument:"Rúbrica",questions:3,includeImages:true});
 const result=await f.run();assert.equal(result.status,201);assert.equal(f.calls.ai.length,2);assert.equal(f.calls.reserve,1);assert.equal(f.calls.release,0);assert.match(f.calls.ai[1],/descriptor distinto/);
 assert.deepEqual(f.calls.saved[0].content.rubricaMatriz.criterios.map(c=>c.puntajeMaximo),[2,2,2]);
});
test("twice-invalid matrix does not generate an unusable evaluation or charge credit",async()=>{
 const broken=structuredClone(instrumentFixtures["Rúbrica"]);delete broken.rubricaMatriz;
 const f=fixture([broken,broken],raster,"auto",{instrument:"Rúbrica",questions:3});
 const r=await f.run();assert.equal(r.status,502);assert.equal(f.calls.saved.length,0);assert.equal(f.calls.release,1);assert.match(r.body.error,/rubricaMatriz/);
});

test("production regression: an otherwise complete rubric without actividad completes the asynchronous job on first attempt",async()=>{
 const raw=structuredClone(instrumentFixtures["Rúbrica"]);delete raw.actividad;
 const f=jobFixture([raw],"teacher",{instrument:"Rúbrica",questions:3,totalScore:10});
 await f.run(async()=>{
  assert.equal((await f.post()).status,202);
  assert.equal((await f.get()).body.status,"RUNNING");
  await f.calls.queued[0]();
  const result=(await f.get()).body;
  assert.equal(result.status,"COMPLETED",JSON.stringify(result));
  const p=result.assessment.content;
  assert.equal(f.calls.ai,1);assert.equal(f.calls.reserve,1);assert.equal(f.calls.saved,1);assert.equal(f.calls.release,0);
  assert.equal(p.actividad,"");assert.deepEqual(p.items,[]);
  assert.equal(p.rubricaMatriz.criterios.length,3);assert.equal(p.rubricaMatriz.niveles.length,4);
  assert.equal(Math.round(p.rubricaMatriz.criterios.reduce((total,c)=>total+c.puntajeMaximo,0)*100),1000);
  for(const row of p.rubricaMatriz.criterios){assert.equal(row.descriptores.length,4);assert.equal(row.puntajes.length,4)}
 });
});
test("rubric accepts task text in different harmless formats and map receives an autonomous task if omitted",async()=>{
 const fixtureRubric=structuredClone(instrumentFixtures["Rúbrica"]);
 const normalize=(p,instrument="Rúbrica")=>instruments.normalizeAssessmentInstrument(p,{instrument,count:3,codes:["OA 01"],total:10});
 for(const input of [{actividad:{descripcion:"Exposición oral"}},{actividad:"",tarea:"Trabajo práctico"},{consigna:"Presenta un producto"}]){
  const p={...structuredClone(fixtureRubric),actividad:"",...input};
  assert.equal(normalize(p).ok,true);assert.ok(p.actividad);
 }
 const map=structuredClone(instrumentFixtures["Mapa conceptual o mental"]);delete map.actividad;
 assert.equal(normalize(map,"Mapa conceptual o mental").ok,true);assert.match(map.actividad,/Elabora un mapa conceptual o mental/);
});
