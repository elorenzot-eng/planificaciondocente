import assert from 'node:assert/strict';
import {PrismaClient} from '@prisma/client';
import {SignJWT} from 'jose';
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
 const preview=await req(ca,{action:'preview',input});assert.equal(preview.status,200);const pp=await preview.json();assert.equal(pp.plan.teachingHours,6);assert.equal(pp.plan.objectiveCount,1);
 const created=await req(ca,{action:'save',input});assert.equal(created.status,201);const saved=await created.json();assert.ok(saved.id);
 const listed=await req(ca);assert.equal(listed.status,200);assert.ok((await listed.json()).plans.some(p=>p.id===saved.id));
 const other=await req(cb);assert.equal(other.status,200);assert.ok(!(await other.json()).plans.some(p=>p.id===saved.id));
 assert.equal((await req(cb,{action:'save',id:saved.id,input})).status,404);
 assert.equal((await req(ca,{action:'save',id:saved.id,input:{...input,notes:'updated'}})).status,200);
 const row=await prisma.annualPlan.findUnique({where:{id:saved.id}});assert.equal(row.content.input.notes,'updated');assert.equal(row.userId,a.id);
 console.log('Annual planning PostgreSQL + authenticated HTTP checks passed');
}finally{await prisma.$disconnect();}
