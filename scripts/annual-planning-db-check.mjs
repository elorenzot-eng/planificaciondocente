import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {SignJWT} from 'jose';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const prisma=new PrismaClient();
const base='http://127.0.0.1:3100/api/annual-planning';
assert.equal(process.env.ANNUAL_PLANNING_TEST_ONLY,'1','Only run against isolated CI database');
const token=async(id)=>'pd_session='+await new SignJWT({id}).setProtectedHeader({alg:'HS256'}).setExpirationTime('10m').sign(new TextEncoder().encode(process.env.AUTH_SECRET));
async function req(cookie,body){return fetch(base,{method:body?'POST':'GET',headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});}
try{
 const org=await prisma.organization.create({data:{name:'Annual planning CI fixture'}});
 const a=await prisma.user.create({data:{name:'A',email:'annual-a@example.invalid',role:'DOCENTE',organizationId:org.id}});
 const b=await prisma.user.create({data:{name:'B',email:'annual-b@example.invalid',role:'DOCENTE',organizationId:org.id}});
 const level='CI Annual',subject='CI Maths';
 const oa=await prisma.learningObjective.create({data:{code:'OA CI 1',text:'Synthetic test objective',level,subject,source:'CI'}});
 await prisma.curriculumUnit.create({data:{level,subject,number:1,title:'CI unit',source:'CI',objectives:{create:{objectiveId:oa.id}}}});
 const ca=await token(a.id),cb=await token(b.id);
 assert.equal((await req(null)).status,401);
 const input={year:2027,level,subject,course:'CI A',firstMonday:'2027-03-01',calendarWeeks:4,hoursPerWeek:3,excludedWeeks:[2],reserveWeeks:1,notes:'CI'};
 const individual=await prisma.user.create({data:{name:'Individual',email:'annual-individual@example.invalid',role:'DOCENTE',accountType:'INDIVIDUAL',organizationId:org.id}});
 const ci=await token(individual.id);
 assert.equal((await req(ci)).status,403,'Individual without subscription must not read annual plans');
 assert.equal((await req(ci,{action:'preview',input})).status,403,'Individual without subscription must not generate annual plan');
 assert.equal((await req(ci,{action:'save',input})).status,403,'Individual without subscription must not save annual plan');
 await prisma.user.update({where:{id:individual.id},data:{subscriptionStatus:'TRIAL',trialEndsAt:new Date(Date.now()+86400000)}});
 assert.equal((await req(ci,{action:'preview',input})).status,200,'Valid trial must allow annual planning');
 await prisma.user.update({where:{id:individual.id},data:{subscriptionStatus:'ACTIVE',subscriptionEndsAt:new Date(Date.now()-86400000)}});
 assert.equal((await req(ci,{action:'preview',input})).status,403,'Expired subscription must deny annual planning');
 await prisma.user.update({where:{id:individual.id},data:{subscriptionStatus:'ACTIVE',subscriptionEndsAt:new Date(Date.now()+86400000)}});
 assert.equal((await req(ci,{action:'preview',input})).status,200,'Active subscription must allow annual planning');
 const preview=await req(ca,{action:'preview',input});assert.equal(preview.status,200);const pp=await preview.json();assert.equal(pp.plan.teachingHours,6);assert.equal(pp.plan.objectiveCount,1);
 const created=await req(ca,{action:'save',input});assert.equal(created.status,201);const saved=await created.json();assert.ok(saved.id);
 const listed=await req(ca);assert.equal(listed.status,200);assert.ok((await listed.json()).plans.some(p=>p.id===saved.id));
 const other=await req(cb);assert.equal(other.status,200);assert.ok(!(await other.json()).plans.some(p=>p.id===saved.id));
 assert.equal((await req(cb,{action:'save',id:saved.id,input})).status,404);
 assert.equal((await req(ca,{action:'save',id:saved.id,input:{...input,notes:'updated'}})).status,200);
 const row=await prisma.annualPlan.findUnique({where:{id:saved.id}});assert.equal(row.content.input.notes,'updated');assert.equal(row.userId,a.id);
 assert.equal((await req(cb,{action:'generate-session',id:saved.id,sessionId:'s1'})).status,404);
 assert.equal((await req(ca,{action:'generate-session',id:saved.id,sessionId:'s999'})).status,404);
 assert.equal((await req(null,{action:'generate-session',id:saved.id,sessionId:'s1'})).status,401);
 const selectedPreview=await req(ca,{action:'preview',input:{...input,selectedObjectiveIds:[oa.id],sessionMinutes:45,dua:['accion']}});
 assert.equal(selectedPreview.status,200);const selectedPlan=(await selectedPreview.json()).plan;assert.equal(selectedPlan.input.sessionMinutes,45);assert.deepEqual(selectedPlan.input.dua,['accion']);assert.equal(selectedPlan.units[0].objectives[0].text,'Synthetic test objective');
 assert.equal((await req(ca,{action:'preview',input:{...input,selectedObjectiveIds:['invalid']}})).status,400);
 const real=require('./catalogs/oa-3-4-basico.cjs').find(x=>x.level==='4° Básico'&&x.subject==='Matemática');
 const realUnits=require('./catalogs/units-1-4-basico-verified.cjs').filter(x=>x.level===real.level&&x.subject===real.subject);
 const ids=new Map();for(const [code,text] of real.objectives){const o=await prisma.learningObjective.create({data:{code,text,level:real.level,subject:real.subject,source:'Catálogo de EducAntay',sourceUrl:real.sourceUrl}});ids.set(code,o.id);}
 for(const unit of realUnits)await prisma.curriculumUnit.create({data:{number:unit.number,title:unit.title,level:real.level,subject:real.subject,source:'Catálogo de EducAntay',sourceUrl:unit.sourceUrl,objectives:{create:(unit.objectiveCodes||[]).filter(code=>ids.has(code)).map(code=>({objectiveId:ids.get(code)}))}}});
 const realInput={...input,level:real.level,subject:real.subject,course:'4° A',calendarWeeks:40,hoursPerWeek:6,excludedWeeks:[18,19],reserveWeeks:2};
 const response=await req(ca,{action:'preview',input:realInput});assert.equal(response.status,200);const realPlan=(await response.json()).plan;assert.equal(realPlan.objectiveCount,27);assert.equal(realPlan.teachingHours,216);assert.equal(realPlan.units.filter(u=>u.id!=='unlinked').length,4);assert.equal(realPlan.unlinkedCount,20);
 const orderedIds=realPlan.units.filter(u=>u.id!=='unlinked'&&u.hours>0).map(u=>u.id).reverse();
 const orderedResponse=await req(ca,{action:'preview',input:{...realInput,unitOrder:orderedIds}});
 assert.equal(orderedResponse.status,200);
 const orderedPlan=(await orderedResponse.json()).plan;
 assert.equal(orderedPlan.weeks.find(w=>w.kind==='teaching').segments[0].unitId,orderedIds[0]);
 const excludedDates=['2027-03-01','2027-03-02','2027-03-03','2027-03-04','2027-03-05'];
 const calendarResponse=await req(ca,{action:'preview',input:{...realInput,excludedDates}});
 assert.equal(calendarResponse.status,200);
 const calendarPlan=(await calendarResponse.json()).plan;
 assert.equal(calendarPlan.weeks[0].kind,'excluded');
 assert.equal(calendarPlan.teachingHours,210);
 console.log('Calendar exclusion and teacher-directed unit ordering checks passed');
 console.log('Annual planning PostgreSQL + authenticated HTTP checks passed: real catalog, 27 OA, 4 units, 216 hours');
 if(process.env.ANNUAL_BROWSER_TEST==='1'){
   const {chromium}=await import('playwright');const browser=await chromium.launch({headless:true});
   try{const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});await context.addCookies([{name:'pd_session',value:ca.slice('pd_session='.length),url:'http://127.0.0.1:3100'}]);const page=await context.newPage();await page.goto('http://127.0.0.1:3100/');
   await page.getByRole('button',{name:/Planificación Anual Inteligente/}).first().click({timeout:90000});
   await page.locator('.annualPlanning').waitFor({state:'visible',timeout:15000}).catch(async error=>{console.error('Annual UI did not render:',{url:page.url(),body:(await page.locator('body').innerText()).slice(0,2500)});throw error;});
   await page.locator('.annualFields label').filter({hasText:/^Nivel/}).locator('select').selectOption({label:real.level});await page.locator('.annualFields label').filter({hasText:/^Asignatura/}).locator('select').selectOption({label:real.subject});await page.locator('.annualFields label').filter({hasText:/^Curso o sección/}).locator('input').fill('4° A - prueba UI');
   await page.getByRole('button',{name:'18',exact:true}).click();await page.getByRole('button',{name:'19',exact:true}).click();
   await page.locator('.annualMap select').first().waitFor();await page.getByRole('button',{name:'Generar distribución anual'}).click();await page.locator('.annualMetrics').waitFor();assert.match(await page.locator('.annualMetrics').innerText(),/216/);assert.match(await page.locator('.annualMetrics').innerText(),/27/);await page.getByRole('heading',{name:'Planificación clase a clase con IA'}).waitFor();assert.match(await page.locator('#annual-session-panel').innerText(),/108 sesiones previstas/);assert.equal(await page.getByRole('button',{name:'Generar año completo'}).isDisabled(),true);
   assert.ok(await page.locator('.annualGantt tbody tr').count()>0);await page.getByRole('button',{name:/Bajar/}).first().click();await page.getByText('Unidades reordenadas. Guarda para conservar los cambios.').waitFor();const selector=page.locator('.annualMap select').first();await selector.selectOption({index:2});await page.waitForFunction(()=>!document.querySelector('.annualPlanning button.primary:disabled'));await page.getByRole('button',{name:'Guardar plan'}).waitFor();await page.getByRole('button',{name:'Guardar plan'}).click();await page.getByText('Planificación guardada en tu cuenta.',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Generar año completo'}).isEnabled(),true);
   const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar Excel'}).click()]);const XLSX=require('xlsx');const wb=XLSX.readFile(await download.path());assert.deepEqual(wb.SheetNames,['Resumen','Unidades','Gantt','Semanas']);assert.ok(XLSX.utils.sheet_to_json(wb.Sheets.Semanas,{header:1}).length>=41);
   await page.reload();await page.getByRole('button',{name:/Planificación Anual Inteligente/}).click();await page.getByRole('button',{name:/Matemática · 4° A - prueba UI · 2027/}).click();await page.locator('.annualMetrics').waitFor();assert.match(await page.locator('.annualMetrics').innerText(),/216/);
   await page.setViewportSize({width:390,height:844});assert.equal(await page.locator('#educantay-mobile-section').isVisible(),true);assert.equal(await page.locator('.annualGrid').isVisible(),true);
   console.log('Annual planning desktop/mobile UI, manual links, reopen and Excel export passed');
   }finally{await browser.close();}
 }
}finally{await prisma.$disconnect();}
