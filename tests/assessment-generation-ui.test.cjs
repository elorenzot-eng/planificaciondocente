const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const page=fs.readFileSync("app/educantay-client.tsx","utf8");
const component=page.slice(page.indexOf("function RealAssessmentGenerator"),page.indexOf("function downloadPlanningPdf"));
const source=component.slice(component.indexOf("const jobStorageKey="),component.indexOf("\nconst saveEdit="));
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2020}}).outputText;
function harness(overrides={}){
 const state={loading:[],messages:[],requests:[],result:null};const storage=new Map();let clock=0;
 const args={validDifficultyDistribution:()=>true,difficultyDistribution:{Baja:30,Media:40,Alta:30},data:{aiReady:true},courseLoading:false,courseId:"1medio",isTP:false,subject:"Historia, Geografía y Ciencias Sociales",moduleId:"",tpUnitId:"",unitId:"",selected:["oa1"],objectives:[{id:"oa1"}],adaptationsRequired:false,adaptationsDescription:"",setMsg:x=>state.messages.push(x),setLoading:x=>state.loading.push(x),fetch:async(url,req)=>{state.requests.push({url,payload:req.body?JSON.parse(req.body):null});return req.method==="POST"?{ok:true,status:202,json:async()=>({jobId:JSON.parse(req.body).jobId,status:"RUNNING"})}:{ok:true,status:200,json:async()=>({status:"COMPLETED",assessment:{id:"test",content:{items:[]}}})}},selectedModule:null,selectedTpUnit:null,selectedUnit:null,type:"SUMMATIVE",instrument:"Prueba mixta",generationMode:"AI",itemComposition:[],questions:10,totalScore:20,difficulty:60,difficultyLevel:"Mixta",itemScores:[],duration:"45 minutos",instructions:"",header:{},includeImages:true,visualMode:"auto",maxVisuals:4,sourcePlanning:null,setResult:x=>state.result=x,setVisualItemIndex:()=>{},setEditJson:()=>{},useEffect:()=>{},sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},crypto:{randomUUID:()=>"12345678-abcd-efgh-1234-123456789012"},Date:{now:()=>clock},setTimeout:fn=>{clock+=60_000;fn()},...overrides};
 const generate=new Function(...Object.keys(args),compiled+";return generate;")(...Object.values(args));
 return {state,generate,storage};
}
test("Historia 1 medio: official OA selection permits generation without a curriculum unit",async()=>{
 const {state,generate}=harness();await generate();
 assert.equal(state.requests.length,2);assert.equal(state.requests[0].url,"/api/ai-assessment");
 assert.deepEqual(state.requests[0].payload.objectiveIds,["oa1"]);assert.equal(state.requests[0].payload.subject,"Historia, Geografía y Ciencias Sociales");
 assert.match(state.requests[1].url,/jobId=/);assert.equal(state.result.id,"test");assert.deepEqual(state.loading,[true,false]);
});
test("stale or missing OA selection blocks request with actionable message",async()=>{
 const {state,generate}=harness({selected:["stale"]});await generate();
 assert.equal(state.requests.length,0);assert.match(state.messages.at(-1),/Objetivo de Aprendizaje/);
});
test("TP module permits official OA selection without specific AE",async()=>{
 const {state,generate}=harness({isTP:true,moduleId:"module",subject:"",selectedModule:{name:"Electricidad"}});
 await generate();assert.equal(state.requests.length,2);assert.equal(state.requests[0].payload.moduleId,"module");
});
test("network interruptions keep the job ID for later recovery; invalid submission clears it",async()=>{
 const n=harness({fetch:async()=>{throw Error("offline")}});await n.generate();assert.deepEqual(n.state.loading,[true,false]);assert.match(n.state.messages.at(-1),/consulta/);assert.ok(n.storage.get("educantayPendingAssessmentJob"));
 const b=harness({fetch:async()=>({ok:false,status:400,json:async()=>({error:"Selecciona OA"})})});await b.generate();assert.deepEqual(b.state.loading,[true,false]);assert.equal(b.state.messages.at(-1),"Selecciona OA");assert.equal(b.storage.size,0);
});
test("resume existing job without a second POST",async()=>{
 const {state,generate,storage}=harness({selected:[]});storage.set("educantayPendingAssessmentJob","previous-job");await generate();assert.equal(state.requests.length,1);assert.match(state.requests[0].url,/jobId=previous-job/);assert.equal(state.result.id,"test");assert.equal(storage.size,0);
});
test("mobile feedback is rendered next to the generation button; optional unit remains selectable",()=>{
 assert.match(component,/Unidad de Aprendizaje \(opcional\)/);
 assert.match(component,/Seleccionar todos los OA visibles/);
 assert.match(component,/onClick=\{generate\}[\s\S]{0,600}role="status"/);
 assert.match(component,/disabled=\{loading\|\|visualSaving\|\|courseLoading\}/);
});
