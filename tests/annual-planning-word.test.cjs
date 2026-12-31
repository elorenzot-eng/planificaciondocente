const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),JSZip=require("jszip");
function load(file,mocks={}){
 const code=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const m={exports:{}};new Function("require","exports","module",code)(name=>mocks[name]||require(name),m.exports,m);return m.exports;
}
const annual=load("lib/annual-planning.ts");
const {createAnnualPlanningWord}=load("lib/annual-planning-word.ts",{"./annual-planning":annual});
const teacher="Lorenzo Rojas Tabilo";
const fixture=(overrides={})=>annual.buildAnnualPlan(annual.validateAnnualInput({year:2027,level:"1° Medio",subject:"Artes Musicales",course:"1° Medio A",firstMonday:"2027-03-01",calendarWeeks:6,hoursPerWeek:2,excludedWeeks:[3],reserveWeeks:1,notes:"Instrumentos disponibles y trabajo colaborativo.",sessionMinutes:90,dua:["representacion"],unitOrder:["u2","u1"],...overrides}),[{id:"o1",code:"MU1M OA 1",text:"Apreciar y analizar manifestaciones musicales de distintos contextos culturales."},{id:"o2",code:"MU1M OA 2",text:"Interpretar repertorio musical de manera individual y colectiva, con atención a la expresión y a la escucha."}],[{id:"u1",title:"Unidad 1: Escucha musical",objectiveIds:["o1"]},{id:"u2",title:"Unidad 2: Interpretación y creación musical",objectiveIds:["o2"]}]);
const lesson=n=>({titulo:"Título "+n,objetivoClase:"Interpretar y reflexionar sobre la música.",indicadores:["Identifica características musicales","Participa en la interpretación colectiva"],inicio:{minutos:15,actividadesDocente:"Presentar el propósito y activar conocimientos previos.",actividadesEstudiantes:"Escuchar y compartir experiencias."},desarrollo:{minutos:60,actividadesDocente:"Modelar una actividad de interpretación y acompañar la práctica.",actividadesEstudiantes:"Ensayar en grupos, intercambiar opiniones y presentar una interpretación."},cierre:{minutos:15,actividadesDocente:"Orientar la reflexión.",actividadesEstudiantes:"Compartir conclusiones."},recursos:["Instrumentos musicales","Guía de trabajo"],dua:["Representación visual y auditiva"],evaluacionFormativa:"Observación y retroalimentación.",evidencia:"Interpretación colectiva.",ticketSalida:"¿Qué aprendiste hoy?"});
async function xml(plan,teacherName=teacher,sample=false){
 const buffer=Buffer.from(await (await createAnnualPlanningWord(plan,teacherName)).arrayBuffer());
 if(sample&&process.env.ANNUAL_WORD_SAMPLE)fs.writeFileSync(process.env.ANNUAL_WORD_SAMPLE,buffer);
 if(sample==="timeline"&&process.env.ANNUAL_WORD_TIMELINE_SAMPLE)fs.writeFileSync(process.env.ANNUAL_WORD_TIMELINE_SAMPLE,buffer);
 const zip=await JSZip.loadAsync(buffer);return zip.file("word/document.xml").async("string");
}
function inOrder(doc,strings){let i=-1;for(const s of strings){const next=doc.indexOf(s,i+1);assert.ok(next>i,"Missing or out of order: "+s);i=next}}
test("annual Word: cover, ordered editable sections, portrait/landscape and partial progress",async()=>{
 const plan=fixture(),sessions=annual.annualSessions(plan);
 assert.equal(sessions.length,4);
 const doc=await xml({...plan,lessons:{[sessions[3].id]:lesson(4),[sessions[1].id]:lesson(2)}},teacher,true);
 inOrder(doc,["PLANIFICACIÓN DE LA ASIGNATURA","Artes Musicales","Curso: 1° Medio A","Nombre del profesor: "+teacher,"Año escolar: 2027","Cronograma anual","Vista visual del cronograma anual","Diagrama Gantt","Distribución anual","Planificación anual clase a clase","Clase 2: Título 2","Clase 4: Título 4"]);
 assert.match(doc,/<w:pgSz[^>]*w:w="11906"[^>]*w:h="16838"/);
 assert.match(doc,/<w:pgSz[^>]*w:w="16838"[^>]*w:h="11906"/);
 assert.match(doc,/w:fill="D3E8F7"/);assert.ok((doc.match(/<w:tbl>/g)||[]).length>=6);
 assert.match(doc,/Sin clases/);assert.match(doc,/Reserva: reforzamiento, evaluación o contingencias/);
 assert.match(doc,/2 de 4 planificaciones generadas; 2 pendientes/);assert.match(doc,/>Pendiente</);
 assert.doesNotMatch(doc,/Clase 1: Título 1|Clase 3: Título 3/);
 const dist=doc.slice(doc.indexOf("Distribución anual"),doc.indexOf("Planificación anual clase a clase"));
 inOrder(dist,["Unidad 2: Interpretación y creación musical","MU1M OA 2","Interpretar repertorio musical","Unidad 1: Escucha musical","MU1M OA 1","Apreciar y analizar","Principios DUA seleccionados","Múltiples formas de representación","Instrumentos disponibles y trabajo colaborativo"]);
 assert.match(doc,/Objetivo de la clase/);assert.match(doc,/Actividades del docente/);assert.match(doc,/Actividades de los estudiantes/);assert.match(doc,/Evaluación formativa/);assert.match(doc,/¿Qué aprendiste hoy\?/);
});
test("annual Word: all 38 generated classes in order, independently of insertion order",async()=>{
 const plan=fixture({calendarWeeks:38,excludedWeeks:[],reserveWeeks:0});
 const sessions=annual.annualSessions(plan);assert.equal(sessions.length,38);
 const lessons=Object.fromEntries([...sessions].reverse().map(s=>[s.id,lesson(s.number)]));
 const doc=await xml({...plan,lessons});
 assert.match(doc,/38 de 38 planificaciones generadas; 0 pendientes/);
 assert.doesNotMatch(doc,/aún no tienen planificación detallada/);
 inOrder(doc,sessions.map(s=>"Clase "+s.number+": Título "+s.number+"</w:t>"));
 assert.equal((doc.match(/Clase \d+: Título \d+<\/w:t>/g)||[]).length,38);
});
test("annual Word: no fabricated lessons when none are generated; teacher required and course fallback",async()=>{
 const plan=fixture({course:""});
 const doc=await xml(plan);
 assert.match(doc,/Curso: 1° Medio/);assert.match(doc,/0 de 4 planificaciones generadas; 4 pendientes/);
 assert.doesNotMatch(doc,/Clase \d+: Título|Objetivo de la clase/);
 await assert.rejects(()=>createAnnualPlanningWord(plan,"   "),/nombre del profesor/);
});
test("annual UI passes the account name and offers the complete Word alongside class-only exports",()=>{
 const plan=fs.readFileSync("components/AnnualPlanning.tsx","utf8"),sessions=fs.readFileSync("components/AnnualSessions.tsx","utf8"),app=fs.readFileSync("app/educantay-client.tsx","utf8");
 assert.match(app,/<AnnualPlanning teacherName=\{user.name\|\|""\}/);
 assert.match(plan,/id="annual-word-teacher"/);assert.match(plan,/Descargar Word anual completo/);assert.match(plan,/downloadAnnualPlanningWord\(plan,teacherName\)/);assert.match(plan,/onDownloadAnnualWord=\{\(\)=>void downloadWord\(\)\}/);
 assert.match(sessions,/Word anual completo/);assert.match(sessions,/Word horizontal/);
});

