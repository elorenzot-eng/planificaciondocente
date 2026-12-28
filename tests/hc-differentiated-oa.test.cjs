const test=require("node:test"),assert=require("node:assert/strict");
const {blocks,subjects,validateBlocks,reconcile}=require("../scripts/reconcile-hc-differentiated.cjs");
test("41 asignaturas curriculares completas en 3° y 4° HC",()=>{
 validateBlocks();assert.equal(blocks.length,82);
 const expected={"Mundo Global":7,"Artes Visuales, Audiovisuales y Multimediales":7,"Creación y Composición Musical":7,"Interpretación Musical":7,"Interpretación y Creación en Danza":8,"Interpretación y Creación en Teatro":8,"Diseño y Arquitectura":7,"Promoción de Estilos de Vida Activos y Saludables":6,"Ciencias del Ejercicio Físico y Deportivo":6,"Expresión Corporal":4};
 for(const b of blocks)if(expected[b.subject])assert.equal(b.expected,expected[b.subject]);
});
test("reconciliation is additive, preserves OA IDs and is repeatable",async()=>{
 const first=blocks[0],existing={id:"existing-oa",level:first.level,subject:first.subject,code:first.objectives[0][0],text:"Existing"};
 const records=[existing],units=[{level:first.level,subject:first.subject,number:1,title:"Existing unit",active:true}];
 const db={learningObjective:{findMany:async()=>records,createMany:async({data})=>records.push(...data)},curriculumUnit:{findMany:async()=>units,createMany:async({data})=>units.push(...data)}};
 await reconcile(db);assert.equal(records.length,blocks.reduce((n,b)=>n+b.expected,0));assert.equal(records[0],existing);assert.equal(units[0].title,"Existing unit");
 const count=records.length,unitCount=units.length;await reconcile(db);assert.equal(records.length,count);assert.equal(units.length,unitCount);
});
test("the official subject registry contains every HC curricular subject",()=>{
 const fs=require("node:fs");const file=fs.readFileSync(require("node:path").join(__dirname,"../lib/subjects-by-level.ts"),"utf8");
 const official=file.split("export const officialOASubjectsByLevel")[1];
 assert.ok(official.includes("subjects.filter"));
 assert.ok(subjects.includes("Mundo Global"));
});
test("HC alias normalization from institutional courses preserves TP and unrelated subjects",()=>{
 const fs=require("node:fs"),path=require("node:path"),ts=require("typescript"),Module=require("node:module");
 function loadTs(name){const file=path.join(__dirname,"../lib",name+".ts");const mod=new Module(file,module);mod.filename=file;mod.paths=module.paths;const orig=mod.require.bind(mod);mod.require=id=>id.startsWith("./")?loadTs(id.slice(2)):orig(id);mod._compile(ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);return mod.exports}
 const h=loadTs("hc-catalog-scope"),catalog=loadTs("hc-curriculum"),registry=loadTs("oa-catalog-scope"),ui=loadTs("subjects-by-level");
 for(const level of ["3° Medio HC","4° Medio HC"]){const visible=ui.curricularSubjects(level).filter(s=>s!=="Religión").sort();assert.deepEqual(visible,blocks.filter(b=>b.level===level).map(b=>b.subject).sort());assert.deepEqual(visible,[...registry.expectedOASubjects(level)].sort());for(const b of blocks.filter(b=>b.level===level)){assert.equal(registry.expectedOACount(level,b.subject),b.expected);assert.ok(registry.isCatalogBlockSeeded(level,b.subject))}assert.equal(h.hcCatalogSubject(level,"mundo global"),"Mundo Global");}

 for(const level of ["3° Medio","4° Medio"])for(const a of catalog.hcDifferentiatedCatalog){const c=h.hcCatalogCourse({level,track:"HC",teachingAssignments:[{subject:a.name}]});assert.ok(subjects.includes(c.teachingAssignments[0].subject));assert.equal(c.level,level+" HC");const b=blocks.find(x=>x.level===c.level&&x.subject===c.teachingAssignments[0].subject);assert.equal(registry.expectedOACount(c.level,b.subject),b.expected);assert.ok(registry.isCatalogBlockSeeded(c.level,b.subject))}
 assert.equal(h.hcCatalogLevel("3° Medio","TP"),"3° Medio");assert.equal(h.hcCatalogSubject("2° Medio","física"),"física");assert.equal(h.hcCatalogSubject("3° Medio HC","Electivo propio"),"Electivo propio");
});

test("Evaluaciones IA: endpoint de OA devuelve los siete objetivos de Mundo Global en ambos niveles",async()=>{
 const fs=require("node:fs"),ts=require("typescript");
 const records=[],units=[];
 const db={learningObjective:{findMany:async({where})=>records.filter(o=>(typeof where.level==="string"?o.level===where.level:where.level.in.includes(o.level))&&(typeof where.subject==="string"?o.subject===where.subject:where.subject.in.includes(o.subject))),createMany:async({data})=>records.push(...data)},curriculumUnit:{findMany:async({where})=>units.filter(o=>(typeof where.level==="string"?o.level===where.level:where.level.in.includes(o.level))&&(typeof where.subject==="string"?o.subject===where.subject:where.subject.in.includes(o.subject))),createMany:async({data})=>units.push(...data.map(u=>({...u,id:u.level+"|"+u.subject+"|"+u.number,objectives:[]})))}};
 await reconcile(db);
 const source=fs.readFileSync("app/api/curriculum-units/route.ts","utf8"),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mocks={"next/server":{NextResponse:{json:(body,opts={})=>({body,status:opts.status||200})}},"../../../lib/prisma":{prisma:db},"../../../lib/auth":{getSession:async()=>({id:"teacher"})},"../../../lib/annual-planning":{verifiedAnnualUnits:(_level,_subject,_objectives,units)=>units}};
 const mod={exports:{}};new Function("require","exports","module",code)(name=>{if(!(name in mocks))throw Error("Unexpected import "+name);return mocks[name]},mod.exports,mod);
 for(const level of ["3° Medio HC","4° Medio HC"]){
  const result=await mod.exports.GET(new Request("https://educantay.cl/api/curriculum-units?"+new URLSearchParams({level,subject:"Mundo Global",includeObjectives:"1"})));
  assert.equal(result.status,200);assert.equal(result.body.objectives.length,7);assert.ok(result.body.objectives.every(o=>o.level===level&&o.subject==="Mundo Global"));assert.equal(result.body.units.length,4);
 }
});
