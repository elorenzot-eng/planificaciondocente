const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const {inflateRawSync}=require("node:zlib");
const headerModule={exports:{}};
new Function("exports","module",ts.transpileModule(fs.readFileSync("lib/assessment-header.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(headerModule.exports,headerModule);
const {assessmentHeader,assessmentContext}=headerModule.exports;
const page=fs.readFileSync("app/page.tsx","utf8");
const css=fs.readFileSync("app/globals.css","utf8");
const exportSource=page.slice(page.indexOf("async function downloadAssessmentWord"),page.indexOf("function assessmentDocumentSubject"));
const code=ts.transpileModule(exportSource,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText;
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
function harness(){
 let blob,filename,clicked=false,removed=false;
 const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=","base64");
 const url={createObjectURL:b=>{blob=b;return "blob:test"},revokeObjectURL:()=>{}};
 const doc={createElement:()=>({style:{},set download(v){filename=v},click(){clicked=true},remove(){removed=true}}),body:{appendChild:()=>{}}};
 const fn=new Function("require","URL","document","assessmentVisualPng","difficultySummary","difficultyBands","assessmentCorrectAnswer","setTimeout","assessmentHeader",code+";return downloadAssessmentWord")(require,url,doc,async x=>x.visual?{bytes:new Uint8Array(png),width:100,height:100}:null,x=>x?"Mixta: Baja 30%, Media 40%, Alta 30%":"",["Baja","Media","Alta"],x=>x.respuestaCorrecta,fn=>fn(),assessmentHeader);
 return {fn,result:async()=>({bytes:Buffer.from(await blob.arrayBuffer()),filename,clicked,removed,type:blob.type})}
}
test("actual DOCX download creates editable student and teacher files, preserves images, and protects the answer key",async()=>{
 const p={encabezado:{schoolName:"Colegio",assessmentLabel:"Evaluación"},instrucciones:"Lee y responde",configuracionDificultad:{cantidades:{Baja:1,Media:1,Alta:0}},items:[{numero:1,enunciado:"Analiza este mapa",puntaje:2,alternativas:["Opción uno","Opción dos"],visual:true,respuestaCorrecta:"CLAVE-EXCLUSIVA",oa:"HI2M OA 08"}],pautaCorreccion:"PAUTA-EXCLUSIVA"};
 for(const showAnswers of [false,true]){
  const {fn,result}=harness();await fn(p,"Historia",showAnswers);const r=await result();
  assert.equal(r.clicked,true);assert.equal(r.removed,true);assert.match(r.filename,showAnswers?/Pauta_Docente\.docx$/:/Estudiante\.docx$/);
  assert.equal(r.type,"application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const xml=unzip(r.bytes,"word/document.xml").toString("utf8");assert.match(xml,/Analiza este mapa/);assert.match(xml,/Historia/);assert.ok(unzip(r.bytes,/^word\/media\/.*\.png$/).length>0);
  if(showAnswers){assert.match(xml,/CLAVE-EXCLUSIVA/);assert.match(xml,/PAUTA-EXCLUSIVA/);assert.match(xml,/Grado de dificultad/)}else{assert.doesNotMatch(xml,/CLAVE-EXCLUSIVA|PAUTA-EXCLUSIVA/)}
 }
});
test("saved evaluations are recovered using a read-only request and re-exported without generating again",async()=>{
 const source=page.slice(page.indexOf("function assessmentDocumentSubject"),page.indexOf("function AssessmentWordActions"));
 const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
 let calls=[];const saved={content:{items:[{numero:1}]},objectives:[{objective:{subject:"Historia"}}]};
 const get=new Function("fetch","assessmentContext",js+";return savedAssessmentForWord")(async (url,options)=>{calls.push([url,options]);return {ok:true,json:async()=>({document:saved})}},assessmentContext);
 assert.deepEqual(await get({id:"saved/1"}),{content:saved.content,subject:"Historia",context:assessmentContext(saved,"Historia")});
 assert.deepEqual(calls,[["/api/my-folder?id=saved%2F1&kind=assessment",{cache:"no-store"}]]);
 assert.match(page,/AssessmentWordActions getDocument=\{\(\)=>savedAssessmentForWord\(x\)\}/);
 assert.match(page,/AssessmentWordActions key=\{opened.id\}/);
});
test("Word actions are the first visible options, wrap within the preview and fit narrow mobile screens",()=>{
 const component=page.slice(page.indexOf("function RealAssessmentGenerator"),page.indexOf("function downloadPlanningPdf"));
 const controls=component.slice(component.indexOf('className="actions noPrint assessmentExportActions"'),component.indexOf('Agregar o reemplazar imágenes'));
 assert.ok(controls.indexOf("AssessmentWordActions")>=0);
 assert.ok(controls.indexOf("AssessmentWordActions")<controls.indexOf("PDF estudiante"));
 assert.match(css,/\.assessmentExportActions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\.assessmentWordActions>button\{[^}]*min-width:0;max-width:100%;white-space:normal/);
 assert.match(css,/@media screen and \(max-width:360px\)\{[\s\S]*?\.assessmentExportActions,\.assessmentWordActions\{grid-template-columns:minmax\(0,1fr\)/);
 assert.match(page,/Preparando Word editable/);
});

test("student and teacher DOCX include the standard identification fields and configured cut score",async()=>{
 const p={encabezado:{schoolName:"Colegio de prueba",teacherName:"Profesora de prueba",asignatura:"Matemática",curso:"4° Básico",tipo:"SUMMATIVE"},objetivoEvaluacion:"Resolver problemas",contenidosEvaluar:["Fracciones"],criterios:["Aplica procedimientos"],instrucciones:"Responde",configuracionSumativa:{puntajeTotal:40,porcentajeExigencia:60,puntajeAprobacion:24},items:[{enunciado:"Calcula",puntaje:2,respuestaCorrecta:"RESPUESTA_RESERVADA"}]};
 for(const showAnswers of [false,true]){
  const {fn,result}=harness();await fn(p,"",showAnswers,{objectives:[{code:"OA 01",text:"Objetivo oficial"}]});
  const xml=unzip((await result()).bytes,"word/document.xml").toString("utf8");
  for(const label of ["Colegio de prueba","Matemática","Profesora de prueba","Nombre alumno","Curso","4° Básico","Fecha","Puntaje total","40 pts.","Puntaje de corte","24 pts.","Puntaje obtenido","Nota","60%","Objetivo de la evaluación","Contenidos a evaluar","Fracciones","Criterios e indicadores de la evaluación","Instrucciones","OA 01"])assert.ok(xml.includes(label),label);
  assert.match(xml,/<w:tbl>/);assert.equal(xml.includes("RESPUESTA_RESERVADA"),showAnswers);
 }
});
