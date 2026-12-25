const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const source=stripTypeScriptTypes(readFileSync("lib/native-session.ts","utf8"));
const load=()=>import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
test("Salir requests server logout with credentials before redirect",async()=>{
  const {requestNativeLogout,nativeLoginPath}=await load();
  let calls=0;
  await requestNativeLogout(async(url,options)=>{
    calls++;
    assert.equal(url,"/api/session");
    assert.equal(options.method,"DELETE");
    assert.equal(options.credentials,"same-origin");
    return {ok:true};
  });
  assert.equal(calls,1);
  assert.equal(nativeLoginPath,"/?ingresar=1");
});
test("failed logout is rejected instead of silently claiming success",async()=>{
  const {requestNativeLogout}=await load();
  await assert.rejects(requestNativeLogout(async()=>({ok:false})));
  await assert.rejects(requestNativeLogout(async()=>{throw Error("offline");}));
});
test("logout removes transient EducAntay context but retains unrelated storage",async()=>{
  const {clearNativeSessionContext}=await load();
  const keys=new Map([["educantayCourseContext","course"],["other","preserve"],["educantayPlanningContext","plan"]]);
  const storage={get length(){return keys.size},key(i){return [...keys.keys()][i]},removeItem(k){keys.delete(k)}};
  clearNativeSessionContext(storage);
  assert.deepEqual([...keys.keys()],["other"]);
});
test("exit is available in native toolbar and uses verified server logout",()=>{
  const code=readFileSync("components/NativeBackBar.tsx","utf8");
  assert.match(code,/aria-label="Salir de EducAntay y cerrar sesión"/);
  assert.match(code,/await requestNativeLogout\(\)/);
  assert.match(code,/window.location.replace\(nativeLoginPath\)/);
  assert.match(code,/exitPending.current/);
  assert.match(code,/pageshow/);
  assert.match(readFileSync("app/api/session/route.ts","utf8"),/await clearSession\(\)/);
});
