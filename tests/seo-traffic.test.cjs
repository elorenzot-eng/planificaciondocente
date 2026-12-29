const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
function loadTs(file,mocks={}){
 const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[],file);
 const mod={exports:{}};
 new Function("require","module","exports",result.outputText)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports;
}
const math=loadTs("lib/calculadoras-docentes.ts");
test("grade calculator respects anchors, configurable threshold, rounding and invalid inputs",()=>{
 for(const threshold of [50,60,70]){assert.equal(math.calculateGrade(100,0,threshold).grade,1);assert.equal(math.calculateGrade(100,threshold,threshold).grade,4);assert.equal(math.calculateGrade(100,100,threshold).grade,7);}
 assert.equal(math.calculateGrade(60,45,60).grade,5.1);
 assert.equal(math.calculateGrade(60,36,60).required,36);
 for(const invalid of [[0,0,60],[60,61,60],[60,-1,60],[60,20,0],[60,20,100],[NaN,0,60]])assert.equal(math.calculateGrade(...invalid),null);
});
test("annual hours calculator treats exclusions and reserves separately",()=>{
 assert.deepEqual(math.calculateHours(38,6,12,12),{planned:228,available:216,teaching:204,minutes:9180});
 assert.equal(math.calculateHours(36,6,0,12).teaching,204);
 for(const invalid of [[0,6,0,0],[54,6,0,0],[38.5,6,0,0],[38,0,0,0],[38,6,-1,0],[38,6,229,0],[38,6,10,219]])assert.equal(math.calculateHours(...invalid),null);
});
const link=({href,children,...rest})=>React.createElement("a",{href,...rest},children);
const calc=loadTs("app/calculadoras-docentes.tsx",{"../lib/calculadoras-docentes":math});
test("free tools render useful initial HTML, public metadata, sample answers and sitemap entries",()=>{
 const sitemap=loadTs("app/sitemap.ts").default().map(r=>r.url);
 assert.equal(new Set(sitemap).size,sitemap.length);
 for(const [slug,expected] of [["calculadora-notas","5,1"],["calculadora-horas-pedagogicas","204"]]){
 const page=loadTs("app/"+slug+"/page.tsx",{"next/link":link,"../calculadoras-docentes":calc});
 const url="https://educantay.cl/"+slug,html=renderToStaticMarkup(React.createElement(page.default));
 assert.equal(page.metadata.alternates.canonical,url);assert.equal(page.metadata.openGraph.url,url);assert.ok(sitemap.includes(url));
 assert.equal((html.match(/<h1[ >]/g)||[]).length,1);assert.ok(html.includes(expected));assert.match(html,/aria-live="polite"/);
 }
});
test("resource guides include a concrete example and both tools; homepage limits additions to web",()=>{
 const res=loadTs("app/recursos-docentes/resources.tsx",{"next/link":link});
 for(const item of res.resources){const html=renderToStaticMarkup(React.createElement(res.ResourceLayout,{item}));assert.ok(html.includes("Ejemplo aplicable en el aula"));assert.ok(html.includes('href="/calculadora-notas"'));assert.ok(html.includes('href="/calculadora-horas-pedagogicas"'));}
 const source=fs.readFileSync("app/presentacion/CommercialLanding.tsx","utf8");assert.match(source,/ec-resource-grid">\{!nativeApp&&<><Link href="\/calculadora-notas"/);
});
