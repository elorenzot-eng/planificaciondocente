import type { Metadata } from "next";
import Link from "next/link";

export type Guide = {slug:string;title:string;description:string;intro:string;sections:string[][];checklist:string[];related:string[][]};
export function guideMetadata(g: Guide): Metadata {
  const url = "https://educantay.cl/" + g.slug;
  return {title:g.title, description:g.description, alternates:{canonical:url}, openGraph:{title:g.title,description:g.description,url,siteName:"EducAntay",locale:"es_CL",type:"article",images:[{url:"/educantay-docente-hero.webp",alt:"EducAntay, recursos pedagógicos"}]}};
}
export default function SeoGuide({guide:g}:{guide:Guide}) {
  return <main style={{maxWidth:960,margin:"0 auto",padding:"32px 24px 72px",fontFamily:"Arial, sans-serif",color:"#123f6d",lineHeight:1.65}}>
    <nav aria-label="Navegación" style={{display:"flex",gap:20,justifyContent:"space-between",alignItems:"center",flexWrap:"wrap"}}>
      <Link href="/" style={{fontWeight:900,color:"inherit"}}>EducAntay</Link>
      <Link href="/recursos-docentes">Recursos para docentes</Link>
    </nav>
    <article style={{marginTop:48}}>
      <h1 style={{fontSize:"clamp(32px,5vw,52px)",lineHeight:1.12,marginBottom:20}}>{g.title}</h1>
      <p style={{fontSize:20,color:"#46536b"}}>{g.intro}</p>
      {g.sections.map(([title,description])=><section key={title} style={{marginTop:34}}><h2 style={{fontSize:26,lineHeight:1.25}}>{title}</h2><p style={{fontSize:18,color:"#46536b"}}>{description}</p></section>)}
      <section style={{marginTop:38,padding:24,borderRadius:18,background:"#effaff"}}>
        <h2 style={{marginTop:0,fontSize:26}}>Lista de verificación</h2>
        <ul style={{paddingLeft:24}}>{g.checklist.map(item=><li key={item}>{item}</li>)}</ul>
      </section>
      <section style={{marginTop:42}}><h2 style={{fontSize:26}}>Herramientas relacionadas de EducAntay</h2><ul style={{paddingLeft:24}}>{g.related.map(([href,label])=><li key={href}><Link href={href}>{label}</Link></li>)}</ul><Link href="/" style={{display:"inline-block",marginTop:12,padding:"12px 18px",borderRadius:10,background:"#123f6d",color:"#fff",fontWeight:700,textDecoration:"none"}}>Conocer EducAntay</Link></section>
    </article>
  </main>;
}
