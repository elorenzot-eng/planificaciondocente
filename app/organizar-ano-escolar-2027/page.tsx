import SeoGuide, { guideMetadata, type Guide } from "../seo-guide-2027";

const guide: Guide = {
  "slug": "organizar-ano-escolar-2027",
  "title": "Cómo organizar el año escolar 2027 en Chile",
  "description": "Guía práctica para docentes y UTP: distribuye unidades, Objetivos de Aprendizaje, horas pedagógicas y evaluaciones antes de iniciar 2027.",
  "intro": "Antes del inicio de clases, organiza la cobertura curricular y reserva tiempo real para diagnóstico, retroalimentación y reforzamiento. Esta guía es una propuesta de trabajo, no un calendario oficial: adapta las fechas a tu región y establecimiento.",
  "sections": [
    [
      "1. Estima el tiempo disponible",
      "Revisa el calendario escolar regional y las horas semanales de la asignatura. Descuenta feriados, vacaciones, suspensiones previstas y jornadas institucionales. Por ejemplo, 36 semanas con 6 horas pedagógicas por semana representan 216 horas antes de hacer reservas adicionales."
    ],
    [
      "2. Distribuye unidades y OA",
      "Identifica los Objetivos de Aprendizaje de cada unidad, su progresión y los aprendizajes que requieren conocimientos previos. Asigna semanas según complejidad y no solo según cantidad de objetivos."
    ],
    [
      "3. Planifica evidencias y ajustes",
      "Reserva momentos para el diagnóstico inicial, evaluación formativa, tareas de aplicación y retroalimentación. Acuerda con UTP qué evidencias permitirán revisar la cobertura durante el año."
    ],
    [
      "4. Pasa del plan anual a las sesiones",
      "Define el propósito de cada clase, sus actividades y criterios de logro. Revisa los apoyos DUA y PIE de acuerdo con las necesidades reales del curso. Ajusta las sesiones ante cambios de calendario."
    ]
  ],
  "checklist": [
    "Calendario regional y horas disponibles",
    "Unidades y OA seleccionados",
    "Semanas para evaluación y reforzamiento",
    "Secuencia de clases y evidencias de aprendizaje"
  ],
  "related": [
    [
      "/planificacion-anual-ia",
      "Planificación anual inteligente"
    ],
    [
      "/planificaciones-clase-a-clase",
      "Planificaciones clase a clase"
    ],
    [
      "/objetivos-aprendizaje-mineduc",
      "Objetivos de Aprendizaje"
    ]
  ]
};
export const metadata = guideMetadata(guide);
export default function Page(){return <SeoGuide guide={guide}/>;}
