const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
function load(file,mocks={}){
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const m={exports:{}};new Function("require","exports","module",code)(name=>mocks[name]||require(name),m.exports,m);return m.exports;
}
const annual=load("lib/annual-planning.ts");
const {default:AnnualSessions,AnnualClassNextStep}=load("components/AnnualSessions.tsx",{"../lib/annual-planning":annual});
const noop=()=>{};
const plan=annual.buildAnnualPlan(annual.validateAnnualInput({year:2027,level:"1° Medio",subject:"Música",course:"1° A",firstMonday:"2027-03-01",calendarWeeks:4,hoursPerWeek:2,excludedWeeks:[],reserveWeeks:0,notes:"",sessionMinutes:90}),[{id:"o1",code:"OA 1",text:"Objetivo 1"},{id:"o2",code:"OA 2",text:"Objetivo 2"}],[{id:"u1",title:"Unidad 1",objectiveIds:["o1"]},{id:"u2",title:"Unidad 2",objectiveIds:["o2"]}]);
const render=(C,props)=>renderToStaticMarkup(React.createElement(C,props));
const next=(props={})=>render(AnnualClassNextStep,{saved:false,busy:false,canGenerate:true,saveLabel:"Guardar plan",onOpen:noop,...props});
const panel=(props={})=>render(AnnualSessions,{plan,planId:"saved-1",canGenerate:true,unitFilter:"",setUnitFilter:noop,onBusy:noop,blocked:false,onLesson:noop,...props});
const button=(html,label)=>{const m=html.match(new RegExp("<button[^>]*>"+label+"</button>"));assert.ok(m,"Missing "+label);return m[0];};
test("next step explains the save requirement and offers an immediate route only when saved",()=>{
 const preview=next();assert.match(preview,/Pulsa <strong>Guardar plan<\/strong>/);assert.doesNotMatch(preview,/Ir a planificación clase a clase/);
 assert.match(next({saveLabel:"Actualizar plan"}),/Pulsa <strong>Actualizar plan<\/strong>/);
 const saved=next({saved:true});assert.match(saved,/Tu distribución anual está guardada/);assert.doesNotMatch(button(saved,"Ir a planificación clase a clase ↓"),/disabled/);
 assert.match(button(next({saved:true,busy:true}),"Ir a planificación clase a clase ↓"),/disabled/);
});
test("session guide shows the three generation scopes, quota, resumability and exports",()=>{
 const all=panel();assert.match(all,/Cómo generar tus clases/);assert.match(all,/Generar unidad/);assert.match(all,/Generar año completo/);assert.match(all,/Generar esta clase/);assert.match(all,/cupo IA/);assert.match(all,/guard[a-z]+ automáticamente/);assert.match(all,/retomarlo/);assert.match(all,/Word horizontal/);assert.match(all,/Excel/);assert.match(all,/PDF/);
 assert.match(all,/4 clases en esta selección · 4 pendientes/);
 assert.doesNotMatch(button(all,"Generar año completo"),/disabled/);assert.doesNotMatch(button(all,"Generar esta clase"),/disabled/);
 const selected=panel({unitFilter:"u1"});assert.match(selected,/2 clases en esta selección · 2 pendientes/);assert.doesNotMatch(button(selected,"Generar unidad"),/disabled/);
});
test("unsaved, unavailable and busy states cannot start generation; the save link is visible only when needed",()=>{
 const unsaved=panel({planId:null});assert.match(unsaved,/href="#annual-save-plan"/);assert.match(button(unsaved,"Generar año completo"),/disabled/);assert.match(button(unsaved,"Generar esta clase"),/disabled/);
 const expired=panel({canGenerate:false});assert.match(expired,/Generación no disponible/);assert.match(button(expired,"Generar año completo"),/disabled/);assert.match(button(expired,"Generar esta clase"),/disabled/);
 const busy=panel({blocked:true});assert.match(button(busy,"Generar año completo"),/disabled/);assert.match(button(busy,"Generar esta clase"),/disabled/);
 assert.doesNotMatch(panel(),/href="#annual-save-plan"/);
});
test("annual result connects saved plans and Gantt unit actions to the session section without bypassing persistence",()=>{
 const source=fs.readFileSync("components/AnnualPlanning.tsx","utf8");
 assert.match(source,/id="annual-save-plan"/);assert.match(source,/AnnualClassNextStep saved=\{savedReady&&!!id\}/);assert.match(source,/onOpen=\{\(\)=>openSessions\(\)\}/);
 assert.match(source,/onClick=\{\(\)=>openSessions\(u.id\)\}/);assert.match(source,/getElementById\("annual-session-panel"\)\?\.scrollIntoView/);
 assert.match(source,/planId=\{savedReady\?id:null\} canGenerate=\{canGenerate\}/);
 assert.match(source,/annualFormShortcut/);assert.match(source,/Revisar distribución y guardar/);assert.match(source,/id="annual-result"/);
});
test("generated lessons stay visible and the remaining count excludes them",()=>{
 const m={minutos:30,actividadesDocente:"Orientar",actividadesEstudiantes:"Practicar"};
 const lesson={titulo:"Clase 1",objetivoClase:"Aprender",indicadores:["Identifica"],inicio:m,desarrollo:m,cierre:m,recursos:["Guía"],evaluacionFormativa:"Observación",dua:[],evidencia:"Ejercicio",ticketSalida:"Pregunta"};
 const withLesson=panel({plan:{...plan,lessons:{s1:lesson}}});
 assert.match(withLesson,/4 sesiones previstas · 1 generadas/);assert.match(withLesson,/4 clases en esta selección · 3 pendientes/);
 assert.doesNotMatch(button(withLesson,"Word horizontal"),/disabled/);
 assert.match(withLesson,/Descargar esta clase en Word/);
});
