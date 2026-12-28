import {assessmentHeader, type AssessmentContext} from "../lib/assessment-header";

export default function AssessmentHeader({p,context,showAnswers=false}:{p:any;context?:AssessmentContext;showAnswers?:boolean}) {
  const h=assessmentHeader(p,context);
  const fields=Object.fromEntries(h.rows.flat().map(f=>[f.label,f.value]));
  const field=(label:string)=><div className="assessmentStandardField" key={label}><b>{label}:</b>{fields[label]?<span>{fields[label]}</span>:<span className="assessmentBlankLine" aria-label={label+" por completar"}/>}</div>;
  return <section className="assessmentStandardHeader">
    <div className="assessmentStandardTitle">
      <b>{h.school||"Establecimiento: __________________________________"}</b>
      <h2>{showAnswers?"PAUTA DE CORRECCIÓN · ":""}{h.title}</h2>
      <div className="assessmentIdentity">Asignatura: {fields.Asignatura||"________________________"}</div>
      <div className="assessmentIdentity">Profesor(a) · Nombre docente: {fields["Nombre docente"]||"________________________"}</div>
      {(h.department||h.year)&&<div>{[h.department,h.year&&"Año escolar "+h.year].filter(Boolean).join(" · ")}</div>}
    </div>
    <div className="assessmentStandardFields assessmentStudentFields">{["Nombre alumno(a)","Curso","Fecha"].map(field)}</div>
    <div className="assessmentStandardFields assessmentScoreFields">{["Puntaje total","Puntaje de corte","Puntaje obtenido","Nota"].map(field)}</div>
    <div className="assessmentStandardFields assessmentExigencia">{field("Exigencia")}</div>
  </section>;
}
