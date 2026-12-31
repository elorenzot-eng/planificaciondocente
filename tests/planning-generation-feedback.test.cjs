const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const path=require("node:path");
const source=readFileSync(path.join(__dirname,"../lib/planning-request.ts"),"utf8");
const {requestPlanning}=new Function(stripTypeScriptTypes(source,{mode:"transform"}).replace(/export /g,"")+";return {requestPlanning};")();
test("preserves the real entitlement message when the server returns 402",async()=>{
 const result=await requestPlanning({},async()=>Response.json({error:"Alcanzaste el límite de generaciones IA de tu plan."},{status:402}));
 assert.deepEqual(result,{ok:false,error:"Alcanzaste el límite de generaciones IA de tu plan.",entitlementBlocked:true});
});
test("handles non-JSON errors, failed connections and incomplete responses",async()=>{
 for(const fn of [async()=>new Response("gateway error",{status:502}),async()=>{throw new Error("offline")},async()=>Response.json({})]){
  const result=await requestPlanning({},fn);
  assert.equal(result.ok,false);assert.ok(result.error);assert.equal(result.entitlementBlocked,false);
 }
});
test("returns the saved planning on success",async()=>{
 const planning={id:"planning-1",content:{inicio:{},desarrollo:{},cierre:{}}};
 const result=await requestPlanning({duration:"90 minutos"},async(url,options)=>{
  assert.equal(url,"/api/ai-planning");assert.equal(JSON.parse(options.body).duration,"90 minutos");return Response.json({planning},{status:201});
 });
 assert.deepEqual(result,{ok:true,planning});
});
test("places accessible errors beside the class-by-class generation button",()=>{
 const component=readFileSync(path.join(__dirname,"../app/educantay-client.tsx"),"utf8");
 const section=component.split("function RealPlanningGenerator")[1].split("\nfunction ")[0];
 assert.match(section,/onClick=\{generate\}[\s\S]*?role="alert"/);
 assert.match(section,/setTab\("Mi cuenta y suscripción"\)/);
 assert.match(section,/finally\{setLoading\(false\)\}/);
});
test("demo quota restoration is restricted to active superadmin and exact free demo account",()=>{
 const api=readFileSync(path.join(__dirname,"../app/api/admin/route.ts"),"utf8");
 const block=api.split('if (kind === "demo")')[1].split('if (kind === "school")')[0];
 assert.match(block,/admin.role !== "SUPERADMIN"/);
 assert.match(block,/target.email !== "demo@educantay.cl"/);
 assert.match(block,/target.monthlyPriceClp !== 0/);
 assert.match(block,/where:\{id:target.id,email:"demo@educantay.cl",role:"DOCENTE",accountType:"INDIVIDUAL",monthlyPriceClp:0\}/);
 assert.match(block,/monthlyAiLimit:60,monthlyAiUsed:0/);
});
