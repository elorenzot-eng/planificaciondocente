const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
function loadTs(path,mocks={}){
 const source=fs.readFileSync(path,"utf8");
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};
 new Function("require","exports","module",code)(name=>{if(Object.hasOwn(mocks,name))return mocks[name];throw Error("Unexpected import "+name)},mod.exports,mod);
 return mod.exports;
}
const visual=loadTs("lib/assessment-visual.ts"),difficulty=loadTs("lib/assessment-difficulty.ts");
const raster="data:image/png;base64,AAAA";
const baseItems=()=>["Baja","Media","Alta"].map((dificultad,i)=>({numero:i+1,tipo:"Selección múltiple",enunciado:"Pregunta autónoma "+(i+1),alternativas:["a","b"],respuestaCorrecta:"a",oa:"OA 01",puntaje:2,dificultad}));
const exam=items=>({titulo:"Historia de 1° medio",items,tablaEspecificaciones:[],pautaCorreccion:[],nivelesLogro:[]});
function fixture(responses,image=raster,mode="ilustracion"){
 const calls={ai:[],image:0,reserve:0,release:0,saved:[]};
 const prisma={user:{findUnique:async()=>({id:"teacher",active:true,role:"DOCENTE",accountType:"INDIVIDUAL",schoolId:"school"})},course:{findUnique:async()=>({id:"course",schoolId:"school",school:{},name:"1° Medio",level:"1° Medio",track:"HC",academicYearId:"year",teachingAssignments:[]})},learningObjective:{findMany:async()=>[{id:"oa",code:"OA 01",text:"Analizar transformaciones históricas"}]},assessment:{create:async({data})=>{calls.saved.push(data);return {id:"exam",...data}}}};
 const mocks={"next/server":{NextResponse:{json:(body,opts={})=>({body,status:opts.status||200})}},"../../../lib/prisma":{prisma},"../../../lib/auth":{getSession:async()=>({id:"teacher"})},"../../../lib/ai-entitlement":{reserveAiUse:async()=>{calls.reserve++;return{ok:true,reserved:true}},releaseAiUse:async()=>{calls.release++}},"../../../lib/generate-educational-image":{generateEducationalImage:async()=>{calls.image++;return image}},"../../../lib/assessment-visual":visual,"../../../lib/assessment-difficulty":difficulty};
 const route=loadTs("app/api/ai-assessment/route.ts",mocks);
 const req={json:async()=>({courseId:"course",subject:"Historia, Geografía y Ciencias Sociales",objectiveIds:["oa"],questions:3,totalScore:6,itemScores:[2,2,2],type:"SUMMATIVE",instrument:"Prueba mixta",difficultyLevel:"Mixta",difficultyDistribution:{Baja:30,Media:40,Alta:30},includeImages:true,visualMode:mode,maxVisuals:3})};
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