function timeline(doc){const start=doc.indexOf("Vista visual del cronograma anual"),end=doc.indexOf("Diagrama Gantt",start);assert.ok(start>=0&&end>start);return doc.slice(start,end);}
test("annual Word: separate colored timeline for 38 weeks, with month labels, four color-coded units and totals",async()=>{
 const base=fixture({calendarWeeks:38,excludedWeeks:[18],reserveWeeks:2,unitOrder:["u2","u1","u3","u4"]});
 const plan=annual.buildAnnualPlan(base.input,[1,2,3,4].map(n=>({id:"o"+n,code:"OA "+n,text:"Objetivo completo de aprendizaje "+n})),[
  {id:"u1",title:"Unidad 1: Escucha musical, apreciación y análisis de distintas manifestaciones culturales",objectiveIds:["o1"]},
  {id:"u2",title:"Unidad 2: Interpretación y creación musical",objectiveIds:["o2"]},
  {id:"u3",title:"Unidad 3: Exploración sonora y composición",objectiveIds:["o3"]},
  {id:"u4",title:"Unidad 4: Presentación, reflexión y evaluación de proyectos musicales",objectiveIds:["o4"]},
  {id:"u0",title:"Unidad sin OA",objectiveIds:[]}
 ]);
 const doc=await xml(plan,teacher,"timeline"),visual=timeline(doc);
 inOrder(visual,["Unidad de aprendizaje","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Total","Unidad 2: Interpretación","Unidad 1: Escucha","Unidad 3: Exploración","Unidad 4: Presentación"]);
 for(const [unit,fill] of [["u2","11998E"],["u1","2563EB"],["u3","A78BFA"],["u4","D89B69"]]){
  const u=plan.units.find(u=>u.id===unit);
  const row=(visual.match(/<w:tr>[\s\S]*?<\/w:tr>/g)||[]).find(row=>row.includes(u.title));
  assert.ok(row,unit);assert.match(row,new RegExp('w:fill="'+fill+'"'));assert.ok(row.includes(">"+u.hours+" h</w:t>"));
 }
 assert.match(visual,/w:gridSpan w:val="[2-9]"/);
 assert.doesNotMatch(visual,/Unidad sin OA|D3E8F7/);
 assert.match(doc.slice(doc.indexOf("Diagrama Gantt")),/Unidad sin OA/);
});
test("annual Word: timeline does not color a month excluded from teaching; gaps and exact teaching totals are preserved",async()=>{
 const plan=annual.buildAnnualPlan(fixture({calendarWeeks:18,excludedWeeks:[6,7,8,9],reserveWeeks:0,unitOrder:["u1"]}).input,[{id:"o1",code:"OA 1",text:"Objetivo"}],[{id:"u1",title:"Unidad con interrupción",objectiveIds:["o1"]}]);
 const visual=timeline(await xml(plan));
 const row=(visual.match(/<w:tr>[\s\S]*?<\/w:tr>/g)||[]).find(row=>row.includes("Unidad con interrupción"));
 assert.ok(row);inOrder(row,['w:fill="11998E"','w:fill="F1F5F9"','w:fill="11998E"']);assert.ok(row.includes(">"+plan.teachingHours+" h</w:t>"));
 assert.match(row,/w:gridSpan w:val="[2-9]"/);assert.ok(!visual.includes("Diagrama Gantt"));
});
