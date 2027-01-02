import Link from "next/link";

export default function SeoLanding({eyebrow,title,description,features,ctaHref="/?ingresar=1",ctaLabel="Crear cuenta docente"}:{eyebrow:string;title:string;description:string;features:(string|{title:string;description:string})[];ctaHref?:string;ctaLabel?:string}){
 return <main style={{display:"block",width:"100%",minHeight:"100vh",maxWidth:1080,margin:"0 auto",padding:"32px 24px 72px",fontFamily:"Arial, sans-serif",color:"#123f6d"}}>
  <nav style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:20,marginBottom:72}}>
   <Link href="/" style={{fontWeight:900,fontSize:22,textDecoration:"none",color:"inherit"}}>EDUCANTAY</Link>
   <Link href="/?ingresar=1" style={{padding:"12px 18px",borderRadius:12,textDecoration:"none",background:"linear-gradient(135deg,#123f6d,#2563eb)",color:"white",fontWeight:700}}>Probar Educantay</Link>
  </nav>
  <section style={{maxWidth:820}}>
   <p style={{fontWeight:800,letterSpacing:1,fontSize:13}}>{eyebrow}</p>
   <h1 style={{fontSize:"clamp(38px,6vw,68px)",lineHeight:1.02,margin:"12px 0 24px"}}>{title}</h1>
   <p style={{fontSize:21,lineHeight:1.55,color:"#46536b"}}>{description}</p>
   <div style={{display:"flex",gap:12,flexWrap:"wrap",margin:"32px 0"}}>
    <Link href={ctaHref} style={{padding:"14px 20px",borderRadius:12,textDecoration:"none",background:"linear-gradient(135deg,#123f6d,#2563eb)",color:"white",fontWeight:800}}>{ctaLabel}</Link>
    <Link href="/" style={{padding:"14px 20px",borderRadius:12,textDecoration:"none",border:"1px solid #ccd3df",color:"#123f6d",fontWeight:800}}>Conocer Educantay</Link>
   </div>
  </section>
  <section style={{marginTop:72}}>
   <h2 style={{fontSize:32}}>Herramientas para el trabajo pedagógico</h2>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:16,marginTop:24}}>
    {features.map(x=><article key={typeof x==="string"?x:x.title} style={{padding:24,border:"1px solid #e1e5ec",borderRadius:18}}><h3 style={{fontSize:18,margin:0}}>{typeof x==="string"?x:x.title}</h3>{typeof x!=="string"&&<p style={{lineHeight:1.5,color:"#5a6578"}}>{x.description}</p>}</article>)}
   </div>
  </section>
  <section style={{marginTop:72}}><h2 style={{fontSize:30}}>Explora Educantay</h2><div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:20}}><Link href="/planificacion-docente-ia">Planificación docente con IA</Link><Link href="/planificacion-anual-ia">Planificación anual inteligente</Link><Link href="/planificaciones-clase-a-clase">Planificaciones clase a clase</Link><Link href="/ensayos-simce-ia">Ensayos SIMCE IA</Link><Link href="/ensayos-paes-ia">Ensayos PAES IA</Link><Link href="/evaluaciones-con-ia">Evaluaciones con IA</Link><Link href="/material-educativo-ia">Material educativo con IA</Link><Link href="/planificaciones-mineduc">Planificaciones y Currículum Nacional</Link><Link href="/objetivos-aprendizaje-mineduc">Objetivos de Aprendizaje</Link><Link href="/calculadora-notas">Calculadora de notas gratuita</Link><Link href="/calculadora-horas-pedagogicas">Calculadora de horas pedagógicas</Link><Link href="/generador-escala-notas">Generador de escalas de notas</Link><Link href="/calculadora-cobertura-curricular">Calculadora de cobertura curricular</Link><Link href="/recursos-docentes">Guías y recursos gratuitos para docentes</Link><Link href="/organizar-ano-escolar-2027">Organizar el año escolar 2027</Link><Link href="/planificaciones-tecnico-profesionales">Planificaciones técnico-profesionales</Link><Link href="/estrategia-simce-paes-2027">Estrategia institucional SIMCE y PAES 2027</Link></div></section>
  <section style={{marginTop:72,padding:32,borderRadius:22,background:"#effaff"}}>
   <h2 style={{fontSize:30,marginTop:0}}>Currículum, pedagogía e inteligencia artificial en un solo espacio</h2>
   <p style={{fontSize:18,lineHeight:1.6,color:"#46536b"}}>Educantay ayuda a docentes de Chile a planificar, evaluar, crear recursos y organizar su trabajo. Los contenidos generados son editables para que cada docente los revise y ajuste a su contexto pedagógico.</p>
  </section>
 </main>
}
