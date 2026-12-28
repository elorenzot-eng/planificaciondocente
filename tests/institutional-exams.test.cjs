const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(p,"utf8");
function evaluate(path,names,values,exports){
 const source=read(path).replace(/^import .*;\n/gm,"").replace(/^export /gm,"");
 return new Function(...names,stripTypeScriptTypes(source,{mode:"transform"})+"\nreturn {"+exports.join(",")+"};")(...values);
}
const policy=evaluate("lib/institutional-exams.ts",[],[],["canAccessInstitutionalExams","institutionalExamError"]);
test("institutional exam permission is independent of individual trial and payment",()=>{
 for(const subscriptionStatus of ["ACTIVE","TRIAL","PAST_DUE","CANCELED"])assert.equal(policy.canAccessInstitutionalExams({role:"DOCENTE",accountType:"INDIVIDUAL",subscriptionStatus}),false);
 assert.equal(policy.canAccessInstitutionalExams({role:"DIRECTOR",accountType:"INSTITUTIONAL"}),true);
 assert.equal(policy.canAccessInstitutionalExams({role:"SUPERADMIN"}),true);
 assert.equal(policy.canAccessInstitutionalExams(null),false);
});
test("server exam access denies anonymous and individual sessions; allows institutional",async()=>{
 let user=null;
 const {getInstitutionalExamAccess}=evaluate("lib/institutional-exam-access.ts",["getActiveSessionUser","canAccessInstitutionalExams","institutionalExamError"],[async()=>user,policy.canAccessInstitutionalExams,policy.institutionalExamError],["getInstitutionalExamAccess"]);
 assert.equal((await getInstitutionalExamAccess()).status,401);
 user={id:"x",role:"DOCENTE",accountType:"INDIVIDUAL"};assert.equal((await getInstitutionalExamAccess()).status,403);
 user={id:"x",role:"DIRECTOR",accountType:"INSTITUTIONAL"};assert.equal((await getInstitutionalExamAccess()).ok,true);
});
test("all PAES API handlers enforce the central guard and dedicated pages enforce institutional access",()=>{
 function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(dir+"/"+x.name):[dir+"/"+x.name]);}
 for(const path of walk("app/api/paes").filter(p=>p.endsWith("/route.ts"))){
  const text=read(path);
  const handlers=[...text.matchAll(/export async function (?:GET|POST|PATCH|PUT|DELETE)\([^)]*\)\s*\{/g)];
  assert.ok(handlers.length,path);
  for(const h of handlers){assert.match(text.slice(h.index+h[0].length,h.index+h[0].length+220),/const examAccess = await getInstitutionalExamAccess\(\);/);}
 }
 for(const p of ["ensayos-simce","ensayos-paes","recursos-aprendizaje"])assert.match(read("app/"+p+"/layout.tsx"),/await requireInstitutionalExamUser\(\)/);
 assert.match(read("app/api/omr/hoja/route.ts"),/!canAccessInstitutionalExams\(account\)/);
});
test("individual menu, dashboard and saved folder no longer offer SIMCE or PAES",()=>{
 const p=read("app/educantay-client.tsx");
 const menu=p.match(/user\.accountType==="INDIVIDUAL"\?\[([^\]]+)\]:\(permissions/);
 assert.ok(menu);assert.doesNotMatch(menu[1],/SIMCE|PAES/);
 assert.doesNotMatch(p,/className="individualAction assessment" href="\/ensayos-(simce|paes)"/);
 assert.match(p,/allowInstitutionalExams&&<a href="\/ensayos-paes\/carpeta"/);
});
