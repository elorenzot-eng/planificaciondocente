/** Stable metadata for evaluation exports; never depends on AI-generated identification fields. */
export type AssessmentContext = {
  subject?: string;
  course?: string;
  school?: string;
  teacher?: string;
  year?: string | number;
  type?: string;
  objectives?: {code?: string; text?: string}[];
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() :
    typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

export function assessmentTypeLabel(type: unknown): string {
  switch (type) {
    case "DIAGNOSTIC": return "EVALUACIÓN DIAGNÓSTICA";
    case "FORMATIVE": return "EVALUACIÓN FORMATIVA";
    case "SUMMATIVE": return "EVALUACIÓN SUMATIVA";
    default: return "EVALUACIÓN ESCRITA";
  }
}

function score(value: unknown): number | undefined {
  if ((typeof value !== "number" && typeof value !== "string") || clean(value) === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}
const round = (n: number) => Math.round(n * 100) / 100;
const points = (n: number | undefined) => n === undefined ? "" : String(round(n)).replace(".", ",") + " pts.";

export function assessmentContext(doc: any, subject = ""): AssessmentContext {
  const school = clean(doc?.course?.school?.name);
  return {
    subject: clean(doc?.content?.encabezado?.asignatura) || clean(subject),
    course: clean(doc?.course?.name),
    school: school.startsWith("Espacio personal de ") ? "" : school,
    teacher: doc?.user?.role === "DOCENTE" ? clean(doc.user.name) : "",
    year: doc?.course?.academicYear?.year,
    type: clean(doc?.type),
    objectives: Array.isArray(doc?.objectives)
      ? doc.objectives.map((o: any) => ({code: clean(o?.objective?.code), text: clean(o?.objective?.text)})).filter((o: any) => o.code || o.text)
      : [],
  };
}

export function assessmentHeader(p: any, context: AssessmentContext = {}) {
  const h = p?.encabezado || {};
  const type = clean(context.type) || clean(h.tipo);
  // The approval threshold is only meaningful for summative instruments.
  const sum = !type || type === "SUMMATIVE" ? p?.configuracionSumativa : undefined;
  const items = Array.isArray(p?.items) ? p.items : [];
  const scores = items.map((item: any) => score(item?.puntaje));
  const itemTotal = scores.length && scores.every((n: any) => n !== undefined)
    ? round(scores.reduce((a: number, n: number) => a + n, 0)) : undefined;
  const configuredTotal = score(sum?.puntajeTotal);
  const total = configuredTotal ?? itemTotal;
  const rawExigencia = score(sum?.porcentajeExigencia);
  const exigencia = rawExigencia !== undefined && rawExigencia > 0 && rawExigencia <= 100 ? rawExigencia : undefined;
  const cut = total !== undefined && exigencia !== undefined
    ? round(total * exigencia / 100) : score(sum?.puntajeAprobacion);
  const rows = [
    [{label: "Asignatura", value: clean(h.asignatura) || clean(context.subject) || clean(p?.datosGenerales?.asignatura) || clean(p?.asignatura)},
      {label: "Nombre docente", value: clean(h.teacherName) || clean(context.teacher)}],
    [{label: "Nombre alumno(a)", value: ""}, {label: "Curso", value: clean(h.curso) || clean(context.course)}],
    [{label: "Fecha", value: ""}, {label: "Puntaje total", value: points(total)}],
    [{label: "Puntaje de corte", value: points(cut)}, {label: "Puntaje obtenido", value: ""}],
    [{label: "Nota", value: ""}, {label: "Exigencia", value: exigencia === undefined ? "" : String(exigencia).replace(".", ",") + "%"}],
  ];
  return {
    school: clean(h.schoolName) || clean(context.school),
    title: clean(h.assessmentLabel) || assessmentTypeLabel(type),
    department: clean(h.department),
    year: clean(h.schoolYear) || clean(context.year),
    rows,
  };
}
