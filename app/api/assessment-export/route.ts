import {NextResponse} from "next/server";
import {getSession} from "../../../lib/auth";
import {prisma} from "../../../lib/prisma";
import {buildAssessmentWord,assessmentWordFilename,ASSESSMENT_WORD_FORMAT,ASSESSMENT_WORD_MIME} from "../../../lib/assessment-word.server";
import type {Prisma} from "@prisma/client";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const noCache={"Cache-Control":"private, no-store, max-age=0, must-revalidate","X-EducAntay-Assessment-Format":ASSESSMENT_WORD_FORMAT};
const error=(message:string,status:number)=>NextResponse.json({error:message},{status,headers:noCache});

export async function GET(req:Request) {
 const session=await getSession();
 if(!session?.id)return error("No autorizado",401);
 const user=await prisma.user.findUnique({where:{id:String(session.id)},select:{id:true,active:true,role:true,schoolId:true,organizationId:true}});
 if(!user?.active)return error("No autorizado",401);
 const query=new URL(req.url).searchParams;
 const id=query.get("id"),version=query.get("version");
 if(!id||!["student","teacher"].includes(version||""))return error("Evaluación o versión inválida",400);
 let where:Prisma.AssessmentWhereInput={id};
 if(user.role==="DOCENTE")where={id,userId:user.id};
 else if(user.role==="DIRECTOR"||user.role==="UTP"){
   if(!user.schoolId)return error("No autorizado",403);
   where={id,course:{schoolId:user.schoolId}};
 }else if(user.role==="SOSTENEDOR"){
   if(!user.organizationId)return error("No autorizado",403);
   where={id,course:{school:{organizationId:user.organizationId}}};
 }else if(user.role!=="SUPERADMIN")return error("No autorizado",403);
 const assessment=await prisma.assessment.findFirst({where,include:{course:{include:{school:{select:{name:true}},academicYear:{select:{year:true}}}},user:{select:{name:true,role:true}},objectives:{include:{objective:true}}}});
 if(!assessment)return error("Evaluación no encontrada",404);
 try{
  const teacher=version==="teacher";
  const buffer=await buildAssessmentWord(assessment,teacher);
  return new Response(new Uint8Array(buffer),{headers:{...noCache,"Content-Type":ASSESSMENT_WORD_MIME,"Content-Disposition":'attachment; filename="'+assessmentWordFilename(teacher)+'"'}});
 }catch(err){console.error("No se pudo exportar evaluación:",err);return error("No se pudo preparar el documento Word. Revisa los recursos visuales e intenta nuevamente.",500)}
}
