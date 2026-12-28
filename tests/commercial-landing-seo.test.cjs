const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
function loadTs(file,mocks={}){
 const source=fs.readFileSync(file,"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",js)(name=>{if(name in mocks)return mocks[name];if(name.endsWith(".css"))return {};return require(name)},mod,mod.exports);return mod.exports;
}
const link=({href,children,...rest})=>React.createElement("a",{href,...rest},children);
const exams=loadTs("app/presentacion/ExamShowcase.tsx",{"next/link":link}).default;
const landing=loadTs("app/presentacion/CommercialLanding.tsx",{"next/link":link,"./ExamShowcase":exams}).default;
test("commercial homepage has useful initial HTML, one h1, descriptive links and clear trial terms",()=>{
 const html=renderToStaticMarkup(React.createElement(landing));
 assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
 for(const term of ["Planificación docente con IA","Planificación anual inteligente","Planificaciones clase a clase","dificultad baja, media, alta o mixta","Word","PDF","$9.990","60 creaciones IA","3 días gratis","5 creaciones","Ensayos SIMCE","Ensayos PAES"])assert.ok(html.includes(term),term);
 for(const path of ["/planificacion-anual-ia","/planificaciones-clase-a-clase","/evaluaciones-con-ia","/material-educativo-ia","/ensayos-simce-ia","/ensayos-paes-ia","/?ingresar=1"])assert.ok(html.includes('href="'+path+'"'),path);
 assert.match(html,/Exclusivos de los planes institucionales/);
 const root=fs.readFileSync("app/educantay-client.tsx","utf8");assert.match(root,/if\(checking&&!nativeApp\)return <PublicLanding/);
});
test("native landing hides plan prices and subscription section",()=>{
 const html=renderToStaticMarkup(React.createElement(landing,{nativeApp:true}));assert.ok(!html.includes("$9.990"));assert.ok(!html.includes('id="plan"'));
});
test("public feature landing pages have self-canonical routes and are in the sitemap; protected exam layouts remain noindex",()=>{
 const routes=loadTs("app/sitemap.ts").default().map(r=>r.url);
 for(const slug of ["planificacion-anual-ia","planificaciones-clase-a-clase","ensayos-simce-ia","ensayos-paes-ia","evaluaciones-con-ia","planificacion-docente-ia"]){
  const file="app/"+slug+"/page.tsx";const source=fs.readFileSync(file,"utf8");assert.ok(source.includes('canonical:"/'+slug+'"'));assert.ok(routes.includes("https://educantay.cl/"+slug));assert.match(source,/description:/);
 }
 for(const slug of ["ensayos-simce","ensayos-paes"]){assert.ok(!routes.includes("https://educantay.cl/"+slug));const layout=fs.readFileSync("app/"+slug+"/layout.tsx","utf8");assert.match(layout,/index: false/);assert.match(layout,/requireInstitutionalExamUser/)}
});
