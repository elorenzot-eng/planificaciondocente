const oa="OA 01";
const common={titulo:"Historia de 1° medio",objetivoEvaluacion:"Analizar cambios históricos",contenidosEvaluar:["Transformaciones históricas"],instrucciones:["Revisa los criterios antes de comenzar."],items:[],tablaEspecificaciones:[],pautaCorreccion:[],nivelesLogro:[]};
const criteria=["Identifica las transformaciones","Relaciona causas y consecuencias","Fundamenta con fuentes"];
const levels=["Destacado","Logrado","En desarrollo","Inicial"];
const descriptors=(i)=>["Explica con evidencia el criterio "+(i+1),"Explica el criterio "+(i+1)+" con una fuente","Reconoce parcialmente el criterio "+(i+1),"Aún no identifica el criterio "+(i+1)];
const rubric={niveles:levels.map(nombre=>({nombre})),criterios:criteria.map((criterio,i)=>({criterio,oa,descriptores:descriptors(i)}))};
const indicators=criteria.map(indicador=>({indicador,oa,evidenciaEsperada:"Trabajo del estudiante"}));
const graded={niveles:["Logrado","En proceso","Inicial"],indicadores:criteria.map((indicador,i)=>({indicador,oa,descriptores:descriptors(i).slice(0,3)}))};
const choice={tipo:"Selección múltiple",enunciado:"¿Qué evidencia apoya la interpretación?",alternativas:["Documento histórico","Noticia inventada","Opinión sin fuente"],respuestaCorrecta:"Documento histórico"};
const tf={tipo:"Verdadero/Falso",enunciado:"Las fuentes tienen contexto.",alternativas:["Verdadero","Falso"],respuestaCorrecta:"Verdadero"};
const completion={tipo:"Completación",enunciado:"Una carta de época es una fuente ____.",respuestaCorrecta:"primaria",alternativas:[]};
const open={tipo:"Desarrollo",enunciado:"Explica las causas de una transformación.",respuestaCorrecta:"Explicación sustentada en fuentes",alternativas:[]};
const short={tipo:"Respuesta breve",enunciado:"Identifica una transformación.",respuestaCorrecta:"Industrialización",alternativas:[]};
const analysis={tipo:"Análisis de casos",enunciado:"Analiza el caso con dos evidencias.",respuestaCorrecta:"Relación argumentada con evidencia",alternativas:[]};
function written(items){
 const normalized=items.map((item,i)=>({...item,numero:i+1,oa,puntaje:2,dificultad:["Baja","Media","Alta"][i]}));
 return {...common,items:normalized,pautaCorreccion:normalized.map(item=>({numero:item.numero,respuestaCorrecta:item.respuestaCorrecta,puntaje:item.puntaje,criterios:"Considera la evidencia."}))};
}
const fixtures={
 "Prueba mixta":written([choice,tf,open]),
 "Prueba objetiva":written([choice,tf,completion]),
 "Prueba de respuesta abierta":written([short,open,analysis]),
 "Ticket de salida":written([short,open,analysis]),
 "Rúbrica":{...common,actividad:"Analiza las transformaciones utilizando documentos históricos.",rubricaMatriz:rubric},
 "Mapa conceptual o mental":{...common,actividad:"Construye un mapa conceptual de las transformaciones históricas.",rubricaMatriz:rubric},
 "Lista de cotejo":{...common,listaCotejo:{categorias:["Sí","No"],indicadores:indicators}},
 "Escala de valoración":{...common,escalaValoracion:graded},
 "Autoevaluación":{...common,escalaValoracion:graded,reflexion:["¿Qué aprendí?","¿Qué debo mejorar?"]},
 "Coevaluación":{...common,escalaValoracion:graded,reflexion:["¿Qué aporte hizo tu compañero?"]},
 "Pauta de observación":{...common,pautaObservacion:{escala:["Logrado","En proceso","Inicial"],indicadores:indicators}},
 "Cuaderno del estudiante":{...common,pautaCuaderno:{escala:["Logrado","En proceso","Inicial"],indicadores:indicators}},
 "Portafolio":{...common,portafolio:{evidencias:criteria.map((criterio,i)=>({evidencia:"Producto "+(i+1),oa,criterio,fechaEntrega:"Hito "+(i+1)})),hitosRevision:["Primera revisión","Revisión final"],reflexionEstudiante:["¿Cómo mejoró tu trabajo?"]}},
 "Registro anecdótico":{...common,registroAnecdotico:{contexto:"Trabajo grupal",oaRelacionado:oa,focoObservacion:"Uso de evidencia durante el diálogo",situacionObservada:"NO INVENTAR RESULTADO",descripcionObjetiva:"NO INVENTAR RESULTADO"}}
};
module.exports={fixtures,oa,levels,criteria};
