import {NextResponse} from "next/server";
import {prisma} from "../../../../lib/prisma";
import {getSession} from "../../../../lib/auth";
import {createSupportMaterialPowerPoint} from "../../../../lib/support-material-powerpoint";

export const runtime="nodejs";
export const dynamic="force-dynamic";

export async function GET(req:Request){
 const session=await getSession();
 if(!session?.id)return NextResponse.json({error:"No autorizado"},{status:401});
 const u=await prisma.user.findUnique({where:{id:String(session.id)},select:{id:true,role:true,accountType:true,active:true,schoolId:true,organizationId:true}});
 if(!u?.active)return NextResponse.json({error:"No autorizado"},{status:403});
 const id=new URL(req.url).searchParams.get("id")?.trim();
 if(!id||id.length>128)return NextResponse.json({error:"Material requerido"},{status:400});
 let scope:any={userId:u.id};
 if(u.accountType!=="INDIVIDUAL"&&u.role!=="DOCENTE"){
  if(u.role==="SUPERADMIN")scope={};
  else if(u.role==="SOSTENEDOR"&&u.organizationId)scope={course:{school:{organizationId:u.organizationId}}};
  else if(u.schoolId)scope={course:{schoolId:u.schoolId}};
 }
 const material=await prisma.supportMaterial.findFirst({where:{id,materialType:"Presentación",...scope},include:{course:{select:{name:true}}}});
 if(!material)return NextResponse.json({error:"Presentación no encontrada"},{status:404});
 try{
  const blob=await createSupportMaterialPowerPoint(material);
  return new Response(blob,{headers:{"Content-Type":"application/vnd.openxmlformats-officedocument.presentationml.presentation","Content-Disposition":'attachment; filename="presentacion-educantay.pptx"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }catch(error){console.error("[ai-material/powerpoint] export",error);return NextResponse.json({error:"No fue posible generar el archivo"},{status:500})}
}
