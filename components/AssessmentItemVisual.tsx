"use client";
import { assessmentVisualSource } from "../lib/assessment-visual";
export function AssessmentItemVisual({item}:{item:any}){
 const src=assessmentVisualSource(item);
 return src?<figure className="assessmentVisual" style={{margin:"12px auto",maxWidth:620,breakInside:"avoid",pageBreakInside:"avoid"}}>
  <img src={src} alt={typeof item?.visualAlt==="string"?item.visualAlt:"Recurso visual del ítem"} style={{display:"block",width:"auto",maxWidth:"100%",maxHeight:440,height:"auto",margin:"0 auto",objectFit:"contain"}}/>
 </figure>:null;
}
function loadImage(src:string):Promise<HTMLImageElement>{
 return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error("No se pudo abrir el recurso visual"));image.src=src;});
}
function imageCanvas(image:HTMLImageElement,max:number){
 if(!image.naturalWidth||!image.naturalHeight)throw new Error("Imagen vacía");
 const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
 const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("No se pudo crear la imagen");
 ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas;
}
export async function assessmentVisualPng(item:any){
 const src=assessmentVisualSource(item);if(!src)return null;
 const image=await loadImage(src),canvas=imageCanvas(image,1440);
 const bytes=await new Promise<Uint8Array>((resolve,reject)=>canvas.toBlob(async b=>{if(!b){reject(new Error("No se pudo convertir la imagen"));return}try{resolve(new Uint8Array(await b.arrayBuffer()))}catch(e){reject(e)}},"image/png"));
 const scale=Math.min(1,590/canvas.width,410/canvas.height);
 return {bytes,width:Math.max(1,Math.round(canvas.width*scale)),height:Math.max(1,Math.round(canvas.height*scale))};
}
export async function readTeacherVisual(file:File){
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("Selecciona una imagen PNG, JPG o WebP de hasta 8 MB.");
 const url=URL.createObjectURL(file);
 try{const image=await loadImage(url);const canvas=imageCanvas(image,1280);return canvas.toDataURL("image/jpeg",0.85)}finally{URL.revokeObjectURL(url)}
}
export async function printWithAssessmentImages(){
 try{
  const images=Array.from(document.querySelectorAll<HTMLImageElement>(".assessmentVisual img"));
  await Promise.all(images.map(img=>img.decode()));
  window.print();
 }catch{window.alert("No se pudo cargar una imagen de la evaluación. Intenta nuevamente antes de exportar el PDF.")}
}
