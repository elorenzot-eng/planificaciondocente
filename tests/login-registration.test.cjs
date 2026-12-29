const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
function harness(account){
 let query,session=null,passedPassword;
 const source=read("app/api/login/route.ts").replace(/^import .*;\n/gm,"").replace(/^export /gm,"");
 const POST=new Function("NextResponse","bcrypt","prisma","createSession",stripTypeScriptTypes(source,{mode:"transform"})+"\nreturn POST;")(
 {json:(body,opts)=>Response.json(body,opts)},
 {compare:async(password,hash)=>{passedPassword=password;return password==="  test-pass  "&&hash==="valid";}},
 {user:{findUnique:async({where})=>{query=where.email;return query===account?.email?account:null;}}},
 async payload=>{session=payload;}
 );
 return {call:(email,password)=>POST(new Request("https://educantay.invalid/api/login",{method:"POST",body:JSON.stringify({email,password})})),query:()=>query,session:()=>session,passedPassword:()=>passedPassword};
}
const account={id:"u1",email:"teacher@example.invalid",name:"Test",role:"DOCENTE",accountType:"INDIVIDUAL",active:true,passwordHash:"valid"};
test("login normalizes email like registration but preserves every password character",async()=>{
 const h=harness(account);
 const result=await h.call("  Teacher@Example.Invalid  ","  test-pass  ");
 assert.equal(result.status,200);
 assert.equal(h.query(),account.email);
 assert.equal(h.passedPassword(),"  test-pass  ");
 assert.equal(h.session().id,"u1");
});
test("login still rejects inactive users, absent hashes, unknown emails and incorrect passwords",async()=>{
 for(const [user,email,password] of [[{...account,active:false},account.email,"  test-pass  "],[{...account,passwordHash:null},account.email,"  test-pass  "],[account,"missing@example.invalid","  test-pass  "],[account,account.email,"test-pass"]]){
  const h=harness(user);
  assert.equal((await h.call(email,password)).status,401);
  assert.equal(h.session(),null);
 }
});
test("new individual registration requires password confirmation in the form",()=>{
 const source=read("app/educantay-client.tsx");
 assert.match(source,/personal\.password!==registerPasswordConfirmation/);
 assert.match(source,/label="Confirmar contraseña"[\s\S]*?autoComplete="new-password"/);
 assert.match(source,/autoComplete="current-password" required value=\{password\}/);
});
