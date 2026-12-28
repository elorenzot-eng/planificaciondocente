/** Present persisted alternatives as-is, without duplicating their labels or reshuffling keys. */
export function assessmentText(value: any): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(assessmentText).filter(Boolean).join("; ");
  if (typeof value === "object") return assessmentText(value.texto ?? value.contenido ?? value.descripcion ?? value.nombre ?? JSON.stringify(value));
  return String(value);
}

export function assessmentOption(value: any, index: number) {
  const fallback = String.fromCharCode(65 + index);
  const stored = typeof value?.letra === "string" ? value.letra.trim().replace(/[).:\-]$/, "").toUpperCase() : "";
  const letter = /^[A-Z]$/.test(stored) ? stored : fallback;
  let text = assessmentText(value?.texto ?? value?.contenido ?? value).trim();
  const prefix = new RegExp("^\\s*" + letter + "\\s*[).:\\-]\\s*(?=\\S)", "i");
  while (prefix.test(text)) text = text.replace(prefix, "");
  return letter + ") " + text;
}

export function assessmentAnswer(item: any): string {
  if (!item) return "";
  const direct=assessmentText(item.respuestaCorrecta??item.respuesta_correcta??item.correctAnswer??item.answer??item.respuesta??item.solucion??item.solución??item.pauta??item.clave);
  if(direct)return direct;
  const alternatives=Array.isArray(item.alternativas)?item.alternativas:[];
  const index=alternatives.findIndex((a:any)=>a && typeof a==="object" && (a.correcta===true||a.correct===true||a.esCorrecta===true));
  return index<0?"":assessmentOption(alternatives[index],index);
}
