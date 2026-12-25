import {prisma} from "../prisma";
import {checkAiEntitlement} from "../ai-entitlement";
import {canAccessInstitutionalExams,institutionalExamError} from "../institutional-exams";

export class PaesQuotaError extends Error {
 constructor(message:string,public status:number=429){super(message);}
}
export async function assertPaesAiAccess(userId:string){
 const user=await prisma.user.findUnique({where:{id:userId},select:{active:true,role:true,accountType:true}});
 if(!user?.active)throw new PaesQuotaError("Cuenta inactiva.",403);
 if(!canAccessInstitutionalExams(user))throw new PaesQuotaError(institutionalExamError,403);
 const access=await checkAiEntitlement(userId);
 if(!access.ok)throw new PaesQuotaError(access.error||"No tienes generaciones IA disponibles.");
}
// The institutional completion receipt is idempotent. Individual accounts are no longer eligible.
export async function chargeCompletedPaes(userId:string,jobId:string){
 return prisma.$transaction(async tx=>{
  const user=await tx.user.findUnique({where:{id:userId},select:{active:true,role:true,accountType:true}});
  if(!user?.active)throw new PaesQuotaError("Cuenta inactiva.",403);
  if(!canAccessInstitutionalExams(user))throw new PaesQuotaError(institutionalExamError,403);
  const claim=await tx.paesInternalJob.updateMany({where:{id:jobId,userId,status:"COMPLETED",aiChargedAt:null},data:{aiChargedAt:new Date()}});
  if(claim.count!==1){
   const job=await tx.paesInternalJob.findFirst({where:{id:jobId,userId,status:"COMPLETED"},select:{aiChargedAt:true}});
   if(job?.aiChargedAt)return;
   throw new PaesQuotaError("Ensayo no disponible para este usuario.",403);
  }
 });
}
