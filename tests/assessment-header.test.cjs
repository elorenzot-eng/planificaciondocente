const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
function load(file,mocks={}){
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const m={exports:{}};new Function("require","exports","module",code)(name=>mocks[name]||require(name),m.exports,m);return m.exports;
}
const lib=load("lib/assessment-header.ts"),{assessmentHeader,assessmentContext}=lib;
const Header=load("components/AssessmentHeader.tsx",{"../lib/assessment-header":lib}).default;
const fields=(p,c)=>Object.fromEntries(assessmentHeader(p,c).rows.flat().map(f=>[f.label,f.value]));
test("standard identification is complete, with student-specific fields always blank",()=>{
 const p={encabezado:{schoolName:"Colegio",teacherName:"Docente",asignatura:"Historia",curso:"1° Medio",tipo:"SUMMATIVE",studentName:"No exponer"},configuracionSumativa:{puntajeTotal:25,porcentajeExigencia:60,puntajeAprobacion:99}};
 const f=fields(p,{subject:"Otra asignatura",course:"Otro curso",type:"SUMMATIVE"});
 assert.deepEqual(f,{"Asignatura":"Historia","Nombre docente":"Docente","Nombre alumno(a)":"","Curso":"1° Medio","Fecha":"","Puntaje total":"25 pts.","Puntaje de corte":"15 pts.","Puntaje obtenido":"","Nota":"","Exigencia":"60%"});
});
test("diagnostic and formative evaluations do not inherit fictitious cut or grade",()=>{
 for(const type of ["DIAGNOSTIC","FORMATIVE"]){
  const p={items:[{puntaje:1},{puntaje:2.5}],configuracionSumativa:{puntajeTotal:99,porcentajeExigencia:60,puntajeAprobacion:59.4}};
  const f=fields(p,{type});assert.equal(f["Puntaje total"],"3,5 pts.");assert.equal(f["Puntaje de corte"],"");assert.equal(f.Exigencia,"");assert.equal(f.Nota,"");
 }
 assert.equal(fields({items:[{puntaje:2},{}]},{} )["Puntaje total"],"");
});
test("saved legacy documents preserve their context, with no invented school, year or teacher",()=>{
 const doc={type:"DIAGNOSTIC",course:{name:"4° Básico",school:{name:"Escuela"},academicYear:{year:2027}},user:{name:"Docente",role:"DOCENTE"},objectives:[{objective:{code:"OA 1",text:"Objetivo"}}]};
 const c=assessmentContext(doc,"Ciencias");assert.equal(c.teacher,"Docente");assert.equal(c.school,"Escuela");assert.equal(c.year,2027);
 const h=assessmentHeader({},c);assert.equal(h.title,"EVALUACIÓN DIAGNÓSTICA");assert.equal(h.school,"Escuela");
 assert.equal(fields({},c).Curso,"4° Básico");
 assert.equal(assessmentContext({course:{school:{name:"Espacio personal de Usuario"}},user:{role:"DIRECTOR",name:"Director"}}).school,"");
 assert.equal(assessmentContext({user:{role:"DIRECTOR",name:"Director"}}).teacher,"");
});
test("actual HTML header renders the same ten fields and has no correction key",()=>{
 const p={encabezado:{teacherName:"Docente",asignatura:"Historia"},items:[{puntaje:3,respuestaCorrecta:"SECRETO"}]};
 const html=renderToStaticMarkup(React.createElement(Header,{p,context:{course:"2° Medio",type:"SUMMATIVE"}}));
 for(const x of ["Asignatura","Nombre docente","Nombre alumno(a)","Curso","Fecha","Puntaje total","Puntaje de corte","Puntaje obtenido","Nota","Exigencia","Historia","2° Medio","3 pts."])assert.ok(html.includes(x),x);
 assert.doesNotMatch(html,/SECRETO/);assert.equal((html.match(/class="assessmentStandardField"/g)||[]).length,8);
 const page=fs.readFileSync("app/educantay-client.tsx","utf8");
 assert.match(page,/<AssessmentHeader p=\{p\} context=\{resultContext\}\/>/);
 assert.match(page,/const print=\(mode:"student"\|"key"\)=>\{setEditing\(false\);setPrintMode\(mode\)/);
 assert.match(page,/<AssessmentHeader p=\{p\} context=\{assessmentContext\(opened,assessmentDocumentSubject\(opened\)\)\}/);
});
