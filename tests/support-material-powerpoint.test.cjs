const test=require("node:test");
const assert=require("node:assert/strict");
const {registerHooks}=require("node:module");
const fs=require("node:fs");
const path=require("node:path");
const JSZip=require("jszip");
registerHooks({resolve(specifier,context,next){return next(specifier==="./support-material-design"&&context.parentURL?.endsWith("/support-material-powerpoint.ts")?"./support-material-design.ts":specifier,context)}});
const png="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAMCAIAAADkharWAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAGElEQVQokWP4cEGBJMQwquHCaCh9wBYGACaOaBBRIj+9AAAAAElFTkSuQmCC";
const sample={materialType:"Presentación",title:"Fracciones",course:{name:"4° Básico"},subject:"Matemática",content:{objetivoAprendizaje:"OA 8",secciones:[{titulo:"Inicio",contenido:"Partes de un todo\nNumerador y denominador"},{titulo:"Ejemplo",contenido:"Una mitad"},{titulo:"Práctica",contenido:"Actividad individual"},{titulo:"Cierre",contenido:"Reflexión"}],ilustraciones:[{seccion:2,image:png,descripcion:"Modelo visual"}],cierre:"Revisar respuestas"}};
test("exporta presentación editable con cuatro diapositivas, imagen y notas",async()=>{
 const {createSupportMaterialPowerPoint}=await import("../lib/support-material-powerpoint.ts");
 const blob=await createSupportMaterialPowerPoint(sample);
 const zip=await JSZip.loadAsync(await blob.arrayBuffer());
 assert.equal(Object.keys(zip.files).filter(x=>/^ppt\/slides\/slide\d+\.xml$/.test(x)).length,4);
 const one=await zip.file("ppt/slides/slide1.xml").async("string"),two=await zip.file("ppt/slides/slide2.xml").async("string");
 assert.match(one,/<a:t>Partes de un todo<\/a:t>/);assert.match(two,/<p:pic>/);
 assert.match(await zip.file("ppt/notesSlides/notesSlide1.xml").async("string"),/OA 8/);
 assert.match(await zip.file("ppt/notesSlides/notesSlide4.xml").async("string"),/Revisar respuestas/);
});
test("ignora tipos de recurso distintos y presentaciones vacías",async()=>{
 const {createSupportMaterialPowerPoint}=await import("../lib/support-material-powerpoint.ts");
 await assert.rejects(createSupportMaterialPowerPoint({...sample,materialType:"Guía de apoyo"}),/no es una presentación/);
 await assert.rejects(createSupportMaterialPowerPoint({...sample,content:{}}),/diapositivas válidas/);
});
test("descarga disponible en resultado, recientes y Mi carpeta y aprovecha la planificación",()=>{
 const s=fs.readFileSync(path.join(__dirname,"../app/educantay-client.tsx"),"utf8");
 const api=fs.readFileSync(path.join(__dirname,"../app/api/ai-material/route.ts"),"utf8");
 for(const name of ["result","opened","x"])assert.ok(s.includes("<MaterialPowerPointButton material={"+name+"}/>"));
 assert.match(s,/targetMaterialType:"Presentación",planningSummary:/);
 assert.match(api,/Base de la planificación docente/);
});

test("exportación autenticada de material existente, sin consumo de IA ni importación en navegador",()=>{
 const api=fs.readFileSync(path.join(__dirname,"../app/api/ai-material/powerpoint/route.ts"),"utf8");
 const client=fs.readFileSync(path.join(__dirname,"../app/educantay-client.tsx"),"utf8");
 assert.match(api,/getSession\(\)/);assert.match(api,/userId:u.id/);assert.match(api,/materialType:"Presentación"/);
 assert.doesNotMatch(api,/reserveAiUse|openai.com/);assert.doesNotMatch(client,/import\("\.\.\/lib\/support-material-powerpoint"\)/);
 assert.match(client,/\/api\/ai-material\/powerpoint\?id=/);
});
test("convierte imágenes WebP generadas por la IA y las incrusta como PNG",async()=>{
 const sharp=require("sharp");
 const webp=await sharp({create:{width:32,height:16,channels:3,background:"#147a79"}}).webp().toBuffer();
 const {createSupportMaterialPowerPoint}=await import("../lib/support-material-powerpoint.ts");
 const content={...sample.content,ilustraciones:[{seccion:2,image:"data:image/webp;base64,"+webp.toString("base64"),descripcion:"Apoyo visual"}]};
 const blob=await createSupportMaterialPowerPoint({...sample,content});
 const zip=await JSZip.loadAsync(await blob.arrayBuffer());
 assert.ok(Object.keys(zip.files).some(x=>/^ppt\/media\/.*\.png$/.test(x)));
 assert.match(await zip.file("ppt/slides/slide2.xml").async("string"),/<p:pic>/);
});
