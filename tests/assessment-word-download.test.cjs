const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const {inflateRawSync}=require("node:zlib");
function load(file,mocks={}){
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function("require","exports","module",code)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),mod.exports,mod);return mod.exports;
}
const header=load("lib/assessment-header.ts");
const format=load("lib/assessment-export-format.ts");
const visual=load("lib/assessment-visual.ts",{"./assessment-visual-glyphs":load("lib/assessment-visual-glyphs.ts")});
const difficulty=load("lib/assessment-difficulty.ts");
const instruments=load("lib/assessment-instruments.ts");
const word=load("lib/assessment-word.server.ts",{"./assessment-header":header,"./assessment-instruments":instruments,"./assessment-export-format":format,"./assessment-visual":visual,"./assessment-difficulty":difficulty});
const page=fs.readFileSync("app/educantay-client.tsx","utf8");
const css=fs.readFileSync("app/globals.css","utf8");
function unzip(file,entry){
 const end=file.lastIndexOf(Buffer.from([0x50,0x4b,0x05,0x06]));assert.ok(end>=0,"ZIP end record");
 let p=file.readUInt32LE(end+16);const count=file.readUInt16LE(end+10);
 for(let i=0;i<count;i++){
  assert.equal(file.readUInt32LE(p),0x02014b50);
  const len=file.readUInt16LE(p+28),extra=file.readUInt16LE(p+30),comment=file.readUInt16LE(p+32);
  const name=file.toString("utf8",p+46,p+46+len);
  if(typeof entry==="string"?name===entry:entry.test(name)){
   const size=file.readUInt32LE(p+20),method=file.readUInt16LE(p+10),offset=file.readUInt32LE(p+42);
   const from=offset+30+file.readUInt16LE(offset+26)+file.readUInt16LE(offset+28);
   const content=file.subarray(from,from+size);return method===8?inflateRawSync(content):content;
  }p+=46+len+extra+comment;
 }throw Error("ZIP file not found: "+entry)
}
const saved={
 id:"saved/1",type:"SUMMATIVE",userId:"teacher-1",user:{role:"DOCENTE",name:"Docente de prueba"},course:{name:"2° Medio",school:{name:"Liceo de prueba"},academicYear:{year:2026}},objectives:[{objective:{code:"HI2M OA 08",subject:"Historia, Geografía y Ciencias Sociales",text:"Analizar procesos históricos"}}],
 content:{encabezado:{schoolName:"Liceo de prueba",assessmentLabel:"EVALUACIÓN ESCRITA"},objetivoEvaluacion:"Analizar historia",contenidosEvaluar:["Entreguerras","Cultura de masas"],criterios:["Reconocimiento conceptual","Análisis histórico"],instrucciones:["Lee atentamente","Marca una alternativa"],configuracionSumativa:{puntajeTotal:40,porcentajeExigencia:60,puntajeAprobacion:24},configuracionDificultad:{nivel:"Mixta",porcentajes:{Baja:30,Media:40,Alta:30},cantidades:{Baja:1,Media:1,Alta:0}},items:[{numero:1,enunciado:"Analiza este mapa",puntaje:2,alternativas:["A. Opción uno","B) Opción dos",{letra:"C",texto:"C. C. Tercera alternativa"}],visual:{tipo:"rectangulo",base:8,altura:4},respuestaCorrecta:"CLAVE-EXCLUSIVA",oa:"HI2M OA 08"}],pautaCorreccion:"PAUTA-EXCLUSIVA"}
};
test("real server DOCX includes the reference format, correct alternatives, editable fields, images and protected answers",async()=>{
 for(const showAnswers of [false,true]){
  const bytes=await word.buildAssessmentWord(saved,showAnswers);
  const xml=unzip(bytes,"word/document.xml").toString("utf8");
  for(const label of ["Liceo de prueba","Asignatura: Historia, Geografía y Ciencias Sociales","Profesor(a): Docente de prueba","Nombre alumno(a)","Curso","2° Medio","Fecha","Puntaje Total","40 pts.","Puntaje de Corte","24 pts.","Puntaje Obtenido","Nota","60%","1.- Objetivo de la Evaluación","2.- Contenidos a evaluar","3.- Criterios e indicadores de la evaluación","4.- Instrucciones:","HI2M OA 08","Analiza este mapa","A) Opción uno","B) Opción dos","C) Tercera alternativa"])assert.ok(xml.includes(label),label);
  assert.doesNotMatch(xml,/A\) A\.|B\) B\)|C\) C\./);
  assert.ok(unzip(bytes,/^word\/media\/.*\.png$/).length>0);
  assert.match(xml,/<w:tbl>/);assert.match(xml,/<w:sz w:val="32"/);
  const meta=unzip(bytes,"docProps/core.xml").toString("utf8");assert.match(meta,/2026-12-28-v6/);
  if(showAnswers){assert.match(xml,/CLAVE-EXCLUSIVA/);assert.match(xml,/PAUTA-EXCLUSIVA/);assert.match(xml,/Grado de dificultad/)}else{assert.doesNotMatch(xml,/CLAVE-EXCLUSIVA|PAUTA-EXCLUSIVA/)}
 }
});
test("legacy documents without content or objective retain the four section headings and use real relation metadata",async()=>{
 const bytes=await word.buildAssessmentWord({...saved,content:{encabezado:{},items:[{enunciado:"Pregunta",alternativas:["A. Primera","B. Segunda"],puntaje:2}]}},false);
 const xml=unzip(bytes,"word/document.xml").toString("utf8");
 for(const label of ["Liceo de prueba","Profesor(a): Docente de prueba","Asignatura: Historia, Geografía y Ciencias Sociales","Puntaje de Corte","1.- Objetivo de la Evaluación","2.- Contenidos a evaluar","3.- Criterios e indicadores de la evaluación","4.- Instrucciones:"])assert.ok(xml.includes(label),label);
});
test("actual export endpoint returns versioned no-cache DOCX, enforces scope and never charges AI",async()=>{
 let user={id:"teacher-1",active:true,role:"DOCENTE",schoolId:"school-1",organizationId:"org-1"},session={id:"teacher-1"},calls=[];
 const prisma={user:{findUnique:async()=>user},assessment:{findFirst:async({where})=>{calls.push(where);return where.id===saved.id&&(where.userId==="teacher-1"||where.course?.schoolId==="school-1"||where.course?.school?.organizationId==="org-1"||user.role==="SUPERADMIN")?saved:null;}}};
 const route=load("app/api/assessment-export/route.ts",{"next/server":{NextResponse:{json:(o,opts)=>Response.json(o,opts)}},"../../../lib/auth":{getSession:async()=>session},"../../../lib/prisma":{prisma},"../../../lib/assessment-word.server":word});
 const req=(id=saved.id,version="student")=>new Request("https://educantay.cl/api/assessment-export?"+new URLSearchParams({id,version}));
 const r=await route.GET(req());
 assert.equal(r.status,200);assert.equal(r.headers.get("Content-Type"),word.ASSESSMENT_WORD_MIME);assert.match(r.headers.get("Cache-Control"),/no-store/);assert.equal(r.headers.get("X-EducAntay-Assessment-Format"),"2026-12-28-v6");assert.match(r.headers.get("Content-Disposition"),/Formato_v6_Estudiante.docx/);
 assert.doesNotMatch(unzip(Buffer.from(await r.arrayBuffer()),"word/document.xml").toString("utf8"),/CLAVE-EXCLUSIVA/);
 assert.deepEqual(calls[0],{id:saved.id,userId:"teacher-1"});
 user={...user,id:"other"};assert.equal((await route.GET(req())).status,404);
 user={...user,role:"DIRECTOR"};assert.equal((await route.GET(req())).status,200);assert.deepEqual(calls.at(-1),{id:saved.id,course:{schoolId:"school-1"}});
 user={...user,schoolId:null};assert.equal((await route.GET(req())).status,403);
 user={...user,role:"SOSTENEDOR",organizationId:"org-1"};const teacher=await route.GET(req(saved.id,"teacher"));assert.equal(teacher.status,200);assert.match(unzip(Buffer.from(await teacher.arrayBuffer()),"word/document.xml").toString("utf8"),/CLAVE-EXCLUSIVA/);
 session=null;assert.equal((await route.GET(req())).status,401);
});
test("client download uses only the versioned server endpoint for both new and saved evaluations",async()=>{
 const a=page.indexOf("async function downloadAssessmentWord");const b=page.indexOf("function AssessmentWordActions",a);
 const compiled=ts.transpileModule(page.slice(a,b),{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
 let calls=[],filename,clicked=false;
 const fn=new Function("fetch","URL","document","setTimeout",compiled+";return downloadAssessmentWord")(async(url,opts)=>{calls.push([url,opts]);return new Response(new Blob(["docx"]),{headers:{"X-EducAntay-Assessment-Format":"2026-12-28-v6"}})},{createObjectURL:()=>"blob:word",revokeObjectURL:()=>{}},{createElement:()=>({style:{},set download(v){filename=v},click(){clicked=true},remove(){}}),body:{appendChild(){}}},f=>f());
 await fn(saved.id,false);assert.ok(clicked);assert.match(filename,/Formato_v6_Estudiante.docx/);assert.deepEqual(calls,[["/api/assessment-export?id=saved%2F1&version=student",{cache:"no-store"}]]);
 assert.match(page,/<AssessmentWordActions key=\{result.id\} assessmentId=\{result.id\}/);
 assert.match(page,/<AssessmentWordActions key=\{opened.id\} assessmentId=\{opened.id\}/);
 assert.match(page,/<AssessmentWordActions assessmentId=\{x.id\}/);
});
test("Word actions are the first visible options and fit narrow mobile screens",()=>{
 const component=page.slice(page.indexOf("function RealAssessmentGenerator"),page.indexOf("function downloadPlanningPdf"));
 const controls=component.slice(component.indexOf('className="actions noPrint assessmentExportActions"'),component.indexOf('Agregar o reemplazar imágenes'));
 assert.ok(controls.indexOf("AssessmentWordActions")>=0);assert.ok(controls.indexOf("AssessmentWordActions")<controls.indexOf("PDF estudiante"));
 assert.match(css,/\.assessmentExportActions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.assessmentWordActions>button\{[^}]*min-width:0;max-width:100%;white-space:normal/);
 assert.match(css,/@media screen and \(max-width:360px\)\{[\s\S]*?\.assessmentExportActions,\.assessmentWordActions\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(page,/Preparando Word editable/);
});

test("root page is rendered dynamically so it does not point to stale client bundles",()=>{
 const root=fs.readFileSync("app/page.tsx","utf8");
 assert.match(root,/export const dynamic = "force-dynamic"/);
 assert.match(root,/export const revalidate = 0/);
 assert.doesNotMatch(root,/"use client"/);
});

const visibleInstructions=[
 "Lee atentamente cada enunciado antes de responder.",
 "Responde todos los ítems de selección múltiple marcando una sola alternativa.",
 "En los ítems de respuesta abierta, fundamenta tus ideas con conceptos científicos y ejemplos pertinentes.",
 "Revisa tus respuestas antes de entregar la prueba.",
 "Cada ítem tiene un puntaje de 2 puntos."
];
const legacyInstructions={
 encabezado:{rotulo:"EVALUACIÓN SUMATIVA",unidad:"Seguridad, Prevención y Autocuidado",colegio:"Colegio de prueba",duracion:"60 minutos",profesor:"Docente de prueba",anioEscolar:"2027",departamento:"Ciencias de la ciudadanía"},
 indicacionesEstudiante:visibleInstructions,
 indicacionesDocente:["SOLO-DOCENTE"],
 pautaCorreccion:"CLAVE-NO-IMPRIMIR"
};
test("instruction normalization supports the reported nested format, serialized and fenced JSON, plain text and arrays",()=>{
 for(const input of [legacyInstructions,JSON.stringify(legacyInstructions),"```json\n"+JSON.stringify(legacyInstructions)+"\n```",visibleInstructions,visibleInstructions.join("\n")]){
  assert.deepEqual(format.assessmentInstructionLines(input),visibleInstructions);
 }
 assert.deepEqual(format.assessmentInstructionLines({instrucciones:{indicacionesEstudiante:[{texto:"Lee."},{instruccion:"Responde."},"Lee."]}}),["Lee.","Responde."]);
 assert.deepEqual(format.assessmentInstructionLines({encabezado:{colegio:"No mostrar"},indicacionesDocente:["No mostrar"],respuestaCorrecta:"No mostrar"}),[]);
 assert.deepEqual(format.assessmentInstructionLines('{"encabezado":{'),[]);
 assert.deepEqual(format.assessmentStudentInstructions({instrucciones:{},indicacionesEstudiante:["Lee."]}),["Lee."]);
});
test("legacy instructions appear as separate readable paragraphs in real Word and preview/PDF markup",async()=>{
 const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
 const component=load("components/AssessmentInstructions.tsx",{"../lib/assessment-export-format":format}).default;
 for(const input of [legacyInstructions,JSON.stringify(legacyInstructions)]){
  const content={...saved.content,instrucciones:input};
  for(const teacher of [false,true]){
   const xml=unzip(await word.buildAssessmentWord({...saved,content},teacher),"word/document.xml").toString("utf8");
   const instructions=xml.slice(xml.indexOf("4.- Instrucciones:"),xml.indexOf("Ítems"));
   for(const line of visibleInstructions)assert.ok(instructions.includes(line+"</w:t></w:r></w:p>"),line);
   assert.doesNotMatch(instructions,/encabezado|indicacionesEstudiante|SOLO-DOCENTE|CLAVE-NO-IMPRIMIR|rotulo|\{"/);
  }
  const html=renderToStaticMarkup(React.createElement(component,{content}));
  assert.match(html,/<h3>4.- Instrucciones:<\/h3>/);
  for(const line of visibleInstructions)assert.ok(html.includes("<p>"+line+"</p>"),line);
  assert.doesNotMatch(html,/encabezado|indicacionesEstudiante|SOLO-DOCENTE|CLAVE-NO-IMPRIMIR/);
 }
 const invalid=renderToStaticMarkup(React.createElement(component,{content:{instrucciones:'{"encabezado":{'}}));
 assert.match(invalid,/<p>_+<\/p>/);
 assert.doesNotMatch(invalid,/encabezado/);
 assert.equal((page.match(/<AssessmentInstructions content=\{p\}\/>/g)||[]).length,2);
});

test("real exported chart includes legible glyph pixels for title, axis and category labels at print resolution",async()=>{
 const graph={tipo:"barras",titulo:"Fuentes consultadas por estudiantes",unidad:"Estudiantes",datos:[
  {etiqueta:"Profesional de salud",valor:18},{etiqueta:"Familia",valor:12},{etiqueta:"Internet",valor:10},{etiqueta:"Redes sociales",valor:7}
 ]};
 const content={...saved.content,items:[{numero:1,enunciado:"Interpreta el gráfico",puntaje:2,visual:graph}]};
 const png=unzip(await word.buildAssessmentWord({...saved,content},false),/^word\/media\/.*\.png$/);
 const sharp=require("sharp");
 const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
 assert.ok(info.width>=1200);assert.ok(info.height>=800);
 const dark=(x0,y0,x1,y1)=>{
  let total=0;for(let y=Math.floor(y0*info.height);y<Math.floor(y1*info.height);y++)for(let x=Math.floor(x0*info.width);x<Math.floor(x1*info.width);x++){
   const n=(y*info.width+x)*info.channels;
   if(data[n]<65&&data[n+1]<80&&data[n+2]<100)total++;
  }
  return total;
 };
 assert.ok(dark(.18,.02,.82,.10)>100,"title glyphs");
 assert.ok(dark(.02,.14,.10,.82)>100,"axis numbers");
 assert.ok(dark(.12,.83,.97,.95)>100,"category labels");
 assert.doesNotMatch(visual.assessmentVisualSvg(graph),/<text\b/);
});

const {fixtures:instrumentFixtures}=require("./fixtures/assessment-instruments.cjs");
for(const [instrument,response] of Object.entries(instrumentFixtures)){
 test("Word student/teacher and browser/PDF output for "+instrument,async()=>{
  const spec=instruments.instrumentSpec(instrument);
  const content=structuredClone(response);
  assert.equal(instruments.normalizeAssessmentInstrument(content,{instrument,count:spec.kind==="anecdote"?1:3,codes:["OA 01"],total:spec.kind==="anecdote"?undefined:10}).ok,true);
  const sections=instruments.assessmentInstrumentSections(content);
  if(spec.kind!=="questions"){
   const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
   const component=load("components/AssessmentStructuredInstrument.tsx",{"../lib/assessment-instruments":instruments}).default;
   const html=renderToStaticMarkup(React.createElement(component,{content}));
   for(const section of sections)assert.ok(html.includes(section.title),section.title);
   assert.doesNotMatch(html,/NO INVENTAR RESULTADO|&quot;indicadores&quot;|&quot;rubricaMatriz&quot;/);
  }
  for(const teacher of [false,true]){
   const xml=unzip(await word.buildAssessmentWord({...saved,content},teacher),"word/document.xml").toString("utf8");
   assert.match(xml,/Nombre alumno\(a\)/);
   if(spec.kind==="questions"){assert.match(xml,/Ítems/);assert.match(xml,/pts\./)}
   else{
    sections.forEach(section=>assert.ok(xml.includes(section.title),section.title));
    if(sections.some(s=>s.columns))assert.match(xml,/<w:tblHeader/);
    assert.doesNotMatch(xml,/NO INVENTAR RESULTADO|&quot;indicadores&quot;|&quot;rubricaMatriz&quot;/);
   }
  }
 });
}

test("standalone rubric without an activity is still visible in both PDF markup and the real Word export",async()=>{
 const p=structuredClone(instrumentFixtures["Rúbrica"]);delete p.actividad;
 assert.equal(instruments.normalizeAssessmentInstrument(p,{instrument:"Rúbrica",count:3,codes:["OA 01"],total:10}).ok,true);
 const sections=instruments.assessmentInstrumentSections(p);
 const rubric=sections.find(s=>s.title==="Rúbrica de evaluación");
 assert.equal(rubric.columns.length,5);assert.equal(rubric.rows.length,3);
 assert.match(sections.find(s=>s.title==="Actividad evaluada").fields[0].value,/^_+$/);
 const component=load("components/AssessmentStructuredInstrument.tsx",{"../lib/assessment-instruments":instruments}).default;
 const html=require("react-dom/server").renderToStaticMarkup(require("react").createElement(component,{content:p}));
 assert.match(html,/Rúbrica de evaluación/);assert.match(html,/Fundamenta con fuentes/);
 for(const teacher of [false,true]){
  const xml=unzip(await word.buildAssessmentWord({...saved,content:p},teacher),"word/document.xml").toString("utf8");
  assert.match(xml,/Rúbrica de evaluación/);assert.match(xml,/Destacado/);assert.match(xml,/Fundamenta con fuentes/);
 }
});
