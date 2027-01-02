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

const newMath=loadTs("lib/recursos-calculo-2027.ts",{"./calculadoras-docentes":math});
test("grade scale covers every requested interval, anchors and rejects invalid or unbounded input",()=>{
 const data=newMath.gradeScale(60,60,0.5);
 assert.equal(data.rows.length,121);assert.deepEqual(data.rows[0],{score:0,grade:1,percentage:0});
 assert.equal(data.rows[72].grade,4);assert.equal(data.rows[90].grade,5.1);assert.deepEqual(data.rows.at(-1),{score:60,grade:7,percentage:100});
 assert.ok(data.rows.every((r,i)=>i===0||r.grade>=data.rows[i-1].grade));
 assert.equal(newMath.gradeScale(500,99,0.5).rows.length,1001);
 for(const values of [[0,60,1],[501,60,1],[2.5,60,1],[60,100,1],[60,0,1],[60,60,0],[60,60,0.1],[NaN,60,1]])assert.equal(newMath.gradeScale(...values),null);
});
test("coverage distinguishes taught and assessed OA and validates bounded nested counts",()=>{
 assert.deepEqual(newMath.curriculumCoverage(32,24,18),{planned:32,taught:24,assessed:18,pending:8,unassessed:6,coverage:75,assessment:56.3});
 assert.equal(newMath.curriculumCoverage(32,0,0).coverage,0);
 assert.equal(newMath.curriculumCoverage(32,32,32).assessment,100);
 for(const values of [[0,0,0],[1001,1,1],[32,33,0],[32,12,13],[32,1,-1],[32,1.5,1],[NaN,0,0]])assert.equal(newMath.curriculumCoverage(...values),null);
});
test("2027 tools render public HTML, SEO metadata, links and expected examples",()=>{
 const tools=loadTs("app/recursos-calculo-2027.tsx",{"../lib/recursos-calculo-2027":newMath});
 const sitemap=loadTs("app/sitemap.ts").default().map(r=>r.url);
 for(const [slug,expected] of [["generador-escala-notas","61 notas"],["calculadora-cobertura-curricular","56,3"]]){
  const page=loadTs("app/"+slug+"/page.tsx",{"next/link":link,"../recursos-calculo-2027":tools});
  const url="https://educantay.cl/"+slug,html=renderToStaticMarkup(React.createElement(page.default));
  assert.equal(page.metadata.alternates.canonical,url);assert.equal(page.metadata.openGraph.url,url);
  assert.equal(sitemap.filter(u=>u===url).length,1);
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
  assert.ok(html.includes(expected),slug);assert.match(html,/aria-live="polite"/);
  for(const p of ["app/recursos-docentes/page.tsx","app/presentacion/CommercialLanding.tsx","app/seo-landing.tsx"])assert.ok(fs.readFileSync(p,"utf8").includes('href="/'+slug+'"'),p);
 }
 const scale=renderToStaticMarkup(React.createElement(tools.GradeScale));
 assert.match(scale,/Descargar Excel/);assert.match(scale,/guardar PDF/);assert.match(scale,/<table/);
});
