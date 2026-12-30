export const materialTypes = ["Presentación","Guía de apoyo","Mapa conceptual","Mapa mental","Guía de aprendizaje","Afiche","Tríptico","Díptico","Otro material educativo"] as const;
export type MaterialLength = "breve" | "estandar" | "ampliado";
export type MaterialAudience = "estudiantes" | "docente";
export type MaterialStyle = "visual" | "impresion";
export type MaterialOptions = {length: MaterialLength; audience: MaterialAudience; style: MaterialStyle; slides: number; activities: boolean};
export const defaultMaterialOptions: MaterialOptions = {length:"estandar",audience:"estudiantes",style:"visual",slides:8,activities:true};
export function normalizeMaterialOptions(raw: unknown): MaterialOptions {
 const o=(raw && typeof raw==="object"?raw:{}) as Record<string,unknown>;
 const slides=typeof o.slides==="number"&&Number.isInteger(o.slides)?Math.min(16,Math.max(4,o.slides)):8;
 return {length:o.length==="breve"||o.length==="ampliado"?o.length:"estandar",audience:o.audience==="docente"?"docente":"estudiantes",style:o.style==="impresion"?"impresion":"visual",slides,activities:o.activities!==false};
}
export const materialGuide:Record<string,string>={
 "Presentación":"Una diapositiva por sección. Portada, propósito, explicación progresiva, ejemplos y cierre. Cada diapositiva debe tener título y máximo cuatro ideas breves; evita párrafos extensos.",
 "Guía de apoyo":"Organiza una ficha de consulta: conceptos, explicación, ejemplo resuelto, pasos, errores frecuentes y síntesis. Si se piden actividades, agrega práctica y retroalimentación.",
 "Guía de aprendizaje":"Diseña una guía de trabajo: objetivo, activación, explicación breve, ejemplo, actividades graduadas con espacio para responder, y cierre. No incluyas solucionario en un material para estudiantes.",
 "Mapa conceptual":"Expresa el concepto central, nodos jerárquicos, enlaces rotulados y relaciones explícitas. Describe conexiones en un organizador gráfico; no devuelvas solo un ensayo.",
 "Mapa mental":"Incluye un tema central y ramas con palabras clave, subramas, ejemplos y relaciones. Describe la disposición radial del organizador.",
 "Afiche":"Titular de impacto, mensaje central, tres a cinco bloques cortos, acción o recordatorio final. Diseña una sola pieza con jerarquía legible a distancia, sin textos largos.",
 "Tríptico":"Exactamente seis secciones que representen los seis paneles, con portada, contenido distribuido, recomendaciones y contraportada; rotula cada panel.",
 "Díptico":"Exactamente cuatro secciones que representen cuatro paneles: portada, dos interiores y contraportada; rotula cada panel.",
 "Otro material educativo":"Selecciona una estructura didáctica apropiada a las indicaciones del docente, con propósito y cierre."
};
export function materialDesignInstruction(type:string, raw:unknown):string{
 const o=normalizeMaterialOptions(raw);
 const size=o.length==="breve"?"breve y conciso":o.length==="ampliado"?"amplio, con más ejemplos y profundidad":"equilibrado";
 const count=type==="Presentación"?` Devuelve exactamente ${o.slides} secciones (diapositivas).`:"";
 return [materialGuide[type]||materialGuide["Otro material educativo"],count,`Extensión: ${size}. Público: ${o.audience==="docente"?"docente, con orientaciones pedagógicas":"estudiantes, con lenguaje y consignas adecuados a su edad; no reveles respuestas de actividades"}.`,o.style==="impresion"?"Diseño legible en escala de grises, sin fondos de alto consumo de tinta.":"Estilo visual, con jerarquía clara y apoyos gráficos.","No uses ilustraciones decorativas sin función pedagógica.",o.activities?"Incluye una actividad concreta apropiada al formato, cuando sea pertinente.":"No agregues ejercicios ni actividades independientes; enfócate en explicar y sintetizar."].join(" ");
}
export function validMaterialContent(value:unknown):boolean{
 if(!value||typeof value!=="object")return false;
 const p=value as Record<string,unknown>;
 return typeof p.titulo==="string"&&p.titulo.trim().length>0&&Array.isArray(p.secciones)&&p.secciones.length>0&&p.secciones.length<=30&&p.secciones.every((s:any)=>s&&typeof s==="object"&&typeof s.titulo==="string"&&s.titulo.trim()&&materialText(s.contenido).trim());
}
export function materialText(value:unknown):string{
 if(value==null)return "";
 if(typeof value==="string")return value.trim();
 if(typeof value==="number"||typeof value==="boolean")return String(value);
 if(Array.isArray(value))return value.map(materialText).filter(Boolean).join("\n");
 if(typeof value==="object")return Object.entries(value).map(([key,v])=>{const s=materialText(v);return s?key.replace(/([A-Z])/g," $1").replace(/^./,c=>c.toUpperCase())+": "+s:""}).filter(Boolean).join("\n");
 return "";
}
export function validMaterialImage(value:unknown):value is string{
 return typeof value==="string"&&(/^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=\s]+$/i.test(value)||/^https:\/\//i.test(value));
}
export function sectionImages(content:any,index:number):any[]{
 return (Array.isArray(content?.ilustraciones)?content.ilustraciones:[]).filter((v:any)=>validMaterialImage(v?.image)&&Number(v.seccion)===index+1);
}
export function otherImages(content:any):any[]{
 const count=Array.isArray(content?.secciones)?content.secciones.length:0;
 return (Array.isArray(content?.ilustraciones)?content.ilustraciones:[]).filter((v:any)=>validMaterialImage(v?.image)&&(!Number.isInteger(Number(v.seccion))||Number(v.seccion)<1||Number(v.seccion)>count));
}
