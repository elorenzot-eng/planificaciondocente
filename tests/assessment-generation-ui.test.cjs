const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const page=fs.readFileSync("app/page.tsx","utf8");
const component=page.slice(page.indexOf("function RealAssessmentGenerator"),page.indexOf("function downloadPlanningPdf"));
const source=component.slice(component.indexOf("const generate=async()=>"),component.indexOf("\nconst saveEdit="));
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
function harness(overrides={}){
 const state={loading:[],messages:[],requests:[],result:null};
 const args={validDifficultyDistribution:()=>true,difficultyDistribution:{Baja:30,Media:40,Alta:30},data:{aiReady:true},courseLoading:false,courseId:"1medio",isTP:false,subject:"Historia, Geografía y Ciencias Sociales",moduleId:"",tpUnitId:"",unitId:"",selected:["oa1"],objectives:[{id:"oa1"}],adaptationsRequired:false,adaptationsDescription:"",setMsg:x=>state.messages.push(x),setLoading:x=>state.loading.push(x),fetch:async(url,req)=>{state.requests.push({url,payload:JSON.parse(req.body)});return {ok:true,json:async()=>({assessment:{id:"test",content:{items:[]}}})}},selectedModule:null,selectedTpUnit:null,selectedUnit:null,type:"SUMMATIVE",instrument:"Prueba mixta",generationMode:"AI",itemComposition:[],questions:10,totalScore:20,difficulty:60,difficultyLevel:"Mixta",itemScores:[],duration:"45 minutos",instructions:"",header:{},includeImages:true,visualMode:"auto",maxVisuals:4,sourcePlanning:null,setResult:x=>state.result=x,setVisualItemIndex:()=>{},setEditJson:()=>{},...overrides};
 const generate=new Function(...Object.keys(args),compiled+";return generate;")(...Object.values(args));
 return {state,generate};
}
test("Historia 1 medio: official OA selection permits generation without a curriculum unit",async()=>{
 const {state,generate}=harness();await generate();
 assert.equal(state.requests.length,1);assert.equal(state.requests[0].url,"/api/ai-assessment");
 assert.deepEqual(state.requests[0].payload.objectiveIds,["oa1"]);assert.equal(state.requests[0].payload.subject,"Historia, Geografía y Ciencias Sociales");
 assert.equal(state.result.id,"test");assert.deepEqual(state.loading,[true,false]);
});
test("stale or missing OA selection blocks request with actionable message",async()=>{
 const {state,generate}=harness({selected:["stale"]});await generate();
 assert.equal(state.requests.length,0);assert.match(state.messages.at(-1),/Objetivo de Aprendizaje/);
});
test("TP module permits official OA selection without specific AE",async()=>{
 const {state,generate}=harness({isTP:true,moduleId:"module",subject:"",selectedModule:{name:"Electricidad"}});
 await generate();assert.equal(state.requests.length,1);assert.equal(state.requests[0].payload.moduleId,"module");
});
test("network or non-JSON errors do not leave generation stuck",async()=>{
 const n=harness({fetch:async()=>{throw Error("offline")}});await n.generate();assert.deepEqual(n.state.loading,[true,false]);assert.match(n.state.messages.at(-1),/conexión/);
 const b=harness({fetch:async()=>({ok:false,json:async()=>{throw Error("HTML error")}})});await b.generate();assert.deepEqual(b.state.loading,[true,false]);assert.match(b.state.messages.at(-1),/respuesta válida/);
});
test("mobile feedback is rendered next to the generation button; optional unit remains selectable",()=>{
 assert.match(component,/Unidad de Aprendizaje \(opcional\)/);
 assert.match(component,/Seleccionar todos los OA visibles/);
 assert.match(component,/onClick=\{generate\}[\s\S]{0,600}role="status"/);
 assert.match(component,/disabled=\{loading\|\|visualSaving\|\|courseLoading\}/);
});
