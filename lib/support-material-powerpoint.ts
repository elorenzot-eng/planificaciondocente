import {materialText,normalizeMaterialOptions,sectionImages,otherImages} from "./support-material-design";

const clean=(v:unknown)=>materialText(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"");
const shorten=(s:string,max:number)=>s.length<=max?s:s.slice(0,max-1).replace(/\s+\S*$/,"")+"…";
type Picture={data:string;width:number;height:number};
const picture=async(value:unknown):Promise<Picture|null>=>{
 const s=String(value||"").replace(/\s/g,"").replace(/^data:image\/jpg/i,"data:image/jpeg");
 if(!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(s))return null;
 if(typeof document==="undefined"){
  // The PNG header supplies dimensions for server-side tests; web export uses Image.
  if(!s.startsWith("data:image/png;"))return null;
  try{const header=atob(s.split(",")[1].slice(0,40));if(header.slice(1,4)!=="PNG")return null;const n=(i:number)=>header.charCodeAt(i)*16777216+header.charCodeAt(i+1)*65536+header.charCodeAt(i+2)*256+header.charCodeAt(i+3);const width=n(16),height=n(20);return width&&height?{data:s,width,height}:null}catch{return null}
 }
 try{
  const image=new Image();
  await new Promise<void>((resolve,reject)=>{const t=setTimeout(()=>reject(Error("Imagen no disponible")),6000);image.onload=()=>{clearTimeout(t);resolve()};image.onerror=()=>{clearTimeout(t);reject(Error("Imagen no disponible"))};image.src=s});
  if(!image.naturalWidth||!image.naturalHeight)return null;
  if(!s.startsWith("data:image/webp;"))return {data:s,width:image.naturalWidth,height:image.naturalHeight};
  const scale=Math.min(1,1400/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)return null;ctx.drawImage(image,0,0,canvas.width,canvas.height);return {data:canvas.toDataURL("image/png"),width:canvas.width,height:canvas.height};
 }catch{return null}
};
/** Downloads use the existing material, not a new AI generation. All text and design shapes are editable. */
export async function createSupportMaterialPowerPoint(result:any):Promise<Blob>{
 if(result?.materialType!=="Presentación")throw Error("El recurso no es una presentación");
 const p=result.content||{};const sections=Array.isArray(p.secciones)?p.secciones:[];
 if(!sections.length||sections.length>30)throw Error("La presentación no tiene diapositivas válidas");
 const {default:PptxGenJS}=await import("pptxgenjs");const pptx=new PptxGenJS();
 pptx.layout="LAYOUT_WIDE";pptx.author="EducAntay";pptx.subject=clean(result.subject||p.asignatura);pptx.title=clean(result.title||p.titulo||"Presentación EducAntay");
 const grayscale=normalizeMaterialOptions(p.materialOptions).style==="impresion";
 const navy=grayscale?"222222":"163951",accent=grayscale?"555555":"137A78",pale=grayscale?"F1F1F1":"E9F4F3",muted="536579";
 const metadata=[clean(result.course?.name||p.curso),clean(result.subject||p.asignatura)].filter(Boolean).join(" · ");
 for(let i=0;i<sections.length;i++){
  const s=sections[i]||{},slide=pptx.addSlide(),title=clean(s.titulo)||`Diapositiva ${i+1}`,body=clean(s.contenido);
  slide.background={color:"FFFFFF"};
  slide.addShape(pptx.ShapeType.rect,{x:0,y:0,w:13.333,h:.16,line:{color:accent,transparency:100},fill:{color:accent}});
  slide.addText(shorten(metadata||"Recurso pedagógico",85),{x:.65,y:.39,w:11.9,h:.32,fontFace:"Arial",fontSize:13,color:accent,bold:true,margin:0});
  slide.addText(shorten(title,115),{x:.65,y:.91,w:12.0,h:1.0,fontFace:"Arial",fontSize:32,bold:true,color:navy,margin:0,fit:"shrink",valign:"middle"});
  const imgs=sectionImages(p,i);
  const chosen=imgs.find(im=>im?.image);
  const data=chosen?await picture(chosen.image):null;
  const bodyW=data?7.35:11.95;
  const lines=body.split(/\r?\n/).map((v:string)=>v.trim()).filter(Boolean);
  const visible=shorten(lines.join("\n"),data?530:820);
  const chunks=visible.split("\n").filter(Boolean);
  const cards=chunks.length>=2&&chunks.length<=4&&chunks.every(v=>v.length<=180);
  if(cards){
   const h=Math.min(1.04,3.95/chunks.length),g=.13;
   chunks.forEach((line,index)=>{
    const y=2.03+index*(h+g);
    slide.addShape(pptx.ShapeType.roundRect,{x:.65,y,w:bodyW,h,line:{color:pale,transparency:100},fill:{color:pale}});
    slide.addText(line,{x:.86,y:y+.09,w:bodyW-.42,h:h-.18,fontFace:"Arial",fontSize:23,color:navy,margin:0,fit:"shrink",valign:"middle"});
   });
  }else{
   slide.addText(visible||" ",{x:.65,y:2.07,w:bodyW,h:3.98,fontFace:"Arial",fontSize:data?22:25,color:navy,margin:0,fit:"shrink",valign:"top"});
  }
  if(data){
   try{slide.addImage({data:data.data,...slideImageContain(data,8.35,2.12,4.3,3.45),altText:shorten(clean(chosen.descripcion)||"Ilustración educativa",180)});}
   catch{slide.addText("Ilustración sugerida: "+shorten(clean(chosen.descripcion)||"Revisar apoyo visual",180),{x:8.35,y:2.25,w:4.3,h:2.9,fontFace:"Arial",fontSize:18,color:muted,fit:"shrink"});}
   const caption=clean(chosen.descripcion);if(caption)slide.addText(shorten(caption,125),{x:8.35,y:5.63,w:4.3,h:.53,fontFace:"Arial",fontSize:12,color:muted,margin:0,fit:"shrink"});
  }
  slide.addShape(pptx.ShapeType.line,{x:.65,y:6.79,w:12,h:0,line:{color:"DCE5E8",width:1}});
  slide.addText("EducAntay",{x:.65,y:6.98,w:5,h:.25,fontFace:"Arial",fontSize:12,bold:true,color:accent,margin:0});
  slide.addText(`${i+1} / ${sections.length}`,{x:11.35,y:6.98,w:1.3,h:.25,fontFace:"Arial",fontSize:12,color:muted,align:"right",margin:0});
  const notes=[title,body,clean(s.apoyoVisual)&&"Apoyo visual: "+clean(s.apoyoVisual),clean(s.disposicionVisual)&&"Disposición: "+clean(s.disposicionVisual),...imgs.map(im=>clean(im.descripcion)&&"Ilustración: "+clean(im.descripcion))];
  if(i===0)notes.push("Objetivo de aprendizaje: "+clean(p.objetivoAprendizaje),"Propósito: "+clean(p.proposito),"Instrucciones: "+clean(p.instrucciones));
  if(i===sections.length-1)notes.push("Organizador gráfico: "+clean(p.organizadorGrafico),"Actividad: "+clean(p.actividadVisual),"Cierre: "+clean(p.cierre),...otherImages(p).map(im=>"Ilustración complementaria: "+clean(im.descripcion)));
  slide.addNotes(notes.filter(Boolean).join("\n\n"));
 }
 const output=await pptx.write({outputType:"blob",compression:true});
 return output as Blob;
}
function slideImageContain(data:Picture,x:number,y:number,w:number,h:number){const scale=Math.min(w/data.width,h/data.height),iw=data.width*scale,ih=data.height*scale;return {x:x+(w-iw)/2,y:y+(h-ih)/2,w:iw,h:ih}}
export async function downloadSupportMaterialPowerPoint(result:any){
 const blob=await createSupportMaterialPowerPoint(result);const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=(String(result?.title||"Presentación EducAntay").replace(/[\\/:*?"<>|]+/g,"-").slice(0,120)||"Presentación EducAntay")+".pptx";
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
