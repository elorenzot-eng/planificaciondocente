import "./globals.css";
import "./native-back-bar.css";
import NativeAwareYanay from "../components/NativeAwareYanay";

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://educantay.cl/#website",
      url: "https://educantay.cl/",
      name: "Educantay",
      inLanguage: "es-CL",
      description: "Planificación anual y clase a clase, evaluaciones y material pedagógico con IA para docentes de Chile."
    },
    {
      "@type": "SoftwareApplication",
      "@id": "https://educantay.cl/#software",
      name: "Educantay",
      url: "https://educantay.cl/",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web",
      inLanguage: "es-CL",
      description: "Plataforma educativa de Chile para planificación anual y clase a clase, evaluaciones con dificultad personalizable y material pedagógico asistido por IA.",
      offers: {
        "@type": "Offer",
        price: "9990",
        priceCurrency: "CLP",
        category: "subscription"
      }
    }
  ]
};

export const metadata = {
  metadataBase: new URL("https://educantay.cl"),
  icons: { icon: [{url:"/icon.svg?v=2",type:"image/svg+xml",sizes:"any"}], shortcut:"/icon.svg?v=2", apple:"/icon.svg?v=2" },
  title: {
    default: "Planificación docente y evaluaciones con IA en Chile | EducAntay",
    template: "%s | EducAntay",
  },
  description: "Planifica el año escolar y cada clase, crea evaluaciones con IA y material pedagógico alineado al Currículum Nacional de Chile. Prueba EducAntay gratis.",
  keywords: ["planificación docente","planificaciones docentes Chile","IA para docentes","evaluaciones docentes","material educativo","currículum nacional Chile","objetivos de aprendizaje","Educantay"],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Planificación docente y evaluaciones con IA en Chile | EducAntay",
    description: "Planificación anual, clases, evaluaciones con dificultad personalizable y material pedagógico para docentes de Chile.",
    url: "https://educantay.cl",
    siteName: "EducAntay",
    images: [{url:"/educantay-docente-hero.webp",width:1000,height:750,alt:"EducAntay: planificación docente con IA"}],
    locale: "es_CL",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({children}:{children:React.ReactNode}){
  return <html lang="es-CL"><body><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData)}} />{children}<NativeAwareYanay /></body></html>
}