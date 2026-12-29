const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { stripTypeScriptTypes } = require("node:module");
const read = p => fs.readFileSync(path.join(__dirname,"..",p),"utf8");

function harness({active=true,accountType="INDIVIDUAL",session={id:"u"},race=false}={}){
 const user={id:"u",name:"Docente",email:"error@example.invalid",passwordHash:"hash",role:"DOCENTE",accountType,active,organizationId:"org",schoolId:"school",subscriptionStatus:"ACTIVE",monthlyAiUsed:12};
 const calls={sessions:[],cleared:0,updates:0};
 const prisma={
  user:{findUnique:async({where})=>where.id==="u"?{...user}:where.email==="occupied@example.invalid"?{id:"other"}:null},
  $transaction:async fn=>fn({
   user:{update:async({where,data})=>{assert.equal(where.id,"u");if(race)throw Object.assign(Error("unique"),{code:"P2002"});calls.updates++;Object.assign(user,data);return {...user};}},
   passwordResetToken:{deleteMany:async({where})=>{assert.equal(where.userId,"u");calls.cleared++;}}
  })
 };
 const code=stripTypeScriptTypes(read("app/api/account/route.ts").replace(/^import .*;\n/gm,"").replace(/^export /gm,""),{mode:"transform"});
 const patch=new Function("NextResponse","bcrypt","prisma","getSession","createSession",code+"\nreturn PATCH;")(
  {json:(d,o)=>Response.json(d,o)},{compare:async(p,h)=>p==="correct"&&h==="hash",hash:async p=>"new:"+p},prisma,async()=>session,async p=>calls.sessions.push(p)
 );
 const run=body=>patch(new Request("https://educantay.invalid/api/account",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({name:"Docente",...body})}));
 return {user,calls,run};
}
const change={email:" New@Example.Invalid ",emailConfirmation:"new@example.invalid",currentPassword:"correct"};
test("email correction normalizes address, refreshes session, invalidates old reset links and preserves identity, plan and usage",async()=>{
 const h=harness();
 const response=await h.run(change);
 assert.equal(response.status,200);
 assert.equal((await response.json()).email,"new@example.invalid");
 assert.equal(h.user.email,"new@example.invalid");
 assert.equal(h.user.id,"u");
 assert.equal(h.user.subscriptionStatus,"ACTIVE");
 assert.equal(h.user.monthlyAiUsed,12);
 assert.equal(h.calls.cleared,1);
 assert.equal(h.calls.sessions[0].email,"new@example.invalid");
 assert.equal(h.calls.sessions[0].id,"u");
});
test("email correction rejects invalid, mismatched, duplicate and unauthenticated changes",async()=>{
 for(const [opts,body,status] of [
  [{},{...change,email:"bad",emailConfirmation:"bad"},400],
  [{},{...change,emailConfirmation:"different@example.invalid"},400],
  [{},{...change,currentPassword:"wrong"},400],
  [{},{...change,currentPassword:""},400],
  [{},{...change,email:"occupied@example.invalid",emailConfirmation:"occupied@example.invalid"},409],
  [{race:true},change,409],
  [{session:null},change,401],
  [{active:false},change,403],
  [{accountType:"INSTITUTIONAL"},change,403],
 ]){
  const h=harness(opts);
  assert.equal((await h.run(body)).status,status,JSON.stringify(body));
  assert.equal(h.user.email,"error@example.invalid");
  assert.equal(h.calls.sessions.length,0);
  assert.equal(h.calls.updates,0);
 }
});
test("existing name-only or password change still works without email confirmation",async()=>{
 const h=harness();
 assert.equal((await h.run({name:"Nuevo nombre"})).status,200);
 assert.equal(h.user.name,"Nuevo nombre");
 assert.equal(h.calls.cleared,0);
 assert.equal((await h.run({newPassword:"longpassword",currentPassword:"correct"})).status,200);
 assert.equal(h.user.passwordHash,"new:longpassword");
 assert.equal(h.calls.cleared,1);
});
test("profile permits email editing and requires matching confirmation and password",()=>{
 const source=read("app/educantay-client.tsx");
 const profile=source.slice(source.indexOf("function IndividualProfile("),source.indexOf("function TeacherPortfolio("));
 assert.match(profile,/type="email" autoComplete="email" value=\{email\}/);
 assert.match(profile,/Confirma el nuevo correo/);
 assert.match(profile,/JSON.stringify\(\{name,email,emailConfirmation,currentPassword,newPassword\}\)/);
 assert.match(profile,/emailConfirmation.trim\(\).toLowerCase\(\)!==normalizedEmail\|\|!currentPassword/);
});
