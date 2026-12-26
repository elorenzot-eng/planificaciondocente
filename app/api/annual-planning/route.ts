import {NextResponse} from "next/server";
import {prisma} from "../../../lib/prisma";
import {getActiveSessionUser} from "../../../lib/active-session";
import {buildAnnualPlan,validateAnnualInput} from "../../../lib/annual-planning";
import {Prisma} from "@prisma/client";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
async function authorized(){const u=await getActiveSessionUser();return u&&(u.accountType==="INDIVIDUAL"||["SUPERADMIN","DIRECTOR","UTP","DOCENTE"].includes(u.role))?u:null;}
export async function GET(){
 const u=await authorized();if(!u)return json({error:"No autorizado"},401);
 const [catalog,plans]=await Promise.all([prisma.learningObjective.findMany({where:{subject:{not:null}},distinct:["level","subject"],select:{level:true,subject:true},orderBy:[{level:"asc"},{subject:"asc"}]}),prisma.annualPlan.findMany({where:{userId:u.id},select:{id:true,title:true,content:true,updatedAt:true},orderBy:{updatedAt:"desc"},take:100})]);
 return json({catalog,plans});
}
export async function POST(req:Request){
 const u=await authorized();if(!u)return json({error:"No autorizado"},401);
 let body:any,input;try{body=await req.json();input=validateAnnualInput(body.input);if(!["preview","save"].includes(body.action))throw new Error("Operación inválida");}catch(e){return json({error:e instanceof Error?e.message:"Datos inválidos"},400);}
 const [objectives,units]=await Promise.all([prisma.learningObjective.findMany({where:{level:input.level,subject:input.subject},select:{id:true,code:true,sourceUrl:true},orderBy:[{code:"asc"},{id:"asc"}]}),prisma.curriculumUnit.findMany({where:{level:input.level,subject:input.subject,active:true},select:{id:true,title:true,objectives:{select:{objectiveId:true}}},orderBy:{number:"asc"}})]);
 let plan;try{plan=buildAnnualPlan(input,objectives,units.map(u=>({id:u.id,title:u.title,objectiveIds:u.objectives.map(o=>o.objectiveId)})));}catch(e){return json({error:e instanceof Error?e.message:"No se pudo calcular el plan"},400);}
 if(body.action==="preview")return json({plan});
 const title=`${input.subject} · ${input.course||input.level} · ${input.year}`;
 const content=plan as unknown as Prisma.InputJsonValue;
 if(body.id){if(typeof body.id!=="string")return json({error:"ID inválido"},400);const saved=await prisma.annualPlan.updateMany({where:{id:body.id,userId:u.id},data:{title,content}});if(!saved.count)return json({error:"Plan no encontrado"},404);return json({id:body.id,plan});}
 const saved=await prisma.annualPlan.create({data:{userId:u.id,title,content},select:{id:true}});return json({id:saved.id,plan},201);
}
