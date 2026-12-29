import SeoGuide, { guideMetadata, type Guide } from "../seo-guide-2027";

const guide: Guide = {
  "slug": "planificaciones-tecnico-profesionales",
  "title": "Planificación docente para Educación Media Técnico-Profesional",
  "description": "Orientaciones para organizar módulos TP, aprendizajes esperados, criterios de evaluación, actividades prácticas y seguridad en la enseñanza media chilena.",
  "intro": "La planificación técnico-profesional vincula conocimientos, habilidades y actitudes con desempeños concretos. Adapta cada propuesta al programa oficial de la especialidad, al equipamiento del taller y al nivel de autonomía de los estudiantes.",
  "sections": [
    [
      "Del módulo al desempeño esperado",
      "Revisa los aprendizajes esperados, los criterios de evaluación y los Objetivos de Aprendizaje pertinentes al módulo. Define un desempeño observable antes de seleccionar actividades."
    ],
    [
      "Organiza teoría y práctica",
      "Distribuye las sesiones entre explicación, demostración docente, práctica guiada y aplicación autónoma cuando sea apropiado. Considera los recursos disponibles y las normas de seguridad antes de programar actividades de taller."
    ],
    [
      "Ejemplo de evidencia en Mecánica Industrial",
      "Una actividad de interpretación de un plano puede evaluarse por la lectura correcta de cotas, identificación de símbolos y registro ordenado de medidas. Ajusta los criterios al programa del módulo; no sustituyas las normas de seguridad ni los protocolos del taller."
    ],
    [
      "Ejemplo de evidencia en Electricidad",
      "Una actividad de lectura de esquemas puede valorar identificación de componentes, explicación de conexiones y documentación técnica. Las prácticas deben ser supervisadas y ajustarse a las condiciones de seguridad del establecimiento."
    ]
  ],
  "checklist": [
    "Módulo y criterios curriculares verificados",
    "Equipamiento y condiciones de seguridad revisados",
    "Evidencia práctica y pauta de evaluación definidas",
    "Apoyos y tiempos ajustados al grupo"
  ],
  "related": [
    [
      "/planificacion-anual-ia",
      "Organizar la planificación anual"
    ],
    [
      "/evaluaciones-con-ia",
      "Crear instrumentos de evaluación"
    ],
    [
      "/material-educativo-ia",
      "Preparar material pedagógico"
    ]
  ]
};
export const metadata = guideMetadata(guide);
export default function Page(){return <SeoGuide guide={guide}/>;}
