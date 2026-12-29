import {NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import {prisma} from "../../../lib/prisma";
import {getSession,createSession} from "../../../lib/auth";

const normalizeEmail=(value:unknown)=>String(value??"").trim().toLowerCase();
const validEmail=(email:string)=>email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export async function PATCH(req:Request){
 const s=await getSession();if(!s?.id)return NextResponse.json({error:"No autorizado"},{status:401});
 const u=await prisma.user.findUnique({where:{id:String(s.id)}});if(!u?.active||u.accountType!=="INDIVIDUAL")return NextResponse.json({error:"Cuenta no habilitada"},{status:403});
 const b=await req.json();const name=String(b.name||"").trim();const currentPassword=String(b.currentPassword||"");const newPassword=String(b.newPassword||"");
 const email=b.email===undefined?u.email:normalizeEmail(b.email);
 const changingEmail=email!==u.email;
 if(name.length<2)return NextResponse.json({error:"Ingresa un nombre válido"},{status:400});
 if(changingEmail){
  if(!validEmail(email))return NextResponse.json({error:"Ingresa un correo electrónico válido"},{status:400});
  if(normalizeEmail(b.emailConfirmation)!==email)return NextResponse.json({error:"Los correos electrónicos no coinciden"},{status:400});
 }
 if(newPassword&&newPassword.length<8)return NextResponse.json({error:"La nueva contraseña debe tener al menos 8 caracteres"},{status:400});
 if((newPassword||changingEmail)&&(!u.passwordHash||!currentPassword||!(await bcrypt.compare(currentPassword,u.passwordHash))))return NextResponse.json({error:"La contraseña actual no es correcta"},{status:400});
 if(changingEmail&&await prisma.user.findUnique({where:{email}}))return NextResponse.json({error:"Este correo ya está registrado"},{status:409});
 const data:{name:string;email?:string;passwordHash?:string}={name};
 if(changingEmail)data.email=email;
 if(newPassword)data.passwordHash=await bcrypt.hash(newPassword,12);
 try{
  const updated=await prisma.$transaction(async tx=>{
   const result=await tx.user.update({where:{id:u.id},data});
   if(changingEmail||newPassword)await tx.passwordResetToken.deleteMany({where:{userId:u.id}});
   return result;
  });
  if(changingEmail)await createSession({id:updated.id,name:updated.name,email:updated.email,role:updated.role,accountType:updated.accountType,organizationId:updated.organizationId,schoolId:updated.schoolId});
  return NextResponse.json({ok:true,name:updated.name,email:updated.email});
 }catch(error:any){
  if(changingEmail&&error?.code==="P2002")return NextResponse.json({error:"Este correo ya está registrado"},{status:409});
  return NextResponse.json({error:"No fue posible actualizar tus datos. Vuelve a intentarlo."},{status:500});
 }
}
