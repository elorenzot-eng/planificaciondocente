// Additive reconciliation of the 27 differentiated HC subjects at startup.
const {createHash}=require("node:crypto");
const catalogs=[...require("./catalogs/oa-3-4-medio-hc-ciencias.cjs"),
 ...require("./catalogs/oa-3-4-medio-hc-verified-extra.cjs"),
 ...require("./catalogs/oa-3-4-medio-hc-matematica-lengua.cjs"),
 ...require("./catalogs/oa-3-4-medio-hc-historia-filosofia.cjs"),
 ...require("./catalogs/oa-3-4-medio-hc-filosofia-extra.cjs"),
 ...require("./catalogs/oa-3-4-medio-hc-diferenciada-artes-ef.cjs")];
const subjects=["Biología Celular y Molecular","Ciencias de la Salud","Física","Biología de los Ecosistemas","Química","Pensamiento Computacional y Programación","Geometría 3D","Límites, Derivadas e Integrales","Probabilidades y Estadística Descriptiva e Inferencial","Lectura y Escritura Especializadas","Taller de Literatura","Participación y Argumentación en Democracia","Comprensión Histórica del Presente","Economía y Sociedad","Geografía, Territorio y Desafíos Socioambientales","Filosofía Política","Estética","Seminario de Filosofía","Artes Visuales, Audiovisuales y Multimediales","Creación y Composición Musical","Interpretación Musical","Interpretación y Creación en Danza","Interpretación y Creación en Teatro","Diseño y Arquitectura","Promoción de Estilos de Vida Activos y Saludables","Ciencias del Ejercicio Físico y Deportivo","Expresión Corporal"];
const levels=["3° Medio HC","4° Medio HC"];
const blocks=[...new Map(catalogs.map(b=>[b.level+"|"+b.subject,b])).values()];
function validateBlocks(){
 if(subjects.length!==27||blocks.length!==54)throw Error("Incomplete HC differentiated catalog: "+blocks.length);
 for(const level of levels)for(const subject of subjects){
  const b=blocks.find(b=>b.level===level&&b.subject===subject);
  if(!b||!b.expected||b.objectives.length!==b.expected||new Set(b.objectives.map(o=>o[0])).size!==b.expected||b.objectives.some(o=>!o[0]||!o[1]))throw Error("Invalid OA block: "+level+" "+subject);
 }
}
async function reconcile(prisma){
 validateBlocks();
 const existing=await prisma.learningObjective.findMany({where:{level:{in:levels},subject:{in:subjects}},select:{level:true,subject:true,code:true}});
 const keys=new Set(existing.map(o=>JSON.stringify([o.level,o.subject,o.code])));
 const pending=blocks.flatMap(b=>b.objectives.filter(([code])=>!keys.has(JSON.stringify([b.level,b.subject,code]))).map(([code,text])=>({id:"hc-pd-"+createHash("sha256").update(JSON.stringify([b.level,b.subject,code])).digest("hex").slice(0,32),level:b.level,subject:b.subject,code,text,source:"Currículum Nacional · MINEDUC (síntesis referencial)",sourceUrl:b.sourceUrl})));
 if(pending.length)await prisma.learningObjective.createMany({data:pending,skipDuplicates:true});
 const units=await prisma.curriculumUnit.findMany({where:{level:{in:levels},subject:{in:subjects},active:true},select:{level:true,subject:true}});
 const unitScopes=new Set(units.map(u=>u.level+"|"+u.subject));
 // Never infer official unit-OA mappings. Where there are no units, offer the existing
 // teacher-defined structure without claiming official associations.
 const missingUnits=blocks.filter(b=>!unitScopes.has(b.level+"|"+b.subject)).flatMap(b=>[1,2,3,4].map(number=>({level:b.level,subject:b.subject,number,title:"Unidad "+number,source:"Educantay · selección docente (asociación MINEDUC pendiente)",sourceUrl:b.sourceUrl,active:true})));
 if(missingUnits.length)await prisma.curriculumUnit.createMany({data:missingUnits,skipDuplicates:true});
 const verified=await prisma.learningObjective.findMany({where:{level:{in:levels},subject:{in:subjects}},select:{level:true,subject:true,code:true}});
 const found=new Set(verified.map(o=>JSON.stringify([o.level,o.subject,o.code])));
 for(const b of blocks)for(const [code] of b.objectives)if(!found.has(JSON.stringify([b.level,b.subject,code])))throw Error("Missing OA after reconciliation: "+b.level+" "+b.subject+" "+code);
 console.log("[hc-pd] Validated "+blocks.length+" catalog scopes; "+pending.length+" OA pending insert; "+missingUnits.length+" unit placeholders pending insert.");
}
module.exports={blocks,subjects,validateBlocks,reconcile};
if(require.main===module){const {PrismaClient}=require("@prisma/client");const prisma=new PrismaClient();reconcile(prisma).catch(e=>{console.error("[hc-pd]",e);process.exitCode=1}).finally(()=>prisma.$disconnect())}
