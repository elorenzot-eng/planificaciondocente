// Auditoría y carga aditiva de OA de 4° Básico. Por defecto NO escribe en la base de datos.
// Uso: node scripts/sync-oa-4-basico.cjs [--apply]
// Requiere DATABASE_URL y Prisma Client generado.
const {PrismaClient}=require("@prisma/client");
const prisma=new PrismaClient();
const blocks=[
 ...require("./catalogs/oa-3-4-basico.cjs"),
 ...require("./catalogs/oa-lengua-cultura-pueblos-originarios-1-6.cjs")
].filter(x=>x.level==="4° Básico");
const apply=process.argv.includes("--apply");
const source="Currículum Nacional · MINEDUC";
async function main(){
 const seen=new Set();let missing=0,created=0,existing=0;
 for(const block of blocks){
  const key=block.level+"|"+block.subject;
  if(seen.has(key))throw Error("Bloque duplicado: "+key);
  seen.add(key);
  if(block.objectives.length!==block.expected)throw Error("Conteo inválido: "+key);
  const codes=new Set();
  for(const [code,text] of block.objectives){
   if(!code||!text||codes.has(code))throw Error("Código duplicado o vacío: "+key+" "+code);
   codes.add(code);
  }
  const rows=await prisma.learningObjective.findMany({where:{level:block.level,subject:block.subject},select:{id:true,code:true,text:true}});
  const byCode=new Map();
  for(const row of rows){const group=byCode.get(row.code)||[];group.push(row);byCode.set(row.code,group);}
  const absent=block.objectives.filter(([code])=>!byCode.has(code));
  const duplicate=[...byCode].filter(([,v])=>v.length>1).map(([code,v])=>code+"("+v.length+")");
  const extra=rows.filter(x=>!codes.has(x.code)).map(x=>x.code);
  missing+=absent.length;existing+=block.objectives.length-absent.length;
  console.log(JSON.stringify({level:block.level,subject:block.subject,expected:block.expected,existing:block.expected-absent.length,missing:absent.map(([code])=>code),duplicates:duplicate,extra}));
  if(duplicate.length)throw Error("Existen OA duplicados en "+key+"; revisar antes de cargar.");
  if(apply){
   for(const [code,text] of absent){
    await prisma.learningObjective.create({data:{code,text,level:block.level,subject:block.subject,source,sourceUrl:block.sourceUrl||null}});
    created++;
   }
  }
 }
 console.log(JSON.stringify({mode:apply?"APPLY":"DRY_RUN",subjects:blocks.length,expected:blocks.reduce((n,b)=>n+b.expected,0),existing,missing,created}));
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>prisma.$disconnect());
