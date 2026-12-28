const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
function evaluate(file,names,values,exported){
 const source=read(file).replace(/^import .*;\n/gm,"").replace(/^export /gm,"");
 return new Function(...names,stripTypeScriptTypes(source,{mode:"transform"})+"\nreturn {"+exported.join(",")+"};")(...values);
}
const policy=evaluate("lib/institutional-exams.ts",[],[],["canAccessInstitutionalExams","institutionalExamError"]);
const native=evaluate("lib/native-client.ts",[],[],["isEducAntayAndroidUserAgent"]);
test("Android identifies the installed application without restricting ordinary Android browsers",()=>{
 assert.equal(native.isEducAntayAndroidUserAgent("Mozilla/5.0 (Android 17) EducAntayAndroid/1.0.1"),true);
 assert.equal(native.isEducAntayAndroidUserAgent("Mozilla/5.0 (Android 17) Chrome/148"),false);
 assert.equal(native.isEducAntayAndroidUserAgent(null),false);
 assert.match(read("app/educantay-client.tsx"),/return \(nativeApp\|\|showLogin\|\|isPasswordReset/);
 for(const route of ["ensayos-simce","ensayos-paes","recursos-aprendizaje","ecep-ia","portafolio-evidencias","analitica-institucional"]){
  assert.match(read("app/"+route+"/layout.tsx"),/await require(?:PageUser|InstitutionalExamUser)\(\)/);
 }
});
test("protected pages redirect visitors without an active session",async()=>{
 let session=null,user=null,redirected=null;
 const {getActiveSessionUser}=evaluate("lib/active-session.ts",["getSession","prisma"],[async()=>session,{user:{findFirst:async({where})=>user?.id===where.id&&user.active?user:null}}],["getActiveSessionUser"]);
 const {requirePageUser}=evaluate("lib/require-page-user.ts",["getActiveSessionUser","canAccessInstitutionalExams","redirect"],[getActiveSessionUser,policy.canAccessInstitutionalExams,p=>{redirected=p;throw Error("redirect")}],["requirePageUser"]);
 await assert.rejects(requirePageUser());assert.equal(redirected,"/?ingresar=1");
 session={id:"u"}; user={id:"u",active:false}; await assert.rejects(requirePageUser());
 user.active=true;assert.equal((await requirePageUser()).id,"u");
});
function harness(overrides={},authenticated=true,failAi=false){
 const user={id:"u",email:"paid@example.invalid",active:true,role:"DOCENTE",accountType:"INSTITUTIONAL",subscriptionStatus:"ACTIVE",subscriptionEndsAt:new Date(Date.now()+86400000),trialEndsAt:new Date(Date.now()+86400000),monthlyAiLimit:60,monthlyAiUsed:0,...overrides};
 let aiCalls=0;
 const prisma={user:{
  findUnique:async()=>({...user}),
  update:async({data})=>Object.assign(user,data),
  updateMany:async({where,data})=>{
   if(where.email&&where.email!==user.email)return {count:0};
   if(where.active!==undefined&&where.active!==user.active)return {count:0};
   if(where.accountType&&where.accountType!==user.accountType)return {count:0};
   if(where.role&&where.role!==user.role)return {count:0};
   if(where.subscriptionStatus&&where.subscriptionStatus!==user.subscriptionStatus)return {count:0};
   if(where.trialEndsAt?.gt&&!(user.trialEndsAt>where.trialEndsAt.gt))return {count:0};
   if(where.subscriptionEndsAt?.gt&&!(user.subscriptionEndsAt>where.subscriptionEndsAt.gt))return {count:0};
   if(where.monthlyAiUsed?.lt!==undefined&&!(user.monthlyAiUsed<where.monthlyAiUsed.lt))return {count:0};
   if(where.monthlyAiUsed?.gt!==undefined&&!(user.monthlyAiUsed>where.monthlyAiUsed.gt))return {count:0};
   if(data.monthlyAiUsed?.increment)user.monthlyAiUsed+=data.monthlyAiUsed.increment;
   if(data.monthlyAiUsed?.decrement)user.monthlyAiUsed-=data.monthlyAiUsed.decrement;
   return {count:1};
  }
 }};
 const entitlement=evaluate("lib/ai-entitlement.ts",["prisma"],[prisma],["checkAiEntitlement","reserveAiUse","releaseAiUse"]);
 const fakeFetch=async()=>{
  aiCalls++;
  if(failAi)return Response.json({error:"mocked failure"},{status:502});
  return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify({title:"SIMCE test",activities:[{question:"2+2",options:["1","2","3","4"],correctAnswer:"4",skill:"Números"}]})}}]});
 };
 const {POST}=evaluate("app/api/recursos-aprendizaje/generar/route.ts",["NextResponse","getActiveSessionUser","canAccessInstitutionalExams","institutionalExamError","checkAiEntitlement","reserveAiUse","releaseAiUse","prisma","fetch","process"],[{json:(data,opts)=>Response.json(data,opts)},async()=>authenticated&&user.active?{...user}:null,policy.canAccessInstitutionalExams,policy.institutionalExamError,entitlement.checkAiEntitlement,entitlement.reserveAiUse,entitlement.releaseAiUse,prisma,fakeFetch,{env:{OPENAI_API_KEY:"test-only"}}],["POST"]);
 const call=(stream=false)=>POST(new Request("https://educantay.invalid/api/recursos-aprendizaje/generar",{method:"POST",headers:{"content-type":"application/json",...(stream?{"x-simce-progress":"ndjson"}:{})},body:JSON.stringify({moduleId:"simce-matematica",grade:"4",difficulty:"Inicial",quantity:1,mode:"Práctica"})}));
 return {user,call,calls:()=>aiCalls};
}
test("SIMCE authentication, time limit, quota, reservation and refund",async t=>{
 await t.test("anonymous cannot start generation, even through progress stream",async()=>{
  const h=harness({},false);
  for(const streaming of [false,true])assert.equal((await h.call(streaming)).status,401);
  assert.equal(h.calls(),0);
 });
 await t.test("all individual accounts are denied, including active and trial",async()=>{
  for(const changes of [{},{subscriptionStatus:"TRIAL",monthlyAiLimit:5},{subscriptionStatus:"PAST_DUE"},{monthlyAiUsed:60}]){
   const h=harness({accountType:"INDIVIDUAL",...changes});
   for(const streaming of [false,true]) assert.equal((await h.call(streaming)).status,403);
   assert.equal(h.calls(),0);assert.equal(h.user.monthlyAiUsed,changes.monthlyAiUsed||0);
  }
 });
 await t.test("institutional account can generate and increments once",async()=>{
  const h=harness();assert.equal((await h.call()).status,200);assert.equal(h.user.monthlyAiUsed,1);assert.equal(h.calls(),1);
 });
 await t.test("concurrent requests cannot consume the same last credit",async()=>{
  const h=harness({monthlyAiUsed:59});
  const results=await Promise.all([h.call(),h.call()]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,402]);
  assert.equal(h.user.monthlyAiUsed,60);assert.equal(h.calls(),1);
 });
 await t.test("failed AI generation refunds the reserved credit",async()=>{
  const h=harness({},true,true);
  assert.equal((await h.call()).status,502);
  assert.equal(h.user.monthlyAiUsed,0);
 });
 await t.test("institutional cap and existing usage counter remain enforced",async()=>{
  const denied=harness({accountType:"INSTITUTIONAL",monthlyAiLimit:2,monthlyAiUsed:2});
  assert.equal((await denied.call()).status,402);assert.equal(denied.calls(),0);
  const h=harness({accountType:"INSTITUTIONAL",monthlyAiLimit:2,monthlyAiUsed:1});
  assert.equal((await h.call()).status,200);assert.equal(h.user.monthlyAiUsed,2);
 });
});
