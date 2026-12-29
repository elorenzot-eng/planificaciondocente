import SeoGuide, { guideMetadata, type Guide } from "../seo-guide-2027";

const guide: Guide = {
  "slug": "estrategia-simce-paes-2027",
  "title": "Cómo organizar la preparación SIMCE y PAES 2027 en tu colegio",
  "description": "Guía para equipos UTP: diagnóstico, ensayos de práctica, análisis de habilidades, reforzamiento y seguimiento institucional durante el año escolar 2027.",
  "intro": "Un ensayo de práctica es una oportunidad para identificar aprendizajes y ajustar la enseñanza, no un fin en sí mismo. Organiza ciclos de diagnóstico y reforzamiento según las necesidades detectadas y los instrumentos aplicados.",
  "sections": [
    [
      "Diagnostica antes de reforzar",
      "Define el curso, la prueba y las habilidades que deseas observar. Utiliza instrumentos pertinentes y registra los resultados con el mismo criterio de corrección."
    ],
    [
      "Analiza por habilidad y curso",
      "Distingue los errores frecuentes de los resultados aislados. En Lectura, revisa qué tipo de preguntas presentan mayores dificultades; en Matemática, contrasta conocimientos, procedimientos y resolución de problemas."
    ],
    [
      "Diseña un ciclo de mejora",
      "Prioriza aprendizajes según la evidencia. Dedica sesiones a prácticas breves y retroalimentación, luego aplica un instrumento comparable para reconocer avances y necesidades pendientes."
    ],
    [
      "Cuida la interpretación",
      "Los ensayos de EducAntay son instrumentos de práctica, no pruebas oficiales ni predicciones garantizadas de puntaje. Los módulos SIMCE y PAES están destinados a licencias institucionales."
    ]
  ],
  "checklist": [
    "Diagnóstico inicial y criterios comunes",
    "Análisis de habilidades por curso",
    "Plan de reforzamiento priorizado",
    "Evaluación de seguimiento"
  ],
  "related": [
    [
      "/ensayos-simce-ia",
      "Ensayos SIMCE institucionales"
    ],
    [
      "/ensayos-paes-ia",
      "Ensayos PAES institucionales"
    ],
    [
      "/evaluaciones-con-ia",
      "Evaluaciones con IA"
    ]
  ]
};
export const metadata = guideMetadata(guide);
export default function Page(){return <SeoGuide guide={guide}/>;}
