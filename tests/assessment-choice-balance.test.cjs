const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
const mod={exports:{}};new Function("exports","module",ts.transpileModule(fs.readFileSync("lib/assessment-choice-balance.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod.exports,mod);
const {balanceAssessmentChoices}=mod.exports;
const question=(i,n=4)=>({numero:i+1,tipo:"Selección múltiple",enunciado:"Pregunta "+(i+1),alternativas:Array.from({length:n},(_,j)=>j===0?"Correcta "+i:"Distractor "+i+"-"+j),respuestaCorrecta:"A",oa:"OA 1",puntaje:i%3+1,dificultad:"Media"});
const random=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
test("20 preguntas con la misma clave se equilibran 5 por letra y mantienen respuesta, puntos y OA",()=>{
 const data={items:Array.from({length:20},(_,i)=>question(i)),pautaCorreccion:Array.from({length:20},(_,i)=>({numero:i+1,respuestaCorrecta:"A"}))};
 assert.equal(balanceAssessmentChoices(data,random(9)).ok,true);
 const keys=data.items.map(x=>x.respuestaCorrecta[0]);
 for(const l of "ABCD")assert.equal(keys.filter(k=>k===l).length,5);
 assert.ok(!keys.some((l,i)=>i>=2&&l===keys[i-1]&&l===keys[i-2]));
 data.items.forEach((x,i)=>{assert.equal(x.alternativas[keys[i].charCodeAt(0)-65],"Correcta "+i);assert.equal(x.puntaje,i%3+1);assert.equal(x.oa,"OA 1");assert.equal(x.dificultad,"Media");assert.equal(data.pautaCorreccion[i].respuestaCorrecta,x.respuestaCorrecta)});
});
test("cada longitud de alternativas se equilibra, sin cambiar verdadero/falso ni desarrollo",()=>{
 const open={numero:5,tipo:"Desarrollo",enunciado:"Explica",respuestaCorrecta:"Explicación",puntaje:5};
 const vf={numero:6,tipo:"Verdadero/Falso",alternativas:["Verdadero","Falso"],respuestaCorrecta:"Verdadero"};
 const rubric={numero:5,criterios:["Criterio de desarrollo"],puntaje:5};
 const data={items:[question(0,2),question(1,4),question(2,2),question(3,4),open,vf],pautaCorreccion:[{numero:1,respuestaCorrecta:"A"},{numero:2,respuestaCorrecta:"A"},{numero:3,respuestaCorrecta:"A"},{numero:4,respuestaCorrecta:"A"},rubric,{numero:6,respuestaCorrecta:"Verdadero"}]};
 assert.equal(balanceAssessmentChoices(data,random(20)).ok,true);assert.notEqual(data.items[0].respuestaCorrecta[0],data.items[2].respuestaCorrecta[0]);assert.notEqual(data.items[1].respuestaCorrecta[0],data.items[3].respuestaCorrecta[0]);assert.deepEqual(data.items[4],open);assert.deepEqual(data.items[5],vf);assert.deepEqual(data.pautaCorreccion[4],rubric);
});
test("reconoce respuesta por texto, letra con texto y opción marcada",()=>{
 const items=[{...question(0),respuestaCorrecta:"Correcta 0"},{...question(1),respuestaCorrecta:"A) Correcta 1"},{...question(2),respuestaCorrecta:undefined,alternativas:question(2).alternativas.map((texto,j)=>({letra:"ABCD"[j],texto,correcta:j===0}))}];
 const d={items,pautaCorreccion:[]};assert.equal(balanceAssessmentChoices(d,random(4)).ok,true);d.items.forEach((x,i)=>assert.equal(x.alternativas[x.respuestaCorrecta.charCodeAt(0)-65],"Correcta "+i));
});
test("rechaza claves contradictorias, duplicadas o alternativas dependientes del orden sin alterar contenido",()=>{
 for(const invalid of [{...question(0),respuestaCorrecta:"B) Correcta 0"},{...question(0),alternativas:["Correcta 0","Duplicada","Duplicada","Otra"]},{...question(0),alternativas:["Correcta 0","Distractor","Otra","Todas las anteriores"]}]){
  const data={items:[invalid],pautaCorreccion:[]};const before=JSON.stringify(data);assert.equal(balanceAssessmentChoices(data,random(2)).ok,false);assert.equal(JSON.stringify(data),before);
 }
});
test("la distribución cambia entre evaluaciones sin alterar la corrección",()=>{
 const keys=seed=>{const d={items:Array.from({length:20},(_,i)=>question(i)),pautaCorreccion:[]};assert.equal(balanceAssessmentChoices(d,random(seed)).ok,true);return d.items.map(x=>x.respuestaCorrecta[0]).join("")};
 assert.notEqual(keys(1),keys(2));
});
