import {materialText,normalizeMaterialOptions,sectionImages,otherImages} from "./support-material-design";

export async function createSupportMaterialWord(result:any):Promise<Blob>{
 const {Document,Packer,Paragraph,TextRun,HeadingLevel,PageOrientation,ImageRun,AlignmentType}=await import("docx");
 const p=result?.content||{};
 const style=normalizeMaterialOptions(p.materialOptions).style;
 const accent=style==="impresion"?"202020":"164A79";
 const type=String(result.materialType||"Material de apoyo");
 const landscape=["Presentación","Díptico","Tríptico","Afiche"].includes(type);
 const children:any[]=[];
 const heading=(text:string,level:any=HeadingLevel.HEADING_2,pageBreakBefore=false)=>new Paragraph({heading:level,pageBreakBefore,children:[new TextRun({text,bold:true,color:accent})],spacing:{before:160,after:120}});
 const paragraphs=(v:unknown,bold=false)=>materialText(v).split(/\r?\n/).filter(Boolean).map(text=>new Paragraph({children:[new TextRun({text,bold,size:22})],spacing:{after:100}}));
 const field=(label:string,value:unknown)=>{const text=materialText(value);if(text)children.push(new Paragraph({children:[new TextRun({text:label+": ",bold:true}),new TextRun({text})],spacing:{after:80}}))};
 const addImage=async(v:any)=>{
  // Generated images are normally WebP data URLs. Decode to PNG for Word compatibility.
  try{
   if(!/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(String(v.image)))throw Error("Imagen no incorporable");
   const im=new Image();
   await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Imagen no disponible")),6000);im.onload=()=>{clearTimeout(timer);resolve()};im.onerror=()=>{clearTimeout(timer);reject(Error("No se pudo cargar la imagen"))};im.src=v.image});
   const scale=Math.min(1,560/Math.max(im.naturalWidth,im.naturalHeight));const canvas=document.createElement("canvas");
   canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
   const ctx=canvas.getContext("2d");if(!ctx)throw Error("No se pudo convertir la imagen");
   ctx.drawImage(im,0,0,canvas.width,canvas.height);
   const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(x=>x?resolve(x):reject(Error("Imagen no disponible")),"image/png"));
   const renderScale=Math.min(1,420/Math.max(canvas.width,canvas.height));
   children.push(new Paragraph({alignment:AlignmentType.CENTER,children:[new ImageRun({type:"png",data:new Uint8Array(await blob.arrayBuffer()),transformation:{width:Math.max(1,Math.round(canvas.width*renderScale)),height:Math.max(1,Math.round(canvas.height*renderScale))}})]}));
  }catch{children.push(...paragraphs("Ilustración sugerida: "+(materialText(v.descripcion)||"Revisar recurso visual")));}
  if(v.descripcion)children.push(...paragraphs(v.descripcion));
 };
 children.push(heading(materialText(result.title||p.titulo||type),HeadingLevel.HEADING_1));
 field("Tipo",type);field("Curso",result.course?.name||p.curso);field("Asignatura",result.subject||p.asignatura);field("Docente",result.user?.name||p.profesorNombre);field("OA",p.objetivoAprendizaje);field("Propósito",p.proposito);
 children.push(...paragraphs(p.instrucciones));
 const sections=Array.isArray(p.secciones)?p.secciones:[];
 for(let i=0;i<sections.length;i++){
  const s=sections[i]||{};
  children.push(heading(materialText(s.titulo)||"Sección "+(i+1),HeadingLevel.HEADING_2,type==="Presentación"&&i>0));
  children.push(...paragraphs(s.contenido));
  if(s.apoyoVisual)field("Apoyo visual",s.apoyoVisual);
  for(const im of sectionImages(p,i))await addImage(im);
 }
 if(p.organizadorGrafico&&materialText(p.organizadorGrafico)){children.push(heading("Organizador gráfico"),...paragraphs(p.organizadorGrafico))}
 if(p.actividadVisual&&materialText(p.actividadVisual)){children.push(heading("Actividad visual"),...paragraphs(p.actividadVisual))}
 const extras=otherImages(p);if(extras.length){children.push(heading("Ilustraciones didácticas"));for(const im of extras)await addImage(im)}
 if(p.cierre)children.push(heading("Cierre"),...paragraphs(p.cierre));
 const doc=new Document({creator:"EducAntay",title:String(result.title||type),styles:{default:{document:{run:{font:"Arial",size:22,color:"202020"}}}},sections:[{properties:{page:{size:{orientation:landscape?PageOrientation.LANDSCAPE:PageOrientation.PORTRAIT},margin:{top:900,bottom:900,left:900,right:900}}},children}]});
 return Packer.toBlob(doc);
}
export async function downloadSupportMaterialWord(result:any){
 const blob=await createSupportMaterialWord(result);
 const url=URL.createObjectURL(blob);const a=document.createElement("a");
 a.href=url;a.download=(String(result?.title||"Material EducAntay").replace(/[\\/:*?"<>|]+/g,"-").slice(0,120)||"Material EducAntay")+".docx";
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
