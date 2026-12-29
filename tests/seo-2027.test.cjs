const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript"),React=require("react"),{renderToStaticMarkup}=require("react-dom/server");
function loadTs(file,mocks={}){
 const result=ts.transpileModule(fs.readFileSync(file,"utf8"),{fileName:file,reportDiagnostics:true,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 assert.deepEqual(result.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error),[],file);
 const mod={exports:{}};
 new Function("require","module","exports",result.outputText)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports);return mod.exports;
}
const link=({href,children,...rest})=>React.createElement("a",{href,...rest},children);
const guide=loadTs("app/seo-guide-2027.tsx",{"next/link":link});
const slugs=["organizar-ano-escolar-2027","planificaciones-tecnico-profesionales","estrategia-simce-paes-2027"];
test("2027 public SEO guides render initial HTML, unique metadata, canonicals, substantive content and public links",()=>{
 const sitemap=loadTs("app/sitemap.ts").default().map(r=>r.url);
 assert.equal(new Set(sitemap).size,sitemap.length);
 const titles=new Set(),descriptions=new Set();
 for(const slug of slugs){
  const route=loadTs("app/"+slug+"/page.tsx",{"../seo-guide-2027":guide});
  const url="https://educantay.cl/"+slug;
  assert.equal(route.metadata.alternates.canonical,url);
  assert.equal(route.metadata.openGraph.url,url);
  assert.ok(sitemap.includes(url));assert.ok(!titles.has(route.metadata.title));titles.add(route.metadata.title);
  assert.ok(!descriptions.has(route.metadata.description));descriptions.add(route.metadata.description);
  const html=renderToStaticMarkup(React.createElement(route.default));
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
  assert.ok((html.match(/<h2[ >]/g)||[]).length>=6);
  assert.ok(html.includes(route.metadata.title));
  assert.match(html,/Lista de verificación/);
  for(const match of html.matchAll(/href="(\/[^"?#]*)"/g)){
   const path=match[1]; assert.ok(path==="/"||fs.existsSync("app"+path+"/page.tsx"),path);
   assert.ok(!["/ensayos-simce","/ensayos-paes","/admin"].includes(path),path);
  }
 }
});
test("guides linked from public homepage and shared SEO landing without changing native landing",()=>{
 const homepage=fs.readFileSync("app/presentacion/CommercialLanding.tsx","utf8");
 const landing=fs.readFileSync("app/seo-landing.tsx","utf8");
 for(const slug of slugs){assert.ok(homepage.includes('href="/'+slug+'"'));assert.ok(landing.includes('href="/'+slug+'"'));}
 assert.match(homepage,/ec-resource-grid">\{!nativeApp&&<>/);
});
