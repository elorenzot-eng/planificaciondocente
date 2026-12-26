# Planificación Anual Inteligente (primera versión)

Disponible desde el menú docente individual, docente institucional, UTP, dirección y superadministración. Cada cuenta guarda sus propias planificaciones; no concede acceso a los planes de otros usuarios. La base curricular proviene de los registros `LearningObjective` con asignatura y `CurriculumUnit` activos. No crea OA ni unidades oficiales inexistentes. Los OA no vinculados quedan identificados en una agrupación de trabajo. Los módulos TP sin una asignatura asociada no se incluyen todavía.

El docente configura el año, lunes inicial, número de semanas del calendario, carga semanal en horas pedagógicas, semanas completas sin clases y semanas finales de reserva. Las fechas iniciales son orientativas, no el calendario escolar oficial regional. Los feriados parciales requieren ajuste pedagógico manual. El motor distribuye horas proporcionalmente a los OA por unidad, preserva asociaciones recurrentes y propone OA por semana. No certifica la cobertura real ni el logro de aprendizajes y no invoca un modelo generativo ni consume cuotas de IA.

Los planes se guardan en la nueva tabla `AnnualPlan`, aislados por `userId`. Se pueden abrir, recalcular y actualizar; la exportación Excel contiene resumen, unidades y calendario semanal. Impresión/PDF mediante el navegador. El esquema añade exclusivamente una tabla y relación, no cambia tablas existentes de planificación de clases. El despliegue debe validar la creación de la tabla en un entorno de prueba antes de producción, así como sesión, catálogo real, guardado, reapertura, exportación y acceso móvil.

Pruebas: `node --test tests/annual-planning.test.cjs` y suite `node --test tests/*.test.cjs`.
