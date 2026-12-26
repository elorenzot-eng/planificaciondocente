import Link from "next/link";
import "./exam-showcase.css";

const simce = [
  ["4° básico", "Lectura y Matemática"],
  ["6° básico", "Lectura y Matemática"],
  ["8° básico", "Lectura y Matemática"],
  ["2° medio", "Lengua y Literatura y Matemática"],
];
const paes = [
  "Competencia Lectora",
  "Competencia Matemática M1",
  "Competencia Matemática M2",
  "Ciencias (Biología, Física y Química)",
  "Historia y Ciencias Sociales",
];

export default function ExamShowcase() {
  return (
    <section id="ensayos" className="examShowcase" aria-labelledby="examShowcase-title">
      <h2 id="examShowcase-title">Ensayos SIMCE y PAES con IA</h2>
      <p className="examShowcase-intro">Exclusivos de los planes institucionales: prepara a tus estudiantes con ensayos por nivel y prueba, hojas de respuestas, herramientas de corrección y análisis de resultados.</p>
      <div className="examShowcase-grid">
        <article className="examShowcase-card examShowcase-simce">
          <h3>Ensayos SIMCE</h3>
          <p>Cursos y asignaturas disponibles:</p>
          <ul>{simce.map(([grade, subjects]) => (
            <li key={grade}><strong>{grade}</strong><span>{subjects}</span></li>
          ))}</ul>
          <Link className="examShowcase-link" href="/ensayos-simce-ia">Explorar ensayos SIMCE →</Link>
        </article>
        <article className="examShowcase-card examShowcase-paes">
          <h3>Ensayos PAES</h3>
          <p>Pruebas de acceso a la educación superior:</p>
          <ul>{paes.map(exam => <li key={exam}><strong>{exam}</strong></li>)}</ul>
          <Link className="examShowcase-link" href="/ensayos-paes-ia">Explorar ensayos PAES →</Link>
        </article>
      </div>
    </section>
  );
}
