const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {normalizeMaterialOptions,materialDesignInstruction,validMaterialContent,materialText,sectionImages,otherImages,materialTypes}=require("../lib/support-material-design.ts");
test("normaliza opciones antiguas y evita parámetros arbitrarios",()=>{
 assert.deepEqual(normalizeMaterialOptions(null),{length:"estandar",audience:"estudiantes",style:"visual",slides:8,activities:true});
 assert.deepEqual(normalizeMaterialOptions({length:"ampliado",audience:"docente",style:"impresion",slides:99,activities:false}),{length:"ampliado",audience:"docente",style:"impresion",slides:16,activities:false});
 assert.equal(normalizeMaterialOptions({slides:"12"}).slides,8);
});
test("cada tipo de material tiene una instrucción de formato propia",()=>{
 assert.equal(new Set(materialTypes.map(t=>materialDesignInstruction(t,{}))).size,materialTypes.length);
 assert.match(materialDesignInstruction("Presentación",{slides:12}),/exactamente 12 secciones/);
 assert.match(materialDesignInstruction("Tríptico",{}),/seis secciones/);
 assert.match(materialDesignInstruction("Guía de aprendizaje",{activities:false}),/No agregues ejercicios/);
});
test("rechaza respuestas de IA sin contenido y conserva el contenido estructurado",()=>{
 assert.equal(validMaterialContent({titulo:"Guía",secciones:[]}),false);
 assert.equal(validMaterialContent({titulo:"Guía",secciones:[{titulo:"Inicio",contenido:null}]}),false);
 assert.equal(validMaterialContent({titulo:"Guía",secciones:[{titulo:"Inicio",contenido:["Actividad 1","Actividad 2"]}]}),true);
 assert.equal(materialText({conceptos:["Uno","Dos"]}),"Conceptos: Uno\nDos");
});
test("coloca cada imagen en su sección, sin duplicar las antiguas",()=>{
 const a={image:"data:image/png;base64,AAAA",seccion:1},b={image:"https://example.org/a.png"},c={image:"javascript:alert(1)"};
 const p={secciones:[{},{}],ilustraciones:[a,b,c]};
 assert.deepEqual(sectionImages(p,0),[a]);
 assert.deepEqual(sectionImages(p,1),[]);
 assert.deepEqual(otherImages(p),[b]);
});
test("integración conserva reserva y devolución de cupo y ofrece descargas desde el módulo y Mi carpeta",()=>{
 const root=path.join(__dirname,"..");
 const route=fs.readFileSync(path.join(root,"app/api/ai-material/route.ts"),"utf8");
 const client=fs.readFileSync(path.join(root,"app/educantay-client.tsx"),"utf8");
 assert.match(route,/reserveAiUse\(u.id\)/);assert.match(route,/entitlement.reserved&&!generationSucceeded\)await releaseAiUse/);
 assert.match(route,/validMaterialContent\(generated\)/);
 assert.match(client,/MaterialPreview content=\{p\} type=\{result.materialType\}/);
 assert.match(client,/MaterialWordButton material=\{opened\}/);
 assert.match(client,/materialOptions,courseId/);
 assert.match(client,/finally\{setLoading\(false\)\}/);
});
