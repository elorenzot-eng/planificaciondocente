import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getSession } from "../../../lib/auth";
import { verifiedAnnualUnits } from "../../../lib/annual-planning";

export async function GET(req:Request){
 const s=await getSession();
 if(!s?.id)return NextResponse.json({error:"No autorizado"},{status:401});
 const url=new URL(req.url);
 const level=String(url.searchParams.get("level")||"").trim();
 const subject=String(url.searchParams.get("subject")||"").trim();
 const includeObjectives=url.searchParams.get("includeObjectives")==="1";
 if(includeObjectives&&(!level||!subject))return NextResponse.json({error:"Selecciona nivel y asignatura."},{status:400});
 const where:any={active:true};
 if(level)where.level=level;
 if(subject)where.subject=subject;
 const units=await prisma.curriculumUnit.findMany({
  where,
  include:{objectives:{include:{objective:true}}},
  orderBy:[{level:"asc"},{subject:"asc"},{number:"asc"}]
 });
 const mappedUnits=units.map((u:any)=>({...u,objectives:u.objectives.map((x:any)=>x.objective)}));
 if(includeObjectives){
  const objectives=await prisma.learningObjective.findMany({where:{level,subject},orderBy:{code:"asc"}});
  // Use the same verified official unit matrices as annual planning. Keep only IDs
  // present in this exact level/subject catalog; never fabricate or expand a unit's OA.
  const byId=new Map(objectives.map(o=>[o.id,o]));
  const resolved=verifiedAnnualUnits(level,subject,objectives,mappedUnits.map(u=>({id:u.id,number:u.number,title:u.title,objectiveIds:u.objectives.map((o:any)=>o.id)})));
  const scopedUnits=mappedUnits.map(u=>({...u,objectives:(resolved.find(r=>r.id===u.id)?.objectiveIds||[]).map(id=>byId.get(id)).filter(Boolean)}));
  return NextResponse.json({units:scopedUnits,objectives},{headers:{"Cache-Control":"no-store"}});
 }
 return NextResponse.json({units:mappedUnits});
}

// Deployment refresh: curriculum unit bank
