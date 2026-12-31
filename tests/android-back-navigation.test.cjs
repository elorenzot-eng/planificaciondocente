const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {stripTypeScriptTypes}=require("node:module");
const code=stripTypeScriptTypes(readFileSync("lib/tab-navigation.ts","utf8"));
const load=()=>import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
test("Regresar restores the previous in-app tab, not an unrelated browser page",async()=>{
  const {newTabNavigation,navigateTab,backTab}=await load();
  let state=newTabNavigation("Inicio");
  state=navigateTab(state,"Planificaciones IA");state=navigateTab(state,"Evaluaciones IA");
  assert.equal(backTab(state).tab,"Planificaciones IA");
  assert.equal(backTab(backTab(state)).tab,"Inicio");
  assert.deepEqual(backTab(backTab(backTab(state))),newTabNavigation("Inicio"));
});
test("Repeated tab selections do not pollute history and session initialization resets it",async()=>{
  const {newTabNavigation,navigateTab,backTab}=await load();
  const state=navigateTab(newTabNavigation("Inicio"),"Mi carpeta");
  assert.equal(navigateTab(state,"Mi carpeta"),state);
  assert.equal(backTab(state).tab,"Inicio");
  assert.deepEqual(newTabNavigation("Planificaciones IA").previous,[]);
});
test("Standalone module back never navigates to external origins or missing history",async()=>{
  const {canBackWithinApp}=await load();
  const current="https://educantay.cl/ensayos-simce";
  assert.equal(canBackWithinApp("https://educantay.cl/",current,2),true);
  assert.equal(canBackWithinApp("https://educantay.cl/ensayos-simce/curso",current,4),true);
  assert.equal(canBackWithinApp("https://educantay.cl.example.org/",current,2),false);
  assert.equal(canBackWithinApp("",current,2),false);
  assert.equal(canBackWithinApp("https://educantay.cl/",current,1),false);
  assert.equal(canBackWithinApp(current,current,3),false);
});
test("Protected layouts and workspace contain the Android back button",()=>{
  const back=readFileSync("components/NativeBackBar.tsx","utf8");
  assert.match(back,/isEducAntayNative\(\)/);assert.match(back,/native \? "isNative" : "isMobileWeb"/);
  assert.match(back,/Regresar/);
  assert.match(readFileSync("app/educantay-client.tsx","utf8"),/<NativeBackBar onBack=\{goBack\}/);
  for(const path of ["ensayos-simce","ensayos-paes","ecep-ia","recursos-aprendizaje","portafolio-evidencias","analitica-institucional"]){
    const source=readFileSync("app/"+path+"/layout.tsx","utf8");
    assert.match(source,/await require(?:PageUser|InstitutionalExamUser)\(\)/);
    assert.match(source,/<NativeBackBar \/>/);
  }
});
