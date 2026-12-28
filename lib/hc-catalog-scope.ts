import {hcDifferentiatedCatalog} from "./hc-curriculum";
import {subjectsByLevel} from "./subjects-by-level";
const key=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const electives=new Set(hcDifferentiatedCatalog.map(x=>key(x.name)));
export function hcCatalogLevel(level:string,track?:string|null){
 return track==="HC"&&["3° Medio","4° Medio"].includes(level)?level+" HC":level;
}
export function hcCatalogSubject(level:string,subject:string){
 if(!["3° Medio HC","4° Medio HC"].includes(level)||!electives.has(key(subject)))return subject;
 return subjectsByLevel[level].find(s=>key(s)===key(subject))||subject;
}
export function hcCatalogCourse<T extends {level:string;track?:string|null;teachingAssignments:{subject:string}[]}>(course:T):T{
 const level=hcCatalogLevel(course.level,course.track);
 return {...course,level,teachingAssignments:course.teachingAssignments.map(a=>({...a,subject:hcCatalogSubject(level,a.subject)}))};
}
