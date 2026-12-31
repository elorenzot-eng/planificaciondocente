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

test("Cerrar sesión is visible on authenticated mobile web screens and native Android, not duplicated on desktop or print",()=>{
  const code=readFileSync("components/NativeBackBar.tsx","utf8"),css=readFileSync("app/native-back-bar.css","utf8");
  assert.match(code,/native \? "isNative" : "isMobileWeb"/);
  assert.match(code,/"Cerrando…" : "Cerrar sesión"/);
  assert.match(code,/onClick=\{exit\} disabled=\{leaving\}/);
  assert.match(css,/\.educantayNativeBackBar\.isMobileWeb \{ display: none; \}/);
  assert.match(css,/@media screen and \(max-width: 1050px\) \{\s*\.educantayNativeBackBar\.isMobileWeb \{\s*display: flex;/);
  assert.match(css,/@media print \{\s*\.educantayNativeBackBar \{ display: none !important; \}/);
  assert.match(css,/position: sticky;\s*top: 0;/);
  assert.match(css,/\.educantayNativeBackBar \.educantayNativeExitButton \{\s*min-height: 44px;/);
  assert.match(code,/No se pudo cerrar la sesión/);
  assert.match(readFileSync("app/educantay-client.tsx","utf8"),/<NativeBackBar onBack=\{goBack\}/);
});

test("the mobile-web toolbar renders a real accessible button even without native detection",()=>{
  const ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
  const jsx=ts.transpileModule(readFileSync("components/NativeBackBar.tsx","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const mod={exports:{}},mocks={"../lib/native-client":{isEducAntayNative:()=>false},"../lib/tab-navigation":{canBackWithinApp:()=>true},"../lib/native-session":{requestNativeLogout:async()=>{},clearNativeSessionContext:()=>{},nativeLoginPath:"/?ingresar=1"}};
  new Function("require","exports","module",jsx)(name=>mocks[name]||require(name),mod.exports,mod);
  const html=renderToStaticMarkup(React.createElement(mod.exports.default,{canGoBack:false}));
  assert.match(html,/class="educantayNativeBackBar isMobileWeb noPrint" role="navigation"/);
  assert.match(html,/<button type="button" class="educantayNativeBackButton" disabled=""/);
  assert.match(html,/<button type="button" class="educantayNativeExitButton" aria-label="Salir de EducAntay y cerrar sesión">Cerrar sesión /);
});
