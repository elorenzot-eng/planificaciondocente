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

/**
 * Convert only student-facing instruction fields to readable lines.
 * Legacy assessments can contain a nested header and directions, sometimes
 * serialized as JSON. Never serialize that entire object into the test.
 */
export function assessmentInstructionLines(value: unknown): string[] {
  function read(input: unknown, depth: number): string[] {
    if (depth > 12 || input == null) return [];
    if (typeof input === "string") {
      const text = input.trim();
      if (!text) return [];
      const structured = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
      if (/^[\[{]/.test(structured) || text.startsWith("```")) {
        try { return read(JSON.parse(structured), depth + 1); }
        catch { return []; } // Invalid structured data is not a student instruction.
      }
      return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    }
    if (Array.isArray(input)) return input.flatMap(item => read(item, depth + 1));
    if (typeof input !== "object") return [];
    const fields = input as Record<string, unknown>;
    // Explicit student fields take precedence over general directions.
    for (const key of ["indicacionesEstudiante", "instruccionesEstudiante", "indicacionesAlumno", "instruccionesAlumno", "instrucciones", "indicaciones", "instruccionesGenerales", "indicacionesGenerales", "pasos", "texto", "contenido", "descripcion", "indicacion", "instruccion", "enunciado"]) {
      if (!Object.prototype.hasOwnProperty.call(fields, key)) continue;
      const lines = read(fields[key], depth + 1);
      if (lines.length) return lines;
    }
    return [];
  }
  return [...new Set(read(value, 0))];
}

export function assessmentStudentInstructions(content: any): string[] {
  if (!content) return [];
  for (const value of [content.instrucciones, content.indicacionesEstudiante, content.instruccionesEstudiante, content.indicaciones]) {
    const lines = assessmentInstructionLines(value);
    if (lines.length) return lines;
  }
  return [];
}
