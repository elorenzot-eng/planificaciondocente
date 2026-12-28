// Balance choice positions once, before persistence, so student and teacher documents agree.
const answerFields=["respuestaCorrecta","respuesta_correcta","correctAnswer","answer","respuesta","solucion","solución","clave"] as const;
const letter=(i:number)=>String.fromCharCode(65+i);
const norm=(s:unknown)=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().replace(/\s+/g," ").toLowerCase();
const label=/^\s*([A-Z])\s*[).:\-]\s*([\s\S]+)$/i;
const positional=(s:string)=>/\b(?:todas?|ningunas?|ambas?)\s+(?:las\s+)?(?:anteriores|precedentes|siguientes)\b/i.test(s)||/\b(?:[Aa]lternativa|[Oo]pci[oó]n|[Rr]espuesta)s?\s+[A-H]\b|\b[A-H]\s+(?:y|o|e)\s+[A-H]\b/.test(s);
const choiceType=(item:any)=>{const t=norm(item?.tipo);return /seleccion (?:multiple|unica|de alternativas)|(?:opcion|respuesta) multiple|alternativas?|multiple choice/.test(t)||(!t&&Array.isArray(item?.alternativas)&&item.alternativas.length>=3)};
function parseOptions(item:any){
 if(!Array.isArray(item.alternativas)||item.alternativas.length<2||item.alternativas.length>8)throw Error("Cantidad de alternativas inválida");
 const flagged:number[]=[];
 const options:string[]=item.alternativas.map((a:any,i:number)=>{
  const raw=typeof a==="string"?a:a?.texto??a?.contenido??a?.text??a?.label;
  if(typeof raw!=="string"||!raw.trim())throw Error("Alternativa vacía");
  const m=raw.match(label);
  if(m&&m[1].toUpperCase()!==letter(i))throw Error("Letra de alternativa incoherente");
  if(a&&typeof a==="object"){
   if(a.letra!=null&&String(a.letra).replace(/[).:\s]/g,"").toUpperCase()!==letter(i))throw Error("Letra de alternativa incoherente");
   if(a.correcta===true||a.correct===true||a.esCorrecta===true)flagged.push(i);
  }
  const text=(m?m[2]:raw).trim();
  if(!text||positional(text))throw Error("Alternativa dependiente de su posición");
  return text;
 });
 if(new Set(options.map(norm)).size!==options.length)throw Error("Alternativas duplicadas");
 if(positional(String(item.enunciado??"")))throw Error("Enunciado dependiente de la posición de las alternativas");
 const refs:number[]=[...flagged];
 if(flagged.length>1)throw Error("Más de una alternativa correcta");
 const resolve=(value:any):number=>{
  if(value&&typeof value==="object"&&!Array.isArray(value)){
   const parts=[value.letra??value.letter,value.texto??value.contenido??value.text].filter(v=>v!=null&&String(v).trim());
   if(!parts.length)throw Error("Respuesta correcta sin formato");
   const indices=parts.map(resolve);
   if(new Set(indices).size!==1)throw Error("Respuesta correcta incoherente");
   return indices[0];
  }
  if(typeof value!=="string")throw Error("Respuesta correcta sin formato");
  const trimmed=value.trim(),m=trimmed.match(label);
  if(m){const i=m[1].toUpperCase().charCodeAt(0)-65;if(i<0||i>=options.length||norm(m[2])!==norm(options[i]))throw Error("Letra y texto de la respuesta no coinciden");return i;}
  const exact=options.findIndex(a=>norm(a)===norm(trimmed));
  const match=trimmed.match(/^(?:(?:alternativa|opci[oó]n|respuesta)\s+)?([a-z])\s*[).:]?$/i);
  const byLetter=match?match[1].toUpperCase().charCodeAt(0)-65:-1;
  if(exact>=0&&byLetter>=0&&byLetter<options.length&&exact!==byLetter)throw Error("Respuesta ambigua");
  if(exact>=0)return exact;
  if(byLetter>=0&&byLetter<options.length)return byLetter;
  throw Error("No se pudo identificar la alternativa correcta");
 };
 for(const field of answerFields)if(item[field]!=null&&String(item[field]).trim())refs.push(resolve(item[field]));
 if(!refs.length||new Set(refs).size!==1)throw Error("Clave de selección múltiple ausente o contradictoria");
 return {options,correct:refs[0]};
}
function shuffle<T>(a:T[],random:()=>number):T[]{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b;}
function positions(count:number,n:number,random:()=>number){
 const order=shuffle(Array.from({length:n},(_,i)=>i),random);
 const pool=Array.from({length:count},(_,i)=>order[i%n]);
 const streak=(a:number[])=>a.some((x,i)=>i>=2&&x===a[i-1]&&x===a[i-2]);
 for(let i=0;i<60;i++){const candidate=shuffle(pool,random);if(!streak(candidate))return candidate;}
 return pool; // balanced fallback without runs
}
function rowNumber(row:any){
 if(row&&typeof row==="object"){const n=row.numero??row.item??row.pregunta??row.num;return /^\d+$/.test(String(n??""))?Number(n):null;}
 const m=typeof row==="string"?row.match(/^\s*(?:[ií]tem\s+|pregunta\s+)?(\d+)\s*[).:\-]/i):null;return m?Number(m[1]):null;
}
function safeExplanation(row:any){
 if(!row||typeof row!=="object")return undefined;
 const v=row.justificacion??row.explicacion??row.fundamento;
 return typeof v==="string"&&!positional(v)&&!/(?:^|\s)[A-Z][).:]\s/.test(v)?v:undefined;
}
export function balanceAssessmentChoices(candidate:any,random:()=>number=Math.random):{ok:true}|{ok:false;reason:string}{
 try{
  const items:any[]=Array.isArray(candidate?.items)?candidate.items:[];
  const selected=items.flatMap((item:any,index:number)=>choiceType(item)?[{index,item,...parseOptions(item)}]:[]);
  if(!selected.length)return {ok:true};
  const groups=new Map<number,typeof selected>();
  for(const entry of selected){const n=entry.options.length;groups.set(n,[...(groups.get(n)||[]),entry]);}
  const original=Array.isArray(candidate.pautaCorreccion)?candidate.pautaCorreccion:[];
  const itemNumbers=items.map((item:any,i:number)=>Number(item.numero??i+1));
  if(itemNumbers.some((n:number)=>!Number.isInteger(n)||n<1)||new Set(itemNumbers).size!==items.length)throw Error("Numeración de ítems inválida");
  const known=new Map<number,any>();
  for(const [i,row] of original.entries()){
   const explicit=rowNumber(row),number=explicit??(original.length===items.length?itemNumbers[i]:null);
   if(number!==null&&itemNumbers.includes(number)&&!known.has(number))known.set(number,row);
   else if(selected.length!==items.length)throw Error("Pauta mixta sin correspondencia inequívoca por ítem");
  }
  const updated=[...items];const choiceRows=new Map<number,any>();
  for(const [n,group] of groups){
   const targets=positions(group.length,n,random);
   group.forEach((entry,i)=>{
    const target=targets[i],correctText=entry.options[entry.correct];
    const options=shuffle(entry.options.filter((_,j)=>j!==entry.correct),random);options.splice(target,0,correctText);
    const answer=letter(target)+") "+correctText;
    const item={...entry.item,alternativas:options,respuestaCorrecta:answer};
    for(const field of answerFields)if(field!=="respuestaCorrecta"&&Object.hasOwn(item,field))item[field]=answer;
    // Avoid stale per-item answer metadata; the canonical key is respuestaCorrecta.
    if(Object.hasOwn(item,"pauta"))item.pauta=answer;
    updated[entry.index]=item;
    const number=itemNumbers[entry.index],justificacion=safeExplanation(known.get(number));
    choiceRows.set(number,{numero:number,respuestaCorrecta:answer,...(entry.item.puntaje!=null?{puntaje:entry.item.puntaje}:{}),...(justificacion?{justificacion}:{})});
   });
  }
  // Rebuild the choice key from the very same persisted options; keep open-item rubrics intact.
  candidate.items=updated;
  candidate.pautaCorreccion=itemNumbers.flatMap((number:number,index:number)=>choiceRows.has(number)?[choiceRows.get(number)]:known.has(number)?[known.get(number)]:[]);
  return {ok:true};
 }catch(error){return {ok:false,reason:error instanceof Error?error.message:"Clave inválida"}}
}
