const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const ts=require("typescript");
const source=fs.readFileSync(path.join(__dirname,"../lib/assessment-difficulty.ts"),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const mod={exports:{}};
new Function("exports","module",compiled)(mod.exports,mod);
const {difficultyBands,difficultyPresets,validDifficultyDistribution,parseDifficulty,difficultyCounts,difficultyMatches,difficultySummary,isWrittenAssessment}=mod.exports;
test("four presets and custom percentages are independent of passing threshold",()=>{
 assert.deepEqual(difficultyPresets,{Baja:{Baja:70,Media:25,Alta:5},Media:{Baja:30,Media:50,Alta:20},Alta:{Baja:10,Media:30,Alta:60},Mixta:{Baja:30,Media:40,Alta:30}});
 for(const level of Object.keys(difficultyPresets)) assert.deepEqual(parseDifficulty(level).porcentajes,difficultyPresets[level]);
 assert.deepEqual(parseDifficulty("Mixta",{Baja:0,Media:0,Alta:100}).porcentajes,{Baja:0,Media:0,Alta:100});
});
test("invalid percentages and unknown presets are rejected",()=>{
 for(const v of [null,{}, {Baja:30,Media:40,Alta:29},{Baja:-1,Media:51,Alta:50},{Baja:50.5,Media:49.5,Alta:0},{Baja:"30",Media:40,Alta:30}]) {
  assert.equal(validDifficultyDistribution(v),false);assert.equal(parseDifficulty("Mixta",v),null);
 }
 assert.equal(parseDifficulty("constructor"),null);
 assert.equal(parseDifficulty(""),null);
});
test("integer quotas are exact for 1–60 items",()=>{
 for(const p of Object.values(difficultyPresets))for(let n=1;n<=60;n++){
  const c=difficultyCounts(p,n);
  assert.equal(difficultyBands.reduce((sum,k)=>sum+c[k],0),n);
  for(const k of difficultyBands)assert.ok(Math.abs(c[k]-n*p[k]/100)<1);
 }
 assert.deepEqual(difficultyCounts(difficultyPresets.Mixta,20),{Baja:6,Media:8,Alta:6});
 assert.deepEqual(difficultyCounts({Baja:0,Media:0,Alta:100},7),{Baja:0,Media:0,Alta:7});
});
test("actual item labels must match quota, including count",()=>{
 const target={Baja:1,Media:1,Alta:1};
 assert.equal(difficultyMatches(difficultyBands.map(dificultad=>({dificultad})),target),true);
 assert.equal(difficultyMatches([{dificultad:"Baja"},{dificultad:"Baja"},{dificultad:"Alta"}],target),false);
 assert.equal(difficultyMatches([{dificultad:"Baja"},{}],target),false);
 assert.equal(difficultyMatches([],target),false);
});
test("legacy documents have no spurious difficulty; rubric structure is preserved",()=>{
 assert.equal(difficultySummary(undefined),"");
 assert.equal(difficultySummary({nivel:"Mixta",porcentajes:difficultyPresets.Mixta}),"Mixta · Baja: 30% · Media: 40% · Alta: 30%");
 assert.equal(isWrittenAssessment("Prueba objetiva"),true);
 assert.equal(isWrittenAssessment("Rúbrica"),false);
});
test("UI, API and exports keep difficulty separate from exigencia and student copies",()=>{
 const page=fs.readFileSync(path.join(__dirname,"../app/educantay-client.tsx"),"utf8");
 const api=fs.readFileSync(path.join(__dirname,"../app/api/ai-assessment/route.ts"),"utf8");
 assert.ok(page.includes("questions,totalScore,difficulty,difficultyLevel,difficultyDistribution"));
 assert.ok(page.includes("totalScore*difficulty/100"));
 assert.match(fs.readFileSync(path.join(__dirname,"../lib/assessment-word.server.ts"),"utf8"),/if\(showAnswers\)\{\s*const summary=difficultySummary/);
 assert.ok(page.includes("keyPrint"));
 assert.ok(page.includes("!validDifficultyDistribution(difficultyDistribution)"));
 assert.ok(api.includes("difficultyMatches(candidate.items,targetCounts)"));
 assert.ok(api.includes("candidate.configuracionDificultad"));
 assert.ok(api.indexOf("parseDifficulty(b.difficultyLevel")<api.indexOf("await reserveAiUse(u.id)"));
});
