import {assessmentHeader, type AssessmentContext} from "../lib/assessment-header";

export default function AssessmentHeader({p,context,showAnswers=false}:{p:any;context?:AssessmentContext;showAnswers?:boolean}) {
  const h=assessmentHeader(p,context);
  return <section className="assessmentStandardHeader">
    <div className="assessmentStandardTitle">
      <b>{h.school||"Establecimiento: __________________________________"}</b>
      {(h.department||h.year)&&<div>{[h.department,h.year&&"Año escolar "+h.year].filter(Boolean).join(" · ")}</div>}
      <h2>{showAnswers?"PAUTA DE CORRECCIÓN · ":""}{h.title}</h2>
    </div>
    <div className="assessmentStandardFields">
      {h.rows.flat().map(field=><div className="assessmentStandardField" key={field.label}>
        <b>{field.label}:</b>
        {field.value?<span>{field.value}</span>:<span className="assessmentBlankLine" aria-label={field.label+" por completar"}/>}
      </div>)}
    </div>
  </section>;
}
