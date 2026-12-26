import {NextResponse} from "next/server";
import {prisma} from "../../../lib/prisma";
import {getActiveSessionUser} from "../../../lib/active-session";
import {buildAnnualPlan,validateAnnualInput} from "../../../lib/annual-planning";
import {Prisma} from "@prisma/client";
import {tpModules} from "../../../lib/tp-curriculum";
const tpSubject=(m:(typeof tpModules)[number])=>`${m.specialty}${m.mention?` (${m.mention})`:""} · ${m.code} · ${m.name}`;
const tpCatalog=tpModules.filter(m=>m.oa.length>0).map(m=>({level:m.level,subject:tpSubject(m),specialty:m.specialty,mention:m.mention||null}));
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function authorized(){
 const u=await getActiveSessionUser();
 if(!u||!(u.accountType==="INDIVIDUAL"||["SUPERADMIN","DIRECTOR","UTP","DOCENTE"].includes(u.role)))return null;
 if(u.accountType!=="INDIVIDUAL")return u;
 const subscription=await prisma.user.findUnique({where:{id:u.id},select:{subscriptionStatus:true,trialEndsAt:true,subscriptionEndsAt:true}});
 const now=Date.now();
 const trial=subscription?.subscriptionStatus==="TRIAL"&&!!subscription.trialEndsAt&&subscription.trialEndsAt.getTime()>now;
 const paid=subscription?.subscriptionStatus==="ACTIVE"&&!!subscription.subscriptionEndsAt&&subscription.subscriptionEndsAt.getTime()>now;
 return trial||paid?u:"SUBSCRIPTION_REQUIRED" as const;
}
function accessError(u:Awaited<ReturnType<typeof authorized>>){
 return u==="SUBSCRIPTION_REQUIRED"?json({error:"Necesitas una licencia o prueba vigente para usar la planificación anual. Revisa Mi cuenta y suscripción."},403):json({error:"No autorizado"},401);
}
export async function GET(req:Request){
 const u=await authorized();if(!u||u==="SUBSCRIPTION_REQUIRED")return accessError(u);
 const url=new URL(req.url);const level=url.searchParams.get("level"),subject=url.searchParams.get("subject");
 if(level&&subject){
  const [objectives,units]=await Promise.all([prisma.learningObjective.findMany({where:{level,subject},select:{id:true,code:true},orderBy:{code:"asc"}}),prisma.curriculumUnit.findMany({where:{level,subject,active:true},select:{id:true,title:true,objectives:{select:{objectiveId:true}}},orderBy:{number:"asc"}})]);
  return json({objectives,units:units.map(u=>({id:u.id,title:u.title,objectiveIds:u.objectives.map(o=>o.objectiveId)}))});
 }
 const [catalog,plans]=await Promise.all([prisma.learningObjective.findMany({where:{subject:{not:null}},distinct:["level","subject"],select:{level:true,subject:true},orderBy:[{level:"asc"},{subject:"asc"}]}),prisma.annualPlan.findMany({where:{userId:u.id},select:{id:true,title:true,content:true,updatedAt:true},orderBy:{updatedAt:"desc"},take:100})]);
 return json({catalog:[...catalog,...tpCatalog],plans});
}
export async function POST(req:Request){
 const u=await authorized();if(!u||u==="SUBSCRIPTION_REQUIRED")return accessError(u);
 let body:any,input;try{body=await req.json();input=validateAnnualInput(body.input);if(!["preview","save"].includes(body.action))throw new Error("Operación inválida");}catch(e){return json({error:e instanceof Error?e.message:"Datos inválidos"},400);}
 const tpModule=tpModules.find(m=>m.level===input.level&&tpSubject(m)===input.subject);
 if(input.level.endsWith("Medio TP")&&!tpModule)return json({error:"Módulo TP no disponible en el catálogo."},400);
 const [dbObjectives,dbUnits]=await Promise.all([prisma.learningObjective.findMany({where:{level:input.level,subject:input.subject},select:{id:true,code:true,sourceUrl:true},orderBy:[{code:"asc"},{id:"asc"}]}),prisma.curriculumUnit.findMany({where:{level:input.level,subject:input.subject,active:true},select:{id:true,title:true,objectives:{select:{objectiveId:true}}},orderBy:{number:"asc"}})]);
 const objectives=tpModule?tpModule.oa.map((code,index)=>({id:`tp:${tpModule.code}:${index}`,code:`${tpModule.code} · ${code}`,sourceUrl:null})):dbObjectives;
 const units=tpModule?[{id:`tp-unit:${tpModule.code}`,title:tpModule.name,objectiveIds:objectives.map(o=>o.id)}]:dbUnits.map(u=>({id:u.id,title:u.title,objectiveIds:u.objectives.map(o=>o.objectiveId)}));
 let plan;try{plan=buildAnnualPlan(input,objectives,units);}catch(e){return json({error:e instanceof Error?e.message:"No se pudo calcular el plan"},400);}
 if(body.action==="preview")return json({plan});
 const title=`${input.subject} · ${input.course||input.level} · ${input.year}`;
 const content=plan as unknown as Prisma.InputJsonValue;
 if(body.id){if(typeof body.id!=="string")return json({error:"ID inválido"},400);const saved=await prisma.annualPlan.updateMany({where:{id:body.id,userId:u.id},data:{title,content}});if(!saved.count)return json({error:"Plan no encontrado"},404);return json({id:body.id,plan});}
 const saved=await prisma.annualPlan.create({data:{userId:u.id,title,content},select:{id:true}});return json({id:saved.id,plan},201);
}
