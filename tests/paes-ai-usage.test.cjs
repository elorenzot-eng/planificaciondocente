const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const path=require("node:path");
let state,queue=Promise.resolve();
function user(overrides={}){return {active:true,role:"DOCENTE",accountType:"INSTITUTIONAL",subscriptionStatus:"ACTIVE",subscriptionEndsAt:new Date(Date.now()+86400000),monthlyAiLimit:2,monthlyAiUsed:0,...overrides};}
function reset(overrides={}){state={user:user(overrides),jobs:{a:{userId:"u",aiChargedAt:null},b:{userId:"u",aiChargedAt:null}}};}
const db={
 user:{findUnique:async()=>state.user},
 $transaction:async fn=>{
  const previous=queue;let done;queue=new Promise(r=>done=r);await previous;
  const draft=structuredClone(state);
  const tx={
   paesInternalJob:{
    updateMany:async({where,data})=>{const j=draft.jobs[where.id];if(!j||j.userId!==where.userId||j.aiChargedAt!==null)return {count:0};Object.assign(j,data);return {count:1};},
    findFirst:async({where})=>{const j=draft.jobs[where.id];return j?.userId===where.userId?j:null;}
   },
   user:{
    findUnique:async()=>draft.user,
    updateMany:async({where})=>{const u=draft.user;if(!u.active||u.monthlyAiUsed>=where.monthlyAiUsed.lt)return {count:0};u.monthlyAiUsed++;return {count:1};}
   }
  };
  try{const result=await fn(tx);state=draft;return result;}finally{done();}
 }
};
const filename=process.env.PAES_USAGE_SOURCE||path.join(__dirname,"../lib/paes/ai-usage.server.ts");
const source=fs.readFileSync(filename,"utf8").replace(/^import .*;\n/gm,"");
const js=stripTypeScriptTypes(source,{mode:"transform"}).replace(/export /g,"");
const api=new Function("prisma","checkAiEntitlement","canAccessInstitutionalExams","institutionalExamError",js+";return {chargeCompletedPaes,assertPaesAiAccess};")(db,async()=>({ok:state.user.monthlyAiUsed<state.user.monthlyAiLimit,error:"Quota exhausted"}),(u)=>u?.role==="SUPERADMIN"||u?.accountType==="INSTITUTIONAL","Institutional only");
test("PAES institutional eligibility and completion receipts",async t=>{
 await t.test("institutional receipt is idempotent under concurrent requests",async()=>{reset();await Promise.all(Array.from({length:8},()=>api.chargeCompletedPaes("u","a")));assert.equal(state.user.monthlyAiUsed,0);assert.ok(state.jobs.a.aiChargedAt);});
 await t.test("every individual account is denied regardless of payment or trial",async()=>{for(const change of [{},{subscriptionStatus:"TRIAL"},{subscriptionStatus:"PAST_DUE"}]){reset({accountType:"INDIVIDUAL",...change});await assert.rejects(api.assertPaesAiAccess("u"),e=>e.status===403);await assert.rejects(api.chargeCompletedPaes("u","a"),e=>e.status===403);assert.equal(state.jobs.a.aiChargedAt,null);assert.equal(state.user.monthlyAiUsed,0);}});
 await t.test("inactive institutional accounts cannot start or finalize",async()=>{reset({active:false});await assert.rejects(api.assertPaesAiAccess("u"));await assert.rejects(api.chargeCompletedPaes("u","a"));assert.equal(state.jobs.a.aiChargedAt,null);});
 await t.test("another user cannot charge this job",async()=>{reset();await assert.rejects(api.chargeCompletedPaes("other","a"));assert.equal(state.jobs.a.aiChargedAt,null);});
 await t.test("institutional access preserves existing entitlement check",async()=>{reset();await api.assertPaesAiAccess("u");reset({monthlyAiUsed:2});await assert.rejects(api.assertPaesAiAccess("u"));});
});
