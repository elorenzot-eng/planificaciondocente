const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const page=fs.readFileSync("app/page.tsx","utf8");
const component=page.slice(page.indexOf("function RealAssessmentGenerator"),page.indexOf("function downloadPlanningPdf"));
const route=fs.readFileSync("app/api/curriculum-units/route.ts","utf8");
const api=fs.readFileSync("app/api/ai-assessment/route.ts","utf8");
const source=route.replace(/^import.*$/gm,"").replace("export async function GET","async function GET");
const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
function harness({units=[],objectives=[],session={id:"docente"}}={}){
 const calls=[];
 const prisma={curriculumUnit:{findMany:async q=>{calls.push(["units",q]);return units}},learningObjective:{findMany:async q=>{calls.push(["objectives",q]);return objectives}}};
 const GET=new Function("prisma","getSession","NextResponse",code+";return GET")(prisma,async()=>session,{json:(body,options={})=>({body,status:options.status||200,headers:options.headers})});
 return {calls,GET};
}
test("all official OA are returned for an exact level and subject even with no units",async()=>{
 const oa={id:"oa1",level:"1° Medio",subject:"Historia, Geografía y Ciencias Sociales",code:"OA 1",text:"Objetivo oficial"};
 const {GET,calls}=harness({objectives:[oa]});
 const url="https://test/api/curriculum-units?"+new URLSearchParams({level:oa.level,subject:oa.subject,includeObjectives:"1"});
 const result=await GET(new Request(url));
 assert.deepEqual(result.body,{units:[],objectives:[oa]});assert.equal(result.headers["Cache-Control"],"no-store");
 assert.deepEqual(calls[1][1].where,{level:oa.level,subject:oa.subject});
});
test("unit mapping remains compatible with old callers; scoped request requires both parameters",async()=>{
 const oa={id:"oa1"};const {GET,calls}=harness({units:[{id:"u",objectives:[{objective:oa}]}]});
 const result=await GET(new Request("https://test/api/curriculum-units?level=1"));
 assert.deepEqual(result.body,{units:[{id:"u",objectives:[oa]}]});assert.equal(calls.length,1);
 const invalid=await GET(new Request("https://test/api/curriculum-units?includeObjectives=1"));
 assert.equal(invalid.status,400);assert.equal(calls.length,1);
 const unauth=harness({session:null});assert.equal((await unauth.GET(new Request("https://test/api/curriculum-units?includeObjectives=1"))).status,401);assert.equal(unauth.calls.length,0);
});
const expression=component.slice(component.indexOf("const oaKey="),component.indexOf("\nuseEffect(()=>{const controller=new AbortController()"));
const compiled=ts.transpileModule(expression,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
function visible(overrides={}){
 const course={level:"1° Medio"},subject="Historia";const h={course,subject,isTP:false,oaCatalog:null,unitId:"",selectedTpUnit:null,selectedModule:null,data:{objectives:[{id:"a",level:course.level,subject},{id:"stale",level:"2° Medio",subject}]},...overrides};
 return new Function(...Object.keys(h),compiled+";return objectives;")(...Object.values(h));
}
test("visible OA use the current scope, preserve official fallback, and never leak a previous subject",()=>{
 assert.deepEqual(visible().map(x=>x.id),["a"]);
 const oa={id:"b",level:"1° Medio",subject:"Historia"};
 const catalog={key:JSON.stringify(["1° Medio","Historia"]),objectives:[oa],units:[{id:"u",objectives:[oa]}]};
 assert.deepEqual(visible({oaCatalog:catalog}).map(x=>x.id),["b"]);
 assert.deepEqual(visible({oaCatalog:catalog,unitId:"u"}).map(x=>x.id),["b"]);
 assert.deepEqual(visible({oaCatalog:catalog,subject:"Matemática"}),[]);
 assert.deepEqual(visible({course:null}),[]);
 assert.deepEqual(visible({isTP:true,selectedModule:{objectives:[{objective:oa}]}}).map(x=>x.id),["b"]);
});
test("accessible selector has independent checkboxes and retries; catalog omits historical documents",()=>{
 assert.match(component,/aria-labelledby="assessment-oa-heading"/);
 assert.match(component,/Seleccionar todos los OA visibles/);
 assert.match(component,/Actualizar OA/);
 assert.match(component,/includeObjectives=1/);
 assert.match(component,/controller\.abort\(\)/);
 assert.match(component,/\/api\/ai-assessment\?catalog=1/);
 assert.match(api,/params\?\.get\("catalog"\)==="1"\?\[\]:await prisma\.assessment\.findMany/);
});
