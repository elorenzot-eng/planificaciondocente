// Only trusted, bounded numeric data are rendered; never execute model-provided SVG/HTML.
export const visualModes = ["auto","grafico","geometria","mapa","ilustracion"] as const;
export type VisualMode = typeof visualModes[number];
const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,c=>(({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"} as Record<string,string>)[c]||c));
const short=(v:unknown,max=55):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
const num=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&Math.abs(v)<=1000000&&(v===0||Math.abs(v)>=0.0001);
const pos=(v:unknown):v is number=>num(v)&&v>0;
const fmt=(v:number)=>String(Math.round(v*100000000)/100000000).replace(".",",");
const W=720,H=460;
const palette=["#1677a5","#d97706","#21835b","#8b5ca6","#bd4e4e","#4f677e","#829746","#4e9c9c"];
const tx=(x:number,y:number,t:unknown,extra="")=>`<text x="${x}" y="${y}" ${extra.includes("font-size=")?"":'font-size="16"'} fill="#172033" ${extra}>${esc(t)}</text>`;
const line=(x1:number,y1:number,x2:number,y2:number,extra="")=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra.includes("stroke=")?"":'stroke="#34465a"'} ${extra.includes("stroke-width=")?"":'stroke-width="2"'} ${extra}/>`;
function shell(body:string,title?:unknown){
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="white"/>${title?tx(W/2,30,title,'text-anchor="middle" font-weight="bold"'):''}${body}</svg>`;
}
export function assessmentVisualSvg(v:any):string|null {
 if(!v||typeof v!=="object"||Array.isArray(v))return null;
 const title=v.titulo;
 if(title!==undefined&&!short(title,75))return null;
 const unit=v.unidad===undefined?"":v.unidad;
 if(typeof unit!=="string"||unit.length>15)return null;
 if(["barras","lineas","circular"].includes(v.tipo)){
  const data=v.datos;
  if(!Array.isArray(data)||data.length<2||data.length>8||!data.every((d:any)=>d&&short(d.etiqueta,22)&&num(d.valor))||new Set(data.map((d:any)=>d.etiqueta)).size!==data.length)return null;
  if(v.tipo==="circular"){
   if(data.some((d:any)=>d.valor<=0))return null;
   const total=data.reduce((s:number,d:any)=>s+d.valor,0);let angle=-Math.PI/2;
   let body="";
   data.forEach((d:any,i:number)=>{const next=angle+2*Math.PI*d.valor/total;const x=220+155*Math.cos(angle),y=230+155*Math.sin(angle),x2=220+155*Math.cos(next),y2=230+155*Math.sin(next);
    body+=`<path d="M 220 230 L ${x} ${y} A 155 155 0 ${next-angle>Math.PI?1:0} 1 ${x2} ${y2} Z" fill="${palette[i]}" stroke="white" stroke-width="2"/><rect x="415" y="${75+i*43}" width="20" height="20" fill="${palette[i]}"/>`+tx(445,91+i*43,d.etiqueta+" ("+fmt(d.valor)+ (unit?" "+unit:"")+")");angle=next;});
   return shell(body,title);
  }
  const values=data.map((d:any)=>d.valor as number);
  const lo=Math.min(0,...values),hi=Math.max(0,...values);
  const rough=(hi-lo||1)/5,mag=10**Math.floor(Math.log10(rough));
  const step=([1,2,5,10].find(n=>n*mag>=rough)||10)*mag;
  const min=Math.floor(lo/step)*step,max=Math.max(min+step,Math.ceil(hi/step)*step);
  const x0=90,y0=65,pw=590,ph=300;
  const yy=(n:number)=>y0+ph*(max-n)/(max-min);
  let body=unit?tx(x0,53,unit):"";
  for(let i=0;i<=Math.round((max-min)/step);i++){const val=min+i*step;const y=yy(val);body+=line(x0,y,x0+pw,y,'stroke="#d8dee6" stroke-width="1"')+tx(x0-8,y+5,fmt(val),'text-anchor="end"');}
  body+=line(x0,y0,x0,y0+ph)+line(x0,yy(0),x0+pw,yy(0));
  const xp=(i:number)=>x0+pw*(i+.5)/data.length;
  data.forEach((d:any,i:number)=>{const x=xp(i),y=yy(d.valor);
   if(v.tipo==="barras"){const bw=Math.min(55,pw/data.length*.62);body+=`<rect x="${x-bw/2}" y="${Math.min(y,yy(0))}" width="${bw}" height="${Math.max(0.5,Math.abs(y-yy(0)))}" fill="#1677a5"/>`;}
   else{if(i>0)body+=line(xp(i-1),yy(data[i-1].valor),x,y,'stroke="#1677a5" stroke-width="3"');body+=`<circle cx="${x}" cy="${y}" r="5" fill="#1677a5"/>`;}
   body+=tx(x,y0+ph+20,d.etiqueta,`text-anchor="end" transform="rotate(-35 ${x} ${y0+ph+20})" font-size="14"`);
  });return shell(body,title);
 }
 if(v.tipo==="rectangulo"||v.tipo==="triangulo"){
  if(!pos(v.base)||!pos(v.altura)||Math.max(v.base/v.altura,v.altura/v.base)>25)return null;
  const scale=Math.min(400/v.base,275/v.altura),w=v.base*scale,h=v.altura*scale,x=(W-w)/2,y=85+(275-h)/2;
  let body=v.tipo==="rectangulo"?`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#dcebf2" stroke="#1677a5" stroke-width="3"/>`:`<path d="M ${x} ${y+h} L ${x+w} ${y+h} L ${x} ${y} Z" fill="#dcebf2" stroke="#1677a5" stroke-width="3"/>`;
  body+=tx(x+w/2,y+h+27,fmt(v.base)+(unit?" "+unit:""),'text-anchor="middle"')+tx(x-12,y+h/2,fmt(v.altura)+(unit?" "+unit:""),'text-anchor="end"');
  return shell(body,title);
 }
 if(v.tipo==="circulo"){
  if(!pos(v.radio))return null;return shell(`<circle cx="360" cy="244" r="145" fill="#dcebf2" stroke="#1677a5" stroke-width="3"/>`+line(360,244,505,244)+tx(430,232,"r = "+fmt(v.radio)+(unit?" "+unit:""),'text-anchor="middle"')+'<circle cx="360" cy="244" r="4" fill="#172033"/>',title);
 }
 if(v.tipo==="angulo"){
  if(!pos(v.grados)||v.grados>=180)return null;const radians=v.grados*Math.PI/180,x=360+210*Math.cos(radians),y=345-210*Math.sin(radians);
  const ax=360+65*Math.cos(radians),ay=345-65*Math.sin(radians);
  return shell(line(360,345,570,345)+line(360,345,x,y)+`<path d="M 425 345 A 65 65 0 0 0 ${ax} ${ay}" fill="none" stroke="#1677a5" stroke-width="3"/>`+tx(360+100*Math.cos(radians/2),345-100*Math.sin(radians/2),fmt(v.grados)+"°",'text-anchor="middle"'),title);
 }
 if(v.tipo==="regla"){
  if(!Number.isInteger(v.maximo)||v.maximo<5||v.maximo>20||!num(v.inicio)||!num(v.fin)||v.inicio<0||v.fin>v.maximo||v.fin<=v.inicio||!Number.isInteger(v.inicio*10)||!Number.isInteger(v.fin*10))return null;
  const x=(n:number)=>65+590*n/v.maximo;let body='<rect x="65" y="230" width="590" height="85" fill="#fff3cd" stroke="#34465a"/>';
  for(let i=0;i<=v.maximo*10;i++){const major=i%10===0,half=i%5===0;body+=line(x(i/10),230,x(i/10),major?273:half?255:244,'stroke-width="1"');if(major)body+=tx(x(i/10),295,i/10,'text-anchor="middle"');}
  body+=`<rect x="${x(v.inicio)}" y="185" width="${x(v.fin)-x(v.inicio)}" height="33" rx="3" fill="#1677a5"/>`+line(x(v.inicio),218,x(v.inicio),230)+line(x(v.fin),218,x(v.fin),230)+tx(655,340,unit||"cm",'text-anchor="end"');
  return shell(body,title);
 }
 if(v.tipo==="mapa_esquematico"){
  const points=v.puntos;
  if(!Array.isArray(points)||points.length<2||points.length>8||!points.every((p:any)=>p&&short(p.etiqueta,24)&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.x<=10&&p.y>=0&&p.y<=8)||new Set(points.map((p:any)=>p.x+","+p.y)).size!==points.length)return null;
  const x=(n:number)=>100+n*42,y=(n:number)=>390-n*42;
  let body=tx(360,448,"Mapa esquemático · no representa límites geográficos reales",'text-anchor="middle"');
  for(let i=0;i<=10;i++)body+=line(x(i),y(0),x(i),y(8),'stroke="#d8dee6" stroke-width="1"')+tx(x(i),412,i,'text-anchor="middle"');
  for(let j=0;j<=8;j++)body+=line(x(0),y(j),x(10),y(j),'stroke="#d8dee6" stroke-width="1"')+tx(82,y(j)+4,j,'text-anchor="end"');
  body+=line(640,115,640,65)+line(640,65,633,78)+line(640,65,647,78)+tx(640,55,"N",'text-anchor="middle"');
  points.forEach((p:any)=>{body+=`<circle cx="${x(p.x)}" cy="${y(p.y)}" r="6" fill="#1677a5"/>`+tx(x(p.x)+(p.x>=7?-8:8),y(p.y)-8,p.etiqueta,p.x>=7?'text-anchor="end"':"");});
  return shell(body,title);
 }
 return null;
}
export function safeRaster(value:unknown):value is string {
 return typeof value==="string"&&value.length<=8_000_000&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
}
export function assessmentVisualSource(item:any):string|null {
 if(safeRaster(item?.ilustracion))return item.ilustracion;
 const svg=assessmentVisualSvg(item?.visual);
 return svg?"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg):null;
}
export function visualMatchesMode(v:any,mode:VisualMode):boolean{
 if(mode==="auto")return true;
 if(mode==="grafico")return ["barras","lineas","circular"].includes(v?.tipo);
 if(mode==="geometria")return ["rectangulo","triangulo","circulo","angulo","regla"].includes(v?.tipo);
 if(mode==="mapa")return v?.tipo==="mapa_esquematico";
 return false;
}

/** Canonicalize harmless response-shape variations without inventing visual data.
 * An invalid required resource remains invalid (the caller must regenerate the instrument).
 */
export function normalizeAssessmentVisual(item:any,mode:VisualMode):boolean{
 if(!item||typeof item!=="object"||Array.isArray(item))return false;
 const raw=item.visual;
 const empty=raw==null||raw===false||raw===""||(typeof raw==="object"&&!Array.isArray(raw)&&Object.keys(raw).length===0);
 const promptValue=item.ilustracionPrompt;
 const top=typeof promptValue==="string"?promptValue.trim():"";
 const rawType=typeof raw?.tipo==="string"?raw.tipo.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""):"";
 const illustrationTypes=["ilustracion","ilustracion educativa","imagen","image","illustration","fotografia","foto"];
 const explicitIllustration=illustrationTypes.includes(rawType)||/^ilustracion(?:[ _-]|$)/.test(rawType)||/^ilustraciones(?:[ _-]|$)/.test(rawType);const placeholder=["ninguno","none","sin recurso","no aplica"].includes(rawType)&&Object.keys(raw||{}).every(k=>k==="tipo");
 const nested=explicitIllustration?[raw?.ilustracionPrompt,raw?.prompt,raw?.descripcion,raw?.["descripción"],raw?.description,raw?.promptImagen].find(v=>typeof v==="string"&&v.trim()):null;
 const imagePrompt=top||(typeof nested==="string"?nested.trim():"");
 // Exact diagrams always use their actual numeric data, never a textual image substitute.
 if(!empty&&assessmentVisualSvg(raw)){
  if(!visualMatchesMode(raw,mode))return false;
  delete item.ilustracionPrompt;
  return true;
 }
 if(!empty&&!placeholder&&!explicitIllustration)return false;
 if(promptValue!=null&&typeof promptValue!=="string")return false;
 if(imagePrompt){
  if(!(mode==="auto"||mode==="ilustracion")||imagePrompt.length>1200)return false;
  delete item.visual;item.ilustracionPrompt=imagePrompt;return true;
 }
 if(explicitIllustration)return false; // image requested but missing its description
 delete item.visual;delete item.ilustracionPrompt;return true;
}
export function assessmentVisualInstruction(enabled:boolean,mode:VisualMode,limit:number):string{
 if(!enabled)return "NO uses imágenes, gráficos externos, visual ni ilustracionPrompt. Todas las preguntas deben ser autónomas: redacta los datos, fuentes breves y descripciones necesarios en el enunciado; no hagas referencia a imágenes ausentes.";
 const common=`RECURSOS VISUALES: máximo ${limit} ítems con un recurso cada uno. Si no necesita recurso, omite ambos campos o usa visual:null e ilustracionPrompt:"". Usa visualAlt neutral. Las alternativas y la pauta deben corresponder a los datos; no reveles la respuesta en la imagen. `;
 const illustration="Para una ilustración educativa no cuantitativa, usa el campo ilustracionPrompt como cadena descriptiva breve (máximo 1200 caracteres). Ejemplo de campos del ítem: {ilustracionPrompt: 'Escena original de una fábrica durante la Revolución Industrial, sin texto ni respuestas', visual: null}. NO uses un objeto visual para ilustraciones. No inventes mapas reales, cifras, medidas ni fuentes históricas auténticas; si corresponde, identifica la imagen como recreación educativa.";
 const chart="Gráficos exactos: visual:{tipo:'barras'|'lineas'|'circular',titulo,unidad,datos:[{etiqueta,valor}]} (2 a 8 categorías distintas, etiquetas hasta 22 caracteres, valores numéricos finitos, circular solo positivos).";
 const geometry="Geometría exacta: visual:{tipo:'rectangulo'|'triangulo',base,altura,unidad} (triángulo rectángulo), {tipo:'circulo',radio,unidad}, {tipo:'angulo',grados} (0<grados<180), {tipo:'regla',maximo,inicio,fin,unidad} (maximo entero 5–20, inicio/fin en décimas).";
 const map="Mapas esquemáticos: visual:{tipo:'mapa_esquematico',titulo,puntos:[{etiqueta,x,y}]} (x entero 0–10, y entero 0–8; 2 a 8 puntos distintos). No representan geografía real; no hagas preguntas que requieran límites, escalas o ubicaciones reales sin mapa verificado.";
 if(mode==="ilustracion")return common+illustration;
 if(mode==="auto")return common+chart+" "+geometry+" "+map+" "+illustration+" Para visual numérico no añadas ilustracionPrompt.";
 return common+(mode==="grafico"?chart:mode==="geometria"?geometry:map)+" Usa solo ese tipo de recurso si es pertinente. Omite ilustracionPrompt.";
}
