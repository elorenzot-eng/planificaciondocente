import {assessmentInstrumentSections} from "../lib/assessment-instruments";
export default function AssessmentStructuredInstrument({content}:{content:any}){
 return <>{assessmentInstrumentSections(content).map((section,i)=><section className="structuredInstrument" key={i}>
  <h3>{section.title}</h3>
  {section.columns&&section.rows&&<div className="instrumentTableWrap"><table className="instrumentTable"><thead><tr>{section.columns.map((column,j)=><th key={j} style={{whiteSpace:"pre-line"}}>{column}</th>)}</tr></thead><tbody>{section.rows.map((row,j)=><tr key={j}>{row.map((cell,k)=>k===0?<th key={k} style={{whiteSpace:"pre-line"}}>{cell}</th>:<td key={k} style={{whiteSpace:"pre-line"}}>{cell}</td>)}</tr>)}</tbody></table></div>}
  {section.fields&&<div className="anecdotalGrid">{section.fields.map((field,j)=><div className="anecdotalField" key={j}><b>{field.label}</b><p style={{whiteSpace:"pre-line"}}>{field.value}</p></div>)}</div>}
 </section>)}</>;
}
