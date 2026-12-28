import {assessmentStudentInstructions} from "../lib/assessment-export-format";

/** Same instruction normalization for saved assessments, previews and PDF. */
export default function AssessmentInstructions({content}:{content:any}){
 const lines=assessmentStudentInstructions(content);
 return <><h3>4.- Instrucciones:</h3>{lines.length?lines.map((line,index)=><p key={index}>{line}</p>):<p>________________________________________________________</p>}</>;
}
