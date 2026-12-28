const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const source=fs.readFileSync(path.join(__dirname,"../lib/assessment-visual.ts"),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const mod={exports:{}};new Function("exports","module",compiled)(mod.exports,mod);
const {assessmentVisualSvg,assessmentVisualSource,safeRaster,visualMatchesMode}=mod.exports;
const data=[{etiqueta:"A & B",valor:10},{etiqueta:"C < D",valor:20}];
const specimens=[
 {tipo:"barras",titulo:"Gráfico",unidad:"kg",datos:data},
 {tipo:"lineas",datos:[{etiqueta:"A",valor:-5},{etiqueta:"B",valor:10}]},
 {tipo:"circular",datos:data},
 {tipo:"rectangulo",base:8,altura:4,unidad:"cm"},
 {tipo:"triangulo",base:6,altura:3,unidad:"m"},
 {tipo:"circulo",radio:3,unidad:"cm"},
 {tipo:"angulo",grados:45},
 {tipo:"regla",maximo:10,inicio:1.2,fin:7.5,unidad:"cm"},
 {tipo:"mapa_esquematico",puntos:[{etiqueta:"Escuela",x:1,y:1},{etiqueta:"Plaza",x:5,y:6}]}
];
test("all nine numeric visual types render bounded self-contained SVG",()=>{
 for(const v of specimens){const svg=assessmentVisualSvg(v);assert.ok(svg,v.tipo);assert.match(svg,/^<svg /);assert.ok(!/NaN|Infinity|<script|foreignObject/.test(svg));assert.match(assessmentVisualSource({visual:v}),/^data:image\/svg\+xml/);}
 assert.match(assessmentVisualSvg(specimens[0]),/A &amp; B/);
 assert.match(assessmentVisualSvg(specimens[8]),/no representa límites geográficos reales/);
});
test("numeric dimensions, angle and ruler are not model-generated imagery",()=>{
 const rec=assessmentVisualSvg(specimens[3]);assert.match(rec,/8 cm/);assert.match(rec,/4 cm/);assert.match(rec,/width="400" height="200"/);
 assert.match(assessmentVisualSvg(specimens[5]),/r = 3 cm/);assert.match(assessmentVisualSvg(specimens[6]),/45°/);
 assert.match(assessmentVisualSvg(specimens[7]),/width="371.7/);
});
test("reject invalid values, geometry and duplicate map positions",()=>{
 for(const v of [null,{}, {tipo:"barras",datos:[{etiqueta:"A",valor:"2"},{etiqueta:"B",valor:3}]},{tipo:"circular",datos:[{etiqueta:"A",valor:0},{etiqueta:"B",valor:3}]},{tipo:"rectangulo",base:-1,altura:2},{tipo:"angulo",grados:180},{tipo:"regla",maximo:10,inicio:8,fin:2},{tipo:"mapa_esquematico",puntos:[{etiqueta:"A",x:0,y:0},{etiqueta:"B",x:0,y:0}]}])assert.equal(assessmentVisualSvg(v),null);
});
test("only safe raster sources or generated SVG are displayed; teacher image takes priority",()=>{
 const image="data:image/png;base64,AAAA";
 assert.equal(safeRaster(image),true);
 for(const src of ["https://example.com/x","data:image/svg+xml,<svg/>","javascript:alert(1)"]) assert.equal(assessmentVisualSource({ilustracion:src}),null);
 assert.equal(assessmentVisualSource({visual:specimens[0],ilustracion:image}),image);
 assert.equal(visualMatchesMode(specimens[0],"grafico"),true);
 assert.equal(visualMatchesMode(specimens[0],"geometria"),false);
 assert.equal(visualMatchesMode(specimens[8],"mapa"),true);
});
test("visual request, validation, saved uploads and both export formats are wired",()=>{
 const page=fs.readFileSync(path.join(__dirname,"../app/educantay-client.tsx"),"utf8"),api=fs.readFileSync(path.join(__dirname,"../app/api/ai-assessment/route.ts"),"utf8"),client=fs.readFileSync(path.join(__dirname,"../components/AssessmentItemVisual.tsx"),"utf8");
 assert.ok(page.includes("header,includeImages,visualMode,maxVisuals"));
 assert.ok(fs.readFileSync(path.join(__dirname,"../lib/assessment-word.server.ts"),"utf8").includes("new d.ImageRun({type:\"png\""));
 assert.ok(page.includes("visualSource:\"DOCENTE\""));
 assert.ok((page.match(/<AssessmentItemVisual item=/g)||[]).length>=3);
 assert.ok(page.includes("printWithAssessmentImages()"));
 assert.ok(client.includes('canvas.toBlob'));
 assert.ok(api.includes("visualItems.length>(includeImages"));
 assert.ok(api.includes("assessmentVisualSvg(item.visual)"));
 assert.ok(api.includes("!safeRaster(image)"));
 assert.ok(api.includes("candidate.configuracionVisual"));
});
