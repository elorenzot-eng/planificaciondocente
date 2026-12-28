// Formación Diferenciada HC: síntesis pedagógicas de los OA numerados en las Bases Curriculares MINEDUC (vigentes).
// Los números OA son locales a cada asignatura; no constituyen códigos alfanuméricos atribuidos al Ministerio.
const rows=[
  [
    "Artes Visuales, Audiovisuales y Multimediales",
    157,
    [
      "Proponer soluciones creativas a desafíos visuales, audiovisuales y multimediales mediante reflexión estética y crítica.",
      "Realizar proyectos expresivos individuales o colectivos explorando técnicas, soportes y referentes artísticos de Chile y otros países.",
      "Organizar muestras para audiencias definidas y comunicar la intención, el desarrollo y los resultados mediante herramientas diversas.",
      "Examinar obras de distintas procedencias y períodos desde sus recursos expresivos, símbolos y contexto.",
      "Fundamentar valoraciones estéticas mediante análisis de obras y perspectivas personales.",
      "Revisar críticamente proyectos propios y de compañeros en función de sus decisiones, intención y calidad estética.",
      "Investigar aplicaciones personales, profesionales y laborales de las competencias artísticas."
    ]
  ],
  [
    "Creación y Composición Musical",
    161,
    [
      "Resolver problemas compositivos con innovación, reflexión crítica y recursos como contraste, variación y repetición.",
      "Componer en distintos estilos y formatos explorando lenguaje sonoro, técnicas, instrumentos, tecnología y referentes.",
      "Organizar presentaciones para audiencias definidas y comunicar procesos y resultados de composición.",
      "Examinar músicas de distintos contextos mediante sus lenguajes, técnicas y medios de producción.",
      "Sustentar valoraciones estéticas de manifestaciones musicales mediante análisis y apreciación personal.",
      "Revisar críticamente decisiones y resultados creativos propios y de pares según intenciones y estética.",
      "Investigar posibilidades personales y profesionales asociadas a la creación musical."
    ]
  ],
  [
    "Interpretación Musical",
    177,
    [
      "Resolver desafíos interpretativos mediante recursos expresivos, técnica de ejecución y retroalimentación.",
      "Desarrollar proyectos vocales o instrumentales con investigación estilística y experimentación técnica.",
      "Gestionar actuaciones destinadas a públicos definidos y comunicar el propósito y proceso interpretativo.",
      "Examinar obras musicales de distintos períodos y orígenes según lenguaje, técnica, producción y contexto.",
      "Fundamentar valoraciones críticas del repertorio y de manifestaciones musicales.",
      "Reflexionar críticamente sobre decisiones, procesos y resultados de interpretaciones propias y de pares.",
      "Investigar contextos personales, laborales y profesionales relacionados con la interpretación."
    ]
  ],
  [
    "Interpretación y Creación en Danza",
    169,
    [
      "Explorar conscientemente recursos técnicos y expresivos del movimiento corporal en creaciones personales y grupales.",
      "Comunicar emociones, sensaciones e intereses mediante movimiento y recursos escénicos inspirados en fuentes diversas.",
      "Construir e interpretar coreografías en diversos formatos mediante investigación corporal y experimentación escénica.",
      "Gestionar presentaciones coreográficas para audiencias específicas y comunicar su proceso y resultados.",
      "Examinar obras de danza de distintos contextos mediante criterios estéticos, técnicos e interpretativos.",
      "Sustentar valoraciones estéticas de diversas manifestaciones de danza.",
      "Revisar críticamente las decisiones, intenciones y resultados de trabajos coreográficos propios y de pares.",
      "Investigar oportunidades personales y profesionales vinculadas a la danza."
    ]
  ],
  [
    "Interpretación y Creación en Teatro",
    173,
    [
      "Explorar personajes, conflicto, dramaturgia, espacio y recursos escénicos al interpretar intenciones expresivas.",
      "Comunicar emociones e ideas mediante voz, gesto y recursos de escena a partir de inspiraciones diversas.",
      "Elaborar o adaptar piezas teatrales con investigación de referentes y experimentación de lenguajes y estilos.",
      "Gestionar montajes destinados a públicos específicos y comunicar su proceso y resultados.",
      "Examinar obras teatrales de distintos períodos y contextos mediante criterios estéticos, técnicos y dramatúrgicos.",
      "Fundamentar valoraciones estéticas sobre manifestaciones teatrales variadas.",
      "Revisar críticamente decisiones, intenciones y resultados teatrales propios y de pares.",
      "Investigar ámbitos personales, profesionales y laborales relacionados con el teatro."
    ]
  ],
  [
    "Diseño y Arquitectura",
    165,
    [
      "Resolver desafíos de diseño y arquitectura con creatividad, funcionalidad, sostenibilidad y análisis crítico.",
      "Desarrollar proyectos que atiendan necesidades humanas y del entorno mediante exploración de materiales, técnicas y referentes.",
      "Organizar presentaciones de proyectos dirigidas a públicos específicos, comunicando proceso y resultados.",
      "Examinar diseños y edificios de diferentes períodos desde sus materiales, lenguajes, símbolos, usos y contextos.",
      "Fundamentar valoraciones estéticas de diseños y obras arquitectónicas.",
      "Revisar críticamente proyectos propios y de pares según decisiones, intención, estética y función.",
      "Investigar aplicaciones personales y profesionales de las competencias en diseño y arquitectura."
    ]
  ],
  [
    "Promoción de Estilos de Vida Activos y Saludables",
    207,
    [
      "Participar en actividades físicas de intensidad moderada o vigorosa elegidas según intereses personales.",
      "Reconocer aportes del ejercicio al bienestar y a los hábitos activos.",
      "Implementar planes de actividad física que desarrollen las capacidades vinculadas con la salud.",
      "Valorar los efectos del ejercicio sobre la salud y el bienestar individual y comunitario.",
      "Sostener hábitos activos mediante participación habitual en actividades físicas de interés.",
      "Proponer y ejecutar estrategias de vida activa aprovechando tecnología y recursos del entorno."
    ]
  ],
  [
    "Ciencias del Ejercicio Físico y Deportivo",
    211,
    [
      "Participar en prácticas físico-deportivas diversas respetando diferencias y necesidades individuales.",
      "Explicar adaptaciones inmediatas y de largo plazo al ejercicio y sus consecuencias para el desempeño.",
      "Aplicar y valorar programas orientados al acondicionamiento físico propio y de otras personas.",
      "Examinar la influencia de la actividad, nutrición y ayudas ergogénicas sobre el desempeño deportivo.",
      "Diseñar y poner en práctica métodos de entrenamiento orientados al rendimiento.",
      "Estudiar factores fisiológicos, biomecánicos, psicológicos y sociales asociados al desempeño deportivo."
    ]
  ],
  [
    "Expresión Corporal",
    215,
    [
      "Explorar posibilidades físicas, motrices y expresivas del cuerpo propio y ajeno.",
      "Construir un lenguaje de movimiento personal mediante creación e improvisación.",
      "Experimentar creativamente con tiempo, espacio, peso, flujo, energía y fuerzas que influyen en el movimiento.",
      "Desarrollar conciencia corporal, condición física y eficiencia de las acciones motrices."
    ]
  ]
];
module.exports=rows.flatMap(([subject,page,texts])=>["3° Medio HC","4° Medio HC"].map(level=>({level,subject,expected:texts.length,sourceUrl:"https://www.curriculumnacional.cl/portal/Documentos-Curriculares/Bases-curriculares/91414%3ABases-Curriculares-3-y-4-Medio#page="+page,objectives:texts.map((text,index)=>["OA "+String(index+1).padStart(2,"0"),text])})));
