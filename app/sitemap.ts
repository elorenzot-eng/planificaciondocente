import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/planificacion-docente-ia",
    "/planificacion-anual-ia",
    "/planificaciones-clase-a-clase",
    "/ensayos-simce-ia",
    "/ensayos-paes-ia",
    "/evaluaciones-con-ia",
    "/material-educativo-ia",
    "/planificaciones-mineduc",
    "/objetivos-aprendizaje-mineduc",
    "/organizar-ano-escolar-2027",
    "/planificaciones-tecnico-profesionales",
    "/estrategia-simce-paes-2027",
    "/calculadora-notas",
    "/calculadora-horas-pedagogicas",
    "/generador-escala-notas",
    "/calculadora-cobertura-curricular",
    "/recursos-docentes",
    "/recursos-docentes/planificacion-docente",
    "/recursos-docentes/dua-planificacion-docente",
    "/recursos-docentes/evaluacion-formativa",
    "/recursos-docentes/rubricas-evaluacion",
    "/recursos-docentes/objetivos-de-aprendizaje-planificacion",
    "/recursos-docentes/planificacion-docente-educacion-basica",
    "/recursos-docentes/planificacion-docente-ensenanza-media",
    "/recursos-docentes/lista-de-cotejo",
    "/recursos-docentes/guia-de-aprendizaje",
    "/recursos-docentes/instrumentos-de-evaluacion",
  ];
  return routes.map((route,index)=>({
    url: `https://educantay.cl${route}`,
    changeFrequency: "monthly" as const,
    priority: index===0 ? 1 : index<=6 ? 0.8 : 0.6,
  }));
}
